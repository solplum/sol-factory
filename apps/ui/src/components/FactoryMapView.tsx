import { motion } from 'framer-motion';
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
import { OdometerCount } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';
import type { DailyThroughput } from '@/types';

export function getRollbackRateColor(pct: number): string {
  if (pct <= 0) return 'var(--color-success)';
  if (pct < 20) return 'var(--color-warning)';
  return 'var(--color-redline)';
}

export function shouldShowMiniThroughputChart(series: DailyThroughput[]): boolean {
  return series.filter((d) => d.count > 0).length >= 3;
}

export function FactoryMapView() {
  const { locale, t } = useI18n();
  const dashboard = useFactoryStore((s) => s.dashboard);
  const repoFilterId = useFactoryStore((s) => s.repoFilterId);
  const setRepoFilter = useFactoryStore((s) => s.setRepoFilter);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const setNewFactoryOpen = useFactoryStore((s) => s.setNewFactoryOpen);
  const setAddRepoOpen = useFactoryStore((s) => s.setAddRepoOpen);
  const approveAllGlobal = useFactoryStore((s) => s.approveAllGlobal);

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
                    {t('map.lockedBadge', { count: dashboard.redlineCount })}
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
                  className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    repoFilterId === null
                      ? 'border-[var(--border-card)] bg-[var(--bg-elevated)] font-semibold text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t('map.allRepos', { count: dashboard.repos.length })}
                </button>
                {dashboard.repos.map((repo) => (
                  <button
                    key={repo.id}
                    type="button"
                    onClick={() => void setRepoFilter(repo.id)}
                    className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      repoFilterId === repo.id
                        ? 'border-[var(--border-card)] bg-[var(--bg-elevated)] font-semibold text-[var(--text-primary)]'
                        : 'border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {repo.name}
                    <span className="ml-1.5 font-mono text-[10.5px] text-[var(--text-muted)]">
                      {localizeRepoKind(locale, repo.repoKind)}
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-3.5">
              {dashboard.factories.map((factory, idx) => {
                const hasNeedsYou = factory.needsYouCount > 0;
                const isWorking = factory.workingCount > 0;

                return (
                  <motion.button
                    key={factory.id}
                    type="button"
                    onClick={() => void openFactory(factory.id)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.03 }}
                    className="forge-surface group flex w-full flex-col justify-between rounded-xl px-6 pt-5 pb-4 text-left transition-colors hover:border-[var(--border-card)] hover:bg-[var(--bg-card-hover)]"
                    style={
                      hasNeedsYou
                        ? { boxShadow: 'inset 3px 0 0 var(--accent-primary)' }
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

                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[12px] tabular-nums ${
                            isWorking
                              ? 'text-[var(--color-success)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isWorking
                                ? 'bg-[var(--color-success)]'
                                : 'bg-[var(--text-muted)]'
                            }`}
                          />
                          {t('map.workingCount', { count: factory.workingCount })}
                        </span>
                      </div>

                      <p className="mt-3.5 mb-4 line-clamp-2 max-w-[60ch] text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {factory.goal}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3 text-[12px]">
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
                        <span>{t('map.workingCount', { count: factory.workingCount })}</span>
                        {hasNeedsYou && (
                          <span className="font-semibold text-[var(--accent-primary)]">
                            {t('map.needYouCount', { count: factory.needsYouCount })}
                          </span>
                        )}
                        {factory.redlineCount > 0 && (
                          <span className="font-semibold text-[var(--color-redline)]">
                            {factory.redlineCount}
                          </span>
                        )}
                        <span>{t('map.mergedToday', { count: factory.mergedToday })}</span>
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
