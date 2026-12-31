import { Globe, Moon, RefreshCw, Search, Wifi, WifiOff } from 'lucide-react';
import { localizeWsStatus } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';

export function TopBar() {
  const { locale, setLocale, t } = useI18n();
  const activeView = useFactoryStore((s) => s.activeView);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const wsStatus = useFactoryStore((s) => s.wsStatus);
  const nightShiftActive = useFactoryStore((s) => s.nightShiftActive);
  const setCommandPaletteOpen = useFactoryStore((s) => s.setCommandPaletteOpen);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const refreshDashboard = useFactoryStore((s) => s.refreshDashboard);

  const viewTitle =
    activeView === 'map'
      ? t('nav.map')
      : activeView === 'board'
        ? factoryDetail?.factory.name ?? t('nav.board')
        : activeView === 'briefing'
          ? t('nav.briefing')
          : activeView === 'rules'
            ? t('nav.rules')
            : t('nav.settings');

  const nextLocale = locale === 'zh-CN' ? 'en-US' : 'zh-CN';

  return (
    <header
      data-tauri-drag-region
      className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/90 pr-4 pl-[82px] backdrop-blur-md"
    >
      <div className="flex min-w-0 items-center gap-2.5" data-tauri-drag-region>
        <span className="truncate text-[13px] font-semibold tracking-tight text-[var(--text-primary)]">
          Sol Software Factory
        </span>
        <span className="text-[var(--text-muted)]">/</span>
        <span className="truncate text-[12px] font-medium text-[var(--text-secondary)]">
          {viewTitle}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2" data-no-drag>
        <div
          className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium"
          title={t('topbar.wsTitle', { status: localizeWsStatus(locale, wsStatus) })}
        >
          {wsStatus === 'open' ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)] shadow-[0_0_8px_var(--color-success)]" />
              <Wifi className="h-3 w-3 text-[var(--color-success)]" />
              <span className="text-[var(--text-secondary)]">{t('topbar.live')}</span>
            </>
          ) : wsStatus === 'reconnecting' || wsStatus === 'connecting' ? (
            <>
              <RefreshCw className="h-3 w-3 animate-spin text-[var(--color-warning)]" />
              <span className="text-[var(--color-warning)]">{t('topbar.syncing')}</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3 w-3 text-[var(--color-redline)]" />
              <span className="text-[var(--color-redline)]">{t('topbar.offline')}</span>
            </>
          )}
        </div>

        <button
          type="button"
          data-testid="locale-toggle"
          onClick={() => void setLocale(nextLocale)}
          className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
          title={locale === 'zh-CN' ? t('common.switchToEn') : t('common.switchToZh')}
          aria-label={t('common.switchLanguage')}
        >
          <Globe className="h-3 w-3 text-[var(--accent-primary)]" />
          <span className={locale === 'zh-CN' ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
            中
          </span>
          <span className="text-[var(--text-muted)]">/</span>
          <span className={locale === 'en-US' ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-muted)]'}>
            EN
          </span>
        </button>

        <button
          type="button"
          onClick={() => void toggleNightShift()}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
            nightShiftActive
              ? 'border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)] shadow-[0_0_16px_-6px_var(--color-success)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-card)] hover:text-[var(--text-primary)]'
          }`}
          title={t('topbar.nightShiftTooltip')}
        >
          <Moon className="h-3 w-3" />
          <span>{nightShiftActive ? t('topbar.nightShiftOn') : t('topbar.nightShift')}</span>
        </button>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-primary)]"
          title={t('topbar.commandPaletteTitle')}
        >
          <Search className="h-3 w-3" />
          <span className="hidden sm:inline">{t('topbar.searchPlaceholder')}</span>
          <kbd className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => void refreshDashboard()}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          title={t('topbar.refreshTitle')}
          aria-label={t('topbar.refreshTitle')}
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
