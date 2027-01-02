import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardDetailView } from '@/components/CardDetailView';
import { ComplianceSettings } from '@/components/ComplianceSettings';
import { FactoryBoardView } from '@/components/FactoryBoardView';
import { MorningBriefing } from '@/components/MorningBriefing';
import { RuleStewardView } from '@/components/RuleStewardView';
import { DecisionForkCard } from '@/components/v2/DecisionForkCard';
import {
  localizeDecisionMeta,
  localizeRuleReason,
  localizeWeaveReason,
  setActiveLocaleRef,
  type Locale,
} from '@/i18n';
import { SolFactoryApi } from '@/lib/api';
import { launchCliLogin } from '@/lib/tauri';
import {
  upsertMergeTrainBatch,
  upsertWeaveRunReport,
  useFactoryStore,
} from '@/store/factoryStore';
import type {
  Card,
  CardDetailResponse,
  DaemonConnection,
  DashboardResponse,
  DecisionForkCard as DecisionForkCardType,
  Factory,
  FactoryDetailResponse,
  HealthResponse,
  MemoryEntryV4,
  MergeTrainBatch,
  MorningBriefingResponse,
  ProxyConfig,
  Repo,
  TierPoolConfig,
  VerifierDriftReport,
  WeaveRunReport,
} from '@/types';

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

const TEST_CONN: DaemonConnection = {
  baseUrl: 'http://127.0.0.1:51234',
  wsUrl: 'ws://127.0.0.1:51234/v1/ws',
  token: 'tok-v4',
  port: 51234,
  pid: 4321,
};

const REPO_PRIVATE: Repo = {
  id: 'repo-1',
  name: 'core-app',
  rootPath: '/tmp/core-app',
  defaultBranch: 'main',
  repoKind: 'web',
  devCommand: 'pnpm dev',
  devUrl: 'http://127.0.0.1:3000',
  testCommand: 'pnpm test',
  lintCommand: 'pnpm lint',
  deliveryPolicy: { targetBranch: 'main', autoCommit: true, autoPush: false, openPr: false },
  stackFingerprint: ['typescript', 'react'],
  verifierStorageScope: 'factory_private',
  createdAt: 1000,
};

const REPO_INTEROP: Repo = {
  ...REPO_PRIVATE,
  id: 'repo-2',
  name: 'shared-sdk',
  verifierStorageScope: 'repo_interop',
};

const FACTORY: Factory = {
  id: 'fac-1',
  repoId: 'repo-1',
  name: 'Build Factory',
  preset: 'build_loop',
  leadName: 'Daifuku',
  leadAvatar: 'daifuku',
  leadRole: 'Lead',
  goal: 'Deliver verified changes',
  status: 'running',
  approvalMode: 'human_gate',
  maxConcurrency: 2,
  spec: { goal: '', roles: [], workflow: [], checks: [], limits: [], brain: [] },
  workingCount: 1,
  needsYouCount: 2,
  redlineCount: 0,
  mergedToday: 1,
  activeActivity: 'Building',
  createdAt: 1000,
};

const BASE_CARD: Card = {
  id: 'card-1',
  factoryId: 'fac-1',
  repoId: 'repo-1',
  seqNumber: 21,
  title: 'Fix checkout debounce',
  description: 'Ensure checkout button prevents duplicate submits.',
  columnState: 'needs_you',
  assignedRole: 'builder',
  worktreePath: '/tmp/wt-21',
  branchName: 'sol/card-21',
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
  mergeBatchId: 'batch-1',
  mergeTrainStatus: 'verified',
  effectiveEngine: 'codex',
  effectiveModel: 'gpt-5.3-codex',
  effectiveEffort: 'high',
  channelLabel: 'OpenAI OAuth',
  ableToFailMermaid:
    'flowchart LR\nA[Inject double click fault] --> B[Guard assertion fails]\nB --> C[Fix verified]',
  createdAt: 1000,
  updatedAt: 2000,
};

const EVICTED_CARD: Card = {
  ...BASE_CARD,
  id: 'card-2',
  seqNumber: 22,
  title: 'Refactor legacy analytics',
  mergeBatchId: 'batch-1',
  mergeTrainStatus: 'evicted',
};

const SAMPLE_BATCH: MergeTrainBatch = {
  id: 'batch-1',
  factoryId: 'fac-1',
  repoId: 'repo-1',
  sandboxMode: 'git_worktree',
  sandboxPath: '/tmp/merge-trains/batch-1',
  snapshotPath: '/tmp/snapshots/batch-1',
  targetBranch: 'main',
  status: 'partial_evicted',
  nightShift: false,
  items: [
    {
      id: 'item-1',
      batchId: 'batch-1',
      cardId: 'card-1',
      cardSeq: 21,
      cardTitle: 'Fix checkout debounce',
      orderIndex: 0,
      status: 'verified',
      repairRoundsUsed: 0,
      conflictSummary: null,
      conflictDecisionId: null,
      evictionReason: null,
      verifyReport: null,
      baseSha: '1111111',
      mergeSha: null,
      updatedAt: 2000,
    },
    {
      id: 'item-2',
      batchId: 'batch-1',
      cardId: 'card-2',
      cardSeq: 22,
      cardTitle: 'Refactor legacy analytics',
      orderIndex: 1,
      status: 'evicted',
      repairRoundsUsed: 2,
      conflictSummary: null,
      conflictDecisionId: null,
      evictionReason: 'Failed unit tests after 2 repair rounds',
      verifyReport: null,
      baseSha: '1111111',
      mergeSha: null,
      updatedAt: 2000,
    },
  ],
  verifiedCount: 1,
  evictedCount: 1,
  landedCount: 0,
  createdAt: 1500,
  updatedAt: 2000,
  landedAt: null,
};

const SAMPLE_TIER_POOLS: TierPoolConfig = {
  t1Flagship: [
    {
      engine: 'codex',
      model: 'gpt-5.3-codex',
      displayName: 'GPT-5.3 Codex',
      effort: 'xhigh',
      channelLabel: 'OpenAI CLI',
      available: true,
      primary: true,
    },
  ],
  t2Workhorse: [
    {
      engine: 'agy_acp',
      model: 'gemini-3-pro',
      displayName: 'Gemini 3 Pro',
      effort: 'high',
      channelLabel: 'Antigravity',
      available: true,
      primary: true,
    },
  ],
  t3Fast: [
    {
      engine: 'claude',
      model: 'glm-4.7-flash',
      displayName: 'GLM 4.7 Flash',
      effort: 'medium',
      channelLabel: 'cc-switch',
      available: true,
      primary: true,
    },
  ],
  singleEngineMode: false,
  activeEngineCount: 3,
  updatedAt: 3000,
};

const SAMPLE_PROXY: ProxyConfig = {
  mode: 'auto_system',
  httpProxy: 'http://127.0.0.1:7890',
  httpsProxy: 'http://127.0.0.1:7890',
  allProxy: null,
  noProxy: '127.0.0.1,localhost',
  detectedFromSystem: true,
  manualHttpProxy: null,
  manualHttpsProxy: null,
  manualAllProxy: null,
};

const SAMPLE_HEALTH: HealthResponse = {
  ok: true,
  version: '0.4.0',
  bloodVersion: '0.0.28',
  protocolVersion: '1.0',
  dataDir: '/tmp/.sol-factory',
  pid: 4321,
  uptimeMs: 1000,
  engines: [
    {
      id: 'agy_acp',
      label: 'Antigravity CLI (ACP)',
      binaryPath: '/usr/local/bin/agy',
      version: '1.2.0',
      available: true,
      authMode: 'acp_session',
      nightShiftAllowed: true,
      complianceNote: 'Official agy acp',
      authProbeStatus: 'authenticated',
    },
    {
      id: 'codex',
      label: 'OpenAI Codex CLI',
      binaryPath: '/usr/local/bin/codex',
      version: '0.45.0',
      available: true,
      authMode: 'missing',
      nightShiftAllowed: false,
      complianceNote: 'Not signed in',
      authProbeStatus: 'unauthenticated',
      loginCommand: 'codex login',
    },
    {
      id: 'claude',
      label: 'Claude Code CLI',
      binaryPath: '/usr/local/bin/claude',
      version: '1.0.50',
      available: true,
      authMode: 'cli_login',
      nightShiftAllowed: true,
      complianceNote: 'cc-switch third-party',
      authProbeStatus: 'authenticated',
      channelInfo: {
        source: 'cc_switch_third_party',
        baseUrl: 'https://open.bigmodel.cn/api/anthropic',
        isOfficialEndpoint: false,
        effectiveModel: 'glm-4.7-flash',
        modelAliases: { sonnet: 'glm-4.7-flash' },
        inferredTier: 't3_fast',
        userOverrideTier: null,
        effectiveTier: 't3_fast',
        settingsPath: '~/.claude/settings.json',
        nightShiftAllowed: true,
        note: 'Detected via cc-switch',
      },
    },
  ],
  tierPools: SAMPLE_TIER_POOLS,
  proxy: SAMPLE_PROXY,
  modelsCacheUpdatedAt: 3000,
  modelsRefreshing: false,
};

function seedLocale(locale: Locale) {
  setActiveLocaleRef(locale);
  useFactoryStore.setState({
    locale,
    conn: TEST_CONN,
    api: new SolFactoryApi(TEST_CONN),
    activeView: 'board',
    selectedFactoryId: 'fac-1',
    selectedCardId: null,
    dashboard: {
      mergedTotal: 10,
      mergedThisMonth: 4,
      rollbackRatePct: 0,
      throughputSeries: [],
      repos: [REPO_PRIVATE, REPO_INTEROP],
      factories: [FACTORY],
      leadBots: [],
      workingCount: 1,
      needsYouCount: 2,
      redlineCount: 0,
      totalAgents: 4,
      brainAssets: [],
    } as DashboardResponse,
    factoryDetail: {
      factory: FACTORY,
      repo: REPO_PRIVATE,
      cards: [BASE_CARD, EVICTED_CARD],
      activeRuns: [],
      memoryRules: [],
      leadMessages: [],
    } as FactoryDetailResponse,
    mergeTrainBatchesByFactory: {
      'fac-1': [SAMPLE_BATCH],
    },
    health: SAMPLE_HEALTH,
    tierPools: SAMPLE_TIER_POOLS,
    proxyConfig: SAMPLE_PROXY,
    specialtyPreferences: [],
    verifierSkillByRepo: {},
    verifierDriftByRepo: {},
    memoryEntries: [],
    weaveRuns: [],
    weavingMemory: false,
    probingAuth: false,
    modelsRefreshing: false,
  });
}

beforeEach(() => {
  seedLocale('en-US');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Sol Software Factory V4 Three-Pillar UI', () => {
  it('renders Merge Train badges and Needs You column-top controls in FactoryBoardView', async () => {
    const startTrainSpy = vi.fn().mockResolvedValue(SAMPLE_BATCH);
    const landTrainSpy = vi.fn().mockResolvedValue({ ...SAMPLE_BATCH, status: 'landed', landedCount: 1 });
    useFactoryStore.setState({
      startMergeTrain: startTrainSpy,
      landMergeTrainBatch: landTrainSpy,
    });

    const { getByTestId, queryByTestId, rerender } = render(<FactoryBoardView />);

    expect(getByTestId('card-merge-train-badge')).toHaveTextContent('Train Verified');
    expect(getByTestId('card-merge-train-evicted')).toHaveTextContent('Removed');

    const landBtn = getByTestId('needs-you-land-train-btn') as HTMLButtonElement;
    expect(landBtn).not.toBeDisabled();
    expect(landBtn.textContent).toContain('Batch Merge (1)');

    await act(async () => {
      fireEvent.click(landBtn);
    });
    expect(landTrainSpy).toHaveBeenCalledWith('batch-1');

    const runBtn = getByTestId('needs-you-run-train-btn');
    await act(async () => {
      fireEvent.click(runBtn);
    });
    expect(startTrainSpy).toHaveBeenCalledWith('fac-1');

    // Single card without a landable batch hides merge train controls to reduce clutter
    act(() => {
      useFactoryStore.setState({
        mergeTrainBatchesByFactory: {
          'fac-1': [{ ...SAMPLE_BATCH, status: 'failed', verifiedCount: 0 }],
        },
        factoryDetail: {
          factory: FACTORY,
          repo: REPO_PRIVATE,
          cards: [{ ...BASE_CARD, mergeTrainStatus: 'queued' }],
          activeRuns: [],
          memoryRules: [],
          leadMessages: [],
        },
      });
    });
    rerender(<FactoryBoardView />);
    expect(queryByTestId('needs-you-land-train-btn')).toBeNull();

    // When 2+ cards wait in Needs You with no verified items, Land Verified Train is visible and disabled
    act(() => {
      useFactoryStore.setState({
        factoryDetail: {
          factory: FACTORY,
          repo: REPO_PRIVATE,
          cards: [
            { ...BASE_CARD, mergeTrainStatus: 'queued' },
            { ...BASE_CARD, id: 'card-2', title: 'Second queued card', mergeTrainStatus: 'queued' },
          ],
          activeRuns: [],
          memoryRules: [],
          leadMessages: [],
        },
      });
    });
    rerender(<FactoryBoardView />);
    expect(getByTestId('needs-you-land-train-btn')).toBeDisabled();
  });

  it('renders DecisionForkCard for merge_intent_conflict cleanly in both zh-CN and en-US', () => {
    const onResolve = vi.fn();
    const conflictDecision: DecisionForkCardType = {
      id: 'dec-merge-1',
      factoryId: 'fac-1',
      cardId: 'card-1',
      kind: 'merge_intent_conflict',
      title: 'Conflicting timeout semantics between #21 and #22',
      titleZh: '卡片 #21 与 #22 的超时语义存在冲突',
      summary: 'Card #21 keeps 3s retry while #22 disables retry on 429.',
      summaryZh: '卡片 #21 保留 3 秒重试，卡片 #22 在 429 时直接禁用重试。',
      blastRadius: 'Checkout retry middleware',
      sunkCostRisk: 'Picking one requires re-verifying the other',
      options: [
        {
          id: 'option_a',
          label: 'Keep #21 backoff policy',
          labelZh: '保留 #21 退避重试策略',
          summary: 'Apply #21 semantics and adapt #22.',
          summaryZh: '采用 #21 语义并适配 #22。',
          blastRadius: 'Single module',
          sunkCostImpact: 'Low',
          actionKind: 'refactor_within_boundary',
        },
        {
          id: 'option_b',
          label: 'Prefer #22 fail-fast on 429',
          labelZh: '采用 #22 的 429 快速失败策略',
          summary: 'Evict retry on rate limits.',
          summaryZh: '限流时不再重试。',
          blastRadius: 'Checkout + API client',
          sunkCostImpact: 'Medium',
          actionKind: 'approve_boundary_override',
        },
      ],
      status: 'pending',
      chosenOptionId: null,
      resolvedAt: null,
      createdAt: Date.now(),
    };

    const { getByTestId, rerender } = render(
      <DecisionForkCard decision={conflictDecision} onResolve={onResolve} />,
    );
    expect(getByTestId('decision-kind-merge-intent-conflict')).toHaveTextContent(
      'Batch Merge Conflict',
    );
    fireEvent.click(getByTestId('decision-option-option_a'));
    expect(onResolve).toHaveBeenCalledWith('dec-merge-1', 'option_a');

    act(() => {
      setActiveLocaleRef('zh-CN');
      useFactoryStore.setState({ locale: 'zh-CN' });
    });
    rerender(<DecisionForkCard decision={conflictDecision} onResolve={onResolve} />);
    expect(getByTestId('decision-kind-merge-intent-conflict')).toHaveTextContent('批量合并冲突');
  });

  it('renders Able-to-fail Mermaid counterexample diagram and effective engine/model/effort/channel badge in CardDetailView', () => {
    const detail: CardDetailResponse = {
      card: BASE_CARD,
      artifacts: [],
      breakerReport: null,
      diffPatch: '',
      runs: [],
      auditEvents: [],
    };
    useFactoryStore.setState({
      selectedCardId: BASE_CARD.id,
      cardDetail: detail,
    });

    const { getByTestId } = render(<CardDetailView />);
    const routeBadge = getByTestId('card-effective-route-badge');
    expect(routeBadge).toHaveTextContent('OpenAI Codex CLI');
    expect(routeBadge).toHaveTextContent('gpt-5.3-codex');
    expect(routeBadge).toHaveTextContent('High');
    expect(routeBadge).toHaveTextContent('OpenAI OAuth');

    const diagramSection = getByTestId('able-to-fail-mermaid-section');
    expect(within(diagramSection).getByTestId('plain-flow-diagram')).toBeInTheDocument();
  });

  it('renders RuleStewardView scope filter pills, Weave Memory CTA, 3-bucket summary, Undo, L0 cap indicator, and L0 replacement selector', async () => {
    const weaveSpy = vi.fn().mockResolvedValue(null);
    const undoSpy = vi.fn().mockResolvedValue(null);
    const decideSpy = vi.fn().mockResolvedValue(null);

    const l0Entries: MemoryEntryV4[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `l0-${idx + 1}`,
      scope: 'l0_global',
      stackTag: null,
      repoId: null,
      canonicalEn: `Global floor rule ${idx + 1}`,
      displayZh: `全局底线规则 ${idx + 1}`,
      sourceRuleIds: [`r-${idx}`],
      verifiedRepoIds: ['repo-1', 'repo-2'],
      status: 'active',
      storagePath: '~/.sol-factory/memory/l0-global.md',
      createdAt: 1000 + idx,
      updatedAt: 1000 + idx,
    }));

    const stackEntry: MemoryEntryV4 = {
      id: 'l1-ts-1',
      scope: 'l1_stack',
      stackTag: 'typescript',
      repoId: null,
      canonicalEn: 'Run tsc --noEmit before committing UI changes.',
      displayZh: '提交前端改动前必须执行类型检查。',
      sourceRuleIds: ['r-ts'],
      verifiedRepoIds: ['repo-1', 'repo-2'],
      status: 'active',
      storagePath: '~/.sol-factory/memory/stacks/typescript.md',
      createdAt: 2000,
      updatedAt: 2000,
    };

    const weaveReport: WeaveRunReport = {
      id: 'weave-1',
      trigger: 'manual',
      startedAt: 4000,
      completedAt: 4500,
      scannedRules: 18,
      scannedGitRepos: 3,
      filteredRevertedCount: 2,
      autoApplyCount: 3,
      requireApprovalCount: 1,
      noOpCount: 5,
      l0CountAfter: 12,
      l0MaxCap: 12,
      snapshotPath: '~/.sol-factory/memory/snapshots/weave-1',
      reverted: false,
      items: [
        {
          id: 'w-item-l0',
          bucket: 'require_approval',
          actionKind: 'promote_l0_global',
          targetScope: 'l0_global',
          stackTag: null,
          repoId: null,
          canonicalEn: 'Never ship silent fallbacks without explicit sign-off.',
          displayZh: '未经确认绝不静默降级。',
          reason: 'Verified across 3 independent repositories.',
          sourceRuleIds: ['r-a', 'r-b'],
          verifiedRepoIds: ['repo-1', 'repo-2', 'repo-3'],
          conflictWithId: null,
          replaceCandidates: [l0Entries[0], l0Entries[1]],
          revertedCommitEvidence: null,
          applied: false,
          approved: null,
          chosenReplaceId: null,
        },
      ],
      briefingLineZh: '自动整理 3 条经验，1 条待确认晋升全局底线。',
      briefingLineEn: 'Auto-wove 3 lessons; 1 global floor promotion awaits approval.',
    };

    useFactoryStore.setState({
      memoryEntries: [...l0Entries, stackEntry],
      weaveRuns: [weaveReport],
      runMemoryWeave: weaveSpy,
      undoWeaveRun: undoSpy,
      decideWeaveItem: decideSpy,
    });

    const restoreSpy = vi.fn().mockResolvedValue(undefined);
    useFactoryStore.setState({
      lastIgnoredRuleId: 'rule-ign-1',
      restoreRule: restoreSpy,
    });
    const { getByTestId, queryByTestId } = render(<RuleStewardView />);

    expect(getByTestId('l0-quota-indicator')).toHaveTextContent('12 / 12');
    expect(getByTestId('weave-bucket-auto')).toHaveTextContent('3');
    expect(getByTestId('weave-bucket-approval')).toHaveTextContent('1');
    expect(getByTestId('weave-bucket-noop')).toHaveTextContent('5');

    // Manual rule-cleanup buttons are removed (background daemon handles auto-weaving)
    expect(queryByTestId('weave-memory-btn')).toBeNull();
    expect(queryByTestId('prose-fat-audit-bar')).toBeNull();
    expect(weaveSpy).not.toHaveBeenCalled();

    // Ignore undo strip restores the last ignored rule back to pending
    await act(async () => {
      fireEvent.click(getByTestId('rule-ignore-undo-btn'));
    });
    expect(restoreSpy).toHaveBeenCalledWith('rule-ign-1');

    // Trigger 1-click Undo
    await act(async () => {
      fireEvent.click(getByTestId('weave-run-undo-btn'));
    });
    expect(undoSpy).toHaveBeenCalledWith('weave-1');

    // Select replacement candidate on L0 promotion approval card and approve
    const replaceSelect = getByTestId('l0-replace-select-w-item-l0') as HTMLSelectElement;
    fireEvent.change(replaceSelect, { target: { value: 'l0-2' } });
    await act(async () => {
      fireEvent.click(getByTestId('weave-item-approve-w-item-l0'));
    });
    expect(decideSpy).toHaveBeenCalledWith('weave-1', 'w-item-l0', {
      approve: true,
      replaceEntryId: 'l0-2',
    });

    // Switch scope pills: Tech Stack and Global Floor
    fireEvent.click(getByTestId('memory-scope-pill-l1_stack'));
    expect(getByTestId('memory-scope-list-l1_stack')).toHaveTextContent('typescript');

    fireEvent.click(getByTestId('memory-scope-pill-l0_global'));
    expect(getByTestId('memory-scope-list-l0_global')).toHaveTextContent('Global floor rule 1');
  });

  it('renders MorningBriefing 1-line Auto-Weave summary with Undo and Night Shift Merge Train landed snapshot', async () => {
    const undoWeaveSpy = vi.fn().mockResolvedValue(null);
    const rollbackBatchSpy = vi.fn().mockResolvedValue(null);

    const briefing: MorningBriefingResponse = {
      autoMerged: [],
      pendingRedlines: [],
      pendingRules: [],
      rejectedNoiseCount: 0,
      memoryWeaveAutoSummary: {
        runId: 'weave-auto-9',
        autoApplyCount: 2,
        retiredCount: 1,
        promotedL1Count: 1,
        dedupedCount: 0,
        canUndo: true,
        reverted: false,
        lineZh: '昨晚自动整理 2 条记忆（提炼 1 条技术栈，退役 1 条已固化规范）。',
        lineEn: 'Auto-wove 2 lessons overnight (1 promoted to Tech Stack, 1 retired).',
        completedAt: Date.now() - 60_000,
      },
      mergeTrainLandedBatches: [
        {
          ...SAMPLE_BATCH,
          id: 'batch-night-1',
          status: 'landed',
          nightShift: true,
          landedCount: 2,
          evictedCount: 0,
          landedAt: Date.now() - 30_000,
        },
      ],
      generatedAt: Date.now(),
    };

    useFactoryStore.setState({
      briefing,
      undoWeaveRun: undoWeaveSpy,
      rollbackMergeTrainBatch: rollbackBatchSpy,
    });

    const { getByTestId } = render(<MorningBriefing />);

    expect(getByTestId('briefing-auto-weave-summary')).toHaveTextContent(
      'Auto-wove 2 lessons overnight',
    );
    await act(async () => {
      fireEvent.click(getByTestId('briefing-weave-undo-btn'));
    });
    expect(undoWeaveSpy).toHaveBeenCalledWith('weave-auto-9');

    expect(getByTestId('briefing-merge-train-landed')).toHaveTextContent('2 landed');
    await act(async () => {
      fireEvent.click(getByTestId('briefing-batch-rollback-batch-night-1'));
    });
    expect(rollbackBatchSpy).toHaveBeenCalledWith('batch-night-1');
  });

  it('renders ComplianceSettings ultra-restrained 3 tier cards, cc-switch/auth probe + login CTA, proxy card, collapsed specialty prefs, and project verifier scope/export/drift', async () => {
    const loginSpy = vi.fn().mockResolvedValue(undefined);
    const saveProxySpy = vi.fn().mockResolvedValue(SAMPLE_PROXY);
    const saveTierSpy = vi.fn().mockResolvedValue(null);
    const exportSpy = vi.fn().mockResolvedValue(null);
    const driftReport: VerifierDriftReport = {
      repoId: 'repo-1',
      driftKind: 'doc_drift',
      storageScope: 'factory_private',
      skillDir: '~/.sol-factory/projects/repo-1/verify-core-app',
      summary: 'Route /checkout renamed to /cart in app.',
      evidenceCommand: 'verify-core-app doctor',
      evidenceOutput: '404 /checkout',
      recommendedAction: 'Update Drive route in verify skill.',
      checkedAt: Date.now(),
    };
    const driftSpy = vi.fn().mockImplementation(async () => {
      useFactoryStore.setState((s) => ({
        verifierDriftByRepo: { ...s.verifierDriftByRepo, 'repo-1': driftReport },
      }));
      return driftReport;
    });

    useFactoryStore.setState({
      launchEngineCliLogin: loginSpy,
      saveProxyConfig: saveProxySpy,
      saveClaudeChannelTier: saveTierSpy,
      exportVerifierSkill: exportSpy,
      classifyVerifierDrift: driftSpy,
    });

    const { getByTestId, queryByTestId } = render(<ComplianceSettings />);

    // General tab: verifier storage scope badge, Export to Repo (only for factory_private), and Check Drift
    expect(getByTestId('verifier-scope-badge-repo-1')).toHaveTextContent('Local Only');
    expect(getByTestId('verifier-scope-badge-repo-2')).toHaveTextContent('Save in Repo');
    expect(getByTestId('verifier-export-btn-repo-1')).toBeInTheDocument();
    expect(queryByTestId('verifier-export-btn-repo-2')).toBeNull();

    await act(async () => {
      fireEvent.click(getByTestId('verifier-export-btn-repo-1'));
    });
    expect(exportSpy).toHaveBeenCalledWith('repo-1');

    await act(async () => {
      fireEvent.click(getByTestId('verifier-drift-btn-repo-1'));
    });
    expect(driftSpy).toHaveBeenCalledWith('repo-1');
    expect(getByTestId('verifier-drift-result-repo-1')).toHaveTextContent('Doc Drift');

    // Switch to Engines tab
    fireEvent.click(getByTestId('settings-tab-engines'));

    // Strictly 3 clean tier cards
    const tierGrid = getByTestId('tier-cards-grid');
    expect(tierGrid.children).toHaveLength(3);
    expect(getByTestId('tier-card-t1_flagship')).toHaveTextContent('High');
    expect(getByTestId('tier-card-t2_workhorse')).toHaveTextContent('Standard');
    expect(getByTestId('tier-card-t3_fast')).toHaveTextContent('Fast');

    // Real cc-switch channel & login probe + 1-click Login in Terminal for unauthenticated codex
    expect(getByTestId('engine-channel-info-claude')).toHaveTextContent('cc-switch Third-Party');
    expect(getByTestId('engine-channel-info-claude')).toHaveTextContent('glm-4.7-flash');
    expect(queryByTestId('engine-login-btn-agy')).toBeNull();
    await act(async () => {
      fireEvent.click(getByTestId('engine-login-btn-codex'));
    });
    expect(loginSpy).toHaveBeenCalledWith('codex');

    // macOS proxy card mode switch & save
    fireEvent.click(getByTestId('proxy-mode-direct'));
    await act(async () => {
      fireEvent.click(getByTestId('proxy-save-btn'));
    });
    expect(saveProxySpy).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'direct' }),
    );

    // Task Specialty Preferences collapsed by default, expands with Claude channel tier override
    expect(queryByTestId('specialty-prefs-content')).toBeNull();
    fireEvent.click(getByTestId('specialty-prefs-toggle'));
    expect(getByTestId('specialty-prefs-content')).toBeInTheDocument();

    fireEvent.change(getByTestId('claude-channel-tier-select'), {
      target: { value: 't2_workhorse' },
    });
    expect(saveTierSpy).toHaveBeenCalledWith('t2_workhorse');
  });

  it('calls V4 REST endpoints with exact contracts/daemon-api.md Section 2.6 paths and methods', async () => {
    const okJson = (body: unknown) =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(okJson(SAMPLE_BATCH))
      .mockResolvedValueOnce(okJson([SAMPLE_BATCH]))
      .mockResolvedValueOnce(okJson(SAMPLE_BATCH))
      .mockResolvedValueOnce(okJson(SAMPLE_BATCH))
      .mockResolvedValueOnce(okJson(SAMPLE_BATCH))
      .mockResolvedValueOnce(okJson(SAMPLE_BATCH))
      .mockResolvedValueOnce(okJson({ repoId: 'repo-1', exists: true, featureMapFiles: [], missingSections: [] }))
      .mockResolvedValueOnce(okJson({ repoId: 'repo-1', driftKind: 'clean' }))
      .mockResolvedValueOnce(okJson([]))
      .mockResolvedValueOnce(okJson([]))
      .mockResolvedValueOnce(okJson({ id: 'w1' }))
      .mockResolvedValueOnce(okJson({ id: 'w1', reverted: true }))
      .mockResolvedValueOnce(okJson({ id: 'w1' }))
      .mockResolvedValueOnce(okJson(null))
      .mockResolvedValueOnce(okJson({ repoId: 'repo-1', stackFingerprint: [], verifierStorageScope: 'factory_private' }))
      .mockResolvedValueOnce(okJson({ engines: [], tierPools: SAMPLE_TIER_POOLS, proxy: SAMPLE_PROXY, modelsCacheUpdatedAt: null, modelsRefreshing: false }))
      .mockResolvedValueOnce(okJson({ started: true, modelsCacheUpdatedAt: null, modelsRefreshing: true }))
      .mockResolvedValueOnce(okJson({ engines: [] }))
      .mockResolvedValueOnce(okJson({ preferences: [] }))
      .mockResolvedValueOnce(okJson({ source: 'cc_switch_third_party' }))
      .mockResolvedValueOnce(okJson(SAMPLE_PROXY))
      .mockResolvedValueOnce(okJson({ engine: 'codex', model: 'gpt-5.3-codex', effort: 'high' }));

    const api = new SolFactoryApi(TEST_CONN);
    await api.startMergeTrain('fac-1');
    await api.listMergeTrainBatches('fac-1');
    await api.getMergeTrainBatch('batch-1');
    await api.landMergeTrainBatch('batch-1');
    await api.rollbackMergeTrainBatch('batch-1');
    await api.resolveMergeTrainConflict('batch-1', 'item-1', { optionId: 'option_a' });
    await api.exportVerifierSkill('repo-1');
    await api.classifyVerifierDrift('repo-1');
    await api.listMemoryEntries({ scope: 'l0_global' });
    await api.listWeaveRuns();
    await api.runMemoryWeave({ trigger: 'manual' });
    await api.undoWeaveRun('w1');
    await api.decideWeaveItem('w1', 'it1', { approve: true, replaceEntryId: 'l0-1' });
    await api.getMemoryBriefingSummary();
    await api.getRepoStackFingerprint('repo-1');
    await api.getEnginesDiscovery();
    await api.refreshEngineModels();
    await api.probeEngineAuth();
    await api.putSpecialtyRouting({ preferences: [] });
    await api.putClaudeChannelTier({ overrideTier: 't2_workhorse' });
    await api.putProxyConfig({ mode: 'direct' });
    await api.resolveEngineRoute({ tier: 't1_flagship' });

    const calls = fetchSpy.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`);
    expect(calls).toEqual([
      'POST http://127.0.0.1:51234/v1/factories/fac-1/merge-train/start',
      'GET http://127.0.0.1:51234/v1/factories/fac-1/merge-train',
      'GET http://127.0.0.1:51234/v1/merge-train/batch-1',
      'POST http://127.0.0.1:51234/v1/merge-train/batch-1/land',
      'POST http://127.0.0.1:51234/v1/merge-train/batch-1/rollback',
      'POST http://127.0.0.1:51234/v1/merge-train/batch-1/items/item-1/resolve-conflict',
      'POST http://127.0.0.1:51234/v1/repos/repo-1/verifier-skill/export',
      'POST http://127.0.0.1:51234/v1/repos/repo-1/verifier-skill/classify-drift',
      'GET http://127.0.0.1:51234/v1/memory/entries?scope=l0_global',
      'GET http://127.0.0.1:51234/v1/memory/weave-runs',
      'POST http://127.0.0.1:51234/v1/memory/weave',
      'POST http://127.0.0.1:51234/v1/memory/weave-runs/w1/undo',
      'POST http://127.0.0.1:51234/v1/memory/weave-runs/w1/items/it1/decide',
      'GET http://127.0.0.1:51234/v1/memory/briefing-summary',
      'GET http://127.0.0.1:51234/v1/repos/repo-1/stack-fingerprint',
      'GET http://127.0.0.1:51234/v1/engines/discovery',
      'POST http://127.0.0.1:51234/v1/engines/refresh-models',
      'POST http://127.0.0.1:51234/v1/engines/probe-auth',
      'PUT http://127.0.0.1:51234/v1/settings/specialty-routing',
      'PUT http://127.0.0.1:51234/v1/settings/claude-channel-tier',
      'PUT http://127.0.0.1:51234/v1/settings/proxy',
      'POST http://127.0.0.1:51234/v1/engines/resolve-route',
    ]);
  });

  it('upserts Merge Train batches and Weave runs immutably and fail-fast guards launchCliLogin outside Tauri', async () => {
    const updatedBatch: MergeTrainBatch = { ...SAMPLE_BATCH, status: 'landed', landedCount: 1 };
    const batchesAfterInsert = upsertMergeTrainBatch([], SAMPLE_BATCH);
    expect(batchesAfterInsert).toHaveLength(1);
    const batchesAfterUpdate = upsertMergeTrainBatch(batchesAfterInsert, updatedBatch);
    expect(batchesAfterUpdate).toHaveLength(1);
    expect(batchesAfterUpdate[0].status).toBe('landed');

    const weave1: WeaveRunReport = {
      id: 'w-1',
      trigger: 'manual',
      startedAt: 1,
      completedAt: 2,
      scannedRules: 4,
      scannedGitRepos: 2,
      filteredRevertedCount: 0,
      autoApplyCount: 1,
      requireApprovalCount: 0,
      noOpCount: 3,
      l0CountAfter: 1,
      l0MaxCap: 12,
      snapshotPath: '/tmp/w-1',
      reverted: false,
      items: [],
      briefingLineZh: '整理 1 条',
      briefingLineEn: 'Wove 1 lesson',
    };
    const runs1 = upsertWeaveRunReport([], weave1);
    const runs2 = upsertWeaveRunReport(runs1, { ...weave1, reverted: true });
    expect(runs2).toHaveLength(1);
    expect(runs2[0].reverted).toBe(true);

    // Outside Tauri runtime, launchCliLogin must fail fast with a localized error
    await expect(launchCliLogin('codex')).rejects.toThrow(/macOS/);
  });

  it('localizes V4 weave, safety-floor, and DecisionFork meta prose cleanly in zh-CN', () => {
    expect(
      localizeWeaveReason(
        'zh-CN',
        'First-time export of factory-private project rule into a clean business repository requires explicit approval',
        'export_private_asset',
      ),
    ).toBe('首次将本地项目规则写入业务仓库前，需要你确认。');
    expect(
      localizeRuleReason(
        'zh-CN',
        'Safety floor rejection: rule attempts to permit force-push (push --force)',
      ),
    ).toContain('安全底线拦截');
    expect(localizeDecisionMeta('zh-CN', 'No code deleted; requires explicit human direction')).toBe(
      '不删除代码，等待确认',
    );
    expect(
      localizeDecisionMeta(
        'zh-CN',
        'Conflicted files: auth.py (Protected/Redline boundary touched | Contradicting product intent)',
      ),
    ).toBe('冲突文件：auth.py（触碰受保护/红线边界 | 核心产品意图冲突）');
    expect(
      localizeDecisionMeta(
        'zh-CN',
        'Overriding protected contracts can break live callers, require coordinated schema/API rollback, or force rework across dependent modules.',
      ),
    ).toContain('强行覆盖受保护契约');
    expect(
      localizeDecisionMeta(
        'zh-CN',
        'Minimal: protects checkout-ui from wasted full-scale rework.',
      ),
    ).toBe('极小：保护 checkout-ui，避免盲目全量返工。');
    expect(
      localizeDecisionMeta(
        'zh-CN',
        'High if hypothesis fails: may require reworking checkout-ui.',
      ),
    ).toBe('若假设不成立则风险高：可能需要返工 checkout-ui。');
  });
});
