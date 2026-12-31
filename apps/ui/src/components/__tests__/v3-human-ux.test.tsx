import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardDetailView } from '@/components/CardDetailView';
import { FactoryBoardView } from '@/components/FactoryBoardView';
import { IconRail } from '@/components/IconRail';
import { LeadChatView } from '@/components/LeadChatView';
import { setActiveLocaleRef } from '@/i18n';
import { useFactoryStore } from '@/store/factoryStore';
import type {
  Card,
  CardDetailResponse,
  CardMessage,
  DashboardResponse,
  Factory,
  FactoryDetailResponse,
  LeadChatTurn,
  Repo,
  SharpenResult,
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

const REPO: Repo = {
  id: 'repo-1',
  name: 'demo-app',
  rootPath: '/tmp/demo-app',
  defaultBranch: 'main',
  repoKind: 'web',
  devCommand: 'pnpm dev',
  devUrl: 'http://127.0.0.1:3000',
  testCommand: 'pnpm test',
  lintCommand: 'pnpm lint',
  deliveryPolicy: { targetBranch: 'main', autoCommit: true, autoPush: false, openPr: false },
  createdAt: 1000,
};

const FACTORY: Factory = {
  id: 'fac-1',
  repoId: 'repo-1',
  name: 'Main Build Factory',
  preset: 'build_loop',
  leadName: 'Daifuku',
  leadAvatar: 'daifuku',
  leadRole: 'Lead',
  goal: 'Keep checkout smooth and verified',
  status: 'running',
  approvalMode: 'human_gate',
  maxConcurrency: 2,
  spec: { goal: '', roles: [], workflow: [], checks: [], limits: [], brain: [] },
  workingCount: 1,
  needsYouCount: 1,
  redlineCount: 0,
  mergedToday: 1,
  activeActivity: 'Building',
  createdAt: 1000,
};

const BASE_CARD: Card = {
  id: 'card-1',
  factoryId: 'fac-1',
  repoId: 'repo-1',
  seqNumber: 14,
  title: 'Fix login redirect loop',
  description: 'Avoid redirecting back to /login after sign-in.',
  columnState: 'needs_you',
  assignedRole: 'builder',
  worktreePath: '/tmp/wt-14',
  branchName: 'sol/card-14',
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
  leadRestatement: 'Send signed-in users straight to the home dashboard.',
  acceptanceCriteria: ['Login redirects to /home instead of /login'],
  humanSummary: {
    whatChanged: 'Fixed the post-login redirect so you land on the home screen.',
    whySafe: 'Only the redirect guard changed and all unit tests passed.',
    evidenceTier: 'tests_passed',
    plainRiskReasons: [],
    decisionForkQuestion: null,
  },
  createdAt: 1000,
  updatedAt: 2000,
};

const BASE_FACTORY_DETAIL: FactoryDetailResponse = {
  factory: FACTORY,
  repo: REPO,
  cards: [BASE_CARD],
  activeRuns: [],
  memoryRules: [],
  leadMessages: [],
};

const BASE_DASHBOARD: DashboardResponse = {
  mergedTotal: 5,
  mergedThisMonth: 3,
  rollbackRatePct: 0,
  throughputSeries: [],
  repos: [REPO],
  factories: [FACTORY],
  leadBots: [],
  workingCount: 1,
  needsYouCount: 1,
  redlineCount: 0,
  totalAgents: 4,
  brainAssets: [],
};

function resetBaseStore() {
  setActiveLocaleRef('en-US');
  useFactoryStore.setState({
    locale: 'en-US',
    activeView: 'board',
    selectedFactoryId: 'fac-1',
    selectedCardId: null,
    dashboard: BASE_DASHBOARD,
    factoryDetail: BASE_FACTORY_DETAIL,
    cardDetail: null,
    cardLoading: false,
    leadChatTurnsByFactory: {},
    protectedBoundariesByFactory: {},
    sharpenResultByFactory: {},
    sharpening: false,
    cardMessagesByCard: {},
    cardExplainLoading: false,
  });
}

beforeEach(() => {
  resetBaseStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('v3 Human Clarity & Card Workspace UI', () => {
  it('keeps FactoryBoardView a pure 5-column pipeline with New Task CTA and no inline composers', async () => {
    const openChatSpy = vi.fn().mockResolvedValue(undefined);
    useFactoryStore.setState({ openChatForFactory: openChatSpy });

    const { container, getByTestId, queryByTestId } = render(<FactoryBoardView />);

    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('input[type="text"]')).toBeNull();

    const newTaskBtn = getByTestId('board-new-task-btn');
    fireEvent.click(newTaskBtn);
    expect(openChatSpy).toHaveBeenCalledWith('fac-1');

    await act(async () => {
      fireEvent.click(getByTestId('factory-info-toggle'));
    });

    const drawer = getByTestId('factory-info-drawer');
    expect(drawer.querySelector('form')).toBeNull();
    expect(drawer.querySelector('input')).toBeNull();
    expect(queryByTestId('lead-chat-input')).toBeNull();
  });

  it('places Chat icon right between Map and Board in IconRail and clears selectedCardId on setActiveView', () => {
    const { container, getByTestId } = render(<IconRail />);
    const railButtons = Array.from(container.querySelectorAll('[data-testid^="rail-"]')).map((el) =>
      el.getAttribute('data-testid'),
    );
    expect(railButtons.indexOf('rail-chat')).toBe(railButtons.indexOf('rail-map') + 1);
    expect(railButtons.indexOf('rail-board')).toBe(railButtons.indexOf('rail-chat') + 1);
    expect(getByTestId('rail-chat')).not.toBeDisabled();

    act(() => {
      useFactoryStore.setState({ selectedCardId: 'card-1', activeView: 'board' });
      useFactoryStore.getState().setActiveView('chat');
    });
    expect(useFactoryStore.getState().selectedCardId).toBeNull();
    expect(useFactoryStore.getState().activeView).toBe('chat');
  });

  it('renders LeadChatView with unified sharpen button, corner jargon toggle, auto rigor pill, reframe chips, and multi-note split', async () => {
    const sharpenSpy = vi.fn().mockResolvedValue(null);
    const sendChatSpy = vi.fn().mockResolvedValue(null);
    const queueSpy = vi.fn().mockResolvedValue(null);

    const sharpenResult: SharpenResult = {
      originalText: 'stop button from firing twice',
      rewrittenPrompt: 'Disable submit while pending and deduplicate requests.',
      leadRestatement: 'Prevent duplicate submissions on double-click.',
      blindSpots: ['Re-enable on network error'],
      rawSourceStart: 'Check submit handler in Checkout.tsx first.',
      acceptanceCriteria: ['Double click fires only one POST request'],
      experimentVsTaste: 'Request count is verifiable; loading copy is taste.',
      reframeTriggered: true,
      reframeReason: 'Matches idempotent submission pattern.',
      reframeTerms: [
        {
          id: 'term-1',
          term: 'Idempotency',
          plainMeaning: 'Sending the same click twice causes only one action.',
          matchedPhrase: 'firing twice',
          addsValue: 'Avoids double charges',
          selectedByDefault: true,
        },
        {
          id: 'term-2',
          term: 'Optimistic lock',
          plainMeaning: 'Blocks overlapping writes until the first finishes.',
          matchedPhrase: 'firing twice',
          addsValue: 'Prevents race conditions',
          selectedByDefault: false,
        },
      ],
      touchedBoundaries: [],
      rigorTier: 'auto',
    };

    const turns: LeadChatTurn[] = [
      {
        id: 't-lead-1',
        factoryId: 'fac-1',
        role: 'lead',
        text: 'I split your notes into two clean cards.',
        leadRestatement: 'Two separate UI fixes from your meeting notes.',
        suggestedCards: [
          {
            id: 'd1',
            title: 'Fix mobile header overlap',
            description: 'Adjust sticky header z-index',
            leadRestatement: 'Keep header from covering the title on narrow screens.',
            acceptanceCriteria: ['No overlap at 375px'],
            selected: true,
          },
          {
            id: 'd2',
            title: 'Add empty state copy',
            description: 'Show hint when search returns 0 items',
            leadRestatement: 'Show helpful message when search has no matches.',
            acceptanceCriteria: ['Empty message shown for unknown query'],
            selected: true,
          },
        ],
        touchedBoundaries: [],
        readyToQueue: true,
        ts: Date.now() - 10_000,
      },
    ];

    useFactoryStore.setState({
      activeView: 'chat',
      leadChatTurnsByFactory: { 'fac-1': turns },
      sharpenResultByFactory: { 'fac-1': sharpenResult },
      sharpenPrompt: sharpenSpy,
      sendLeadChat: sendChatSpy,
      queueLeadChat: queueSpy,
    });

    const { getAllByTestId, getByTestId, queryByTestId } = render(<LeadChatView />);

    // Exactly ONE unified sharpen button + corner toggle + rigor pill defaulting to Auto
    expect(getAllByTestId('sharpen-btn')).toHaveLength(1);
    const jargonToggle = getByTestId('include-jargon-toggle') as HTMLInputElement;
    expect(jargonToggle.checked).toBe(false);
    const rigorPill = getByTestId('rigor-tier-pill');
    expect(rigorPill.textContent).toContain('Auto');

    fireEvent.click(rigorPill);
    expect(rigorPill.textContent).toContain('Light');
    fireEvent.click(jargonToggle);
    expect(jargonToggle.checked).toBe(true);

    // Lead restatement + silent-until-touched boundary hidden when empty
    expect(getByTestId('lead-restatement')).toBeInTheDocument();
    expect(queryByTestId('boundary-warning')).toBeNull();

    // Conditional reframe chips rendered ABOVE rewritten prompt and toggleable
    const reframeSection = getByTestId('reframe-terms-section');
    const rewrittenPrompt = getByTestId('sharpen-rewritten-prompt');
    expect(
      reframeSection.compareDocumentPosition(rewrittenPrompt) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const term1Checkbox = within(getByTestId('reframe-term-term-1')).getByRole(
      'checkbox',
    ) as HTMLInputElement;
    expect(term1Checkbox.checked).toBe(true);
    fireEvent.click(term1Checkbox);
    expect(term1Checkbox.checked).toBe(false);

    // Multi-note drafts checkbox + queue selected drafts
    expect(getByTestId('suggested-cards-section')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(getByTestId('queue-selected-drafts-btn'));
    });
    expect(queueSpy).toHaveBeenCalledWith(
      'fac-1',
      expect.objectContaining({
        turnId: 't-lead-1',
        selectedDrafts: expect.arrayContaining([
          expect.objectContaining({ title: 'Fix mobile header overlap' }),
          expect.objectContaining({ title: 'Add empty state copy' }),
        ]),
      }),
    );

    // Polish Prompt sends includeJargon + rigorTier; Cmd+Enter triggers direct_queue
    const input = getByTestId('lead-chat-input');
    fireEvent.change(input, { target: { value: 'Fix footer alignment' } });
    await act(async () => {
      fireEvent.click(getByTestId('sharpen-btn'));
    });
    expect(sharpenSpy).toHaveBeenCalledWith('fac-1', {
      text: 'Fix footer alignment',
      rigorTier: 'light',
      includeJargon: true,
    });

    await act(async () => {
      fireEvent.keyDown(input, { key: 'Enter', metaKey: true });
    });
    expect(sendChatSpy).toHaveBeenCalledWith('fac-1', {
      text: 'Fix footer alignment',
      rigorTier: 'light',
      mode: 'direct_queue',
    });
  });

  it('renders CardDetailView planned single-column with conditional dependency lock gate', () => {
    const plannedCard: Card = {
      ...BASE_CARD,
      columnState: 'planned',
      blockedBy: [
        {
          blockedByCardId: 'card-0',
          blockedBySeq: 13,
          blockedByTitle: 'Migrate session store',
          blockedByState: 'building',
        },
      ],
    };
    const detail: CardDetailResponse = {
      card: plannedCard,
      artifacts: [],
      breakerReport: null,
      diffPatch: '',
      runs: [],
      auditEvents: [],
      blockedBy: plannedCard.blockedBy,
    };

    useFactoryStore.setState({
      selectedCardId: plannedCard.id,
      cardDetail: detail,
    });

    const { getByTestId, queryByTestId, rerender } = render(<CardDetailView />);
    expect(getByTestId('card-layout-planned')).toBeInTheDocument();
    expect(getByTestId('dependency-lock-gate')).toBeInTheDocument();
    expect(queryByTestId('proof-cinema-section')).toBeNull();

    // Without blockedBy, dependency lock gate is not rendered
    act(() => {
      useFactoryStore.setState({
        cardDetail: {
          ...detail,
          card: { ...plannedCard, blockedBy: [] },
          blockedBy: [],
        },
      });
    });
    rerender(<CardDetailView />);
    expect(queryByTestId('dependency-lock-gate')).toBeNull();
  });

  it('renders CardDetailView building/proving 62/38 with 4-step progress bar and Enter-to-send in-place thread', async () => {
    const sendMsgSpy = vi.fn().mockResolvedValue(null);
    const activeCard: Card = {
      ...BASE_CARD,
      columnState: 'building',
      currentStage: 'clean',
    };
    useFactoryStore.setState({
      selectedCardId: activeCard.id,
      cardDetail: {
        card: activeCard,
        artifacts: [],
        breakerReport: null,
        diffPatch: '',
        runs: [],
        auditEvents: [],
      },
      sendCardMessage: sendMsgSpy,
    });

    const { getByTestId } = render(<CardDetailView />);
    expect(getByTestId('card-layout-active')).toBeInTheDocument();
    const progress = getByTestId('stage-progress-bar');
    expect(progress.textContent).toContain('Reproduce');
    expect(progress.textContent).toContain('Code');
    expect(progress.textContent).toContain('Clean');
    expect(progress.textContent).toContain('Verify');

    const threadInput = getByTestId('card-thread-input');
    fireEvent.change(threadInput, { target: { value: 'Keep button size compact' } });
    await act(async () => {
      fireEvent.keyDown(threadInput, { key: 'Enter' });
    });
    expect(sendMsgSpy).toHaveBeenCalledWith(activeCard.id, {
      text: 'Keep button size compact',
      kind: 'steer',
    });
  });

  it('renders CardDetailView needs_you 62/38 with no empty media box, collapsed tech drawer, sticky 10s card, and on-demand explain with conditional diagram', async () => {
    const explainSpy = vi.fn().mockResolvedValue(null);
    const sendMsgSpy = vi.fn().mockResolvedValue(null);
    const reworkSpy = vi.fn().mockResolvedValue(null);

    const explainWithDiagram: CardMessage = {
      id: 'm-exp-1',
      cardId: BASE_CARD.id,
      role: 'lead',
      kind: 'explain',
      text: '',
      explain: {
        cardId: BASE_CARD.id,
        howItWorked: 'Login read the old route and sent users back to /login.',
        whatChangedHere: 'Added a guard that routes /login callbacks to /home.',
        whyRestIsSafe: 'Other deep links are untouched and all tests pass.',
        diagram: {
          mermaid: 'flowchart LR\nA[Sign in] --> B[Check route]\nB --> C[Home]',
          direction: 'LR',
          nodes: [
            { id: 'A', label: 'Sign in' },
            { id: 'B', label: 'Check route', changed: true },
            { id: 'C', label: 'Home' },
          ],
          edges: [
            { from: 'A', to: 'B' },
            { from: 'B', to: 'C' },
          ],
        },
        generatedAt: Date.now(),
      },
      ts: Date.now(),
    };

    const userQuestion: CardMessage = {
      id: 'm-user-1',
      cardId: BASE_CARD.id,
      role: 'user',
      kind: 'chat',
      text: 'Also keep query params on deep links.',
      ts: Date.now(),
    };

    useFactoryStore.setState({
      selectedCardId: BASE_CARD.id,
      cardDetail: {
        card: BASE_CARD,
        artifacts: [],
        breakerReport: null,
        diffPatch: 'diff --git a/src/login.ts b/src/login.ts\n@@ -1 +1 @@\n-old\n+new',
        runs: [],
        auditEvents: [],
        humanSummary: BASE_CARD.humanSummary,
        cardMessages: [userQuestion, explainWithDiagram],
      },
      cardMessagesByCard: {
        [BASE_CARD.id]: [userQuestion, explainWithDiagram],
      },
      explainCard: explainSpy,
      sendCardMessage: sendMsgSpy,
      reworkCardFromThread: reworkSpy,
    });

    const { getByTestId, queryByTestId, rerender } = render(<CardDetailView />);

    expect(getByTestId('card-layout-needs-you')).toBeInTheDocument();
    // Zero empty media box when no media exists
    expect(queryByTestId('proof-cinema-section')).toBeNull();
    // Collapsed-by-default technical drawer
    expect(getByTestId('tech-details-drawer')).toBeInTheDocument();
    expect(queryByTestId('tech-details-content')).toBeNull();

    // Expanding tech drawer shows only populated tabs (diff only here)
    fireEvent.click(getByTestId('tech-details-toggle'));
    expect(getByTestId('tech-details-content')).toBeInTheDocument();
    expect(getByTestId('tech-tab-diff')).toBeInTheDocument();
    expect(queryByTestId('tech-tab-external')).toBeNull();

    // 10-second decision card: low risk badge, whatChanged, whySafe, Explain button
    expect(getByTestId('ten-second-decision-card')).toBeInTheDocument();
    expect(getByTestId('low-risk-badge')).toBeInTheDocument();
    expect(getByTestId('decision-what-changed').textContent).toContain('post-login redirect');

    await act(async () => {
      fireEvent.click(getByTestId('explain-card-btn'));
    });
    expect(explainSpy).toHaveBeenCalledWith(BASE_CARD.id);

    // 3 plain sentences + conditional flow diagram
    expect(getByTestId('explain-how-it-worked')).toBeInTheDocument();
    expect(getByTestId('explain-what-changed')).toBeInTheDocument();
    expect(getByTestId('explain-why-safe')).toBeInTheDocument();
    expect(getByTestId('plain-flow-diagram')).toBeInTheDocument();

    // Rework from thread button
    await act(async () => {
      fireEvent.click(getByTestId('rework-from-thread-btn'));
    });
    expect(reworkSpy).toHaveBeenCalledWith(BASE_CARD.id, {
      messageId: 'm-user-1',
      feedback: 'Also keep query params on deep links.',
    });

    // When explain has diagram: null, PlainFlowDiagram must NOT render
    const explainNoDiagram: CardMessage = {
      ...explainWithDiagram,
      explain: { ...explainWithDiagram.explain!, diagram: null },
    };
    act(() => {
      useFactoryStore.setState({
        cardMessagesByCard: { [BASE_CARD.id]: [explainNoDiagram] },
      });
    });
    rerender(<CardDetailView />);
    expect(getByTestId('explain-how-it-worked')).toBeInTheDocument();
    expect(queryByTestId('plain-flow-diagram')).toBeNull();
  });

  it('renders CardDetailView merged former-redline card with prominent rollback and confirmation banner without unlock checkbox', () => {
    const mergedRedline: Card = {
      ...BASE_CARD,
      columnState: 'merged',
      riskLevel: 'high_redline',
      riskReasons: ["path 'src/auth.ts' matches redline pattern 'auth'"],
      explicitHumanApproved: true,
      mergeSha: 'abcdef123456',
      reverted: false,
    };

    useFactoryStore.setState({
      selectedCardId: mergedRedline.id,
      cardDetail: {
        card: mergedRedline,
        artifacts: [],
        breakerReport: null,
        diffPatch: '',
        runs: [],
        auditEvents: [],
        humanSummary: mergedRedline.humanSummary,
      },
    });

    const { getByTestId, queryByTestId } = render(<CardDetailView />);
    expect(getByTestId('card-layout-merged')).toBeInTheDocument();
    expect(getByTestId('rollback-card-btn')).toBeInTheDocument();
    expect(getByTestId('redline-merged-section')).toBeInTheDocument();
    expect(queryByTestId('redline-gate-section')).toBeNull();
    expect(queryByTestId('redline-confirm-checkbox')).toBeNull();
  });
});
