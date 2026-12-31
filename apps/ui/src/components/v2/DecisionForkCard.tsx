import { AlertTriangle, CheckCircle2, Flame, GitFork, GitMerge, Scale } from 'lucide-react';
import { BilingualTextBlock } from '@/components/v2/BilingualTextBlock';
import { localizeDecisionForkKind, localizeDecisionMeta } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import type { DecisionForkCard as DecisionForkCardType } from '@/types';

export interface DecisionForkCardProps {
  decision: DecisionForkCardType;
  onResolve: (decisionId: string, optionId: 'option_a' | 'option_b') => Promise<void> | void;
  resolving?: boolean;
}

export function DecisionForkCard({
  decision,
  onResolve,
  resolving = false,
}: DecisionForkCardProps) {
  const { locale, t } = useI18n();
  const isResolved = decision.status === 'resolved';
  const isMergeConflict = decision.kind === 'merge_intent_conflict';

  return (
    <div
      data-testid={`decision-fork-card-${decision.id}`}
      className={`rounded-2xl border p-4 ${
        isResolved
          ? 'border-[var(--color-success)]/35 bg-[var(--color-success)]/6'
          : isMergeConflict
            ? 'border-[var(--color-redline)]/50 bg-[var(--color-redline)]/8'
            : 'border-[var(--color-warning)]/50 bg-[var(--color-warning)]/8'
      }`}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              isMergeConflict
                ? 'bg-[var(--color-redline)]/20 text-[var(--color-redline)]'
                : 'bg-[var(--color-warning)]/20 text-[var(--color-warning)]'
            }`}
          >
            {isMergeConflict ? <GitMerge className="h-3 w-3" /> : <GitFork className="h-3 w-3" />}
            {t('v2.decision.heading')}
          </span>
          <span
            data-testid={
              isMergeConflict ? 'decision-kind-merge-intent-conflict' : `decision-kind-${decision.kind}`
            }
            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              isMergeConflict
                ? 'border-[var(--color-redline)]/40 bg-[var(--bg-card)] text-[var(--color-redline)]'
                : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
          >
            {localizeDecisionForkKind(locale, decision.kind)}
          </span>
        </div>

        {isResolved && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-success)]">
            <CheckCircle2 className="h-3 w-3" />
            {t('v2.decision.resolvedBadge')}
          </span>
        )}
      </div>

      <BilingualTextBlock
        canonicalEn={decision.title}
        displayZh={decision.titleZh}
        textClassName="text-sm font-semibold text-[var(--text-primary)]"
      />

      <BilingualTextBlock
        canonicalEn={decision.summary}
        displayZh={decision.summaryZh}
        className="mt-1"
        textClassName="text-xs leading-relaxed text-[var(--text-secondary)]"
      />

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[11px]">
          <Flame className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-redline)]" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold text-[var(--text-muted)]">
              {t('v2.decision.blastRadius')}
            </div>
            <div className="text-[var(--text-primary)]">
              {localizeDecisionMeta(locale, decision.blastRadius)}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[11px]">
          <Scale className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" />
          <div className="min-w-0">
            <div className="text-[10px] font-semibold text-[var(--text-muted)]">
              {t('v2.decision.sunkCostRisk')}
            </div>
            <div className="text-[var(--text-primary)]">
              {localizeDecisionMeta(locale, decision.sunkCostRisk)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {decision.options.map((opt) => {
          const isChosen = decision.chosenOptionId === opt.id;
          const isOptionA = opt.id === 'option_a';
          const primaryLabel =
            locale === 'zh-CN' && opt.labelZh?.trim() ? opt.labelZh : opt.label;
          const primarySummary =
            locale === 'zh-CN' && opt.summaryZh?.trim() ? opt.summaryZh : opt.summary;

          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`decision-option-${opt.id}`}
              disabled={resolving || isResolved}
              onClick={() => void onResolve(decision.id, opt.id)}
              className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all disabled:cursor-default ${
                isChosen
                  ? 'border-[var(--color-success)] bg-[var(--color-success)]/12'
                  : isOptionA
                    ? 'border-[var(--accent-primary)]/50 bg-[var(--bg-card)] hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/10'
                    : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[var(--color-warning)] hover:bg-[var(--color-warning)]/10'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  {primaryLabel}
                </span>
                {isChosen ? (
                  <span className="rounded-full bg-[var(--color-success)]/20 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--color-success)]">
                    {t('v2.decision.chosenBadge')}
                  </span>
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                )}
              </div>
              <div className="text-[11px] leading-snug text-[var(--text-secondary)]">
                {primarySummary}
              </div>
              <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-[var(--text-muted)]">
                <span>
                  {t('v2.decision.optionBlast', {
                    value: localizeDecisionMeta(locale, opt.blastRadius),
                  })}
                </span>
                <span>·</span>
                <span>
                  {t('v2.decision.optionSunkCost', {
                    value: localizeDecisionMeta(locale, opt.sunkCostImpact),
                  })}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
