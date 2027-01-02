import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardDetailView } from '@/components/CardDetailView';
import { FactoryBoardView } from '@/components/FactoryBoardView';
import { FactoryMapView, deriveFactorySparklinePoints } from '@/components/FactoryMapView';
import { LiveTerminalPane } from '@/components/LiveSessionPanel';
import { ToastStack } from '@/components/ToastStack';
import { TopBar } from '@/components/TopBar';
import { setActiveLocaleRef } from '@/i18n';
import { extractDiffFileSummaries, parseUnifiedDiff } from '@/lib/diff';
import { Keycap, OdometerCount } from '@/lib/motion';
import {
  DEFAULT_DAYLIGHT_THEME,
  DEFAULT_OBSIDIAN_THEME,
  themeToCssVariables,
} from '@/lib/theme';
import { useFactoryStore } from '@/store/factoryStore';
import type { AgentRun, Card, DashboardResponse, Factory, Repo } from '@/types';

const mockTermInstances: Array<{
  onScrollCb?: () => void;
  scrollToBottom: ReturnType<typeof vi.fn>;
  buffer: { active: { viewportY: number; baseY: number; length: number; getLine: (i: number) => { translateToString: () => string } } };
}> = [];

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    rows = 24;
    cols = 80;
    scrollToBottom = vi.fn();
    buffer = {
      active: {
        viewportY: 10,
        baseY: 10,
        length: 2,
        getLine: (i: number) => ({ translateToString: () => (i === 0 ? 'line one' : 'line two') }),
      },
    };
    constructor() {
      mockTermInstances.push({
        scrollToBottom: this.scrollToBottom,
        buffer: this.buffer,
        onScrollCb: undefined,
      });
    }
    loadAddon() {}
    open() {}
    onData() {
      return { dispose() {} };
    }
    onScroll(cb: () => void) {
      const entry = mockTermInstances[mockTermInstances.length - 1];
      if (entry) entry.onScrollCb = cb;
      return { dispose() {} };
    }
    hasSelection() {
      return false;
    }
    getSelection() {
      return '';
    }
    reset() {}
    write() {}
    writeln() {}
    dispose() {}
  },
}));

vi.mock('@xterm/addon-fit', () => ({
  FitAddon: class {
    fit() {}
  },
}));

const SAMPLE_REPO: Repo = {
  id: 'repo-m',
  name: 'sol-ui',
  rootPath: '/tmp/sol-ui',
  defaultBranch: 'main',
  repoKind: 'web',
  devCommand: null,
  devUrl: null,
  testCommand: null,
  lintCommand: null,
  deliveryPolicy: { targetBranch: 'main', autoCommit: true, autoPush: false, openPr: false },
  createdAt: 1000,
};

function makeFactory(overrides: Partial<Factory> = {}): Factory {
  return {
    id: 'fac-m',
    repoId: 'repo-m',
    name: 'Core Factory',
    preset: 'build_loop',
    leadName: 'Daifuku',
    leadAvatar: 'daifuku',
    leadRole: 'Lead',
    goal: 'Polish UI details',
    status: 'running',
    approvalMode: 'human_gate',
    maxConcurrency: 2,
    spec: { goal: '', roles: [], workflow: [], checks: [], limits: [], brain: [] },
    workingCount: 2,
    needsYouCount: 1,
    redlineCount: 0,
    mergedToday: 3,
    activeActivity: 'Building',
    createdAt: 1000,
    ...overrides,
  };
}

function makeCard(seq: number, columnState: Card['columnState'], overrides: Partial<Card> = {}): Card {
  return {
    id: `card-${columnState}-${seq}`,
    factoryId: 'fac-m',
    repoId: 'repo-m',
    seqNumber: seq,
    title: `Card #${seq}`,
    description: 'desc',
    columnState,
    assignedRole: 'builder',
    worktreePath: null,
    branchName: `sol/${seq}`,
    riskLevel: 'low',
    riskReasons: [],
    retryCount: 0,
    baseSha: '1111111',
    mergeSha: null,
    prUrl: null,
    gatekeeperStatus: 'PASS',
    gatekeeperNotes: null,
    explicitHumanApproved: false,
    reverted: false,
    createdAt: 1000 + seq,
    updatedAt: 2000 + seq,
    ...overrides,
  };
}

beforeEach(() => {
  mockTermInstances.length = 0;
  setActiveLocaleRef('en-US');
  useFactoryStore.setState({
    api: null,
    ws: null,
    toasts: [],
    locale: 'en-US',
    activeTheme: DEFAULT_OBSIDIAN_THEME,
    nightShiftActive: false,
    wsStatus: 'open',
    selectedFactoryId: 'fac-m',
    selectedCardId: null,
    cardDetail: null,
    dashboard: null,
    factoryDetail: null,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('motion and accessibility synthesis', () => {
  it('renders TopBar without proto-scheme-switcher residue and reacts to live counts', () => {
    useFactoryStore.setState({
      dashboard: {
        mergedTotal: 5,
        mergedThisMonth: 3,
        rollbackRatePct: 0,
        throughputSeries: [],
        repos: [SAMPLE_REPO],
        factories: [makeFactory()],
        leadBots: [],
        workingCount: 2,
        needsYouCount: 1,
        redlineCount: 0,
        totalAgents: 4,
        brainAssets: [],
      },
    });
    const { queryByTestId, getByTestId } = render(<TopBar />);
    expect(queryByTestId('proto-scheme-switcher')).toBeNull();
    expect(getByTestId('topbar-working-pill').textContent).toContain('2');
    expect(getByTestId('topbar-needs-you-pill').textContent).toContain('1');
  });

  it('renders OdometerCount as exact single-node text across upward and downward updates', () => {
    const { container, rerender } = render(<OdometerCount value={14} />);
    expect(container.textContent).toBe('14');
    rerender(<OdometerCount value={15} />);
    expect(container.textContent).toBe('15');
    rerender(<OdometerCount value={12} />);
    expect(container.textContent).toBe('12');
  });

  it('depresses Keycap on matching physical keyboard chords and resets cleanly', () => {
    const { container } = render(<Keycap keys="⌘K" shortcut="mod+k" />);
    const kbd = container.querySelector('kbd')!;
    expect(kbd.getAttribute('data-pressed')).toBeNull();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(kbd.getAttribute('data-pressed')).toBe('true');

    fireEvent.blur(window);
    expect(kbd.getAttribute('data-pressed')).toBeNull();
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

  it('switches Kanban card motion tier between spring_layout (<=24) and virtual_gpu (>24) and renders empty guides without form/input', () => {
    const factory = makeFactory();
    const smallCards = [makeCard(1, 'building')];
    const largeCards = Array.from({ length: 26 }, (_, i) => makeCard(i + 10, 'merged'));

    useFactoryStore.setState({
      dashboard: {
        mergedTotal: 26,
        mergedThisMonth: 26,
        rollbackRatePct: 0,
        throughputSeries: [],
        repos: [SAMPLE_REPO],
        factories: [factory],
        leadBots: [],
        workingCount: 1,
        needsYouCount: 0,
        redlineCount: 0,
        totalAgents: 4,
        brainAssets: [],
      },
      factoryDetail: {
        factory,
        repo: SAMPLE_REPO,
        cards: [...smallCards, ...largeCards],
        activeRuns: [],
        memoryRules: [],
        leadMessages: [],
      },
    });

    const { container, getByTestId } = render(<FactoryBoardView />);
    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('input[type="text"]')).toBeNull();

    const buildingCard = container.querySelector('[data-col-id="building"] [data-col-state="building"]');
    expect(buildingCard?.getAttribute('data-motion-tier')).toBe('spring_layout');

    expect(getByTestId('column-empty-guide-planned')).toBeTruthy();
    expect(getByTestId('column-empty-new-task-btn')).toBeTruthy();
    expect(getByTestId('column-empty-guide-proving')).toBeTruthy();

    const mergedHeader = container.querySelector('[data-col-id="merged"]')?.firstElementChild;
    const badges = Array.from(mergedHeader?.querySelectorAll('span.tabular-nums') ?? []);
    expect(badges[badges.length - 1]?.textContent?.trim()).toBe('26');
  });

  it('renders FactoryMapView sparkline, stage distribution micro-bar, and status beacon from real data', () => {
    const factory = makeFactory();
    const dashboard: DashboardResponse = {
      mergedTotal: 6,
      mergedThisMonth: 6,
      rollbackRatePct: 0,
      throughputSeries: [
        { date: '2026-12-27', label: '2026-12-27', count: 1 },
        { date: '2026-12-28', label: '2026-12-28', count: 2 },
        { date: '2026-12-29', label: '2026-12-29', count: 0 },
        { date: '2026-12-30', label: '2026-12-30', count: 1 },
        { date: '2026-12-31', label: '2026-12-31', count: 0 },
        { date: '2027-01-01', label: '2027-01-01', count: 1 },
        { date: '2027-01-02', label: '2027-01-02', count: 3 },
      ],
      repos: [SAMPLE_REPO],
      factories: [factory],
      leadBots: [],
      workingCount: 2,
      needsYouCount: 1,
      redlineCount: 0,
      totalAgents: 4,
      brainAssets: [],
    };
    expect(deriveFactorySparklinePoints(factory, dashboard, {})).toEqual([1, 2, 0, 1, 0, 1, 3]);

    useFactoryStore.setState({ dashboard });
    const { getByTestId } = render(<FactoryMapView />);
    expect(getByTestId('factory-sparkline-fac-m')).toBeTruthy();
    expect(getByTestId('factory-stage-bar-fac-m')).toBeTruthy();
    expect(getByTestId('factory-status-beacon-fac-m').getAttribute('data-beacon')).toBe('active');
  });

  it('supports LiveTerminalPane floating capsule copy and scroll-to-bottom behavior', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const run: AgentRun = {
      id: 'run-cap-1',
      factoryId: 'fac-m',
      cardId: 'card-1',
      roleName: 'Builder',
      engine: 'codex',
      model: null,
      effort: 'high',
      status: 'running',
      sessionRef: null,
      paneKind: 'terminal',
      activity: 'Building',
      startedAt: Date.now(),
      endedAt: null,
    };

    const { getByTestId, queryByTestId } = render(<LiveTerminalPane run={run} />);
    expect(getByTestId('live-terminal-capsule')).toBeTruthy();
    expect(queryByTestId('terminal-scroll-bottom-btn')).toBeNull();

    await act(async () => {
      fireEvent.click(getByTestId('terminal-copy-btn'));
    });
    expect(writeText).toHaveBeenCalledWith('line one\nline two');

    const inst = mockTermInstances[mockTermInstances.length - 1];
    act(() => {
      inst.buffer.active.viewportY = 0;
      inst.buffer.active.baseY = 20;
      inst.onScrollCb?.();
    });
    expect(getByTestId('terminal-scroll-bottom-btn')).toBeTruthy();

    fireEvent.click(getByTestId('terminal-scroll-bottom-btn'));
    expect(inst.scrollToBottom).toHaveBeenCalled();
    await waitFor(() => {
      expect(queryByTestId('terminal-scroll-bottom-btn')).toBeNull();
    });
  });

  it('extracts disambiguated diff file summaries and renders jump pills + ratio bar in CardDetailView', () => {
    const patch = [
      'diff --git a/src/a/index.ts b/src/a/index.ts',
      '--- a/src/a/index.ts',
      '+++ b/src/a/index.ts',
      '@@ -1,1 +1,2 @@',
      '-const oldA = 1;',
      '+const newA = 2;',
      '+export const extraA = 3;',
      'diff --git a/src/b/index.ts b/src/b/index.ts',
      '--- a/src/b/index.ts',
      '+++ b/src/b/index.ts',
      '@@ -1,1 +1,1 @@',
      '-const oldB = 1;',
      '+const newB = 2;',
    ].join('\n');

    const files = extractDiffFileSummaries(parseUnifiedDiff(patch));
    expect(files).toHaveLength(2);
    expect(files[0].baseName).toBe('a/index.ts');
    expect(files[0].added).toBe(2);
    expect(files[0].deleted).toBe(1);
    expect(files[1].baseName).toBe('b/index.ts');

    const card = makeCard(42, 'needs_you');
    useFactoryStore.setState({
      selectedCardId: card.id,
      cardDetail: {
        card,
        artifacts: [],
        breakerReport: null,
        diffPatch: patch,
        runs: [],
        auditEvents: [],
      },
    });

    const { getByTestId } = render(<CardDetailView />);
    fireEvent.click(getByTestId('tech-details-toggle'));
    expect(getByTestId('diff-ratio-bar')).toBeTruthy();
    expect(getByTestId('diff-file-jump-bar')).toBeTruthy();
    expect(getByTestId('diff-file-pill-0').textContent).toContain('a/index.ts');
    expect(getByTestId('diff-file-pill-1').textContent).toContain('b/index.ts');
  });
});
