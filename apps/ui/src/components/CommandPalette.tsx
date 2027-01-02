import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Globe,
  KanbanSquare,
  Map as MapIcon,
  MessageSquare,
  Moon,
  Palette,
  RefreshCw,
  ScrollText,
  Search,
  Settings,
  Sparkles,
  Sun,
  Sunrise,
} from 'lucide-react';
import { localizeColumn } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { Keycap, MODAL_SPRING } from '@/lib/motion';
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
  const reducedMotion = Boolean(useReducedMotion());
  const open = useFactoryStore((s) => s.commandPaletteOpen);
  const setOpen = useFactoryStore((s) => s.setCommandPaletteOpen);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const setThemeStudioOpen = useFactoryStore((s) => s.setThemeStudioOpen);
  const setNewFactoryOpen = useFactoryStore((s) => s.setNewFactoryOpen);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const toggleThemeMode = useFactoryStore((s) => s.toggleThemeMode);
  const themeMode = useFactoryStore((s) => s.activeTheme.mode);
  const syncGithub = useFactoryStore((s) => s.syncGithub);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const openChatForFactory = useFactoryStore((s) => s.openChatForFactory);
  const openCard = useFactoryStore((s) => s.openCard);
  const quickDrop = useFactoryStore((s) => s.quickDrop);
  const selectedFactoryId = useFactoryStore((s) => s.selectedFactoryId);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);

  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const composingRef = useRef(false);

  const activeFactory =
    dashboard?.factories.find((f) => f.id === selectedFactoryId) ??
    factoryDetail?.factory ??
    dashboard?.factories[0] ??
    null;

  const activeRepo =
    (activeFactory
      ? dashboard?.repos.find((r) => r.id === activeFactory.repoId)
      : undefined) ??
    factoryDetail?.repo ??
    dashboard?.repos[0] ??
    null;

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
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 15);
    }
  }, [open]);

  const actions = useMemo<PaletteAction[]>(() => {
    const nextLocale = locale === 'zh-CN' ? 'en-US' : 'zh-CN';
    const nextLabel = nextLocale === 'zh-CN' ? t('common.languageZh') : t('common.languageEn');

    const list: PaletteAction[] = [];

    if (activeRepo) {
      list.push({
        id: 'act-sync-github',
        group: t('palette.group.actions'),
        label: t('cmd.syncGithub'),
        subtitle: activeRepo.name,
        icon: RefreshCw,
        run: () => void syncGithub(activeRepo.id, activeFactory?.id),
      });
    }

    list.push(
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
        id: 'act-open-themes',
        group: t('palette.group.actions'),
        label: t('nav.themes'),
        icon: Palette,
        run: () => setThemeStudioOpen(true),
      },
      {
        id: 'act-toggle-theme',
        group: t('palette.group.actions'),
        label: themeMode === 'dark' ? t('cmd.toggleThemeLight') : t('cmd.toggleThemeDark'),
        icon: themeMode === 'dark' ? Sun : Moon,
        run: () => void toggleThemeMode(),
      },
      {
        id: 'act-switch-locale',
        group: t('palette.group.actions'),
        label: t('palette.switchLanguage', { next: nextLabel }),
        icon: Globe,
        run: () => void setLocale(nextLocale),
      },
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
        id: 'nav-settings',
        group: t('palette.group.navigate'),
        label: t('nav.settings'),
        icon: Settings,
        run: () => setActiveView('settings'),
      },
    );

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
    activeFactory?.id,
    activeRepo,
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
    syncGithub,
    t,
    themeMode,
    toggleNightShift,
    toggleThemeMode,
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

  const defaultRepoId = activeRepo?.id;
  const hasQuickDrop = Boolean(query.trim() && defaultRepoId);
  const totalSelectable = (hasQuickDrop ? 1 : 0) + filtered.length;
  const safeActiveIdx = totalSelectable > 0 ? activeIdx % totalSelectable : 0;

  const handleInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (composingRef.current || e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalSelectable > 0) setActiveIdx((prev) => (prev + 1) % totalSelectable);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalSelectable > 0) setActiveIdx((prev) => (prev - 1 + totalSelectable) % totalSelectable);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (totalSelectable === 0) return;
      if (hasQuickDrop && safeActiveIdx === 0 && defaultRepoId) {
        void quickDrop(defaultRepoId, query.trim(), activeFactory?.id);
        setOpen(false);
        return;
      }
      const actionIdx = hasQuickDrop ? safeActiveIdx - 1 : safeActiveIdx;
      const chosen = filtered[actionIdx];
      if (chosen) {
        chosen.run();
        setOpen(false);
      }
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={t('topbar.commandPaletteTitle')}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={reducedMotion ? { duration: 0.01 } : { duration: 0.16 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[70] flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 6 }}
            transition={reducedMotion ? { duration: 0.01 } : MODAL_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="forge-surface w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-card)]"
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                ref={inputRef}
                data-testid="command-palette-input"
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                onCompositionStart={() => {
                  composingRef.current = true;
                }}
                onCompositionEnd={() => {
                  composingRef.current = false;
                }}
                onKeyDown={handleInputKeyDown}
                placeholder={t('palette.placeholder')}
                className="flex-1 bg-transparent text-[13px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus-visible:outline-none"
              />
              <Keycap keys={t('common.escKey')} shortcut="escape" />
            </div>

        <div className="max-h-[360px] overflow-y-auto p-2">
          {hasQuickDrop && defaultRepoId && (
            <button
              type="button"
              data-testid="command-palette-quick-drop"
              onClick={() => {
                void quickDrop(defaultRepoId, query.trim(), activeFactory?.id);
                setOpen(false);
              }}
              className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                safeActiveIdx === 0
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[var(--text-primary)]">
                  {t('palette.quickDropTitle')}
                </div>
                <div className="truncate text-[11px] text-[var(--text-muted)]">“{query.trim()}”</div>
              </div>
            </button>
          )}

          {filtered.length === 0 && !hasQuickDrop ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              {t('palette.noMatches')}
            </div>
          ) : (
            filtered.map((action, idx) => {
              const Icon = action.icon;
              const selectableIdx = hasQuickDrop ? idx + 1 : idx;
              const selected = selectableIdx === safeActiveIdx;
              return (
                <button
                  key={action.id}
                  type="button"
                  data-testid={`command-item-${action.id}`}
                  onClick={() => {
                    action.run();
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                      : 'hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                      {action.label}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-[var(--text-muted)]">
                    {action.subtitle ?? action.group}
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
