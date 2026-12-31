import { describe, expect, it } from 'vitest';
import {
  applyWsEnvelopeToDashboard,
  applyWsEnvelopeToFactoryDetail,
  moveCardInList,
  upsertCardInList,
} from '@/store/factoryStore';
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
