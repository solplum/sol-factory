import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Globe,
  KanbanSquare,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Palette,
  ScrollText,
  Search,
  Settings,
  Sparkles,
  Sunrise,
} from 'lucide-react';
import { localizeColumn } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';

interface PaletteAction {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: typeof MapIcon;
  run: () => void;
}

export function CommandPalette() {
  const { locale, setLocale, t } = useI18n();
  const open = useFactoryStore((s) => s.commandPaletteOpen);
  const setOpen = useFactoryStore((s) => s.setCommandPaletteOpen);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const setThemeStudioOpen = useFactoryStore((s) => s.setThemeStudioOpen);
  const setNewFactoryOpen = useFactoryStore((s) => s.setNewFactoryOpen);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const openChatForFactory = useFactoryStore((s) => s.openChatForFactory);
  const openCard = useFactoryStore((s) => s.openCard);
  const quickDrop = useFactoryStore((s) => s.quickDrop);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!useFactoryStore.getState().commandPaletteOpen);
      }
      if (e.key === 'Escape' && useFactoryStore.getState().commandPaletteOpen) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    const nextLocale = locale === 'zh-CN' ? 'en-US' : 'zh-CN';
    const nextLabel = nextLocale === 'zh-CN' ? t('common.languageZh') : t('common.languageEn');

    const list: PaletteAction[] = [
      {
        id: 'nav-map',
        group: t('palette.group.navigate'),
        label: t('nav.map'),
        icon: MapIcon,
        run: () => setActiveView('map'),
      },
      {
        id: 'nav-chat',
        group: t('palette.group.navigate'),
        label: t('nav.chat'),
        icon: MessageSquare,
        run: () => void openChatForFactory(),
      },
      {
        id: 'nav-briefing',
        group: t('palette.group.navigate'),
        label: t('nav.briefing'),
        icon: Sunrise,
        run: () => setActiveView('briefing'),
      },
      {
        id: 'nav-rules',
        group: t('palette.group.navigate'),
        label: t('nav.rules'),
        icon: ScrollText,
        run: () => setActiveView('rules'),
      },
      {
        id: 'nav-themes',
        group: t('palette.group.navigate'),
        label: t('nav.themes'),
        icon: Palette,
        run: () => setThemeStudioOpen(true),
      },
      {
        id: 'nav-settings',
        group: t('palette.group.navigate'),
        label: t('nav.settings'),
        icon: Settings,
        run: () => setActiveView('settings'),
      },
      {
        id: 'act-new-factory',
        group: t('palette.group.actions'),
        label: t('palette.newFactory'),
        icon: Sparkles,
        run: () => setNewFactoryOpen(true),
      },
      {
        id: 'act-night-shift',
        group: t('palette.group.actions'),
        label: t('palette.toggleSleepGuard'),
        icon: Moon,
        run: () => void toggleNightShift(),
      },
      {
        id: 'act-switch-locale',
        group: t('palette.group.actions'),
        label: t('palette.switchLanguage', { next: nextLabel }),
        icon: Globe,
        run: () => void setLocale(nextLocale),
      },
    ];

    for (const f of dashboard?.factories ?? []) {
      list.push({
        id: `fac-${f.id}`,
        group: t('palette.group.factories'),
        label: f.name,
        subtitle: t('palette.factorySubtitle', {
          lead: f.leadName,
          working: f.workingCount,
          needsYou: f.needsYouCount,
        }),
        icon: KanbanSquare,
        run: () => void openFactory(f.id),
      });
    }

    for (const c of factoryDetail?.cards ?? []) {
      list.push({
        id: `card-${c.id}`,
        group: t('palette.group.cards'),
        label: `#${c.seqNumber} ${c.title}`,
        subtitle: `${localizeColumn(locale, c.columnState)}${
          c.riskLevel === 'high_redline' ? ` · ${t('enum.risk.high_redline')}` : ''
        }`,
        icon: Search,
        run: () => void openCard(c.id),
      });
    }

    return list;
  }, [
    dashboard?.factories,
    factoryDetail?.cards,
    locale,
    openCard,
    openChatForFactory,
    openFactory,
    setActiveView,
    setLocale,
    setNewFactoryOpen,
    setThemeStudioOpen,
    t,
    toggleNightShift,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.subtitle?.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q),
    );
  }, [actions, query]);

  const defaultRepoId = factoryDetail?.repo.id ?? dashboard?.repos[0]?.id;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[70] flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.96, y: -8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: -8 }}
            onClick={(e) => e.stopPropagation()}
            className="forge-surface w-full max-w-xl overflow-hidden rounded-2xl"
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('palette.placeholder')}
                className="flex-1 bg-transparent text-xs text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
              />
              <kbd className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                {t('common.escKey')}
              </kbd>
            </div>

            <div className="max-h-[380px] overflow-y-auto p-2">
              {query.trim() && defaultRepoId && (
                <button
                  type="button"
                  onClick={() => {
                    void quickDrop(defaultRepoId, query.trim(), factoryDetail?.factory.id);
                    setOpen(false);
                  }}
                  className="mb-1 flex w-full items-center gap-3 rounded-xl bg-[var(--accent-primary)]/12 px-3 py-2.5 text-left text-xs text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{t('palette.quickDropTitle')}</div>
                    <div className="truncate text-[11px] opacity-80">“{query.trim()}”</div>
                  </div>
                </button>
              )}

              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                  {t('palette.noMatches')}
                </div>
              ) : (
                filtered.map((action) => {
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onClick={() => {
                        action.run();
                        setOpen(false);
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[var(--bg-pill-hover)]"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {action.label}
                        </div>
                        {action.subtitle && (
                          <div className="truncate text-[10px] text-[var(--text-muted)]">
                            {action.subtitle}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[9px] uppercase text-[var(--text-muted)]">
                        {action.group}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
