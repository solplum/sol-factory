import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCheck,
  Cpu,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { BotAvatar, YouAvatar } from '@/components/BotAvatar';
import { localizePreset, localizeRepoKind } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { computeThroughputMultiplier } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';

export function FactoryMapView() {
  const { locale, t } = useI18n();
  const dashboard = useFactoryStore((s) => s.dashboard);
  const repoFilterId = useFactoryStore((s) => s.repoFilterId);
  const setRepoFilter = useFactoryStore((s) => s.setRepoFilter);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const setNewFactoryOpen = useFactoryStore((s) => s.setNewFactoryOpen);
  const setAddRepoOpen = useFactoryStore((s) => s.setAddRepoOpen);
  const approveAllGlobal = useFactoryStore((s) => s.approveAllGlobal);
  const setActiveView = useFactoryStore((s) => s.setActiveView);

  if (!dashboard) {
    return (
      <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
        {t('map.loading')}
      </div>
    );
  }

  const maxBar = Math.max(1, ...dashboard.throughputSeries.map((d) => d.count));
  const rateLabel = computeThroughputMultiplier(dashboard.throughputSeries, locale);
  const eligibleEstimate = Math.max(0, dashboard.needsYouCount - dashboard.redlineCount);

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
        className="pointer-events-none absolute top-0 left-1/2 h-[380px] w-[860px] -translate-x-1/2 rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle, var(--color-glow) 0%, transparent 70%)',
          opacity: 0.45,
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
                className="flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-[#0B0C0F] transition-transform hover:scale-[1.02] active:scale-[0.98]"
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
                  <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-1.5 py-0.5 text-[10px]">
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

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="forge-surface flex flex-col justify-between rounded-2xl p-5 lg:col-span-4"
          >
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t('map.shippedOutput')}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-3">
              <div>
                <div className="tabular-nums text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
                  {dashboard.mergedThisMonth}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {t('map.mergedThisMo')}
                </div>
              </div>
              <div>
                <div
                  className="tabular-nums text-3xl font-semibold tracking-tight"
                  style={{ color: 'var(--accent-primary)' }}
                >
                  {rateLabel}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {t('map.throughput')}
                </div>
              </div>
              <div>
                <div className="tabular-nums text-3xl font-semibold tracking-tight text-[var(--color-success)]">
                  {dashboard.rollbackRatePct.toFixed(1)}%
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                  {t('map.rollbackRate')}
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
              <span className="tabular-nums">
                {t('map.totalMerged', { count: dashboard.mergedTotal })}
              </span>
              <span className="inline-flex items-center gap-1 text-[var(--color-success)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)]" />
                {t('map.runningLive', { count: dashboard.workingCount })}
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.35, delay: 0.05 }}
            className="forge-surface relative flex flex-col items-center justify-center rounded-2xl p-5 text-center lg:col-span-4"
            style={{
              borderColor:
                dashboard.needsYouCount > 0 ? 'var(--needs-you-border)' : 'var(--border-card)',
              boxShadow:
                dashboard.needsYouCount > 0
                  ? '0 0 42px -16px var(--color-glow), 0 1px 0 rgba(255,255,255,0.06) inset'
                  : undefined,
            }}
          >
            <YouAvatar size={54} />
            <div className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
              {t('map.you')}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
              {t('map.youSubtitle')}
            </div>
            <div
              className={`mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                dashboard.needsYouCount > 0
                  ? 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 text-[var(--accent-primary)]'
                  : 'border-[var(--color-success)]/35 bg-[var(--color-success)]/10 text-[var(--color-success)]'
              }`}
            >
              {dashboard.needsYouCount > 0 ? (
                <>
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--accent-primary)]" />
                  <span className="tabular-nums">
                    {t('map.sayYes', {
                      count: dashboard.needsYouCount,
                      changeWord:
                        dashboard.needsYouCount === 1
                          ? t('map.changeSingular')
                          : t('map.changePlural'),
                    })}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{t('map.nothingWaiting')}</span>
                </>
              )}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1 }}
            className="forge-surface flex flex-col justify-between rounded-2xl p-5 lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t('map.dailyThroughput')}
              </span>
              <span className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                {t('map.windowDays', { count: dashboard.throughputSeries.length })}
              </span>
            </div>
            <div className="mt-4 flex h-24 items-end justify-center gap-1.5">
              {dashboard.throughputSeries.length === 0 ? (
                <div className="flex h-full w-full items-center justify-center text-[11px] text-[var(--text-muted)]">
                  {t('map.noMergesYet')}
                </div>
              ) : (
                dashboard.throughputSeries.map((point, idx) => {
                  const pct = Math.max(8, Math.round((point.count / maxBar) * 100));
                  const isLast = idx === dashboard.throughputSeries.length - 1;
                  return (
                    <div
                      key={`${point.label}-${idx}`}
                      className="group flex flex-1 max-w-[72px] flex-col items-center gap-1"
                      title={t('map.barTooltip', { label: point.label, count: point.count })}
                    >
                      <div className="flex h-20 w-full items-end">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${pct}%` }}
                          transition={{
                            type: 'spring',
                            stiffness: 240,
                            damping: 26,
                            delay: idx * 0.03,
                          }}
                          className="w-full rounded-t-md transition-opacity group-hover:opacity-100"
                          style={{
                            background: isLast
                              ? 'linear-gradient(180deg, var(--accent-primary) 0%, #EA580C 100%)'
                              : 'linear-gradient(180deg, rgba(249,115,22,0.55) 0%, rgba(249,115,22,0.18) 100%)',
                            boxShadow: isLast ? '0 0 16px -2px var(--color-glow)' : undefined,
                          }}
                        />
                      </div>
                      <span className="truncate font-mono text-[9px] text-[var(--text-muted)]">
                        {point.label}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>

        {dashboard.leadBots.length > 0 && (
          <div className="mt-1">
            <div className="relative h-12 w-full overflow-visible">
              <svg
                viewBox="0 0 1000 48"
                preserveAspectRatio="none"
                className="h-full w-full overflow-visible"
              >
                <defs>
                  <linearGradient id="orgLineGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.25" />
                  </linearGradient>
                </defs>
                {dashboard.leadBots.map((bot, idx) => {
                  const count = dashboard.leadBots.length;
                  const targetX = count === 1 ? 500 : 100 + (idx * 800) / (count - 1);
                  const pathD = `M 500 0 C 500 24, ${targetX} 18, ${targetX} 48`;
                  return (
                    <g key={bot.factoryId + bot.name}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke="url(#orgLineGrad)"
                        strokeWidth="1.5"
                      />
                      {bot.activeCount > 0 && (
                        <path
                          d={pathD}
                          fill="none"
                          stroke="var(--accent-primary)"
                          strokeWidth="2"
                          className="connector-animated"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            <div
              className="grid gap-3"
              style={{
                gridTemplateColumns: `repeat(${Math.min(5, Math.max(1, dashboard.leadBots.length))}, minmax(0, 1fr))`,
              }}
            >
              {dashboard.leadBots.map((bot, idx) => (
                <motion.button
                  key={`${bot.factoryId}-${bot.name}`}
                  type="button"
                  onClick={() => void openFactory(bot.factoryId)}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.08 + idx * 0.04 }}
                  className="forge-surface group flex items-center gap-3 rounded-xl p-3 text-left transition-all hover:-translate-y-0.5 hover:border-[var(--accent-primary)]/45"
                >
                  <BotAvatar
                    name={bot.name}
                    color={bot.color}
                    size={38}
                    active={bot.activeCount > 0}
                    needsYou={bot.needsYouCount > 0}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                        {bot.name}
                      </span>
                      <span className="tabular-nums rounded bg-white/6 px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-secondary)]">
                        {bot.agentCount}
                      </span>
                    </div>
                    <div className="truncate text-[10px] text-[var(--text-muted)]">{bot.role}</div>
                    <div className="mt-0.5 truncate text-[10px] text-[var(--text-secondary)]">
                      {bot.statusText}
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-7 mb-4 flex flex-wrap items-center justify-between gap-2">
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
              {t('map.addRepo')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {dashboard.factories.map((factory, idx) => {
            const hasNeedsYou = factory.needsYouCount > 0;
            const roleNames = factory.spec?.roles?.length
              ? factory.spec.roles.slice(0, 4).map((r) => r.roleName)
              : [factory.leadName];

            return (
              <motion.button
                key={factory.id}
                type="button"
                onClick={() => void openFactory(factory.id)}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
                className={`group flex flex-col justify-between rounded-2xl p-5 text-left transition-all hover:-translate-y-0.5 ${
                  hasNeedsYou ? 'needs-you-column' : 'forge-surface hover:border-[var(--accent-primary)]/40'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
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

                    <div className="flex -space-x-2">
                      {roleNames.map((name) => (
                        <BotAvatar
                          key={`${factory.id}-${name}`}
                          name={name}
                          size={28}
                          active={factory.workingCount > 0}
                        />
                      ))}
                    </div>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {factory.goal}
                  </p>

                  <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-terminal)]/80 px-2.5 py-2 font-mono text-[10px] text-[var(--text-secondary)]">
                    {factory.activeActivity || t('map.idleActivity')}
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

        <div className="mt-8 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/85 p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t('map.sharedBrain')}
            </span>
            <button
              type="button"
              onClick={() => setActiveView('settings')}
              className="whitespace-nowrap text-[11px] font-medium text-[var(--accent-primary)] hover:underline"
            >
              {t('map.complianceRouting')}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {dashboard.brainAssets.map((asset) => {
              const Icon =
                asset.kind === 'runner' ? Cpu : asset.kind === 'verify' ? ShieldCheck : Wrench;
              return (
                <div
                  key={asset.id}
                  className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[var(--accent-primary)]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-mono text-xs font-medium text-[var(--text-primary)]">
                        {asset.name}
                      </span>
                      <span className="shrink-0 rounded bg-white/6 px-1.5 py-0.5 text-[9px] text-[var(--text-secondary)]">
                        {asset.badge}
                      </span>
                    </div>
                    <div className="truncate text-[10px] text-[var(--text-muted)]">
                      {asset.subtitle}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
