import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Code2,
  Cpu,
  FileWarning,
  GitBranch,
  Lock,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { CardThreadPanel } from '@/components/CardThreadPanel';
import { JudgeHealthPanel } from '@/components/JudgeHealthPanel';
import { LiveSessionPanel } from '@/components/LiveSessionPanel';
import { PlainFlowDiagram } from '@/components/PlainFlowDiagram';
import { SyncedVideoCompare } from '@/components/SyncedVideoCompare';
import { TenSecondDecisionCard } from '@/components/TenSecondDecisionCard';
import { BilingualTextBlock } from '@/components/v2/BilingualTextBlock';
import { CardAdvancedToggles } from '@/components/v2/CardAdvancedToggles';
import { DependencyGateBadge } from '@/components/v2/DependencyGateBadge';
import { EvidenceLadderPanel } from '@/components/v2/EvidenceLadderPanel';
import { RigorTierSelector } from '@/components/v2/RigorTierSelector';
import {
  localizeArtifactKind,
  localizeAuditAction,
  localizeAuditActor,
  localizeAuditDetail,
  localizeBreakerCheck,
  localizeBreakerDetail,
  localizeColumn,
  localizeEffort,
  localizeEngineLabel,
  localizeExternalOp,
  localizeGatekeeperNotes,
  localizeGatekeeperStatus,
  localizeRiskReason,
  localizeRole,
  localizeStageStep,
  localizeVerifiabilityTier,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import {
  extractDiffFileSummaries,
  parseUnifiedDiff,
  quickDiffStats,
  tokenizeCodeLine,
  type DiffLine,
} from '@/lib/diff';
import { formatBytes, formatRelativeTime } from '@/lib/format';
import { DRAWER_SPRING, Keycap, PILL_SPRING } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';
import type {
  ActiveView,
  Card,
  CardMessage,
  CardStageStep,
  FactoryDetailResponse,
  FlowDiagramEdge,
  FlowDiagramNode,
  FlowDiagramSpec,
  MorningBriefingResponse,
} from '@/types';

const STAGE_STEPS: CardStageStep[] = ['reproduce', 'code', 'clean', 'verify'];

export function parseMermaidFlowDiagram(mermaid: string): FlowDiagramSpec | null {
  const raw = mermaid.trim();
  if (!raw) return null;
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));

  let direction: 'LR' | 'TD' = 'LR';
  const nodesMap = new Map<string, FlowDiagramNode>();
  const edges: FlowDiagramEdge[] = [];

  const registerNode = (token: string): string | null => {
    const clean = token.trim().replace(/;$/, '');
    if (!clean) return null;
    const match = clean.match(/^([A-Za-z0-9_-]+)\s*(?:\[\s*"?([^"\]]+)"?\s*\]|\(\s*"?([^")]+)"?\s*\)|\{\s*"?([^"}]+)"?\s*\})?$/);
    if (!match) return null;
    const id = match[1];
    const label = (match[2] ?? match[3] ?? match[4] ?? id).trim();
    const isFaultNode = /fail|fault|inject|catch|error|assert|阻断|故障|报错|反例/i.test(label);
    const existing = nodesMap.get(id);
    if (!existing || (existing.label === id && label !== id)) {
      nodesMap.set(id, { id, label, changed: isFaultNode || existing?.changed });
    }
    return id;
  };

  for (const line of lines) {
    const dirMatch = line.match(/^(?:flowchart|graph)\s+(LR|TD|TB|RL)/i);
    if (dirMatch) {
      direction = dirMatch[1].toUpperCase() === 'TD' || dirMatch[1].toUpperCase() === 'TB' ? 'TD' : 'LR';
      continue;
    }
    const edgeMatch = line.match(/^(.+?)\s*(?:-->|-\.->|==>)\s*(?:\|([^|]+)\|\s*)?(.+)$/);
    if (edgeMatch) {
      const fromId = registerNode(edgeMatch[1]);
      const toId = registerNode(edgeMatch[3]);
      if (fromId && toId) {
        edges.push({
          from: fromId,
          to: toId,
          label: edgeMatch[2]?.trim() || undefined,
        });
      }
      continue;
    }
    registerNode(line);
  }

  const nodes = Array.from(nodesMap.values()).slice(0, 6);
  if (nodes.length === 0) return null;
  return {
    mermaid: raw,
    direction,
    nodes,
    edges,
  };
}

type TechTabId = 'diff' | 'verification' | 'log' | 'external';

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

export function CardDetailView() {
  const { locale, t } = useI18n();
  const api = useFactoryStore((s) => s.api);
  const activeView = useFactoryStore((s) => s.activeView);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const briefing = useFactoryStore((s) => s.briefing);
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);
  const cardDetail = useFactoryStore((s) => s.cardDetail);
  const cardLoading = useFactoryStore((s) => s.cardLoading);
  const cardMessagesByCard = useFactoryStore((s) => s.cardMessagesByCard);
  const cardExplainLoading = useFactoryStore((s) => s.cardExplainLoading);
  const openCard = useFactoryStore((s) => s.openCard);
  const closeCard = useFactoryStore((s) => s.closeCard);
  const approveCard = useFactoryStore((s) => s.approveCard);
  const rejectCard = useFactoryStore((s) => s.rejectCard);
  const rollbackCard = useFactoryStore((s) => s.rollbackCard);
  const sendCardMessage = useFactoryStore((s) => s.sendCardMessage);
  const reworkCardFromThread = useFactoryStore((s) => s.reworkCardFromThread);
  const explainCard = useFactoryStore((s) => s.explainCard);
  const toggleFactoryStatus = useFactoryStore((s) => s.toggleFactoryStatus);
  const lockUpstreamCard = useFactoryStore((s) => s.lockUpstreamCard);
  const updateCardRigor = useFactoryStore((s) => s.updateCardRigor);
  const lockCardDirection = useFactoryStore((s) => s.lockCardDirection);
  const runCardJudgeSelfCheck = useFactoryStore((s) => s.runCardJudgeSelfCheck);
  const translateCard = useFactoryStore((s) => s.translateCard);
  const bootstrapVerifierSkill = useFactoryStore((s) => s.bootstrapVerifierSkill);
  const auditVerifierSkill = useFactoryStore((s) => s.auditVerifierSkill);
  const verifierSkillByRepo = useFactoryStore((s) => s.verifierSkillByRepo);

  const reducedMotion = Boolean(useReducedMotion());
  const techTabPillId = useId();
  const diffFilePillId = useId();
  const [explicitConfirm, setExplicitConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sendingMsg, setSendingMsg] = useState(false);
  const [reworking, setReworking] = useState(false);
  const [techDrawerOpen, setTechDrawerOpen] = useState(false);
  const [activeTechTab, setActiveTechTab] = useState<TechTabId | null>(null);
  const [activeDiffFileIdx, setActiveDiffFileIdx] = useState(0);
  const [translating, setTranslating] = useState(false);
  const [lockingUpstream, setLockingUpstream] = useState(false);
  const [verifierBusy, setVerifierBusy] = useState(false);
  const [showRawMermaid, setShowRawMermaid] = useState(false);

  useEffect(() => {
    setExplicitConfirm(false);
    setTechDrawerOpen(false);
    setActiveTechTab(null);
    setActiveDiffFileIdx(0);
    setShowRawMermaid(false);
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

  const handleReject = async (feedback: string, extractRule = false) => {
    if (!card || !feedback.trim() || busy) return;
    setBusy(true);
    try {
      await rejectCard(card.id, feedback.trim(), extractRule);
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

  const handleSendThreadMessage = async (text: string) => {
    if (!card || sendingMsg) return;
    setSendingMsg(true);
    try {
      const kind =
        card.columnState === 'building' || card.columnState === 'proving' ? 'steer' : 'chat';
      await sendCardMessage(card.id, { text, kind });
    } finally {
      setSendingMsg(false);
    }
  };

  const handleReworkFromMessage = async (msg: CardMessage) => {
    if (!card || reworking) return;
    setReworking(true);
    try {
      await reworkCardFromThread(card.id, { messageId: msg.id, feedback: msg.text });
    } finally {
      setReworking(false);
    }
  };

  const handleExplain = () => {
    if (!card || cardExplainLoading) return;
    void explainCard(card.id);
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

  const stats = useMemo(
    () => quickDiffStats(cardDetail?.diffPatch ?? ''),
    [cardDetail?.diffPatch],
  );
  const hasDiff = stats.hasDiff;
  const shouldParseDiff =
    techDrawerOpen && hasDiff && (activeTechTab === null || activeTechTab === 'diff');
  const diffLines = useMemo(
    () => (shouldParseDiff ? parseUnifiedDiff(cardDetail?.diffPatch ?? '') : []),
    [cardDetail?.diffPatch, shouldParseDiff],
  );
  const diffFiles = useMemo(
    () => (diffLines.length > 0 ? extractDiffFileSummaries(diffLines) : []),
    [diffLines],
  );

  const media = useMemo(() => {
    if (!api || !cardDetail) {
      return {
        before: null,
        after: null,
        proof: null,
        shotBefore: null,
        shotAfter: null,
        durationMs: null,
      };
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
  const blockedBy = cardDetail?.blockedBy ?? card?.blockedBy ?? [];
  const humanSummary = cardDetail?.humanSummary ?? card?.humanSummary ?? null;
  const leadRestatement =
    card?.leadRestatement?.trim() || cardDetail?.taskContract?.leadRestatement?.trim() || '';
  const goalText = card?.description?.trim() || cardDetail?.taskContract?.goal?.trim() || '';
  const acceptanceCriteria =
    card?.acceptanceCriteria && card.acceptanceCriteria.length > 0
      ? card.acceptanceCriteria
      : cardDetail?.taskContract?.acceptanceCriteria ?? [];

  const threadMessages = useMemo(() => {
    if (!selectedCardId) return [];
    const fromMap = cardMessagesByCard[selectedCardId];
    if (fromMap && fromMap.length > 0) return fromMap;
    return cardDetail?.cardMessages ?? [];
  }, [cardDetail?.cardMessages, cardMessagesByCard, selectedCardId]);

  const populatedTechTabs = useMemo(() => {
    const tabs: Array<{ id: TechTabId; label: string }> = [];
    if (hasDiff) {
      tabs.push({ id: 'diff', label: t('card.techTab.diff') });
    }
    if (
      card?.evidenceReport ||
      card?.arenaEnabled ||
      card?.formalVerifyEnabled ||
      cardDetail?.breakerReport ||
      card?.gatekeeperNotes ||
      (cardDetail?.artifacts.length ?? 0) > 0
    ) {
      tabs.push({ id: 'verification', label: t('card.techTab.verification') });
    }
    if ((cardDetail?.auditEvents.length ?? 0) > 0) {
      tabs.push({ id: 'log', label: t('card.techTab.log') });
    }
    if (externalChanges.length > 0 || subRepoCommits.length > 0) {
      tabs.push({ id: 'external', label: t('card.techTab.external') });
    }
    return tabs;
  }, [
    card?.arenaEnabled,
    card?.evidenceReport,
    card?.formalVerifyEnabled,
    card?.gatekeeperNotes,
    cardDetail?.artifacts.length,
    cardDetail?.auditEvents.length,
    cardDetail?.breakerReport,
    hasDiff,
    externalChanges.length,
    subRepoCommits.length,
    t,
  ]);

  const effectiveTechTab: TechTabId | null =
    activeTechTab && populatedTechTabs.some((tab) => tab.id === activeTechTab)
      ? activeTechTab
      : populatedTechTabs[0]?.id ?? null;

  const diffScrollRef = useRef<HTMLDivElement | null>(null);
  const useVirtualDiff =
    techDrawerOpen && effectiveTechTab === 'diff' && diffLines.length > 80;
  const diffVirtualizer = useVirtualizer({
    count: useVirtualDiff ? diffLines.length : 0,
    getScrollElement: () => diffScrollRef.current,
    estimateSize: () => 20,
    overscan: 20,
    enabled: useVirtualDiff,
  });

  if (!selectedCardId) return null;

  const currentStage: CardStageStep =
    card?.currentStage ?? (card?.columnState === 'proving' ? 'verify' : 'code');
  const currentStageIdx = Math.max(0, STAGE_STEPS.indexOf(currentStage));

  const renderTechDrawer = () => {
    if (!cardDetail || populatedTechTabs.length === 0) return null;

    return (
      <section
        data-testid="tech-details-drawer"
        className="overflow-hidden rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)]"
      >
        <button
          type="button"
          data-testid="tech-details-toggle"
          onClick={() => setTechDrawerOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--bg-card-hover)]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {techDrawerOpen ? (
              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            ) : (
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Code2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                <span>{t('card.techDrawerHeading')}</span>
              </div>
              <div className="truncate text-[10px] text-[var(--text-muted)]">
                {t('card.techDrawerHint')}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {hasDiff && (
              <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px]">
                <span style={{ color: 'var(--syntax-inserted)' }}>+{stats.added}</span>{' '}
                <span style={{ color: 'var(--syntax-deleted)' }}>-{stats.deleted}</span>
              </span>
            )}
            <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
              {populatedTechTabs.length}
            </span>
          </div>
        </button>

        <AnimatePresence initial={false}>
          {techDrawerOpen && effectiveTechTab && (
            <motion.div
              key="tech-details-content"
              data-testid="tech-details-content"
              initial={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={reducedMotion ? { duration: 0.01 } : DRAWER_SPRING}
              className="overflow-hidden border-t border-[var(--border-subtle)]"
            >
              <div className="p-4">
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {populatedTechTabs.map((tab) => {
                    const active = tab.id === effectiveTechTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        data-testid={`tech-tab-${tab.id}`}
                        onClick={() => setActiveTechTab(tab.id)}
                        className={`relative rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                          active
                            ? 'text-[var(--accent-primary)]'
                            : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={`tech-tab-pill-${techTabPillId}`}
                            transition={PILL_SPRING}
                            className="absolute inset-0 rounded-lg bg-[var(--accent-primary)]/16"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

            {effectiveTechTab === 'diff' && diffLines.length > 0 && (() => {
              const totalChanges = Math.max(1, stats.added + stats.deleted);
              const addedPct = stats.added > 0 ? Math.round((stats.added / totalChanges) * 100) : 0;
              const deletedPct = stats.deleted > 0 ? 100 - addedPct : 0;
              const handleJumpToFile = (fileIdx: number, lineIndex: number) => {
                setActiveDiffFileIdx(fileIdx);
                if (useVirtualDiff) {
                  diffVirtualizer.scrollToIndex(lineIndex, { align: 'start' });
                  return;
                }
                const el = diffScrollRef.current?.querySelector(`[data-diff-line="${lineIndex}"]`);
                if (el && typeof el.scrollIntoView === 'function') {
                  el.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
                }
              };

              const renderDiffLine = (line: DiffLine, key: number) => {
                if (line.kind === 'meta' || line.kind === 'hunk') {
                  return (
                    <div
                      key={key}
                      data-diff-line={key}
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
                    key={key}
                    data-diff-line={key}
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
              };

              return (
                <div data-testid="unified-diff-section">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span>{t('approval.diffHeading')}</span>
                    <div className="tabular-nums flex items-center gap-2 font-mono">
                      <span
                        data-testid="diff-ratio-bar"
                        title={t('diff.ratioTitle', { added: stats.added, deleted: stats.deleted })}
                        className="inline-flex h-1.5 w-[52px] gap-[1.5px] overflow-hidden rounded-full bg-white/10"
                      >
                        {addedPct > 0 && (
                          <span
                            className="h-full rounded-full"
                            style={{ width: `${addedPct}%`, backgroundColor: 'var(--syntax-inserted)' }}
                          />
                        )}
                        {deletedPct > 0 && (
                          <span
                            className="h-full rounded-full"
                            style={{ width: `${deletedPct}%`, backgroundColor: 'var(--syntax-deleted)' }}
                          />
                        )}
                      </span>
                      <span style={{ color: 'var(--syntax-inserted)' }}>+{stats.added}</span>
                      <span style={{ color: 'var(--syntax-deleted)' }}>-{stats.deleted}</span>
                      <span>{t('approval.diffFiles', { count: stats.files })}</span>
                    </div>
                  </div>
                  {diffFiles.length > 0 && (
                    <div
                      data-testid="diff-file-jump-bar"
                      className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-1"
                    >
                      {diffFiles.map((file, idx) => {
                        const active = idx === activeDiffFileIdx;
                        return (
                          <button
                            key={`${file.path}-${file.lineIndex}`}
                            type="button"
                            data-testid={`diff-file-pill-${idx}`}
                            aria-label={t('diff.fileJumpAria', { name: file.path })}
                            title={file.path}
                            onClick={() => handleJumpToFile(idx, file.lineIndex)}
                            className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-2.5 py-1 font-mono text-[10px] transition-colors ${
                              active
                                ? 'text-[var(--text-primary)]'
                                : 'bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId={`diff-file-pill-${diffFilePillId}`}
                                transition={PILL_SPRING}
                                className="absolute inset-0 rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)]"
                              />
                            )}
                            <span className="relative z-10 font-medium">{file.baseName}</span>
                            <span className="relative z-10 tabular-nums inline-flex items-center gap-1 text-[9px]">
                              <span style={{ color: 'var(--syntax-inserted)' }}>+{file.added}</span>
                              <span style={{ color: 'var(--syntax-deleted)' }}>-{file.deleted}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] font-mono text-[11px] text-[var(--text-terminal)]">
                    <div ref={diffScrollRef} className="max-h-[420px] overflow-auto">
                      {useVirtualDiff ? (
                        <div
                          style={{
                            height: `${diffVirtualizer.getTotalSize()}px`,
                            position: 'relative',
                            width: '100%',
                          }}
                        >
                          {diffVirtualizer.getVirtualItems().map((vRow) => (
                            <div
                              key={vRow.key}
                              data-index={vRow.index}
                              ref={diffVirtualizer.measureElement}
                              style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                width: '100%',
                                transform: `translateY(${vRow.start}px)`,
                              }}
                            >
                              {renderDiffLine(diffLines[vRow.index], vRow.index)}
                            </div>
                          ))}
                        </div>
                      ) : (
                        diffLines.map((line, i) => renderDiffLine(line, i))
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {effectiveTechTab === 'verification' && (
              <div className="space-y-4">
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

                {card && (card.arenaEnabled || card.formalVerifyEnabled || verifierSkillByRepo[card.repoId] || factoryDetail?.verifierSkill) && (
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
                )}

                {card?.gatekeeperNotes && (
                  <div className="rounded-xl border border-[var(--color-link)]/25 bg-[var(--color-link)]/8 p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <span className="font-semibold text-[var(--color-link)]">
                      {t('approval.gatekeeperNotes')}{' '}
                    </span>
                    {localizeGatekeeperNotes(locale, card.gatekeeperNotes)}
                  </div>
                )}

                {cardDetail.breakerReport && (
                  <div data-testid="breaker-section" className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        title={t('v4.card.breakerTooltip')}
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
                )}

                {cardDetail.artifacts.length > 0 && (
                  <div data-testid="captured-artifacts-section">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('approval.capturedArtifacts')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {cardDetail.artifacts.map((art) => (
                        <div
                          key={art.id}
                          className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--text-secondary)]"
                        >
                          <span className="text-[var(--text-primary)]">
                            {localizeArtifactKind(locale, art.kind)}
                          </span>{' '}
                          · {formatBytes(art.byteSize)}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {effectiveTechTab === 'log' && (
              <div className="space-y-1.5">
                {cardDetail.auditEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[11px]"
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
            )}

            {effectiveTechTab === 'external' && (
              <div className="space-y-4">
                {externalChanges.length > 0 && (
                  <div data-testid="external-changes-section" className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <FileWarning className="h-3.5 w-3.5" />
                      {t('approval.externalChangesHeading')}
                    </div>
                    {externalChanges.map((chg, idx) => {
                      const escalated =
                        chg.sensitive ||
                        chg.op !== 'create' ||
                        chg.existsAtTarget ||
                        Boolean(chg.reasonCode);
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
                )}

                {subRepoCommits.length > 0 && (
                  <div data-testid="sub-repo-commits-section" className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      <GitBranch className="h-3.5 w-3.5" />
                      {t('approval.subRepoCommitsHeading')}
                    </div>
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
                )}
              </div>
            )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>
    );
  };

  const renderAbleToFailDiagram = () => {
    const rawMermaid = card?.ableToFailMermaid?.trim();
    if (!rawMermaid) return null;
    const parsed = parseMermaidFlowDiagram(rawMermaid);
    return (
      <section
        data-testid="able-to-fail-mermaid-section"
        className="rounded-2xl border border-[var(--color-warning)]/35 bg-[var(--bg-card)] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <ShieldAlert className="h-3.5 w-3.5 text-[var(--color-warning)]" />
              <span>{t('v4.card.ableToFailHeading')}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
              {t('v4.card.ableToFailHint')}
            </p>
          </div>
          <button
            type="button"
            data-testid="able-to-fail-raw-toggle"
            onClick={() => setShowRawMermaid((v) => !v)}
            className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            {t('v4.card.mermaidSourceToggle')}
          </button>
        </div>
        {parsed && <PlainFlowDiagram diagram={parsed} />}
        {(showRawMermaid || !parsed) && (
          <pre
            data-testid="able-to-fail-raw-source"
            className="mt-2.5 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-3 font-mono text-[11px] text-[var(--text-terminal)]"
          >
            {rawMermaid}
          </pre>
        )}
      </section>
    );
  };

  const renderTaskContext = () => {
    if (!leadRestatement && !goalText && acceptanceCriteria.length === 0) return null;
    return (
      <section className="space-y-3 rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t('card.contextHeading')}
        </div>
        {leadRestatement && (
          <div>
            <div className="mb-1 text-[10px] font-medium text-[var(--text-muted)]">
              {t('card.plannedRestatement')}
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-primary)]">{leadRestatement}</p>
          </div>
        )}
        {goalText && goalText !== leadRestatement && (
          <div>
            <div className="mb-1 text-[10px] font-medium text-[var(--text-muted)]">
              {t('card.plannedGoal')}
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{goalText}</p>
          </div>
        )}
        {acceptanceCriteria.length > 0 && (
          <div>
            <div className="mb-1.5 text-[10px] font-medium text-[var(--text-muted)]">
              {t('card.plannedAcceptance')}
            </div>
            <ul className="space-y-1">
              {acceptanceCriteria.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2 text-xs leading-snug text-[var(--text-secondary)]"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {card && card.columnState !== 'merged' && card.columnState !== 'cancelled' && (
          <div
            data-testid="card-rigor-override"
            className="border-t border-[var(--border-subtle)] pt-3"
          >
            <div className="mb-2 text-[11px] font-medium text-[var(--text-muted)]">
              {t('card.rigorOverrideLabel')}
            </div>
            <RigorTierSelector
              value={card.rigorTier ?? 'standard'}
              effectiveTier={card.effectiveRigorTier}
              rigorAutoEscalated={card.rigorAutoEscalated}
              rigorEscalationReason={card.rigorEscalationReason}
              compact
              onChange={(tier) => void updateCardRigor(card.id, tier)}
            />
          </div>
        )}
      </section>
    );
  };

  const matchingFactory =
    factoryDetail && card && factoryDetail.factory.id === card.factoryId
      ? factoryDetail.factory
      : null;

  return (
    <div
      data-testid="card-detail-view"
      className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--bg-canvas)]"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/90 px-5 py-3 backdrop-blur-md">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            data-testid="card-back-btn"
            onClick={closeCard}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('card.backToBoard')}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {card && (
                <span className="font-mono text-xs text-[var(--text-muted)]">
                  #{card.seqNumber}
                </span>
              )}
              {card ? (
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
                  compact
                  textClassName="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]"
                />
              ) : (
                <h1 className="truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
                  {t('approval.loadingCard')}
                </h1>
              )}
              {card && (card.dependencyLocked || card.requiresUserLock || (card.dependsOnCardIds?.length ?? 0) > 0) && (
                <DependencyGateBadge
                  card={card}
                  compact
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
              )}
              <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                {card ? localizeColumn(locale, card.columnState) : t('common.loading')}
              </span>
              {card?.verifiabilityTier && (
                <span
                  data-testid="card-header-verifiability-tier"
                  title={t(`v4.judge.tierTooltip.${card.verifiabilityTier}` as const)}
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    card.verifiabilityTier === 'hard_oracle'
                      ? 'border-[var(--color-link)]/40 bg-[var(--color-link)]/12 text-[var(--color-link)]'
                      : card.verifiabilityTier === 'floor_plus_taste'
                        ? 'border-[var(--color-warning)]/45 bg-[var(--color-warning)]/12 text-[var(--color-warning)]'
                        : 'border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  }`}
                >
                  {localizeVerifiabilityTier(locale, card.verifiabilityTier)}
                </span>
              )}
              {isRedline && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/15 px-2 py-0.5 text-[10px] font-semibold"
                  style={{ color: 'var(--color-redline)' }}
                >
                  <ShieldAlert className="h-3 w-3" />
                  {t('approval.redlineShield')}
                </span>
              )}
              {card?.gatekeeperStatus && (
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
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
              {card &&
                (card.effectiveEngine ||
                  card.effectiveModel ||
                  card.effectiveEffort ||
                  card.channelLabel) && (
                  <span
                    data-testid="card-effective-route-badge"
                    title={t('v4.card.routeBadgeTitle')}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]"
                  >
                    <Cpu className="h-3 w-3 shrink-0 text-[var(--accent-primary)]" />
                    {[
                      card.effectiveEngine
                        ? localizeEngineLabel(locale, card.effectiveEngine)
                        : null,
                      card.effectiveModel ?? null,
                      card.effectiveEffort
                        ? localizeEffort(locale, card.effectiveEffort)
                        : null,
                      card.channelLabel ?? null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
            </div>

            {card?.branchName && (
              <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                <GitBranch className="h-3 w-3" />
                <span className="truncate">{card.branchName}</span>
                {card.mergeSha && (
                  <span className="text-[var(--color-success)]">
                    {t('approval.mergedSha', { sha: card.mergeSha.slice(0, 7) })}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {inReviewQueue && (
          <div
            data-testid="review-queue-nav"
            className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-1"
          >
            <button
              type="button"
              disabled={reviewQueue.length <= 1}
              onClick={() => goRelative(-1)}
              title={t('approval.prevCard')}
              aria-label={t('approval.prevCard')}
              className="flex h-6 items-center gap-1 rounded px-1 text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <Keycap keys="k" shortcut="k" className="hidden sm:inline-flex" />
            </button>
            <span className="tabular-nums px-1.5 font-mono text-[11px] text-[var(--text-secondary)]">
              {queueIndex + 1} / {reviewQueue.length}
            </span>
            <button
              type="button"
              disabled={reviewQueue.length <= 1}
              onClick={() => goRelative(1)}
              title={t('approval.nextCard')}
              aria-label={t('approval.nextCard')}
              className="flex h-6 items-center gap-1 rounded px-1 text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)] disabled:opacity-35"
            >
              <Keycap keys="j" shortcut="j" className="hidden sm:inline-flex" />
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {cardLoading && !cardDetail ? (
          <div className="py-16 text-center text-xs text-[var(--text-muted)]">
            {t('approval.loadingBody')}
          </div>
        ) : !card || !cardDetail ? (
          <div className="py-16 text-center text-xs text-[var(--text-muted)]">
            {t('card.notFound')}
          </div>
        ) : card.columnState === 'planned' ? (
          <div
            data-testid="card-layout-planned"
            className="mx-auto max-w-3xl space-y-4"
          >
            {cardDetail.judgeReport && (
              <JudgeHealthPanel
                report={cardDetail.judgeReport}
                canLockDirection={false}
                onReRunSelfCheck={async () => {
                  await runCardJudgeSelfCheck(card.id);
                }}
                onLockDirection={async (dir) => {
                  await lockCardDirection(card.id, dir);
                }}
              />
            )}

            {renderTaskContext()}

            {blockedBy.length > 0 && (
              <section
                data-testid="dependency-lock-gate"
                className="rounded-2xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/8 p-4"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-warning)]">
                  <Lock className="h-4 w-4" />
                  <span>{t('card.dependencyLockHeading')}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t('card.dependencyLockDesc')}
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {blockedBy.map((dep) => (
                    <button
                      key={dep.blockedByCardId}
                      type="button"
                      onClick={() => void openCard(dep.blockedByCardId)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-left text-xs transition-colors hover:border-[var(--accent-primary)]/50"
                    >
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        #{dep.blockedBySeq} {dep.blockedByTitle}
                      </span>
                      <span className="shrink-0 rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                        {localizeColumn(locale, dep.blockedByState)}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            <CardThreadPanel
              card={card}
              messages={threadMessages}
              sending={sendingMsg}
              reworking={reworking}
              onSendMessage={handleSendThreadMessage}
              onReworkFromMessage={handleReworkFromMessage}
            />
          </div>
        ) : card.columnState === 'building' || card.columnState === 'proving' ? (
          <div
            data-testid="card-layout-active"
            className="mx-auto grid max-w-[1360px] grid-cols-1 gap-5 lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)]"
          >
            <div className="min-w-0 space-y-4">
              <section
                data-testid="stage-progress-bar"
                className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4"
              >
                <div className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {t('card.stageProgressHeading')}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {STAGE_STEPS.map((step, idx) => {
                    const done = idx < currentStageIdx;
                    const active = idx === currentStageIdx;
                    return (
                      <div
                        key={step}
                        className={`rounded-xl border px-3 py-2 text-center text-xs font-medium transition-colors ${
                          active
                            ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                            : done
                              ? 'border-[var(--color-success)]/40 bg-[var(--color-success)]/10 text-[var(--color-success)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        {localizeStageStep(locale, step)}
                      </div>
                    );
                  })}
                </div>
              </section>

              {liveRuns.length > 0 && <LiveSessionPanel runs={liveRuns} />}

              {cardDetail.judgeReport && (
                <JudgeHealthPanel
                  report={cardDetail.judgeReport}
                  canLockDirection={false}
                  onReRunSelfCheck={async () => {
                    await runCardJudgeSelfCheck(card.id);
                  }}
                  onLockDirection={async (dir) => {
                    await lockCardDirection(card.id, dir);
                  }}
                />
              )}

              {renderAbleToFailDiagram()}
              {renderTaskContext()}
              {renderTechDrawer()}
            </div>

            <div className="min-w-0 space-y-4 lg:sticky lg:top-0 lg:self-start">
              <section className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('card.activeStatusHeading')}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--text-primary)]">
                      <span>{localizeColumn(locale, card.columnState)}</span>
                      {card.assignedRole && (
                        <span className="rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                          {localizeRole(locale, card.assignedRole)}
                        </span>
                      )}
                      {card.retryCount > 0 && (
                        <span className="rounded-full bg-[var(--color-warning)]/15 px-2 py-0.5 text-[10px] text-[var(--color-warning)]">
                          {t('card.retryCount', { count: card.retryCount })}
                        </span>
                      )}
                    </div>
                  </div>

                  {matchingFactory && (
                    <button
                      type="button"
                      onClick={() => void toggleFactoryStatus(matchingFactory)}
                      className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/50"
                    >
                      {matchingFactory.status === 'running' ? (
                        <>
                          <Pause className="h-3 w-3 text-[var(--color-warning)]" />
                          {t('board.pause')}
                        </>
                      ) : (
                        <>
                          <Play className="h-3 w-3 text-[var(--color-success)]" />
                          {t('board.resume')}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </section>

              <CardThreadPanel
                card={card}
                messages={threadMessages}
                sending={sendingMsg}
                reworking={reworking}
                onSendMessage={handleSendThreadMessage}
                onReworkFromMessage={handleReworkFromMessage}
              />
            </div>
          </div>
        ) : (
          <div
            data-testid={
              card.columnState === 'merged' || card.columnState === 'cancelled'
                ? 'card-layout-merged'
                : 'card-layout-needs-you'
            }
            className="mx-auto grid max-w-[1360px] grid-cols-1 gap-5 lg:grid-cols-[minmax(0,62fr)_minmax(0,38fr)]"
          >
            <div className="min-w-0 space-y-4">
              {hasMedia && (
                <section data-testid="proof-cinema-section">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('approval.proofCinemaHeading')}
                    </h2>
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

              {liveRuns.length > 0 && <LiveSessionPanel runs={liveRuns} />}

              {cardDetail.judgeReport && (
                <JudgeHealthPanel
                  report={cardDetail.judgeReport}
                  canLockDirection={card.columnState === 'needs_you'}
                  onReRunSelfCheck={async () => {
                    await runCardJudgeSelfCheck(card.id);
                  }}
                  onLockDirection={async (dir) => {
                    await lockCardDirection(card.id, dir);
                  }}
                />
              )}

              {renderAbleToFailDiagram()}

              {!hasMedia && renderTaskContext()}

              {renderTechDrawer()}
            </div>

            <div className="min-w-0 space-y-4 lg:sticky lg:top-0 lg:self-start">
              <TenSecondDecisionCard
                card={card}
                humanSummary={humanSummary}
                explicitConfirm={explicitConfirm}
                onExplicitConfirmChange={setExplicitConfirm}
                busy={busy}
                explainLoading={cardExplainLoading}
                onApprove={() => void handleApprove()}
                onReject={handleReject}
                onRollback={() => void handleRollback()}
                onExplain={handleExplain}
                showShortcutHint={inReviewQueue && canShortcutApproveCard(card)}
              />

              <CardThreadPanel
                card={card}
                messages={threadMessages}
                sending={sendingMsg}
                reworking={reworking}
                readOnlyRework={card.columnState === 'merged' || card.columnState === 'cancelled'}
                onSendMessage={handleSendThreadMessage}
                onReworkFromMessage={handleReworkFromMessage}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
