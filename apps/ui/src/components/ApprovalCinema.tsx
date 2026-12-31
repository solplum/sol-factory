import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  GitBranch,
  History,
  MessageSquareWarning,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { SyncedVideoCompare } from '@/components/SyncedVideoCompare';
import { diffStats, parseUnifiedDiff, tokenizeCodeLine } from '@/lib/diff';
import { formatBytes, formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';

export function ApprovalCinema() {
  const api = useFactoryStore((s) => s.api);
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);
  const cardDetail = useFactoryStore((s) => s.cardDetail);
  const cardLoading = useFactoryStore((s) => s.cardLoading);
  const closeCard = useFactoryStore((s) => s.closeCard);
  const approveCard = useFactoryStore((s) => s.approveCard);
  const rejectCard = useFactoryStore((s) => s.rejectCard);
  const rollbackCard = useFactoryStore((s) => s.rollbackCard);

  const [explicitConfirm, setExplicitConfirm] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setExplicitConfirm(false);
    setRejectOpen(false);
    setFeedback('');
  }, [selectedCardId]);

  useEffect(() => {
    if (!selectedCardId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCard();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedCardId, closeCard]);

  const diffLines = useMemo(
    () => parseUnifiedDiff(cardDetail?.diffPatch ?? ''),
    [cardDetail?.diffPatch],
  );
  const stats = useMemo(() => diffStats(diffLines), [diffLines]);

  const media = useMemo(() => {
    if (!api || !cardDetail) {
      return { before: null, after: null, proof: null, shotBefore: null, shotAfter: null, durationMs: null };
    }
    const arts = cardDetail.artifacts;
    const before = arts.find((a) => a.kind === 'before_mp4');
    const after = arts.find((a) => a.kind === 'after_mp4');
    const proof = arts.find((a) => a.kind === 'video_mp4');
    const shotBefore = arts.find((a) => a.kind === 'screenshot_before');
    const shotAfter = arts.find((a) => a.kind === 'screenshot_after');
    return {
      before: before ? api.artifactStreamUrl(before.streamUrl || before.id) : null,
      after: after ? api.artifactStreamUrl(after.streamUrl || after.id) : null,
      proof: proof ? api.artifactStreamUrl(proof.streamUrl || proof.id) : null,
      shotBefore: shotBefore ? api.artifactStreamUrl(shotBefore.streamUrl || shotBefore.id) : null,
      shotAfter: shotAfter ? api.artifactStreamUrl(shotAfter.streamUrl || shotAfter.id) : null,
      durationMs: proof?.durationMs ?? after?.durationMs ?? before?.durationMs ?? null,
    };
  }, [api, cardDetail]);

  const card = cardDetail?.card;
  const isRedline = card?.riskLevel === 'high_redline';
  const canApprove = Boolean(
    card &&
      card.columnState !== 'merged' &&
      card.columnState !== 'cancelled' &&
      (!isRedline || explicitConfirm),
  );

  const handleApprove = async () => {
    if (!card || !canApprove || busy) return;
    setBusy(true);
    try {
      await approveCard(card.id, isRedline ? explicitConfirm : false);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!card || !feedback.trim() || busy) return;
    setBusy(true);
    try {
      await rejectCard(card.id, feedback.trim());
      setRejectOpen(false);
      setFeedback('');
    } finally {
      setBusy(false);
    }
  };

  const handleRollback = async () => {
    if (!card || busy) return;
    setBusy(true);
    try {
      await rollbackCard(card.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {selectedCardId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCard}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />

          {/* Drawer */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="relative z-10 flex h-full w-full max-w-[780px] flex-col border-l border-[var(--border-card)] bg-[var(--bg-canvas)] shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {card && (
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      #{card.seqNumber}
                    </span>
                  )}
                  <span className="rounded-full border border-[var(--border-card)] bg-white/5 px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--text-secondary)]">
                    {card?.columnState.replace('_', ' ') ?? 'loading'}
                  </span>
                  {isRedline && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/15 px-2 py-0.5 text-[10px] font-semibold uppercase"
                      style={{ color: 'var(--color-redline)' }}
                    >
                      <ShieldAlert className="h-3 w-3" />
                      Redline Shield
                    </span>
                  )}
                  {card?.gatekeeperStatus && (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        card.gatekeeperStatus === 'PASS'
                          ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                          : card.gatekeeperStatus === 'FAIL'
                            ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                            : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
                      }`}
                    >
                      Gatekeeper: {card.gatekeeperStatus}
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                  {card?.title ?? 'Loading card…'}
                </h2>
                {card?.branchName && (
                  <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-[var(--text-muted)]">
                    <GitBranch className="h-3 w-3" />
                    <span>{card.branchName}</span>
                    {card.mergeSha && (
                      <span className="text-[var(--color-success)]">
                        merged {card.mergeSha.slice(0, 7)}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={closeCard}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                aria-label="Close approval drawer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              {cardLoading && !cardDetail ? (
                <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                  Loading proof artifacts, breaker report, and unified diff…
                </div>
              ) : cardDetail ? (
                <>
                  {/* 10-Second Before / After Proof Cinema */}
                  <section>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Proof Cinema (HTTP 206 VideoToolbox)
                      </h3>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {cardDetail.artifacts.length} artifact
                        {cardDetail.artifacts.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <SyncedVideoCompare
                      beforeUrl={media.before}
                      afterUrl={media.after}
                      proofUrl={media.proof}
                      beforePoster={media.shotBefore}
                      afterPoster={media.shotAfter}
                      durationMs={media.durationMs}
                      label="Recorded proof"
                    />
                  </section>

                  {/* Deterministic Redline Shield Panel */}
                  {isRedline && card && (
                    <section className="rounded-2xl border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/8 p-4">
                      <div className="flex items-start gap-3">
                        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-redline)]" />
                        <div className="flex-1">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-redline)]">
                            Redline Shield — Explicit Confirmation Required
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            This change cannot be auto-merged or approved via bulk Approve All.
                            Review each triggered redline reason below before unlocking Approve.
                          </p>
                          <ul className="mt-2.5 space-y-1">
                            {(card.riskReasons.length > 0
                              ? card.riskReasons
                              : ['Flagged as high-risk redline change by static diff scanner']
                            ).map((reason, idx) => (
                              <li
                                key={idx}
                                className="flex items-center gap-2 rounded-lg bg-black/25 px-2.5 py-1.5 font-mono text-[11px] text-[var(--color-redline)]"
                              >
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>{reason}</span>
                              </li>
                            ))}
                          </ul>

                          {card.columnState !== 'merged' && (
                            <label className="mt-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--color-redline)]/40 bg-black/30 px-3 py-2.5 text-xs font-medium text-[var(--text-primary)]">
                              <input
                                type="checkbox"
                                checked={explicitConfirm}
                                onChange={(e) => setExplicitConfirm(e.target.checked)}
                                className="h-4 w-4 accent-[var(--color-redline)]"
                              />
                              <span>
                                I reviewed the diff, proof, and redline reasons and explicitly
                                approve merging this high-risk change.
                              </span>
                            </label>
                          )}
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Adversarial Breaker Report */}
                  <section>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Adversarial Breaker
                    </h3>
                    {cardDetail.breakerReport ? (
                      <div className="forge-surface rounded-2xl p-4">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              cardDetail.breakerReport.passed
                                ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                                : 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                            }`}
                          >
                            {cardDetail.breakerReport.passed ? (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5" />
                            )}
                            {cardDetail.breakerReport.passed ? 'Breaker Passed' : 'Breaker Failed'}
                          </span>
                          <span className="tabular-nums rounded-full border border-[var(--border-subtle)] bg-white/5 px-2.5 py-1 font-mono text-[10px] text-[var(--text-secondary)]">
                            consoleErrors: {cardDetail.breakerReport.consoleErrors.length}
                          </span>
                          <span className="tabular-nums rounded-full border border-[var(--border-subtle)] bg-white/5 px-2.5 py-1 font-mono text-[10px] text-[var(--text-secondary)]">
                            pageErrors: {cardDetail.breakerReport.pageErrors.length}
                          </span>
                          <span className="tabular-nums rounded-full border border-[var(--border-subtle)] bg-white/5 px-2.5 py-1 font-mono text-[10px] text-[var(--text-secondary)]">
                            failedRequests: {cardDetail.breakerReport.failedRequests.length}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {cardDetail.breakerReport.checks.map((chk, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-2.5 py-2 text-[11px]"
                            >
                              {chk.status === 'pass' ? (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                              ) : chk.status === 'warn' ? (
                                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-warning)]" />
                              ) : (
                                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-redline)]" />
                              )}
                              <div className="min-w-0">
                                <div className="font-medium text-[var(--text-primary)]">
                                  {chk.check}
                                </div>
                                <div className="text-[10px] text-[var(--text-muted)]">
                                  {chk.detail}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-3 text-xs text-[var(--text-muted)]">
                        No Breaker report captured for this card yet.
                      </div>
                    )}
                  </section>

                  {/* Description & Gatekeeper Notes */}
                  {(card?.description || card?.gatekeeperNotes) && (
                    <section className="space-y-2">
                      {card.description && (
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                          {card.description}
                        </div>
                      )}
                      {card.gatekeeperNotes && (
                        <div className="rounded-xl border border-[var(--color-link)]/25 bg-[var(--color-link)]/8 p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                          <span className="font-semibold text-[var(--color-link)]">
                            Visual Gatekeeper:{' '}
                          </span>
                          {card.gatekeeperNotes}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Unified Git Diff */}
                  <section>
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Unified Git Diff
                      </h3>
                      <div className="tabular-nums flex items-center gap-2 font-mono text-[10px]">
                        <span style={{ color: 'var(--syntax-inserted)' }}>+{stats.added}</span>
                        <span style={{ color: 'var(--syntax-deleted)' }}>-{stats.deleted}</span>
                        <span className="text-[var(--text-muted)]">{stats.files} file(s)</span>
                      </div>
                    </div>

                    {diffLines.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-4 text-xs text-[var(--text-muted)]">
                        No diff patch recorded yet.
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] font-mono text-[11px]">
                        <div className="max-h-[380px] overflow-auto">
                          {diffLines.map((line, i) => {
                            if (line.kind === 'meta' || line.kind === 'hunk') {
                              return (
                                <div
                                  key={i}
                                  className={`px-3 py-0.5 text-[10px] ${
                                    line.kind === 'hunk'
                                      ? 'bg-[var(--color-link)]/10 text-[var(--color-link)]'
                                      : 'bg-white/4 text-[var(--text-muted)]'
                                  }`}
                                >
                                  {line.text}
                                </div>
                              );
                            }

                            const tokens = tokenizeCodeLine(line.text);
                            const bg =
                              line.kind === 'add'
                                ? 'color-mix(in srgb, var(--syntax-inserted) 12%, transparent)'
                                : line.kind === 'del'
                                  ? 'color-mix(in srgb, var(--syntax-deleted) 12%, transparent)'
                                  : 'transparent';
                            const sign = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' ';
                            const signColor =
                              line.kind === 'add'
                                ? 'var(--syntax-inserted)'
                                : line.kind === 'del'
                                  ? 'var(--syntax-deleted)'
                                  : 'var(--text-muted)';

                            return (
                              <div
                                key={i}
                                className="flex whitespace-pre leading-5"
                                style={{ backgroundColor: bg }}
                              >
                                <span className="tabular-nums w-10 shrink-0 select-none px-1.5 text-right text-[10px] text-[var(--text-muted)]">
                                  {line.oldNum ?? ''}
                                </span>
                                <span className="tabular-nums w-10 shrink-0 select-none px-1.5 text-right text-[10px] text-[var(--text-muted)]">
                                  {line.newNum ?? ''}
                                </span>
                                <span
                                  className="w-4 shrink-0 select-none text-center"
                                  style={{ color: signColor }}
                                >
                                  {sign}
                                </span>
                                <span className="pr-4">
                                  {tokens.map((tok, ti) => (
                                    <span
                                      key={ti}
                                      style={tok.colorVar ? { color: tok.colorVar } : undefined}
                                    >
                                      {tok.text}
                                    </span>
                                  ))}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>

                  {/* Artifacts metadata */}
                  {cardDetail.artifacts.length > 0 && (
                    <section>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        Captured Artifacts
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {cardDetail.artifacts.map((art) => (
                          <div
                            key={art.id}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-secondary)]"
                          >
                            <span className="text-[var(--text-primary)]">{art.kind}</span> ·{' '}
                            {formatBytes(art.byteSize)}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Audit Events */}
                  {cardDetail.auditEvents.length > 0 && (
                    <section>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <History className="h-3.5 w-3.5" />
                        Audit Trail
                      </h3>
                      <div className="space-y-1.5">
                        {cardDetail.auditEvents.map((evt) => (
                          <div
                            key={evt.id}
                            className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[11px]"
                          >
                            <div>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {evt.action}
                              </span>{' '}
                              <span className="text-[var(--text-muted)]">by {evt.actor}</span>
                              {evt.detail && (
                                <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                                  {evt.detail}
                                </div>
                              )}
                            </div>
                            <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                              {formatRelativeTime(evt.ts)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              ) : null}
            </div>

            {/* Footer Action Bar */}
            {card && (
              <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
                {rejectOpen && (
                  <div className="mb-3 space-y-2 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-card)] p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                      <MessageSquareWarning className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      Reject with feedback (triggers rework + Rule Steward)
                    </div>
                    <textarea
                      rows={2}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Explain what should change so the builder fixes it and Rule Steward learns…"
                      className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRejectOpen(false)}
                        className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={!feedback.trim() || busy}
                        onClick={() => void handleReject()}
                        className="rounded-lg bg-[var(--color-redline)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        Send back for rework
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {card.columnState === 'merged' && !card.reverted && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRollback()}
                        className="flex items-center gap-1.5 rounded-xl border border-[var(--color-warning)]/45 bg-[var(--color-warning)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20 disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Rollback Merge
                      </button>
                    )}

                    {card.columnState !== 'merged' && card.columnState !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejectOpen((v) => !v)}
                        className="flex items-center gap-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--color-redline)]/50 hover:text-[var(--text-primary)]"
                      >
                        Reject with feedback
                      </button>
                    )}
                  </div>

                  {card.columnState !== 'merged' && card.columnState !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={!canApprove || busy}
                      onClick={() => void handleApprove()}
                      className="flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-semibold text-[#0B0C0F] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                      style={{
                        backgroundColor: isRedline ? 'var(--color-redline)' : 'var(--accent-primary)',
                        color: isRedline ? '#FFFFFF' : '#0B0C0F',
                      }}
                    >
                      <Check className="h-4 w-4" />
                      {isRedline ? 'Confirm & Merge Redline' : 'Approve & Merge'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
