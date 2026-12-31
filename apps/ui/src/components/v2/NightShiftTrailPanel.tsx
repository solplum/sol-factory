import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Clock, MoonStar, Target } from 'lucide-react';
import { localizeJudgeAction, localizeJudgeVerdict, localizeVerifiabilityTier } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { formatRelativeTime } from '@/lib/format';
import type { NightShiftPredicate, NightShiftTsvRow } from '@/types';

export interface NightShiftTrailPanelProps {
  rows?: NightShiftTsvRow[];
  predicate?: NightShiftPredicate | null;
  predicates?: NightShiftPredicate[];
  defaultExpanded?: boolean;
}

export function NightShiftTrailPanel({
  rows = [],
  predicate,
  predicates,
  defaultExpanded = false,
}: NightShiftTrailPanelProps) {
  const { locale, t } = useI18n();
  const [expanded, setExpanded] = useState(defaultExpanded);

  const allPredicates: NightShiftPredicate[] = predicates?.length
    ? predicates
    : predicate
      ? [predicate]
      : [];

  return (
    <section
      data-testid="night-shift-trail-panel"
      className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]"
    >
      <button
        type="button"
        data-testid="night-shift-trail-toggle"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          ) : (
            <ChevronRight className="h-4 w-4 text-[var(--text-muted)]" />
          )}
          <MoonStar className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{t('v2.nightShift.heading')}</span>
        </div>

        <div className="flex items-center gap-2">
          {allPredicates.length > 0 && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                allPredicates.every((p) => p.met)
                  ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                  : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
              }`}
            >
              {allPredicates.every((p) => p.met)
                ? t('v2.nightShift.predicateMet')
                : t('v2.nightShift.predicatePending')}
            </span>
          )}
          <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            {t('v2.nightShift.rowsCount', { count: rows.length })}
          </span>
        </div>
      </button>

      {expanded && (
        <div className="space-y-3 border-t border-[var(--border-subtle)] p-4">
          {allPredicates.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <Target className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                <span>{t('v2.nightShift.predicateHeading')}</span>
              </div>
              {allPredicates.map((pred) => (
                <div
                  key={pred.id}
                  data-testid={`night-shift-predicate-${pred.id}`}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-[11px]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {pred.description}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        pred.met
                          ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                          : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
                      }`}
                    >
                      {pred.met ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {pred.met
                        ? t('v2.nightShift.predicateMet')
                        : t('v2.nightShift.predicatePending')}
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-3 font-mono text-[10px] text-[var(--text-secondary)]">
                    <span>
                      {t('v2.nightShift.checkCmd')}: {pred.checkCommand}
                    </span>
                    <span>
                      {t('v2.nightShift.targetCond')}: {pred.targetCondition}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
              {t('v2.nightShift.empty')}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table
                data-testid="night-shift-tsv-table"
                className="w-full text-left text-[11px]"
              >
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[10px] text-[var(--text-muted)]">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2">{t('v2.nightShift.colIter')}</th>
                    <th className="px-3 py-2">{t('v2.nightShift.colSummary')}</th>
                    <th className="whitespace-nowrap px-3 py-2">{t('v2.nightShift.colProgress')}</th>
                    <th className="px-3 py-2">{t('v2.nightShift.colDiscarded')}</th>
                    <th className="whitespace-nowrap px-3 py-2">{t('v2.nightShift.colTime')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {rows.map((row) => (
                    <tr key={row.id} className="hover:bg-[var(--bg-surface-subtle)]/60">
                      <td className="tabular-nums whitespace-nowrap px-3 py-2 font-mono text-[var(--text-muted)]">
                        #{row.iteration}
                      </td>
                      <td className="px-3 py-2 text-[var(--text-primary)]">
                        <div>{row.summary}</div>
                        {(row.verifiabilityTier || row.judgeVerdict || row.judgeScore !== null && row.judgeScore !== undefined || row.judgeAction) && (
                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[9px]">
                            {row.verifiabilityTier && (
                              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-1.5 py-0.5 font-medium text-[var(--text-secondary)]">
                                {localizeVerifiabilityTier(locale, row.verifiabilityTier)}
                              </span>
                            )}
                            {row.judgeAction && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 font-semibold ${
                                  row.judgeAction === 'rollback_regressed'
                                    ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                                    : row.judgeAction === 'keep_improved' || row.judgeAction === 'pass_release'
                                      ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                                      : 'bg-[var(--bg-pill)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {localizeJudgeAction(locale, row.judgeAction)}
                              </span>
                            )}
                            {row.judgeVerdict && !row.judgeAction && (
                              <span className="rounded-full bg-[var(--bg-pill)] px-1.5 py-0.5 font-medium text-[var(--text-secondary)]">
                                {localizeJudgeVerdict(locale, row.judgeVerdict)}
                              </span>
                            )}
                            {row.judgeScore !== null && row.judgeScore !== undefined && (
                              <span className="tabular-nums font-mono text-[var(--text-muted)]">
                                {t('judge.trail.scoreChip', {
                                  score: Number.isInteger(row.judgeScore)
                                    ? String(row.judgeScore)
                                    : row.judgeScore.toFixed(1),
                                })}
                              </span>
                            )}
                            {row.judgeBestScore !== null && row.judgeBestScore !== undefined && (
                              <span className="tabular-nums font-mono text-[var(--color-success)]">
                                {t('judge.trail.bestChip', {
                                  score: Number.isInteger(row.judgeBestScore)
                                    ? String(row.judgeBestScore)
                                    : row.judgeBestScore.toFixed(1),
                                })}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            row.predicateMet
                              ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                              : row.predicateAdvanced
                                ? 'bg-[var(--color-link)]/15 text-[var(--color-link)]'
                                : 'bg-[var(--bg-pill)] text-[var(--text-muted)]'
                          }`}
                        >
                          {row.predicateMet
                            ? t('v2.nightShift.predicateMet')
                            : row.predicateAdvanced
                              ? t('v2.nightShift.advanced')
                              : t('v2.nightShift.held')}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-[var(--text-secondary)]">
                        {row.discardedItems || t('common.none')}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-[10px] text-[var(--text-muted)]">
                        {formatRelativeTime(row.ts, locale)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
