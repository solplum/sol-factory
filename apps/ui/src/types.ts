export * from '@contracts/types';

export type ActiveView = 'map' | 'chat' | 'board' | 'briefing' | 'rules' | 'settings';

export interface CardMessageCreatedPayload {
  cardId: string;
  message: import('@contracts/types').CardMessage;
}

export interface LeadChatTurnPayload {
  factoryId: string;
  turn: import('@contracts/types').LeadChatTurn;
}

export interface BrowserFrameEvent {
  runId: string;
  jpegBase64: string;
  cursor: { x: number; y: number; label: string };
  stepIndex: number;
  totalSteps: number;
  ts: number;
}

export interface TerminalChunkPayload {
  runId: string;
  dataBase64: string;
}

export interface ProofReadyPayload {
  cardId: string;
  runId: string;
  beforeArtifactId?: string;
  afterArtifactId?: string;
  proofArtifactId?: string;
  durationMs?: number;
  breakerSummary?: string;
}

export interface ApprovalRequestedPayload {
  cardId: string;
  factoryId: string;
  title: string;
  riskLevel: 'low' | 'high_redline';
  riskReasons: string[];
}

export interface ApprovalResolvedPayload {
  cardId: string;
  decision: string;
  actor: string;
  mergeSha?: string;
}

export interface MemoryRuleVerdictPayload {
  ruleId: string;
  verdict: 'AUTO_APPLY' | 'NEEDS_YOU' | 'REJECT';
  targetFile: string | null;
  ruleText: string;
  reason: string;
}

export interface DependenciesUnlockedPayload {
  upstreamCardId: string;
  unlockedCardIds: string[];
}

export interface CardTranslationReadyPayload {
  cardId: string;
  titleZh: string | null;
  descriptionZh: string | null;
  translationStatus: 'none' | 'pending' | 'ready' | 'failed';
}

export interface LogChunk {
  offset: number;
  stream: string;
  data: string;
  ts: number;
}

export interface LogsResponse {
  chunks: LogChunk[];
  nextOffset: number;
}

export interface RuntimeSecretsResponse {
  ok: boolean;
  configuredKeys: string[];
}

export interface EvaluateRuleRequest {
  repoId?: string | null;
  factoryId?: string | null;
  sourceCardId?: string | null;
  ruleText: string;
  targetFile?: string | null;
  feedback?: string;
}

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  title: string;
  detail?: string;
  ts: number;
}

export interface ApproveAllPlan {
  eligibleIds: string[];
  skippedRedlineIds: string[];
  eligibleCount: number;
  skippedRedlineCount: number;
}

declare global {
  interface Window {
    __SOL_FACTORY_CONN__?: {
      baseUrl: string;
      wsUrl?: string;
      token: string;
      port?: number;
      pid?: number;
    };
    __TAURI_INTERNALS__?: unknown;
  }
}
