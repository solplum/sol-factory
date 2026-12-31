import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCheck,
  FolderPlus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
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
          <div
            className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'rgba(249,115,22,0.14)',
              color: 'var(--accent-primary)',
            }}
          >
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
            className="mt-6 flex items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90"
            style={{ backgroundColor: 'var(--accent-primary)' }}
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

  return (
    <div className="relative flex h-full flex-col overflow-x-hidden overflow-y-auto">
      <div
        className="forge-wallpaper-layer"
        style={{
          backgroundImage: 'var(--wallpaper-factory-map)',
          opacity: 'var(--wallpaper-factory-map-opacity)' as unknown as number,
        }}
      />

      <div
        className="pointer-events-none absolute top-0 left-1/2 h-[320px] w-[760px] -translate-x-1/2 rounded-full blur-[120px]"
        style={{
          background: 'radial-gradient(circle, var(--color-glow) 0%, transparent 70%)',
          opacity: 0.35,
        }}
      />

      <div className="relative z-10 mx-auto flex w-full max-w-[1380px] flex-1 flex-col px-6 pt-5 pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]">
              {t('map.title')}
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {t('map.summary', {
                agents: dashboard.totalAgents,
                factories: dashboard.factories.length,
                factoryWord:
                  dashboard.factories.length === 1
                    ? t('map.factorySingular')
                    : t('map.factoryPlural'),
                working: dashboard.workingCount,
              })}
              {dashboard.needsYouCount > 0 &&
                t('map.summaryWaiting', { count: dashboard.needsYouCount })}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {dashboard.needsYouCount > 0 ? (
              <button
                type="button"
                onClick={() => void approveAllGlobal()}
                className="flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-transform hover:scale-[1.02] active:scale-[0.98]"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  boxShadow: '0 0 24px -6px var(--color-glow)',
                }}
                title={
                  dashboard.redlineCount > 0
                    ? t('map.approveAllTitleWithRedline', {
                        eligible: eligibleEstimate,
                        redlines: dashboard.redlineCount,
                      })
                    : t('map.approveAllTitleLowRisk', { count: dashboard.needsYouCount })
                }
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span className="tabular-nums">
                  {t('map.waitForYes', { count: dashboard.needsYouCount })}
                </span>
                {dashboard.redlineCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/15 px-1.5 py-0.5 text-[10px]">
                    <ShieldAlert className="h-3 w-3" />
                    {t('map.lockedBadge', { count: dashboard.redlineCount })}
                  </span>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--color-success)]/30 bg-[var(--color-success)]/10 px-3.5 py-1.5 text-xs font-medium text-[var(--color-success)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('map.allClear')}
              </div>
            )}
          </div>
        </div>

        <div
          data-testid="map-kpi-bar"
          className="forge-surface mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-3.5"
        >
          <div className="flex flex-wrap items-center gap-6 sm:gap-9">
            <div>
              <div className="text-[10px] font-medium text-[var(--text-muted)]">
                {t('map.kpiWorking')}
              </div>
              <div className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--color-success)]">
                {dashboard.workingCount}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-medium text-[var(--text-muted)]">
                {t('map.kpiNeedsYou')}
              </div>
              <div
                className="tabular-nums mt-0.5 text-xl font-semibold"
                style={{
                  color:
                    dashboard.needsYouCount > 0 ? 'var(--accent-primary)' : 'var(--text-primary)',
                }}
              >
                {dashboard.needsYouCount}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-medium text-[var(--text-muted)]">
                {t('map.kpiMergedMonth')}
              </div>
              <div className="tabular-nums mt-0.5 text-xl font-semibold text-[var(--text-primary)]">
                {dashboard.mergedThisMonth}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-medium text-[var(--text-muted)]">
                {t('map.kpiRollbackRate')}
              </div>
              <div
                data-testid="kpi-rollback-rate"
                className="tabular-nums mt-0.5 text-xl font-semibold"
                style={{ color: rollbackColor }}
              >
                {dashboard.rollbackRatePct.toFixed(1)}%
              </div>
            </div>
          </div>

          {showMiniChart && (
            <div
              data-testid="kpi-mini-trend"
              className="flex items-end gap-3 border-t border-[var(--border-subtle)] pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5"
            >
              <span className="self-center text-[10px] font-medium text-[var(--text-muted)]">
                {t('map.dailyTrendLabel')}
              </span>
              <div className="flex h-11 items-end gap-2">
                {dashboard.throughputSeries.map((point, idx) => {
                  const rawDate = point.date ?? point.label;
                  const tooltipDate = formatThroughputDate(locale, rawDate);
                  const tickLabel = formatThroughputTick(locale, rawDate);
                  const pct = point.count === 0 ? 10 : Math.max(18, Math.round((point.count / maxBar) * 100));
                  const isLast = idx === dashboard.throughputSeries.length - 1;
                  return (
                    <div
                      key={`${rawDate}-${idx}`}
                      className="flex w-9 flex-col items-center gap-0.5"
                      title={t('map.barTooltip', { label: tooltipDate, count: point.count })}
                    >
                      <div className="flex h-7 w-full items-end">
                        <div
                          className="w-full rounded-t-xs transition-all"
                          style={{
                            height: `${pct}%`,
                            backgroundColor:
                              point.count === 0
                                ? 'var(--bg-pill)'
                                : isLast
                                  ? 'var(--accent-primary)'
                                  : 'color-mix(in srgb, var(--accent-primary) 55%, transparent)',
                          }}
                        />
                      </div>
                      <span className="whitespace-nowrap font-mono text-[8px] text-[var(--text-muted)]">
                        {tickLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void setRepoFilter(null)}
              className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                repoFilterId === null
                  ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('map.allRepos', { count: dashboard.repos.length })}
            </button>
            {dashboard.repos.map((repo) => (
              <button
                key={repo.id}
                type="button"
                onClick={() => void setRepoFilter(repo.id)}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  repoFilterId === repo.id
                    ? 'border-[var(--accent-primary)]/60 bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {repo.name}
                <span className="ml-1.5 font-mono text-[10px] text-[var(--text-muted)]">
                  {localizeRepoKind(locale, repo.repoKind)}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAddRepoOpen(true)}
              className="flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-[var(--border-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--accent-primary)]/60 hover:text-[var(--text-primary)]"
            >
              <Plus className="h-3.5 w-3.5" />
              {t('map.addProject')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {dashboard.factories.map((factory, idx) => {
            const hasNeedsYou = factory.needsYouCount > 0;

            return (
              <motion.button
                key={factory.id}
                type="button"
                onClick={() => void openFactory(factory.id)}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={`group flex flex-col justify-between rounded-2xl p-5 text-left transition-all hover:-translate-y-0.5 ${
                  hasNeedsYou
                    ? 'needs-you-column'
                    : 'forge-surface hover:border-[var(--accent-primary)]/40'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            factory.status === 'running'
                              ? 'bg-[var(--color-success)] shadow-[0_0_8px_var(--color-success)]'
                              : factory.status === 'paused'
                                ? 'bg-[var(--color-warning)]'
                                : 'bg-[var(--text-muted)]'
                          }`}
                        />
                        <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {factory.name}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[11px] text-[var(--text-muted)]">
                        {t('map.leadLabel', {
                          name: factory.leadName,
                          preset: localizePreset(locale, factory.preset),
                        })}
                      </div>
                    </div>

                    <BotAvatar
                      name={factory.leadName}
                      avatar={factory.leadAvatar}
                      size={34}
                      active={factory.workingCount > 0}
                      needsYou={hasNeedsYou}
                    />
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {factory.goal}
                  </p>

                  <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 font-mono text-[10px] text-[var(--text-secondary)]">
                    {localizeActivity(locale, factory.activeActivity)}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px]">
                  <div className="flex items-center gap-2.5">
                    <span className="tabular-nums whitespace-nowrap font-medium text-[var(--color-success)]">
                      {t('map.workingCount', { count: factory.workingCount })}
                    </span>
                    {hasNeedsYou && (
                      <span
                        className="tabular-nums inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 font-semibold"
                        style={{
                          backgroundColor: 'rgba(249,115,22,0.18)',
                          color: 'var(--accent-primary)',
                        }}
                      >
                        {t('map.needYouCount', { count: factory.needsYouCount })}
                      </span>
                    )}
                    {factory.redlineCount > 0 && (
                      <span
                        className="tabular-nums inline-flex items-center gap-0.5 font-semibold"
                        style={{ color: 'var(--color-redline)' }}
                      >
                        <ShieldAlert className="h-3 w-3" />
                        {factory.redlineCount}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 whitespace-nowrap text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
                    <span className="tabular-nums">
                      {t('map.mergedToday', { count: factory.mergedToday })}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </motion.button>
            );
          })}

          <button
            type="button"
            onClick={() => setNewFactoryOpen(true)}
            className="flex min-h-[205px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-card)] bg-[var(--bg-card)]/40 p-6 text-center transition-all hover:border-[var(--accent-primary)]/60 hover:bg-[var(--accent-primary)]/5"
          >
            <div
              className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl"
              style={{
                backgroundColor: 'rgba(249,115,22,0.12)',
                color: 'var(--accent-primary)',
              }}
            >
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              {t('map.newFactoryTitle')}
            </div>
            <div className="mt-1 max-w-[220px] text-[11px] leading-relaxed text-[var(--text-muted)]">
              {t('map.newFactoryDesc')}
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
