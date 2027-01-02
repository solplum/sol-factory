import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Copy, FolderOpen, Palette, ShieldAlert, ShieldCheck, Check, X } from 'lucide-react';
import { localizeError, localizeThemeLabel, localizeThemeMode } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { ConfirmSlot, MODAL_SPRING } from '@/lib/motion';
import { isTauriRuntime, openThemesDir } from '@/lib/tauri';
import { useFactoryStore } from '@/store/factoryStore';

export function ThemeStudioModal() {
  const { locale, t } = useI18n();
  const reducedMotion = Boolean(useReducedMotion());
  const open = useFactoryStore((s) => s.themeStudioOpen);
  const setThemeStudioOpen = useFactoryStore((s) => s.setThemeStudioOpen);
  const activeTheme = useFactoryStore((s) => s.activeTheme);
  const themes = useFactoryStore((s) => s.themes);
  const themeError = useFactoryStore((s) => s.themeError);
  const applyThemeById = useFactoryStore((s) => s.applyThemeById);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [copied, setCopied] = useState(false);

  const factoryThemePrompt = t('theme.factoryPrompt');

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(factoryThemePrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({ tone: 'error', title: t('toast.clipboardUnavailable') });
    }
  };

  const handleOpenFolder = async () => {
    try {
      await openThemesDir();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.openThemesFailed'),
        detail: localizeError(locale, err),
      });
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setThemeStudioOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={reducedMotion ? { duration: 0.01 } : MODAL_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="forge-surface flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Palette className="h-5 w-5 text-[var(--accent-primary)]" />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {t('theme.title')}
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {t('theme.subtitlePrefix')}{' '}
                    <code className="font-mono">~/.sol-factory/themes/</code>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setThemeStudioOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label={t('common.close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      {t('theme.activeLabel')}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                      {localizeThemeLabel(locale, activeTheme.id, activeTheme.label)}{' '}
                      <span className="font-mono text-[11px] font-normal text-[var(--text-muted)]">
                        ({localizeThemeMode(locale, activeTheme.mode)})
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      activeTheme.wcag.passed
                        ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                        : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
                    }`}
                  >
                    {activeTheme.wcag.passed ? (
                      <ShieldCheck className="h-3.5 w-3.5" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    )}
                    {activeTheme.wcag.passed ? t('theme.wcagPass') : t('theme.wcagWarn')}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2">
                    <div className="text-[9px] text-[var(--text-muted)]">{t('theme.metricBody')}</div>
                    <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                      {activeTheme.wcag.bodyContrast.toFixed(1)}:1
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2">
                    <div className="text-[9px] text-[var(--text-muted)]">{t('theme.metricPrimary')}</div>
                    <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                      {activeTheme.wcag.primaryContrast.toFixed(1)}:1
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2">
                    <div className="text-[9px] text-[var(--text-muted)]">{t('theme.metricCard')}</div>
                    <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                      {activeTheme.wcag.cardContrast.toFixed(1)}:1
                    </div>
                  </div>
                </div>
              </div>

              {themeError && (
                <div className="rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 px-3 py-2 text-[11px] text-[var(--color-warning)]">
                  {themeError}
                </div>
              )}

              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {t('theme.installedHeading', { count: themes.length })}
                  </span>
                  <button
                    type="button"
                    disabled={!isTauriRuntime()}
                    onClick={() => void handleOpenFolder()}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    {t('theme.openFolder')}
                  </button>
                </div>

                {themes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--text-muted)]">
                    {isTauriRuntime() ? t('theme.emptyTauri') : t('theme.emptyBrowser')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {themes.map((th) => {
                      const isActive = th.id === activeTheme.id;
                      return (
                        <button
                          key={th.id}
                          type="button"
                          onClick={() => void applyThemeById(th.id)}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                            isActive
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                              : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]/45'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-card)]"
                              style={{ backgroundColor: th.background }}
                            >
                              <span
                                className="h-4 w-4 rounded-full"
                                style={{ backgroundColor: th.primary }}
                              />
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-[var(--text-primary)]">
                                {localizeThemeLabel(locale, th.id, th.label)}
                              </div>
                              <div className="font-mono text-[10px] text-[var(--text-muted)]">
                                {th.id} · {localizeThemeMode(locale, th.mode)}
                              </div>
                            </div>
                          </div>
                          {isActive ? (
                            <Check className="h-4 w-4 text-[var(--accent-primary)]" />
                          ) : (
                            <span
                              className={`text-[9px] font-semibold uppercase ${
                                th.passed
                                  ? 'text-[var(--color-success)]'
                                  : 'text-[var(--color-warning)]'
                              }`}
                            >
                              {th.passed ? t('theme.badgeAA') : t('theme.badgeWarn')}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                    {t('theme.craftHeading')}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt()}
                    className="flex items-center gap-1 whitespace-nowrap rounded-md border border-[var(--border-card)] px-2 py-1 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {copied ? (
                      <ConfirmSlot active />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copied ? t('common.copied') : t('common.copyPrompt')}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-[var(--bg-surface-subtle)] p-2.5 font-mono text-[10px] leading-relaxed text-[var(--text-secondary)]">
                  {factoryThemePrompt}
                </pre>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
