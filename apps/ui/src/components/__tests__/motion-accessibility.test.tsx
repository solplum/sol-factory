import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ToastStack } from '@/components/ToastStack';
import { TopBar } from '@/components/TopBar';
import { setActiveLocaleRef } from '@/i18n';
import { OdometerCount } from '@/lib/motion';
import {
  DEFAULT_DAYLIGHT_THEME,
  DEFAULT_OBSIDIAN_THEME,
  themeToCssVariables,
} from '@/lib/theme';
import { useFactoryStore } from '@/store/factoryStore';

beforeEach(() => {
  setActiveLocaleRef('en-US');
  useFactoryStore.setState({
    toasts: [],
    locale: 'en-US',
    activeTheme: DEFAULT_OBSIDIAN_THEME,
    nightShiftActive: false,
    wsStatus: 'open',
    selectedCardId: null,
    cardDetail: null,
  });
});

afterEach(() => {
  cleanup();
});

describe('motion and accessibility synthesis', () => {
  it('renders TopBar without proto-scheme-switcher residue', () => {
    const { queryByTestId } = render(<TopBar />);
    expect(queryByTestId('proto-scheme-switcher')).toBeNull();
  });

  it('renders OdometerCount as exact single-node text across value updates', () => {
    const { container, rerender } = render(<OdometerCount value={14} />);
    expect(container.textContent).toBe('14');
    rerender(<OdometerCount value={15} />);
    expect(container.textContent).toBe('15');
  });

  it('renders ToastStack, morphs cleanly when replaced, and dismisses on click', async () => {
    const { getByText, queryByText, getByRole, queryByTestId } = render(<ToastStack />);
    expect(queryByTestId('toast-stack')?.textContent).toBe('');

    act(() => {
      useFactoryStore.setState({
        toasts: [
          {
            id: 't-1',
            tone: 'success',
            title: 'First notice',
            detail: 'Saved draft',
            ts: 1,
          },
        ],
      });
    });

    expect(getByText('First notice')).toBeTruthy();

    act(() => {
      useFactoryStore.setState({
        toasts: [
          {
            id: 't-2',
            tone: 'warning',
            title: 'Second notice',
            detail: 'Skipped redline',
            ts: 2,
          },
        ],
      });
    });

    await waitFor(() => {
      expect(queryByText('First notice')).toBeNull();
      expect(queryByText('Second notice')).toBeTruthy();
    });

    fireEvent.click(getByRole('button'));
    expect(useFactoryStore.getState().toasts).toHaveLength(0);
  });

  it('preserves C-palette seeds and emits warning/disabled contrast tokens in dark and light modes', () => {
    const dark = themeToCssVariables(DEFAULT_OBSIDIAN_THEME);
    expect(dark['--bg-canvas']).toBe('#0A0A0C');
    expect(dark['--accent-primary']).toBe('#F07A1F');
    expect(dark['--color-warning-fg']).toBe('#0B0B0E');
    expect(dark['--btn-disabled-bg']).toBe('#18181E');
    expect(dark['--btn-disabled-fg']).toBe('#9696A5');

    const light = themeToCssVariables(DEFAULT_DAYLIGHT_THEME);
    expect(light['--bg-canvas']).toBe('#F4F4F7');
    expect(light['--accent-primary']).toBe('#A13808');
    expect(light['--color-warning-fg']).toBe('#FFFFFF');
    expect(light['--btn-disabled-bg']).toBe('#ECECF0');
    expect(light['--btn-disabled-fg']).toBe('#5E5E6E');
  });
});
