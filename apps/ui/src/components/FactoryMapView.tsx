import { useEffect, useId, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  FolderPlus,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { BotAvatar } from '@/components/BotAvatar';
import {
  formatThroughputDate,
  formatThroughputTick,
  localizeActivity,
  localizePreset,
  localizeRepoKind,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { CARD_SPRING, OdometerCount, PILL_SPRING } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';
import type { Card, DailyThroughput, DashboardResponse, Factory } from '@/types';

export function getRollbackRateColor(pct: number): string {
  if (pct <= 0) return 'var(--color-success)';
  if (pct < 20) return 'var(--color-warning)';
  return 'var(--color-redline)';
}

export function shouldShowMiniThroughputChart(series: DailyThroughput[]): boolean {
  return series.filter((d) => d.count > 0).length >= 3;
}

function localDateKey(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function deriveFactorySparklinePoints(
  factory: Factory,
  dashboard: DashboardResponse,
  cardsByFactory: Record<string, Card[]>,
): number[] {
  const cards = cardsByFactory[factory.id];
  if (cards && cards.length > 0) {
    const keys: string[] = [];
    const now = new Date();
    for (let offset = -6; offset <= 0; offset += 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
      keys.push(localDateKey(d.getTime()));
    }
    const counts = new Array<number>(7).fill(0);
    for (const c of cards) {
      if (c.columnState !== 'merged' || c.reverted) continue;
      const idx = keys.indexOf(localDateKey(c.updatedAt));
      if (idx !== -1) counts[idx] += 1;
    }
    counts[6] = Math.max(counts[6], factory.mergedToday);
    return counts;
  }

  if (dashboard.factories.length === 1 && dashboard.throughputSeries.length >= 2) {
    return dashboard.throughputSeries.slice(-7).map((d) => Math.max(0, d.count));
  }

  return [0, 0, 0, 0, 0, 0, Math.max(0, factory.mergedToday)];
}

function FactoryMiniSparkline({
  factoryId,
  points,
  active,
  hasNeedsYou,
  ariaLabel,
}: {
  factoryId: string;
  points: number[];
  active: boolean;
  hasNeedsYou: boolean;
  ariaLabel: string;
}) {
  const gradId = useId();
  const w = 56;
  const h = 18;
  const padX = 2;
  const padY = 2.5;
  const maxVal = Math.max(1, ...points);
  const stroke = active
    ? 'var(--color-success)'
    : hasNeedsYou
      ? 'var(--accent-primary)'
      : 'var(--text-muted)';

  const coords = points.map((val, idx) => {
    const x =
      points.length <= 1 ? w / 2 : padX + (idx / (points.length - 1)) * (w - padX * 2);
    const y = h - padY - (val / maxVal) * (h - padY * 2);
    return { x, y };
  });

  const linePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath =
    coords.length > 1
      ? `M ${first.x.toFixed(1)} ${first.y.toFixed(1)} ${coords
          .slice(1)
          .map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
          .join(' ')} L ${last.x.toFixed(1)} ${h} L ${first.x.toFixed(1)} ${h} Z`
      : '';

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      role="img"
      aria-label={ariaLabel}
      data-testid={`factory-sparkline-${factoryId}`}
      className="shrink-0 overflow-visible"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
      {coords.length > 1 && (
        <polyline
          points={linePoints}
          fill="none"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {last && <circle cx={last.x} cy={last.y} r="2" fill={stroke} />}
    </svg>
  );
}

function FactoryStageMicroBar({
  factory,
  title,
}: {
  factory: Factory;
  title: string;
}) {
  const lowRiskReview = Math.max(0, factory.needsYouCount - factory.redlineCount);
  const total =
    factory.workingCount + lowRiskReview + factory.redlineCount + factory.mergedToday;

  const segments: Array<{ key: string; value: number; color: string }> = [
    { key: 'working', value: factory.workingCount, color: 'var(--color-link)' },
    { key: 'review', value: lowRiskReview, color: 'var(--accent-primary)' },
    { key: 'redline', value: factory.redlineCount, color: 'var(--color-redline)' },
    { key: 'merged', value: factory.mergedToday, color: 'var(--color-success)' },
  ];

  return (
    <div
      data-testid={`factory-stage-bar-${factory.id}`}
      title={title}
      className="mt-3 flex h-[4px] w-full gap-[2px] overflow-hidden rounded-full bg-[var(--border-subtle)]"
    >
      {total > 0 &&
        segments
          .filter((seg) => seg.value > 0)
          .map((seg) => (
            <span
              key={seg.key}
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${(seg.value / total) * 100}%`,
                backgroundColor: seg.color,
              }}
            />
          ))}
    </div>
  );
}

export function FactoryMapView() {
  const { locale, t } = useI18n();
  const reducedMotion = Boolean(useReducedMotion());
  const api = useFactoryStore((s) => s.api);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const repoFilterId = useFactoryStore((s) => s.repoFilterId);
  const setRepoFilter = useFactoryStore((s) => s.setRepoFilter);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const setNewFactoryOpen = useFactoryStore((s) => s.setNewFactoryOpen);
  const setAddRepoOpen = useFactoryStore((s) => s.setAddRepoOpen);
  const approveAllGlobal = useFactoryStore((s) => s.approveAllGlobal);
  const [hydratedCardsByFactory, setHydratedCardsByFactory] = useState<Record<string, Card[]>>({});

  useEffect(() => {
    if (!api || !dashboard || dashboard.factories.length === 0) return;
    let cancelled = false;
    const missing = dashboard.factories.filter(
      (f) => !(f.id in hydratedCardsByFactory) && factoryDetail?.factory.id !== f.id,
    );
    if (missing.length === 0) return;

    void Promise.allSettled(missing.map((f) => api.getFactory(f.id))).then((results) => {
      if (cancelled) return;
      const updates: Record<string, Card[]> = {};
      for (let i = 0; i < results.length; i += 1) {
        const res = results[i];
        if (res.status === 'fulfilled' && Array.isArray(res.value.cards)) {
          updates[missing[i].id] = res.value.cards;
        }
      }
      if (Object.keys(updates).length > 0) {
        setHydratedCardsByFactory((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [api, dashboard, factoryDetail?.factory.id, hydratedCardsByFactory]);

  const cardsByFactory = useMemo(() => {
    const map: Record<string, Card[]> = { ...hydratedCardsByFactory };
    if (factoryDetail) {
      map[factoryDetail.factory.id] = factoryDetail.cards;
    }
    return map;
  }, [factoryDetail, hydratedCardsByFactory]);

  if (!dashboard) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
        {t('map.loading')}
      </div>
    );
  }

  if (dashboard.repos.length === 0) {
    return (
      <div className="relative flex h-full flex-col items-center justify-center overflow-hidden px-6">
        <div
          className="forge-wallpaper-layer"
          style={{
            backgroundImage: 'var(--wallpaper-factory-map)',
            opacity: 'var(--wallpaper-factory-map-opacity)' as unknown as number,
          }}
        />
        <div
          data-testid="empty-projects-onboarding"
          className="forge-surface relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl p-8 text-center"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-primary)]">
            <FolderPlus className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            {t('map.emptyTitle')}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
            {t('map.emptyDesc')}
          </p>
          <button
            type="button"
            data-testid="empty-add-project-cta"
            onClick={() => setAddRepoOpen(true)}
            className="btn-mono-primary mt-6 flex items-center gap-2 whitespace-nowrap rounded-lg px-5 py-2.5 text-xs font-semibold transition-colors"
          >
            <Plus className="h-4 w-4" />
            {t('map.emptyCta')}
          </button>
        </div>
      </div>
    );
  }

  const showMiniChart = shouldShowMiniThroughputChart(dashboard.throughputSeries);
  const maxBar = Math.max(1, ...dashboard.throughputSeries.map((d) => d.count));
  const eligibleEstimate = Math.max(0, dashboard.needsYouCount - dashboard.redlineCount);
  const rollbackColor = getRollbackRateColor(dashboard.rollbackRatePct);
  const overviewSummary = t('map.overviewSummary', {
    factories: dashboard.factories.length,
    working: dashboard.workingCount,
    needsYou: dashboard.needsYouCount,
  });

  return (
    <div className="relative flex h-full flex-col overflow-x-hidden overflow-y-auto">
      <div
        className="forge-wallpaper-layer"
        style={{
          backgroundImage: 'var(--wallpaper-factory-map)',
          opacity: 'var(--wallpaper-factory-map-opacity)' as unknown as number,
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1060px] flex-1 flex-col px-6 pt-7 pb-10 lg:px-9">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            {t('map.title')}
          </h1>

          <div className="flex items-center gap-2.5">
            {dashboard.needsYouCount > 0 ? (
              <button
                type="button"
                onClick={() => void approveAllGlobal()}
                className="flex items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--accent-primary)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] transition-opacity hover:opacity-90"
                title={
                  dashboard.redlineCount > 0
                    ? t('map.approveAllTitleWithRedline', {
                        eligible: eligibleEstimate,
                        redlines: dashboard.redlineCount,
                      })
                    : t('map.approveAllTitleLowRisk', { count: dashboard.needsYouCount })
                }
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
                <span className="tabular-nums">
                  <OdometerCount value={t('map.waitForYes', { count: dashboard.needsYouCount })} />
                </span>
                {dashboard.redlineCount > 0 && (
                  <span className="tabular-nums text-[10.5px] font-semibold text-[var(--color-redline)]">
                    <OdometerCount value={t('map.lockedBadge', { count: dashboard.redlineCount })} />
                  </span>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--success-soft)] px-3 py-1.5 text-xs font-medium text-[var(--color-success)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('map.allClear')}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,8fr)_minmax(248px,4fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            {dashboard.repos.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void setRepoFilter(null)}
                  className={`relative whitespace-nowrap rounded-full border border-transparent px-3 py-1 text-xs font-medium transition-colors ${
                    repoFilterId === null
                      ? 'font-semibold text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {repoFilterId === null && (
                    <motion.span
                      layoutId="map-repo-filter-pill"
                      transition={PILL_SPRING}
                      className="absolute inset-0 rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)]"
                    />
                  )}
                  <span className="relative z-10">
                    {t('map.allRepos', { count: dashboard.repos.length })}
                  </span>
                </button>
                {dashboard.repos.map((repo) => {
                  const active = repoFilterId === repo.id;
                  return (
                    <button
                      key={repo.id}
                      type="button"
                      onClick={() => void setRepoFilter(repo.id)}
                      className={`relative whitespace-nowrap rounded-full border border-transparent px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'font-semibold text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="map-repo-filter-pill"
                          transition={PILL_SPRING}
                          className="absolute inset-0 rounded-full border border-[var(--border-card)] bg-[var(--bg-elevated)]"
                        />
                      )}
                      <span className="relative z-10">
                        {repo.name}
                        <span className="ml-1.5 font-mono text-[10.5px] text-[var(--text-muted)]">
                          {localizeRepoKind(locale, repo.repoKind)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col gap-3.5">
              {dashboard.factories.map((factory, idx) => {
                const hasNeedsYou = factory.needsYouCount > 0;
                const isWorking = factory.workingCount > 0;
                const beaconState = isWorking ? 'active' : hasNeedsYou ? 'review' : 'idle';
                const sparkPoints = deriveFactorySparklinePoints(
                  factory,
                  dashboard,
                  cardsByFactory,
                );
                const stageTitle = t('map.stageBarTitle', {
                  working: factory.workingCount,
                  review: Math.max(0, factory.needsYouCount - factory.redlineCount),
                  redline: factory.redlineCount,
                  merged: factory.mergedToday,
                });

                return (
                  <motion.button
                    key={factory.id}
                    type="button"
                    onClick={() => void openFactory(factory.id)}
                    initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={reducedMotion ? undefined : { y: -1.5 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.992 }}
                    transition={reducedMotion ? { duration: 0.01 } : { ...CARD_SPRING, delay: idx * 0.03 }}
                    className="forge-surface group flex w-full flex-col justify-between rounded-xl px-6 pt-5 pb-4 text-left transition-colors hover:border-[var(--border-card)] hover:bg-[var(--bg-card-hover)]"
                    style={
                      hasNeedsYou
                        ? { boxShadow: 'inset 3px 0 0 var(--accent-primary)' }
                        : isWorking
                          ? { boxShadow: 'inset 3px 0 0 var(--color-link)' }
                          : undefined
                    }
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <BotAvatar
                            name={factory.leadName}
                            avatar={factory.leadAvatar}
                            size={34}
                            active={isWorking}
                            needsYou={hasNeedsYou}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
                              {factory.name}
                            </div>
                            <div className="mt-0.5 truncate text-[12px] text-[var(--text-muted)]">
                              {t('map.leadLabel', {
                                name: factory.leadName,
                                preset: localizePreset(locale, factory.preset),
                              })}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-3">
                          <FactoryMiniSparkline
                            factoryId={factory.id}
                            points={sparkPoints}
                            active={isWorking}
                            hasNeedsYou={hasNeedsYou}
                            ariaLabel={t('map.sparklineAria', { name: factory.name })}
                          />
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[12px] tabular-nums ${
                              isWorking
                                ? 'text-[var(--color-success)]'
                                : hasNeedsYou
                                  ? 'text-[var(--accent-primary)]'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            <span
                              data-testid={`factory-status-beacon-${factory.id}`}
                              data-beacon={beaconState}
                              className={`sf-status-beacon h-2 w-2 ${
                                beaconState === 'active'
                                  ? 'bg-[var(--color-success)]'
                                  : beaconState === 'review'
                                    ? 'bg-[var(--accent-primary)]'
                                    : 'bg-[var(--text-muted)]/60'
                              }`}
                            />
                            <OdometerCount
                              value={t('map.workingCount', { count: factory.workingCount })}
                            />
                          </span>
                        </div>
                      </div>

                      <p className="mt-3 line-clamp-2 max-w-[60ch] text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {factory.goal}
                      </p>

                      <FactoryStageMicroBar factory={factory} title={stageTitle} />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-[12px]">
                      <span
                        className={`inline-flex min-w-0 items-center gap-1.5 truncate ${
                          hasNeedsYou
                            ? 'text-[var(--accent-primary)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        <Activity className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {localizeActivity(locale, factory.activeActivity)}
                        </span>
                      </span>

                      <span className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                        <OdometerCount
                          value={t('map.workingCount', { count: factory.workingCount })}
                        />
                        {hasNeedsYou && (
                          <span className="font-semibold text-[var(--accent-primary)]">
                            <OdometerCount
                              value={t('map.needYouCount', { count: factory.needsYouCount })}
                            />
                          </span>
                        )}
                        {factory.redlineCount > 0 && (
                          <span className="font-semibold text-[var(--color-redline)]">
                            <OdometerCount value={factory.redlineCount} />
                          </span>
                        )}
                        <OdometerCount
                          value={t('map.mergedToday', { count: factory.mergedToday })}
                        />
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <aside className="flex flex-col gap-3 lg:sticky lg:top-6">
            <div
              data-testid="map-kpi-bar"
              className="forge-surface flex flex-col gap-3 rounded-xl px-4.5 py-4"
            >
              <div className="flex items-baseline justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[12px] text-[var(--text-muted)]">
                    {t('map.kpiMergedMonth')}
                  </span>
                  <span className="tabular-nums text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
                    <OdometerCount value={dashboard.mergedThisMonth} />
                  </span>
                </div>

                <div className="flex flex-col gap-0.5 text-right">
                  <span className="text-[12px] text-[var(--text-muted)]">
                    {t('map.kpiRollbackRate')}
                  </span>
                  <span
                    data-testid="kpi-rollback-rate"
                    className="tabular-nums text-[22px] font-semibold tracking-tight"
                    style={{ color: rollbackColor }}
                  >
                    {dashboard.rollbackRatePct.toFixed(1)}%
                  </span>
                </div>
              </div>

              <div className="border-t border-[var(--border-subtle)] pt-2.5 text-[12px] tabular-nums text-[var(--text-secondary)]">
                {overviewSummary}
              </div>

              {showMiniChart && (
                <div
                  data-testid="kpi-mini-trend"
                  className="border-t border-[var(--border-subtle)] pt-2.5"
                >
                  <div className="mb-1.5 text-[11px] text-[var(--text-muted)]">
                    {t('map.dailyTrendLabel')}
                  </div>
                  <div className="flex h-10 items-end gap-1.5">
                    {dashboard.throughputSeries.map((point, idx) => {
                      const rawDate = point.date ?? point.label;
                      const tooltipDate = formatThroughputDate(locale, rawDate);
                      const tickLabel = formatThroughputTick(locale, rawDate);
                      const pct =
                        point.count === 0
                          ? 10
                          : Math.max(18, Math.round((point.count / maxBar) * 100));
                      const isLast = idx === dashboard.throughputSeries.length - 1;
                      return (
                        <div
                          key={`${rawDate}-${idx}`}
                          className="flex flex-1 flex-col items-center gap-0.5"
                          title={t('map.barTooltip', { label: tooltipDate, count: point.count })}
                        >
                          <div className="flex h-6 w-full items-end">
                            <div
                              className="w-full rounded-t-xs"
                              style={{
                                height: `${pct}%`,
                                backgroundColor:
                                  point.count === 0
                                    ? 'var(--bg-pill)'
                                    : isLast
                                      ? 'var(--text-primary)'
                                      : 'var(--text-muted)',
                              }}
                            />
                          </div>
                          <span className="whitespace-nowrap font-mono text-[9px] text-[var(--text-muted)]">
                            {tickLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="forge-surface rounded-xl p-3">
              <button
                type="button"
                onClick={() => setNewFactoryOpen(true)}
                className="btn-mono-primary flex h-9 w-full items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-semibold transition-colors"
              >
                {t('map.newFactoryTitle')}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
