import { Moon, RefreshCw, Search, WifiOff } from 'lucide-react';
import { localizeWsStatus } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';

export function TopBar() {
  const { locale, t } = useI18n();
  const activeView = useFactoryStore((s) => s.activeView);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const selectedFactoryId = useFactoryStore((s) => s.selectedFactoryId);
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const cardDetail = useFactoryStore((s) => s.cardDetail);
  const wsStatus = useFactoryStore((s) => s.wsStatus);
  const nightShiftActive = useFactoryStore((s) => s.nightShiftActive);
  const setCommandPaletteOpen = useFactoryStore((s) => s.setCommandPaletteOpen);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);

  const activeFactoryName =
    factoryDetail?.factory.name ??
    dashboard?.factories.find((f) => f.id === selectedFactoryId)?.name ??
    null;

  const viewTitle =
    activeView === 'map'
      ? t('nav.map')
      : activeView === 'chat'
        ? t('nav.chat')
        : activeView === 'board'
          ? activeFactoryName ?? t('nav.board')
          : activeView === 'briefing'
            ? t('nav.briefing')
            : activeView === 'rules'
              ? t('nav.rules')
              : t('nav.settings');

  const cardSeqLabel =
    selectedCardId && cardDetail?.card ? `#${cardDetail.card.seqNumber}` : null;

  const showWsWarning = wsStatus !== 'open';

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
          {selectedCardId && activeFactoryName ? activeFactoryName : viewTitle}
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
                ? 'border-[var(--color-redline)]/45 bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                : 'border-[var(--color-warning)]/45 bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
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
          onClick={() => void toggleNightShift()}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
            nightShiftActive
              ? 'border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)] shadow-[0_0_16px_-6px_var(--color-success)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-card)] hover:text-[var(--text-primary)]'
          }`}
          title={t('topbar.sleepGuardTooltip')}
        >
          <Moon className="h-3 w-3" />
          <span>{nightShiftActive ? t('topbar.sleepGuardOn') : t('topbar.sleepGuard')}</span>
        </button>

        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-primary)]"
          title={t('topbar.commandPaletteTitle')}
        >
          <Search className="h-3 w-3" />
          <span className="hidden sm:inline">{t('topbar.searchPlaceholder')}</span>
          <kbd className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            ⌘K
          </kbd>
        </button>
      </div>
    </header>
  );
}
