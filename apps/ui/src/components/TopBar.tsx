import { Moon, RefreshCw, Search, ShieldCheck, Sun, WifiOff } from 'lucide-react';
import { localizeWsStatus } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';

export function TopBar() {
  const { locale, t } = useI18n();
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);
  const cardDetail = useFactoryStore((s) => s.cardDetail);
  const wsStatus = useFactoryStore((s) => s.wsStatus);
  const nightShiftActive = useFactoryStore((s) => s.nightShiftActive);
  const themeMode = useFactoryStore((s) => s.activeTheme.mode);
  const setCommandPaletteOpen = useFactoryStore((s) => s.setCommandPaletteOpen);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const toggleThemeMode = useFactoryStore((s) => s.toggleThemeMode);

  const cardSeqLabel =
    selectedCardId && cardDetail?.card ? `#${cardDetail.card.seqNumber}` : null;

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
        {cardSeqLabel && (
          <>
            <span className="text-[var(--text-muted)]">/</span>
            <span
              data-testid="topbar-card-seq"
              className="shrink-0 font-mono text-[12px] font-semibold text-[var(--text-primary)]"
            >
              {cardSeqLabel}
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

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11.5px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-secondary)]"
          title={t('topbar.commandPaletteTitle')}
        >
          <Search className="h-3 w-3" />
          <span className="hidden sm:inline">{t('topbar.searchPlaceholder')}</span>
          <kbd className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            ⌘K
          </kbd>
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
