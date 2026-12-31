import { useMemo, useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowLeft,
  CheckCheck,
  GitBranch,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Undo2,
  Zap,
} from 'lucide-react';
import { BotAvatar } from '@/components/BotAvatar';
import { ComputersStrip } from '@/components/ComputersStrip';
import { localizeApprovalMode, localizeColumn } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { computeApproveAllPlan } from '@/lib/api';
import { formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';
import type { Card, ColumnState } from '@/types';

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

function KanbanCard({
  card,
  onOpen,
}: {
  card: Card;
  onOpen: (id: string) => void;
}) {
  const { locale, t } = useI18n();
  const isRedline = card.riskLevel === 'high_redline';
  const isNeedsYou = card.columnState === 'needs_you';

  return (
    <motion.button
      layout
      layoutId={`card-${card.id}`}
      type="button"
      onClick={() => onOpen(card.id)}
      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
      className={`group w-full rounded-xl border p-3 text-left transition-all hover:-translate-y-0.5 ${
        isRedline && isNeedsYou
          ? 'border-[var(--color-redline)]/55 bg-[var(--color-redline)]/10 hover:border-[var(--color-redline)]'
          : isNeedsYou
            ? 'border-[var(--needs-you-border)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]'
            : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]/45'
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] text-[var(--text-muted)]">#{card.seqNumber}</span>
        <div className="flex items-center gap-1">
          {isRedline && (
            <span
              className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-[var(--color-redline)]/45 bg-[var(--color-redline)]/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase"
              style={{ color: 'var(--color-redline)' }}
              title={card.riskReasons.join('; ') || t('board.redlineDefaultTooltip')}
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
              {card.gatekeeperStatus}
            </span>
          )}
          {card.reverted && (
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-white/8 px-1.5 py-0.5 text-[9px] text-[var(--text-secondary)]">
              <RotateCcw className="h-2.5 w-2.5" />
              {t('board.reverted')}
            </span>
          )}
        </div>
      </div>

      <div className="line-clamp-2 text-xs font-medium leading-snug text-[var(--text-primary)]">
        {card.title}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
        <span className="truncate font-mono">
          {card.assignedRole ?? card.branchName ?? t('board.unassigned')}
        </span>
        <span className="shrink-0 whitespace-nowrap">
          {formatRelativeTime(card.updatedAt, locale)}
        </span>
      </div>
    </motion.button>
  );
}

function KanbanColumn({
  id,
  label,
  highlight,
  accent,
  cards,
  onOpenCard,
}: {
  id: ColumnState;
  label: string;
  highlight?: boolean;
  accent?: string;
  cards: Card[];
  onOpenCard: (id: string) => void;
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
          <span className="tabular-nums rounded-full bg-white/6 px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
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
                  <KanbanCard card={card} onOpen={onOpenCard} />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {cards.map((card) => (
              <KanbanCard key={card.id} card={card} onOpen={onOpenCard} />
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
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [quickInput, setQuickInput] = useState('');
  const [quickMode, setQuickMode] = useState<'card' | 'drop'>('card');
  const [submitting, setSubmitting] = useState(false);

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

  const { factory, repo, activeRuns, memoryRules, leadMessages } = factoryDetail;

  const handleQuickSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const text = quickInput.trim();
    if (!text || submitting) return;
    setSubmitting(true);
    try {
      if (quickMode === 'drop') {
        await quickDrop(repo.id, text, factory.id);
      } else {
        await createCard(factory.id, { title: text });
      }
      setQuickInput('');
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.queueFailed'),
        detail: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const recentAutoRules = memoryRules.filter((r) => r.verdict === 'AUTO_APPLY' && r.status === 'active');
  const pendingRules = memoryRules.filter((r) => r.status === 'pending');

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
            size={32}
            active={factory.workingCount > 0}
            needsYou={factory.needsYouCount > 0}
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {factory.name}
              </h1>
              <span className="truncate rounded-full border border-[var(--border-subtle)] bg-white/5 px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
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
            className="flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-[#0B0C0F] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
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
              <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-[9px]">
                {t('board.skipRedline', { count: approvePlan.skippedRedlineCount })}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        <aside className="hidden w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/70 p-3.5 lg:flex">
          <section>
            <h2 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t('board.goal')}
            </h2>
            <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {factory.goal}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 px-0.5 font-mono text-[10px] text-[var(--text-muted)]">
              <GitBranch className="h-3 w-3" />
              <span className="truncate">{repo.deliveryPolicy.targetBranch}</span>
            </div>
          </section>

          <section>
            <div className="mb-1.5 flex items-center justify-between">
              <h2 className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t('board.memory', { count: memoryRules.length })}
              </h2>
            </div>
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
                  <div className="mt-2 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void approveRule(rule.id)}
                      className="flex-1 rounded-md bg-[var(--accent-primary)] px-2 py-1 text-[10px] font-semibold text-[#0B0C0F]"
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
                  className="rounded-xl border border-[var(--color-success)]/30 bg-[var(--bg-card)] p-2.5"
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
                <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-2.5 text-[10px] text-[var(--text-muted)]">
                  {t('board.memoryEmpty')}
                </div>
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t('board.workingHere', { count: activeRuns.length })}
            </h2>
            <div className="space-y-1.5">
              {activeRuns.length === 0 ? (
                <div className="text-[10px] text-[var(--text-muted)]">
                  {t('board.noActiveRuns')}
                </div>
              ) : (
                activeRuns.map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2"
                  >
                    <BotAvatar
                      name={run.roleName}
                      size={26}
                      active={run.status === 'running'}
                      needsYou={run.status === 'waiting_human'}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate text-[11px] font-medium text-[var(--text-primary)]">
                          {run.roleName}
                        </span>
                        <span className="rounded bg-white/6 px-1 py-0.5 font-mono text-[8px] text-[var(--text-muted)]">
                          {run.engine}
                        </span>
                      </div>
                      <div className="truncate text-[10px] text-[var(--text-muted)]">
                        {run.activity || run.status}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden p-3">
          <form onSubmit={(e) => void handleQuickSubmit(e)} className="mb-3 flex items-center gap-2">
            <div className="flex shrink-0 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setQuickMode('card')}
                className={`whitespace-nowrap rounded-md px-2 py-1 font-medium transition-colors ${
                  quickMode === 'card'
                    ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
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
              className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
            />
            <button
              type="submit"
              disabled={!quickInput.trim() || submitting}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-[#0B0C0F] disabled:opacity-40"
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
              />
            ))}
          </div>
        </div>
      </div>

      <ComputersStrip
        factory={factory}
        activeRuns={activeRuns}
        leadMessages={leadMessages}
      />
    </div>
  );
}
