import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, FolderOpen, Palette, ShieldCheck, ShieldAlert, X } from 'lucide-react';
import { isTauriRuntime, openThemesDir } from '@/lib/tauri';
import { useFactoryStore } from '@/store/factoryStore';

const FACTORY_THEME_PROMPT = `/factory-theme Create a new custom theme for Sol Software Factory in ~/.sol-factory/themes/ with WCAG AA contrast >= 4.5:1, matching syntax colors, and a subtle fading obsidian wallpaper.`;

export function ThemeStudioModal() {
  const open = useFactoryStore((s) => s.themeStudioOpen);
  const setThemeStudioOpen = useFactoryStore((s) => s.setThemeStudioOpen);
  const activeTheme = useFactoryStore((s) => s.activeTheme);
  const themes = useFactoryStore((s) => s.themes);
  const themeError = useFactoryStore((s) => s.themeError);
  const applyThemeById = useFactoryStore((s) => s.applyThemeById);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [copied, setCopied] = useState(false);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(FACTORY_THEME_PROMPT);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast({ tone: 'error', title: 'Clipboard unavailable' });
    }
  };

  const handleOpenFolder = async () => {
    try {
      await openThemesDir();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Cannot open themes folder',
        detail: err instanceof Error ? err.message : String(err),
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
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="forge-surface flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Palette className="h-5 w-5 text-[var(--accent-primary)]" />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">Theme Studio</h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Hot-reloaded strictly from <code className="font-mono">~/.sol-factory/themes/</code>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setThemeStudioOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              {/* Active Theme WCAG AA Badges */}
              <div className="rounded-2xl border border-[var(--border-card)] bg-[var(--bg-terminal)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                      Active Theme
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-[var(--text-primary)]">
                      {activeTheme.label}{' '}
                      <span className="font-mono text-[11px] font-normal text-[var(--text-muted)]">
                        ({activeTheme.mode})
                      </span>
                    </div>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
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
                    {activeTheme.wcag.passed ? 'WCAG AA Pass' : 'Contrast Warning'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2">
                    <div className="text-[9px] text-[var(--text-muted)]">BODY</div>
                    <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                      {activeTheme.wcag.bodyContrast.toFixed(1)}:1
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2">
                    <div className="text-[9px] text-[var(--text-muted)]">PRIMARY</div>
                    <div className="tabular-nums font-semibold text-[var(--text-primary)]">
                      {activeTheme.wcag.primaryContrast.toFixed(1)}:1
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2">
                    <div className="text-[9px] text-[var(--text-muted)]">CARD</div>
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

              {/* Installed Themes */}
              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Installed Themes ({themes.length})
                  </span>
                  <button
                    type="button"
                    disabled={!isTauriRuntime()}
                    onClick={() => void handleOpenFolder()}
                    className="flex items-center gap-1.5 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    Open Themes Folder
                  </button>
                </div>

                {themes.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-5 text-center text-xs text-[var(--text-muted)]">
                    {isTauriRuntime()
                      ? 'No custom themes found yet in ~/.sol-factory/themes/.'
                      : 'Theme switching reads ~/.sol-factory/themes/ through the Tauri native shell. Displaying built-in obsidian-forge-dark fallback.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {themes.map((t) => {
                      const isActive = t.id === activeTheme.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => void applyThemeById(t.id)}
                          className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all ${
                            isActive
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/10'
                              : 'border-[var(--border-card)] bg-[var(--bg-card)] hover:border-[var(--accent-primary)]/45'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15"
                              style={{ backgroundColor: t.background }}
                            >
                              <span
                                className="h-4 w-4 rounded-full"
                                style={{ backgroundColor: t.primary }}
                              />
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-[var(--text-primary)]">
                                {t.label}
                              </div>
                              <div className="font-mono text-[10px] text-[var(--text-muted)]">
                                {t.id} · {t.mode}
                              </div>
                            </div>
                          </div>
                          {isActive ? (
                            <Check className="h-4 w-4 text-[var(--accent-primary)]" />
                          ) : (
                            <span
                              className={`text-[9px] font-semibold uppercase ${
                                t.passed ? 'text-[var(--color-success)]' : 'text-[var(--color-warning)]'
                              }`}
                            >
                              {t.passed ? 'AA' : 'Warn'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* /factory-theme helper */}
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">
                    Craft a custom theme with /factory-theme
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt()}
                    className="flex items-center gap-1 rounded-md border border-[var(--border-card)] px-2 py-1 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {copied ? <Check className="h-3 w-3 text-[var(--color-success)]" /> : <Copy className="h-3 w-3" />}
                    {copied ? 'Copied' : 'Copy prompt'}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-[var(--bg-terminal)] p-2.5 font-mono text-[10px] leading-relaxed text-[var(--text-secondary)]">
                  {FACTORY_THEME_PROMPT}
                </pre>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
