import {
  KanbanSquare,
  Map as MapIcon,
  MessageSquare,
  Palette,
  ScrollText,
  Settings,
  Sunrise,
} from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';
import type { ActiveView } from '@/types';

interface RailItem {
  id: ActiveView | 'themes';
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
  const dashboard = useFactoryStore((s) => s.dashboard);
  const briefing = useFactoryStore((s) => s.briefing);
  const rules = useFactoryStore((s) => s.rules);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const setThemeStudioOpen = useFactoryStore((s) => s.setThemeStudioOpen);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const openChatForFactory = useFactoryStore((s) => s.openChatForFactory);
  const selectedCardId = useFactoryStore((s) => s.selectedCardId);

  const factoryCount = dashboard?.factories.length ?? 0;
  const boardDisabled = factoryCount === 0;
  const needsYouCount = dashboard?.needsYouCount ?? 0;
  const redlineCount = dashboard?.redlineCount ?? 0;
  const pendingRulesCount =
    briefing?.pendingRules.length ?? rules.filter((r) => r.status === 'pending').length;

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
      badge: briefing ? briefing.pendingRedlines.length || undefined : undefined,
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

  const bottomItems: RailItem[] = [
    { id: 'themes', label: t('nav.themes'), icon: Palette },
    { id: 'settings', label: t('nav.settings'), icon: Settings },
  ];

  const handleClick = (item: RailItem) => {
    if (item.disabled) return;
    if (item.id === 'themes') {
      setThemeStudioOpen(true);
      return;
    }
    if (item.id === 'chat') {
      const targetId = selectedFactoryId ?? dashboard?.factories[0]?.id;
      if (targetId) {
        void openChatForFactory(targetId);
      } else {
        setActiveView('map');
      }
      return;
    }
    if (item.id === 'board') {
      const targetId = selectedFactoryId ?? dashboard?.factories[0]?.id;
      if (targetId) {
        void openFactory(targetId);
      } else {
        setActiveView('map');
      }
      return;
    }
    setActiveView(item.id);
  };

  return (
    <aside
      className="flex h-full w-14 shrink-0 flex-col items-center justify-between border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] py-3"
      aria-label={t('nav.primary')}
    >
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveView('map')}
          className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl transition-transform hover:scale-105"
          style={{
            background: 'linear-gradient(135deg, var(--accent-primary) 0%, #EA580C 100%)',
            boxShadow: '0 0 18px -4px var(--color-glow)',
          }}
          title="Sol Software Factory"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
            <path
              d="M12 2.8 L14.7 8.9 L21.2 9.8 L16.5 14.3 L17.6 20.8 L12 17.7 L6.4 20.8 L7.5 14.3 L2.8 9.8 L9.3 8.9 Z"
              fill="var(--accent-primary-fg)"
              fillOpacity="0.95"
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
              className={`group relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                item.disabled
                  ? 'cursor-not-allowed text-[var(--text-muted)] opacity-35'
                  : active
                    ? 'bg-[var(--bg-elevated)] text-[var(--accent-primary)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && !item.disabled && (
                <span
                  className="absolute -left-2 h-5 w-1 rounded-r-full"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    boxShadow: '0 0 12px var(--accent-primary)',
                  }}
                />
              )}
              <Icon className="h-[19px] w-[19px]" strokeWidth={1.9} />
              {item.badge !== undefined && (
                <span
                  className="tabular-nums absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold text-white"
                  style={{
                    backgroundColor:
                      item.badgeTone === 'red' ? 'var(--color-redline)' : 'var(--accent-primary)',
                  }}
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-2">
        {bottomItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`rail-${item.id}`}
              onClick={() => handleClick(item)}
              title={item.label}
              aria-label={item.label}
              className={`group relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                active
                  ? 'bg-[var(--bg-elevated)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-[19px] w-[19px]" strokeWidth={1.9} />
            </button>
          );
        })}
      </div>
    </aside>
  );
}
