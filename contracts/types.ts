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
export type RigorTier = 'auto' | 'light' | 'standard' | 'strict';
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
  leadRestatement?: string | null;
  acceptanceCriteria?: string[];
  protectedBoundaries?: string[];
  humanSummary?: HumanSummary | null;
  rigorTier?: RigorTier;
  blockedBy?: DependencyLockInfo[];
  currentStage?: CardStageStep | null;
  createdAt: number;
  updatedAt: number;
}

export interface CreateCardRequest {
  title: string;
  description?: string;
  assignedRole?: string;
  leadRestatement?: string;
  acceptanceCriteria?: string[];
  rigorTier?: RigorTier;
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
}

export interface FactoryDetailResponse {
  factory: Factory;
  repo: Repo;
  cards: Card[];
  activeRuns: AgentRun[];
  memoryRules: MemoryRule[];
  leadMessages: LeadMessage[];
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
    | 'memory.rule_verdict';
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
  rigorTier: RigorTier;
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
  rigorTier?: RigorTier;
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
  rigorTier: RigorTier;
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
  rigorTier?: RigorTier;
  ts: number;
}

export interface LeadChatHistoryResponse {
  turns: LeadChatTurn[];
  protectedBoundaries: string[];
}

export interface LeadChatSendRequest {
  text: string;
  rigorTier?: RigorTier;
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
  rigorTier?: RigorTier;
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
