import type { LoadedTheme } from '@/types';

export const DEFAULT_OBSIDIAN_THEME: LoadedTheme = {
  id: 'obsidian-forge-dark',
  label: 'Obsidian Forge',
  mode: 'dark',
  seeds: {
    background: '#0A0A0C',
    foreground: '#F4F4F6',
    primary: '#F07A1F',
    primaryForeground: '#0B0B0E',
    sidebar: '#0E0E11',
    card: '#141418',
    border: 'rgba(244,244,246,0.08)',
    cardBorder: 'rgba(244,244,246,0.12)',
    needsYouBg: 'rgba(240,122,31,0.08)',
    needsYouBorder: 'rgba(240,122,31,0.45)',
    redline: '#F87171',
    success: '#34D399',
    warning: '#F59E0B',
    link: '#60A5FA',
    terminalBg: '#090A0D',
    glow: 'rgba(240,122,31,0.18)',
  },
  syntax: {
    comment: '#8A8A98',
    keyword: '#FB923C',
    string: '#4ADE80',
    function: '#60A5FA',
    number: '#FBBF24',
    deleted: '#F87171',
    inserted: '#4ADE80',
  },
  wcag: {
    bodyContrast: 17.9,
    primaryContrast: 7.4,
    cardContrast: 16.5,
    passed: true,
    warnings: [],
  },
  sourceDir: 'builtin',
};

export const DEFAULT_DAYLIGHT_THEME: LoadedTheme = {
  id: 'daylight-studio-light',
  label: 'Daylight Studio',
  mode: 'light',
  seeds: {
    background: '#F4F4F7',
    foreground: '#121216',
    primary: '#A13808',
    primaryForeground: '#FFFFFF',
    sidebar: '#ECECF0',
    card: '#FFFFFF',
    border: 'rgba(18,18,22,0.09)',
    cardBorder: 'rgba(18,18,22,0.14)',
    needsYouBg: 'rgba(161,56,8,0.06)',
    needsYouBorder: 'rgba(161,56,8,0.45)',
    redline: '#B91C1C',
    success: '#046C4E',
    warning: '#92400E',
    link: '#1D4ED8',
    terminalBg: '#121216',
    glow: 'rgba(161,56,8,0.12)',
  },
  syntax: {
    comment: '#5E5E6E',
    keyword: '#A13808',
    string: '#046C4E',
    function: '#1D4ED8',
    number: '#92400E',
    deleted: '#B91C1C',
    inserted: '#046C4E',
  },
  wcag: {
    bodyContrast: 17.1,
    primaryContrast: 6.81,
    cardContrast: 18.8,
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
    '--text-secondary': isLight ? '#4A4A57' : '#A8A8B3',
    '--text-muted': isLight ? '#5E5E6E' : '#9696A5',
    '--accent-primary': s.primary,
    '--accent-primary-fg': s.primaryForeground,
    '--accent-soft': isLight ? 'rgba(161,56,8,0.08)' : 'rgba(240,122,31,0.12)',
    '--success-soft': isLight ? 'rgba(4,108,78,0.09)' : 'rgba(52,211,153,0.12)',
    '--warning-soft': isLight ? 'rgba(146,64,14,0.09)' : 'rgba(245,158,11,0.12)',
    '--redline-soft': isLight ? 'rgba(185,28,28,0.08)' : 'rgba(248,113,113,0.12)',
    '--link-soft': isLight ? 'rgba(29,78,216,0.08)' : 'rgba(96,165,250,0.12)',
    '--btn-primary-bg': isLight ? '#18181D' : '#F2F2F5',
    '--btn-primary-fg': isLight ? '#FFFFFF' : '#0B0B0E',
    '--btn-primary-hover': isLight ? '#0A0A0D' : '#FFFFFF',
    '--btn-danger-fg': isLight ? '#FFFFFF' : '#0B0B0E',
    '--bg-sidebar': s.sidebar,
    '--bg-card': s.card,
    '--bg-card-hover': isLight
      ? `color-mix(in srgb, ${s.card} 95%, black 5%)`
      : `color-mix(in srgb, ${s.card} 92%, white 8%)`,
    '--bg-elevated': isLight
      ? '#EAEAEF'
      : `color-mix(in srgb, ${s.card} 89%, white 11%)`,
    '--bg-surface-subtle': isLight ? '#ECECF0' : '#18181E',
    '--bg-pill': isLight ? 'rgba(18,18,22,0.06)' : 'rgba(244,244,246,0.08)',
    '--bg-pill-hover': isLight ? 'rgba(18,18,22,0.11)' : 'rgba(244,244,246,0.13)',
    '--border-subtle': s.border,
    '--border-card': s.cardBorder,
    '--needs-you-bg': s.needsYouBg,
    '--needs-you-border': s.needsYouBorder,
    '--color-redline': s.redline,
    '--color-success': s.success,
    '--color-warning': s.warning,
    '--color-warning-fg': isLight ? '#FFFFFF' : '#0B0B0E',
    '--btn-disabled-bg': isLight ? '#ECECF0' : '#18181E',
    '--btn-disabled-fg': isLight ? '#5E5E6E' : '#9696A5',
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
