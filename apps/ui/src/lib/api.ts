import { getActiveLocale, tCurrent } from '@/i18n';
import type {
  AgentRun,
  ApiErrorEnvelope,
  AppendNightShiftTsvRequest,
  ApproveAllPlan,
  ApproveAllResponse,
  CapabilityTier,
  Card,
  CardDetailResponse,
  CardExplainResponse,
  CardMessage,
  CardMessageSendRequest,
  CardMessageSendResponse,
  CardReworkFromThreadRequest,
  CardReworkFromThreadResponse,
  ClaudeChannelInfo,
  CompiledFactorySpec,
  ConfirmedDefect,
  CreateCardRequest,
  CreateDecisionForkRequest,
  CreateFactoryRequest,
  CreateRepoRequest,
  DaemonConnection,
  DashboardResponse,
  DecisionForkCard,
  EngineStatus,
  EvaluateJudgeRequest,
  EvaluateRuleRequest,
  EvidenceLevel,
  ExternalChangeOp,
  Factory,
  FactoryDetailResponse,
  HealthResponse,
  JudgeContract,
  JudgeEvaluateResponse,
  JudgeReport,
  LockDirectionRequest,
  LockDirectionResponse,
  LeadChatHistoryResponse,
  LeadChatQueueRequest,
  LeadChatQueueResponse,
  LeadChatSendRequest,
  LeadChatSendResponse,
  LeadMessage,
  LogsResponse,
  MemoryEntryV4,
  MemoryRule,
  MemoryScope,
  MemoryWeaveBriefingSummary,
  MergeTrainBatch,
  PrepareJudgeRequest,
  MorningBriefingResponse,
  NightShiftPredicate,
  NightShiftTsvRow,
  ProjectInspectResponse,
  ProseFatAuditResponse,
  ProtectedBoundaryConfig,
  ProxyConfig,
  ProxyMode,
  RedlineConfig,
  Repo,
  ResolveRouteRequest,
  ResolveRouteResponse,
  RigorTier,
  RoleRoutingConfig,
  RuntimeSecretsResponse,
  SpecialtyPreference,
  StagingEvidence,
  StagingMode,
  TierPoolConfig,
  VerifierDriftReport,
  VerifierSkillStatus,
  VerifierStorageScope,
  WeaveRunReport,
  SharpenRequest,
  SharpenResult,
  SupportedLocale,
} from '@/types';

export class ApiError extends Error {
  status: number;
  path: string;
  code: string;
  detail: string;
  params?: Record<string, string | number>;

  constructor(
    status: number,
    path: string,
    detail: string,
    code = 'api_error',
    params?: Record<string, string | number>,
  ) {
    super(tCurrent('error.api', { status, path, detail }));
    this.name = 'ApiError';
    this.status = status;
    this.path = path;
    this.code = code;
    this.detail = detail;
    this.params = params;
  }
}

export function buildStreamUrl(
  conn: DaemonConnection,
  streamUrlOrArtifactId: string,
): string {
  const base = conn.baseUrl.replace(/\/+$/, '');
  const raw = streamUrlOrArtifactId.startsWith('http://') || streamUrlOrArtifactId.startsWith('https://')
    ? streamUrlOrArtifactId
    : streamUrlOrArtifactId.startsWith('/')
      ? `${base}${streamUrlOrArtifactId}`
      : `${base}/v1/artifacts/${encodeURIComponent(streamUrlOrArtifactId)}/stream`;
  const url = new URL(raw);
  if (!url.searchParams.has('token')) {
    url.searchParams.set('token', conn.token);
  }
  return url.toString();
}

export function computeApproveAllPlan(cards: Card[]): ApproveAllPlan {
  const needsYou = cards.filter((c) => c.columnState === 'needs_you');
  const eligibleIds: string[] = [];
  const skippedRedlineIds: string[] = [];
  for (const card of needsYou) {
    if (card.riskLevel === 'high_redline') {
      skippedRedlineIds.push(card.id);
    } else {
      eligibleIds.push(card.id);
    }
  }
  return {
    eligibleIds,
    skippedRedlineIds,
    eligibleCount: eligibleIds.length,
    skippedRedlineCount: skippedRedlineIds.length,
  };
}

export class SolFactoryApi {
  readonly conn: DaemonConnection;

  constructor(conn: DaemonConnection) {
    this.conn = conn;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = `${this.conn.baseUrl}${path}`;
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${this.conn.token}`);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const res = await fetch(url, { ...init, headers });
    if (!res.ok) {
      let detail = res.statusText || tCurrent('error.requestFailed');
      let code = 'api_error';
      let params: Record<string, string | number> | undefined;
      try {
        const text = await res.text();
        if (text) {
          try {
            const parsed = JSON.parse(text) as Partial<ApiErrorEnvelope>;
            if (typeof parsed.error === 'string' && parsed.error.trim()) {
              code = parsed.error.trim();
            }
            detail = parsed.message ?? parsed.error ?? text;
            if (parsed.params && typeof parsed.params === 'object') {
              params = parsed.params;
            }
          } catch {
            detail = text;
          }
        }
      } catch {
        // Keep statusText
      }
      throw new ApiError(res.status, path, detail, code, params);
    }
    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }

  // Health
  getHealth(): Promise<HealthResponse> {
    return this.request<HealthResponse>('/v1/health');
  }

  // Dashboard
  getDashboard(repoId?: string): Promise<DashboardResponse> {
    const q = repoId ? `?repoId=${encodeURIComponent(repoId)}` : '';
    return this.request<DashboardResponse>(`/v1/dashboard${q}`);
  }

  // Projects & Repos
  inspectProject(rootPath: string): Promise<ProjectInspectResponse> {
    return this.request<ProjectInspectResponse>('/v1/projects/inspect', {
      method: 'POST',
      body: JSON.stringify({ rootPath }),
    });
  }

  listRepos(): Promise<Repo[]> {
    return this.request<Repo[]>('/v1/repos');
  }

  createRepo(body: CreateRepoRequest): Promise<Repo> {
    return this.request<Repo>('/v1/repos', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  updateRepo(id: string, body: Partial<CreateRepoRequest>): Promise<Repo> {
    return this.request<Repo>(`/v1/repos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  deleteRepo(id: string): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(`/v1/repos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  // Factories
  listFactories(repoId?: string): Promise<Factory[]> {
    const q = repoId ? `?repoId=${encodeURIComponent(repoId)}` : '';
    return this.request<Factory[]>(`/v1/factories${q}`);
  }

  createFactory(body: CreateFactoryRequest): Promise<Factory> {
    return this.request<Factory>('/v1/factories', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  getFactory(id: string, locale?: SupportedLocale): Promise<FactoryDetailResponse> {
    const loc = locale ?? getActiveLocale();
    return this.request<FactoryDetailResponse>(
      `/v1/factories/${encodeURIComponent(id)}?locale=${encodeURIComponent(loc)}`,
    );
  }

  updateFactory(id: string, body: Partial<Factory>): Promise<Factory> {
    return this.request<Factory>(`/v1/factories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  compileFactory(prompt: string, repoId: string): Promise<CompiledFactorySpec> {
    return this.request<CompiledFactorySpec>('/v1/factories/compile', {
      method: 'POST',
      body: JSON.stringify({ prompt, repoId }),
    });
  }

  startFactory(id: string): Promise<Factory> {
    return this.request<Factory>(`/v1/factories/${encodeURIComponent(id)}/start`, {
      method: 'POST',
    });
  }

  pauseFactory(id: string): Promise<Factory> {
    return this.request<Factory>(`/v1/factories/${encodeURIComponent(id)}/pause`, {
      method: 'POST',
    });
  }

  resumeFactory(id: string): Promise<Factory> {
    return this.request<Factory>(`/v1/factories/${encodeURIComponent(id)}/resume`, {
      method: 'POST',
    });
  }

  sendLeadMessage(id: string, text: string): Promise<{ ok: boolean; message: LeadMessage }> {
    return this.request<{ ok: boolean; message: LeadMessage }>(
      `/v1/factories/${encodeURIComponent(id)}/lead-message`,
      {
        method: 'POST',
        body: JSON.stringify({ text }),
      },
    );
  }

  // Cards & Approval Gates
  listFactoryCards(factoryId: string, locale?: SupportedLocale): Promise<Card[]> {
    const loc = locale ?? getActiveLocale();
    return this.request<Card[]>(
      `/v1/factories/${encodeURIComponent(factoryId)}/cards?locale=${encodeURIComponent(loc)}`,
    );
  }

  createCard(factoryId: string, body: CreateCardRequest): Promise<Card> {
    return this.request<Card>(`/v1/factories/${encodeURIComponent(factoryId)}/cards`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  updateCard(
    cardId: string,
    body: {
      rigorTier?: RigorTier;
      isBugFix?: boolean;
      arenaEnabled?: boolean;
      formalVerifyEnabled?: boolean;
      requiresUserLock?: boolean;
      dependsOnCardIds?: string[];
    },
  ): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    });
  }

  getCard(cardId: string, locale?: SupportedLocale): Promise<CardDetailResponse> {
    const loc = locale ?? getActiveLocale();
    return this.request<CardDetailResponse>(
      `/v1/cards/${encodeURIComponent(cardId)}?locale=${encodeURIComponent(loc)}`,
    );
  }

  getLeadChat(factoryId: string, locale?: SupportedLocale): Promise<LeadChatHistoryResponse> {
    const loc = locale ?? getActiveLocale();
    return this.request<LeadChatHistoryResponse>(
      `/v1/factories/${encodeURIComponent(factoryId)}/chat?locale=${encodeURIComponent(loc)}`,
    );
  }

  sendLeadChat(factoryId: string, body: LeadChatSendRequest): Promise<LeadChatSendResponse> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<LeadChatSendResponse>(
      `/v1/factories/${encodeURIComponent(factoryId)}/chat`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, locale: loc }),
      },
    );
  }

  sharpenPrompt(
    factoryId: string,
    body: Omit<SharpenRequest, 'factoryId'>,
  ): Promise<SharpenResult> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<SharpenResult>(
      `/v1/factories/${encodeURIComponent(factoryId)}/sharpen`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, factoryId, locale: loc }),
      },
    );
  }

  queueLeadChat(factoryId: string, body: LeadChatQueueRequest): Promise<LeadChatQueueResponse> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<LeadChatQueueResponse>(
      `/v1/factories/${encodeURIComponent(factoryId)}/chat/queue`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, locale: loc }),
      },
    );
  }

  getCardMessages(cardId: string, locale?: SupportedLocale): Promise<CardMessage[]> {
    const loc = locale ?? getActiveLocale();
    return this.request<CardMessage[]>(
      `/v1/cards/${encodeURIComponent(cardId)}/messages?locale=${encodeURIComponent(loc)}`,
    );
  }

  sendCardMessage(cardId: string, body: CardMessageSendRequest): Promise<CardMessageSendResponse> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<CardMessageSendResponse>(
      `/v1/cards/${encodeURIComponent(cardId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, locale: loc }),
      },
    );
  }

  reworkCardFromThread(
    cardId: string,
    body: CardReworkFromThreadRequest,
  ): Promise<CardReworkFromThreadResponse> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<CardReworkFromThreadResponse>(
      `/v1/cards/${encodeURIComponent(cardId)}/messages/to-rework`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, locale: loc }),
      },
    );
  }

  explainCard(cardId: string, locale?: SupportedLocale): Promise<CardExplainResponse> {
    const loc = locale ?? getActiveLocale();
    return this.request<CardExplainResponse>(
      `/v1/cards/${encodeURIComponent(cardId)}/explain`,
      {
        method: 'POST',
        body: JSON.stringify({ locale: loc }),
      },
    );
  }

  createCardSandbox(cardId: string): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/sandbox`, {
      method: 'POST',
    });
  }

  stageExternalFile(
    cardId: string,
    body: { targetPath: string; op: ExternalChangeOp; content?: string },
  ): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/stage-external`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  approveCard(cardId: string, explicitRedlineConfirm = false): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ explicitRedlineConfirm }),
    });
  }

  rejectCard(cardId: string, feedback: string, extractRule = false): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ feedback, extractRule }),
    });
  }

  rollbackCard(cardId: string): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/rollback`, {
      method: 'POST',
    });
  }

  approveAllFactory(factoryId: string): Promise<ApproveAllResponse> {
    return this.request<ApproveAllResponse>(
      `/v1/factories/${encodeURIComponent(factoryId)}/approve-all`,
      { method: 'POST' },
    );
  }

  approveAllGlobal(): Promise<ApproveAllResponse> {
    return this.request<ApproveAllResponse>('/v1/approvals/approve-all', {
      method: 'POST',
    });
  }

  // Intake
  quickDrop(repoId: string, text: string, factoryId?: string): Promise<{ cards: Card[] }> {
    return this.request<{ cards: Card[] }>('/v1/intake/quick-drop', {
      method: 'POST',
      body: JSON.stringify({ repoId, factoryId, text }),
    });
  }

  syncGithub(repoId: string, factoryId?: string): Promise<{ syncedCount: number; cards: Card[] }> {
    return this.request<{ syncedCount: number; cards: Card[] }>('/v1/intake/sync-github', {
      method: 'POST',
      body: JSON.stringify({ repoId, factoryId }),
    });
  }

  // Runs & Takeover
  listRuns(factoryId?: string, activeOnly?: boolean): Promise<AgentRun[]> {
    const params = new URLSearchParams();
    if (factoryId) params.set('factoryId', factoryId);
    if (activeOnly !== undefined) params.set('activeOnly', String(activeOnly));
    const q = params.toString() ? `?${params.toString()}` : '';
    return this.request<AgentRun[]>(`/v1/runs${q}`);
  }

  getRunLogs(runId: string, offset = 0, limit = 200): Promise<LogsResponse> {
    return this.request<LogsResponse>(
      `/v1/runs/${encodeURIComponent(runId)}/logs?offset=${offset}&limit=${limit}`,
    );
  }

  sendPtyInput(runId: string, data: string): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(`/v1/runs/${encodeURIComponent(runId)}/pty-input`, {
      method: 'POST',
      body: JSON.stringify({ data }),
    });
  }

  sendPtyResize(runId: string, rows: number, cols: number): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(`/v1/runs/${encodeURIComponent(runId)}/pty-resize`, {
      method: 'POST',
      body: JSON.stringify({ rows, cols }),
    });
  }

  browserTakeover(
    runId: string,
    body: {
      action: 'pause' | 'resume' | 'click' | 'type' | 'scroll';
      x?: number;
      y?: number;
      text?: string;
      dy?: number;
    },
  ): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(`/v1/runs/${encodeURIComponent(runId)}/browser-takeover`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  cancelRun(runId: string): Promise<{ ok: boolean }> {
    return this.request<{ ok: boolean }>(`/v1/runs/${encodeURIComponent(runId)}/cancel`, {
      method: 'POST',
    });
  }

  // Morning Briefing & Rule Steward
  getMorningBriefing(locale?: SupportedLocale): Promise<MorningBriefingResponse> {
    const loc = locale ?? getActiveLocale();
    return this.request<MorningBriefingResponse>(
      `/v1/morning-briefing?locale=${encodeURIComponent(loc)}`,
    );
  }

  listRules(repoId?: string, factoryId?: string): Promise<MemoryRule[]> {
    const params = new URLSearchParams();
    if (repoId) params.set('repoId', repoId);
    if (factoryId) params.set('factoryId', factoryId);
    const q = params.toString() ? `?${params.toString()}` : '';
    return this.request<MemoryRule[]>(`/v1/rules${q}`);
  }

  evaluateRule(body: EvaluateRuleRequest): Promise<MemoryRule> {
    return this.request<MemoryRule>('/v1/rules/evaluate', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  approveRule(id: string): Promise<MemoryRule> {
    return this.request<MemoryRule>(`/v1/rules/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
    });
  }

  ignoreRule(id: string): Promise<MemoryRule> {
    return this.request<MemoryRule>(`/v1/rules/${encodeURIComponent(id)}/ignore`, {
      method: 'POST',
    });
  }

  undoRule(id: string): Promise<MemoryRule> {
    return this.request<MemoryRule>(`/v1/rules/${encodeURIComponent(id)}/undo`, {
      method: 'POST',
    });
  }

  deleteRule(id: string): Promise<{ ok: boolean; id: string }> {
    return this.request<{ ok: boolean; id: string }>(`/v1/rules/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  }

  purgeArchivedRules(): Promise<{ ok: boolean; removedCount: number }> {
    return this.request<{ ok: boolean; removedCount: number }>('/v1/rules/purge-archived', {
      method: 'POST',
    });
  }

  translateRule(id: string): Promise<MemoryRule> {
    return this.request<MemoryRule>(`/v1/rules/${encodeURIComponent(id)}/translate`, {
      method: 'POST',
    });
  }

  // Settings
  getRedlines(): Promise<RedlineConfig> {
    return this.request<RedlineConfig>('/v1/settings/redlines');
  }

  putRedlines(body: RedlineConfig): Promise<RedlineConfig> {
    return this.request<RedlineConfig>('/v1/settings/redlines', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  restoreRule(id: string): Promise<MemoryRule> {
    return this.request<MemoryRule>(`/v1/rules/${encodeURIComponent(id)}/restore`, {
      method: 'POST',
    });
  }

  getRouting(): Promise<RoleRoutingConfig> {
    return this.request<RoleRoutingConfig>('/v1/settings/routing');
  }

  putRouting(body: RoleRoutingConfig): Promise<RoleRoutingConfig> {
    return this.request<RoleRoutingConfig>('/v1/settings/routing', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  setRuntimeSecrets(body: {
    anthropicApiKey?: string | null;
    openaiApiKey?: string | null;
  }): Promise<RuntimeSecretsResponse> {
    return this.request<RuntimeSecretsResponse>('/v1/settings/runtime-secrets', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // V2 Intelligent Core — Verifier Skills, Evidence Ladder & Night Shift
  getVerifierSkill(repoId: string): Promise<VerifierSkillStatus> {
    return this.request<VerifierSkillStatus>(
      `/v1/repos/${encodeURIComponent(repoId)}/verifier-skill`,
    );
  }

  bootstrapVerifierSkill(
    repoId: string,
    body: { appName?: string } = {},
  ): Promise<VerifierSkillStatus> {
    return this.request<VerifierSkillStatus>(
      `/v1/repos/${encodeURIComponent(repoId)}/verifier-skill/bootstrap`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  auditVerifierSkill(repoId: string): Promise<VerifierSkillStatus> {
    return this.request<VerifierSkillStatus>(
      `/v1/repos/${encodeURIComponent(repoId)}/verifier-skill/audit`,
      {
        method: 'POST',
      },
    );
  }

  submitReproCheck(
    cardId: string,
    body: {
      phase: 'before' | 'after' | 'rollback_hypothesis';
      command: string;
      exitCode?: number;
      outputSnippet?: string;
      hypothesisNote?: string;
    },
  ): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/repro-check`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  submitSelfClean(
    cardId: string,
    body: { deslopPassed: boolean; noCommentsPassed: boolean; summary?: string },
  ): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/self-clean`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  submitEvidenceReport(
    cardId: string,
    body: {
      oneSafetyFact: string;
      proofLevel: EvidenceLevel;
      confirmedDefects: ConfirmedDefect[];
      filteredNitpickCount: number;
      architectSketch?: string;
      blastRadiusSummary?: string;
    },
  ): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/evidence-report`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  getNightShiftTrail(factoryId: string): Promise<{
    predicate: NightShiftPredicate | null;
    rows: NightShiftTsvRow[];
  }> {
    return this.request<{ predicate: NightShiftPredicate | null; rows: NightShiftTsvRow[] }>(
      `/v1/factories/${encodeURIComponent(factoryId)}/night-shift/trail`,
    );
  }

  putNightShiftPredicate(factoryId: string, body: NightShiftPredicate): Promise<Factory> {
    return this.request<Factory>(
      `/v1/factories/${encodeURIComponent(factoryId)}/night-shift/predicate`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    );
  }

  appendNightShiftTsv(
    factoryId: string,
    body: AppendNightShiftTsvRequest,
  ): Promise<NightShiftTsvRow> {
    return this.request<NightShiftTsvRow>(
      `/v1/factories/${encodeURIComponent(factoryId)}/night-shift/tsv`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  // V2 Rule Steward & Dual-Track Translation
  createHardeningCard(
    ruleId: string,
    body: { factoryId: string },
  ): Promise<{ rule: MemoryRule; card: Card }> {
    return this.request<{ rule: MemoryRule; card: Card }>(
      `/v1/rules/${encodeURIComponent(ruleId)}/create-hardening-card`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  resolveRuleConflict(
    ruleId: string,
    body: {
      resolution: 'keep_new' | 'keep_existing' | 'merge';
      mergedCanonicalEn?: string;
      mergedDisplayZh?: string;
    },
  ): Promise<MemoryRule> {
    return this.request<MemoryRule>(
      `/v1/rules/${encodeURIComponent(ruleId)}/resolve-conflict`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  auditProseFat(
    repoId: string,
    body: { targetFile?: string } = {},
  ): Promise<ProseFatAuditResponse> {
    return this.request<ProseFatAuditResponse>(
      `/v1/repos/${encodeURIComponent(repoId)}/rules/fat-audit`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  trimProseFat(
    repoId: string,
    body: { targetFile?: string; linesToRemove: string[] },
  ): Promise<{ ok: boolean; removedCount: number; targetFile: string }> {
    return this.request<{ ok: boolean; removedCount: number; targetFile: string }>(
      `/v1/repos/${encodeURIComponent(repoId)}/rules/fat-trim`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  translateCard(cardId: string, body: { force?: boolean } = {}): Promise<Card> {
    return this.request<Card>(`/v1/cards/${encodeURIComponent(cardId)}/translate`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // V2 Orthogonal Delivery Architecture
  updateProtectedBoundary(repoId: string, body: ProtectedBoundaryConfig): Promise<Repo> {
    return this.request<Repo>(
      `/v1/repos/${encodeURIComponent(repoId)}/protected-boundary`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      },
    );
  }

  checkCardCompat(
    cardId: string,
    body: { diffText?: string; changedFiles?: string[] } = {},
  ): Promise<{
    ok: boolean;
    violations: string[];
    requiresDecisionFork: boolean;
    decisionCard?: DecisionForkCard;
  }> {
    return this.request<{
      ok: boolean;
      violations: string[];
      requiresDecisionFork: boolean;
      decisionCard?: DecisionForkCard;
    }>(`/v1/cards/${encodeURIComponent(cardId)}/check-compat`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  lockUpstreamCard(cardId: string): Promise<{ card: Card; unlockedCardIds: string[] }> {
    return this.request<{ card: Card; unlockedCardIds: string[] }>(
      `/v1/cards/${encodeURIComponent(cardId)}/lock-upstream`,
      {
        method: 'POST',
      },
    );
  }

  validateStaging(
    factoryId: string,
    body: {
      title: string;
      description?: string;
      stagingMode: StagingMode;
      stagingEvidence?: StagingEvidence;
    },
  ): Promise<{ allowed: boolean; code?: string; message?: string }> {
    return this.request<{ allowed: boolean; code?: string; message?: string }>(
      `/v1/factories/${encodeURIComponent(factoryId)}/validate-staging`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  listFactoryDecisions(factoryId: string): Promise<DecisionForkCard[]> {
    return this.request<DecisionForkCard[]>(
      `/v1/factories/${encodeURIComponent(factoryId)}/decisions`,
    );
  }

  createDecisionFork(
    factoryId: string,
    body: CreateDecisionForkRequest,
  ): Promise<DecisionForkCard> {
    return this.request<DecisionForkCard>(
      `/v1/factories/${encodeURIComponent(factoryId)}/decisions`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  resolveDecisionFork(
    decisionId: string,
    body: { optionId: 'option_a' | 'option_b' },
  ): Promise<DecisionForkCard> {
    return this.request<DecisionForkCard>(
      `/v1/decisions/${encodeURIComponent(decisionId)}/resolve`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  // V4 Pillar A: Merge Train & Zero-Pollution Verifier Skills
  startMergeTrain(
    factoryId: string,
    body: { cardIds?: string[]; nightShift?: boolean; rigorOverride?: RigorTier } = {},
  ): Promise<MergeTrainBatch> {
    return this.request<MergeTrainBatch>(
      `/v1/factories/${encodeURIComponent(factoryId)}/merge-train/start`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  listMergeTrainBatches(factoryId: string): Promise<MergeTrainBatch[]> {
    return this.request<MergeTrainBatch[]>(
      `/v1/factories/${encodeURIComponent(factoryId)}/merge-train`,
    );
  }

  getMergeTrainBatch(batchId: string): Promise<MergeTrainBatch> {
    return this.request<MergeTrainBatch>(
      `/v1/merge-train/${encodeURIComponent(batchId)}`,
    );
  }

  landMergeTrainBatch(
    batchId: string,
    body: { nightShift?: boolean; explicitRedlineConfirm?: boolean } = {},
  ): Promise<MergeTrainBatch> {
    return this.request<MergeTrainBatch>(
      `/v1/merge-train/${encodeURIComponent(batchId)}/land`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  rollbackMergeTrainBatch(batchId: string): Promise<MergeTrainBatch> {
    return this.request<MergeTrainBatch>(
      `/v1/merge-train/${encodeURIComponent(batchId)}/rollback`,
      {
        method: 'POST',
      },
    );
  }

  resolveMergeTrainConflict(
    batchId: string,
    itemId: string,
    body: { optionId: 'option_a' | 'option_b'; resolutionNote?: string },
  ): Promise<MergeTrainBatch> {
    return this.request<MergeTrainBatch>(
      `/v1/merge-train/${encodeURIComponent(batchId)}/items/${encodeURIComponent(itemId)}/resolve-conflict`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  exportVerifierSkill(repoId: string): Promise<VerifierSkillStatus> {
    return this.request<VerifierSkillStatus>(
      `/v1/repos/${encodeURIComponent(repoId)}/verifier-skill/export`,
      {
        method: 'POST',
      },
    );
  }

  classifyVerifierDrift(
    repoId: string,
    body: { failureOutput?: string; command?: string } = {},
  ): Promise<VerifierDriftReport> {
    return this.request<VerifierDriftReport>(
      `/v1/repos/${encodeURIComponent(repoId)}/verifier-skill/classify-drift`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  // V4 Pillar B: Cross-Project Memory Weaving Engine
  listMemoryEntries(params?: {
    scope?: MemoryScope;
    stackTag?: string;
    repoId?: string;
  }): Promise<MemoryEntryV4[]> {
    const qs = new URLSearchParams();
    if (params?.scope) qs.set('scope', params.scope);
    if (params?.stackTag) qs.set('stackTag', params.stackTag);
    if (params?.repoId) qs.set('repoId', params.repoId);
    const q = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<MemoryEntryV4[]>(`/v1/memory/entries${q}`);
  }

  createMemoryEntry(body: {
    scope: MemoryScope;
    stackTag?: string;
    repoId?: string;
    canonicalEn: string;
    displayZh: string;
  }): Promise<MemoryEntryV4> {
    return this.request<MemoryEntryV4>('/v1/memory/entries', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  retireMemoryEntry(entryId: string): Promise<MemoryEntryV4> {
    return this.request<MemoryEntryV4>(
      `/v1/memory/entries/${encodeURIComponent(entryId)}/retire`,
      {
        method: 'POST',
      },
    );
  }

  translateMemoryEntry(entryId: string): Promise<MemoryEntryV4> {
    return this.request<MemoryEntryV4>(
      `/v1/memory/entries/${encodeURIComponent(entryId)}/translate`,
      {
        method: 'POST',
      },
    );
  }

  listWeaveRuns(): Promise<WeaveRunReport[]> {
    return this.request<WeaveRunReport[]>('/v1/memory/weave-runs');
  }

  runMemoryWeave(
    body: { trigger?: 'manual' | 'weekly_auto'; repoIds?: string[] } = {},
  ): Promise<WeaveRunReport> {
    return this.request<WeaveRunReport>('/v1/memory/weave', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  undoWeaveRun(runId: string): Promise<WeaveRunReport> {
    return this.request<WeaveRunReport>(
      `/v1/memory/weave-runs/${encodeURIComponent(runId)}/undo`,
      {
        method: 'POST',
      },
    );
  }

  decideWeaveItem(
    runId: string,
    itemId: string,
    body: { approve: boolean; replaceEntryId?: string },
  ): Promise<WeaveRunReport> {
    return this.request<WeaveRunReport>(
      `/v1/memory/weave-runs/${encodeURIComponent(runId)}/items/${encodeURIComponent(itemId)}/decide`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
    );
  }

  getMemoryBriefingSummary(): Promise<MemoryWeaveBriefingSummary | null> {
    return this.request<MemoryWeaveBriefingSummary | null>('/v1/memory/briefing-summary');
  }

  getRepoStackFingerprint(repoId: string): Promise<{
    repoId: string;
    stackFingerprint: string[];
    verifierStorageScope: VerifierStorageScope;
  }> {
    return this.request<{
      repoId: string;
      stackFingerprint: string[];
      verifierStorageScope: VerifierStorageScope;
    }>(`/v1/repos/${encodeURIComponent(repoId)}/stack-fingerprint`);
  }

  // V4 Pillar C: Dynamic Engine Discovery, Tier Pools, Specialty Routing, cc-switch, Auth & Proxy
  getEnginesDiscovery(): Promise<{
    engines: EngineStatus[];
    tierPools: TierPoolConfig;
    proxy: ProxyConfig;
    modelsCacheUpdatedAt: number | null;
    modelsRefreshing: boolean;
  }> {
    return this.request<{
      engines: EngineStatus[];
      tierPools: TierPoolConfig;
      proxy: ProxyConfig;
      modelsCacheUpdatedAt: number | null;
      modelsRefreshing: boolean;
    }>('/v1/engines/discovery');
  }

  refreshEngineModels(): Promise<{
    started: boolean;
    modelsCacheUpdatedAt: number | null;
    modelsRefreshing: boolean;
  }> {
    return this.request<{
      started: boolean;
      modelsCacheUpdatedAt: number | null;
      modelsRefreshing: boolean;
    }>('/v1/engines/refresh-models', {
      method: 'POST',
    });
  }

  probeEngineAuth(): Promise<{ engines: EngineStatus[] }> {
    return this.request<{ engines: EngineStatus[] }>('/v1/engines/probe-auth', {
      method: 'POST',
    });
  }

  getTierPools(): Promise<TierPoolConfig> {
    return this.request<TierPoolConfig>('/v1/settings/tier-pools');
  }

  getSpecialtyRouting(): Promise<{ preferences: SpecialtyPreference[] }> {
    return this.request<{ preferences: SpecialtyPreference[] }>('/v1/settings/specialty-routing');
  }

  putSpecialtyRouting(body: {
    preferences: SpecialtyPreference[];
  }): Promise<{ preferences: SpecialtyPreference[] }> {
    return this.request<{ preferences: SpecialtyPreference[] }>('/v1/settings/specialty-routing', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  putClaudeChannelTier(body: { overrideTier: CapabilityTier | null }): Promise<ClaudeChannelInfo> {
    return this.request<ClaudeChannelInfo>('/v1/settings/claude-channel-tier', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  getProxyConfig(): Promise<ProxyConfig> {
    return this.request<ProxyConfig>('/v1/settings/proxy');
  }

  putProxyConfig(body: {
    mode: ProxyMode;
    manualHttpProxy?: string | null;
    manualHttpsProxy?: string | null;
    manualAllProxy?: string | null;
    noProxy?: string;
  }): Promise<ProxyConfig> {
    return this.request<ProxyConfig>('/v1/settings/proxy', {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }

  resolveEngineRoute(body: ResolveRouteRequest): Promise<ResolveRouteResponse> {
    return this.request<ResolveRouteResponse>('/v1/engines/resolve-route', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  // AI Judge & Holdout Harness
  getCardJudge(cardId: string, locale?: SupportedLocale): Promise<JudgeReport> {
    const loc = locale ?? getActiveLocale();
    return this.request<JudgeReport>(
      `/v1/cards/${encodeURIComponent(cardId)}/judge?locale=${encodeURIComponent(loc)}`,
    );
  }

  getCardJudgePublicContract(cardId: string, locale?: SupportedLocale): Promise<JudgeContract> {
    const loc = locale ?? getActiveLocale();
    return this.request<JudgeContract>(
      `/v1/cards/${encodeURIComponent(cardId)}/judge/public-contract?locale=${encodeURIComponent(loc)}`,
    );
  }

  prepareCardJudge(cardId: string, body: PrepareJudgeRequest = {}): Promise<JudgeReport> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<JudgeReport>(
      `/v1/cards/${encodeURIComponent(cardId)}/judge/prepare`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, locale: loc }),
      },
    );
  }

  runCardJudgeSelfCheck(cardId: string): Promise<JudgeReport> {
    return this.request<JudgeReport>(
      `/v1/cards/${encodeURIComponent(cardId)}/judge/self-check`,
      {
        method: 'POST',
      },
    );
  }

  evaluateCardJudge(
    cardId: string,
    body: EvaluateJudgeRequest = {},
  ): Promise<JudgeEvaluateResponse> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<JudgeEvaluateResponse>(
      `/v1/cards/${encodeURIComponent(cardId)}/judge/evaluate`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, locale: loc }),
      },
    );
  }

  lockCardDirection(
    cardId: string,
    body: LockDirectionRequest,
  ): Promise<LockDirectionResponse> {
    const loc = body.locale ?? getActiveLocale();
    return this.request<LockDirectionResponse>(
      `/v1/cards/${encodeURIComponent(cardId)}/judge/lock-direction`,
      {
        method: 'POST',
        body: JSON.stringify({ ...body, locale: loc }),
      },
    );
  }

  artifactStreamUrl(streamUrlOrArtifactId: string): string {
    return buildStreamUrl(this.conn, streamUrlOrArtifactId);
  }
}
