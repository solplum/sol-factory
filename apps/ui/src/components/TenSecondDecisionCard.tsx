import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  HelpCircle,
  MessageSquareWarning,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  localizeEvidenceTier,
  localizeRiskReason,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { ConfirmSlot, Keycap } from '@/lib/motion';
import type { Card, EvidenceTier, HumanSummary } from '@/types';

interface TenSecondDecisionCardProps {
  card: Card;
  humanSummary: HumanSummary | null | undefined;
  explicitConfirm: boolean;
  onExplicitConfirmChange: (checked: boolean) => void;
  busy: boolean;
  explainLoading: boolean;
  onApprove: () => void;
  onReject: (feedback: string, extractRule?: boolean) => Promise<void>;
  onRollback: () => void;
  onExplain: () => void;
  showShortcutHint?: boolean;
}

function evidenceToneClasses(tier: EvidenceTier): string {
  if (tier === 'visual_proof' || tier === 'breaker_verified') {
    return 'border-[var(--color-success)]/40 bg-[var(--color-success)]/12 text-[var(--color-success)]';
  }
  if (tier === 'tests_passed') {
    return 'border-[var(--color-link)]/40 bg-[var(--color-link)]/12 text-[var(--color-link)]';
  }
  if (tier === 'diff_only') {
    return 'border-[var(--color-warning)]/40 bg-[var(--color-warning)]/12 text-[var(--color-warning)]';
  }
  return 'border-[var(--border-card)] bg-[var(--bg-pill)] text-[var(--text-muted)]';
}

export function TenSecondDecisionCard({
  card,
  humanSummary,
  explicitConfirm,
  onExplicitConfirmChange,
  busy,
  explainLoading,
  onApprove,
  onReject,
  onRollback,
  onExplain,
  showShortcutHint = false,
}: TenSecondDecisionCardProps) {
  const { locale, t } = useI18n();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [extractRule, setExtractRule] = useState(false);
  const [approveConfirmed, setApproveConfirmed] = useState(false);
  const confirmTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (confirmTimerRef.current !== null) {
        window.clearTimeout(confirmTimerRef.current);
      }
    };
  }, []);

  const handleApproveClick = () => {
    setApproveConfirmed(true);
    if (confirmTimerRef.current !== null) {
      window.clearTimeout(confirmTimerRef.current);
    }
    confirmTimerRef.current = window.setTimeout(() => {
      setApproveConfirmed(false);
      confirmTimerRef.current = null;
    }, 650);
    onApprove();
  };

  const isRedline = card.riskLevel === 'high_redline';
  const isMerged = card.columnState === 'merged';
  const isCancelled = card.columnState === 'cancelled';
  const evidenceTier: EvidenceTier = humanSummary?.evidenceTier ?? 'none';

  const whatChangedText =
    humanSummary?.whatChanged?.trim() || card.leadRestatement?.trim() || card.title;
  const whySafeText = humanSummary?.whySafe?.trim() || '';
  const plainRiskReasons =
    humanSummary && humanSummary.plainRiskReasons.length > 0
      ? humanSummary.plainRiskReasons
      : card.riskReasons.map((r) => localizeRiskReason(locale, r));
  const decisionFork = humanSummary?.decisionForkQuestion?.trim() || null;

  const canApprove = !busy && !isMerged && !isCancelled && (!isRedline || explicitConfirm);

  const handleRejectSubmit = async () => {
    const trimmed = feedback.trim();
    if (!trimmed || busy) return;
    await onReject(trimmed, extractRule);
    setRejectOpen(false);
    setFeedback('');
    setExtractRule(false);
  };

  if (isMerged) {
    return (
      <section
        data-testid="ten-second-decision-card"
        data-col-state={card.columnState}
        data-risk-level={card.riskLevel}
        className="forge-surface space-y-3.5 rounded-2xl p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!card.reverted ? (
            <button
              type="button"
              data-testid="rollback-card-btn"
              disabled={busy}
              onClick={onRollback}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[var(--color-warning)]/50 bg-[var(--color-warning)]/14 px-3.5 py-2.5 text-xs font-semibold text-[var(--color-warning)] transition-colors hover:bg-[var(--color-warning)]/22"
            >
              <RotateCcw className="h-4 w-4" />
              {t('card.decision.rollbackBtn')}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--bg-pill)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)]">
              <RotateCcw className="h-3.5 w-3.5" />
              {t('board.reverted')}
            </span>
          )}

          <button
            type="button"
            data-testid="explain-card-btn"
            disabled={explainLoading}
            onClick={onExplain}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            {explainLoading ? t('card.decision.explaining') : t('card.decision.explainBtn')}
          </button>
        </div>

        {isRedline && (
          <div
            data-testid="redline-merged-section"
            className="rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success)]/10 p-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-success)]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{t('card.decision.redlineMergedBanner')}</span>
            </div>
            {plainRiskReasons.length > 0 && (
              <ul className="mt-2 space-y-1">
                {plainRiskReasons.map((reason, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-1.5 text-[11px] leading-snug text-[var(--text-secondary)]"
                  >
                    <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[var(--color-success)]" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t('card.decision.archivedSummary')}
            </span>
            <span
              data-testid="evidence-tier-badge"
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${evidenceToneClasses(evidenceTier)}`}
            >
              {localizeEvidenceTier(locale, evidenceTier)}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--text-primary)]">{whatChangedText}</p>
          {whySafeText && (
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">{whySafeText}</p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section
      data-testid="ten-second-decision-card"
      data-col-state={card.columnState}
      data-risk-level={card.riskLevel}
      className="forge-surface space-y-3.5 rounded-2xl p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t('card.decision.whatChanged')}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {!isRedline && !decisionFork && (
            <span
              data-testid="low-risk-badge"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-success)]/40 bg-[var(--color-success)]/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-success)]"
            >
              <ShieldCheck className="h-3 w-3" />
              {t('enum.risk.low')}
            </span>
          )}
          <span
            data-testid="evidence-tier-badge"
            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${evidenceToneClasses(evidenceTier)}`}
          >
            {localizeEvidenceTier(locale, evidenceTier)}
          </span>
        </div>
      </div>

      <p
        data-testid="decision-what-changed"
        className="text-[13px] font-medium leading-relaxed text-[var(--text-primary)]"
      >
        {whatChangedText}
      </p>

      {whySafeText && (
        <div
          data-testid="decision-why-safe"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]"
        >
          <span className="mr-1.5 font-semibold text-[var(--text-primary)]">
            {t('card.decision.whySafe')}:
          </span>
          {whySafeText}
        </div>
      )}

      {decisionFork && (
        <div
          data-testid="decision-fork-section"
          className="rounded-xl border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 p-3 text-xs"
        >
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--accent-primary)]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('card.decision.forkHeading')}</span>
          </div>
          <p className="leading-relaxed text-[var(--text-primary)]">{decisionFork}</p>
        </div>
      )}

      {isRedline && (
        <div
          data-testid="redline-gate-section"
          className="rounded-xl border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/8 p-3.5"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-redline)]" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--color-redline)]">
                {t('approval.redlineHeading')}
              </div>
              <ul className="mt-2 space-y-1">
                {(plainRiskReasons.length > 0
                  ? plainRiskReasons
                  : [t('approval.redlineFallbackReason')]
                ).map((reason, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-1.5 rounded-lg bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[11px] leading-snug text-[var(--color-redline)]"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>

              <label className="mt-2.5 flex cursor-pointer items-start gap-2 rounded-lg border border-[var(--color-redline)]/35 bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-[11px] font-medium leading-snug text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  data-testid="redline-confirm-checkbox"
                  checked={explicitConfirm}
                  onChange={(e) => onExplicitConfirmChange(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-redline)]"
                />
                <span>{t('approval.redlineCheckbox')}</span>
              </label>
            </div>
          </div>
        </div>
      )}

      {rejectOpen && (
        <div className="space-y-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-3">
          <div className="text-[11px] font-medium text-[var(--text-secondary)]">
            {t('approval.rejectHeading')}
          </div>
          <textarea
            rows={3}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder={t('approval.rejectPlaceholder')}
            className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
          />
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--text-secondary)]">
            <input
              type="checkbox"
              data-testid="reject-extract-rule-checkbox"
              checked={extractRule}
              onChange={(e) => setExtractRule(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
            />
            <span>{t('approval.extractRuleCheckbox')}</span>
          </label>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              disabled={!feedback.trim() || busy}
              onClick={() => void handleRejectSubmit()}
              className="rounded-lg bg-[var(--color-warning)] px-3 py-1.5 text-[11px] font-semibold text-[var(--color-warning-fg)]"
            >
              {t('approval.sendRework')}
            </button>
          </div>
        </div>
      )}

      {!isCancelled && (
        <div className="space-y-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="approve-card-btn"
              disabled={!canApprove}
              onClick={handleApproveClick}
              className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                isRedline ? '' : 'btn-mono-primary'
              }`}
              style={
                isRedline
                  ? {
                      backgroundColor: 'var(--color-redline)',
                      color: 'var(--btn-danger-fg)',
                    }
                  : undefined
              }
            >
              {approveConfirmed ? <ConfirmSlot active /> : <Check className="h-4 w-4" />}
              {isRedline ? t('approval.confirmMergeRedline') : t('approval.approveAndMerge')}
            </button>

            <button
              type="button"
              data-testid="reject-card-btn"
              disabled={busy}
              onClick={() => setRejectOpen((v) => !v)}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--color-warning)]/60 hover:text-[var(--text-primary)]"
            >
              <MessageSquareWarning className="h-3.5 w-3.5" />
              {t('card.decision.reworkBtn')}
            </button>

            <button
              type="button"
              data-testid="explain-card-btn"
              disabled={explainLoading}
              onClick={onExplain}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {explainLoading ? t('card.decision.explaining') : t('card.decision.explainBtn')}
            </button>
          </div>

          {showShortcutHint && (
            <div className="flex items-center justify-end gap-1.5 font-mono text-[10px] text-[var(--text-muted)]">
              <Keycap keys="⌘↵" shortcut="mod+enter" />
              <span>{t('approval.shortcutHint')}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
