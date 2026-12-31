import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AddRepoModal } from '@/components/AddRepoModal';
import { ApprovalCinema } from '@/components/ApprovalCinema';
import { CardDetailView } from '@/components/CardDetailView';
import { CommandPalette } from '@/components/CommandPalette';
import { ComplianceSettings } from '@/components/ComplianceSettings';
import { ConnectionScreen } from '@/components/ConnectionScreen';
import { FactoryBoardView } from '@/components/FactoryBoardView';
import { FactoryMapView } from '@/components/FactoryMapView';
import { IconRail } from '@/components/IconRail';
import { LeadChatView } from '@/components/LeadChatView';
import { MorningBriefing } from '@/components/MorningBriefing';
import { NewFactoryModal } from '@/components/NewFactoryModal';
import { RuleStewardView } from '@/components/RuleStewardView';
import { ThemeStudioModal } from '@/components/ThemeStudioModal';
import { ToastStack } from '@/components/ToastStack';
import { TopBar } from '@/components/TopBar';
import { setActiveLocaleRef, type Locale } from '@/i18n';
import { SolFactoryApi } from '@/lib/api';
import { DEFAULT_OBSIDIAN_THEME } from '@/lib/theme';
import { useFactoryStore } from '@/store/factoryStore';
import type {
  Card,
  CardDetailResponse,
  DashboardResponse,
  Factory,
  FactoryDetailResponse,
  HealthResponse,
  MemoryRule,
  MorningBriefingResponse,
  Repo,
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

const ZH_ALLOWED_LATIN = new Set([
  'Sol',
  'Software',
  'Factory',
  'Antigravity',
  'OpenAI',
  'Codex',
  'Claude',
  'Code',
  'ZCode',
  'CLI',
  'ACP',
  'JSON',
  'RPC',
  'API',
  'Key',
  'PTY',
  'WCAG',
  'AA',
  'Git',
  'PR',
  'Diff',
  'Lint',
  'Web',
  'URL',
  'Esc',
  'GH',
  'GitHub',
  'macOS',
  'Keychain',
  'APFS',
  'Bot',
  'UI',
  'DOM',
  'HTTP',
  'SSH',
  'English',
  'Daifuku',
  'Crumb',
  'Matcha',
  'Gyoza',
  'Katsu',
  'ANTHROPIC',
  'OPENAI',
  'AGENTS',
  'md',
  'sol',
  'factory',
  'daemon',
  'blood',
  'pid',
  'stdin',
  'agy',
  'headless',
  'acp',
  'codex',
  'claude',
  'zcode',
  'stdio',
  'process',
  'per',
  'session',
  'output',
  'format',
  'stream',
  'json',
  'exec',
  'cd',
  'worktree',
  'review',
  'max',
  'budget',
  'usd',
  'app',
  'server',
  'prompt',
  'cwd',
  'git',
  'init',
  'push',
  'force',
  'obsidian',
  'forge',
  'dark',
  'daylight',
  'studio',
  'light',
  'theme',
  'themes',
  'pnpm',
  'dev',
  'test',
  'lint',
  'main',
  'Users',
  'you',
  'workspace',
  'my',
  'src',
  'auth',
  'ts',
  'billing',
  'notes',
  'tmp',
  'out',
  'txt',
  'abc',
  'def',
  'KB',
  'MB',
  'ms',
  'btn',
  'button',
  'px',
  'const',
  'return',
  'ok',
  'v',
  'j',
  'k',
  'SQLite',
  'GET',
  'Anthropic',
  'diff',
  'sub',
  'web',
  'cc',
  'switch',
  'HTTPS',
  'GPT',
  'GLM',
  'Pro',
  'Flash',
  'TypeScript',
  'typescript',
  'React',
  'react',
]);

const SAMPLE_REPO: Repo = {
  id: 'repo-1',
  name: '核心应用',
  rootPath: '/Users/you/workspace/my-app',
  defaultBranch: 'main',
  repoKind: 'web',
  workspaceKind: 'mixed_workspace',
  extraDirs: ['/Users/you/workspace/shared'],
  devCommand: 'pnpm dev',
  devUrl: 'http://127.0.0.1:3000',
  testCommand: 'pnpm test',
  lintCommand: 'pnpm lint',
  deliveryPolicy: { targetBranch: 'main', autoCommit: true, autoPush: false, openPr: false },
  createdAt: 1000,
};

const SAMPLE_FACTORY: Factory = {
  id: 'fac-1',
  repoId: 'repo-1',
  name: '主构建工厂',
  preset: 'build_loop',
  leadName: 'Daifuku',
  leadAvatar: 'daifuku',
  leadRole: 'Lead',
  goal: '修复结账页布局问题',
  status: 'running',
  approvalMode: 'human_gate',
  maxConcurrency: 2,
  spec: {
    goal: 'Build, prove, and safely merge scoped software changes',
    roles: [
      {
        roleName: 'Lead',
        engine: 'agy_acp',
        model: 'gemini-2.5-pro',
        effort: 'high',
        readOnly: false,
        responsibility: '',
      },
      {
        roleName: 'Builder',
        engine: 'codex',
        model: 'codex-default',
        effort: 'high',
        readOnly: false,
        responsibility: '',
      },
      {
        roleName: 'Prover',
        engine: 'agy_headless',
        model: 'gemini-2.5-flash',
        effort: 'medium',
        readOnly: true,
        responsibility: '',
      },
      {
        roleName: 'Gatekeeper',
        engine: 'claude',
        model: 'claude-sonnet-4-20250514',
        effort: 'high',
        readOnly: true,
        responsibility: '',
      },
    ],
    workflow: ['1. Intake splits tasks into Planned cards'],
    checks: ['Deterministic static redline diff scan'],
    limits: ['Hard ban on git push --force'],
    brain: ['AGENTS.md project conventions'],
  },
  workingCount: 1,
  needsYouCount: 1,
  redlineCount: 1,
  mergedToday: 2,
  activeActivity: 'Monitoring worktrees & proof queue',
  createdAt: 1000,
};

const SAMPLE_CARD: Card = {
  id: 'card-1',
  factoryId: 'fac-1',
  repoId: 'repo-1',
  seqNumber: 7,
  title: '修复认证跳转',
  description: '',
  columnState: 'needs_you',
  assignedRole: 'builder',
  worktreePath: '/tmp/wt',
  branchName: 'sol/card-7',
  externalChanges: [
    {
      targetPath: '/tmp/out.txt',
      stagedPath: '/tmp/staged',
      op: 'create',
      sensitive: false,
      existsAtTarget: false,
      reasonCode: null,
    },
  ],
  subRepoCommits: [
    {
      relPath: 'sub-web',
      rootPath: '/Users/you/workspace/my-app/sub-web',
      targetBranch: 'main',
      baseSha: 'abc1234',
      mergeSha: 'def5678',
    },
  ],
  riskLevel: 'high_redline',
  riskReasons: [
    "path 'src/auth.ts' matches redline pattern 'auth'",
    'changed file count (20) exceeds limit (15)',
    'sandbox_git_init:sub-web/.git',
  ],
  retryCount: 0,
  baseSha: 'abc1234',
  mergeSha: null,
  prUrl: null,
  gatekeeperStatus: 'RISK',
  gatekeeperNotes:
    "Independent Gatekeeper (claude): High-Redline detected (path 'src/auth.ts' matches redline pattern 'auth'). Explicit single-card human approval required.",
  explicitHumanApproved: false,
  reverted: false,
  rigorTier: 'standard',
  effectiveRigorTier: 'rigorous',
  rigorAutoEscalated: true,
  rigorEscalationReason: '涉及认证路径',
  reproStatus: 'after_passed',
  arenaEnabled: false,
  formalVerifyEnabled: false,
  requiresUserLock: true,
  lockedByUserAt: null,
  evidenceReport: {
    oneSafetyFact: '全部认证跳转测试与安全扫描均已通过',
    proofLevel: 'L4',
    confirmedDefects: [],
    filteredNitpickCount: 3,
    reproBeforeCommand: 'pnpm test',
    reproBeforeExitCode: 1,
    reproAfterExitCode: 0,
    rolledBackHypotheses: [],
    deslopStatus: 'passed',
    noCommentsStatus: 'passed',
    architectSketch: null,
    blastRadiusSummary: '仅影响登录跳转流程',
    generatedAt: Date.now() - 15_000,
  },
  createdAt: Date.now() - 60_000,
  updatedAt: Date.now() - 30_000,
};

const SAMPLE_RULE: MemoryRule = {
  id: 'rule-1',
  repoId: 'repo-1',
  factoryId: 'fac-1',
  sourceCardId: 'card-1',
  ruleText: '提交前执行类型检查',
  targetFile: 'AGENTS.md',
  verdict: 'NEEDS_YOU',
  reason: 'Rule touches high-impact security, schema, payment, or architecture policy and requires human approval',
  status: 'pending',
  appliedPatch: null,
  createdAt: Date.now() - 60_000,
};

const SAMPLE_DASHBOARD: DashboardResponse = {
  mergedTotal: 12,
  mergedThisMonth: 8,
  rollbackRatePct: 0,
  throughputSeries: [
    { date: '2026-12-28', label: '2026-12-28', count: 2 },
    { date: '2026-12-29', label: '2026-12-29', count: 3 },
    { date: '2026-12-30', label: '2026-12-30', count: 1 },
    { date: '2026-12-31', label: '2026-12-31', count: 2 },
  ],
  repos: [SAMPLE_REPO],
  factories: [SAMPLE_FACTORY],
  leadBots: [],
  workingCount: 1,
  needsYouCount: 1,
  redlineCount: 1,
  totalAgents: 4,
  brainAssets: [],
};

const SAMPLE_HEALTH: HealthResponse = {
  ok: true,
  version: '0.1.0',
  bloodVersion: '0.0.28',
  protocolVersion: '1.0',
  dataDir: '/tmp',
  pid: 1234,
  uptimeMs: 5000,
  engines: [
    {
      id: 'agy_acp',
      label: 'Antigravity CLI (ACP)',
      binaryPath: '/usr/local/bin/agy',
      version: '1.0.0',
      available: true,
      authMode: 'acp_session',
      nightShiftAllowed: true,
      complianceNote: 'Official unmodified agy acp',
      complianceCode: 'agy_acp_protocol',
    },
    {
      id: 'agy_headless',
      label: 'Antigravity CLI (Headless)',
      binaryPath: '/usr/local/bin/agy',
      version: '1.0.0',
      available: true,
      authMode: 'cli_login',
      nightShiftAllowed: true,
      complianceNote: 'Official unmodified agy headless',
      complianceCode: 'agy_headless_protocol',
    },
    {
      id: 'claude',
      label: 'Claude Code CLI',
      binaryPath: '/usr/local/bin/claude',
      version: '1.0.0',
      available: true,
      authMode: 'cli_login',
      nightShiftAllowed: false,
      complianceNote: 'Consumer CLI login detected',
      complianceCode: 'claude_consumer_blocked',
    },
  ],
};

const SAMPLE_FACTORY_DETAIL: FactoryDetailResponse = {
  factory: SAMPLE_FACTORY,
  repo: SAMPLE_REPO,
  cards: [SAMPLE_CARD],
  activeRuns: [],
  memoryRules: [SAMPLE_RULE],
  leadMessages: [
    { id: 'm1', factoryId: 'fac-1', role: 'lead', text: '正在处理队列任务', ts: Date.now() - 10_000 },
  ],
};

const SAMPLE_CARD_DETAIL: CardDetailResponse = {
  card: SAMPLE_CARD,
  artifacts: [
    {
      id: 'art-1',
      cardId: 'card-1',
      runId: 'run-1',
      kind: 'breaker_json',
      filePath: '/tmp/breaker.json',
      mimeType: 'application/json',
      byteSize: 2048,
      durationMs: null,
      gatekeeperStatus: 'RISK',
      gatekeeperNotes: null,
      streamUrl: '/v1/artifacts/art-1/stream',
      createdAt: Date.now() - 30_000,
    },
  ],
  breakerReport: {
    url: 'http://127.0.0.1:3000',
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    checks: [
      {
        check: 'empty_state',
        status: 'pass',
        detail: 'Rendered 42 elements, 512 chars text, 8 interactive controls',
      },
      {
        check: 'rapid_reload',
        status: 'pass',
        detail: 'Survived 2 rapid reloads cleanly (textLen=512)',
      },
      {
        check: 'double_click',
        status: 'pass',
        detail: 'No enabled button found to double-click (static/non-interactive page)',
      },
      {
        check: 'viewport_resize',
        status: 'pass',
        detail: 'Tested 768x640, 1440x900, 1920x1080 with no major horizontal overflow',
      },
    ],
    passed: true,
    capturedAt: Date.now(),
  },
  diffPatch: 'diff --git a/src/auth.ts b/src/auth.ts\n@@ -1,1 +1,1 @@\n-const ok = 1;\n+const ok = 2;',
  runs: [],
  auditEvents: [
    {
      id: 'aud-1',
      entityType: 'card',
      entityId: 'card-1',
      action: 'worktree_created',
      actor: 'daemon',
      detail: 'Created git worktree at /tmp/wt',
      ts: Date.now() - 50_000,
    },
    {
      id: 'aud-2',
      entityType: 'card',
      entityId: 'card-1',
      action: 'sandbox_created',
      actor: 'daemon',
      detail: 'Created APFS CoW sandbox at /tmp/sbx',
      ts: Date.now() - 40_000,
    },
    {
      id: 'aud-3',
      entityType: 'card',
      entityId: 'card-1',
      action: 'external_staged',
      actor: 'daemon',
      detail: 'Staged external create for /tmp/out.txt',
      ts: Date.now() - 30_000,
    },
    {
      id: 'aud-4',
      entityType: 'card',
      entityId: 'card-1',
      action: 'merged',
      actor: 'human',
      detail: 'Applied APFS sandbox changes with path-ownership routing',
      ts: Date.now() - 20_000,
    },
    {
      id: 'aud-5',
      entityType: 'card',
      entityId: 'card-1',
      action: 'rollback',
      actor: 'human',
      detail: 'Reverted sub-repo sub-web (def5678); Restored snapshot /tmp/snap',
      ts: Date.now() - 10_000,
    },
    {
      id: 'aud-6',
      entityType: 'card',
      entityId: 'card-1',
      action: 'queued_from_chat',
      actor: 'human',
      detail: '',
      ts: Date.now() - 8_000,
    },
    {
      id: 'aud-7',
      entityType: 'card',
      entityId: 'card-1',
      action: 'rework_from_thread',
      actor: 'human',
      detail: '',
      ts: Date.now() - 5_000,
    },
  ],
};

const SAMPLE_BRIEFING: MorningBriefingResponse = {
  autoMerged: [],
  pendingRedlines: [SAMPLE_CARD],
  pendingRules: [SAMPLE_RULE],
  rejectedNoiseCount: 2,
  nightShiftPredicates: [
    {
      id: 'pred-1',
      description: '全部单元测试与检查通过',
      checkCommand: 'pnpm test',
      targetCondition: '0',
      met: false,
      lastCheckedAt: Date.now() - 10_000,
    },
  ],
  nightShiftTrail: [
    {
      id: 'tsv-1',
      factoryId: 'fac-1',
      cardId: 'card-1',
      iteration: 1,
      summary: '修复登录跳转边界问题',
      predicateAdvanced: true,
      predicateMet: false,
      discardedItems: '丢弃无效重试改动',
      ts: Date.now() - 10_000,
    },
  ],
  pendingDecisions: [
    {
      id: 'dec-1',
      factoryId: 'fac-1',
      cardId: 'card-1',
      kind: 'boundary_breach',
      title: 'Protected contract signature change',
      titleZh: '受保护契约签名变更确认',
      summary: 'Changing exported API field affects callers.',
      summaryZh: '修改对外 API 字段会影响已有调用方。',
      blastRadius: '影响 2 个外部接口',
      sunkCostRisk: '直接破坏将导致返工',
      options: [
        {
          id: 'option_a',
          label: 'Keep backward compatible alias',
          labelZh: '保留向后兼容别名',
          summary: 'Refactor internals without breaking callers.',
          summaryZh: '内部重构保持兼容。',
          blastRadius: '零外部破坏',
          sunkCostImpact: '低',
          actionKind: 'refactor_within_boundary',
        },
        {
          id: 'option_b',
          label: 'Approve contract override',
          labelZh: '批准契约变更',
          summary: 'Proceed with coordinated upgrade.',
          summaryZh: '协调调用方同步升级。',
          blastRadius: '影响 2 个外部接口',
          sunkCostImpact: '高',
          actionKind: 'approve_boundary_override',
        },
      ],
      status: 'pending',
      chosenOptionId: null,
      resolvedAt: null,
      createdAt: Date.now() - 5_000,
    },
  ],
  generatedAt: Date.now(),
};

function seedStore(locale: Locale) {
  setActiveLocaleRef(locale);
  const conn = {
    baseUrl: 'http://127.0.0.1:51234',
    wsUrl: 'ws://127.0.0.1:51234/v1/ws',
    token: 'tok',
    port: 51234,
    pid: 1234,
  };
  const localizedSampleRepo: Repo =
    locale === 'en-US' ? { ...SAMPLE_REPO, name: 'Core App' } : SAMPLE_REPO;
  const localizedFactory: Factory =
    locale === 'en-US'
      ? { ...SAMPLE_FACTORY, name: 'Main Build Factory', goal: 'Fix checkout layout bugs' }
      : SAMPLE_FACTORY;
  const localizedCard: Card =
    locale === 'en-US'
      ? {
          ...SAMPLE_CARD,
          title: 'Fix auth redirect',
          rigorEscalationReason: 'Touches auth path',
          evidenceReport: SAMPLE_CARD.evidenceReport
            ? {
                ...SAMPLE_CARD.evidenceReport,
                oneSafetyFact: 'All auth redirect tests and static scans passed.',
                blastRadiusSummary: 'Scoped to login redirect flow',
              }
            : null,
        }
      : SAMPLE_CARD;
  const localizedRule: MemoryRule =
    locale === 'en-US'
      ? {
          ...SAMPLE_RULE,
          ruleText: 'Run typecheck before merge',
          canonicalEn: 'Run typecheck before merge',
          displayZh: '提交前执行类型检查',
          sourceKind: 'human_reject',
          codificationLevel: 'unit_test',
        }
      : {
          ...SAMPLE_RULE,
          canonicalEn: 'Run typecheck before merge',
          displayZh: '提交前执行类型检查',
          sourceKind: 'human_reject',
          codificationLevel: 'unit_test',
        };
  const localizedCardWithV3: Card = {
    ...localizedCard,
    leadRestatement:
      locale === 'en-US'
        ? 'Fix the sign-in redirect loop and verify login works.'
        : '修复登录后的跳转死循环，并验证登录流程正常。',
    acceptanceCriteria:
      locale === 'en-US'
        ? ['Sign in returns to the dashboard without looping']
        : ['登录成功后直接回到首页，不再循环跳转'],
    humanSummary: {
      whatChanged:
        locale === 'en-US'
          ? 'Stopped the sign-in callback from redirecting back to itself.'
          : '修好了登录回调反复跳回登录页的问题。',
      whySafe:
        locale === 'en-US'
          ? 'Only the redirect target check changed; session checks passed.'
          : '只改了跳转目标判断，且破壁实测全部通过。',
      evidenceTier: 'breaker_verified',
      plainRiskReasons:
        locale === 'en-US'
          ? ['Touches login code under auth']
          : ['改动涉及登录鉴权核心文件'],
      decisionForkQuestion: null,
    },
  };
  const localizedExplainMessage = {
    id: 'cm-explain-1',
    cardId: 'card-1',
    role: 'lead' as const,
    kind: 'explain' as const,
    text: '',
    explain: {
      cardId: 'card-1',
      howItWorked:
        locale === 'en-US'
          ? 'After sign-in, the app read the previous path and bounced back to the login page.'
          : '原来登录完成后，程序直接读上一次路径，结果又跳回了登录页。',
      whatChangedHere:
        locale === 'en-US'
          ? 'We now fall back to the home view whenever the previous path is the login screen.'
          : '这次加了一步判断，发现上一页是登录页时就直接送回首页。',
      whyRestIsSafe:
        locale === 'en-US'
          ? 'Other pages still keep their deep links and all automated checks passed.'
          : '其他页面的正常跳转完全没动，自动检查也全部通过。',
      diagram: {
        mermaid: 'flowchart LR\nA[Login] --> B[Check target]\nB --> C[Home]',
        direction: 'LR' as const,
        nodes: [
          { id: 'A', label: locale === 'en-US' ? 'Sign in' : '提交登录' },
          {
            id: 'B',
            label: locale === 'en-US' ? 'Filter redirect' : '检查跳转目标',
            changed: true,
          },
          { id: 'C', label: locale === 'en-US' ? 'Open home' : '进入首页' },
        ],
        edges: [
          { from: 'A', to: 'B', label: locale === 'en-US' ? 'Success' : '通过' },
          { from: 'B', to: 'C', label: locale === 'en-US' ? 'Safe route' : '安全路径' },
        ],
      },
      generatedAt: Date.now() - 5_000,
    },
    ts: Date.now() - 5_000,
  };
  const localizedChatTurns = [
    {
      id: 'turn-1',
      factoryId: 'fac-1',
      role: 'user' as const,
      text:
        locale === 'en-US'
          ? 'Fix the checkout button lag when double-clicked'
          : '修一下结账按钮连点两次会卡住的问题',
      readyToQueue: false,
      ts: Date.now() - 40_000,
    },
    {
      id: 'turn-2',
      factoryId: 'fac-1',
      role: 'lead' as const,
      text:
        locale === 'en-US'
          ? 'Should we disable the button while submitting?'
          : '提交期间需要把按钮置灰防重复点击吗？',
      leadRestatement:
        locale === 'en-US'
          ? 'Prevent double-click hangs on the checkout button.'
          : '防止用户连点结账按钮时重复提交并卡住页面。',
      questions: [
        {
          id: 'q1',
          prompt: locale === 'en-US' ? 'How should repeat clicks behave?' : '连点时怎么处理？',
          options: [
            {
              id: 'o1',
              label: locale === 'en-US' ? 'Disable while loading' : '提交中禁用按钮',
              value: 'disable',
            },
          ],
        },
      ],
      touchedBoundaries:
        locale === 'en-US'
          ? ['Checkout payment path']
          : ['结账支付相关路径'],
      readyToQueue: true,
      queuedCardIds: ['card-1'],
      ts: Date.now() - 35_000,
    },
  ];
  const localizedSharpen = {
    originalText:
      locale === 'en-US'
        ? 'Stop double clicks on checkout'
        : '别让结账按钮连点出问题',
    rewrittenPrompt:
      locale === 'en-US'
        ? 'Lock the checkout submit button until the request finishes and verify with tests.'
        : '在结账请求完成前锁定提交按钮，并补齐防连点验证。',
    leadRestatement:
      locale === 'en-US'
        ? 'Make checkout submit idempotent under rapid double clicks.'
        : '让结账提交在快速连点下保持幂等、不重复发请求。',
    blindSpots: [
      locale === 'en-US'
        ? 'Re-enable the button if the network request fails.'
        : '网络请求失败后必须恢复按钮可点击状态。',
    ],
    rawSourceStart:
      locale === 'en-US'
        ? 'Inspect the real checkout button handler first.'
        : '先看真实结账按钮的点击处理逻辑。',
    acceptanceCriteria: [
      locale === 'en-US'
        ? 'Double-clicking sends only one request.'
        : '连续双击只发出一次请求。',
    ],
    experimentVsTaste:
      locale === 'en-US'
        ? 'Single request is verifiable; spinner wording is a preference.'
        : '只发一次请求可客观验证，加载文案属于主观偏好。',
    reframeTriggered: true,
    reframeReason:
      locale === 'en-US'
        ? 'Matched a common engineering pattern for repeat clicks.'
        : '你描述的场景对应一个现成的工程术语。',
    reframeTerms: [
      {
        id: 't1',
        term: locale === 'en-US' ? 'Idempotency' : '防重复提交幂等',
        plainMeaning:
          locale === 'en-US'
            ? 'Clicking twice produces the exact same single result.'
            : '点一次和连点两次结果完全一致，不会扣两次款。',
        matchedPhrase: locale === 'en-US' ? 'double clicks' : '连点两次',
        addsValue:
          locale === 'en-US'
            ? 'Prevents duplicate orders.'
            : '避免重复下单。',
        selectedByDefault: true,
      },
    ],
    touchedBoundaries: [],
    rigorTier: 'standard' as const,
  };

  const localizedHealth: HealthResponse = {
    ...SAMPLE_HEALTH,
    engines: [
      {
        ...SAMPLE_HEALTH.engines[0],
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
        complianceNote: 'Official unmodified codex',
        complianceCode: 'codex_protocol',
        authProbeStatus: 'unauthenticated',
      },
      {
        ...SAMPLE_HEALTH.engines[2],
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
          note: '',
        },
      },
    ],
    tierPools: {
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
      updatedAt: Date.now(),
    },
    proxy: {
      mode: 'auto_system',
      httpProxy: 'http://127.0.0.1:7890',
      httpsProxy: 'http://127.0.0.1:7890',
      allProxy: null,
      noProxy: '127.0.0.1,localhost',
      detectedFromSystem: true,
      manualHttpProxy: null,
      manualHttpsProxy: null,
      manualAllProxy: null,
    },
  };

  useFactoryStore.setState({
    locale,
    conn,
    api: new SolFactoryApi(conn),
    wsStatus: 'reconnecting',
    connecting: false,
    connectionError: null,
    activeView: 'map',
    selectedFactoryId: 'fac-1',
    selectedCardId: 'card-1',
    newFactoryOpen: true,
    addRepoOpen: true,
    themeStudioOpen: true,
    commandPaletteOpen: true,
    activeTheme: DEFAULT_OBSIDIAN_THEME,
    themes: [
      {
        id: 'obsidian-forge-dark',
        label: 'Obsidian Forge',
        mode: 'dark',
        primary: '#F97316',
        background: '#0B0C0F',
        passed: true,
      },
      {
        id: 'daylight-studio-light',
        label: 'Daylight Studio',
        mode: 'light',
        primary: '#EA580C',
        background: '#F7F8FA',
        passed: true,
      },
    ],
    health: localizedHealth,
    tierPools: localizedHealth.tierPools ?? null,
    proxyConfig: localizedHealth.proxy ?? null,
    mergeTrainBatchesByFactory: {
      'fac-1': [
        {
          id: 'batch-1',
          factoryId: 'fac-1',
          repoId: 'repo-1',
          sandboxMode: 'git_worktree',
          sandboxPath: '/tmp/mt',
          snapshotPath: '/tmp/snap',
          targetBranch: 'main',
          status: 'verified',
          nightShift: false,
          items: [],
          verifiedCount: 1,
          evictedCount: 0,
          landedCount: 0,
          createdAt: Date.now() - 10_000,
          updatedAt: Date.now() - 5_000,
          landedAt: null,
        },
      ],
    },
    memoryEntries: [
      {
        id: 'l0-1',
        scope: 'l0_global',
        stackTag: null,
        repoId: null,
        canonicalEn: 'Never ship silent fallbacks without sign-off.',
        displayZh: '未经确认绝不静默降级。',
        sourceRuleIds: ['rule-1'],
        verifiedRepoIds: ['repo-1', 'repo-2'],
        status: 'active',
        storagePath: '~/.sol-factory/memory/l0-global.md',
        createdAt: Date.now() - 20_000,
        updatedAt: Date.now() - 20_000,
      },
      {
        id: 'l1-1',
        scope: 'l1_stack',
        stackTag: 'typescript',
        repoId: null,
        canonicalEn: 'Run typecheck before merge.',
        displayZh: '合并前先运行类型检查。',
        sourceRuleIds: ['rule-1'],
        verifiedRepoIds: ['repo-1', 'repo-2'],
        status: 'active',
        storagePath: '~/.sol-factory/memory/stacks/typescript.md',
        createdAt: Date.now() - 15_000,
        updatedAt: Date.now() - 15_000,
      },
    ],
    weaveRuns: [
      {
        id: 'weave-1',
        trigger: 'manual',
        startedAt: Date.now() - 12_000,
        completedAt: Date.now() - 10_000,
        scannedRules: 5,
        scannedGitRepos: 2,
        filteredRevertedCount: 1,
        autoApplyCount: 2,
        requireApprovalCount: 1,
        noOpCount: 2,
        l0CountAfter: 1,
        l0MaxCap: 12,
        snapshotPath: '/tmp/weave-snap',
        reverted: false,
        items: [
          {
            id: 'wi-1',
            bucket: 'require_approval',
            actionKind: 'promote_l0_global',
            targetScope: 'l0_global',
            stackTag: null,
            repoId: null,
            canonicalEn: 'Verify redline gates on every merge.',
            displayZh: '每次合并前校验红线门控。',
            reason: locale === 'en-US' ? 'Verified across 2 repos' : '已在 2 个仓库验证',
            sourceRuleIds: ['rule-1'],
            verifiedRepoIds: ['repo-1', 'repo-2'],
            conflictWithId: null,
            replaceCandidates: [],
            revertedCommitEvidence: null,
            applied: false,
            approved: null,
            chosenReplaceId: null,
          },
        ],
        briefingLineZh: '自动整理 2 条记忆，1 条待确认。',
        briefingLineEn: 'Auto-wove 2 lessons; 1 awaits approval.',
      },
    ],
    dashboard: {
      ...SAMPLE_DASHBOARD,
      repos: [{ ...localizedSampleRepo, verifierStorageScope: 'factory_private', stackFingerprint: ['typescript', 'react'] }],
      factories: [localizedFactory],
    },
    factoryDetail: {
      ...SAMPLE_FACTORY_DETAIL,
      factory: localizedFactory,
      repo: localizedSampleRepo,
      cards: [localizedCardWithV3],
      memoryRules: [localizedRule],
      leadMessages: [
        {
          id: 'm1',
          factoryId: 'fac-1',
          role: 'lead',
          text: locale === 'en-US' ? 'Processing queued cards' : '正在处理队列任务',
          ts: Date.now() - 10_000,
        },
      ],
    },
    cardDetail: {
      ...SAMPLE_CARD_DETAIL,
      card: localizedCardWithV3,
      humanSummary: localizedCardWithV3.humanSummary,
      cardMessages: [localizedExplainMessage],
    },
    cardMessagesByCard: {
      'card-1': [localizedExplainMessage],
    },
    leadChatTurnsByFactory: {
      'fac-1': localizedChatTurns,
    },
    sharpenResultByFactory: {
      'fac-1': localizedSharpen,
    },
    cardLoading: false,
    briefing: {
      ...SAMPLE_BRIEFING,
      memoryWeaveAutoSummary: {
        runId: 'weave-1',
        autoApplyCount: 2,
        retiredCount: 1,
        promotedL1Count: 1,
        dedupedCount: 0,
        canUndo: true,
        reverted: false,
        lineZh: '昨晚自动整理 2 条记忆。',
        lineEn: 'Auto-wove 2 lessons overnight.',
        completedAt: Date.now() - 10_000,
      },
      mergeTrainLandedBatches: [
        {
          id: 'batch-night-1',
          factoryId: 'fac-1',
          repoId: 'repo-1',
          sandboxMode: 'git_worktree',
          sandboxPath: '/tmp/mt',
          snapshotPath: '/tmp/snap',
          targetBranch: 'main',
          status: 'landed',
          nightShift: true,
          items: [],
          verifiedCount: 2,
          evictedCount: 0,
          landedCount: 2,
          createdAt: Date.now() - 20_000,
          updatedAt: Date.now() - 10_000,
          landedAt: Date.now() - 10_000,
        },
      ],
      pendingRedlines: [localizedCardWithV3],
      pendingRules: [localizedRule],
      nightShiftPredicates:
        locale === 'en-US'
          ? [
              {
                id: 'pred-1',
                description: 'All unit tests and lint checks pass',
                checkCommand: 'pnpm test',
                targetCondition: '0',
                met: false,
                lastCheckedAt: Date.now() - 10_000,
              },
            ]
          : SAMPLE_BRIEFING.nightShiftPredicates,
      nightShiftTrail:
        locale === 'en-US'
          ? [
              {
                id: 'tsv-1',
                factoryId: 'fac-1',
                cardId: 'card-1',
                iteration: 1,
                summary: 'Fixed login redirect edge case',
                predicateAdvanced: true,
                predicateMet: false,
                discardedItems: 'Discarded brittle retry patch',
                ts: Date.now() - 10_000,
              },
            ]
          : SAMPLE_BRIEFING.nightShiftTrail,
      pendingDecisions:
        locale === 'en-US'
          ? SAMPLE_BRIEFING.pendingDecisions?.map((d) => ({
              ...d,
              blastRadius: '2 external callers',
              sunkCostRisk: 'Breaking change requires rollback',
              options: [
                {
                  ...d.options[0],
                  blastRadius: 'Zero breaking change',
                  sunkCostImpact: 'Low',
                },
                {
                  ...d.options[1],
                  blastRadius: '2 external callers',
                  sunkCostImpact: 'High',
                },
              ],
            }))
          : SAMPLE_BRIEFING.pendingDecisions,
    },
    rules: [localizedRule],
    redlines: {
      pathPatterns: ['auth', 'billing'],
      contentPatterns: ['SECRET_KEY'],
      maxFiles: 15,
      maxChangedLines: 800,
    },
    routing: {
      routes: [
        { role: 'lead', engine: 'agy_acp', model: 'gemini-2.5-pro', effort: 'high' },
        { role: 'builder', engine: 'codex', model: 'codex-default', effort: 'high' },
      ],
    },
    toasts: [
      {
        id: 't1',
        tone: 'info',
        title: locale === 'en-US' ? 'Action completed' : '操作已完成',
        ts: Date.now(),
      },
    ],
  });
}

function extractLeafText(root: HTMLElement): string {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  let node = walker.nextNode();
  while (node) {
    const val = node.nodeValue?.trim();
    if (val) parts.push(val);
    node = walker.nextNode();
  }
  return parts.join('\n');
}

function collectUnexpectedEnglishTokens(text: string): string[] {
  const sanitized = text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/~?\/[\w./-]+/g, ' ')
    .replace(/\b[0-9a-f]{7,40}\b/gi, ' ')
    .replace(/\b(gemini|claude|codex|zcode|gpt|glm)[\w.-]*\b/gi, ' ')
    .replace(/\b(sol\/[\w-]+)\b/gi, ' ');

  const words = sanitized.match(/\b[A-Za-z]{2,}\b/g) ?? [];
  const bad: string[] = [];
  for (const w of words) {
    if (ZH_ALLOWED_LATIN.has(w) || ZH_ALLOWED_LATIN.has(w.toLowerCase())) continue;
    bad.push(w);
  }
  return [...new Set(bad)];
}

function collectUnexpectedCjk(text: string): string[] {
  const stripped = text.replace(/简体中文/g, '');
  const matches = stripped.match(/[\u4e00-\u9fff]+/g) ?? [];
  return [...new Set(matches)];
}

afterEach(() => {
  cleanup();
});

describe('runtime DOM locale closure guard', () => {
  it('renders every screen and modal in zh-CN with zero unexpected English residue', async () => {
    seedStore('zh-CN');

    const { container, getByTestId } = render(
      <div>
        <TopBar />
        <IconRail />
        <FactoryMapView />
        <LeadChatView />
        <FactoryBoardView />
        <CardDetailView />
        <ApprovalCinema />
        <MorningBriefing />
        <RuleStewardView />
        <ComplianceSettings />
        <AddRepoModal />
        <NewFactoryModal />
        <ThemeStudioModal />
        <ConnectionScreen />
        <CommandPalette />
        <ToastStack />
      </div>,
    );

    await act(async () => {
      fireEvent.click(getByTestId('factory-info-toggle'));
      fireEvent.click(getByTestId('add-repo-advanced-toggle'));
      fireEvent.click(getByTestId('night-shift-trail-toggle'));
      const techToggles = container.querySelectorAll('[data-testid="tech-details-toggle"]');
      techToggles.forEach((btn) => fireEvent.click(btn));
    });
    const tabGeneralText = extractLeafText(container);

    await act(async () => {
      const logTabs = container.querySelectorAll('[data-testid="tech-tab-log"]');
      logTabs.forEach((btn) => fireEvent.click(btn));
    });
    const tabLogText = extractLeafText(container);

    await act(async () => {
      fireEvent.click(getByTestId('settings-tab-engines'));
    });
    await act(async () => {
      fireEvent.click(getByTestId('specialty-prefs-toggle'));
      fireEvent.click(getByTestId('proxy-mode-manual'));
      fireEvent.click(getByTestId('memory-scope-pill-l1_stack'));
    });
    const tabEnginesText = extractLeafText(container);

    await act(async () => {
      fireEvent.click(getByTestId('memory-scope-pill-l0_global'));
      fireEvent.click(getByTestId('settings-tab-redlines'));
    });
    const tabRedlinesText = extractLeafText(container);

    const combined = `${tabGeneralText}\n${tabLogText}\n${tabEnginesText}\n${tabRedlinesText}`;
    const unexpected = collectUnexpectedEnglishTokens(combined);
    expect(unexpected).toEqual([]);
  });

  it('renders every screen and modal in en-US with zero CJK leakage (excluding 简体中文 option)', async () => {
    seedStore('en-US');

    const { container, getByTestId } = render(
      <div>
        <TopBar />
        <IconRail />
        <FactoryMapView />
        <LeadChatView />
        <FactoryBoardView />
        <CardDetailView />
        <ApprovalCinema />
        <MorningBriefing />
        <RuleStewardView />
        <ComplianceSettings />
        <AddRepoModal />
        <NewFactoryModal />
        <ThemeStudioModal />
        <ConnectionScreen />
        <CommandPalette />
        <ToastStack />
      </div>,
    );

    await act(async () => {
      fireEvent.click(getByTestId('factory-info-toggle'));
      fireEvent.click(getByTestId('add-repo-advanced-toggle'));
      fireEvent.click(getByTestId('night-shift-trail-toggle'));
      const techToggles = container.querySelectorAll('[data-testid="tech-details-toggle"]');
      techToggles.forEach((btn) => fireEvent.click(btn));
    });
    const tabGeneralText = extractLeafText(container);

    await act(async () => {
      const logTabs = container.querySelectorAll('[data-testid="tech-tab-log"]');
      logTabs.forEach((btn) => fireEvent.click(btn));
    });
    const tabLogText = extractLeafText(container);

    await act(async () => {
      fireEvent.click(getByTestId('settings-tab-engines'));
    });
    await act(async () => {
      fireEvent.click(getByTestId('specialty-prefs-toggle'));
      fireEvent.click(getByTestId('proxy-mode-manual'));
      fireEvent.click(getByTestId('memory-scope-pill-l1_stack'));
    });
    const tabEnginesText = extractLeafText(container);

    await act(async () => {
      fireEvent.click(getByTestId('memory-scope-pill-l0_global'));
      fireEvent.click(getByTestId('settings-tab-redlines'));
    });
    const tabRedlinesText = extractLeafText(container);

    const combined = `${tabGeneralText}\n${tabLogText}\n${tabEnginesText}\n${tabRedlinesText}`;
    const cjkLeaks = collectUnexpectedCjk(combined);
    expect(cjkLeaks).toEqual([]);
  });
});
