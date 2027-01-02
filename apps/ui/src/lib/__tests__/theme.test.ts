import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DAYLIGHT_THEME,
  DEFAULT_OBSIDIAN_THEME,
  applyThemeToDocument,
  themeToCssVariables,
} from '@/lib/theme';
import type { LoadedTheme } from '@/types';

describe('theme CSS variable injection', () => {
  it('maps C-palette obsidian-forge-dark seeds and syntax tokens to exact CSS vars', () => {
    const vars = themeToCssVariables(DEFAULT_OBSIDIAN_THEME);
    expect(vars['--bg-canvas']).toBe('#0A0A0C');
    expect(vars['--text-primary']).toBe('#F4F4F6');
    expect(vars['--text-secondary']).toBe('#A8A8B3');
    expect(vars['--text-muted']).toBe('#9696A5');
    expect(vars['--accent-primary']).toBe('#F07A1F');
    expect(vars['--btn-primary-bg']).toBe('#F2F2F5');
    expect(vars['--btn-primary-fg']).toBe('#0B0B0E');
    expect(vars['--color-success']).toBe('#34D399');
    expect(vars['--color-redline']).toBe('#F87171');
    expect(vars['--bg-terminal']).toBe('#090A0D');
    expect(vars['--bg-surface-subtle']).toBe('#18181E');
    expect(vars['--bg-pill']).toBe('rgba(244,244,246,0.08)');
    expect(vars['--bg-pill-hover']).toBe('rgba(244,244,246,0.13)');
    expect(vars['--accent-primary-fg']).toBe('#0B0B0E');
    expect(vars['--text-terminal']).toBe('#F2F3F5');
    expect(vars['--text-terminal-muted']).toBe('#9CA3AF');
    expect(vars['--syntax-keyword']).toBe('#FB923C');
    expect(vars['--syntax-deleted']).toBe('#F87171');
    expect(vars['--wallpaper-factory-map']).toBe('none');
  });

  it('sanitizes wallpaper URLs, clamps opacity, and emits light-mode C-palette tokens', () => {
    const custom: LoadedTheme = {
      ...DEFAULT_DAYLIGHT_THEME,
      wallpapers: {
        factoryMap: { src: 'javascript:alert(1)', opacity: 2.5 },
        board: { src: 'bg.png', dataUrl: 'data:image/png;base64,iVBORw==', opacity: -0.2 },
      },
    };

    const vars = themeToCssVariables(custom);
    expect(vars['--bg-canvas']).toBe('#F4F4F7');
    expect(vars['--accent-primary']).toBe('#A13808');
    expect(vars['--btn-primary-bg']).toBe('#18181D');
    expect(vars['--btn-primary-fg']).toBe('#FFFFFF');
    expect(vars['--bg-surface-subtle']).toBe('#ECECF0');
    expect(vars['--bg-pill']).toBe('rgba(18,18,22,0.06)');
    expect(vars['--bg-pill-hover']).toBe('rgba(18,18,22,0.11)');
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
    expect(el.style.getPropertyValue('--accent-primary')).toBe('#A13808');
    expect(el.style.getPropertyValue('--bg-surface-subtle')).toBe('#ECECF0');
  });
});
