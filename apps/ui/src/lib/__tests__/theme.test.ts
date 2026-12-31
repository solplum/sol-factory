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
    expect(vars['--syntax-keyword']).toBe('#FB923C');
    expect(vars['--syntax-deleted']).toBe('#F87171');
    expect(vars['--wallpaper-factory-map']).toBe('none');
  });

  it('sanitizes wallpaper URLs and clamps opacity', () => {
    const custom: LoadedTheme = {
      ...DEFAULT_OBSIDIAN_THEME,
      id: 'studio-light',
      label: 'Daylight Studio',
      mode: 'light',
      wallpapers: {
        factoryMap: { src: 'javascript:alert(1)', opacity: 2.5 },
        board: { src: 'bg.png', dataUrl: 'data:image/png;base64,iVBORw==', opacity: -0.2 },
      },
    };

    const vars = themeToCssVariables(custom);
    expect(vars['--wallpaper-factory-map']).toBe('none');
    expect(vars['--wallpaper-factory-map-opacity']).toBe('1');
    expect(vars['--wallpaper-board']).toBe('url("data:image/png;base64,iVBORw==")');
    expect(vars['--wallpaper-board-opacity']).toBe('0');

    const el = document.createElement('div');
    applyThemeToDocument(custom, el);
    expect(el.getAttribute('data-theme-mode')).toBe('light');
    expect(el.getAttribute('data-theme-id')).toBe('studio-light');
    expect(el.style.getPropertyValue('--accent-primary')).toBe('#F97316');
  });
});
