import {
  buildKnowledgeBaseAnswer,
  type ApprovedSupportKnowledge,
  type KnowledgeCitation,
} from './knowledge';

export type AiSupportMode = 'gemini' | 'openai' | 'knowledge_base';

const AI_TIMEOUT_MS = 12000;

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

export async function generateSupportReply(params: {
  question: string;
  knowledge: ApprovedSupportKnowledge;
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

  try {
    if (geminiKey) {
      const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: params.question }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 450 },
          }),
          cache: 'no-store',
          signal: AbortSignal.timeout(AI_TIMEOUT_MS),
        }
      );

      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) {
          return {
            reply: text,
            citations: kbResult.citations,
            mode: 'gemini',
            escalationRecommended:
              kbResult.escalationRecommended || /escalat|support team|contact/i.test(text),
          };
        }
      }
    } else if (openaiKey) {
      const model = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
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
            { role: 'user', content: params.question },
          ],
        }),
        cache: 'no-store',
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      });

      if (res.ok) {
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
      }
    }
  } catch (err) {
    console.error('AI support provider call failed; falling back to knowledge base:', err);
  }

  return {
    ...kbResult,
    mode: 'knowledge_base',
  };
}
