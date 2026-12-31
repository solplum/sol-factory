import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sunrise,
} from 'lucide-react';
import { SyncedVideoCompare } from '@/components/SyncedVideoCompare';
import { useFactoryStore } from '@/store/factoryStore';

export function MorningBriefing() {
  const api = useFactoryStore((s) => s.api);
  const briefing = useFactoryStore((s) => s.briefing);
  const openCard = useFactoryStore((s) => s.openCard);
  const rollbackCard = useFactoryStore((s) => s.rollbackCard);
  const approveRule = useFactoryStore((s) => s.approveRule);
  const ignoreRule = useFactoryStore((s) => s.ignoreRule);
  const refreshBriefing = useFactoryStore((s) => s.refreshBriefing);

  const [noiseOpen, setNoiseOpen] = useState(false);

  if (!briefing) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
        Loading Morning Briefing…
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-[1160px] space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-2xl"
              style={{
                background: 'linear-gradient(135deg, rgba(249,115,22,0.28) 0%, rgba(245,158,11,0.12) 100%)',
                color: 'var(--accent-primary)',
              }}
            >
              <Sunrise className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]">
                Morning Briefing
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                30-second digest · {briefing.autoMerged.length} auto-merged ·{' '}
                {briefing.pendingRedlines.length} redlines waiting · {briefing.pendingRules.length}{' '}
                rule proposals
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void refreshBriefing()}
            className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Refresh digest
          </button>
        </div>

        {/* Auto-merged section */}
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--color-success)]" />
            Auto-merged overnight ({briefing.autoMerged.length})
          </h2>
          {briefing.autoMerged.length === 0 ? (
            <div className="forge-surface rounded-2xl p-6 text-center text-xs text-[var(--text-muted)]">
              No cards were auto-merged in the last window.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {briefing.autoMerged.map(({ card, proofArtifactId, proofStreamUrl }) => {
                const videoSrc =
                  api && (proofStreamUrl || proofArtifactId)
                    ? api.artifactStreamUrl(proofStreamUrl || proofArtifactId!)
                    : null;
                return (
                  <div
                    key={card.id}
                    className="forge-surface flex flex-col gap-3 rounded-2xl p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => void openCard(card.id)}
                        className="text-left"
                      >
                        <div className="font-mono text-[10px] text-[var(--color-success)]">
                          #{card.seqNumber} · {card.mergeSha?.slice(0, 7) ?? 'merged'}
                        </div>
                        <div className="mt-0.5 text-sm font-semibold text-[var(--text-primary)] hover:underline">
                          {card.title}
                        </div>
                      </button>
                      {!card.reverted ? (
                        <button
                          type="button"
                          onClick={() => void rollbackCard(card.id)}
                          className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 px-2.5 py-1 text-[11px] font-medium text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Rollback
                        </button>
                      ) : (
                        <span className="rounded-lg bg-white/8 px-2 py-1 text-[10px] text-[var(--text-muted)]">
                          Reverted
                        </span>
                      )}
                    </div>

                    <div className="h-44">
                      <SyncedVideoCompare proofUrl={videoSrc} compact label="proof.mp4" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Pending Redlines */}
        <section>
          <h2 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-redline)]">
            <ShieldAlert className="h-3.5 w-3.5" />
            Pending Redlines ({briefing.pendingRedlines.length})
          </h2>
          {briefing.pendingRedlines.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-5 text-xs text-[var(--text-muted)]">
              No high-risk redline changes waiting.
            </div>
          ) : (
            <div className="space-y-2.5">
              {briefing.pendingRedlines.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => void openCard(card.id)}
                  className="flex w-full items-center justify-between gap-4 rounded-2xl border border-[var(--color-redline)]/40 bg-[var(--color-redline)]/8 p-4 text-left transition-colors hover:border-[var(--color-redline)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-[var(--color-redline)]">
                        #{card.seqNumber}
                      </span>
                      <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                        {card.title}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[var(--text-secondary)]">
                      {card.riskReasons.join(' · ') || 'Explicit human confirmation required'}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[var(--color-redline)] px-3 py-1.5 text-xs font-semibold text-white">
                    Review →
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Pending Rules */}
        <section>
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Pending Rule Steward Proposals ({briefing.pendingRules.length})
          </h2>
          {briefing.pendingRules.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-5 text-xs text-[var(--text-muted)]">
              No rules waiting for your decision.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {briefing.pendingRules.map((rule) => (
                <div
                  key={rule.id}
                  className="forge-surface flex flex-col justify-between gap-3 rounded-2xl p-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-[var(--accent-primary)]/18 px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--accent-primary)]">
                        {rule.verdict}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {rule.targetFile ?? 'AGENTS.md'}
                      </span>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-primary)]">
                      {rule.ruleText}
                    </p>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">{rule.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void approveRule(rule.id)}
                      className="flex-1 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F]"
                    >
                      Approve rule
                    </button>
                    <button
                      type="button"
                      onClick={() => void ignoreRule(rule.id)}
                      className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                    >
                      Ignore
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Collapsed Rejected Noise Counter */}
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]">
          <button
            type="button"
            onClick={() => setNoiseOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <span className="flex items-center gap-2 font-medium">
              {noiseOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              Filtered noise & rejected rules
            </span>
            <span className="tabular-nums rounded-full bg-white/6 px-2.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              {briefing.rejectedNoiseCount} dropped
            </span>
          </button>
          {noiseOpen && (
            <div className="border-t border-[var(--border-subtle)] px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)]">
              Rule Steward automatically discarded {briefing.rejectedNoiseCount} one-off or noisy
              rejection item(s) to keep repository memory crisp and bloat-free. Inspect full audit
              history in the Rule Steward tab.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
