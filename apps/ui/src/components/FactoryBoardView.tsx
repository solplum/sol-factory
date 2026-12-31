import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  Activity,
  ArrowLeft,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Info,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import { BotAvatar } from '@/components/BotAvatar';
import { BilingualTextBlock } from '@/components/v2/BilingualTextBlock';
import { CardAdvancedToggles } from '@/components/v2/CardAdvancedToggles';
import { DecisionForkCard } from '@/components/v2/DecisionForkCard';
import { DependencyGateBadge } from '@/components/v2/DependencyGateBadge';
import { NightShiftTrailPanel } from '@/components/v2/NightShiftTrailPanel';
import { RigorTierSelector } from '@/components/v2/RigorTierSelector';
import {
  localizeApprovalMode,
  localizeColumn,
  localizeError,
  localizeGatekeeperStatus,
  localizeRigorTier,
  localizeRiskReason,
  localizeRole,
  localizeRuleReason,
  localizeStagingMode,
  localizeWorkspaceKind,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { computeApproveAllPlan } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';
import type { Card, ColumnState, RigorTier, StagingEvidence, StagingMode } from '@/types';

const COLUMN_DEFS: Array<{
  id: ColumnState;
  accent?: string;
  highlight?: boolean;
}> = [
  { id: 'planned' },
  { id: 'building' },
  { id: 'proving' },
  { id: 'needs_you', accent: 'var(--accent-primary)', highlight: true },
  { id: 'merged', accent: 'var(--color-success)' },
];

const STAGING_MODES: StagingMode[] = [
  'ship_complete',
  'unvalidated_hypothesis',
  'external_hard_blocker',
];

function KanbanCard({
  card,
  onOpen,
  onLockUpstream,
  onTranslateCard,
  lockingCardId,
}: {
  card: Card;
  onOpen: (id: string) => void;
  onLockUpstream: (cardId: string) => Promise<void>;
  onTranslateCard: (cardId: string) => Promise<void>;
  lockingCardId: string | null;
}) {
  const { locale, t } = useI18n();
  const isRedline = card.riskLevel === 'high_redline';
  const isNeedsYou = card.columnState === 'needs_you';
  const activeRigor = card.effectiveRigorTier ?? card.rigorTier;

  return (
    <motion.div
      layout
      layoutId={`card-${card.id}`}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(card.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(card.id);
        }
      }}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className={`group w-full cursor-pointer rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 ${
        isRedline && isNeedsYou
          ? 'border-[var(--color-redline)]/55 bg-[var(--color-redline)]/10 hover:border-[var(--color-redline)]'
          : isNeedsYou
            ? 'border-[var(--needs-you-border)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]'
            : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]/45'
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-[10px] text-[var(--text-muted)]">#{card.seqNumber}</span>
          {activeRigor && (
            <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--text-secondary)]">
              {localizeRigorTier(locale, activeRigor)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {isRedline && (
            <span
              className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase"
              style={{ color: 'var(--color-redline)' }}
              title={
                card.riskReasons.map((r) => localizeRiskReason(locale, r)).join('; ') ||
                t('board.redlineDefaultTooltip')
              }
            >
              <ShieldAlert className="h-2.5 w-2.5" />
              {t('enum.risk.high_redline')}
            </span>
          )}
          {card.gatekeeperStatus && (
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                card.gatekeeperStatus === 'PASS'
                  ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                  : card.gatekeeperStatus === 'FAIL'
                    ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                    : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
              }`}
            >
              {localizeGatekeeperStatus(locale, card.gatekeeperStatus)}
            </span>
          )}
          {card.reverted && (
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-[var(--bg-pill)] px-1.5 py-0.5 text-[9px] text-[var(--text-secondary)]">
              <RotateCcw className="h-2.5 w-2.5" />
              {t('board.reverted')}
            </span>
          )}
        </div>
      </div>

      <BilingualTextBlock
        canonicalEn={card.title}
        displayZh={card.titleZh}
        translationStatus={card.translationStatus}
        onTranslate={() => onTranslateCard(card.id)}
        compact
        textClassName="line-clamp-2 text-xs font-medium leading-snug text-[var(--text-primary)]"
      />

      <DependencyGateBadge
        card={card}
        compact
        locking={lockingCardId === card.id}
        onLockUpstream={onLockUpstream}
      />

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
        <span className="truncate font-mono">
          {card.assignedRole
            ? localizeRole(locale, card.assignedRole)
            : card.branchName ?? t('board.unassigned')}
        </span>
        <span className="shrink-0 whitespace-nowrap">
          {formatRelativeTime(card.updatedAt, locale)}
        </span>
      </div>
    </motion.div>
  );
}

function KanbanColumn({
  id,
  label,
  highlight,
  accent,
  cards,
  onOpenCard,
  onLockUpstream,
  onTranslateCard,
  lockingCardId,
}: {
  id: ColumnState;
  label: string;
  highlight?: boolean;
  accent?: string;
  cards: Card[];
  onOpenCard: (id: string) => void;
  onLockUpstream: (cardId: string) => Promise<void>;
  onTranslateCard: (cardId: string) => Promise<void>;
  lockingCardId: string | null;
}) {
  const { t } = useI18n();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const useVirtual = cards.length > 24;
  const virtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 98,
    overscan: 6,
    enabled: useVirtual,
  });

  const redlineCount = cards.filter((c) => c.riskLevel === 'high_redline').length;

  return (
    <div
      className={`flex h-full min-h-0 flex-col rounded-2xl p-2.5 ${
        highlight
          ? 'needs-you-column'
          : 'border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/60'
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: accent ?? 'var(--text-muted)' }}
          />
          <span className="truncate text-xs font-semibold text-[var(--text-primary)]">{label}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {highlight && redlineCount > 0 && (
            <span
              className="tabular-nums inline-flex items-center gap-0.5 rounded-full bg-[var(--color-redline)]/15 px-1.5 py-0.5 text-[10px] font-semibold"
              style={{ color: 'var(--color-redline)' }}
            >
              <ShieldAlert className="h-2.5 w-2.5" />
              {redlineCount}
            </span>
          )}
          <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            {cards.length}
          </span>
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {cards.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border-subtle)] px-3 py-6 text-center text-[10px] text-[var(--text-muted)]">
            {id === 'needs_you' ? t('board.needsYouEmpty') : t('common.empty')}
          </div>
        ) : useVirtual ? (
          <div style={{ height: `${virtualizer.getTotalSize()}px`, position: 'relative' }}>
            {virtualizer.getVirtualItems().map((item) => {
              const card = cards[item.index];
              return (
                <div
                  key={card.id}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${item.start}px)`,
                    paddingBottom: 8,
                  }}
                >
                  <KanbanCard
                    card={card}
                    onOpen={onOpenCard}
                    onLockUpstream={onLockUpstream}
                    onTranslateCard={onTranslateCard}
                    lockingCardId={lockingCardId}
                  />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {cards.map((card) => (
              <KanbanCard
                key={card.id}
                card={card}
                onOpen={onOpenCard}
                onLockUpstream={onLockUpstream}
                onTranslateCard={onTranslateCard}
                lockingCardId={lockingCardId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function FactoryBoardView() {
  const { locale, t } = useI18n();
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const openCard = useFactoryStore((s) => s.openCard);
  const toggleFactoryStatus = useFactoryStore((s) => s.toggleFactoryStatus);
  const toggleFactoryApprovalMode = useFactoryStore((s) => s.toggleFactoryApprovalMode);
  const approveAllFactory = useFactoryStore((s) => s.approveAllFactory);
  const createCard = useFactoryStore((s) => s.createCard);
  const quickDrop = useFactoryStore((s) => s.quickDrop);
  const syncGithub = useFactoryStore((s) => s.syncGithub);
  const approveRule = useFactoryStore((s) => s.approveRule);
  const ignoreRule = useFactoryStore((s) => s.ignoreRule);
  const undoRule = useFactoryStore((s) => s.undoRule);
  const sendLeadMessage = useFactoryStore((s) => s.sendLeadMessage);
  const lockUpstreamCard = useFactoryStore((s) => s.lockUpstreamCard);
  const resolveDecisionFork = useFactoryStore((s) => s.resolveDecisionFork);
  const translateCard = useFactoryStore((s) => s.translateCard);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [quickInput, setQuickInput] = useState('');
  const [quickMode, setQuickMode] = useState<'card' | 'drop'>('card');
  const [cardOptionsOpen, setCardOptionsOpen] = useState(false);
  const [cardRigorTier, setCardRigorTier] = useState<RigorTier>('standard');
  const [cardIsBugFix, setCardIsBugFix] = useState(false);
  const [cardArenaEnabled, setCardArenaEnabled] = useState(false);
  const [cardFormalVerifyEnabled, setCardFormalVerifyEnabled] = useState(false);
  const [cardRequiresLock, setCardRequiresLock] = useState(false);
  const [stagingMode, setStagingMode] = useState<StagingMode>('ship_complete');
  const [hypothesisStatement, setHypothesisStatement] = useState('');
  const [sunkCostAssets, setSunkCostAssets] = useState('');
  const [externalBlockerRef, setExternalBlockerRef] = useState('');
  const [stagingRationale, setStagingRationale] = useState('');
  const [lockingCardId, setLockingCardId] = useState<string | null>(null);
  const [resolvingDecisionId, setResolvingDecisionId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [leadDraft, setLeadDraft] = useState('');
  const [sendingLead, setSendingLead] = useState(false);
  const chatRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (infoOpen && chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [infoOpen, factoryDetail?.leadMessages.length]);

  const grouped = useMemo(() => {
    const map: Record<ColumnState, Card[]> = {
      planned: [],
      building: [],
      proving: [],
      needs_you: [],
      merged: [],
      cancelled: [],
    };
    for (const card of factoryDetail?.cards ?? []) {
      map[card.columnState]?.push(card);
    }
    return map;
  }, [factoryDetail?.cards]);

  const approvePlan = useMemo(
    () => computeApproveAllPlan(factoryDetail?.cards ?? []),
    [factoryDetail?.cards],
  );

  if (!factoryDetail) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-xs text-[var(--text-muted)]">
        <span>{t('board.emptyState')}</span>
        <button
          type="button"
          onClick={() => setActiveView('map')}
          className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
        >
          {t('board.backToMap')}
        </button>
      </div>
    );
  }

  const { factory, repo, memoryRules, leadMessages } = factoryDetail;
  const recentAutoRules = memoryRules.filter((r) => r.verdict === 'AUTO_APPLY' && r.status === 'active');
  const pendingRules = memoryRules.filter((r) => r.status === 'pending');
  const pendingDecisions = (factoryDetail.decisionCards ?? []).filter((d) => d.status === 'pending');
  const nightShiftTrail = factoryDetail.nightShiftTrail ?? [];

  const handleQuickSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = quickInput.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      if (quickMode === 'drop') {
        await quickDrop(repo.id, text, factory.id);
      } else {
        const stagingEvidence: StagingEvidence | null =
          stagingMode === 'ship_complete'
            ? null
            : {
                mode: stagingMode,
                hypothesisStatement:
                  stagingMode === 'unvalidated_hypothesis'
                    ? hypothesisStatement.trim() || null
                    : null,
                sunkCostAssetsAtRisk:
                  stagingMode === 'unvalidated_hypothesis'
                    ? sunkCostAssets
                        .split(/[,，]/)
                        .map((s) => s.trim())
                        .filter(Boolean)
                    : undefined,
                externalBlockerRef:
                  stagingMode === 'external_hard_blocker'
                    ? externalBlockerRef.trim() || null
                    : null,
                rationale: stagingRationale.trim(),
              };

        await createCard(factory.id, {
          title: text,
          rigorTier: cardRigorTier,
          isBugFix: cardIsBugFix || undefined,
          arenaEnabled: cardArenaEnabled,
          formalVerifyEnabled: cardFormalVerifyEnabled,
          requiresUserLock: cardRequiresLock || undefined,
          stagingMode,
          stagingEvidence,
        });
        setCardArenaEnabled(false);
        setCardFormalVerifyEnabled(false);
        setCardIsBugFix(false);
        setCardRequiresLock(false);
        setStagingMode('ship_complete');
        setHypothesisStatement('');
        setSunkCostAssets('');
        setExternalBlockerRef('');
        setStagingRationale('');
      }
      setQuickInput('');
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.queueFailed'),
        detail: localizeError(locale, err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLockUpstream = async (cardId: string) => {
    setLockingCardId(cardId);
    try {
      await lockUpstreamCard(cardId);
    } finally {
      setLockingCardId(null);
    }
  };

  const handleTranslateCard = async (cardId: string) => {
    await translateCard(cardId);
  };

  const handleLeadSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!leadDraft.trim() || sendingLead) return;
    setSendingLead(true);
    try {
      await sendLeadMessage(factory.id, leadDraft);
      setLeadDraft('');
    } finally {
      setSendingLead(false);
    }
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
      <div
        className="forge-wallpaper-layer"
        style={{
          backgroundImage: 'var(--wallpaper-board)',
          opacity: 'var(--wallpaper-board-opacity)' as unknown as number,
        }}
      />

      <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/80 px-4 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveView('map')}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('board.factoryMapBtn')}
          </button>

          <BotAvatar
            name={factory.leadName}
            avatar={factory.leadAvatar}
            size={32}
            active={factory.workingCount > 0}
            needsYou={factory.needsYouCount > 0}
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {factory.name}
              </h1>
              <span className="truncate rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                {factory.leadName} · {repo.name}
              </span>
            </div>
            <div className="tabular-nums flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
              <span className="whitespace-nowrap text-[var(--color-success)]">
                {t('board.workingCount', { count: factory.workingCount })}
              </span>
              <span>·</span>
              <span
                className={`whitespace-nowrap ${
                  factory.needsYouCount > 0 ? 'font-medium text-[var(--accent-primary)]' : ''
                }`}
              >
                {t('board.needYouCount', { count: factory.needsYouCount })}
              </span>
              {approvePlan.skippedRedlineCount > 0 && (
                <>
                  <span>·</span>
                  <span className="whitespace-nowrap font-medium text-[var(--color-redline)]">
                    {t('board.redlineLocked', { count: approvePlan.skippedRedlineCount })}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-testid="factory-info-toggle"
            onClick={() => setInfoOpen((v) => !v)}
            className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
              infoOpen
                ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            {t('board.factoryInfo')}
            {pendingRules.length > 0 && (
              <span
                className="tabular-nums rounded-full px-1.5 py-0.5 text-[9px] font-semibold text-[var(--accent-primary-fg)]"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {pendingRules.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFactoryApprovalMode(factory)}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors ${
              factory.approvalMode === 'ai_gatekeeper_low_risk'
                ? 'border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)]'
                : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
            }`}
            title={t('board.approvalModeTitle')}
          >
            {factory.approvalMode === 'ai_gatekeeper_low_risk' ? (
              <Zap className="h-3 w-3" />
            ) : (
              <ShieldCheck className="h-3 w-3" />
            )}
            {localizeApprovalMode(locale, factory.approvalMode)}
          </button>

          <button
            type="button"
            onClick={() => void toggleFactoryStatus(factory)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60"
          >
            {factory.status === 'running' ? (
              <>
                <Pause className="h-3 w-3 text-[var(--color-warning)]" />
                {t('board.pause')}
              </>
            ) : (
              <>
                <Play className="h-3 w-3 text-[var(--color-success)]" />
                {factory.status === 'paused' ? t('board.resume') : t('board.start')}
              </>
            )}
          </button>

          <button
            type="button"
            disabled={approvePlan.eligibleCount === 0}
            onClick={() => void approveAllFactory(factory.id)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            style={{ backgroundColor: 'var(--accent-primary)' }}
            title={
              approvePlan.skippedRedlineCount > 0
                ? t('board.approveAllTitleWithSkip', {
                    eligible: approvePlan.eligibleCount,
                    redlines: approvePlan.skippedRedlineCount,
                  })
                : t('board.approveAllTitleClean', { eligible: approvePlan.eligibleCount })
            }
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span className="tabular-nums">
              {t('board.approveAll', { count: approvePlan.eligibleCount })}
            </span>
            {approvePlan.skippedRedlineCount > 0 && (
              <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[9px]">
                {t('board.skipRedline', { count: approvePlan.skippedRedlineCount })}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 flex-col overflow-hidden p-3">
        {pendingDecisions.length > 0 && (
          <div data-testid="board-decisions-banner" className="mb-3 space-y-2">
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
          </div>
        )}

        <form onSubmit={(e) => void handleQuickSubmit(e)} className="mb-3 space-y-2">
          <div className="flex items-center gap-2">
            <div className="flex shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setQuickMode('card')}
                className={`whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
                  quickMode === 'card'
                    ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {t('board.addCard')}
              </button>
              <button
                type="button"
                onClick={() => setQuickMode('drop')}
                className={`flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
                  quickMode === 'drop'
                    ? 'bg-[var(--accent-primary)]/18 text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Sparkles className="h-2.5 w-2.5" />
                {t('board.quickDrop')}
              </button>
            </div>
            <input
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder={
                quickMode === 'drop'
                  ? t('board.quickDropPlaceholder')
                  : t('board.addCardPlaceholder')
              }
              className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
            />
            {quickMode === 'card' && (
              <button
                type="button"
                data-testid="board-card-v2-options-toggle"
                onClick={() => setCardOptionsOpen((v) => !v)}
                className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                  cardOptionsOpen
                    ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                    : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{t('v2.staging.optionsToggle')}</span>
                {cardOptionsOpen ? (
                  <ChevronDown className="h-3 w-3" />
                ) : (
                  <ChevronRight className="h-3 w-3" />
                )}
              </button>
            )}
            <button
              type="submit"
              disabled={!quickInput.trim() || submitting}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('board.queueBtn')}
            </button>
            <button
              type="button"
              onClick={() => void syncGithub(repo.id, factory.id)}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              title={t('board.syncGhTitle')}
            >
              <RefreshCw className="h-3 w-3" />
              {t('board.syncGh')}
            </button>
          </div>

          {quickMode === 'card' && cardOptionsOpen && (
            <div
              data-testid="board-card-v2-options-panel"
              className="forge-surface space-y-3 rounded-xl p-3 text-xs"
            >
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                <RigorTierSelector
                  value={cardRigorTier}
                  onChange={setCardRigorTier}
                  compact
                />
                <CardAdvancedToggles
                  arenaEnabled={cardArenaEnabled}
                  onArenaChange={setCardArenaEnabled}
                  formalVerifyEnabled={cardFormalVerifyEnabled}
                  onFormalVerifyChange={setCardFormalVerifyEnabled}
                  compact
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 border-t border-[var(--border-subtle)] pt-2.5 sm:grid-cols-3">
                <label className="text-[11px] text-[var(--text-secondary)]">
                  {t('v2.staging.modeLabel')}
                  <select
                    data-testid="card-staging-mode-select"
                    value={stagingMode}
                    onChange={(e) => setStagingMode(e.target.value as StagingMode)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                  >
                    {STAGING_MODES.map((m) => (
                      <option key={m} value={m}>
                        {localizeStagingMode(locale, m)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex cursor-pointer items-center gap-2 self-end rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={cardIsBugFix}
                    onChange={(e) => setCardIsBugFix(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>{t('v2.staging.isBugFix')}</span>
                </label>

                <label className="flex cursor-pointer items-center gap-2 self-end rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={cardRequiresLock}
                    onChange={(e) => setCardRequiresLock(e.target.checked)}
                    className="accent-[var(--accent-primary)]"
                  />
                  <span>{t('v2.staging.requiresLock')}</span>
                </label>
              </div>

              {stagingMode !== 'ship_complete' && (
                <div className="space-y-2 rounded-xl border border-[var(--color-warning)]/35 bg-[var(--color-warning)]/8 p-2.5 text-[11px] text-[var(--text-secondary)]">
                  {stagingMode === 'unvalidated_hypothesis' ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label>
                        {t('v2.staging.hypothesisLabel')}
                        <input
                          type="text"
                          value={hypothesisStatement}
                          onChange={(e) => setHypothesisStatement(e.target.value)}
                          placeholder={t('v2.staging.hypothesisPlaceholder')}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                        />
                      </label>
                      <label>
                        {t('v2.staging.sunkCostLabel')}
                        <input
                          type="text"
                          value={sunkCostAssets}
                          onChange={(e) => setSunkCostAssets(e.target.value)}
                          placeholder={t('v2.staging.sunkCostPlaceholder')}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="block">
                      {t('v2.staging.blockerLabel')}
                      <input
                        type="text"
                        value={externalBlockerRef}
                        onChange={(e) => setExternalBlockerRef(e.target.value)}
                        placeholder={t('v2.staging.blockerPlaceholder')}
                        className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                      />
                    </label>
                  )}
                  <label className="block">
                    {t('v2.staging.rationaleLabel')}
                    <input
                      type="text"
                      value={stagingRationale}
                      onChange={(e) => setStagingRationale(e.target.value)}
                      placeholder={t('v2.staging.rationalePlaceholder')}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none"
                    />
                  </label>
                </div>
              )}
            </div>
          )}
        </form>

        <div className="grid min-h-0 flex-1 grid-cols-5 gap-2.5 overflow-x-auto">
          {COLUMN_DEFS.map((col) => (
            <KanbanColumn
              key={col.id}
              id={col.id}
              label={localizeColumn(locale, col.id)}
              highlight={col.highlight}
              accent={col.accent}
              cards={grouped[col.id]}
              onOpenCard={(cardId) => void openCard(cardId)}
              onLockUpstream={handleLockUpstream}
              onTranslateCard={handleTranslateCard}
              lockingCardId={lockingCardId}
            />
          ))}
        </div>
      </div>

      <AnimatePresence>
        {infoOpen && (
          <div className="fixed inset-0 z-40 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setInfoOpen(false)}
              className="absolute inset-0 bg-black/45 backdrop-blur-xs"
            />
            <motion.aside
              data-testid="factory-info-drawer"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 36 }}
              className="relative z-10 flex h-full w-full max-w-sm flex-col border-l border-[var(--border-card)] bg-[var(--bg-canvas)] shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <Info className="h-4 w-4 text-[var(--accent-primary)]" />
                  {t('board.factoryInfo')}
                </div>
                <button
                  type="button"
                  onClick={() => setInfoOpen(false)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={t('common.close')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
                <section>
                  <h2 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t('board.goal')}
                  </h2>
                  <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {factory.goal}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1 rounded bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[var(--text-secondary)]">
                      <GitBranch className="h-3 w-3" />
                      {repo.deliveryPolicy.targetBranch}
                    </span>
                    <span className="rounded bg-[var(--bg-pill)] px-2 py-0.5 text-[var(--text-secondary)]">
                      {localizeWorkspaceKind(locale, repo.workspaceKind)}
                    </span>
                  </div>
                </section>

                {(nightShiftTrail.length > 0 || factory.nightShiftPredicate) && (
                  <NightShiftTrailPanel
                    rows={nightShiftTrail}
                    predicate={factory.nightShiftPredicate}
                  />
                )}

                <section>
                  <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t('board.memory', { count: memoryRules.length })}
                  </h2>
                  <div className="space-y-2">
                    {pendingRules.map((rule) => (
                      <div
                        key={rule.id}
                        className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/8 p-2.5"
                      >
                        <div className="mb-1 flex items-center justify-between gap-1">
                          <span className="whitespace-nowrap rounded bg-[var(--accent-primary)]/20 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[var(--accent-primary)]">
                            {t('board.needsYouBadge')}
                          </span>
                          <span className="truncate font-mono text-[9px] text-[var(--text-muted)]">
                            {rule.targetFile ?? 'AGENTS.md'}
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug text-[var(--text-primary)]">
                          {rule.ruleText}
                        </p>
                        {rule.reason && (
                          <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                            {localizeRuleReason(locale, rule.reason)}
                          </p>
                        )}
                        <div className="mt-2 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void approveRule(rule.id)}
                            className="flex-1 rounded-md bg-[var(--accent-primary)] px-2 py-1 text-[10px] font-semibold text-[var(--accent-primary-fg)]"
                          >
                            {t('common.approve')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void ignoreRule(rule.id)}
                            className="rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1 text-[10px] text-[var(--text-secondary)]"
                          >
                            {t('common.ignore')}
                          </button>
                        </div>
                      </div>
                    ))}

                    {recentAutoRules.map((rule) => (
                      <div
                        key={rule.id}
                        className="rounded-xl border border-[var(--color-success)]/30 bg-[var(--bg-surface-subtle)] p-2.5"
                      >
                        <div className="mb-1 flex items-center justify-between gap-1">
                          <span className="whitespace-nowrap rounded bg-[var(--color-success)]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[var(--color-success)]">
                            {t('board.newAutoBadge')}
                          </span>
                          <button
                            type="button"
                            onClick={() => void undoRule(rule.id)}
                            className="inline-flex items-center gap-0.5 whitespace-nowrap text-[10px] font-medium text-[var(--text-muted)] hover:text-[var(--color-warning)]"
                          >
                            <Undo2 className="h-2.5 w-2.5" />
                            {t('common.undo')}
                          </button>
                        </div>
                        <p className="text-[11px] leading-snug text-[var(--text-secondary)]">
                          {rule.ruleText}
                        </p>
                      </div>
                    ))}

                    {pendingRules.length === 0 && recentAutoRules.length === 0 && (
                      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-[10px] text-[var(--text-muted)]">
                        {t('board.memoryEmpty')}
                      </div>
                    )}
                  </div>
                </section>

                <section className="flex flex-col">
                  <h2 className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t('board.leadChatHeading')}
                  </h2>
                  <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)]">
                    <div ref={chatRef} className="max-h-56 space-y-1.5 overflow-y-auto p-2.5">
                      {leadMessages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-6 text-center text-[11px] text-[var(--text-muted)]">
                          <Activity className="mb-1 h-4 w-4" />
                          {t('live.steerLeadEmpty', { name: factory.leadName })}
                        </div>
                      ) : (
                        leadMessages.map((m) => (
                          <div
                            key={m.id}
                            className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
                              m.role === 'user'
                                ? 'ml-5 border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                                : m.role === 'system'
                                  ? 'bg-[var(--bg-surface-subtle)] font-mono text-[10px] text-[var(--text-muted)]'
                                  : 'mr-4 border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]'
                            }`}
                          >
                            <div className="mb-0.5 flex items-center justify-between gap-2 text-[9px] text-[var(--text-muted)]">
                              <span className="font-semibold uppercase">
                                {localizeRole(locale, m.role)}
                              </span>
                              <span>{formatRelativeTime(m.ts, locale)}</span>
                            </div>
                            <div>{m.text}</div>
                          </div>
                        ))
                      )}
                    </div>

                    <form
                      onSubmit={(e) => void handleLeadSubmit(e)}
                      className="flex items-center gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-2"
                    >
                      <input
                        type="text"
                        value={leadDraft}
                        onChange={(e) => setLeadDraft(e.target.value)}
                        placeholder={t('live.messageLeadPlaceholder', { name: factory.leadName })}
                        className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={!leadDraft.trim() || sendingLead}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--accent-primary-fg)] disabled:opacity-40"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                        aria-label={t('live.sendLeadAria')}
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </div>
                </section>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
