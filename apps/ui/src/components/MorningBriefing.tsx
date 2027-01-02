import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  GitBranch,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  TrainFront,
  Undo2,
} from 'lucide-react';
import { SyncedVideoCompare } from '@/components/SyncedVideoCompare';
import { BilingualTextBlock, needsZhTranslation } from '@/components/v2/BilingualTextBlock';
import { DecisionForkCard } from '@/components/v2/DecisionForkCard';
import { NightShiftTrailPanel } from '@/components/v2/NightShiftTrailPanel';
import {
  localizeEvidenceTier,
  localizeRiskReason,
  localizeRuleReason,
  localizeVerifiabilityTier,
  localizeVerdict,
} from '@/i18n';
import { localizeMergeTrainBatchStatus } from '@/i18n/semantic';
import { useI18n } from '@/i18n/useI18n';
import { OdometerCount } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';
import type { EvidenceTier } from '@/types';

function briefingEvidenceBadgeClasses(tier: EvidenceTier): string {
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

export function MorningBriefing() {
  const { locale, t } = useI18n();
  const api = useFactoryStore((s) => s.api);
  const briefing = useFactoryStore((s) => s.briefing);
  const openCard = useFactoryStore((s) => s.openCard);
  const rollbackCard = useFactoryStore((s) => s.rollbackCard);
  const approveRule = useFactoryStore((s) => s.approveRule);
  const ignoreRule = useFactoryStore((s) => s.ignoreRule);
  const translateRule = useFactoryStore((s) => s.translateRule);
  const resolveDecisionFork = useFactoryStore((s) => s.resolveDecisionFork);
  const undoWeaveRun = useFactoryStore((s) => s.undoWeaveRun);
  const rollbackMergeTrainBatch = useFactoryStore((s) => s.rollbackMergeTrainBatch);

  const [noiseOpen, setNoiseOpen] = useState(false);
  const [resolvingDecisionId, setResolvingDecisionId] = useState<string | null>(null);
  const [undoingWeave, setUndoingWeave] = useState(false);
  const [rollingBackBatchId, setRollingBackBatchId] = useState<string | null>(null);

  if (!briefing) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
        {t('briefing.loading')}
      </div>
    );
  }

  const pendingDecisions = (briefing.pendingDecisions ?? []).filter((d) => d.status === 'pending');
  const nightShiftTrail = briefing.nightShiftTrail ?? [];
  const nightShiftPredicates = briefing.nightShiftPredicates ?? [];
  const weaveSummary = briefing.memoryWeaveAutoSummary ?? null;
  const landedBatches = briefing.mergeTrainLandedBatches ?? [];
  const hasDecisions = pendingDecisions.length > 0;
  const hasNightShift = nightShiftTrail.length > 0 || nightShiftPredicates.length > 0;
  const hasRedlines = briefing.pendingRedlines.length > 0;
  const hasRules = briefing.pendingRules.length > 0;
  const hasAutoMerged = briefing.autoMerged.length > 0;
  const hasWeaveSummary = Boolean(weaveSummary);
  const hasLandedBatches = landedBatches.length > 0;
  const allClear =
    !hasRedlines &&
    !hasRules &&
    !hasAutoMerged &&
    !hasDecisions &&
    !hasNightShift &&
    !hasWeaveSummary &&
    !hasLandedBatches;

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-[1060px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            {t('briefing.title')}
          </h1>

          {!allClear && (
            <div data-testid="briefing-kpi-strip" className="flex flex-wrap items-center gap-1.5">
              {hasRedlines && (
                <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[var(--color-redline)]/40 bg-[var(--redline-soft)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--color-redline)]">
                  <ShieldAlert className="h-3 w-3" />
                  <OdometerCount
                    value={t('briefing.kpiRedlines', { count: briefing.pendingRedlines.length })}
                  />
                </span>
              )}
              {hasRules && (
                <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--accent-primary)]">
                  <OdometerCount
                    value={t('briefing.kpiRules', { count: briefing.pendingRules.length })}
                  />
                </span>
              )}
              {hasAutoMerged && (
                <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[var(--color-success)]/35 bg-[var(--success-soft)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--color-success)]">
                  <OdometerCount
                    value={t('briefing.kpiAutoMerged', { count: briefing.autoMerged.length })}
                  />
                </span>
              )}
              {hasLandedBatches && (
                <span className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-secondary)]">
                  <OdometerCount
                    value={t('briefing.kpiBatches', { count: landedBatches.length })}
                  />
                </span>
              )}
            </div>
          )}
        </div>

        {weaveSummary && (
          <div
            data-testid="briefing-auto-weave-summary"
            className="forge-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-2.5"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2 text-xs">
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-primary)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                <Sparkles className="h-3 w-3" />
                {t('v4.briefing.autoWeaveLabel')}
              </span>
              <span className="truncate text-[var(--text-primary)]">
                {locale === 'zh-CN' ? weaveSummary.lineZh : weaveSummary.lineEn}
              </span>
            </div>

            {weaveSummary.reverted ? (
              <span
                data-testid="briefing-weave-reverted"
                className="shrink-0 rounded-full bg-[var(--bg-pill)] px-2.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]"
              >
                {t('v4.briefing.weaveReverted')}
              </span>
            ) : (
              weaveSummary.canUndo && (
                <button
                  type="button"
                  data-testid="briefing-weave-undo-btn"
                  disabled={undoingWeave}
                  onClick={async () => {
                    setUndoingWeave(true);
                    try {
                      await undoWeaveRun(weaveSummary.runId);
                    } finally {
                      setUndoingWeave(false);
                    }
                  }}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--color-warning)]/45 bg-[var(--color-warning)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>{t('v4.briefing.weaveUndoBtn')}</span>
                </button>
              )
            )}
          </div>
        )}

        {hasLandedBatches && (
          <section data-testid="briefing-merge-train-landed" className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <TrainFront className="h-3.5 w-3.5 text-[var(--color-success)]" />
              <OdometerCount
                value={t('v4.briefing.landedTrainsHeading', { count: landedBatches.length })}
              />
            </h2>
            <div className="space-y-2">
              {landedBatches.map((batch) => (
                <div
                  key={batch.id}
                  data-testid={`briefing-landed-batch-${batch.id}`}
                  className="forge-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                        <GitBranch className="h-3 w-3 text-[var(--color-success)]" />
                        {batch.targetBranch}
                      </span>
                      <span className="rounded-full bg-[var(--color-success)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-success)]">
                        {localizeMergeTrainBatchStatus(locale, batch.status)}
                      </span>
                      <span className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                        <OdometerCount
                          value={t('v4.briefing.batchSummary', {
                            landed: batch.landedCount,
                            evicted: batch.evictedCount,
                          })}
                        />
                      </span>
                    </div>
                    {batch.snapshotPath && (
                      <div className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                        {t('v4.briefing.snapshotReady')} · {batch.snapshotPath}
                      </div>
                    )}
                  </div>

                  {batch.status === 'landed' && (
                    <button
                      type="button"
                      data-testid={`briefing-batch-rollback-${batch.id}`}
                      disabled={rollingBackBatchId === batch.id}
                      onClick={async () => {
                        setRollingBackBatchId(batch.id);
                        try {
                          await rollbackMergeTrainBatch(batch.id);
                        } finally {
                          setRollingBackBatchId(null);
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--color-warning)]/45 bg-[var(--color-warning)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t('v4.briefing.rollbackBatchBtn')}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {allClear && (
          <div
            data-testid="briefing-all-clear"
            className="forge-surface flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center"
          >
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-success)]/15 text-[var(--color-success)]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {t('briefing.allClearTitle')}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
              {t('briefing.allClearDesc')}
            </p>
          </div>
        )}

        {hasDecisions && (
          <section data-testid="briefing-decisions" className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-warning)]">
              <OdometerCount
                value={t('v2.decision.pendingBanner', { count: pendingDecisions.length })}
              />
            </h2>
            {pendingDecisions.map((decision) => (
              <DecisionForkCard
                key={decision.id}
                decision={decision}
                resolving={resolvingDecisionId === decision.id}
                onResolve={async (decisionId, optionId) => {
                  setResolvingDecisionId(decisionId);
                  try {
                    await resolveDecisionFork(decisionId, optionId);
                  } finally {
                    setResolvingDecisionId(null);
                  }
                }}
              />
            ))}
          </section>
        )}

        {hasRedlines && (
          <section data-testid="briefing-redlines">
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-redline)]">
              <ShieldAlert className="h-3.5 w-3.5" />
              <OdometerCount
                value={t('briefing.pendingRedlinesHeading', { count: briefing.pendingRedlines.length })}
              />
            </h2>
            <div className="space-y-2.5">
              {briefing.pendingRedlines.map((card) => {
                const summary = card.humanSummary ?? null;
                const whatChanged =
                  summary?.whatChanged?.trim() || card.leadRestatement?.trim() || card.title;
                const reasons =
                  summary && summary.plainRiskReasons.length > 0
                    ? summary.plainRiskReasons
                    : card.riskReasons.map((r) => localizeRiskReason(locale, r));
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => void openCard(card.id)}
                    className="flex w-full items-start justify-between gap-4 rounded-2xl border border-[var(--color-redline)]/40 bg-[var(--color-redline)]/8 p-4 text-left transition-colors hover:border-[var(--color-redline)]"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] text-[var(--color-redline)]">
                          #{card.seqNumber}
                        </span>
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {card.title}
                        </span>
                        {card.verifiabilityTier && (
                          <span
                            title={t(`v4.judge.tierTooltip.${card.verifiabilityTier}` as const)}
                            className="rounded-full border border-[var(--border-card)] bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
                          >
                            {localizeVerifiabilityTier(locale, card.verifiabilityTier)}
                          </span>
                        )}
                        {summary && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${briefingEvidenceBadgeClasses(summary.evidenceTier)}`}
                          >
                            {localizeEvidenceTier(locale, summary.evidenceTier)}
                          </span>
                        )}
                      </div>
                      {whatChanged !== card.title && (
                        <p className="text-xs leading-relaxed text-[var(--text-primary)]">
                          {whatChanged}
                        </p>
                      )}
                      {summary?.whySafe && (
                        <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                          {summary.whySafe}
                        </p>
                      )}
                      <div className="text-[11px] text-[var(--color-redline)]">
                        {reasons.length > 0
                          ? reasons.join(' · ')
                          : t('approval.redlineFallbackReason')}
                      </div>
                    </div>
                    <span className="shrink-0 whitespace-nowrap rounded-lg bg-[var(--color-redline)] px-3 py-1.5 text-xs font-semibold text-[var(--btn-danger-fg)]">
                      {t('briefing.reviewBtn')}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {hasRules && (
          <section data-testid="briefing-rules">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <OdometerCount
                value={t('briefing.pendingRulesHeading', { count: briefing.pendingRules.length })}
              />
            </h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {briefing.pendingRules.map((rule) => (
                <div
                  key={rule.id}
                  className="forge-surface flex flex-col justify-between gap-3 rounded-2xl p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="whitespace-nowrap rounded bg-[var(--accent-primary)]/18 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--accent-primary)]">
                        {localizeVerdict(locale, rule.verdict)}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {rule.targetFile ?? 'AGENTS.md'}
                      </span>
                    </div>
                    <div className="mt-2">
                      <BilingualTextBlock
                        canonicalEn={rule.canonicalEn ?? rule.ruleText}
                        displayZh={rule.displayZh}
                        canonicalMode="agents_md"
                        onTranslate={async () => {
                          const res = await translateRule(rule.id);
                          if (!res) throw new Error('translation_failed');
                        }}
                        textClassName="text-xs leading-relaxed text-[var(--text-primary)]"
                      />
                    </div>
                    {(rule.conflictWithRuleId || rule.conflictSummary || rule.verdict === 'REJECT') && (
                      <p className="mt-1 text-[11px] text-[var(--color-warning)]">
                        {localizeRuleReason(locale, rule.reason)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const awaitingZh = needsZhTranslation(
                        locale,
                        rule.canonicalEn ?? rule.ruleText,
                        rule.displayZh,
                      );
                      return (
                        <button
                          type="button"
                          disabled={awaitingZh}
                          title={awaitingZh ? t('rules.approveWaitingZhTooltip') : undefined}
                          onClick={() => void approveRule(rule.id)}
                          className="btn-mono-primary flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed"
                        >
                          {t('briefing.approveRule')}
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={() => void ignoreRule(rule.id)}
                      className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                    >
                      {t('common.ignore')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {hasAutoMerged && (
          <section data-testid="briefing-auto-merged">
            <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Sparkles className="h-3.5 w-3.5 text-[var(--color-success)]" />
              <OdometerCount
                value={t('briefing.autoMergedHeading', { count: briefing.autoMerged.length })}
              />
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {briefing.autoMerged.map(({ card, proofArtifactId, proofStreamUrl, humanSummary }) => {
                const videoSrc =
                  api && (proofStreamUrl || proofArtifactId)
                    ? api.artifactStreamUrl(proofStreamUrl || proofArtifactId!)
                    : null;
                const summary = humanSummary ?? card.humanSummary ?? null;
                const whatChanged =
                  summary?.whatChanged?.trim() || card.leadRestatement?.trim() || card.title;
                return (
                  <div
                    key={card.id}
                    className="forge-surface flex flex-col gap-3 rounded-2xl p-4"
                  >
                    {videoSrc && (
                      <div className="h-44">
                        <SyncedVideoCompare
                          proofUrl={videoSrc}
                          compact
                          label={t('video.recordedProofLabel')}
                        />
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => void openCard(card.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] text-[var(--color-success)]">
                            #{card.seqNumber} · {card.mergeSha?.slice(0, 7) ?? t('enum.column.merged')}
                          </span>
                          {card.verifiabilityTier && (
                            <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                              {localizeVerifiabilityTier(locale, card.verifiabilityTier)}
                            </span>
                          )}
                          {summary && (
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${briefingEvidenceBadgeClasses(summary.evidenceTier)}`}
                            >
                              {localizeEvidenceTier(locale, summary.evidenceTier)}
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-sm font-semibold text-[var(--text-primary)] hover:underline">
                          {whatChanged}
                        </div>
                        {summary?.whySafe && (
                          <div className="mt-1 text-[11px] leading-snug text-[var(--text-secondary)]">
                            {summary.whySafe}
                          </div>
                        )}
                      </button>
                      {!card.reverted ? (
                        <button
                          type="button"
                          onClick={() => void rollbackCard(card.id)}
                          className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 px-2.5 py-1 text-[11px] font-medium text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20"
                        >
                          <RotateCcw className="h-3 w-3" />
                          {t('briefing.rollback')}
                        </button>
                      ) : (
                        <span className="whitespace-nowrap rounded-lg bg-[var(--bg-pill)] px-2 py-1 text-[10px] text-[var(--text-muted)]">
                          {t('briefing.reverted')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {hasNightShift && (
          <NightShiftTrailPanel
            rows={nightShiftTrail}
            predicates={nightShiftPredicates}
          />
        )}

        {briefing.rejectedNoiseCount > 0 && (
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
            <button
              type="button"
              onClick={() => setNoiseOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <span className="flex items-center gap-2 font-medium">
                {noiseOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                {t('briefing.filteredNoise')}
              </span>
              <span className="tabular-nums whitespace-nowrap rounded-full bg-[var(--bg-pill)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                <OdometerCount
                  value={t('briefing.droppedCount', { count: briefing.rejectedNoiseCount })}
                />
              </span>
            </button>
            {noiseOpen && (
              <div className="border-t border-[var(--border-subtle)] px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
                {t('briefing.noiseDetail', { count: briefing.rejectedNoiseCount })}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
