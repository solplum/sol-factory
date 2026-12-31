import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CornerDownLeft, MessageSquare, RotateCcw, Send, Sparkles } from 'lucide-react';
import { PlainFlowDiagram } from '@/components/PlainFlowDiagram';
import { localizeCardMessageKind, localizeRole } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { formatRelativeTime } from '@/lib/format';
import type { Card, CardMessage } from '@/types';

interface CardThreadPanelProps {
  card: Card;
  messages: CardMessage[];
  sending?: boolean;
  reworking?: boolean;
  readOnlyRework?: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onReworkFromMessage: (message: CardMessage) => Promise<void>;
}

export function CardThreadPanel({
  card,
  messages,
  sending = false,
  reworking = false,
  readOnlyRework = false,
  onSendMessage,
  onReworkFromMessage,
}: CardThreadPanelProps) {
  const { locale, t } = useI18n();
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length]);

  const emptyHint =
    card.columnState === 'planned'
      ? t('card.thread.emptyPlanned')
      : card.columnState === 'building' || card.columnState === 'proving'
        ? t('card.thread.emptyActive')
        : card.columnState === 'merged' || card.columnState === 'cancelled'
          ? t('card.thread.emptyMerged')
          : t('card.thread.emptyReview');

  const placeholder =
    card.columnState === 'planned'
      ? t('card.thread.placeholderPlanned')
      : card.columnState === 'building' || card.columnState === 'proving'
        ? t('card.thread.placeholderActive')
        : card.columnState === 'merged' || card.columnState === 'cancelled'
          ? t('card.thread.placeholderMerged')
          : t('card.thread.placeholderReview');

  const submit = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    await onSendMessage(text);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  const allowReworkAction =
    !readOnlyRework && card.columnState !== 'merged' && card.columnState !== 'cancelled';

  return (
    <section
      data-testid="card-thread-panel"
      className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]"
    >
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/70 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <MessageSquare className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>{t('card.thread.heading')}</span>
        </div>
        {messages.length > 0 && (
          <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            {messages.length}
          </span>
        )}
      </div>

      <div ref={listRef} className="max-h-[420px] min-h-[120px] space-y-2.5 overflow-y-auto p-3.5">
        {messages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-6 text-center text-[11px] leading-relaxed text-[var(--text-muted)]">
            {emptyHint}
          </div>
        ) : (
          messages.map((msg) => {
            const isExplain = msg.kind === 'explain' && Boolean(msg.explain);
            const showReworkBtn =
              allowReworkAction &&
              (msg.role === 'user' || msg.role === 'lead') &&
              (msg.kind === 'chat' || msg.kind === 'steer');

            if (isExplain && msg.explain) {
              return (
                <div
                  key={msg.id}
                  data-testid="card-explain-block"
                  className="rounded-xl border border-[var(--color-link)]/35 bg-[var(--color-link)]/8 p-3 text-xs"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-link)]">
                      <Sparkles className="h-3.5 w-3.5" />
                      {t('card.explain.heading')}
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      {formatRelativeTime(msg.ts, locale)}
                    </span>
                  </div>

                  <ol className="space-y-2 text-[12px] leading-relaxed text-[var(--text-primary)]">
                    <li data-testid="explain-how-it-worked">
                      <span className="mr-1.5 font-semibold text-[var(--text-secondary)]">
                        1. {t('card.explain.howItWorked')}:
                      </span>
                      {msg.explain.howItWorked}
                    </li>
                    <li data-testid="explain-what-changed">
                      <span className="mr-1.5 font-semibold text-[var(--text-secondary)]">
                        2. {t('card.explain.whatChangedHere')}:
                      </span>
                      {msg.explain.whatChangedHere}
                    </li>
                    <li data-testid="explain-why-safe">
                      <span className="mr-1.5 font-semibold text-[var(--text-secondary)]">
                        3. {t('card.explain.whyRestIsSafe')}:
                      </span>
                      {msg.explain.whyRestIsSafe}
                    </li>
                  </ol>

                  {msg.explain.diagram && <PlainFlowDiagram diagram={msg.explain.diagram} />}
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                  msg.role === 'user'
                    ? 'ml-6 border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 text-[var(--text-primary)]'
                    : msg.role === 'system'
                      ? 'border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[11px] text-[var(--text-muted)]'
                      : 'mr-4 border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)]'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {localizeRole(locale, msg.role)}
                    </span>
                    {msg.kind !== 'chat' && (
                      <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--text-secondary)]">
                        {localizeCardMessageKind(locale, msg.kind)}
                      </span>
                    )}
                  </div>
                  <span>{formatRelativeTime(msg.ts, locale)}</span>
                </div>

                <div className="whitespace-pre-wrap">{msg.text}</div>

                {showReworkBtn && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      data-testid="rework-from-thread-btn"
                      disabled={reworking}
                      onClick={() => void onReworkFromMessage(msg)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-1 text-[10px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--color-warning)]/60 hover:text-[var(--color-warning)] disabled:opacity-45"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t('card.thread.reworkFromThis')}
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/80 p-2.5">
        <textarea
          rows={1}
          data-testid="card-thread-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="max-h-28 min-h-[34px] flex-1 resize-none rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
        />
        <button
          type="button"
          data-testid="card-thread-send-btn"
          disabled={!draft.trim() || sending}
          onClick={() => void submit()}
          aria-label={t('card.thread.sendAria')}
          className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-35"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          {draft.trim() ? <Send className="h-3.5 w-3.5" /> : <CornerDownLeft className="h-3.5 w-3.5" />}
        </button>
      </div>
    </section>
  );
}
