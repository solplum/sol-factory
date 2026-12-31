import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileWarning,
  GitBranch,
  History,
  MessageSquareWarning,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { LiveSessionPanel } from '@/components/LiveSessionPanel';
import { SyncedVideoCompare } from '@/components/SyncedVideoCompare';
import { BilingualTextBlock } from '@/components/v2/BilingualTextBlock';
import { CardAdvancedToggles } from '@/components/v2/CardAdvancedToggles';
import { DependencyGateBadge } from '@/components/v2/DependencyGateBadge';
import { EvidenceLadderPanel } from '@/components/v2/EvidenceLadderPanel';
import {
  localizeArtifactKind,
  localizeAuditAction,
  localizeAuditActor,
  localizeAuditDetail,
  localizeBreakerCheck,
  localizeBreakerDetail,
  localizeColumn,
  localizeExternalOp,
  localizeGatekeeperNotes,
  localizeGatekeeperStatus,
  localizeRiskReason,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { diffStats, parseUnifiedDiff, tokenizeCodeLine } from '@/lib/diff';
import { formatBytes, formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';
import type { ActiveView, Card, FactoryDetailResponse, MorningBriefingResponse } from '@/types';

export function buildReviewQueue(
  activeView: ActiveView,
  factoryDetail: FactoryDetailResponse | null,
  briefing: MorningBriefingResponse | null,
  selectedCardId: string | null,
): string[] {
  const boardNeedsYou = (factoryDetail?.cards ?? [])
    .filter((c) => c.columnState === 'needs_you')
    .map((c) => c.id);
  const briefingNeedsYou = (briefing?.pendingRedlines ?? []).map((c) => c.id);

  if (activeView === 'briefing' && briefingNeedsYou.length > 0) {
    return briefingNeedsYou;
  }
  if (boardNeedsYou.length > 0 && (!selectedCardId || boardNeedsYou.includes(selectedCardId))) {
    return boardNeedsYou;
  }
  if (briefingNeedsYou.length > 0 && (!selectedCardId || briefingNeedsYou.includes(selectedCardId))) {
    return briefingNeedsYou;
  }
  return boardNeedsYou;
}

export function canShortcutApproveCard(card: Card | undefined | null): boolean {
  return Boolean(card && card.riskLevel === 'low' && card.columnState === 'needs_you');
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('.xterm'));
}

export function ApprovalCinema() {
  const { locale, t } = useI18n();
  const api = useFactoryStore((s) => s.api);
  const activeView = useFactoryStore((s) => s.activeView);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const briefing = useFactoryStore((s) => s.briefing);
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);
  const cardDetail = useFactoryStore((s) => s.cardDetail);
  const cardLoading = useFactoryStore((s) => s.cardLoading);
  const openCard = useFactoryStore((s) => s.openCard);
  const closeCard = useFactoryStore((s) => s.closeCard);
  const approveCard = useFactoryStore((s) => s.approveCard);
  const rejectCard = useFactoryStore((s) => s.rejectCard);
  const rollbackCard = useFactoryStore((s) => s.rollbackCard);
  const lockUpstreamCard = useFactoryStore((s) => s.lockUpstreamCard);
  const translateCard = useFactoryStore((s) => s.translateCard);
  const bootstrapVerifierSkill = useFactoryStore((s) => s.bootstrapVerifierSkill);
  const auditVerifierSkill = useFactoryStore((s) => s.auditVerifierSkill);
  const verifierSkillByRepo = useFactoryStore((s) => s.verifierSkillByRepo);

  const [explicitConfirm, setExplicitConfirm] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [lockingUpstream, setLockingUpstream] = useState(false);
  const [verifierBusy, setVerifierBusy] = useState(false);

  useEffect(() => {
    setExplicitConfirm(false);
    setRejectOpen(false);
    setFeedback('');
  }, [selectedCardId]);

  const reviewQueue = useMemo(
    () => buildReviewQueue(activeView, factoryDetail, briefing, selectedCardId),
    [activeView, factoryDetail, briefing, selectedCardId],
  );

  const queueIndex = selectedCardId ? reviewQueue.indexOf(selectedCardId) : -1;
  const inReviewQueue = queueIndex !== -1 && reviewQueue.length > 0;

  const goRelative = useCallback(
    (delta: number) => {
      if (!inReviewQueue || reviewQueue.length <= 1) return;
      const nextIdx = (queueIndex + delta + reviewQueue.length) % reviewQueue.length;
      void openCard(reviewQueue[nextIdx]);
    },
    [inReviewQueue, openCard, queueIndex, reviewQueue],
  );

  const advanceAfterResolution = useCallback(
    (resolvedId: string) => {
      const remaining = reviewQueue.filter((id) => id !== resolvedId);
      if (remaining.length > 0) {
        const nextIdx = Math.min(Math.max(0, queueIndex), remaining.length - 1);
        void openCard(remaining[nextIdx]);
      } else {
        closeCard();
      }
    },
    [closeCard, openCard, queueIndex, reviewQueue],
  );

  const card = cardDetail?.card;
  const isRedline = card?.riskLevel === 'high_redline';
  const canApprove = Boolean(
    card &&
      card.columnState !== 'merged' &&
      card.columnState !== 'cancelled' &&
      (!isRedline || explicitConfirm),
  );

  const handleApprove = useCallback(
    async (explicitFlag?: boolean) => {
      if (!card || busy) return;
      const confirmed = explicitFlag ?? (isRedline ? explicitConfirm : false);
      if (isRedline && !confirmed) return;
      if (card.columnState === 'merged' || card.columnState === 'cancelled') return;
      setBusy(true);
      try {
        await approveCard(card.id, confirmed);
        if (inReviewQueue) {
          advanceAfterResolution(card.id);
        }
      } finally {
        setBusy(false);
      }
    },
    [advanceAfterResolution, approveCard, busy, card, explicitConfirm, inReviewQueue, isRedline],
  );

  const handleReject = async () => {
    if (!card || !feedback.trim() || busy) return;
    setBusy(true);
    try {
      await rejectCard(card.id, feedback.trim());
      setRejectOpen(false);
      setFeedback('');
      if (inReviewQueue) {
        advanceAfterResolution(card.id);
      }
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

  useEffect(() => {
    if (!selectedCardId) return;
    const onKey = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeCard();
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key === 'j') {
          e.preventDefault();
          goRelative(1);
          return;
        }
        if (e.key === 'k') {
          e.preventDefault();
          goRelative(-1);
          return;
        }
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        if (canShortcutApproveCard(card)) {
          e.preventDefault();
          void handleApprove(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [card, closeCard, goRelative, handleApprove, selectedCardId]);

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

  const hasMedia = Boolean(
    media.before || media.after || media.proof || media.shotBefore || media.shotAfter,
  );

  const liveRuns = useMemo(() => {
    const runs = cardDetail?.runs ?? [];
    const active = runs.filter(
      (r) => r.status === 'starting' || r.status === 'running' || r.status === 'waiting_human',
    );
    if (!card) return [];
    if (card.columnState === 'building' || card.columnState === 'proving') {
      return active.length > 0 ? active : runs;
    }
    if (card.columnState === 'needs_you' && active.length > 0) {
      return active;
    }
    return [];
  }, [card, cardDetail?.runs]);

  const externalChanges = card?.externalChanges ?? [];
  const subRepoCommits = card?.subRepoCommits ?? [];

  return (
    <AnimatePresence>
      {selectedCardId && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeCard}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />

          <motion.aside
            data-testid="card-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="relative z-10 flex h-full w-full max-w-[780px] flex-col border-l border-[var(--border-card)] bg-[var(--bg-canvas)] shadow-2xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {card && (
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      #{card.seqNumber}
                    </span>
                  )}
                  <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium uppercase text-[var(--text-secondary)]">
                    {card ? localizeColumn(locale, card.columnState) : t('common.loading')}
                  </span>
                  {isRedline && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/15 px-2 py-0.5 text-[10px] font-semibold uppercase"
                      style={{ color: 'var(--color-redline)' }}
                    >
                      <ShieldAlert className="h-3 w-3" />
                      {t('approval.redlineShield')}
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
                      {t('approval.gatekeeperLabel', {
                        status: localizeGatekeeperStatus(locale, card.gatekeeperStatus),
                      })}
                    </span>
                  )}
                </div>
                {card ? (
                  <div className="mt-1.5">
                    <BilingualTextBlock
                      canonicalEn={card.title}
                      displayZh={card.titleZh}
                      translationStatus={card.translationStatus}
                      translating={translating}
                      onTranslate={async () => {
                        setTranslating(true);
                        try {
                          await translateCard(card.id);
                        } finally {
                          setTranslating(false);
                        }
                      }}
                      textClassName="text-base font-semibold tracking-tight text-[var(--text-primary)]"
                    />
                    <DependencyGateBadge
                      card={card}
                      locking={lockingUpstream}
                      onLockUpstream={async (cardId) => {
                        setLockingUpstream(true);
                        try {
                          await lockUpstreamCard(cardId);
                        } finally {
                          setLockingUpstream(false);
                        }
                      }}
                    />
                  </div>
                ) : (
                  <h2 className="mt-1.5 text-base font-semibold tracking-tight text-[var(--text-primary)]">
                    {t('approval.loadingCard')}
                  </h2>
                )}
                {card?.branchName && (
                  <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-[var(--text-muted)]">
                    <GitBranch className="h-3 w-3" />
                    <span>{card.branchName}</span>
                    {card.mergeSha && (
                      <span className="text-[var(--color-success)]">
                        {t('approval.mergedSha', { sha: card.mergeSha.slice(0, 7) })}
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {inReviewQueue && (
                  <div
                    data-testid="review-queue-nav"
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-1"
                  >
                    <button
                      type="button"
                      disabled={reviewQueue.length <= 1}
                      onClick={() => goRelative(-1)}
                      title={t('approval.prevCard')}
                      aria-label={t('approval.prevCard')}
                      className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="tabular-nums px-1 font-mono text-[11px] text-[var(--text-secondary)]">
                      {queueIndex + 1} / {reviewQueue.length}
                    </span>
                    <button
                      type="button"
                      disabled={reviewQueue.length <= 1}
                      onClick={() => goRelative(1)}
                      title={t('approval.nextCard')}
                      aria-label={t('approval.nextCard')}
                      className="flex h-6 w-6 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={closeCard}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  aria-label={t('approval.closeAria')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              {cardLoading && !cardDetail ? (
                <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                  {t('approval.loadingBody')}
                </div>
              ) : cardDetail ? (
                <>
                  {card?.evidenceReport && (
                    <EvidenceLadderPanel
                      report={card.evidenceReport}
                      reproStatus={card.reproStatus}
                      rigorTier={card.rigorTier}
                      effectiveRigorTier={card.effectiveRigorTier}
                      rigorAutoEscalated={card.rigorAutoEscalated}
                      rigorEscalationReason={card.rigorEscalationReason}
                    />
                  )}

                  {liveRuns.length > 0 && <LiveSessionPanel runs={liveRuns} />}

                  {hasMedia && (
                    <section data-testid="proof-cinema-section">
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          {t('approval.proofCinemaHeading')}
                        </h3>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {t('approval.artifactsCount', {
                            count: cardDetail.artifacts.length,
                            artifactWord:
                              cardDetail.artifacts.length === 1
                                ? t('approval.artifactSingular')
                                : t('approval.artifactPlural'),
                          })}
                        </span>
                      </div>
                      <SyncedVideoCompare
                        beforeUrl={media.before}
                        afterUrl={media.after}
                        proofUrl={media.proof}
                        beforePoster={media.shotBefore}
                        afterPoster={media.shotAfter}
                        durationMs={media.durationMs}
                        label={t('video.recordedProofLabel')}
                      />
                    </section>
                  )}

                  {isRedline && card && card.columnState === 'merged' && (
                    <section
                      data-testid="redline-merged-section"
                      className="rounded-2xl border border-[var(--color-success)]/35 bg-[var(--color-success)]/8 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-success)]" />
                        <div className="flex-1">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-success)]">
                            {t('approval.redlineMergedHeading')}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {t('approval.redlineMergedDesc')}
                          </p>
                          {card.riskReasons.length > 0 && (
                            <ul className="mt-2.5 space-y-1">
                              {card.riskReasons.map((reason, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-center gap-2 rounded-lg bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-secondary)]"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                                  <span>{localizeRiskReason(locale, reason)}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </section>
                  )}

                  {isRedline && card && card.columnState !== 'merged' && (
                    <section
                      data-testid="redline-gate-section"
                      className="rounded-2xl border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/8 p-4"
                    >
                      <div className="flex items-start gap-3">
                        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-redline)]" />
                        <div className="flex-1">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-redline)]">
                            {t('approval.redlineHeading')}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {t('approval.redlineDesc')}
                          </p>
                          <ul className="mt-2.5 space-y-1">
                            {(card.riskReasons.length > 0
                              ? card.riskReasons
                              : [t('approval.redlineFallbackReason')]
                            ).map((reason, idx) => (
                              <li
                                key={idx}
                                className="flex items-center gap-2 rounded-lg bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--color-redline)]"
                              >
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>{localizeRiskReason(locale, reason)}</span>
                              </li>
                            ))}
                          </ul>

                          <label className="mt-3 flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--color-redline)]/40 bg-[var(--bg-surface-subtle)] px-3 py-2.5 text-xs font-medium text-[var(--text-primary)]">
                            <input
                              type="checkbox"
                              checked={explicitConfirm}
                              onChange={(e) => setExplicitConfirm(e.target.checked)}
                              className="h-4 w-4 accent-[var(--color-redline)]"
                            />
                            <span>{t('approval.redlineCheckbox')}</span>
                          </label>
                        </div>
                      </div>
                    </section>
                  )}

                  {externalChanges.length > 0 && (
                    <section data-testid="external-changes-section">
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <FileWarning className="h-3.5 w-3.5" />
                        {t('approval.externalChangesHeading')}
                      </h3>
                      <div className="space-y-1.5">
                        {externalChanges.map((chg, idx) => {
                          const escalated =
                            chg.sensitive || chg.op !== 'create' || chg.existsAtTarget || Boolean(chg.reasonCode);
                          return (
                            <div
                              key={`${chg.targetPath}-${idx}`}
                              className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
                                escalated
                                  ? 'border-[var(--color-redline)]/40 bg-[var(--color-redline)]/8'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)]'
                              }`}
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      escalated
                                        ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                                        : 'bg-[var(--bg-pill)] text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    {localizeExternalOp(locale, chg.op)}
                                  </span>
                                  <span className="truncate font-mono text-[var(--text-primary)]">
                                    {chg.targetPath}
                                  </span>
                                </div>
                                {chg.reasonCode && (
                                  <div className="mt-1 text-[10px] text-[var(--color-redline)]">
                                    {localizeRiskReason(locale, chg.reasonCode)}
                                  </div>
                                )}
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  escalated
                                    ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                                    : 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                                }`}
                              >
                                {escalated
                                  ? t('approval.externalRedlineBadge')
                                  : t('approval.externalSafeBadge')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {subRepoCommits.length > 0 && (
                    <section data-testid="sub-repo-commits-section">
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <GitBranch className="h-3.5 w-3.5" />
                        {t('approval.subRepoCommitsHeading')}
                      </h3>
                      <div className="space-y-1.5">
                        {subRepoCommits.map((sub, idx) => (
                          <div
                            key={`${sub.relPath}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 font-mono text-[11px]"
                          >
                            <div className="flex items-center gap-2 text-[var(--text-primary)]">
                              <span>{sub.relPath}</span>
                              <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                                {sub.targetBranch}
                              </span>
                            </div>
                            <span className="text-[10px] text-[var(--color-success)]">
                              {sub.baseSha.slice(0, 7)} → {sub.mergeSha.slice(0, 7)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {cardDetail.breakerReport && (
                    <section data-testid="breaker-section">
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('approval.breakerHeading')}
                      </h3>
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
                            {cardDetail.breakerReport.passed
                              ? t('approval.breakerPassed')
                              : t('approval.breakerFailed')}
                          </span>
                          <span className="tabular-nums rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2.5 py-1 font-mono text-[10px] text-[var(--text-secondary)]">
                            {t('approval.consoleErrors', {
                              count: cardDetail.breakerReport.consoleErrors.length,
                            })}
                          </span>
                          <span className="tabular-nums rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2.5 py-1 font-mono text-[10px] text-[var(--text-secondary)]">
                            {t('approval.pageErrors', {
                              count: cardDetail.breakerReport.pageErrors.length,
                            })}
                          </span>
                          <span className="tabular-nums rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2.5 py-1 font-mono text-[10px] text-[var(--text-secondary)]">
                            {t('approval.failedRequests', {
                              count: cardDetail.breakerReport.failedRequests.length,
                            })}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {cardDetail.breakerReport.checks.map((chk, idx) => (
                            <div
                              key={idx}
                              className="flex items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-[11px]"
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
                                  {localizeBreakerCheck(locale, chk.check)}
                                </div>
                                <div className="text-[10px] text-[var(--text-muted)]">
                                  {localizeBreakerDetail(locale, chk.check, chk.detail)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>
                  )}

                  {(card?.description || card?.gatekeeperNotes) && (
                    <section className="space-y-2">
                      {card.description && (
                        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3">
                          <BilingualTextBlock
                            canonicalEn={card.description}
                            displayZh={card.descriptionZh}
                            translationStatus={card.translationStatus}
                            translating={translating}
                            onTranslate={async () => {
                              setTranslating(true);
                              try {
                                await translateCard(card.id);
                              } finally {
                                setTranslating(false);
                              }
                            }}
                            textClassName="text-xs leading-relaxed text-[var(--text-secondary)]"
                          />
                        </div>
                      )}
                      {card.gatekeeperNotes && (
                        <div className="rounded-xl border border-[var(--color-link)]/25 bg-[var(--color-link)]/8 p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                          <span className="font-semibold text-[var(--color-link)]">
                            {t('approval.gatekeeperNotes')}{' '}
                          </span>
                          {localizeGatekeeperNotes(locale, card.gatekeeperNotes)}
                        </div>
                      )}
                    </section>
                  )}

                  {card && (
                    <section>
                      <CardAdvancedToggles
                        arenaEnabled={card.arenaEnabled ?? false}
                        formalVerifyEnabled={card.formalVerifyEnabled ?? false}
                        readOnly
                        verifierSkill={
                          verifierSkillByRepo[card.repoId] ??
                          factoryDetail?.verifierSkill ??
                          null
                        }
                        verifierBusy={verifierBusy}
                        onBootstrapVerifierSkill={async () => {
                          setVerifierBusy(true);
                          try {
                            await bootstrapVerifierSkill(card.repoId);
                          } finally {
                            setVerifierBusy(false);
                          }
                        }}
                        onAuditVerifierSkill={async () => {
                          setVerifierBusy(true);
                          try {
                            await auditVerifierSkill(card.repoId);
                          } finally {
                            setVerifierBusy(false);
                          }
                        }}
                        compact
                      />
                    </section>
                  )}

                  {diffLines.length > 0 && (
                    <section data-testid="unified-diff-section">
                      <div className="mb-2 flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          {t('approval.diffHeading')}
                        </h3>
                        <div className="tabular-nums flex items-center gap-2 font-mono text-[10px]">
                          <span style={{ color: 'var(--syntax-inserted)' }}>+{stats.added}</span>
                          <span style={{ color: 'var(--syntax-deleted)' }}>-{stats.deleted}</span>
                          <span className="text-[var(--text-muted)]">
                            {t('approval.diffFiles', { count: stats.files })}
                          </span>
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] font-mono text-[11px] text-[var(--text-terminal)]">
                        <div className="max-h-[380px] overflow-auto">
                          {diffLines.map((line, i) => {
                            if (line.kind === 'meta' || line.kind === 'hunk') {
                              return (
                                <div
                                  key={i}
                                  className={`px-3 py-0.5 text-[10px] ${
                                    line.kind === 'hunk'
                                      ? 'bg-[var(--color-link)]/15 text-[var(--color-link)]'
                                      : 'border-b border-white/10 bg-[var(--bg-terminal)] text-[var(--text-terminal-muted)]'
                                  }`}
                                >
                                  {line.text}
                                </div>
                              );
                            }

                            const tokens = tokenizeCodeLine(line.text);
                            const bg =
                              line.kind === 'add'
                                ? 'color-mix(in srgb, var(--syntax-inserted) 14%, transparent)'
                                : line.kind === 'del'
                                  ? 'color-mix(in srgb, var(--syntax-deleted) 14%, transparent)'
                                  : 'transparent';
                            const sign = line.kind === 'add' ? '+' : line.kind === 'del' ? '-' : ' ';
                            const signColor =
                              line.kind === 'add'
                                ? 'var(--syntax-inserted)'
                                : line.kind === 'del'
                                  ? 'var(--syntax-deleted)'
                                  : 'var(--text-terminal-muted)';

                            return (
                              <div
                                key={i}
                                className="flex whitespace-pre leading-5"
                                style={{ backgroundColor: bg }}
                              >
                                <span className="tabular-nums w-10 shrink-0 select-none px-1.5 text-right text-[10px] text-[var(--text-terminal-muted)]">
                                  {line.oldNum ?? ''}
                                </span>
                                <span className="tabular-nums w-10 shrink-0 select-none px-1.5 text-right text-[10px] text-[var(--text-terminal-muted)]">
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
                    </section>
                  )}

                  {cardDetail.artifacts.length > 0 && (
                    <section data-testid="captured-artifacts-section">
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('approval.capturedArtifacts')}
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {cardDetail.artifacts.map((art) => (
                          <div
                            key={art.id}
                            className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-secondary)]"
                          >
                            <span className="text-[var(--text-primary)]">
                              {localizeArtifactKind(locale, art.kind)}
                            </span>{' '}
                            · {formatBytes(art.byteSize)}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {cardDetail.auditEvents.length > 0 && (
                    <section>
                      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        <History className="h-3.5 w-3.5" />
                        {t('approval.auditTrail')}
                      </h3>
                      <div className="space-y-1.5">
                        {cardDetail.auditEvents.map((evt) => (
                          <div
                            key={evt.id}
                            className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[11px]"
                          >
                            <div>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {localizeAuditAction(locale, evt.action)}
                              </span>{' '}
                              <span className="text-[var(--text-muted)]">
                                {t('approval.auditBy', {
                                  actor: localizeAuditActor(locale, evt.actor),
                                })}
                              </span>
                              {evt.detail && (
                                <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
                                  {localizeAuditDetail(locale, evt.action, evt.detail)}
                                </div>
                              )}
                            </div>
                            <span className="shrink-0 whitespace-nowrap text-[10px] text-[var(--text-muted)]">
                              {formatRelativeTime(evt.ts, locale)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              ) : null}
            </div>

            {card && (
              <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
                {rejectOpen && (
                  <div className="mb-3 space-y-2 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-card)] p-3">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)]">
                      <MessageSquareWarning className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                      {t('approval.rejectHeading')}
                    </div>
                    <textarea
                      rows={2}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder={t('approval.rejectPlaceholder')}
                      className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setRejectOpen(false)}
                        className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="button"
                        disabled={!feedback.trim() || busy}
                        onClick={() => void handleReject()}
                        className="rounded-lg bg-[var(--color-redline)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        {t('approval.sendRework')}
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
                        className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--color-warning)]/45 bg-[var(--color-warning)]/10 px-3.5 py-2 text-xs font-semibold text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20 disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t('approval.rollbackMerge')}
                      </button>
                    )}

                    {card.columnState !== 'merged' && card.columnState !== 'cancelled' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejectOpen((v) => !v)}
                        className="flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--color-redline)]/50 hover:text-[var(--text-primary)]"
                      >
                        {t('approval.rejectBtn')}
                      </button>
                    )}

                    {inReviewQueue && (
                      <span className="hidden text-[10px] text-[var(--text-muted)] sm:inline">
                        {t('approval.shortcutHint')}
                      </span>
                    )}
                  </div>

                  {card.columnState !== 'merged' && card.columnState !== 'cancelled' && (
                    <button
                      type="button"
                      disabled={!canApprove || busy}
                      onClick={() => void handleApprove()}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-xl px-5 py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                      style={{
                        backgroundColor: isRedline ? 'var(--color-redline)' : 'var(--accent-primary)',
                        color: isRedline ? '#FFFFFF' : 'var(--accent-primary-fg)',
                      }}
                    >
                      <Check className="h-4 w-4" />
                      {isRedline
                        ? t('approval.confirmMergeRedline')
                        : t('approval.approveAndMerge')}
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
