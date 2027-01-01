import {
  buildKnowledgeBaseAnswer,
  type ApprovedSupportKnowledge,
  type KnowledgeCitation,
} from './knowledge';

export type AiSupportMode = 'gemini' | 'openai' | 'knowledge_base';

const AI_TIMEOUT_MS = 12000;

function classifyHttpStatus(status: number): string {
  if (status === 400) return 'bad_request_or_invalid_key';
  if (status === 401 || status === 403) return 'auth_or_permission_denied';
  if (status === 404) return 'model_not_found';
  if (status === 429) return 'quota_or_rate_limited';
  if (status >= 500) return 'upstream_server_error';
  return 'http_error';
}

function logAiFallbackDiagnostic(params: {
  provider: 'gemini' | 'openai';
  model: string;
  status?: number;
  reason: string;
}): void {
  // Never log API keys, request URLs containing secrets, user prompts, or PII.
  console.warn(
    'AI support fallback to Verified KB:',
    JSON.stringify({
      provider: params.provider,
      model: params.model,
      status: params.status ?? null,
      reason: params.reason,
    })
  );
}

export function getAiSupportConfigStatus(): {
  configured: boolean;
  provider: AiSupportMode;
  missingEnvVars: string[];
} {
  if ((process.env.GEMINI_API_KEY ?? '').trim()) {
    return { configured: true, provider: 'gemini', missingEnvVars: [] };
  }
  if ((process.env.OPENAI_API_KEY ?? '').trim()) {
    return { configured: true, provider: 'openai', missingEnvVars: [] };
  }
  return {
    configured: false,
    provider: 'knowledge_base',
    missingEnvVars: ['GEMINI_API_KEY (or OPENAI_API_KEY)'],
  };
}

function buildSystemPrompt(knowledge: ApprovedSupportKnowledge): string {
  const faqBlock = knowledge.faqs
    .slice(0, 12)
    .map((f) => `Q: ${f.question}\nA: ${f.answer}`)
    .join('\n\n');
  const policyBlock = knowledge.policies
    .slice(0, 6)
    .map((p) => `[${p.slug}] ${p.title}: ${p.snippet}`)
    .join('\n\n');
  const productBlock = knowledge.matchingProducts
    .map(
      (p) =>
        `${p.name} (/parts/${p.slug}): BDT ${p.priceBdt}, Grade ${p.grade}, ${p.testStatus}, stock ${p.stockQty}`
    )
    .join('\n');
  const orderBlock = knowledge.ownOrderSummary
    ? knowledge.ownOrderSummary
        .map((o) => `${o.orderNumber}: status=${o.status}, total=BDT ${o.totalBdt}`)
        .join('\n')
    : 'No order context requested or signed out.';

  return [
    'You are the RePart BD Customer Support Assistant.',
    'STRICT RULES:',
    '1. Answer concisely using ONLY the approved knowledge below.',
    '2. Never invent prices, stock, delivery dates, refund approvals, or payment confirmations.',
    '3. Never perform or promise autonomous refunds, order cancellations, payment changes, or admin actions.',
    '4. Never ask for passwords, OTPs, bKash PINs, Nagad PINs, or API keys.',
    '5. If unsure or the user needs account-specific help, recommend escalating to the human Dhaka team.',
    '',
    `BRAND: ${knowledge.brandText}`,
    `SHIPPING: ${knowledge.shippingText}`,
    `MATCHING PRODUCTS:\n${productBlock || 'None'}`,
    `CALLER OWN ORDERS:\n${orderBlock}`,
    `POLICIES:\n${policyBlock || 'None'}`,
    `FAQS:\n${faqBlock || 'None'}`,
  ].join('\n');
}

export interface SupportConversationTurn {
  role: 'user' | 'assistant';
  text: string;
}

/**
 * Gemini's generateContent REST API requires `contents` to start with role "user"
 * and strictly alternate user/model turns. Drops leading model messages and merges
 * consecutive same-role entries so multi-turn chats never trigger HTTP 400.
 */
export function normalizeGeminiContents(
  history: SupportConversationTurn[],
  currentQuestion: string
): { role: 'user' | 'model'; parts: { text: string }[] }[] {
  const merged: { role: 'user' | 'model'; text: string }[] = [];

  for (const turn of history) {
    const text = turn.text.trim().slice(0, 600);
    if (!text) continue;
    const role: 'user' | 'model' = turn.role === 'assistant' ? 'model' : 'user';
    if (merged.length === 0 && role === 'model') {
      continue;
    }
    const prev = merged[merged.length - 1];
    if (prev && prev.role === role) {
      prev.text = `${prev.text}\n${text}`.slice(0, 1200);
    } else {
      merged.push({ role, text });
    }
  }

  const question = currentQuestion.trim();
  const last = merged[merged.length - 1];
  if (last && last.role === 'user') {
    last.text = `${last.text}\n${question}`.slice(0, 1200);
  } else {
    merged.push({ role: 'user', text: question });
  }

  return merged.map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));
}

function extractGeminiAnswerText(data: {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
}): string {
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => !p.thought && typeof p.text === 'string' && p.text.trim().length > 0)
    .map((p) => p.text!.trim())
    .join('\n')
    .trim();
}

export async function generateSupportReply(params: {
  question: string;
  knowledge: ApprovedSupportKnowledge;
  history?: SupportConversationTurn[];
}): Promise<{
  reply: string;
  citations: KnowledgeCitation[];
  mode: AiSupportMode;
  escalationRecommended: boolean;
}> {
  const kbResult = buildKnowledgeBaseAnswer(params.question, params.knowledge);
  const geminiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  const openaiKey = (process.env.OPENAI_API_KEY ?? '').trim();

  if (!geminiKey && !openaiKey) {
    return {
      ...kbResult,
      mode: 'knowledge_base',
    };
  }

  const systemPrompt = buildSystemPrompt(params.knowledge);
  const safeHistory = (params.history ?? []).slice(-8).map((turn) => ({
    role: turn.role,
    text: turn.text.trim().slice(0, 600),
  })).filter((turn) => turn.text.length > 0);

  if (geminiKey) {
    const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
    const geminiContents = normalizeGeminiContents(safeHistory, params.question);
    const generationConfig: Record<string, unknown> = {
      temperature: 0.2,
      maxOutputTokens: 700,
    };
    // Gemini 2.5 Flash enables thinking by default; turn off hidden reasoning tokens so
    // fast support replies don't truncate or return empty text parts.
    if (/^gemini-2\.5/i.test(model)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: geminiContents,
            generationConfig,
          }),
          cache: 'no-store',
          signal: AbortSignal.timeout(AI_TIMEOUT_MS),
        }
      );

      if (!res.ok) {
        logAiFallbackDiagnostic({
          provider: 'gemini',
          model,
          status: res.status,
          reason: classifyHttpStatus(res.status),
        });
      } else {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
        };
        const text = extractGeminiAnswerText(data);
        if (text) {
          return {
            reply: text,
            citations: kbResult.citations,
            mode: 'gemini',
            escalationRecommended:
              kbResult.escalationRecommended || /escalat|support team|contact/i.test(text),
          };
        }
        logAiFallbackDiagnostic({
          provider: 'gemini',
          model,
          status: res.status,
          reason: 'empty_response',
        });
      }
    } catch (err) {
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      logAiFallbackDiagnostic({
        provider: 'gemini',
        model,
        reason: isTimeout ? 'timeout' : 'network_or_runtime_error',
      });
    }
  }

  // Try OpenAI if Gemini is unconfigured or returned an error/empty response.
  if (openaiKey) {
    const model = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openaiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 450,
          messages: [
            { role: 'system', content: systemPrompt },
            ...safeHistory.map((turn) => ({
              role: turn.role,
              content: turn.text,
            })),
            { role: 'user', content: params.question },
          ],
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      });

      if (!res.ok) {
        logAiFallbackDiagnostic({
          provider: 'openai',
          model,
          status: res.status,
          reason: classifyHttpStatus(res.status),
        });
      } else {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            reply: text,
            citations: kbResult.citations,
            mode: 'openai',
            escalationRecommended:
              kbResult.escalationRecommended || /escalat|support team|contact/i.test(text),
          };
        }
        logAiFallbackDiagnostic({
          provider: 'openai',
          model,
          status: res.status,
          reason: 'empty_response',
        });
      }
    } catch (err) {
      const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
      logAiFallbackDiagnostic({
        provider: 'openai',
        model,
        reason: isTimeout ? 'timeout' : 'network_or_runtime_error',
      });
    }
  }

  return {
    ...kbResult,
    mode: 'knowledge_base',
  };
}
