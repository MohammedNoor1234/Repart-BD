'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, Loader2, Send, ShieldAlert, UserCheck } from 'lucide-react';
import { StatusBanner } from '@/components/shared/StatusBanner';
import {
  escalateSupportChatAction,
  type EscalationActionState,
} from '@/lib/ai-support/actions';
import type { KnowledgeCitation } from '@/lib/ai-support/knowledge';
import type { AiSupportMode } from '@/lib/ai-support/provider';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode?: AiSupportMode;
  citations?: KnowledgeCitation[];
  blockedAction?: boolean;
}

const INITIAL_ESCALATION: EscalationActionState = { status: 'idle' };

const QUICK_PROMPTS = [
  'How can I sell my old electronics?',
  'How does device inspection work?',
  'How can I track my order?',
  'How can I purchase spare parts?',
  'How does the return process work?',
  'How can I contact RePartBD?',
];

export function SupportAssistantClient({
  configuredProvider,
  userEmail,
  userName,
  compact = false,
}: {
  configuredProvider: AiSupportMode;
  userEmail?: string;
  userName?: string;
  compact?: boolean;
}) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEscalation, setShowEscalation] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      mode: configuredProvider,
      text:
        configuredProvider === 'knowledge_base'
          ? 'Ask about shipping fees, spare-part stock, testing warranties, buyback rules, or your own order status. Currently running in verified FAQ & Policy retrieval mode (no AI API key configured).'
          : 'Ask about shipping fees, spare-part stock, testing warranties, buyback rules, or your own order status. I only answer from approved RePart BD knowledge and never modify orders or payments.',
    },
  ]);

  const [escState, escAction, escalating] = useActionState(
    escalateSupportChatAction,
    INITIAL_ESCALATION
  );

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (turns.length <= 1 && !loading) return;
    if (typeof container.scrollTo === 'function') {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth',
      });
    } else {
      container.scrollTop = container.scrollHeight;
    }
  }, [turns, loading]);

  async function askQuestion(questionText: string) {
    const clean = questionText.trim();
    if (clean.length < 3 || loading) return;

    const userTurn: ChatTurn = { id: `u-${Date.now()}`, role: 'user', text: clean };
    const historyPayload = turns
      .filter((t) => t.id !== 'welcome')
      .slice(-8)
      .map((t) => ({
        role: t.role,
        text: t.text.slice(0, 600),
      }));
    setTurns((prev) => [...prev, userTurn]);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/support/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: clean, history: historyPayload }),
      });
      const data = (await res.json()) as {
        reply?: string;
        citations?: KnowledgeCitation[];
        mode?: AiSupportMode;
        escalationRecommended?: boolean;
        blockedAction?: boolean;
        error?: string;
      };

      if (!res.ok || !data.reply) {
        setError(data.error || 'Could not process your question right now.');
        return;
      }

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply ?? '',
          mode: data.mode,
          citations: data.citations,
          blockedAction: data.blockedAction,
        },
      ]);

      if (data.escalationRecommended || data.blockedAction) {
        setShowEscalation(true);
      }
    } catch {
      setError('Network error while contacting the support assistant.');
    } finally {
      setLoading(false);
    }
  }

  const lastUserMessage = [...turns].reverse().find((t) => t.role === 'user')?.text ?? '';

  return (
    <div className={compact ? 'space-y-3' : 'space-y-6'}>
      {/* Safety & Mode Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border border-[#E8E3DC] bg-white ${
          compact ? 'rounded-xl px-3 py-2 text-[11px]' : 'rounded-2xl px-4 py-3 text-xs'
        }`}
      >
        <div className="flex items-center gap-2 text-[#242323]">
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#A83D42]" aria-hidden="true" />
          <span>
            {compact
              ? 'Uses approved RePart BD knowledge only. Cannot run refunds or payments.'
              : 'Answers use approved public knowledge and your own signed-in orders only. Cannot execute refunds, cancellations, or payments.'}
          </span>
        </div>
        <span className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#77736F]">
          Mode: {configuredProvider === 'knowledge_base' ? 'FAQ & Policy KB' : configuredProvider}
        </span>
      </div>

      {/* Chat Thread */}
      <div
        className={`border border-[#E8E3DC] bg-white ${
          compact ? 'rounded-2xl p-3.5' : 'rounded-3xl p-5 sm:p-6'
        }`}
      >
        <div
          ref={scrollContainerRef}
          className={`space-y-3 overflow-y-auto scroll-smooth pr-1 ${
            compact ? 'h-[230px]' : 'h-[360px] sm:h-[420px] space-y-4'
          }`}
        >
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                  turn.role === 'user'
                    ? 'bg-[#171717] text-[#F8F6F2]'
                    : turn.blockedAction
                      ? 'border border-[#A83D42]/35 bg-[#A83D42]/10 text-[#8E2F34]'
                      : 'border border-[#E8E3DC] bg-[#F8F6F2] text-[#242323]'
                }`}
              >
                {turn.role === 'assistant' && (
                  <p className="mb-1 flex items-center gap-1 font-mono text-[10px] uppercase text-[#77736F]">
                    <Bot className="h-3 w-3 text-[#A83D42]" aria-hidden="true" />
                    <span>
                      RePart Assistant{' '}
                      {turn.mode === 'knowledge_base' ? '(Verified KB)' : turn.mode ? `(${turn.mode})` : ''}
                    </span>
                  </p>
                )}
                <p className="whitespace-pre-line">{turn.text}</p>
                {turn.citations && turn.citations.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {turn.citations.map((c) =>
                      c.href ? (
                        <Link
                          key={`${turn.id}-${c.label}`}
                          href={c.href}
                          className="rounded-full border border-[#E8E3DC] bg-white px-2.5 py-0.5 text-[10.5px] font-medium text-[#A83D42] hover:border-[#A83D42]"
                        >
                          {c.label} →
                        </Link>
                      ) : (
                        <span
                          key={`${turn.id}-${c.label}`}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[10.5px] text-[#77736F]"
                        >
                          {c.label}
                        </span>
                      )
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Fixed-height status row prevents vertical layout jump while checking for a reply */}
        <div
          aria-live="polite"
          className="mt-2 flex min-h-[20px] items-center gap-2 text-xs text-[#77736F]"
        >
          {loading && (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
              <span>Checking approved RePart BD knowledge...</span>
            </>
          )}
        </div>

        {/* Quick prompts */}
        <div className="mt-2 flex flex-wrap gap-1.5 border-t border-[#E8E3DC] pt-4">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => askQuestion(q)}
              className="rounded-full border border-[#E8E3DC] bg-[#F8F6F2]/70 px-3 py-1 text-[11px] text-[#242323] hover:border-[#A83D42] hover:text-[#A83D42]"
            >
              {q}
            </button>
          ))}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-xs text-[#8E2F34]">
            {error}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askQuestion(input);
          }}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about shipping, warranty, spare parts, buybacks, or orders..."
            aria-label="Ask the support assistant"
            className="min-w-0 flex-1 rounded-full border border-[#E8E3DC] bg-[#F8F6F2]/50 px-3.5 py-2.5 text-xs text-[#171717] focus:border-[#A83D42] focus:bg-white focus:outline-none sm:px-4"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 3}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#171717] px-4 py-2.5 text-xs font-medium text-[#F8F6F2] hover:bg-[#A83D42] disabled:opacity-45 sm:px-5"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </form>
      </div>

      {/* Human Escalation Card */}
      <div className="rounded-3xl border border-[#E8E3DC] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#171717]">
              <UserCheck className="h-4 w-4 text-[#849B83]" aria-hidden="true" />
              <span>Escalate to Our Dhaka Support Team</span>
            </h2>
            <p className="mt-0.5 text-xs text-[#77736F]">
              Saves straight to our staff inbox for refunds, order edits, or technical disputes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowEscalation((v) => !v)}
            className="rounded-full border border-[#E8E3DC] px-3.5 py-1.5 text-xs font-medium text-[#171717] hover:border-[#A83D42]"
          >
            {showEscalation ? 'Hide Form' : 'Contact Human Staff'}
          </button>
        </div>

        {(showEscalation || escState.status !== 'idle') && (
          <form action={escAction} className="mt-4 space-y-3 border-t border-[#E8E3DC] pt-4 text-xs">
            <StatusBanner state={escState} radius="xl" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                name="name"
                required
                defaultValue={userName ?? ''}
                placeholder="Your name *"
                className="rounded-xl border border-[#E8E3DC] px-3 py-2"
              />
              <input
                name="email"
                type="email"
                required
                defaultValue={userEmail ?? ''}
                placeholder="Email address *"
                className="rounded-xl border border-[#E8E3DC] px-3 py-2"
              />
              <input
                name="phone"
                type="tel"
                inputMode="tel"
                maxLength={14}
                pattern="(?:\+88)?01[3-9][0-9]{8}"
                title="Enter a valid Bangladesh mobile number: 01XXXXXXXXX (11 digits) or +8801XXXXXXXXX (14 characters)."
                placeholder="01XXXXXXXXX or +8801XXXXXXXXX"
                onInput={(e) => {
                  const raw = e.currentTarget.value.trimStart();
                  const hasPlus = raw.startsWith('+');
                  const digits = raw.replace(/\D/g, '').slice(0, hasPlus ? 13 : 11);
                  e.currentTarget.value = `${hasPlus ? '+' : ''}${digits}`;
                }}
                className="rounded-xl border border-[#E8E3DC] px-3 py-2 font-mono"
              />
            </div>
            <textarea
              name="summary"
              required
              minLength={8}
              rows={3}
              defaultValue={lastUserMessage}
              placeholder="Describe how our team can help you..."
              className="w-full rounded-xl border border-[#E8E3DC] px-3 py-2"
            />
            <button
              type="submit"
              disabled={escalating}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#A83D42] px-5 py-2 font-medium text-white hover:bg-[#8E2F34] disabled:opacity-50"
            >
              {escalating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Send to Human Support</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
