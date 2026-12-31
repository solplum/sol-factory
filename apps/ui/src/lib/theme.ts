import type { LoadedTheme } from '@/types';

export const DEFAULT_OBSIDIAN_THEME: LoadedTheme = {
  id: 'obsidian-forge-dark',
  label: 'Obsidian Forge',
  mode: 'dark',
  seeds: {
    background: '#0B0C0F',
    foreground: '#F2F3F5',
    primary: '#F97316',
    primaryForeground: '#0B0C0F',
    sidebar: '#0E1015',
    card: '#13161D',
    border: 'rgba(255,255,255,0.07)',
    cardBorder: 'rgba(255,255,255,0.10)',
    needsYouBg: 'rgba(249,115,22,0.08)',
    needsYouBorder: 'rgba(249,115,22,0.36)',
    redline: '#EF4444',
    success: '#22C55E',
    warning: '#F59E0B',
    link: '#38BDF8',
    terminalBg: '#090B0E',
    glow: 'rgba(249,115,22,0.28)',
  },
  syntax: {
    comment: '#6C7382',
    keyword: '#FB923C',
    string: '#4ADE80',
    function: '#60A5FA',
    number: '#C084FC',
    deleted: '#F87171',
    inserted: '#4ADE80',
  },
  wcag: {
    bodyContrast: 17.6,
    primaryContrast: 7.1,
    cardContrast: 16.0,
    passed: true,
    warnings: [],
  },
  sourceDir: 'builtin',
};

function sanitizeWallpaperUrl(value: string | undefined): string {
  if (!value) return 'none';
  if (
    value.startsWith('data:image/') ||
    value.startsWith('https://') ||
    value.startsWith('http://127.0.0.1') ||
    value.startsWith('asset://')
  ) {
    const escaped = value.replace(/"/g, '%22');
    return `url("${escaped}")`;
  }
  return 'none';
}

export function themeToCssVariables(theme: LoadedTheme): Record<string, string> {
  const s = theme.seeds;
  const syn = theme.syntax;
  const isLight = theme.mode === 'light';

  const fmWallpaper = theme.wallpapers?.factoryMap;
  const boardWallpaper = theme.wallpapers?.board;

  return {
    '--bg-canvas': s.background,
    '--text-primary': s.foreground,
    '--text-secondary': isLight ? '#475569' : '#A1A7B3',
    '--text-muted': isLight ? '#64748B' : '#6C7382',
    '--accent-primary': s.primary,
    '--accent-primary-fg': s.primaryForeground,
    '--bg-sidebar': s.sidebar,
    '--bg-card': s.card,
    '--bg-card-hover': isLight
      ? `color-mix(in srgb, ${s.card} 94%, black 6%)`
      : `color-mix(in srgb, ${s.card} 92%, white 8%)`,
    '--bg-elevated': isLight
      ? `color-mix(in srgb, ${s.card} 96%, white 4%)`
      : `color-mix(in srgb, ${s.card} 88%, white 12%)`,
    '--bg-surface-subtle': isLight ? '#EEF1F6' : '#181C24',
    '--bg-pill': isLight ? 'rgba(15,23,42,0.07)' : 'rgba(255,255,255,0.08)',
    '--bg-pill-hover': isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.14)',
    '--border-subtle': s.border,
    '--border-card': s.cardBorder,
    '--needs-you-bg': s.needsYouBg,
    '--needs-you-border': s.needsYouBorder,
    '--color-redline': s.redline,
    '--color-success': s.success,
    '--color-warning': s.warning,
    '--color-link': s.link,
    '--bg-terminal': s.terminalBg,
    '--text-terminal': '#F2F3F5',
    '--text-terminal-muted': '#9CA3AF',
    '--color-glow': s.glow,
    '--syntax-comment': syn.comment,
    '--syntax-keyword': syn.keyword,
    '--syntax-string': syn.string,
    '--syntax-function': syn.function,
    '--syntax-number': syn.number,
    '--syntax-deleted': syn.deleted,
    '--syntax-inserted': syn.inserted,
    '--wallpaper-factory-map': sanitizeWallpaperUrl(fmWallpaper?.dataUrl ?? fmWallpaper?.src),
    '--wallpaper-factory-map-opacity': fmWallpaper
      ? String(Math.max(0, Math.min(1, fmWallpaper.opacity ?? 0.22)))
      : '0',
    '--wallpaper-board': sanitizeWallpaperUrl(boardWallpaper?.dataUrl ?? boardWallpaper?.src),
    '--wallpaper-board-opacity': boardWallpaper
      ? String(Math.max(0, Math.min(1, boardWallpaper.opacity ?? 0.14)))
      : '0',
  };
}

export function applyThemeToDocument(theme: LoadedTheme, target?: HTMLElement): void {
  const root = target ?? document.documentElement;
  const vars = themeToCssVariables(theme);
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
  root.setAttribute('data-theme-mode', theme.mode);
  root.setAttribute('data-theme-id', theme.id);
}
