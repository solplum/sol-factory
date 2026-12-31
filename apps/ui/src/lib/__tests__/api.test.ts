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

  it('throws ApiError on 403 redline rejection without swallowing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'explicitRedlineConfirm required' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const api = new SolFactoryApi(TEST_CONN);
    await expect(api.approveCard('card-red', false)).rejects.toSatisfy((err: unknown) => {
      return (
        err instanceof ApiError &&
        err.status === 403 &&
        err.detail.includes('explicitRedlineConfirm')
      );
    });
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
