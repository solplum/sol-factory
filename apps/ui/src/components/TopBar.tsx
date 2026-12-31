import { Moon, Search, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { useFactoryStore } from '@/store/factoryStore';

export function TopBar() {
  const activeView = useFactoryStore((s) => s.activeView);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const wsStatus = useFactoryStore((s) => s.wsStatus);
  const nightShiftActive = useFactoryStore((s) => s.nightShiftActive);
  const setCommandPaletteOpen = useFactoryStore((s) => s.setCommandPaletteOpen);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const refreshDashboard = useFactoryStore((s) => s.refreshDashboard);

  const viewTitle =
    activeView === 'map'
      ? 'Factory Map'
      : activeView === 'board'
        ? factoryDetail?.factory.name ?? 'Factory Board'
        : activeView === 'briefing'
          ? 'Morning Briefing'
          : activeView === 'rules'
            ? 'Rule Steward Audit'
            : 'Compliance & Settings';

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

      <div className="flex items-center gap-2" data-no-drag>
        {/* Live WS indicator */}
        <div
          className="flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium"
          title={`WebSocket status: ${wsStatus}`}
        >
          {wsStatus === 'open' ? (
            <>
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-success)] shadow-[0_0_8px_var(--color-success)]" />
              <Wifi className="h-3 w-3 text-[var(--color-success)]" />
              <span className="text-[var(--text-secondary)]">Live</span>
            </>
          ) : wsStatus === 'reconnecting' || wsStatus === 'connecting' ? (
            <>
              <RefreshCw className="h-3 w-3 animate-spin text-[var(--color-warning)]" />
              <span className="text-[var(--color-warning)]">Syncing</span>
            </>
          ) : (
            <>
              <WifiOff className="h-3 w-3 text-[var(--color-redline)]" />
              <span className="text-[var(--color-redline)]">Offline</span>
            </>
          )}
        </div>

        {/* Night Shift power pill */}
        <button
          type="button"
          onClick={() => void toggleNightShift()}
          className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all ${
            nightShiftActive
              ? 'border-[var(--color-success)]/45 bg-[var(--color-success)]/12 text-[var(--color-success)] shadow-[0_0_16px_-6px_var(--color-success)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-card)] hover:text-[var(--text-primary)]'
          }`}
          title="Toggle macOS caffeinate Night Shift power guard"
        >
          <Moon className="h-3 w-3" />
          <span>{nightShiftActive ? 'Night Shift On' : 'Night Shift'}</span>
        </button>

        {/* Cmd+K Search Pill */}
        <button
          type="button"
          onClick={() => setCommandPaletteOpen(true)}
          className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-1 text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-primary)]"
          title="Command Palette (⌘K)"
        >
          <Search className="h-3 w-3" />
          <span className="hidden sm:inline">Search or drop task…</span>
          <kbd className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => void refreshDashboard()}
          className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
          title="Refresh state from daemon"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>
    </header>
  );
}
