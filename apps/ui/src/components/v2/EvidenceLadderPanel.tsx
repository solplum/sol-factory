import { useState } from 'react';
import {
  AlertOctagon,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Filter,
  FlaskConical,
  Layers,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';
import {
  localizeDefectSeverity,
  localizeEvidenceLevel,
  localizeReproStatus,
  localizeRigorTier,
  localizeSelfCleanGateStatus,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import type {
  GatekeeperEvidenceReport,
  ReproStatus,
  RigorTier,
  SelfCleanGateStatus,
} from '@/types';

export interface EvidenceLadderPanelProps {
  report: GatekeeperEvidenceReport;
  reproStatus?: ReproStatus;
  rigorTier?: RigorTier;
  effectiveRigorTier?: RigorTier;
  rigorAutoEscalated?: boolean;
  rigorEscalationReason?: string | null;
}

function gateBadgeStyle(status: SelfCleanGateStatus): string {
  if (status === 'passed') {
    return 'border-[var(--color-success)]/40 bg-[var(--color-success)]/12 text-[var(--color-success)]';
  }
  if (status === 'failed') {
    return 'border-[var(--color-redline)]/45 bg-[var(--color-redline)]/12 text-[var(--color-redline)]';
  }
  if (status === 'skipped') {
    return 'border-[var(--border-subtle)] bg-[var(--bg-pill)] text-[var(--text-muted)]';
  }
  return 'border-[var(--color-warning)]/40 bg-[var(--color-warning)]/12 text-[var(--color-warning)]';
}

export function EvidenceLadderPanel({
  report,
  reproStatus,
  rigorTier,
  effectiveRigorTier,
  rigorAutoEscalated,
  rigorEscalationReason,
}: EvidenceLadderPanelProps) {
  const { locale, t } = useI18n();
  const [architectOpen, setArchitectOpen] = useState(
    Boolean(effectiveRigorTier === 'rigorous' || rigorTier === 'rigorous'),
  );

  const hasArchitectInfo = Boolean(report.architectSketch || report.blastRadiusSummary);
  const hasReproInfo = Boolean(
    (reproStatus && reproStatus !== 'not_required') ||
      report.reproBeforeCommand ||
      report.rolledBackHypotheses.length > 0,
  );

  return (
    <section
      data-testid="evidence-ladder-panel"
      className="forge-surface space-y-3.5 rounded-2xl p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
          <Award className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{t('v2.evidence.heading')}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="evidence-proof-level-badge"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/14 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent-primary)]"
          >
            <Layers className="h-3 w-3" />
            {localizeEvidenceLevel(locale, report.proofLevel)}
          </span>

          {(effectiveRigorTier || rigorTier) && (
            <span
              className="rounded-full border border-[var(--border-card)] bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
              title={
                rigorAutoEscalated && rigorEscalationReason
                  ? t('v2.rigor.escalationTooltip', { reason: rigorEscalationReason })
                  : undefined
              }
            >
              {localizeRigorTier(locale, effectiveRigorTier ?? rigorTier)}
            </span>
          )}

          <span
            data-testid="filtered-nitpicks-badge"
            className="tabular-nums inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]"
          >
            <Filter className="h-2.5 w-2.5" />
            {t('v2.evidence.filteredNitpicks', { count: report.filteredNitpickCount })}
          </span>
        </div>
      </div>

      <div
        data-testid="one-safety-fact-box"
        className="rounded-xl border border-[var(--color-success)]/35 bg-[var(--color-success)]/8 p-3"
      >
        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-success)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>{t('v2.evidence.oneSafetyFact')}</span>
        </div>
        <p className="mt-1 text-xs font-medium leading-relaxed text-[var(--text-primary)]">
          {report.oneSafetyFact}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          data-testid="self-clean-deslop-badge"
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${gateBadgeStyle(report.deslopStatus)}`}
        >
          {report.deslopStatus === 'passed' ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : report.deslopStatus === 'failed' ? (
            <XCircle className="h-3 w-3" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
          <span>
            {t('v2.evidence.deslopGate')}: {localizeSelfCleanGateStatus(locale, report.deslopStatus)}
          </span>
        </span>

        <span
          data-testid="self-clean-no-comments-badge"
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${gateBadgeStyle(report.noCommentsStatus)}`}
        >
          {report.noCommentsStatus === 'passed' ? (
            <CheckCircle2 className="h-3 w-3" />
          ) : report.noCommentsStatus === 'failed' ? (
            <XCircle className="h-3 w-3" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
          <span>
            {t('v2.evidence.noCommentsGate')}:{' '}
            {localizeSelfCleanGateStatus(locale, report.noCommentsStatus)}
          </span>
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]">
          <span className="flex items-center gap-1.5">
            <AlertOctagon className="h-3.5 w-3.5 text-[var(--color-redline)]" />
            {t('v2.evidence.confirmedDefects', { count: report.confirmedDefects.length })}
          </span>
        </div>

        {report.confirmedDefects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-2 text-[11px] text-[var(--text-muted)]">
            {t('v2.evidence.noDefects')}
          </div>
        ) : (
          <div className="space-y-2">
            {report.confirmedDefects.map((defect) => (
              <div
                key={defect.id}
                data-testid={`confirmed-defect-${defect.id}`}
                className="rounded-xl border border-[var(--color-redline)]/40 bg-[var(--color-redline)]/8 p-3 text-[11px]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--text-primary)]">{defect.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      defect.severity === 'critical'
                        ? 'bg-[var(--color-redline)] text-white'
                        : defect.severity === 'high'
                          ? 'bg-[var(--color-redline)]/20 text-[var(--color-redline)]'
                          : 'bg-[var(--color-warning)]/20 text-[var(--color-warning)]'
                    }`}
                  >
                    {localizeDefectSeverity(locale, defect.severity)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-[var(--bg-terminal)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-terminal)]">
                  <Terminal className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                  <code className="break-all">{defect.command}</code>
                </div>
                <pre className="mt-1.5 max-h-28 overflow-auto whitespace-pre-wrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-secondary)]">
                  {defect.outputSnippet}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>

      {hasReproInfo && (
        <div
          data-testid="evidence-repro-section"
          className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-[11px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <FlaskConical className="h-3.5 w-3.5 text-[var(--color-link)]" />
              {t('v2.evidence.reproHeading')}
            </span>
            {reproStatus && (
              <span className="rounded-full bg-[var(--color-link)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-link)]">
                {localizeReproStatus(locale, reproStatus)}
              </span>
            )}
          </div>

          {report.reproBeforeCommand && (
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[var(--text-secondary)]">
              <span className="text-[var(--text-muted)]">{t('v2.evidence.reproCmd')}:</span>
              <code className="rounded bg-[var(--bg-card)] px-1.5 py-0.5 text-[var(--text-primary)]">
                {report.reproBeforeCommand}
              </code>
              {report.reproBeforeExitCode !== null && (
                <span className="rounded bg-[var(--color-redline)]/15 px-1.5 py-0.5 text-[var(--color-redline)]">
                  {t('v2.evidence.reproBeforeExit', { code: report.reproBeforeExitCode })}
                </span>
              )}
              {report.reproAfterExitCode !== null && (
                <span className="rounded bg-[var(--color-success)]/15 px-1.5 py-0.5 text-[var(--color-success)]">
                  {t('v2.evidence.reproAfterExit', { code: report.reproAfterExitCode })}
                </span>
              )}
            </div>
          )}

          {report.rolledBackHypotheses.length > 0 && (
            <div className="space-y-1 pt-1">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-[var(--color-warning)]">
                <RotateCcw className="h-3 w-3" />
                {t('v2.evidence.rolledBackHypotheses', {
                  count: report.rolledBackHypotheses.length,
                })}
              </div>
              <ul className="space-y-1">
                {report.rolledBackHypotheses.map((note, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[10px] text-[var(--text-secondary)]"
                  >
                    {note}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {hasArchitectInfo && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]">
          <button
            type="button"
            data-testid="evidence-architect-toggle"
            onClick={() => setArchitectOpen((v) => !v)}
            className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] font-semibold text-[var(--text-primary)]"
          >
            <span>{t('v2.evidence.architectDisclosure')}</span>
            {architectOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            )}
          </button>
          {architectOpen && (
            <div className="space-y-2 border-t border-[var(--border-subtle)] p-3 text-[11px]">
              {report.architectSketch && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold text-[var(--text-muted)]">
                    {t('v2.evidence.architectSketch')}
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg bg-[var(--bg-card)] p-2.5 font-mono text-[10px] text-[var(--text-secondary)]">
                    {report.architectSketch}
                  </pre>
                </div>
              )}
              {report.blastRadiusSummary && (
                <div>
                  <div className="mb-1 text-[10px] font-semibold text-[var(--text-muted)]">
                    {t('v2.evidence.blastRadiusSummary')}
                  </div>
                  <p className="rounded-lg bg-[var(--bg-card)] p-2.5 text-xs text-[var(--text-secondary)]">
                    {report.blastRadiusSummary}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
