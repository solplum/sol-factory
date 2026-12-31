import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  EyeOff,
  Lock,
  MoonStar,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import {
  localizeAntiCheatStatus,
  localizeAntiCheatViolationKind,
  localizeFloorCheckLabel,
  localizeJudgeAction,
  localizeJudgeMode,
  localizeJudgeSelfCheckStatus,
  localizeJudgeVerdict,
  localizeVerifiabilityTier,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import type { JudgeReport, JudgeRoundRecord, VerifiabilityTier } from '@/types';

export interface JudgeHealthPanelProps {
  report: JudgeReport;
  canLockDirection?: boolean;
  onReRunSelfCheck?: () => Promise<void>;
  onLockDirection?: (direction: string) => Promise<void>;
}

function tierToneClasses(tier: VerifiabilityTier): string {
  if (tier === 'hard_oracle') {
    return 'border-[var(--color-link)]/40 bg-[var(--color-link)]/12 text-[var(--color-link)]';
  }
  if (tier === 'floor_plus_taste') {
    return 'border-[var(--color-warning)]/45 bg-[var(--color-warning)]/12 text-[var(--color-warning)]';
  }
  return 'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]';
}

function verdictToneClasses(verdict: JudgeReport['latestVerdict']): string {
  if (verdict === 'pass') {
    return 'border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)]';
  }
  if (verdict === 'cheat_blocked' || verdict === 'self_check_blocked' || verdict === 'max_rounds_exhausted') {
    return 'border-[var(--color-redline)]/45 bg-[var(--color-redline)]/12 text-[var(--color-redline)]';
  }
  if (verdict === 'reject_rework' || verdict === 'awaiting_taste_signoff' || verdict === 'awaiting_direction_lock') {
    return 'border-[var(--color-warning)]/45 bg-[var(--color-warning)]/12 text-[var(--color-warning)]';
  }
  return 'border-[var(--border-card)] bg-[var(--bg-pill)] text-[var(--text-secondary)]';
}

function formatScore(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function HillclimbSparkline({
  baselineScore,
  rounds,
  targetScore,
  ariaLabel,
}: {
  baselineScore: number | null;
  rounds: JudgeRoundRecord[];
  targetScore: number | null | undefined;
  ariaLabel: string;
}) {
  const pts: Array<{ label: string; score: number; rolledBack: boolean; isBest: boolean }> = [];
  if (baselineScore !== null) {
    pts.push({ label: 'B', score: baselineScore, rolledBack: false, isBest: false });
  }
  for (const r of rounds) {
    if (r.score !== null) {
      pts.push({
        label: `R${r.round}`,
        score: r.score,
        rolledBack: r.action === 'rollback_regressed',
        isBest: r.action === 'keep_improved' || r.action === 'pass_release',
      });
    }
  }
  if (pts.length === 0) return null;

  const allVals = pts.map((p) => p.score);
  if (targetScore !== null && targetScore !== undefined) allVals.push(targetScore);
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  const span = maxVal - minVal || 1;
  const w = 260;
  const h = 56;
  const padX = 14;
  const padY = 8;

  const coords = pts.map((p, idx) => {
    const x = pts.length === 1 ? w / 2 : padX + (idx / (pts.length - 1)) * (w - padX * 2);
    const y = h - padY - ((p.score - minVal) / span) * (h - padY * 2);
    return { ...p, x, y };
  });

  const poly = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const targetY =
    targetScore !== null && targetScore !== undefined
      ? h - padY - ((targetScore - minVal) / span) * (h - padY * 2)
      : null;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={ariaLabel}
      data-testid="judge-hillclimb-sparkline"
      className="h-14 w-full overflow-visible rounded-lg bg-[var(--bg-surface-subtle)] p-1"
    >
      {targetY !== null && (
        <line
          x1={padX}
          x2={w - padX}
          y1={targetY}
          y2={targetY}
          stroke="var(--color-success)"
          strokeDasharray="3 3"
          strokeOpacity="0.65"
          strokeWidth="1"
        />
      )}
      {coords.length > 1 && (
        <polyline
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={poly}
        />
      )}
      {coords.map((c, idx) => (
        <circle
          key={idx}
          cx={c.x}
          cy={c.y}
          r={c.isBest ? 4 : 3}
          fill={
            c.rolledBack
              ? 'var(--color-redline)'
              : c.isBest
                ? 'var(--color-success)'
                : 'var(--accent-primary)'
          }
          stroke="var(--bg-card)"
          strokeWidth="1.5"
        />
      ))}
    </svg>
  );
}

export function JudgeHealthPanel({
  report,
  canLockDirection = false,
  onReRunSelfCheck,
  onLockDirection,
}: JudgeHealthPanelProps) {
  const { locale, t } = useI18n();
  const [contractOpen, setContractOpen] = useState(false);
  const [checkingSelf, setCheckingSelf] = useState(false);
  const [directionText, setDirectionText] = useState('');
  const [locking, setLocking] = useState(false);

  const latestRound = report.rounds.length > 0 ? report.rounds[report.rounds.length - 1] : null;
  const isHillclimb = report.verifiabilityTier === 'hard_oracle' && report.mode === 'metric_hillclimb';
  const showSelfCheck =
    report.selfCheck.status === 'failed_fake_green' ||
    report.selfCheck.ableToFailProved ||
    report.verifiabilityTier === 'hard_oracle';

  const handleSelfCheck = async () => {
    if (!onReRunSelfCheck || checkingSelf) return;
    setCheckingSelf(true);
    try {
      await onReRunSelfCheck();
    } finally {
      setCheckingSelf(false);
    }
  };

  const handleLockDirection = async () => {
    const trimmed = directionText.trim();
    if (!trimmed || !onLockDirection || locking) return;
    setLocking(true);
    try {
      await onLockDirection(trimmed);
      setDirectionText('');
    } finally {
      setLocking(false);
    }
  };

  return (
    <section
      data-testid="judge-health-panel"
      className="space-y-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            {report.antiCheatStatus === 'flagged' ? (
              <ShieldAlert className="h-4 w-4 text-[var(--color-redline)]" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-[var(--color-success)]" />
            )}
            <span>{t('judge.heading')}</span>
          </span>

          <span
            data-testid="judge-tier-badge"
            title={t(`v4.judge.tierTooltip.${report.verifiabilityTier}` as const)}
            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tierToneClasses(report.verifiabilityTier)}`}
          >
            {localizeVerifiabilityTier(locale, report.verifiabilityTier)}
          </span>

          {report.verifiabilityTier === 'hard_oracle' && (
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
              {localizeJudgeMode(locale, report.mode)}
            </span>
          )}

          {report.latestVerdict && (
            <span
              data-testid="judge-verdict-badge"
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${verdictToneClasses(report.latestVerdict)}`}
            >
              {localizeJudgeVerdict(locale, report.latestVerdict)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span
            data-testid="judge-anticheat-badge"
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              report.antiCheatStatus === 'flagged'
                ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                : 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
            }`}
          >
            {localizeAntiCheatStatus(locale, report.antiCheatStatus)}
          </span>

          <span
            data-testid="judge-nightshift-badge"
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
              report.nightShiftAutoLandAllowed
                ? 'border-[var(--color-success)]/35 bg-[var(--color-success)]/10 text-[var(--color-success)]'
                : 'border-[var(--color-warning)]/40 bg-[var(--color-warning)]/12 text-[var(--color-warning)]'
            }`}
          >
            <MoonStar className="h-3 w-3" />
            {report.nightShiftAutoLandAllowed
              ? t('judge.nightShiftAllowed')
              : t('judge.nightShiftBlocked')}
          </span>

          <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            {t('judge.roundCounter', { current: report.currentRound, max: report.maxRounds })}
          </span>
        </div>
      </div>

      {showSelfCheck && (
        <div
          data-testid="judge-self-check-strip"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
            report.selfCheck.status === 'failed_fake_green'
              ? 'border-[var(--color-redline)]/45 bg-[var(--color-redline)]/10 text-[var(--color-redline)]'
              : report.selfCheck.status === 'passed'
                ? 'border-[var(--color-success)]/30 bg-[var(--color-success)]/8 text-[var(--color-success)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
          }`}
        >
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {report.selfCheck.status === 'failed_fake_green' ? (
              <XCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="font-semibold">{t('judge.selfCheckLabel')}</span>
            <span className="rounded bg-[var(--bg-card)]/70 px-1.5 py-0.5 text-[10px] font-medium">
              {localizeJudgeSelfCheckStatus(locale, report.selfCheck.status)}
            </span>
            <span className="rounded bg-[var(--bg-card)]/50 px-1.5 py-0.5 text-[10px]">
              {t(`judge.selfCheckMode.${report.selfCheck.probeMode}`)}
            </span>
          </div>

          {onReRunSelfCheck && (
            <button
              type="button"
              data-testid="judge-self-check-btn"
              disabled={checkingSelf}
              onClick={() => void handleSelfCheck()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-current/30 bg-[var(--bg-card)]/70 px-2 py-1 text-[10px] font-medium hover:opacity-90 disabled:opacity-45"
            >
              <RefreshCw className={`h-3 w-3 ${checkingSelf ? 'animate-spin' : ''}`} />
              <span>{checkingSelf ? t('judge.selfCheckRunning') : t('judge.selfCheckBtn')}</span>
            </button>
          )}
        </div>
      )}

      {isHillclimb && (
        <div
          data-testid="judge-hillclimb-section"
          className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <TrendingUp className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              <span>{t('judge.hillclimb.heading')}</span>
            </span>
            <div className="tabular-nums flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              {report.baselineScore !== null && (
                <span className="rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[var(--text-secondary)]">
                  {t('judge.hillclimb.baseline', { score: formatScore(report.baselineScore) })}
                </span>
              )}
              {report.bestScore !== null && (
                <span
                  data-testid="judge-best-score"
                  className="rounded-full bg-[var(--color-success)]/15 px-2 py-0.5 font-semibold text-[var(--color-success)]"
                >
                  {t('judge.hillclimb.best', { score: formatScore(report.bestScore) })}
                  {report.bestRef ? ` · ${report.bestRef.slice(0, 7)}` : ''}
                </span>
              )}
              {report.contract.targetScore !== null && report.contract.targetScore !== undefined && (
                <span className="rounded-full border border-[var(--color-success)]/35 px-2 py-0.5 text-[var(--color-success)]">
                  {t('judge.hillclimb.target', { score: formatScore(report.contract.targetScore) })}
                </span>
              )}
            </div>
          </div>

          <HillclimbSparkline
            baselineScore={report.baselineScore}
            rounds={report.rounds}
            targetScore={report.contract.targetScore}
            ariaLabel={t('judge.hillclimb.sparklineAria')}
          />

          {report.rounds.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {report.rounds.map((r) => {
                const rolledBack = r.action === 'rollback_regressed';
                const improved = r.action === 'keep_improved' || r.action === 'pass_release';
                return (
                  <span
                    key={r.round}
                    data-testid={`judge-round-chip-${r.round}`}
                    className={`tabular-nums inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] ${
                      rolledBack
                        ? 'border-[var(--color-redline)]/40 bg-[var(--color-redline)]/10 text-[var(--color-redline)]'
                        : improved
                          ? 'border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {rolledBack && <RotateCcw className="h-3 w-3" />}
                    <span>{t('judge.hillclimb.roundLabel', { round: r.round })}</span>
                    <span className="font-semibold">{formatScore(r.score)}</span>
                    <span>{localizeJudgeAction(locale, r.action)}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {report.verifiabilityTier === 'floor_plus_taste' && (
        <div
          data-testid="judge-floor-taste-section"
          className="space-y-2.5 rounded-xl border border-[var(--color-warning)]/35 bg-[var(--color-warning)]/8 p-3"
        >
          <div className="text-[11px]">
            <div className="font-semibold text-[var(--color-warning)]">
              {t('judge.floor.noFakeScoreTitle')}
            </div>
            <p className="mt-0.5 text-[var(--text-secondary)]">{t('judge.floor.noFakeScoreBody')}</p>
          </div>

          {report.contract.floorChecks.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t('judge.floor.heading')}
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {report.contract.floorChecks.map((fc) => (
                  <div
                    key={fc.id}
                    className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px]"
                  >
                    {fc.passed === true ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                    ) : fc.passed === false ? (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-redline)]" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                    )}
                    <span className="min-w-0 text-[var(--text-primary)]">
                      {localizeFloorCheckLabel(locale, fc.id, fc.label)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {report.comparisonEvidenceNote && (
            <div className="rounded-lg bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
              <span className="mr-1 font-semibold text-[var(--text-primary)]">
                {t('judge.floor.comparisonNoteLabel')}:
              </span>
              {report.comparisonEvidenceNote}
            </div>
          )}
        </div>
      )}

      {report.verifiabilityTier === 'open_exploratory' && (
        <div
          data-testid="judge-exploratory-section"
          className="space-y-2.5 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/8 p-3 text-[11px]"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[var(--accent-primary)]">
            <Compass className="h-3.5 w-3.5" />
            <span>{t('judge.exploratory.heading')}</span>
          </div>
          <p className="text-[var(--text-secondary)]">{t('judge.exploratory.noOracleBody')}</p>

          {report.directionLocked && report.chosenDirection ? (
            <div
              data-testid="judge-direction-locked-banner"
              className="flex items-center gap-1.5 rounded-lg bg-[var(--color-success)]/12 px-2.5 py-1.5 font-medium text-[var(--color-success)]"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                {t('judge.exploratory.lockedBanner', { direction: report.chosenDirection })}
              </span>
            </div>
          ) : (
            canLockDirection &&
            onLockDirection && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  data-testid="judge-lock-direction-input"
                  value={directionText}
                  onChange={(e) => setDirectionText(e.target.value)}
                  placeholder={t('judge.exploratory.inputPlaceholder')}
                  className="min-w-[180px] flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
                />
                <button
                  type="button"
                  data-testid="judge-lock-direction-btn"
                  disabled={!directionText.trim() || locking}
                  onClick={() => void handleLockDirection()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-45"
                >
                  <Lock className="h-3 w-3" />
                  <span>{t('judge.exploratory.lockBtn')}</span>
                </button>
              </div>
            )
          )}
        </div>
      )}

      {latestRound && latestRound.antiCheatFindings.length > 0 && (
        <div
          data-testid="judge-anticheat-findings"
          className="space-y-1.5 rounded-xl border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/8 p-3 text-[11px]"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[var(--color-redline)]">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{t('judge.antiCheat.heading')}</span>
          </div>
          {latestRound.antiCheatFindings.map((af, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-[var(--color-redline)]/25 bg-[var(--bg-card)] px-2.5 py-1.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-[var(--color-redline)]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-redline)]">
                  {localizeAntiCheatViolationKind(locale, af.kind)}
                </span>
                {af.filePath && (
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    {af.filePath}
                  </span>
                )}
              </div>
              <div className="mt-1 text-[var(--text-primary)]">{af.detail}</div>
            </div>
          ))}
        </div>
      )}

      {latestRound && latestRound.redactedClues.length > 0 && (
        <div
          data-testid="judge-redacted-clues"
          className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-[11px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--text-primary)]">
              {t('judge.clues.heading')}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
              <EyeOff className="h-3 w-3" />
              {t('judge.clues.redactedBadge')}
            </span>
          </div>
          <div className="space-y-1">
            {latestRound.redactedClues.map((clue, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5"
              >
                <div className="font-medium text-[var(--text-primary)]">{clue.label}</div>
                <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">{clue.symptom}</div>
              </div>
            ))}
          </div>
          {latestRound.rawCommandForHuman && (
            <div className="mt-2 rounded-lg bg-[var(--bg-terminal)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-terminal)]">
              <div className="mb-0.5 text-[var(--text-terminal-muted)]">
                {t('judge.clues.rawCommandLabel')}
              </div>
              <div>{latestRound.rawCommandForHuman}</div>
            </div>
          )}
        </div>
      )}

      <div className="border-t border-[var(--border-subtle)] pt-2">
        <button
          type="button"
          data-testid="judge-contract-toggle"
          onClick={() => setContractOpen((v) => !v)}
          className="flex w-full items-center gap-1.5 text-left text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          {contractOpen ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
          <span>{t('judge.contract.toggle')}</span>
        </button>
        {contractOpen && (
          <div
            data-testid="judge-contract-body"
            className="mt-2 space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-[11px]"
          >
            <div>
              <div className="font-semibold text-[var(--text-primary)]">
                {t('judge.contract.promotion')}
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
                {report.contract.promotionCriteria.map((p, i) => (
                  <li key={i}>{p}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="font-semibold text-[var(--text-primary)]">
                {t('judge.contract.redlines')}
              </div>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
                {report.contract.antiCheatRedlines.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              <span className="font-semibold">{t('judge.contract.trigger')}: </span>
              {report.contract.selfCheckTriggerHint}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
