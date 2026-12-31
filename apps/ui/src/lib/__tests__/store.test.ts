import { createElement } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    rows = 24;
    cols = 80;
    loadAddon() {}
    open() {}
    onData() {
      return { dispose() {} };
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
import {
  TOAST_DURATION_MS,
  TOAST_ERROR_DURATION_MS,
  applyWsEnvelopeToDashboard,
  applyWsEnvelopeToFactoryDetail,
  moveCardInList,
  shouldDispatchNativeNotification,
  upsertCardInList,
  useFactoryStore,
} from '@/store/factoryStore';
import {
  ApprovalCinema,
  buildReviewQueue,
  canShortcutApproveCard,
} from '@/components/ApprovalCinema';
import {
  FactoryMapView,
  getRollbackRateColor,
  shouldShowMiniThroughputChart,
} from '@/components/FactoryMapView';
import { IconRail } from '@/components/IconRail';
import { resolveCompareMode } from '@/components/SyncedVideoCompare';
import { diffStats, parseUnifiedDiff, tokenizeCodeLine } from '@/lib/diff';
import type { Card, DashboardResponse, FactoryDetailResponse } from '@/types';

const BASE_CARD: Card = {
  id: 'c1',
  factoryId: 'f1',
  repoId: 'r1',
  seqNumber: 12,
  title: 'Refactor sidebar scroll',
  description: '',
  columnState: 'building',
  assignedRole: 'builder',
  worktreePath: null,
  branchName: 'sol/c1',
  riskLevel: 'low',
  riskReasons: [],
  retryCount: 0,
  baseSha: null,
  mergeSha: null,
  prUrl: null,
  gatekeeperStatus: null,
  gatekeeperNotes: null,
  explicitHumanApproved: false,
  reverted: false,
  createdAt: 100,
  updatedAt: 100,
};

const BASE_DETAIL: FactoryDetailResponse = {
  factory: {
    id: 'f1',
    repoId: 'r1',
    name: 'Build Loop',
    preset: 'build_loop',
    leadName: 'Daifuku',
    leadAvatar: 'daifuku',
    leadRole: 'Lead',
    goal: 'Ship verified UI fixes',
    status: 'running',
    approvalMode: 'human_gate',
    maxConcurrency: 2,
    spec: { goal: '', roles: [], workflow: [], checks: [], limits: [], brain: [] },
    workingCount: 1,
    needsYouCount: 0,
    redlineCount: 0,
    mergedToday: 2,
    activeActivity: 'Building',
    createdAt: 1,
  },
  repo: {
    id: 'r1',
    name: 'web',
    rootPath: '/tmp/web',
    defaultBranch: 'main',
    repoKind: 'web',
    devCommand: null,
    devUrl: null,
    testCommand: null,
    lintCommand: null,
    deliveryPolicy: { targetBranch: 'main', autoCommit: true, autoPush: false, openPr: false },
    createdAt: 1,
  },
  cards: [BASE_CARD],
  activeRuns: [],
  memoryRules: [],
  leadMessages: [],
};

describe('factoryStore pure reducers', () => {
  it('upserts and moves cards immutably', () => {
    const added = upsertCardInList([BASE_CARD], { ...BASE_CARD, id: 'c2', title: 'New' });
    expect(added.map((c) => c.id)).toEqual(['c2', 'c1']);

    const moved = moveCardInList(added, 'c1', 'needs_you', { riskLevel: 'high_redline' });
    expect(moved.find((c) => c.id === 'c1')?.columnState).toBe('needs_you');
    expect(moved.find((c) => c.id === 'c1')?.riskLevel).toBe('high_redline');
    expect(added.find((c) => c.id === 'c1')?.columnState).toBe('building');
  });

  it('applies WS card.moved, approval.resolved, and lead_message events', () => {
    const afterMove = applyWsEnvelopeToFactoryDetail(BASE_DETAIL, {
      seq: 1,
      ts: 500,
      type: 'card.moved',
      payload: { cardId: 'c1', to: 'needs_you' },
    });
    expect(afterMove?.cards[0].columnState).toBe('needs_you');

    const afterApprove = applyWsEnvelopeToFactoryDetail(afterMove, {
      seq: 2,
      ts: 600,
      type: 'approval.resolved',
      payload: { cardId: 'c1', decision: 'approved', actor: 'human', mergeSha: 'abc1234' },
    });
    expect(afterApprove?.cards[0].columnState).toBe('merged');
    expect(afterApprove?.cards[0].mergeSha).toBe('abc1234');
    expect(afterApprove?.cards[0].explicitHumanApproved).toBe(true);

    const afterMsg = applyWsEnvelopeToFactoryDetail(afterApprove, {
      seq: 3,
      ts: 700,
      type: 'computer.lead_message',
      payload: { factoryId: 'f1', role: 'lead', text: 'Merged #12', ts: 700 },
    });
    expect(afterMsg?.leadMessages).toHaveLength(1);
    expect(afterMsg?.leadMessages[0].text).toBe('Merged #12');
  });

  it('applies V2 WS events: dependencies_unlocked, decision.created/resolved, night_shift.tsv_appended, card.translation_ready', () => {
    const gatedDetail: FactoryDetailResponse = {
      ...BASE_DETAIL,
      cards: [
        {
          ...BASE_CARD,
          id: 'c-down',
          dependencyLocked: true,
          blockingUpstreamIds: ['c-up'],
        },
      ],
      decisionCards: [],
      nightShiftTrail: [],
    };

    const afterUnlock = applyWsEnvelopeToFactoryDetail(gatedDetail, {
      seq: 10,
      ts: 1000,
      type: 'card.dependencies_unlocked',
      payload: { upstreamCardId: 'c-up', unlockedCardIds: ['c-down'] },
    });
    expect(afterUnlock?.cards[0].dependencyLocked).toBe(false);
    expect(afterUnlock?.cards[0].blockingUpstreamIds).toEqual([]);

    const afterDecision = applyWsEnvelopeToFactoryDetail(afterUnlock, {
      seq: 11,
      ts: 1001,
      type: 'decision.created',
      payload: {
        id: 'dec-1',
        factoryId: 'f1',
        cardId: 'c-down',
        kind: 'boundary_breach',
        title: 'Boundary breach',
        summary: 'API changed',
        blastRadius: '2 callers',
        sunkCostRisk: 'Medium',
        options: [
          {
            id: 'option_a',
            label: 'Refactor',
            summary: 'Keep compat',
            blastRadius: 'None',
            sunkCostImpact: 'Low',
            actionKind: 'refactor_within_boundary',
          },
          {
            id: 'option_b',
            label: 'Override',
            summary: 'Bump API',
            blastRadius: 'High',
            sunkCostImpact: 'High',
            actionKind: 'approve_boundary_override',
          },
        ],
        status: 'pending',
        chosenOptionId: null,
        resolvedAt: null,
        createdAt: 1001,
      },
    });
    expect(afterDecision?.decisionCards).toHaveLength(1);
    expect(afterDecision?.decisionCards?.[0].status).toBe('pending');

    const afterResolved = applyWsEnvelopeToFactoryDetail(afterDecision, {
      seq: 12,
      ts: 1002,
      type: 'decision.resolved',
      payload: {
        ...afterDecision!.decisionCards![0],
        status: 'resolved',
        chosenOptionId: 'option_a',
        resolvedAt: 1002,
      },
    });
    expect(afterResolved?.decisionCards?.[0].status).toBe('resolved');
    expect(afterResolved?.decisionCards?.[0].chosenOptionId).toBe('option_a');

    const afterTsv = applyWsEnvelopeToFactoryDetail(afterResolved, {
      seq: 13,
      ts: 1003,
      type: 'night_shift.tsv_appended',
      payload: {
        id: 'tsv-1',
        factoryId: 'f1',
        cardId: 'c-down',
        iteration: 1,
        summary: 'Passed lint & tests',
        predicateAdvanced: true,
        predicateMet: true,
        discardedItems: '',
        ts: 1003,
      },
    });
    expect(afterTsv?.nightShiftTrail).toHaveLength(1);
    expect(afterTsv?.nightShiftTrail?.[0].iteration).toBe(1);

    const afterTranslation = applyWsEnvelopeToFactoryDetail(afterTsv, {
      seq: 14,
      ts: 1004,
      type: 'card.translation_ready',
      payload: {
        cardId: 'c-down',
        titleZh: '重构侧边栏滚动',
        descriptionZh: '修复滚动穿透问题',
        translationStatus: 'ready',
      },
    });
    expect(afterTranslation?.cards[0].titleZh).toBe('重构侧边栏滚动');
    expect(afterTranslation?.cards[0].translationStatus).toBe('ready');
  });

  it('recalculates dashboard totals on factory.metrics events', () => {
    const dashboard: DashboardResponse = {
      mergedTotal: 10,
      mergedThisMonth: 5,
      rollbackRatePct: 0,
      throughputSeries: [],
      repos: [],
      factories: [BASE_DETAIL.factory],
      leadBots: [],
      workingCount: 1,
      needsYouCount: 0,
      redlineCount: 0,
      totalAgents: 2,
      brainAssets: [],
    };
    const next = applyWsEnvelopeToDashboard(dashboard, {
      seq: 4,
      ts: 800,
      type: 'factory.metrics',
      payload: { factoryId: 'f1', workingCount: 3, needsYouCount: 2, redlineCount: 1 },
    });
    expect(next?.workingCount).toBe(3);
    expect(next?.needsYouCount).toBe(2);
    expect(next?.redlineCount).toBe(1);
  });
});

describe('SyncedVideoCompare & diff utilities', () => {
  it('chooses split mode when both before and after URLs exist', () => {
    expect(resolveCompareMode('/before.mp4', '/after.mp4', null)).toBe('split');
    expect(resolveCompareMode(null, null, '/proof.mp4')).toBe('single');
    expect(resolveCompareMode(null, '/after.mp4', null)).toBe('single');
  });

  it('parses unified git diff and tokenizes syntax', () => {
    const patch = [
      'diff --git a/src/app.ts b/src/app.ts',
      '--- a/src/app.ts',
      '+++ b/src/app.ts',
      '@@ -1,2 +1,2 @@',
      '-const oldName = "a";',
      '+const newName = "b";',
      ' return newName;',
    ].join('\n');

    const lines = parseUnifiedDiff(patch);
    const stats = diffStats(lines);
    expect(stats).toEqual({ added: 1, deleted: 1, files: 1 });

    const tokens = tokenizeCodeLine('const x = "hello"; // note');
    expect(tokens.some((t) => t.colorVar === 'var(--syntax-keyword)' && t.text === 'const')).toBe(true);
    expect(tokens.some((t) => t.colorVar === 'var(--syntax-string)' && t.text === '"hello"')).toBe(true);
  });
});

describe('UI UX invariants: rapid-review queue, safe shortcuts, toast policy, KPI & empty states', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('enforces max-1 toast replacement and 2.8s normal / 6s error auto-dismiss timers', () => {
    vi.useFakeTimers();
    useFactoryStore.setState({ toasts: [] });

    useFactoryStore.getState().pushToast({ tone: 'info', title: 'First' });
    expect(useFactoryStore.getState().toasts).toHaveLength(1);
    expect(useFactoryStore.getState().toasts[0].title).toBe('First');

    useFactoryStore.getState().pushToast({ tone: 'success', title: 'Second' });
    expect(useFactoryStore.getState().toasts).toHaveLength(1);
    expect(useFactoryStore.getState().toasts[0].title).toBe('Second');

    vi.advanceTimersByTime(TOAST_DURATION_MS - 10);
    expect(useFactoryStore.getState().toasts).toHaveLength(1);
    vi.advanceTimersByTime(20);
    expect(useFactoryStore.getState().toasts).toHaveLength(0);

    useFactoryStore.getState().pushToast({ tone: 'error', title: 'Error toast' });
    vi.advanceTimersByTime(TOAST_DURATION_MS + 100);
    expect(useFactoryStore.getState().toasts).toHaveLength(1);
    vi.advanceTimersByTime(TOAST_ERROR_DURATION_MS - TOAST_DURATION_MS);
    expect(useFactoryStore.getState().toasts).toHaveLength(0);
  });

  it('gates native notifications strictly to unfocused window + (redline or 0->1 transition)', () => {
    expect(shouldDispatchNativeNotification({ isFocused: true, isRedline: true, prevNeedsYou: 0 })).toBe(false);
    expect(shouldDispatchNativeNotification({ isFocused: false, isRedline: false, prevNeedsYou: 0 })).toBe(true);
    expect(shouldDispatchNativeNotification({ isFocused: false, isRedline: false, prevNeedsYou: 2 })).toBe(false);
    expect(shouldDispatchNativeNotification({ isFocused: false, isRedline: true, prevNeedsYou: 3 })).toBe(true);
  });

  it('enforces rollback rate color thresholds and >=3 merge days mini-chart threshold', () => {
    expect(getRollbackRateColor(0)).toBe('var(--color-success)');
    expect(getRollbackRateColor(12.5)).toBe('var(--color-warning)');
    expect(getRollbackRateColor(20)).toBe('var(--color-redline)');
    expect(getRollbackRateColor(45)).toBe('var(--color-redline)');

    expect(
      shouldShowMiniThroughputChart([
        { date: '2026-12-29', label: '2026-12-29', count: 1 },
        { date: '2026-12-30', label: '2026-12-30', count: 0 },
        { date: '2026-12-31', label: '2026-12-31', count: 2 },
      ]),
    ).toBe(false);

    expect(
      shouldShowMiniThroughputChart([
        { date: '2026-12-29', label: '2026-12-29', count: 1 },
        { date: '2026-12-30', label: '2026-12-30', count: 1 },
        { date: '2026-12-31', label: '2026-12-31', count: 2 },
      ]),
    ).toBe(true);
  });

  it('renders 0-project onboarding CTA and disables Board icon when 0 factories exist', () => {
    useFactoryStore.setState({
      dashboard: {
        mergedTotal: 0,
        mergedThisMonth: 0,
        rollbackRatePct: 0,
        throughputSeries: [],
        repos: [],
        factories: [],
        leadBots: [],
        workingCount: 0,
        needsYouCount: 0,
        redlineCount: 0,
        totalAgents: 0,
        brainAssets: [],
      },
      activeView: 'map',
    });

    const { getByTestId } = render(
      createElement('div', null, createElement(IconRail), createElement(FactoryMapView)),
    );

    expect(getByTestId('empty-projects-onboarding')).toBeInTheDocument();
    expect(getByTestId('empty-add-project-cta')).toBeInTheDocument();
    expect(getByTestId('rail-board')).toBeDisabled();
  });

  it('rapid-review queue builds needs_you queue and ⌘↵ approves low-risk only (strictly NO-OP on high_redline)', async () => {
    const lowCard: Card = { ...BASE_CARD, id: 'c-low', columnState: 'needs_you', riskLevel: 'low' };
    const redCard: Card = {
      ...BASE_CARD,
      id: 'c-red',
      columnState: 'needs_you',
      riskLevel: 'high_redline',
      riskReasons: ["path 'auth.ts' matches redline pattern 'auth'"],
    };

    expect(canShortcutApproveCard(lowCard)).toBe(true);
    expect(canShortcutApproveCard(redCard)).toBe(false);
    expect(canShortcutApproveCard({ ...lowCard, columnState: 'building' })).toBe(false);

    const queue = buildReviewQueue(
      'board',
      { ...BASE_DETAIL, cards: [lowCard, redCard, { ...BASE_CARD, id: 'c-merged', columnState: 'merged' }] },
      null,
      'c-low',
    );
    expect(queue).toEqual(['c-low', 'c-red']);

    const approveSpy = vi.fn().mockResolvedValue(undefined);
    const openSpy = vi.fn().mockResolvedValue(undefined);

    // 1. Redline card: ⌘↵ must strictly NO-OP
    useFactoryStore.setState({
      activeView: 'board',
      factoryDetail: { ...BASE_DETAIL, cards: [lowCard, redCard] },
      selectedCardId: 'c-red',
      cardDetail: {
        card: redCard,
        artifacts: [],
        breakerReport: null,
        diffPatch: '',
        runs: [],
        auditEvents: [],
      },
      cardLoading: false,
      approveCard: approveSpy,
      openCard: openSpy,
    });

    const { rerender } = render(createElement(ApprovalCinema));
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Enter', metaKey: true });
    });
    expect(approveSpy).not.toHaveBeenCalled();

    // 2. Low-risk card: ⌘↵ triggers approveCard(id, false)
    await act(async () => {
      useFactoryStore.setState({
        selectedCardId: 'c-low',
        cardDetail: {
          card: lowCard,
          artifacts: [],
          breakerReport: null,
          diffPatch: '',
          runs: [],
          auditEvents: [],
        },
      });
      rerender(createElement(ApprovalCinema));
    });
    await act(async () => {
      fireEvent.keyDown(window, { key: 'Enter', metaKey: true });
    });
    expect(approveSpy).toHaveBeenCalledTimes(1);
    expect(approveSpy).toHaveBeenCalledWith('c-low', false);
  });
});
