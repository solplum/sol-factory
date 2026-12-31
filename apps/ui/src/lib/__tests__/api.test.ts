import { describe, expect, it, vi, afterEach } from 'vitest';
import { ApiError, SolFactoryApi, buildStreamUrl, computeApproveAllPlan } from '@/lib/api';
import type { Card, DaemonConnection } from '@/types';

const TEST_CONN: DaemonConnection = {
  baseUrl: 'http://127.0.0.1:51234',
  wsUrl: 'ws://127.0.0.1:51234/v1/ws',
  token: 'secret-token-abc',
  port: 51234,
  pid: 999,
};

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'card-1',
    factoryId: 'fac-1',
    repoId: 'repo-1',
    seqNumber: 1,
    title: 'Fix button alignment',
    description: '',
    columnState: 'needs_you',
    assignedRole: 'builder',
    worktreePath: null,
    branchName: 'sol/card-1',
    riskLevel: 'low',
    riskReasons: [],
    retryCount: 0,
    baseSha: null,
    mergeSha: null,
    prUrl: null,
    gatekeeperStatus: 'PASS',
    gatekeeperNotes: null,
    explicitHumanApproved: false,
    reverted: false,
    createdAt: 1000,
    updatedAt: 2000,
    ...overrides,
  };
}

describe('SolFactoryApi', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches Bearer Authorization header to requests', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, engines: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const api = new SolFactoryApi(TEST_CONN);
    await api.getHealth();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('http://127.0.0.1:51234/v1/health');
    const headers = init?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer secret-token-abc');
  });

  it('throws ApiError with structured code/params on 403 redline rejection without swallowing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: 'redline_confirmation_required',
          message: 'explicitRedlineConfirm required',
          params: { cardId: 'card-red' },
        }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    const api = new SolFactoryApi(TEST_CONN);
    await expect(api.approveCard('card-red', false)).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof ApiError &&
        err.status === 403 &&
        err.code === 'redline_confirmation_required' &&
        err.detail.includes('explicitRedlineConfirm') &&
        err.params?.cardId === 'card-red'
      );
    });
  });

  it('calls inspectProject, createCardSandbox, and stageExternalFile endpoints', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ workspaceKind: 'plain_dir', exists: true, isDir: true, subRepos: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(makeCard({ sandboxMode: 'apfs_sandbox' })), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(makeCard()), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );

    const api = new SolFactoryApi(TEST_CONN);
    await api.inspectProject('/tmp/plain');
    await api.createCardSandbox('card-1');
    await api.stageExternalFile('card-1', { targetPath: '/tmp/out.txt', op: 'create', content: 'hi' });

    expect(fetchSpy.mock.calls[0][0]).toBe('http://127.0.0.1:51234/v1/projects/inspect');
    expect(fetchSpy.mock.calls[1][0]).toBe('http://127.0.0.1:51234/v1/cards/card-1/sandbox');
    expect(fetchSpy.mock.calls[2][0]).toBe('http://127.0.0.1:51234/v1/cards/card-1/stage-external');
  });

  it('calls V2 Intelligent Core endpoints with exact paths and methods', async () => {
    const okJson = (body: unknown) =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(okJson({ repoId: 'r1', exists: true, featureMapFiles: [], missingSections: [] }))
      .mockResolvedValueOnce(okJson({ repoId: 'r1', exists: true, featureMapFiles: [], missingSections: [] }))
      .mockResolvedValueOnce(okJson({ id: 'r1', name: 'app' }))
      .mockResolvedValueOnce(okJson({ card: makeCard(), unlockedCardIds: ['c2'] }))
      .mockResolvedValueOnce(okJson({ allowed: true }))
      .mockResolvedValueOnce(okJson({ id: 'd1', status: 'resolved', chosenOptionId: 'option_a' }))
      .mockResolvedValueOnce(okJson(makeCard({ titleZh: '修复按钮对齐' })))
      .mockResolvedValueOnce(okJson({ rule: { id: 'rule-1' }, card: makeCard() }))
      .mockResolvedValueOnce(okJson({ id: 'rule-1', status: 'active' }))
      .mockResolvedValueOnce(okJson({ repoId: 'r1', targetFile: 'AGENTS.md', items: [], scannedLines: 10, auditedAt: 1 }))
      .mockResolvedValueOnce(okJson({ ok: true, removedCount: 1, targetFile: 'AGENTS.md' }))
      .mockResolvedValueOnce(okJson({ predicate: null, rows: [] }));

    const api = new SolFactoryApi(TEST_CONN);
    await api.bootstrapVerifierSkill('r1', { appName: 'app' });
    await api.auditVerifierSkill('r1');
    await api.updateProtectedBoundary('r1', { protectedPaths: ['contracts/'], onlineCompatRequired: true });
    await api.lockUpstreamCard('c1');
    await api.validateStaging('f1', { title: 't', stagingMode: 'ship_complete' });
    await api.resolveDecisionFork('d1', { optionId: 'option_a' });
    await api.translateCard('c1', { force: false });
    await api.createHardeningCard('rule-1', { factoryId: 'f1' });
    await api.resolveRuleConflict('rule-1', { resolution: 'keep_new' });
    await api.auditProseFat('r1');
    await api.trimProseFat('r1', { targetFile: 'AGENTS.md', linesToRemove: ['- old'] });
    await api.getNightShiftTrail('f1');

    const paths = fetchSpy.mock.calls.map(([url, init]) => `${init?.method ?? 'GET'} ${url}`);
    expect(paths).toEqual([
      'POST http://127.0.0.1:51234/v1/repos/r1/verifier-skill/bootstrap',
      'POST http://127.0.0.1:51234/v1/repos/r1/verifier-skill/audit',
      'PUT http://127.0.0.1:51234/v1/repos/r1/protected-boundary',
      'POST http://127.0.0.1:51234/v1/cards/c1/lock-upstream',
      'POST http://127.0.0.1:51234/v1/factories/f1/validate-staging',
      'POST http://127.0.0.1:51234/v1/decisions/d1/resolve',
      'POST http://127.0.0.1:51234/v1/cards/c1/translate',
      'POST http://127.0.0.1:51234/v1/rules/rule-1/create-hardening-card',
      'POST http://127.0.0.1:51234/v1/rules/rule-1/resolve-conflict',
      'POST http://127.0.0.1:51234/v1/repos/r1/rules/fat-audit',
      'POST http://127.0.0.1:51234/v1/repos/r1/rules/fat-trim',
      'GET http://127.0.0.1:51234/v1/factories/f1/night-shift/trail',
    ]);
  });

  it('builds HTTP 206 stream URLs with token query parameter', () => {
    expect(buildStreamUrl(TEST_CONN, 'art-123')).toBe(
      'http://127.0.0.1:51234/v1/artifacts/art-123/stream?token=secret-token-abc',
    );
    expect(buildStreamUrl(TEST_CONN, '/v1/artifacts/art-9/stream')).toBe(
      'http://127.0.0.1:51234/v1/artifacts/art-9/stream?token=secret-token-abc',
    );
    expect(
      buildStreamUrl(TEST_CONN, 'http://127.0.0.1:51234/v1/artifacts/a/stream?token=already'),
    ).toBe('http://127.0.0.1:51234/v1/artifacts/a/stream?token=already');
  });
});

describe('computeApproveAllPlan', () => {
  it('separates low-risk eligible cards from skipped high_redline cards', () => {
    const cards = [
      makeCard({ id: 'low-1', columnState: 'needs_you', riskLevel: 'low' }),
      makeCard({ id: 'low-2', columnState: 'needs_you', riskLevel: 'low' }),
      makeCard({
        id: 'red-1',
        columnState: 'needs_you',
        riskLevel: 'high_redline',
        riskReasons: ['Touches auth/login.ts'],
      }),
      makeCard({ id: 'building-1', columnState: 'building', riskLevel: 'low' }),
      makeCard({ id: 'merged-red', columnState: 'merged', riskLevel: 'high_redline' }),
    ];

    const plan = computeApproveAllPlan(cards);
    expect(plan.eligibleIds).toEqual(['low-1', 'low-2']);
    expect(plan.skippedRedlineIds).toEqual(['red-1']);
    expect(plan.eligibleCount).toBe(2);
    expect(plan.skippedRedlineCount).toBe(1);
  });
});
