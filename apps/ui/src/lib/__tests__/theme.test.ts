import { describe, expect, it } from 'vitest';
import {
  DEFAULT_OBSIDIAN_THEME,
  applyThemeToDocument,
  themeToCssVariables,
} from '@/lib/theme';
import type { LoadedTheme } from '@/types';

describe('theme CSS variable injection', () => {
  it('maps obsidian-forge-dark seeds and syntax tokens to exact CSS vars', () => {
    const vars = themeToCssVariables(DEFAULT_OBSIDIAN_THEME);
    expect(vars['--bg-canvas']).toBe('#0B0C0F');
    expect(vars['--text-primary']).toBe('#F2F3F5');
    expect(vars['--accent-primary']).toBe('#F97316');
    expect(vars['--color-success']).toBe('#22C55E');
    expect(vars['--color-redline']).toBe('#EF4444');
    expect(vars['--bg-terminal']).toBe('#090B0E');
    expect(vars['--bg-surface-subtle']).toBe('#181C24');
    expect(vars['--bg-pill']).toBe('rgba(255,255,255,0.08)');
    expect(vars['--bg-pill-hover']).toBe('rgba(255,255,255,0.14)');
    expect(vars['--accent-primary-fg']).toBe('#0B0C0F');
    expect(vars['--text-terminal']).toBe('#F2F3F5');
    expect(vars['--text-terminal-muted']).toBe('#9CA3AF');
    expect(vars['--syntax-keyword']).toBe('#FB923C');
    expect(vars['--syntax-deleted']).toBe('#F87171');
    expect(vars['--wallpaper-factory-map']).toBe('none');
  });

  it('sanitizes wallpaper URLs, clamps opacity, and emits light-mode semantic surface tokens', () => {
    const custom: LoadedTheme = {
      ...DEFAULT_OBSIDIAN_THEME,
      id: 'daylight-studio-light',
      label: 'Daylight Studio',
      mode: 'light',
      seeds: {
        ...DEFAULT_OBSIDIAN_THEME.seeds,
        primaryForeground: '#FFFFFF',
      },
      wallpapers: {
        factoryMap: { src: 'javascript:alert(1)', opacity: 2.5 },
        board: { src: 'bg.png', dataUrl: 'data:image/png;base64,iVBORw==', opacity: -0.2 },
      },
    };

    const vars = themeToCssVariables(custom);
    expect(vars['--bg-surface-subtle']).toBe('#EEF1F6');
    expect(vars['--bg-pill']).toBe('rgba(15,23,42,0.07)');
    expect(vars['--bg-pill-hover']).toBe('rgba(15,23,42,0.12)');
    expect(vars['--accent-primary-fg']).toBe('#FFFFFF');
    expect(vars['--text-terminal']).toBe('#F2F3F5');
    expect(vars['--text-terminal-muted']).toBe('#9CA3AF');
    expect(vars['--wallpaper-factory-map']).toBe('none');
    expect(vars['--wallpaper-factory-map-opacity']).toBe('1');
    expect(vars['--wallpaper-board']).toBe('url("data:image/png;base64,iVBORw==")');
    expect(vars['--wallpaper-board-opacity']).toBe('0');

    const el = document.createElement('div');
    applyThemeToDocument(custom, el);
    expect(el.getAttribute('data-theme-mode')).toBe('light');
    expect(el.getAttribute('data-theme-id')).toBe('daylight-studio-light');
    expect(el.style.getPropertyValue('--accent-primary')).toBe('#F97316');
    expect(el.style.getPropertyValue('--bg-surface-subtle')).toBe('#EEF1F6');
  });
});
