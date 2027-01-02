import { motion } from 'framer-motion';
import {
  KanbanSquare,
  Map as MapIcon,
  MessageSquare,
  ScrollText,
  Settings,
  Sunrise,
} from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { OdometerCount, PILL_SPRING, useMotionFeedback } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';
import type { ActiveView } from '@/types';

interface RailItem {
  id: ActiveView;
  label: string;
  icon: typeof MapIcon;
  badge?: number;
  badgeTone?: 'amber' | 'red';
  disabled?: boolean;
  disabledTooltip?: string;
}

export function IconRail() {
  const { t } = useI18n();
  const activeView = useFactoryStore((s) => s.activeView);
  const selectedFactoryId = useFactoryStore((s) => s.selectedFactoryId);
  const factoryCount = useFactoryStore((s) => s.dashboard?.factories.length ?? 0);
  const firstFactoryId = useFactoryStore((s) => s.dashboard?.factories[0]?.id ?? null);
  const needsYouCount = useFactoryStore((s) => s.dashboard?.needsYouCount ?? 0);
  const redlineCount = useFactoryStore((s) => s.dashboard?.redlineCount ?? 0);
  const pendingRedlinesCount = useFactoryStore((s) => s.briefing?.pendingRedlines.length ?? 0);
  const pendingRulesCount = useFactoryStore((s) =>
    s.rules.length > 0
      ? s.rules.reduce((n, r) => (r.status === 'pending' ? n + 1 : n), 0)
      : (s.briefing?.pendingRules.length ?? 0),
  );
  const themeMode = useFactoryStore((s) => s.activeTheme.mode);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const openChatForFactory = useFactoryStore((s) => s.openChatForFactory);
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);
  const { railPulseKey } = useMotionFeedback();

  const boardDisabled = factoryCount === 0;

  const items: RailItem[] = [
    {
      id: 'map',
      label: t('nav.map'),
      icon: MapIcon,
    },
    {
      id: 'chat',
      label: t('nav.chat'),
      icon: MessageSquare,
      disabled: boardDisabled,
      disabledTooltip: t('nav.chatDisabled'),
    },
    {
      id: 'board',
      label: t('nav.board'),
      icon: KanbanSquare,
      badge: !boardDisabled && needsYouCount > 0 ? needsYouCount : undefined,
      badgeTone: redlineCount > 0 ? 'red' : 'amber',
      disabled: boardDisabled,
      disabledTooltip: t('nav.boardDisabled'),
    },
    {
      id: 'briefing',
      label: t('nav.briefing'),
      icon: Sunrise,
      badge: pendingRedlinesCount > 0 ? pendingRedlinesCount : undefined,
      badgeTone: 'red',
    },
    {
      id: 'rules',
      label: t('nav.rules'),
      icon: ScrollText,
      badge: pendingRulesCount > 0 ? pendingRulesCount : undefined,
      badgeTone: 'amber',
    },
  ];

  const badgeTextColor = themeMode === 'dark' ? '#0B0B0E' : '#FFFFFF';

  const handleClick = (item: RailItem) => {
    if (item.disabled) return;
    if (item.id === 'chat') {
      const targetId = selectedFactoryId ?? firstFactoryId;
      if (targetId) {
        void openChatForFactory(targetId);
      } else {
        setActiveView('map');
      }
      return;
    }
    if (item.id === 'board') {
      const targetId = selectedFactoryId ?? firstFactoryId;
      if (targetId) {
        void openFactory(targetId);
      } else {
        setActiveView('map');
      }
      return;
    }
    setActiveView(item.id);
  };

  const settingsActive = !selectedCardId && activeView === 'settings';

  return (
    <aside
      className="flex h-full w-14 shrink-0 flex-col items-center justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] py-3"
      aria-label={t('nav.primary')}
    >
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => setActiveView('map')}
          className="mb-2 flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-card)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)]"
          title="Sol Software Factory"
          aria-label="Sol Software Factory"
        >
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path
              d="M12 3l2.6 5.9L21 9.6l-4.7 4.2 1.4 6.2L12 16.8 6.3 20l1.4-6.2L3 9.6l6.4-.7L12 3z"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {items.map((item) => {
          const Icon = item.icon;
          const active = !selectedCardId && activeView === item.id;
          const tooltip = item.disabled ? (item.disabledTooltip ?? item.label) : item.label;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`rail-${item.id}`}
              disabled={item.disabled}
              onClick={() => handleClick(item)}
              title={tooltip}
              aria-label={tooltip}
              aria-current={active ? 'page' : undefined}
              className={`group relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                item.disabled
                  ? 'cursor-not-allowed border-transparent text-[var(--text-muted)]'
                  : active
                    ? 'border-transparent text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && !item.disabled && (
                <>
                  <motion.span
                    layoutId="rail-active-pill"
                    transition={PILL_SPRING}
                    className="absolute inset-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  />
                  <motion.span
                    layoutId="rail-active-bar"
                    transition={PILL_SPRING}
                    className="absolute -left-[9px] h-5 w-[2px] rounded-r-sm bg-[var(--text-primary)]"
                  />
                </>
              )}
              <Icon className="relative z-10 h-[18px] w-[18px]" strokeWidth={1.8} />
              {item.badge !== undefined &&
                (item.id === 'board' ? (
                  <motion.span
                    key={railPulseKey}
                    initial={railPulseKey > 0 ? { scale: 1.24 } : false}
                    animate={{ scale: 1 }}
                    transition={PILL_SPRING}
                    className="tabular-nums absolute -top-1 -right-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor:
                        item.badgeTone === 'red' ? 'var(--color-redline)' : 'var(--accent-primary)',
                      color: badgeTextColor,
                    }}
                  >
                    <OdometerCount value={item.badge > 99 ? '99+' : item.badge} />
                  </motion.span>
                ) : (
                  <span
                    className="tabular-nums absolute -top-1 -right-1 z-20 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold"
                    style={{
                      backgroundColor:
                        item.badgeTone === 'red' ? 'var(--color-redline)' : 'var(--accent-primary)',
                      color: badgeTextColor,
                    }}
                  >
                    <OdometerCount value={item.badge > 99 ? '99+' : item.badge} />
                  </span>
                ))}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          data-testid="rail-settings"
          onClick={() => setActiveView('settings')}
          title={t('nav.settings')}
          aria-label={t('nav.settings')}
          aria-current={settingsActive ? 'page' : undefined}
          className={`group relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
            settingsActive
              ? 'border-transparent text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
          }`}
        >
          {settingsActive && (
            <>
              <motion.span
                layoutId="rail-active-pill"
                transition={PILL_SPRING}
                className="absolute inset-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
              />
              <motion.span
                layoutId="rail-active-bar"
                transition={PILL_SPRING}
                className="absolute -left-[9px] h-5 w-[2px] rounded-r-sm bg-[var(--text-primary)]"
              />
            </>
          )}
          <Settings className="relative z-10 h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>
      </div>
    </aside>
  );
}
