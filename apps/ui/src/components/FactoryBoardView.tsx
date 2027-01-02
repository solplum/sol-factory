import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  GitBranch,
  GitMerge,
  Hammer,
  Info,
  Loader2,
  Lock,
  MessageSquarePlus,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  TrainFront,
  Undo2,
  X,
  Zap,
} from 'lucide-react';
import { BilingualTextBlock, needsZhTranslation } from '@/components/v2/BilingualTextBlock';
import { DecisionForkCard } from '@/components/v2/DecisionForkCard';
import { DependencyGateBadge } from '@/components/v2/DependencyGateBadge';
import { NightShiftTrailPanel } from '@/components/v2/NightShiftTrailPanel';
import {
  localizeApprovalMode,
  localizeColumn,
  localizeGatekeeperStatus,
  localizeJudgeVerdict,
  localizeRigorTier,
  localizeRiskReason,
  localizeRole,
  localizeRuleReason,
  localizeVerifiabilityTier,
  localizeWorkspaceKind,
} from '@/i18n';
import { localizeMergeTrainItemStatus } from '@/i18n/semantic';
import { useI18n } from '@/i18n/useI18n';
import { computeApproveAllPlan } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format';
import { CARD_SPRING, DRAWER_SPRING, Keycap, OdometerCount, setOverlayOpen } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';
import type { Card, ColumnState } from '@/types';

type CardMotionTier = 'spring_layout' | 'virtual_gpu';
type BoardColumnId = Exclude<ColumnState, 'cancelled'>;

interface ColumnEmptySpec {
  icon: typeof ClipboardList;
  titleKey:
    | 'board.emptyPlannedTitle'
    | 'board.emptyBuildingTitle'
    | 'board.emptyProvingTitle'
    | 'board.needsYouEmpty'
    | 'board.emptyMergedTitle';
  hintKey:
    | 'board.emptyPlannedHint'
    | 'board.emptyBuildingHint'
    | 'board.emptyProvingHint'
    | 'board.emptyNeedsYouHint'
    | 'board.emptyMergedHint';
  toneClass: string;
}

const COLUMN_EMPTY_SPECS: Record<BoardColumnId, ColumnEmptySpec> = {
  planned: {
    icon: ClipboardList,
    titleKey: 'board.emptyPlannedTitle',
    hintKey: 'board.emptyPlannedHint',
    toneClass: 'text-[var(--text-secondary)] bg-[var(--bg-pill)] border-[var(--border-card)]',
  },
  building: {
    icon: Hammer,
    titleKey: 'board.emptyBuildingTitle',
    hintKey: 'board.emptyBuildingHint',
    toneClass: 'text-[var(--color-link)] bg-[var(--link-soft)] border-[var(--color-link)]/30',
  },
  proving: {
    icon: FlaskConical,
    titleKey: 'board.emptyProvingTitle',
    hintKey: 'board.emptyProvingHint',
    toneClass: 'text-[var(--color-link)] bg-[var(--link-soft)] border-[var(--color-link)]/30',
  },
  needs_you: {
    icon: ShieldCheck,
    titleKey: 'board.needsYouEmpty',
    hintKey: 'board.emptyNeedsYouHint',
    toneClass: 'text-[var(--accent-primary)] bg-[var(--accent-soft)] border-[var(--accent-primary)]/35',
  },
  merged: {
    icon: CheckCircle2,
    titleKey: 'board.emptyMergedTitle',
    hintKey: 'board.emptyMergedHint',
    toneClass: 'text-[var(--color-success)] bg-[var(--success-soft)] border-[var(--color-success)]/30',
  },
};

function KanbanEmptyGuide({
  id,
  onNewTask,
}: {
  id: BoardColumnId;
  onNewTask?: () => void;
}) {
  const { t } = useI18n();
  const spec = COLUMN_EMPTY_SPECS[id];
  const Icon = spec.icon;

  return (
    <div
      data-testid={`column-empty-guide-${id}`}
      className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)]/40 px-3 py-6 text-center"
    >
      <div
        className={`mb-2 flex h-8 w-8 items-center justify-center rounded-lg border ${spec.toneClass}`}
      >
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </div>
      <div className="text-[11px] font-semibold text-[var(--text-primary)]">
        {t(spec.titleKey)}
      </div>
      <p className="mt-1 max-w-[20ch] text-[10px] leading-relaxed text-[var(--text-muted)]">
        {t(spec.hintKey)}
      </p>
      {id === 'planned' && onNewTask && (
        <button
          type="button"
          data-testid="column-empty-new-task-btn"
          onClick={onNewTask}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:bg-[var(--bg-elevated)]"
        >
          <MessageSquarePlus className="h-3 w-3 text-[var(--accent-primary)]" />
          <span>{t('board.emptyNewTaskCta')}</span>
          <Keycap keys="⌘K" />
        </button>
      )}
    </div>
  );
}

const COLUMN_DEFS: Array<{
  id: BoardColumnId;
  accent?: string;
  highlight?: boolean;
}> = [
  { id: 'planned' },
  { id: 'building' },
  { id: 'proving' },
  { id: 'needs_you', accent: 'var(--accent-primary)', highlight: true },
  { id: 'merged', accent: 'var(--color-success)' },
];

const KanbanCard = memo(function KanbanCard({
  card,
  onOpen,
  onLockUpstream,
  onTranslateCard,
  motionTier = 'spring_layout',
  reducedMotion = false,
  locking = false,
  redlineLocked = false,
}: {
  card: Card;
  onOpen: (id: string) => void;
  onLockUpstream: (cardId: string) => Promise<void>;
  onTranslateCard: (cardId: string) => Promise<void>;
  motionTier?: CardMotionTier;
  reducedMotion?: boolean;
  locking?: boolean;
  redlineLocked?: boolean;
}) {
  const { locale, t } = useI18n();
  const isRedline = card.riskLevel === 'high_redline';
  const isActiveStage = card.columnState === 'building' || card.columnState === 'proving';
  const activeRigor = card.effectiveRigorTier ?? card.rigorTier;
  const handleTranslate = useCallback(() => onTranslateCard(card.id), [onTranslateCard, card.id]);

  const cardBody = (
    <>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {isActiveStage &&
            (motionTier === 'spring_layout' ? (
              <span
                data-beacon="active"
                className="sf-status-beacon sf-status-beacon-link h-1.5 w-1.5 bg-[var(--color-link)]"
                aria-hidden="true"
              />
            ) : (
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-link)]"
                aria-hidden="true"
              />
            ))}
          <span className="tabular-nums font-mono text-[10px] text-[var(--text-muted)]">
            #{card.seqNumber}
          </span>
          {activeRigor && (
            <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--text-secondary)]">
              {localizeRigorTier(locale, activeRigor)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {isRedline && (
            <span
              className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-[var(--color-redline)]/50 bg-[var(--color-redline)]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase"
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
              className={`rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                card.gatekeeperStatus === 'PASS'
                  ? 'border-[var(--color-success)]/35 bg-[var(--color-success)]/15 text-[var(--color-success)]'
                  : card.gatekeeperStatus === 'FAIL'
                    ? 'border-[var(--color-redline)]/40 bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                    : 'border-[var(--color-warning)]/40 bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
              }`}
            >
              {localizeGatekeeperStatus(locale, card.gatekeeperStatus)}
            </span>
          )}
          {card.reverted && (
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-[var(--border-card)] bg-[var(--bg-pill)] px-1.5 py-0.5 text-[9px] text-[var(--text-secondary)]">
              <RotateCcw className="h-2.5 w-2.5" />
              {t('board.reverted')}
            </span>
          )}
          {card.blockedBy && card.blockedBy.length > 0 && (
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/15 px-1.5 py-0.5 text-[9px] font-medium text-[var(--color-warning)]">
              <Lock className="h-2.5 w-2.5" />
              {t('board.blockedBadge', { seq: card.blockedBy[0].blockedBySeq })}
            </span>
          )}
        </div>
      </div>

      {(card.verifiabilityTier || card.judgeVerdict || (card.judgeBestScore !== null && card.judgeBestScore !== undefined)) && (
        <div className="mb-1.5 flex flex-wrap items-center gap-1">
          {card.verifiabilityTier && (
            <span
              data-testid="card-verifiability-badge"
              title={t(`v4.judge.tierTooltip.${card.verifiabilityTier}` as const)}
              className={`inline-flex items-center whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${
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
          {card.judgeVerdict && (
            <span
              data-testid="card-judge-verdict-badge"
              className={`whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[9px] font-medium ${
                card.judgeVerdict === 'pass'
                  ? 'border-[var(--color-success)]/35 bg-[var(--color-success)]/15 text-[var(--color-success)]'
                  : card.judgeVerdict === 'cheat_blocked' || card.judgeVerdict === 'self_check_blocked'
                    ? 'border-[var(--color-redline)]/40 bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                    : 'border-[var(--color-warning)]/40 bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
              }`}
            >
              {localizeJudgeVerdict(locale, card.judgeVerdict)}
            </span>
          )}
          {card.judgeBestScore !== null && card.judgeBestScore !== undefined && (
            <span className="tabular-nums whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-secondary)]">
              {t('judge.board.bestScore', {
                score: Number.isInteger(card.judgeBestScore)
                  ? String(card.judgeBestScore)
                  : card.judgeBestScore.toFixed(1),
              })}
            </span>
          )}
        </div>
      )}

      {(card.mergeBatchId || card.mergeTrainStatus) && (
        <div className="mb-1.5 flex flex-wrap items-center gap-1">
          {card.mergeTrainStatus === 'evicted' ? (
            <span
              data-testid="card-merge-train-evicted"
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/12 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--color-redline)]"
            >
              <ShieldAlert className="h-2.5 w-2.5" />
              {t('v4.board.evictedBadge')}
            </span>
          ) : (
            <span
              data-testid="card-merge-train-badge"
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[9px] font-medium ${
                card.mergeTrainStatus === 'verified' || card.mergeTrainStatus === 'landed'
                  ? 'border-[var(--color-success)]/40 bg-[var(--color-success)]/12 text-[var(--color-success)]'
                  : card.mergeTrainStatus === 'conflict_paused'
                    ? 'border-[var(--color-warning)]/45 bg-[var(--color-warning)]/12 text-[var(--color-warning)]'
                    : 'border-[var(--color-link)]/35 bg-[var(--color-link)]/12 text-[var(--color-link)]'
              }`}
            >
              <TrainFront className="h-2.5 w-2.5" />
              {card.mergeTrainStatus
                ? localizeMergeTrainItemStatus(locale, card.mergeTrainStatus)
                : t('v4.board.batchBadge', { id: (card.mergeBatchId ?? '').slice(0, 6) })}
            </span>
          )}
        </div>
      )}

      <BilingualTextBlock
        canonicalEn={card.title}
        displayZh={card.titleZh}
        translationStatus={card.translationStatus}
        onTranslate={handleTranslate}
        compact
        textClassName="line-clamp-2 text-xs font-medium leading-snug text-[var(--text-primary)]"
      />

      <DependencyGateBadge
        card={card}
        compact
        locking={locking}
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
    </>
  );

  const sharedProps = {
    role: 'button' as const,
    tabIndex: 0,
    'data-col-state': card.columnState,
    'data-risk-level': card.riskLevel,
    'data-motion-tier': motionTier,
    'data-redline-locked': redlineLocked ? 'true' : undefined,
    onClick: () => onOpen(card.id),
    onKeyDown: (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onOpen(card.id);
      }
    },
  };

  if (motionTier === 'virtual_gpu') {
    return (
      <div
        {...sharedProps}
        className="sf-virtual-card group w-full cursor-pointer p-3 text-left"
      >
        {cardBody}
      </div>
    );
  }

  return (
    <motion.div
      {...sharedProps}
      layout={!reducedMotion}
      layoutId={reducedMotion ? undefined : `card-${card.id}`}
      whileHover={reducedMotion ? undefined : { y: -1.5 }}
      whileTap={reducedMotion ? undefined : { scale: 0.988, y: 0 }}
      transition={CARD_SPRING}
      className="group w-full cursor-pointer p-3 text-left"
    >
      {cardBody}
    </motion.div>
  );
});

const KanbanColumn = memo(function KanbanColumn({
  id,
  label,
  highlight,
  accent,
  cards,
  redlineCount,
  onOpenCard,
  onNewTask,
  onLockUpstream,
  onTranslateCard,
  lockingCardId,
  redlinePulseActive = false,
  topControls,
}: {
  id: BoardColumnId;
  label: string;
  highlight?: boolean;
  accent?: string;
  cards: Card[];
  redlineCount: number;
  onOpenCard: (id: string) => void;
  onNewTask?: () => void;
  onLockUpstream: (cardId: string) => Promise<void>;
  onTranslateCard: (cardId: string) => Promise<void>;
  lockingCardId: string | null;
  redlinePulseActive?: boolean;
  topControls?: React.ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = Boolean(useReducedMotion());
  const useVirtual = cards.length > 24;
  const motionTier: CardMotionTier = useVirtual ? 'virtual_gpu' : 'spring_layout';
  const virtualizer = useVirtualizer({
    count: cards.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 98,
    overscan: 6,
    enabled: useVirtual,
  });

  return (
    <div
      data-col-id={id}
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
              <OdometerCount value={redlineCount} />
            </span>
          )}
          <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            <OdometerCount value={cards.length} />
          </span>
        </div>
      </div>

      {topControls && <div className="mb-2">{topControls}</div>}

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {cards.length === 0 ? (
          <KanbanEmptyGuide id={id} onNewTask={onNewTask} />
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
                    motionTier={motionTier}
                    reducedMotion={reducedMotion}
                    locking={lockingCardId === card.id}
                    redlineLocked={
                      redlinePulseActive &&
                      card.columnState === 'needs_you' &&
                      card.riskLevel === 'high_redline'
                    }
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
                motionTier={motionTier}
                reducedMotion={reducedMotion}
                locking={lockingCardId === card.id}
                redlineLocked={
                  redlinePulseActive &&
                  card.columnState === 'needs_you' &&
                  card.riskLevel === 'high_redline'
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export function FactoryBoardView() {
  const { locale, t } = useI18n();
  const dashboard = useFactoryStore((s) => s.dashboard);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const openChatForFactory = useFactoryStore((s) => s.openChatForFactory);
  const openCard = useFactoryStore((s) => s.openCard);
  const toggleFactoryStatus = useFactoryStore((s) => s.toggleFactoryStatus);
  const toggleFactoryApprovalMode = useFactoryStore((s) => s.toggleFactoryApprovalMode);
  const approveAllFactory = useFactoryStore((s) => s.approveAllFactory);
  const approveRule = useFactoryStore((s) => s.approveRule);
  const ignoreRule = useFactoryStore((s) => s.ignoreRule);
  const undoRule = useFactoryStore((s) => s.undoRule);
  const translateRule = useFactoryStore((s) => s.translateRule);
  const lockUpstreamCard = useFactoryStore((s) => s.lockUpstreamCard);
  const resolveDecisionFork = useFactoryStore((s) => s.resolveDecisionFork);
  const translateCard = useFactoryStore((s) => s.translateCard);
  const mergeTrainBatchesByFactory = useFactoryStore((s) => s.mergeTrainBatchesByFactory);
  const startMergeTrain = useFactoryStore((s) => s.startMergeTrain);
  const landMergeTrainBatch = useFactoryStore((s) => s.landMergeTrainBatch);

  const reducedMotion = Boolean(useReducedMotion());
  const [lockingCardId, setLockingCardId] = useState<string | null>(null);
  const [resolvingDecisionId, setResolvingDecisionId] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [trainBusy, setTrainBusy] = useState<'run' | 'land' | null>(null);
  const [redlinePulseActive, setRedlinePulseActive] = useState(false);
  const redlineTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setOverlayOpen(infoOpen);
    return () => {
      setOverlayOpen(false);
    };
  }, [infoOpen]);

  useEffect(() => {
    return () => {
      if (redlineTimerRef.current !== null) {
        window.clearTimeout(redlineTimerRef.current);
      }
    };
  }, []);

  const prevGroupedRef = useRef<Record<ColumnState, Card[]> | null>(null);
  const { grouped, redlineCounts } = useMemo(() => {
    const map: Record<ColumnState, Card[]> = {
      planned: [],
      building: [],
      proving: [],
      needs_you: [],
      merged: [],
      cancelled: [],
    };
    const reds: Record<ColumnState, number> = {
      planned: 0,
      building: 0,
      proving: 0,
      needs_you: 0,
      merged: 0,
      cancelled: 0,
    };
    for (const card of factoryDetail?.cards ?? []) {
      const col = card.columnState;
      map[col]?.push(card);
      if (card.riskLevel === 'high_redline') {
        reds[col] = (reds[col] ?? 0) + 1;
      }
    }
    const prev = prevGroupedRef.current;
    if (prev) {
      for (const col of Object.keys(map) as ColumnState[]) {
        const prevArr = prev[col];
        const nextArr = map[col];
        if (prevArr && prevArr.length === nextArr.length) {
          let same = true;
          for (let i = 0; i < nextArr.length; i += 1) {
            if (prevArr[i] !== nextArr[i]) {
              same = false;
              break;
            }
          }
          if (same) {
            map[col] = prevArr;
          }
        }
      }
    }
    prevGroupedRef.current = map;
    return { grouped: map, redlineCounts: reds };
  }, [factoryDetail?.cards]);

  const factoryId = factoryDetail?.factory.id ?? null;

  const approvePlan = useMemo(
    () => computeApproveAllPlan(factoryDetail?.cards ?? []),
    [factoryDetail?.cards],
  );

  const handleOpenCard = useCallback(
    (cardId: string) => {
      void openCard(cardId);
    },
    [openCard],
  );

  const handleNewTask = useCallback(() => {
    if (factoryId) {
      void openChatForFactory(factoryId);
    }
  }, [factoryId, openChatForFactory]);

  const handleLockUpstream = useCallback(
    async (cardId: string) => {
      setLockingCardId(cardId);
      try {
        await lockUpstreamCard(cardId);
      } finally {
        setLockingCardId(null);
      }
    },
    [lockUpstreamCard],
  );

  const handleTranslateCard = useCallback(
    async (cardId: string) => {
      await translateCard(cardId);
    },
    [translateCard],
  );

  const factoryBatches = factoryId ? mergeTrainBatchesByFactory[factoryId] ?? [] : [];
  const landableBatch =
    factoryBatches.find(
      (b) => (b.status === 'verified' || b.status === 'partial_evicted') && b.verifiedCount > 0,
    ) ?? null;
  const verifiedCardCount = grouped.needs_you.filter(
    (c) => c.mergeTrainStatus === 'verified',
  ).length;
  const verifiedTrainCount = landableBatch ? landableBatch.verifiedCount : verifiedCardCount;
  const landableBatchId = landableBatch?.id ?? null;
  const hasLandableBatch = landableBatch !== null;
  const showNeedsYouTrainControls = grouped.needs_you.length >= 2 || hasLandableBatch;
  const hasNeedsYouCards = grouped.needs_you.length > 0;

  const handleRunMergeTrain = useCallback(async () => {
    if (trainBusy || !factoryId) return;
    setTrainBusy('run');
    try {
      await startMergeTrain(factoryId);
    } finally {
      setTrainBusy(null);
    }
  }, [factoryId, startMergeTrain, trainBusy]);

  const handleLandVerifiedTrain = useCallback(async () => {
    if (trainBusy || !landableBatchId) return;
    setTrainBusy('land');
    try {
      await landMergeTrainBatch(landableBatchId);
    } finally {
      setTrainBusy(null);
    }
  }, [landMergeTrainBatch, landableBatchId, trainBusy]);

  const needsYouTopControls = useMemo(() => {
    if (!showNeedsYouTrainControls) return undefined;
    return (
      <div
        data-testid="needs-you-train-controls"
        className="flex flex-wrap items-center gap-1.5"
      >
        <button
          type="button"
          data-testid="needs-you-land-train-btn"
          title={t('v4.board.landVerifiedTrainTooltip')}
          disabled={verifiedTrainCount === 0 || !hasLandableBatch || trainBusy !== null}
          onClick={() => void handleLandVerifiedTrain()}
          className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[var(--color-success)]/15 px-2 py-1 text-[10px] font-semibold text-[var(--color-success)] transition-colors hover:bg-[var(--color-success)]/25 disabled:cursor-not-allowed"
        >
          {trainBusy === 'land' ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <GitMerge className="h-3 w-3" />
          )}
          <OdometerCount
            value={
              trainBusy === 'land'
                ? t('v4.board.landingTrain')
                : t('v4.board.landVerifiedTrain', { count: verifiedTrainCount })
            }
          />
        </button>
        <button
          type="button"
          data-testid="needs-you-run-train-btn"
          title={t('v4.board.runMergeTrainTooltip')}
          disabled={!hasNeedsYouCards || trainBusy !== null}
          onClick={() => void handleRunMergeTrain()}
          className="inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1 text-[10px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)] disabled:cursor-not-allowed"
        >
          {trainBusy === 'run' ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <TrainFront className="h-3 w-3 text-[var(--accent-primary)]" />
          )}
          <span>
            {trainBusy === 'run'
              ? t('v4.board.runningTrain')
              : t('v4.board.runMergeTrain')}
          </span>
        </button>
      </div>
    );
  }, [
    handleLandVerifiedTrain,
    handleRunMergeTrain,
    hasLandableBatch,
    hasNeedsYouCards,
    showNeedsYouTrainControls,
    t,
    trainBusy,
    verifiedTrainCount,
  ]);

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

  const { factory, repo, memoryRules } = factoryDetail;
  const allFactories = dashboard?.factories ?? [];
  const reposById = new Map((dashboard?.repos ?? []).map((r) => [r.id, r.name]));
  const recentAutoRules = memoryRules.filter((r) => r.verdict === 'AUTO_APPLY' && r.status === 'active');
  const pendingRules = memoryRules.filter((r) => r.status === 'pending');
  const pendingDecisions = (factoryDetail.decisionCards ?? []).filter((d) => d.status === 'pending');
  const nightShiftTrail = factoryDetail.nightShiftTrail ?? [];

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden">
      <div
        className="forge-wallpaper-layer"
        style={{
          backgroundImage: 'var(--wallpaper-board)',
          opacity: 'var(--wallpaper-board-opacity)' as unknown as number,
        }}
      />

      <div className="relative z-10 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {allFactories.length > 1 ? (
            <select
              data-testid="board-factory-switcher"
              aria-label={t('board.factorySwitchAria')}
              value={factory.id}
              onChange={(e) => void openFactory(e.target.value)}
              className="h-9 max-w-[440px] rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 text-[15px] font-semibold text-[var(--text-primary)] outline-none hover:border-[var(--text-muted)]"
            >
              {allFactories.map((f) => {
                const rName = reposById.get(f.repoId);
                return (
                  <option key={f.id} value={f.id}>
                    {rName ? `${f.name} · ${rName}` : f.name}
                  </option>
                );
              })}
            </select>
          ) : (
            <h1 className="truncate text-[18px] font-semibold tracking-tight text-[var(--text-primary)]">
              {factory.name}
            </h1>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-testid="board-new-task-btn"
            onClick={() => void openChatForFactory(factory.id)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-[11.5px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)]"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            {t('board.newTaskBtn')}
          </button>

          <button
            type="button"
            data-testid="factory-info-toggle"
            onClick={() => setInfoOpen((v) => !v)}
            className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[11.5px] font-medium transition-colors ${
              infoOpen
                ? 'border-[var(--text-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            {t('board.factoryInfo')}
            {pendingRules.length > 0 && (
              <span className="tabular-nums rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                <OdometerCount value={pendingRules.length} />
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFactoryApprovalMode(factory)}
            className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-[11.5px] font-medium transition-colors ${
              factory.approvalMode === 'ai_gatekeeper_low_risk'
                ? 'border-[var(--color-success)]/45 bg-[var(--success-soft)] text-[var(--color-success)]'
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
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-[11.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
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
            onClick={() => {
              if (approvePlan.skippedRedlineCount > 0) {
                if (redlineTimerRef.current !== null) {
                  window.clearTimeout(redlineTimerRef.current);
                }
                setRedlinePulseActive(true);
                redlineTimerRef.current = window.setTimeout(() => {
                  setRedlinePulseActive(false);
                  redlineTimerRef.current = null;
                }, 220);
              }
              void approveAllFactory(factory.id);
            }}
            className="btn-mono-primary flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-[11.5px] font-semibold transition-colors disabled:cursor-not-allowed"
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
            <OdometerCount value={t('board.approveAll', { count: approvePlan.eligibleCount })} />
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
          <div
            data-testid="board-decisions-banner"
            className="mb-3 max-h-[220px] shrink-0 space-y-2 overflow-y-auto pr-1"
          >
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

        <LayoutGroup id={`board-${factory.id}`}>
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-x-auto sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
            {COLUMN_DEFS.map((col) => (
              <KanbanColumn
                key={col.id}
                id={col.id}
                label={localizeColumn(locale, col.id)}
                highlight={col.highlight}
                accent={col.accent}
                cards={grouped[col.id]}
                redlineCount={redlineCounts[col.id]}
                onOpenCard={handleOpenCard}
                onNewTask={col.id === 'planned' ? handleNewTask : undefined}
                onLockUpstream={handleLockUpstream}
                onTranslateCard={handleTranslateCard}
                lockingCardId={lockingCardId}
                redlinePulseActive={redlinePulseActive}
                topControls={col.id === 'needs_you' ? needsYouTopControls : undefined}
              />
            ))}
          </div>
        </LayoutGroup>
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
              initial={reducedMotion ? { opacity: 0 } : { x: '100%' }}
              animate={reducedMotion ? { opacity: 1 } : { x: 0 }}
              exit={reducedMotion ? { opacity: 0 } : { x: '100%' }}
              transition={DRAWER_SPRING}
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
                        <BilingualTextBlock
                          canonicalEn={rule.canonicalEn ?? rule.ruleText}
                          displayZh={rule.displayZh}
                          canonicalMode="agents_md"
                          compact
                          onTranslate={async () => {
                            const res = await translateRule(rule.id);
                            if (!res) throw new Error('translation_failed');
                          }}
                          textClassName="text-[11px] leading-snug text-[var(--text-primary)]"
                        />
                        {rule.reason && (
                          <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                            {localizeRuleReason(locale, rule.reason)}
                          </p>
                        )}
                        <div className="mt-2 flex items-center gap-1.5">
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
                                className="flex-1 rounded-md bg-[var(--accent-primary)] px-2 py-1 text-[10px] font-semibold text-[var(--accent-primary-fg)] disabled:cursor-not-allowed"
                              >
                                {t('common.approve')}
                              </button>
                            );
                          })()}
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
                        <BilingualTextBlock
                          canonicalEn={rule.canonicalEn ?? rule.ruleText}
                          displayZh={rule.displayZh}
                          canonicalMode="agents_md"
                          compact
                          onTranslate={async () => {
                            const res = await translateRule(rule.id);
                            if (!res) throw new Error('translation_failed');
                          }}
                          textClassName="text-[11px] leading-snug text-[var(--text-secondary)]"
                        />
                      </div>
                    ))}

                    {pendingRules.length === 0 && recentAutoRules.length === 0 && (
                      <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-[10px] text-[var(--text-muted)]">
                        {t('board.memoryEmpty')}
                      </div>
                    )}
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
