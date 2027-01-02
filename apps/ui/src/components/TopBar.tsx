import { Moon, RefreshCw, Search, ShieldCheck, Sun, WifiOff } from 'lucide-react';
import { localizeWsStatus } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { Keycap, OdometerCount } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';

export function TopBar() {
  const { locale, t } = useI18n();
  const cardSeqNumber = useFactoryStore((s) =>
    s.selectedCardId && s.cardDetail?.card ? s.cardDetail.card.seqNumber : null,
  );
  const workingCount = useFactoryStore((s) => s.dashboard?.workingCount ?? 0);
  const needsYouCount = useFactoryStore((s) => s.dashboard?.needsYouCount ?? 0);
  const redlineCount = useFactoryStore((s) => s.dashboard?.redlineCount ?? 0);
  const selectedFactoryId = useFactoryStore((s) => s.selectedFactoryId);
  const firstFactoryId = useFactoryStore((s) => s.dashboard?.factories[0]?.id ?? null);
  const wsStatus = useFactoryStore((s) => s.wsStatus);
  const nightShiftActive = useFactoryStore((s) => s.nightShiftActive);
  const themeMode = useFactoryStore((s) => s.activeTheme.mode);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const setCommandPaletteOpen = useFactoryStore((s) => s.setCommandPaletteOpen);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const toggleThemeMode = useFactoryStore((s) => s.toggleThemeMode);

  const targetFactoryId = selectedFactoryId ?? firstFactoryId;
  const showWsWarning = wsStatus !== 'open';
  const themeToggleLabel =
    themeMode === 'dark' ? t('topbar.toggleThemeLight') : t('topbar.toggleThemeDark');

  return (
    <header
      data-tauri-drag-region
      className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] pr-4 pl-4 md:pl-[82px]"
    >
      <div className="flex min-w-0 items-center gap-2.5" data-tauri-drag-region>
        <span className="truncate text-[13px] font-semibold tracking-tight text-[var(--text-primary)]">
          Sol Software Factory
        </span>
        {cardSeqNumber !== null && (
          <>
            <span className="text-[var(--text-muted)]">/</span>
            <span
              data-testid="topbar-card-seq"
              className="tabular-nums inline-flex shrink-0 items-center font-mono text-[12px] font-semibold text-[var(--text-primary)]"
            >
              #<OdometerCount value={cardSeqNumber} />
            </span>
          </>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2" data-no-drag>
        {showWsWarning && (
          <div
            data-testid="ws-warning-pill"
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              wsStatus === 'closed'
                ? 'border-[var(--color-redline)]/45 bg-[var(--redline-soft)] text-[var(--color-redline)]'
                : 'border-[var(--color-warning)]/45 bg-[var(--warning-soft)] text-[var(--color-warning)]'
            }`}
            title={t('topbar.wsTitle', { status: localizeWsStatus(locale, wsStatus) })}
          >
            {wsStatus === 'closed' ? (
              <>
                <WifiOff className="h-3 w-3" />
                <span>{t('topbar.offline')}</span>
              </>
            ) : (
              <>
                <RefreshCw className="h-3 w-3 animate-spin" />
                <span>{t('topbar.syncing')}</span>
              </>
            )}
          </div>
        )}

        {workingCount > 0 && targetFactoryId && (
          <button
            type="button"
            data-testid="topbar-working-pill"
            onClick={() => void openFactory(targetFactoryId)}
            className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--color-success)]/35 bg-[var(--success-soft)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--color-success)] transition-colors hover:border-[var(--color-success)]/65 lg:flex"
          >
            <span
              data-beacon="active"
              className="sf-status-beacon h-1.5 w-1.5 bg-[var(--color-success)]"
            />
            <OdometerCount value={workingCount} />
            <span>{t('map.kpiWorking')}</span>
          </button>
        )}

        {needsYouCount > 0 && targetFactoryId && (
          <button
            type="button"
            data-testid="topbar-needs-you-pill"
            onClick={() => void openFactory(targetFactoryId)}
            className={`hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-colors lg:flex ${
              redlineCount > 0
                ? 'border-[var(--color-redline)]/45 bg-[var(--redline-soft)] text-[var(--color-redline)] hover:border-[var(--color-redline)]'
                : 'border-[var(--accent-primary)]/45 bg-[var(--accent-soft)] text-[var(--accent-primary)] hover:border-[var(--accent-primary)]'
            }`}
          >
            <OdometerCount value={needsYouCount} />
            <span>{t('map.kpiNeedsYou')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11.5px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-secondary)]"
          title={t('topbar.commandPaletteTitle')}
        >
          <Search className="h-3 w-3" />
          <span className="hidden sm:inline">{t('topbar.searchPlaceholder')}</span>
          <Keycap keys="⌘K" shortcut="mod+k" />
        </button>

        {nightShiftActive && (
          <button
            type="button"
            data-testid="topbar-sleep-guard-pill"
            data-ambient="sleep-guard"
            onClick={() => void toggleNightShift()}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--color-success)] bg-[var(--success-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-success)]"
            title={t('topbar.sleepGuardTooltip')}
          >
            <ShieldCheck className="h-3 w-3" />
            <span>{t('topbar.sleepGuardOn')}</span>
          </button>
        )}

        <button
          type="button"
          data-testid="topbar-theme-toggle"
          onClick={() => void toggleThemeMode()}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-transparent text-[var(--text-secondary)] transition-colors hover:border-[var(--border-card)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          title={themeToggleLabel}
          aria-label={themeToggleLabel}
        >
          {themeMode === 'dark' ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </header>
  );
}
