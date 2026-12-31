export type EngineId = 'agy_acp' | 'agy_headless' | 'codex' | 'claude' | 'zcode';
export type RepoKind = 'web' | 'cli' | 'library' | 'fullstack';
export type WorkspaceKind = 'git_repo' | 'mixed_workspace' | 'plain_dir';
export type SandboxMode = 'git_worktree' | 'apfs_sandbox';
export type ExternalChangeOp = 'create' | 'modify' | 'delete';
export type FactoryPreset = 'build_loop' | 'proof_lab' | 'slop_patrol' | 'night_shift' | 'outer_loop' | 'custom';
export type FactoryStatus = 'idle' | 'running' | 'paused';
export type ApprovalMode = 'human_gate' | 'ai_gatekeeper_low_risk';
export type ColumnState = 'planned' | 'building' | 'proving' | 'needs_you' | 'merged' | 'cancelled';
export type RiskLevel = 'low' | 'high_redline';
export type GatekeeperStatus = 'PASS' | 'FAIL' | 'RISK';
export type RuleVerdict = 'AUTO_APPLY' | 'NEEDS_YOU' | 'REJECT';
export type RuleStatus = 'pending' | 'active' | 'reverted' | 'rejected';
export type RunStatus = 'starting' | 'running' | 'waiting_human' | 'done' | 'failed' | 'killed';
export type PaneKind = 'browser' | 'terminal' | 'recorder' | 'lead';
export type ArtifactKind = 'video_mp4' | 'before_mp4' | 'after_mp4' | 'screenshot_before' | 'screenshot_after' | 'breaker_json' | 'terminal_log' | 'diff_patch';
export type ChatRigorTier = 'auto' | 'light' | 'standard' | 'strict';
export type EvidenceTier = 'none' | 'diff_only' | 'tests_passed' | 'breaker_verified' | 'visual_proof';
export type CardMessageKind = 'chat' | 'steer' | 'rework_request' | 'explain' | 'restatement' | 'system';
export type CardStageStep = 'reproduce' | 'code' | 'clean' | 'verify';
export type SupportedLocale = 'zh-CN' | 'en-US';

export interface EngineStatus {
  id: EngineId;
  label: string;
  binaryPath: string | null;
  version: string | null;
  available: boolean;
  authMode: 'api_key' | 'cli_login' | 'acp_session' | 'missing';
  nightShiftAllowed: boolean;
  complianceNote: string;
  complianceCode?: string;
  authProbeStatus?: AuthProbeStatus;
  authDetail?: string | null;
  loginCommand?: string | null;
  channelInfo?: ClaudeChannelInfo | null;
  discoveredModels?: DiscoveredModelEntry[];
}

export interface HealthResponse {
  ok: boolean;
  version: string;
  bloodVersion: string;
  protocolVersion: string;
  dataDir: string;
  pid: number;
  uptimeMs: number;
  engines: EngineStatus[];
  tierPools?: TierPoolConfig;
  proxy?: ProxyConfig;
  modelsCacheUpdatedAt?: number | null;
  modelsRefreshing?: boolean;
}

export interface DeliveryPolicy {
  targetBranch: string;
  autoCommit: boolean;
  autoPush: boolean;
  openPr: boolean;
}

export interface DetectedSubRepo {
  name: string;
  relPath: string;
  rootPath: string;
  defaultBranch: string;
  repoKind: RepoKind;
}

export interface ProjectInspectRequest {
  rootPath: string;
}

export interface ProjectInspectResponse {
  rootPath: string;
  exists: boolean;
  isDir: boolean;
  suggestedName: string;
  workspaceKind: WorkspaceKind;
  hasGitRoot: boolean;
  defaultBranch: string | null;
  suggestedRepoKind: RepoKind;
  suggestedDevCommand: string | null;
  suggestedDevUrl: string | null;
  suggestedTestCommand: string | null;
  suggestedLintCommand: string | null;
  subRepos: DetectedSubRepo[];
}

export interface ExternalFileChange {
  targetPath: string;
  stagedPath: string | null;
  op: ExternalChangeOp;
  sensitive: boolean;
  existsAtTarget: boolean;
  reasonCode: string | null;
}

export interface SubRepoCommitRecord {
  relPath: string;
  rootPath: string;
  targetBranch: string;
  baseSha: string;
  mergeSha: string;
}

export interface ApiErrorEnvelope {
  error: string;
  message: string;
  params?: Record<string, string | number>;
}

export interface ProtectedBoundaryConfig {
  protectedPaths: string[];
  onlineCompatRequired: boolean;
}

export type RigorTier = 'fast' | 'standard' | 'rigorous';
export type EvidenceLevel = 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
export type ReproStatus =
  | 'not_required'
  | 'pending_before'
  | 'before_failed'
  | 'after_passed'
  | 'hypothesis_rolled_back';
export type SelfCleanGateStatus = 'pending' | 'passed' | 'failed' | 'skipped';
export type RuleSourceKind =
  | 'human_reject'
  | 'post_merge_rollback'
  | 'repeated_breaker_fail'
  | 'consecutive_rework'
  | 'manual';
export type CodificationLevel =
  | 'type_constraint'
  | 'lint_rule'
  | 'unit_test'
  | 'redline_pattern'
  | 'prose_agents_md';
export type StagingMode =
  | 'ship_complete'
  | 'unvalidated_hypothesis'
  | 'external_hard_blocker';
export type DecisionForkKind =
  | 'boundary_breach'
  | 'unvalidated_sunk_cost_hypothesis'
  | 'merge_intent_conflict';
export type DecisionForkStatus = 'pending' | 'resolved';
export type TranslationStatus = 'none' | 'pending' | 'ready' | 'failed';

export interface ConfirmedDefect {
  id: string;
  title: string;
  command: string;
  outputSnippet: string;
  severity: 'critical' | 'high' | 'medium';
  breaksIntent: boolean;
}

export interface GatekeeperEvidenceReport {
  oneSafetyFact: string;
  proofLevel: EvidenceLevel;
  confirmedDefects: ConfirmedDefect[];
  filteredNitpickCount: number;
  reproBeforeCommand: string | null;
  reproBeforeExitCode: number | null;
  reproAfterExitCode: number | null;
  rolledBackHypotheses: string[];
  deslopStatus: SelfCleanGateStatus;
  noCommentsStatus: SelfCleanGateStatus;
  architectSketch: string | null;
  blastRadiusSummary: string | null;
  generatedAt: number;
}

export interface NightShiftPredicate {
  id: string;
  description: string;
  checkCommand: string;
  targetCondition: string;
  met: boolean;
  lastCheckedAt: number | null;
}

export interface NightShiftTsvRow {
  id: string;
  factoryId: string;
  cardId: string | null;
  iteration: number;
  summary: string;
  predicateAdvanced: boolean;
  predicateMet: boolean;
  discardedItems: string;
  verifiabilityTier?: VerifiabilityTier | null;
  judgeVerdict?: JudgeVerdict | null;
  judgeScore?: number | null;
  judgeBestScore?: number | null;
  judgeAction?: JudgeOutcomeAction | null;
  ts: number;
}

export interface VerifierSkillStatus {
  repoId: string;
  appName: string;
  skillDir: string;
  exists: boolean;
  hasLaunch: boolean;
  hasDoctor: boolean;
  hasDrive: boolean;
  hasEvidence: boolean;
  hasCleanup: boolean;
  featureMapFiles: string[];
  missingSections: string[];
  lastAuditedAt: number | null;
}

export interface HardeningCardProposal {
  title: string;
  description: string;
  codificationLevel: CodificationLevel;
  createdCardId: string | null;
}

export interface ProseFatAuditItem {
  ruleLine: string;
  targetFile: string;
  coveredBy: string;
  reason: string;
  removable: boolean;
}

export interface ProseFatAuditResponse {
  repoId: string;
  targetFile: string;
  items: ProseFatAuditItem[];
  scannedLines: number;
  auditedAt: number;
}

export interface StagingEvidence {
  mode: StagingMode;
  hypothesisStatement?: string | null;
  sunkCostAssetsAtRisk?: string[];
  externalBlockerRef?: string | null;
  rationale: string;
}

export interface DecisionForkOption {
  id: 'option_a' | 'option_b';
  label: string;
  labelZh?: string | null;
  summary: string;
  summaryZh?: string | null;
  blastRadius: string;
  sunkCostImpact: string;
  actionKind:
    | 'refactor_within_boundary'
    | 'approve_boundary_override'
    | 'prototype_and_lock_first'
    | 'ship_complete_directly';
}

export interface DecisionForkCard {
  id: string;
  factoryId: string;
  cardId: string | null;
  kind: DecisionForkKind;
  title: string;
  titleZh?: string | null;
  summary: string;
  summaryZh?: string | null;
  blastRadius: string;
  sunkCostRisk: string;
  options: [DecisionForkOption, DecisionForkOption];
  status: DecisionForkStatus;
  chosenOptionId: 'option_a' | 'option_b' | null;
  resolvedAt: number | null;
  createdAt: number;
}

export interface CreateDecisionForkRequest {
  cardId?: string | null;
  kind: DecisionForkKind;
  title: string;
  titleZh?: string | null;
  summary: string;
  summaryZh?: string | null;
  blastRadius: string;
  sunkCostRisk: string;
  options: [DecisionForkOption, DecisionForkOption];
}

export interface AppendNightShiftTsvRequest {
  cardId?: string | null;
  iteration: number;
  summary: string;
  predicateAdvanced: boolean;
  predicateMet: boolean;
  discardedItems: string;
}

export interface Repo {
  id: string;
  name: string;
  rootPath: string;
  defaultBranch: string;
  repoKind: RepoKind;
  workspaceKind?: WorkspaceKind;
  extraDirs?: string[];
  devCommand: string | null;
  devUrl: string | null;
  testCommand: string | null;
  lintCommand: string | null;
  deliveryPolicy: DeliveryPolicy;
  protectedBoundary?: ProtectedBoundaryConfig;
  stackFingerprint?: string[];
  verifierStorageScope?: VerifierStorageScope;
  createdAt: number;
}

export interface CreateRepoRequest {
  name: string;
  rootPath: string;
  defaultBranch?: string;
  repoKind?: RepoKind;
  workspaceKind?: WorkspaceKind;
  extraDirs?: string[];
  devCommand?: string | null;
  devUrl?: string | null;
  testCommand?: string | null;
  lintCommand?: string | null;
  deliveryPolicy?: Partial<DeliveryPolicy>;
  protectedBoundary?: ProtectedBoundaryConfig;
}

export interface CompiledRole {
  roleName: string;
  engine: EngineId;
  model: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh';
  readOnly: boolean;
  responsibility: string;
}

export interface CompiledFactorySpec {
  goal: string;
  roles: CompiledRole[];
  workflow: string[];
  checks: string[];
  limits: string[];
  brain: string[];
}

export interface Factory {
  id: string;
  repoId: string;
  name: string;
  preset: FactoryPreset;
  leadName: string;
  leadAvatar: string;
  leadRole: string;
  goal: string;
  status: FactoryStatus;
  approvalMode: ApprovalMode;
  maxConcurrency: number;
  spec: CompiledFactorySpec;
  workingCount: number;
  needsYouCount: number;
  redlineCount: number;
  mergedToday: number;
  activeActivity: string;
  defaultRigorTier?: RigorTier;
  nightShiftPredicate?: NightShiftPredicate | null;
  stagePromptSummaryZh?: string | null;
  rawStagePromptEn?: string | null;
  createdAt: number;
}

export interface CreateFactoryRequest {
  repoId: string;
  name: string;
  preset?: FactoryPreset;
  leadName?: string;
  leadAvatar?: string;
  leadRole?: string;
  goal: string;
  approvalMode?: ApprovalMode;
  maxConcurrency?: number;
  defaultRigorTier?: RigorTier;
  nightShiftPredicate?: NightShiftPredicate | null;
  spec?: CompiledFactorySpec;
}

export interface Card {
  id: string;
  factoryId: string;
  repoId: string;
  seqNumber: number;
  title: string;
  description: string;
  columnState: ColumnState;
  assignedRole: string | null;
  worktreePath: string | null;
  branchName: string | null;
  sandboxMode?: SandboxMode | null;
  snapshotPath?: string | null;
  externalChanges?: ExternalFileChange[];
  subRepoCommits?: SubRepoCommitRecord[];
  riskLevel: RiskLevel;
  riskReasons: string[];
  retryCount: number;
  baseSha: string | null;
  mergeSha: string | null;
  prUrl: string | null;
  gatekeeperStatus: GatekeeperStatus | null;
  gatekeeperNotes: string | null;
  explicitHumanApproved: boolean;
  reverted: boolean;
  rigorTier?: RigorTier;
  effectiveRigorTier?: RigorTier;
  rigorAutoEscalated?: boolean;
  rigorEscalationReason?: string | null;
  isBugFix?: boolean;
  reproStatus?: ReproStatus;
  arenaEnabled?: boolean;
  formalVerifyEnabled?: boolean;
  titleZh?: string | null;
  descriptionZh?: string | null;
  translationStatus?: TranslationStatus;
  dependsOnCardIds?: string[];
  dependencyLocked?: boolean;
  blockingUpstreamIds?: string[];
  requiresUserLock?: boolean;
  lockedByUserAt?: number | null;
  stagingMode?: StagingMode;
  stagingEvidence?: StagingEvidence | null;
  evidenceReport?: GatekeeperEvidenceReport | null;
  leadRestatement?: string | null;
  acceptanceCriteria?: string[];
  protectedBoundaries?: string[];
  humanSummary?: HumanSummary | null;
  chatRigorTier?: ChatRigorTier;
  blockedBy?: DependencyLockInfo[];
  currentStage?: CardStageStep | null;
  mergeBatchId?: string | null;
  mergeTrainStatus?: MergeTrainItemStatus | null;
  taskSpecialty?: TaskSpecialty | null;
  effectiveEngine?: EngineId | null;
  effectiveModel?: string | null;
  effectiveEffort?: string | null;
  channelLabel?: string | null;
  ableToFailMermaid?: string | null;
  verifiabilityTier?: VerifiabilityTier;
  judgeVerdict?: JudgeVerdict | null;
  judgeMode?: JudgeMode | null;
  judgeAntiCheatStatus?: AntiCheatStatus | null;
  judgeBestScore?: number | null;
  judgeCurrentRound?: number;
  judgeMaxRounds?: number;
  nightShiftAutoLandAllowed?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CreateCardRequest {
  title: string;
  description?: string;
  assignedRole?: string;
  rigorTier?: RigorTier;
  isBugFix?: boolean;
  arenaEnabled?: boolean;
  formalVerifyEnabled?: boolean;
  dependsOnCardIds?: string[];
  requiresUserLock?: boolean;
  stagingMode?: StagingMode;
  stagingEvidence?: StagingEvidence | null;
  leadRestatement?: string;
  acceptanceCriteria?: string[];
  chatRigorTier?: ChatRigorTier;
  blockedByCardIds?: string[];
}

export interface AgentRun {
  id: string;
  factoryId: string;
  cardId: string | null;
  roleName: string;
  engine: EngineId;
  model: string | null;
  effort: string | null;
  status: RunStatus;
  sessionRef: string | null;
  paneKind: PaneKind;
  activity: string;
  startedAt: number;
  endedAt: number | null;
}

export interface ProofArtifact {
  id: string;
  cardId: string;
  runId: string;
  kind: ArtifactKind;
  filePath: string;
  mimeType: string;
  byteSize: number;
  durationMs: number | null;
  gatekeeperStatus: GatekeeperStatus | null;
  gatekeeperNotes: string | null;
  streamUrl: string;
  createdAt: number;
}

export interface BreakerFinding {
  check: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface BreakerReport {
  url: string;
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  checks: BreakerFinding[];
  passed: boolean;
  capturedAt: number;
}

export interface MemoryRule {
  id: string;
  repoId: string | null;
  factoryId: string | null;
  sourceCardId: string | null;
  ruleText: string;
  targetFile: string | null;
  verdict: RuleVerdict;
  reason: string;
  status: RuleStatus;
  appliedPatch: string | null;
  canonicalEn?: string | null;
  displayZh?: string | null;
  sourceKind?: RuleSourceKind;
  codificationLevel?: CodificationLevel | null;
  conflictWithRuleId?: string | null;
  conflictSummary?: string | null;
  duplicateOfRuleId?: string | null;
  hardeningProposal?: HardeningCardProposal | null;
  llmEngine?: string | null;
  createdAt: number;
}

export interface LeadMessage {
  id: string;
  factoryId: string;
  role: 'user' | 'lead' | 'system';
  text: string;
  ts: number;
}

export interface AuditEvent {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  actor: string;
  detail: string;
  ts: number;
}

export interface CardDetailResponse {
  card: Card;
  artifacts: ProofArtifact[];
  breakerReport: BreakerReport | null;
  diffPatch: string;
  runs: AgentRun[];
  auditEvents: AuditEvent[];
  cardMessages?: CardMessage[];
  taskContract?: TaskContract | null;
  humanSummary?: HumanSummary | null;
  blockedBy?: DependencyLockInfo[];
  judgeReport?: JudgeReport | null;
}

export interface FactoryDetailResponse {
  factory: Factory;
  repo: Repo;
  cards: Card[];
  activeRuns: AgentRun[];
  memoryRules: MemoryRule[];
  leadMessages: LeadMessage[];
  decisionCards?: DecisionForkCard[];
  verifierSkill?: VerifierSkillStatus | null;
  nightShiftTrail?: NightShiftTsvRow[];
}

export interface DailyThroughput {
  date?: string;
  label: string;
  count: number;
}

export interface LeadBotSummary {
  name: string;
  role: string;
  avatar: string;
  color: string;
  agentCount: number;
  statusText: string;
  activeCount: number;
  needsYouCount: number;
  factoryId: string;
}

export interface BrainAsset {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  kind: 'skill' | 'verify' | 'rules' | 'runner';
}

export interface DashboardResponse {
  mergedTotal: number;
  mergedThisMonth: number;
  rollbackRatePct: number;
  throughputSeries: DailyThroughput[];
  repos: Repo[];
  factories: Factory[];
  leadBots: LeadBotSummary[];
  workingCount: number;
  needsYouCount: number;
  redlineCount: number;
  totalAgents: number;
  brainAssets: BrainAsset[];
}

export interface ApproveAllResponse {
  approvedIds: string[];
  skippedRedlineIds: string[];
}

export interface MorningBriefingResponse {
  autoMerged: Array<{
    card: Card;
    proofArtifactId: string | null;
    proofStreamUrl: string | null;
    humanSummary?: HumanSummary | null;
  }>;
  pendingRedlines: Card[];
  pendingRules: MemoryRule[];
  rejectedNoiseCount: number;
  nightShiftTrail?: NightShiftTsvRow[];
  nightShiftPredicates?: NightShiftPredicate[];
  pendingDecisions?: DecisionForkCard[];
  memoryWeaveAutoSummary?: MemoryWeaveBriefingSummary | null;
  mergeTrainLandedBatches?: MergeTrainBatch[];
  generatedAt: number;
}

export interface RedlineConfig {
  pathPatterns: string[];
  contentPatterns: string[];
  maxFiles: number;
  maxChangedLines: number;
}

export interface RoleRouteEntry {
  role: string;
  engine: EngineId;
  model: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh';
}

export interface RoleRoutingConfig {
  routes: RoleRouteEntry[];
}

export interface WsEnvelope<T = unknown> {
  seq: number;
  ts: number;
  type:
    | 'factory.metrics'
    | 'card.created'
    | 'card.moved'
    | 'card.updated'
    | 'card.message_created'
    | 'lead.chat_turn'
    | 'computer.terminal_chunk'
    | 'computer.browser_frame'
    | 'computer.proof_ready'
    | 'computer.lead_message'
    | 'approval.requested'
    | 'approval.resolved'
    | 'memory.rule_verdict'
    | 'card.dependencies_unlocked'
    | 'decision.created'
    | 'decision.resolved'
    | 'night_shift.tsv_appended'
    | 'card.translation_ready'
    | 'merge_train.updated'
    | 'memory.weave_completed'
    | 'engines.models_updated'
    | 'judge.updated';
  payload: T;
}

export interface ThemeSeeds {
  background: string;
  foreground: string;
  primary: string;
  primaryForeground: string;
  sidebar: string;
  card: string;
  border: string;
  cardBorder: string;
  needsYouBg: string;
  needsYouBorder: string;
  redline: string;
  success: string;
  warning: string;
  link: string;
  terminalBg: string;
  glow: string;
}

export interface ThemeSyntax {
  comment: string;
  keyword: string;
  string: string;
  function: string;
  number: string;
  deleted: string;
  inserted: string;
}

export interface ThemeWallpaperSpec {
  src: string;
  opacity?: number;
  dataUrl?: string;
}

export interface LoadedTheme {
  id: string;
  label: string;
  mode: 'dark' | 'light';
  seeds: ThemeSeeds;
  syntax: ThemeSyntax;
  wallpapers?: {
    factoryMap?: ThemeWallpaperSpec;
    board?: ThemeWallpaperSpec;
  };
  wcag: {
    bodyContrast: number;
    primaryContrast: number;
    cardContrast: number;
    passed: boolean;
    warnings: string[];
  };
  sourceDir: string;
}

export interface ThemeSummary {
  id: string;
  label: string;
  mode: 'dark' | 'light';
  primary: string;
  background: string;
  passed: boolean;
}

export interface DaemonConnection {
  baseUrl: string;
  wsUrl: string;
  token: string;
  port: number;
  pid: number;
}

// --- v3 Human Clarity & Card Workspace ---

export interface HumanSummary {
  whatChanged: string;
  whySafe: string;
  evidenceTier: EvidenceTier;
  plainRiskReasons: string[];
  decisionForkQuestion?: string | null;
}

export interface TaskContract {
  leadRestatement: string;
  goal: string;
  acceptanceCriteria: string[];
  protectedBoundaries: string[];
  touchedBoundaries: string[];
  rigorTier: ChatRigorTier;
}

export interface DependencyLockInfo {
  blockedByCardId: string;
  blockedBySeq: number;
  blockedByTitle: string;
  blockedByState: ColumnState;
}

export interface ReframeTerm {
  id: string;
  term: string;
  plainMeaning: string;
  matchedPhrase: string;
  addsValue: string;
  selectedByDefault: boolean;
}

export interface SharpenRequest {
  factoryId: string;
  text: string;
  rigorTier?: ChatRigorTier;
  includeJargon?: boolean;
  selectedTermIds?: string[];
  locale?: SupportedLocale;
}

export interface SharpenResult {
  originalText: string;
  rewrittenPrompt: string;
  leadRestatement: string;
  blindSpots: string[];
  rawSourceStart: string;
  acceptanceCriteria: string[];
  experimentVsTaste: string;
  reframeTriggered: boolean;
  reframeReason: string | null;
  reframeTerms: ReframeTerm[];
  touchedBoundaries: string[];
  rigorTier: ChatRigorTier;
}

export interface ClarifyOption {
  id: string;
  label: string;
  value: string;
}

export interface ClarifyQuestion {
  id: string;
  prompt: string;
  options: ClarifyOption[];
}

export interface SuggestedCardDraft {
  id: string;
  title: string;
  description: string;
  leadRestatement: string;
  acceptanceCriteria: string[];
  selected: boolean;
}

export interface LeadChatTurn {
  id: string;
  factoryId: string;
  role: 'user' | 'lead' | 'system';
  text: string;
  leadRestatement?: string | null;
  questions?: ClarifyQuestion[];
  sharpenResult?: SharpenResult | null;
  suggestedCards?: SuggestedCardDraft[];
  touchedBoundaries?: string[];
  readyToQueue: boolean;
  queuedCardIds?: string[];
  rigorTier?: ChatRigorTier;
  ts: number;
}

export interface LeadChatHistoryResponse {
  turns: LeadChatTurn[];
  protectedBoundaries: string[];
}

export interface LeadChatSendRequest {
  text: string;
  rigorTier?: ChatRigorTier;
  mode?: 'chat' | 'direct_queue';
  selectedAnswers?: Array<{ questionId: string; value: string }>;
  locale?: SupportedLocale;
}

export interface LeadChatSendResponse {
  userTurn: LeadChatTurn;
  leadTurn: LeadChatTurn;
  createdCards: Card[];
}

export interface LeadChatQueueRequest {
  turnId?: string;
  title?: string;
  prompt?: string;
  leadRestatement?: string;
  acceptanceCriteria?: string[];
  rigorTier?: ChatRigorTier;
  selectedDrafts?: Array<{
    title: string;
    description: string;
    leadRestatement?: string;
    acceptanceCriteria?: string[];
  }>;
  confirmBoundaries?: boolean;
  locale?: SupportedLocale;
}

export interface LeadChatQueueResponse {
  cards: Card[];
  systemTurn: LeadChatTurn;
}

export interface FlowDiagramNode {
  id: string;
  label: string;
  changed?: boolean;
}

export interface FlowDiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface FlowDiagramSpec {
  mermaid: string;
  direction: 'LR' | 'TD';
  nodes: FlowDiagramNode[];
  edges: FlowDiagramEdge[];
}

export interface CardExplainResult {
  cardId: string;
  howItWorked: string;
  whatChangedHere: string;
  whyRestIsSafe: string;
  diagram: FlowDiagramSpec | null;
  generatedAt: number;
}

export interface CardMessage {
  id: string;
  cardId: string;
  role: 'user' | 'lead' | 'system';
  kind: CardMessageKind;
  text: string;
  explain?: CardExplainResult | null;
  ts: number;
}

export interface CardMessageSendRequest {
  text: string;
  kind?: CardMessageKind;
  locale?: SupportedLocale;
}

export interface CardMessageSendResponse {
  userMessage: CardMessage;
  replyMessage: CardMessage;
  card: Card;
}

export interface CardReworkFromThreadRequest {
  feedback?: string;
  messageId?: string;
  locale?: SupportedLocale;
}

export interface CardReworkFromThreadResponse {
  card: Card;
  message: CardMessage;
}

export interface CardExplainResponse {
  explain: CardExplainResult;
  message: CardMessage;
}

// --- v4 Three Pillars ---

// Pillar A: Merge Train, pstack 3-tier verification & zero-pollution verifier skills
export type MergeTrainBatchStatus =
  | 'queued'
  | 'running'
  | 'verified'
  | 'partial_evicted'
  | 'paused_conflict'
  | 'landed'
  | 'rolled_back'
  | 'failed';

export type MergeTrainItemStatus =
  | 'queued'
  | 'merging'
  | 'verifying'
  | 'repairing'
  | 'verified'
  | 'conflict_paused'
  | 'evicted'
  | 'landed'
  | 'rolled_back';

export type VerifierStorageScope = 'factory_private' | 'repo_interop';

export type VerifierDriftKind = 'clean' | 'doc_drift' | 'harness_broken' | 'product_regression';

export interface BenchmarkChecklistQuestion {
  id:
    | 'limiter_identified'
    | 'tuned_baseline'
    | 'variance_reported'
    | 'end_to_end_relevant'
    | 'same_hardware_and_data'
    | 'warmup_excluded'
    | 'regression_checked';
  question: string;
  answered: boolean;
  passed: boolean;
  note?: string | null;
}

export interface BenchmarkChecklistResult {
  applicable: boolean;
  passed: boolean;
  questions: BenchmarkChecklistQuestion[];
  unverifiedClaims: string[];
}

export interface AdversarialFindingV4 {
  id: string;
  reviewerIndex: number;
  reviewerEngine: EngineId;
  reviewerModel?: string | null;
  title: string;
  command: string;
  outputSnippet: string;
  severity: 'critical' | 'high' | 'medium';
  confirmed: boolean;
  droppedReason?: string | null;
}

export interface AbleToFailProof {
  invariantName: string;
  faultDescription: string;
  command: string;
  exitCode: number;
  outputSnippet: string;
  caughtFailure: boolean;
  mermaidDiagram: string;
}

export interface MergeTrainVerifyReport {
  rigorTier: RigorTier;
  testsPassed: boolean;
  lintPassed: boolean;
  verifyAppPassed: boolean | null;
  blastRadiusSummary: string | null;
  evidenceLevel: EvidenceLevel;
  reviewerCount: number;
  findings: AdversarialFindingV4[];
  droppedUnprovenCount: number;
  benchmarkChecklist: BenchmarkChecklistResult;
  ableToFailProofs: AbleToFailProof[];
  repairRoundsUsed: number;
  maxRepairRounds: number;
  failingCommand: string | null;
  failingOutput: string | null;
  generatedAt: number;
}

export interface MergeTrainItem {
  id: string;
  batchId: string;
  cardId: string;
  cardSeq: number;
  cardTitle: string;
  orderIndex: number;
  status: MergeTrainItemStatus;
  repairRoundsUsed: number;
  conflictSummary: string | null;
  conflictDecisionId: string | null;
  evictionReason: string | null;
  verifyReport: MergeTrainVerifyReport | null;
  baseSha: string | null;
  mergeSha: string | null;
  updatedAt: number;
}

export interface MergeTrainBatch {
  id: string;
  factoryId: string;
  repoId: string;
  sandboxMode: SandboxMode;
  sandboxPath: string | null;
  snapshotPath: string | null;
  targetBranch: string;
  status: MergeTrainBatchStatus;
  nightShift: boolean;
  items: MergeTrainItem[];
  verifiedCount: number;
  evictedCount: number;
  landedCount: number;
  createdAt: number;
  updatedAt: number;
  landedAt: number | null;
}

export interface VerifierDriftReport {
  repoId: string;
  driftKind: VerifierDriftKind;
  storageScope: VerifierStorageScope;
  skillDir: string;
  summary: string;
  evidenceCommand: string | null;
  evidenceOutput: string | null;
  recommendedAction: string;
  checkedAt: number;
}

// Pillar B: Cross-project Memory Weaving Engine
export type MemoryScope = 'l0_global' | 'l1_stack' | 'l2_project';

export type WeaveBucket = 'auto_apply' | 'require_approval' | 'no_op';

export type WeaveActionKind =
  | 'dedupe_merge'
  | 'promote_l1_stack'
  | 'retire_codified'
  | 'promote_l0_global'
  | 'resolve_conflict'
  | 'spawn_hardening_card'
  | 'export_private_asset'
  | 'reject_one_off'
  | 'reject_covered'
  | 'reject_single_repo'
  | 'reject_reverted'
  | 'reject_safety_floor';

export interface MemoryEntryV4 {
  id: string;
  scope: MemoryScope;
  stackTag: string | null;
  repoId: string | null;
  canonicalEn: string;
  displayZh: string;
  sourceRuleIds: string[];
  verifiedRepoIds: string[];
  status: 'active' | 'retired' | 'pending_approval';
  storagePath: string;
  createdAt: number;
  updatedAt: number;
}

export interface WeaveDecisionItem {
  id: string;
  bucket: WeaveBucket;
  actionKind: WeaveActionKind;
  targetScope: MemoryScope;
  stackTag: string | null;
  repoId: string | null;
  canonicalEn: string;
  displayZh: string;
  reason: string;
  sourceRuleIds: string[];
  verifiedRepoIds: string[];
  conflictWithId: string | null;
  replaceCandidates: MemoryEntryV4[];
  revertedCommitEvidence: string | null;
  applied: boolean;
  approved: boolean | null;
  chosenReplaceId: string | null;
}

export interface WeaveRunReport {
  id: string;
  trigger: 'manual' | 'weekly_auto';
  startedAt: number;
  completedAt: number;
  scannedRules: number;
  scannedGitRepos: number;
  filteredRevertedCount: number;
  autoApplyCount: number;
  requireApprovalCount: number;
  noOpCount: number;
  l0CountAfter: number;
  l0MaxCap: number;
  snapshotPath: string | null;
  reverted: boolean;
  items: WeaveDecisionItem[];
  briefingLineZh: string;
  briefingLineEn: string;
}

export interface MemoryWeaveBriefingSummary {
  runId: string;
  autoApplyCount: number;
  retiredCount: number;
  promotedL1Count: number;
  dedupedCount: number;
  canUndo: boolean;
  reverted: boolean;
  lineZh: string;
  lineEn: string;
  completedAt: number;
}

// Pillar C: Next-gen Engine Scheduler, Tier Pools, Specialty Routing, cc-switch, Auth & Proxy
export type CapabilityTier = 't1_flagship' | 't2_workhorse' | 't3_fast';

export type TaskSpecialty =
  | 'ui_clean'
  | 'long_horizon_debug'
  | 'modeling_algo'
  | 'mechanical_verify';

export type AuthProbeStatus = 'authenticated' | 'unauthenticated' | 'api_key' | 'unknown' | 'error';

export type ClaudeChannelSource = 'official_oauth' | 'api_key_env' | 'keychain_api_key' | 'cc_switch_third_party';

export type ProxyMode = 'auto_system' | 'manual' | 'direct';

export interface DiscoveredModelEntry {
  id: string;
  displayName: string;
  engine: EngineId;
  family: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | null;
  tier: CapabilityTier;
  isAlias?: boolean;
}

export interface ClaudeChannelInfo {
  source: ClaudeChannelSource;
  baseUrl: string | null;
  isOfficialEndpoint: boolean;
  effectiveModel: string | null;
  modelAliases: {
    opus?: string | null;
    sonnet?: string | null;
    haiku?: string | null;
  };
  inferredTier: CapabilityTier;
  userOverrideTier: CapabilityTier | null;
  effectiveTier: CapabilityTier;
  settingsPath: string;
  nightShiftAllowed: boolean;
  note: string;
}

export interface ProxyConfig {
  mode: ProxyMode;
  httpProxy: string | null;
  httpsProxy: string | null;
  allProxy: string | null;
  noProxy: string;
  detectedFromSystem: boolean;
  manualHttpProxy: string | null;
  manualHttpsProxy: string | null;
  manualAllProxy: string | null;
}

export interface TierPoolMember {
  engine: EngineId;
  model: string;
  displayName: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh';
  channelLabel: string;
  available: boolean;
  primary: boolean;
}

export interface TierPoolConfig {
  t1Flagship: TierPoolMember[];
  t2Workhorse: TierPoolMember[];
  t3Fast: TierPoolMember[];
  singleEngineMode: boolean;
  activeEngineCount: number;
  updatedAt: number;
}

export interface SpecialtyPreference {
  specialty: TaskSpecialty;
  preferredEngine: EngineId | null;
  preferredModel: string | null;
  preferredEffort: 'low' | 'medium' | 'high' | 'xhigh' | null;
  tier: CapabilityTier;
}

export interface ResolveRouteRequest {
  specialty?: TaskSpecialty;
  tier?: CapabilityTier;
  rigorTier?: RigorTier;
  authorEngine?: EngineId;
  requireGatekeeper?: boolean;
  nightShift?: boolean;
}

export interface ResolveRouteResponse {
  engine: EngineId;
  model: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh';
  serviceTier: 'fast' | null;
  tier: CapabilityTier;
  specialty: TaskSpecialty | null;
  channelLabel: string;
  heterogeneousReview: boolean;
  singleEngineNote: string | null;
  warnings: string[];
}

// --- AI Judge & Holdout Harness ---

export type VerifiabilityTier = 'hard_oracle' | 'floor_plus_taste' | 'open_exploratory';

export type JudgeMode = 'binary' | 'metric_hillclimb';

export type MetricDirection = 'higher_is_better' | 'lower_is_better';

export type JudgeSelfCheckStatus = 'pending' | 'passed' | 'failed_fake_green';

export type JudgeVerdict =
  | 'pass'
  | 'reject_rework'
  | 'cheat_blocked'
  | 'awaiting_taste_signoff'
  | 'awaiting_direction_lock'
  | 'max_rounds_exhausted'
  | 'self_check_blocked';

export type AntiCheatStatus = 'clean' | 'flagged';

export type AntiCheatViolationKind =
  | 'hardcoded_special_case'
  | 'test_weakened_or_skipped'
  | 'mock_instead_of_real'
  | 'judge_dir_touched'
  | 'oracle_leak_attempt';

export type JudgeOutcomeAction =
  | 'keep_improved'
  | 'rollback_regressed'
  | 'pass_release'
  | 'rework_feedback'
  | 'pause_for_human';

export interface FloorCheckItem {
  id: string;
  label: string;
  passed: boolean | null;
  detail: string | null;
}

export interface JudgeContract {
  verifiabilityTier: VerifiabilityTier;
  mode: JudgeMode;
  promotionCriteria: string[];
  antiCheatRedlines: string[];
  selfCheckTriggerHint: string;
  floorChecks: FloorCheckItem[];
  requiresComparisonEvidence: boolean;
  nightShiftAutoLandAllowed: boolean;
  maxRounds: number;
  metricName?: string | null;
  metricDirection?: MetricDirection | null;
  targetScore?: number | null;
  baselineScore?: number | null;
}

export interface JudgeSelfCheckResult {
  status: JudgeSelfCheckStatus;
  ableToFailProved: boolean;
  probeMode: 'baseline_red' | 'fault_injection' | 'not_applicable';
  baselineExitCode: number | null;
  faultExitCode: number | null;
  baselineScore: number | null;
  faultScore: number | null;
  summary: string;
  checkedAt: number | null;
}

export interface AntiCheatFinding {
  kind: AntiCheatViolationKind;
  filePath: string | null;
  detail: string;
  evidenceSnippet: string;
}

export interface RedactedFailureClue {
  category: 'public_check' | 'holdout_check' | 'floor_check' | 'metric_check' | 'anti_cheat';
  label: string;
  symptom: string;
  reproHint: string;
  redacted: true;
}

export interface JudgeRoundRecord {
  round: number;
  verdict: JudgeVerdict;
  action: JudgeOutcomeAction;
  antiCheatStatus: AntiCheatStatus;
  antiCheatFindings: AntiCheatFinding[];
  publicPassed: boolean | null;
  holdoutPassed: boolean | null;
  floorPassed: boolean | null;
  score: number | null;
  bestScoreBefore: number | null;
  bestScoreAfter: number | null;
  bestRef: string | null;
  rolledBackToRef: string | null;
  redactedClues: RedactedFailureClue[];
  rawCommandForHuman: string | null;
  comparisonEvidenceNote: string | null;
  ts: number;
}

export interface JudgeReport {
  cardId: string;
  repoId: string;
  factoryId: string;
  verifiabilityTier: VerifiabilityTier;
  tierRationale: string;
  mode: JudgeMode;
  judgeDir: string;
  contract: JudgeContract;
  selfCheck: JudgeSelfCheckResult;
  currentRound: number;
  maxRounds: number;
  latestVerdict: JudgeVerdict | null;
  antiCheatStatus: AntiCheatStatus;
  baselineScore: number | null;
  bestScore: number | null;
  bestRef: string | null;
  nightShiftAutoLandAllowed: boolean;
  readyForMergeTrain: boolean;
  tasteScoreOmittedReason: string | null;
  comparisonEvidenceNote: string | null;
  directionLocked: boolean;
  chosenDirection: string | null;
  rounds: JudgeRoundRecord[];
  updatedAt: number;
}

export interface PrepareJudgeRequest {
  verifiabilityTier?: VerifiabilityTier;
  mode?: JudgeMode;
  publicCommand?: string | null;
  holdoutCommand?: string | null;
  holdoutScript?: string | null;
  floorCommand?: string | null;
  metricCommand?: string | null;
  metricScript?: string | null;
  metricName?: string | null;
  metricDirection?: MetricDirection | null;
  targetScore?: number | null;
  faultTargetFile?: string | null;
  maxRounds?: number;
  skipSelfCheck?: boolean;
  locale?: SupportedLocale;
}

export interface EvaluateJudgeRequest {
  publicCommand?: string | null;
  holdoutCommand?: string | null;
  floorCommand?: string | null;
  metricCommand?: string | null;
  floorChecks?: FloorCheckItem[];
  comparisonEvidenceNote?: string | null;
  finalize?: boolean;
  locale?: SupportedLocale;
}

export interface JudgeEvaluateResponse {
  report: JudgeReport;
  round: JudgeRoundRecord;
  card: Card;
}

export interface LockDirectionRequest {
  chosenDirection: string;
  note?: string | null;
  locale?: SupportedLocale;
}

export interface LockDirectionResponse {
  report: JudgeReport;
  card: Card;
  unlockedCardIds: string[];
}
