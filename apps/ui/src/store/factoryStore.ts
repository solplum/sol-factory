import { create } from 'zustand';

const inFlightTranslations = new Map<string, Promise<unknown>>();
import {
  detectInitialLocale,
  localizeError,
  localizeRiskReason,
  localizeRuleReason,
  localizeVerdict,
  persistLocaleLocal,
  readUrlLocaleOverride,
  setActiveLocaleRef,
  tCurrent,
  type Locale,
} from '@/i18n';
import { SolFactoryApi, computeApproveAllPlan } from '@/lib/api';
import { SolFactoryWsClient, type WsStatus } from '@/lib/ws';
import {
  getActiveTheme,
  getDaemonConnection,
  getNativeLocale,
  launchCliLogin,
  listenLocaleUpdated,
  listenThemesUpdated,
  listThemes,
  sendNativeNotification,
  setActiveTheme,
  setNativeLocale,
  setNightShiftPowerGuard,
  setTrayBadge,
} from '@/lib/tauri';
import { localizeVerifierDriftKind } from '@/i18n/semantic';
import { DEFAULT_DAYLIGHT_THEME, DEFAULT_OBSIDIAN_THEME, applyThemeToDocument } from '@/lib/theme';
import type {
  ActiveView,
  ApprovalRequestedPayload,
  ApprovalResolvedPayload,
  BrowserFrameEvent,
  CapabilityTier,
  Card,
  CardDetailResponse,
  CardTranslationReadyPayload,
  CardExplainResponse,
  CardMessage,
  CardMessageCreatedPayload,
  CardMessageSendRequest,
  CardMessageSendResponse,
  CardReworkFromThreadRequest,
  CardReworkFromThreadResponse,
  ClaudeChannelInfo,
  ColumnState,
  CreateCardRequest,
  CreateFactoryRequest,
  CreateRepoRequest,
  DaemonConnection,
  DashboardResponse,
  DecisionForkCard,
  DependenciesUnlockedPayload,
  EngineStatus,
  EvaluateRuleRequest,
  Factory,
  FactoryDetailResponse,
  HealthResponse,
  JudgeReport,
  LeadChatQueueRequest,
  LeadChatQueueResponse,
  LeadChatSendRequest,
  LeadChatSendResponse,
  LeadChatTurn,
  LeadChatTurnPayload,
  LeadMessage,
  LoadedTheme,
  MemoryEntryV4,
  MemoryRule,
  MemoryRuleVerdictPayload,
  MemoryScope,
  MemoryWeaveBriefingSummary,
  MergeTrainBatch,
  MorningBriefingResponse,
  NightShiftPredicate,
  NightShiftTsvRow,
  ProofReadyPayload,
  ProseFatAuditResponse,
  ProtectedBoundaryConfig,
  ProxyConfig,
  ProxyMode,
  RedlineConfig,
  Repo,
  RigorTier,
  RoleRoutingConfig,
  SpecialtyPreference,
  StagingEvidence,
  StagingMode,
  SharpenRequest,
  SharpenResult,
  TerminalChunkPayload,
  ThemeSummary,
  TierPoolConfig,
  ToastItem,
  VerifierDriftReport,
  VerifierSkillStatus,
  WeaveRunReport,
  WsEnvelope,
} from '@/types';

// Direct pub/sub for 120fps terminal byte streaming without React re-renders
type TerminalListener = (dataBase64: string) => void;
const terminalListeners = new Map<string, Set<TerminalListener>>();

export function subscribeTerminalChunks(runId: string, fn: TerminalListener): () => void {
  let set = terminalListeners.get(runId);
  if (!set) {
    set = new Set();
    terminalListeners.set(runId, set);
  }
  set.add(fn);
  return () => {
    const current = terminalListeners.get(runId);
    if (!current) return;
    current.delete(fn);
    if (current.size === 0) terminalListeners.delete(runId);
  };
}

function emitTerminalChunk(runId: string, dataBase64: string): void {
  const set = terminalListeners.get(runId);
  if (!set) return;
  for (const fn of set) fn(dataBase64);
}

const cardIndexCache = new WeakMap<Card[], Map<string, number>>();

function getCardIndexMap(cards: Card[]): Map<string, number> {
  let map = cardIndexCache.get(cards);
  if (!map) {
    map = new Map();
    for (let i = 0; i < cards.length; i++) {
      map.set(cards[i].id, i);
    }
    cardIndexCache.set(cards, map);
  }
  return map;
}

function isWorkingCol(col: ColumnState): boolean {
  return col === 'building' || col === 'proving';
}

function deltaFactoryCounts(
  prevCol: ColumnState | null,
  prevRisk: Card['riskLevel'] | null,
  nextCol: ColumnState,
  nextRisk: Card['riskLevel'],
): { dWork: number; dNeeds: number; dRed: number; dMerged: number } {
  let dWork = 0;
  let dNeeds = 0;
  let dRed = 0;
  let dMerged = 0;
  if (prevCol) {
    if (isWorkingCol(prevCol)) dWork -= 1;
    else if (prevCol === 'needs_you') {
      dNeeds -= 1;
      if (prevRisk === 'high_redline') dRed -= 1;
    } else if (prevCol === 'merged') {
      dMerged -= 1;
    }
  }
  if (isWorkingCol(nextCol)) dWork += 1;
  else if (nextCol === 'needs_you') {
    dNeeds += 1;
    if (nextRisk === 'high_redline') dRed += 1;
  } else if (nextCol === 'merged') {
    dMerged += 1;
  }
  return { dWork, dNeeds, dRed, dMerged };
}

// Pure reducer helpers (unit tested)
export function upsertCardInList(cards: Card[], incoming: Card): Card[] {
  const indexMap = getCardIndexMap(cards);
  const idx = indexMap.get(incoming.id);
  if (idx === undefined) {
    return [incoming, ...cards];
  }
  const next = cards.slice();
  next[idx] = incoming;
  cardIndexCache.set(next, indexMap);
  return next;
}

export function upsertLeadChatTurn(turns: LeadChatTurn[], incoming: LeadChatTurn): LeadChatTurn[] {
  const idx = turns.findIndex((t) => t.id === incoming.id);
  if (idx === -1) return [...turns, incoming];
  const next = turns.slice();
  next[idx] = incoming;
  return next;
}

export function upsertCardMessage(messages: CardMessage[], incoming: CardMessage): CardMessage[] {
  const idx = messages.findIndex((m) => m.id === incoming.id);
  if (idx === -1) return [...messages, incoming];
  const next = messages.slice();
  next[idx] = incoming;
  return next;
}

export function upsertMergeTrainBatch(
  batches: MergeTrainBatch[],
  incoming: MergeTrainBatch,
): MergeTrainBatch[] {
  const idx = batches.findIndex((b) => b.id === incoming.id);
  if (idx === -1) return [incoming, ...batches];
  const next = batches.slice();
  next[idx] = incoming;
  return next;
}

export function upsertWeaveRunReport(
  runs: WeaveRunReport[],
  incoming: WeaveRunReport,
): WeaveRunReport[] {
  const idx = runs.findIndex((r) => r.id === incoming.id);
  if (idx === -1) return [incoming, ...runs];
  const next = runs.slice();
  next[idx] = incoming;
  return next;
}

export function moveCardInList(
  cards: Card[],
  cardId: string,
  columnState: ColumnState,
  patch?: Partial<Card>,
): Card[] {
  const indexMap = getCardIndexMap(cards);
  const idx = indexMap.get(cardId);
  if (idx === undefined) return cards;
  const current = cards[idx];
  const next = cards.slice();
  next[idx] = {
    ...current,
    ...patch,
    columnState,
    updatedAt: Date.now(),
  };
  cardIndexCache.set(next, indexMap);
  return next;
}

export function applyWsEnvelopeToFactoryDetail(
  detail: FactoryDetailResponse | null,
  envelope: WsEnvelope,
): FactoryDetailResponse | null {
  if (!detail) return null;
  switch (envelope.type) {
    case 'card.created':
    case 'card.updated': {
      const card = envelope.payload as Card;
      if (!card || card.factoryId !== detail.factory.id) return detail;
      return { ...detail, cards: upsertCardInList(detail.cards, card) };
    }
    case 'card.moved': {
      const payload = envelope.payload as {
        cardId?: string;
        id?: string;
        columnState?: ColumnState;
        to?: ColumnState;
        card?: Card;
      };
      if (payload.card && payload.card.factoryId === detail.factory.id) {
        return { ...detail, cards: upsertCardInList(detail.cards, payload.card) };
      }
      const id = payload.cardId ?? payload.id;
      const col = payload.columnState ?? payload.to;
      if (!id || !col) return detail;
      const cards = moveCardInList(detail.cards, id, col);
      if (cards === detail.cards) return detail;
      return { ...detail, cards };
    }
    case 'computer.lead_message': {
      const msg = envelope.payload as {
        id?: string;
        factoryId: string;
        role: 'user' | 'lead' | 'system';
        text: string;
        ts: number;
      };
      if (msg.factoryId !== detail.factory.id) return detail;
      const entry: LeadMessage = {
        id: msg.id ?? `ws-${envelope.seq}-${msg.ts}`,
        factoryId: msg.factoryId,
        role: msg.role,
        text: msg.text,
        ts: msg.ts,
      };
      if (detail.leadMessages.some((m) => m.id === entry.id)) return detail;
      return {
        ...detail,
        leadMessages: [...detail.leadMessages.slice(-199), entry],
      };
    }
    case 'approval.resolved': {
      const payload = envelope.payload as ApprovalResolvedPayload;
      const idx = detail.cards.findIndex((c) => c.id === payload.cardId);
      if (idx === -1) return detail;
      const nextCol: ColumnState =
        payload.decision === 'approved' || payload.decision === 'merged'
          ? 'merged'
          : payload.decision === 'rejected'
            ? 'building'
            : detail.cards[idx].columnState;
      return {
        ...detail,
        cards: moveCardInList(detail.cards, payload.cardId, nextCol, {
          mergeSha: payload.mergeSha ?? detail.cards[idx].mergeSha,
          explicitHumanApproved:
            payload.decision === 'approved' && payload.actor === 'human'
              ? true
              : detail.cards[idx].explicitHumanApproved,
        }),
      };
    }
    case 'memory.rule_verdict': {
      const payload = envelope.payload as MemoryRuleVerdictPayload;
      const existing = detail.memoryRules.find((r) => r.id === payload.ruleId);
      if (existing) {
        return {
          ...detail,
          memoryRules: detail.memoryRules.map((r) =>
            r.id === payload.ruleId
              ? { ...r, verdict: payload.verdict, reason: payload.reason }
              : r,
          ),
        };
      }
      const nextRule: MemoryRule = {
        id: payload.ruleId,
        repoId: detail.repo.id,
        factoryId: detail.factory.id,
        sourceCardId: null,
        ruleText: payload.ruleText,
        targetFile: payload.targetFile,
        verdict: payload.verdict,
        reason: payload.reason,
        status: payload.verdict === 'AUTO_APPLY' ? 'active' : payload.verdict === 'NEEDS_YOU' ? 'pending' : 'rejected',
        appliedPatch: null,
        createdAt: envelope.ts,
      };
      return {
        ...detail,
        memoryRules: [nextRule, ...detail.memoryRules],
      };
    }
    case 'card.dependencies_unlocked': {
      const payload = envelope.payload as DependenciesUnlockedPayload;
      if (!payload) return detail;
      const unlockedSet = new Set(payload.unlockedCardIds ?? []);
      let changed = false;
      const cards = detail.cards.map((card) => {
        const isUnlocked = unlockedSet.has(card.id);
        const hasUpstream = card.blockingUpstreamIds?.includes(payload.upstreamCardId) ?? false;
        if (!isUnlocked && !hasUpstream) return card;
        changed = true;
        const nextBlockers = (card.blockingUpstreamIds ?? []).filter(
          (id) => id !== payload.upstreamCardId,
        );
        return {
          ...card,
          blockingUpstreamIds: nextBlockers,
          dependencyLocked: isUnlocked ? false : nextBlockers.length > 0,
        };
      });
      return changed ? { ...detail, cards } : detail;
    }
    case 'decision.created': {
      const decision = envelope.payload as DecisionForkCard;
      if (!decision || decision.factoryId !== detail.factory.id) return detail;
      const existing = detail.decisionCards ?? [];
      if (existing.some((d) => d.id === decision.id)) {
        return {
          ...detail,
          decisionCards: existing.map((d) => (d.id === decision.id ? decision : d)),
        };
      }
      return {
        ...detail,
        decisionCards: [decision, ...existing],
      };
    }
    case 'decision.resolved': {
      const decision = envelope.payload as DecisionForkCard;
      if (!decision || decision.factoryId !== detail.factory.id) return detail;
      const existing = detail.decisionCards ?? [];
      const found = existing.some((d) => d.id === decision.id);
      return {
        ...detail,
        decisionCards: found
          ? existing.map((d) => (d.id === decision.id ? decision : d))
          : [decision, ...existing],
      };
    }
    case 'night_shift.tsv_appended': {
      const row = envelope.payload as NightShiftTsvRow;
      if (!row || row.factoryId !== detail.factory.id) return detail;
      const existing = detail.nightShiftTrail ?? [];
      if (existing.some((r) => r.id === row.id)) return detail;
      return {
        ...detail,
        nightShiftTrail: [...existing, row],
      };
    }
    case 'card.translation_ready': {
      const payload = envelope.payload as CardTranslationReadyPayload;
      if (!payload?.cardId) return detail;
      const idx = getCardIndexMap(detail.cards).get(payload.cardId);
      if (idx === undefined) return detail;
      const indexMap = getCardIndexMap(detail.cards);
      const next = detail.cards.slice();
      next[idx] = {
        ...next[idx],
        titleZh: payload.titleZh,
        descriptionZh: payload.descriptionZh,
        translationStatus: payload.translationStatus,
      };
      cardIndexCache.set(next, indexMap);
      return { ...detail, cards: next };
    }
    default:
      return detail;
  }
}

export function applyWsEnvelopeToDashboard(
  dashboard: DashboardResponse | null,
  envelope: WsEnvelope,
  prevFactoryDetail?: FactoryDetailResponse | null,
): DashboardResponse | null {
  if (!dashboard) return null;
  if (
    envelope.type === 'card.created' ||
    envelope.type === 'card.moved' ||
    envelope.type === 'approval.resolved'
  ) {
    let factoryId: string | undefined;
    let prevCol: ColumnState | null = null;
    let prevRisk: Card['riskLevel'] | null = null;
    let nextCol: ColumnState | null = null;
    let nextRisk: Card['riskLevel'] | null = null;

    if (envelope.type === 'card.created') {
      const card = envelope.payload as Card;
      if (!card?.id) return dashboard;
      factoryId = card.factoryId;
      const prevIdx =
        prevFactoryDetail?.factory.id === card.factoryId
          ? getCardIndexMap(prevFactoryDetail.cards).get(card.id)
          : undefined;
      const prevCard = prevIdx !== undefined ? prevFactoryDetail!.cards[prevIdx] : undefined;
      prevCol = prevCard?.columnState ?? null;
      prevRisk = prevCard?.riskLevel ?? null;
      nextCol = card.columnState;
      nextRisk = card.riskLevel;
    } else if (envelope.type === 'card.moved') {
      const payload = envelope.payload as {
        cardId?: string;
        id?: string;
        factoryId?: string;
        from?: ColumnState;
        columnState?: ColumnState;
        to?: ColumnState;
        card?: Card;
      };
      const id = payload.card?.id ?? payload.cardId ?? payload.id;
      const col = payload.card?.columnState ?? payload.columnState ?? payload.to;
      if (!id || !col) return dashboard;
      const prevIdx = prevFactoryDetail ? getCardIndexMap(prevFactoryDetail.cards).get(id) : undefined;
      const prevCard = prevIdx !== undefined ? prevFactoryDetail!.cards[prevIdx] : undefined;
      factoryId = payload.card?.factoryId ?? payload.factoryId ?? prevCard?.factoryId;
      prevCol = prevCard?.columnState ?? payload.from ?? null;
      prevRisk = prevCard?.riskLevel ?? payload.card?.riskLevel ?? 'low';
      nextCol = col;
      nextRisk = payload.card?.riskLevel ?? prevRisk;
    } else if (envelope.type === 'approval.resolved') {
      const payload = envelope.payload as ApprovalResolvedPayload;
      if (!payload?.cardId) return dashboard;
      const prevIdx = prevFactoryDetail ? getCardIndexMap(prevFactoryDetail.cards).get(payload.cardId) : undefined;
      const prevCard = prevIdx !== undefined ? prevFactoryDetail!.cards[prevIdx] : undefined;
      if (!prevCard) return dashboard;
      factoryId = prevCard.factoryId;
      prevCol = prevCard.columnState;
      prevRisk = prevCard.riskLevel;
      nextCol =
        payload.decision === 'approved' || payload.decision === 'merged'
          ? 'merged'
          : payload.decision === 'rejected'
            ? 'building'
            : prevCard.columnState;
      nextRisk = prevCard.riskLevel;
    }

    if (!factoryId || !nextCol || !nextRisk) return dashboard;
    if (prevCol === nextCol && prevRisk === nextRisk) return dashboard;
    const { dWork, dNeeds, dRed, dMerged } = deltaFactoryCounts(prevCol, prevRisk, nextCol, nextRisk);
    if (dWork === 0 && dNeeds === 0 && dRed === 0 && dMerged === 0) return dashboard;

    const factories = dashboard.factories.map((f) =>
      f.id !== factoryId
        ? f
        : {
            ...f,
            workingCount: Math.max(0, f.workingCount + dWork),
            needsYouCount: Math.max(0, f.needsYouCount + dNeeds),
            redlineCount: Math.max(0, f.redlineCount + dRed),
            mergedToday: Math.max(0, f.mergedToday + dMerged),
          },
    );
    const leadBots = dashboard.leadBots.map((lb) =>
      lb.factoryId !== factoryId
        ? lb
        : {
            ...lb,
            activeCount: Math.max(0, lb.activeCount + dWork),
            needsYouCount: Math.max(0, lb.needsYouCount + dNeeds),
          },
    );
    return {
      ...dashboard,
      factories,
      leadBots,
      workingCount: Math.max(0, dashboard.workingCount + dWork),
      needsYouCount: Math.max(0, dashboard.needsYouCount + dNeeds),
      redlineCount: Math.max(0, dashboard.redlineCount + dRed),
      mergedTotal: Math.max(0, dashboard.mergedTotal + dMerged),
      mergedThisMonth: Math.max(0, dashboard.mergedThisMonth + dMerged),
    };
  }
  if (envelope.type === 'factory.metrics') {
    const metrics = envelope.payload as Partial<DashboardResponse> & {
      factoryId?: string;
      workingCount?: number;
      needsYouCount?: number;
      redlineCount?: number;
      mergedToday?: number;
      activeActivity?: string;
    };
    if (metrics.factoryId) {
      const factories = dashboard.factories.map((f) => {
        if (f.id !== metrics.factoryId) return f;
        return {
          ...f,
          workingCount: metrics.workingCount ?? f.workingCount,
          needsYouCount: metrics.needsYouCount ?? f.needsYouCount,
          redlineCount: metrics.redlineCount ?? f.redlineCount,
          mergedToday: metrics.mergedToday ?? f.mergedToday,
          activeActivity: metrics.activeActivity ?? f.activeActivity,
        };
      });
      return {
        ...dashboard,
        factories,
        workingCount: factories.reduce((s, f) => s + f.workingCount, 0),
        needsYouCount: factories.reduce((s, f) => s + f.needsYouCount, 0),
        redlineCount: factories.reduce((s, f) => s + f.redlineCount, 0),
      };
    }
    return {
      ...dashboard,
      mergedTotal: metrics.mergedTotal ?? dashboard.mergedTotal,
      mergedThisMonth: metrics.mergedThisMonth ?? dashboard.mergedThisMonth,
      rollbackRatePct: metrics.rollbackRatePct ?? dashboard.rollbackRatePct,
      workingCount: metrics.workingCount ?? dashboard.workingCount,
      needsYouCount: metrics.needsYouCount ?? dashboard.needsYouCount,
      redlineCount: metrics.redlineCount ?? dashboard.redlineCount,
    };
  }
  return dashboard;
}

interface FactoryStoreState {
  // Locale
  locale: Locale;
  setLocale: (locale: Locale, opts?: { silent?: boolean; skipNative?: boolean }) => Promise<void>;

  // Connection
  conn: DaemonConnection | null;
  api: SolFactoryApi | null;
  ws: SolFactoryWsClient | null;
  wsStatus: WsStatus;
  connecting: boolean;
  connectionError: string | null;

  // Navigation & Modals
  activeView: ActiveView;
  repoFilterId: string | null;
  selectedFactoryId: string | null;
  selectedCardId: string | null;
  newFactoryOpen: boolean;
  addRepoOpen: boolean;
  themeStudioOpen: boolean;
  commandPaletteOpen: boolean;

  // Night Shift power guard
  nightShiftActive: boolean;

  // Themes
  activeTheme: LoadedTheme;
  themes: ThemeSummary[];
  themeError: string | null;

  // Live Daemon Data
  health: HealthResponse | null;
  dashboard: DashboardResponse | null;
  factoryDetail: FactoryDetailResponse | null;
  cardDetail: CardDetailResponse | null;
  cardLoading: boolean;
  briefing: MorningBriefingResponse | null;
  rules: MemoryRule[];
  lastIgnoredRuleId: string | null;
  redlines: RedlineConfig | null;
  routing: RoleRoutingConfig | null;
  verifierSkillByRepo: Record<string, VerifierSkillStatus>;
  verifierDriftByRepo: Record<string, VerifierDriftReport>;
  proseFatAudit: ProseFatAuditResponse | null;
  dataError: string | null;

  // V4 Three-Pillar State
  mergeTrainBatchesByFactory: Record<string, MergeTrainBatch[]>;
  memoryEntries: MemoryEntryV4[];
  weaveRuns: WeaveRunReport[];
  memoryBriefingSummary: MemoryWeaveBriefingSummary | null;
  tierPools: TierPoolConfig | null;
  specialtyPreferences: SpecialtyPreference[];
  proxyConfig: ProxyConfig | null;
  modelsCacheUpdatedAt: number | null;
  modelsRefreshing: boolean;
  weavingMemory: boolean;
  probingAuth: boolean;

  leadChatTurnsByFactory: Record<string, LeadChatTurn[]>;
  protectedBoundariesByFactory: Record<string, string[]>;
  leadChatLoading: boolean;
  sharpenResultByFactory: Record<string, SharpenResult | null>;
  sharpening: boolean;
  cardMessagesByCard: Record<string, CardMessage[]>;
  cardExplainLoading: boolean;

  // Live transient WS state
  browserFrames: Record<string, BrowserFrameEvent>;
  proofReadyByCard: Record<string, ProofReadyPayload>;

  // Toasts
  toasts: ToastItem[];

  // Lifecycle & Actions
  connect: (manualConn?: DaemonConnection) => Promise<void>;
  disconnect: () => void;
  setActiveView: (view: ActiveView) => void;
  setRepoFilter: (repoId: string | null) => Promise<void>;
  openFactory: (factoryId: string) => Promise<void>;
  openChatForFactory: (factoryId?: string) => Promise<void>;
  openCard: (cardId: string) => Promise<void>;
  closeCard: () => void;
  setNewFactoryOpen: (open: boolean) => void;
  setAddRepoOpen: (open: boolean) => void;
  setThemeStudioOpen: (open: boolean) => void;
  setCommandPaletteOpen: (open: boolean) => void;

  // Data loaders
  refreshDashboard: () => Promise<void>;
  refreshHealth: () => Promise<void>;
  refreshFactory: (factoryId: string) => Promise<void>;
  refreshLeadChat: (factoryId: string) => Promise<void>;
  refreshCardMessages: (cardId: string) => Promise<void>;
  refreshBriefing: () => Promise<void>;
  refreshRules: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  refreshThemes: () => Promise<void>;
  applyThemeById: (id: string) => Promise<void>;
  toggleThemeMode: (targetMode?: 'dark' | 'light') => Promise<void>;

  sendLeadChat: (factoryId: string, body: LeadChatSendRequest) => Promise<LeadChatSendResponse | null>;
  sharpenPrompt: (factoryId: string, body: Omit<SharpenRequest, 'factoryId'>) => Promise<SharpenResult | null>;
  clearSharpenResult: (factoryId: string) => void;
  queueLeadChat: (factoryId: string, body: LeadChatQueueRequest) => Promise<LeadChatQueueResponse | null>;
  sendCardMessage: (cardId: string, body: CardMessageSendRequest) => Promise<CardMessageSendResponse | null>;
  reworkCardFromThread: (cardId: string, body: CardReworkFromThreadRequest) => Promise<CardReworkFromThreadResponse | null>;
  explainCard: (cardId: string) => Promise<CardExplainResponse | null>;

  // Mutations
  createRepo: (body: CreateRepoRequest, opts?: { silent?: boolean }) => Promise<void>;
  updateRepo: (id: string, body: Partial<CreateRepoRequest>) => Promise<void>;
  deleteRepo: (id: string) => Promise<void>;
  createFactory: (body: CreateFactoryRequest) => Promise<Factory>;
  toggleFactoryStatus: (factory: Factory) => Promise<void>;
  toggleFactoryApprovalMode: (factory: Factory) => Promise<void>;
  createCard: (factoryId: string, body: CreateCardRequest) => Promise<Card>;
  quickDrop: (repoId: string, text: string, factoryId?: string) => Promise<Card[]>;
  syncGithub: (repoId: string, factoryId?: string) => Promise<void>;
  approveCard: (cardId: string, explicitRedlineConfirm?: boolean) => Promise<void>;
  rejectCard: (cardId: string, feedback: string, extractRule?: boolean) => Promise<void>;
  rollbackCard: (cardId: string) => Promise<void>;
  approveAllGlobal: () => Promise<void>;
  approveAllFactory: (factoryId: string) => Promise<void>;
  sendLeadMessage: (factoryId: string, text: string) => Promise<void>;
  evaluateRule: (body: EvaluateRuleRequest) => Promise<MemoryRule>;
  approveRule: (id: string) => Promise<void>;
  ignoreRule: (id: string) => Promise<void>;
  restoreRule: (id: string) => Promise<void>;
  undoRule: (id: string) => Promise<void>;
  updateCardRigor: (cardId: string, rigorTier: RigorTier) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  purgeArchivedRules: () => Promise<number>;
  translateRule: (id: string) => Promise<MemoryRule | null>;
  saveRedlines: (cfg: RedlineConfig) => Promise<void>;
  saveRouting: (cfg: RoleRoutingConfig) => Promise<void>;
  toggleNightShift: () => Promise<void>;

  // V2 Intelligent Core Mutations
  loadVerifierSkill: (repoId: string) => Promise<VerifierSkillStatus | null>;
  updateProtectedBoundary: (repoId: string, config: ProtectedBoundaryConfig) => Promise<Repo | null>;
  bootstrapVerifierSkill: (repoId: string, appName?: string) => Promise<VerifierSkillStatus | null>;
  auditVerifierSkill: (repoId: string) => Promise<VerifierSkillStatus | null>;
  lockUpstreamCard: (cardId: string) => Promise<{ card: Card; unlockedCardIds: string[] } | null>;
  resolveDecisionFork: (
    decisionId: string,
    optionId: 'option_a' | 'option_b',
  ) => Promise<DecisionForkCard | null>;
  translateCard: (cardId: string, force?: boolean) => Promise<Card | null>;
  createHardeningCard: (
    ruleId: string,
    factoryId: string,
  ) => Promise<{ rule: MemoryRule; card: Card } | null>;
  resolveRuleConflict: (
    ruleId: string,
    resolution: 'keep_new' | 'keep_existing' | 'merge',
    merged?: { mergedCanonicalEn?: string; mergedDisplayZh?: string },
  ) => Promise<MemoryRule | null>;
  auditProseFat: (repoId: string, targetFile?: string) => Promise<ProseFatAuditResponse | null>;
  trimProseFat: (
    repoId: string,
    linesToRemove: string[],
    targetFile?: string,
  ) => Promise<{ ok: boolean; removedCount: number; targetFile: string } | null>;
  saveNightShiftPredicate: (
    factoryId: string,
    predicate: NightShiftPredicate,
  ) => Promise<Factory | null>;
  validateStaging: (
    factoryId: string,
    body: {
      title: string;
      description?: string;
      stagingMode: StagingMode;
      stagingEvidence?: StagingEvidence;
    },
  ) => Promise<{ allowed: boolean; code?: string; message?: string }>;

  // V4 Three-Pillar Actions
  refreshMergeTrains: (factoryId: string) => Promise<MergeTrainBatch[]>;
  startMergeTrain: (
    factoryId: string,
    body?: { cardIds?: string[]; nightShift?: boolean; rigorOverride?: RigorTier },
  ) => Promise<MergeTrainBatch | null>;
  landMergeTrainBatch: (
    batchId: string,
    body?: { nightShift?: boolean; explicitRedlineConfirm?: boolean },
  ) => Promise<MergeTrainBatch | null>;
  rollbackMergeTrainBatch: (batchId: string) => Promise<MergeTrainBatch | null>;
  resolveMergeTrainConflict: (
    batchId: string,
    itemId: string,
    optionId: 'option_a' | 'option_b',
    resolutionNote?: string,
  ) => Promise<MergeTrainBatch | null>;
  exportVerifierSkill: (repoId: string) => Promise<VerifierSkillStatus | null>;
  classifyVerifierDrift: (
    repoId: string,
    body?: { failureOutput?: string; command?: string },
  ) => Promise<VerifierDriftReport | null>;
  refreshMemoryEntries: (params?: {
    scope?: MemoryScope;
    stackTag?: string;
    repoId?: string;
  }) => Promise<MemoryEntryV4[]>;
  retireMemoryEntry: (entryId: string) => Promise<MemoryEntryV4 | null>;
  translateMemoryEntry: (entryId: string) => Promise<MemoryEntryV4 | null>;
  refreshWeaveRuns: () => Promise<WeaveRunReport[]>;
  runMemoryWeave: (body?: {
    trigger?: 'manual' | 'weekly_auto';
    repoIds?: string[];
  }) => Promise<WeaveRunReport | null>;
  undoWeaveRun: (runId: string) => Promise<WeaveRunReport | null>;
  decideWeaveItem: (
    runId: string,
    itemId: string,
    body: { approve: boolean; replaceEntryId?: string },
  ) => Promise<WeaveRunReport | null>;
  refreshEnginesDiscovery: () => Promise<void>;
  refreshEngineModels: () => Promise<void>;
  probeEngineAuth: () => Promise<void>;
  saveSpecialtyRouting: (preferences: SpecialtyPreference[]) => Promise<void>;
  saveClaudeChannelTier: (overrideTier: CapabilityTier | null) => Promise<ClaudeChannelInfo | null>;
  saveProxyConfig: (body: {
    mode: ProxyMode;
    manualHttpProxy?: string | null;
    manualHttpsProxy?: string | null;
    manualAllProxy?: string | null;
    noProxy?: string;
  }) => Promise<ProxyConfig | null>;
  launchEngineCliLogin: (engine: 'agy' | 'codex' | 'claude') => Promise<void>;
  runCardJudgeSelfCheck: (cardId: string) => Promise<JudgeReport | null>;
  lockCardDirection: (cardId: string, chosenDirection: string) => Promise<void>;

  // Toasts
  pushToast: (toast: Omit<ToastItem, 'id' | 'ts'>) => void;
  dismissToast: (id: string) => void;
}

const initialLocale = detectInitialLocale();
setActiveLocaleRef(initialLocale);

export function shouldDispatchNativeNotification(opts: {
  isFocused: boolean;
  isRedline: boolean;
  prevNeedsYou: number;
}): boolean {
  if (opts.isFocused) return false;
  return opts.isRedline || opts.prevNeedsYou === 0;
}

export const TOAST_DURATION_MS = 2800;
export const TOAST_ERROR_DURATION_MS = 6000;

let unlistenThemesFn: (() => void) | null = null;
let unlistenLocaleFn: (() => void) | null = null;
let toastCounter = 0;
let toastTimer: number | null = null;

export const useFactoryStore = create<FactoryStoreState>((set, get) => ({
  locale: initialLocale,
  setLocale: async (locale, opts) => {
    setActiveLocaleRef(locale);
    persistLocaleLocal(locale);
    set({ locale });

    if (!opts?.silent && get().api) {
      const state = get();
      if (state.selectedCardId) void state.openCard(state.selectedCardId);
      if (state.activeView === 'chat' && state.selectedFactoryId) {
        void state.refreshLeadChat(state.selectedFactoryId);
      }
      if (state.activeView === 'briefing') void state.refreshBriefing();
      if (state.selectedFactoryId) void state.refreshFactory(state.selectedFactoryId);
    }

    if (!opts?.skipNative) {
      try {
        await setNativeLocale(locale);
        const dash = get().dashboard;
        if (dash) {
          void setTrayBadge({
            working: dash.workingCount,
            needsYou: dash.needsYouCount,
            redlines: dash.redlineCount,
          });
        }
      } catch (err) {
        get().pushToast({
          tone: 'error',
          title: tCurrent('toast.localeSyncFailed'),
          detail: localizeError(get().locale, err),
        });
      }
    }
  },

  conn: null,
  api: null,
  ws: null,
  wsStatus: 'closed',
  connecting: true,
  connectionError: null,

  activeView: 'map',
  repoFilterId: null,
  selectedFactoryId: null,
  selectedCardId: null,
  newFactoryOpen: false,
  addRepoOpen: false,
  themeStudioOpen: false,
  commandPaletteOpen: false,

  nightShiftActive: false,

  activeTheme: DEFAULT_OBSIDIAN_THEME,
  themes: [],
  themeError: null,

  health: null,
  dashboard: null,
  factoryDetail: null,
  cardDetail: null,
  cardLoading: false,
  briefing: null,
  rules: [],
  lastIgnoredRuleId: null,
  redlines: null,
  routing: null,
  verifierSkillByRepo: {},
  verifierDriftByRepo: {},
  proseFatAudit: null,
  dataError: null,

  mergeTrainBatchesByFactory: {},
  memoryEntries: [],
  weaveRuns: [],
  memoryBriefingSummary: null,
  tierPools: null,
  specialtyPreferences: [],
  proxyConfig: null,
  modelsCacheUpdatedAt: null,
  modelsRefreshing: false,
  weavingMemory: false,
  probingAuth: false,

  leadChatTurnsByFactory: {},
  protectedBoundariesByFactory: {},
  leadChatLoading: false,
  sharpenResultByFactory: {},
  sharpening: false,
  cardMessagesByCard: {},
  cardExplainLoading: false,

  browserFrames: {},
  proofReadyByCard: {},

  toasts: [],

  pushToast: (toast) => {
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
      toastTimer = null;
    }
    toastCounter += 1;
    const id = `toast-${toastCounter}-${Date.now()}`;
    const item: ToastItem = { ...toast, id, ts: Date.now() };
    set({ toasts: [item] });
    const duration = toast.tone === 'error' ? TOAST_ERROR_DURATION_MS : TOAST_DURATION_MS;
    toastTimer = window.setTimeout(() => {
      toastTimer = null;
      get().dismissToast(id);
    }, duration);
  },

  dismissToast: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },

  connect: async (manualConn) => {
    get().disconnect();
    set({ connecting: true, connectionError: null, dataError: null });

    // Sync locale from native shell unless URL explicitly overrides
    if (!readUrlLocaleOverride()) {
      try {
        const nativeLocale = await getNativeLocale();
        if (nativeLocale && nativeLocale !== get().locale) {
          setActiveLocaleRef(nativeLocale);
          persistLocaleLocal(nativeLocale);
          set({ locale: nativeLocale });
        }
      } catch {
        // Browser preview mode keeps localStorage / navigator detection
      }
    }

    if (!unlistenLocaleFn) {
      unlistenLocaleFn = await listenLocaleUpdated((nextLocale) => {
        if (nextLocale !== get().locale) {
          void get().setLocale(nextLocale, { silent: true, skipNative: true });
        }
      });
    }

    // Load active theme from Tauri shell immediately (or keep default obsidian CSS fallback)
    try {
      const theme = await getActiveTheme();
      applyThemeToDocument(theme);
      set({ activeTheme: theme, themeError: null });
      const themes = await listThemes();
      set({ themes });
    } catch {
      applyThemeToDocument(DEFAULT_OBSIDIAN_THEME);
    }

    if (!unlistenThemesFn) {
      unlistenThemesFn = await listenThemesUpdated((updatedTheme) => {
        if (updatedTheme?.seeds && updatedTheme?.syntax) {
          applyThemeToDocument(updatedTheme);
          set({ activeTheme: updatedTheme, themeError: null });
          void listThemes()
            .then((themes) => set({ themes }))
            .catch(() => undefined);
        } else {
          void get().refreshThemes();
        }
      });
    }

    try {
      const conn = manualConn ?? (await getDaemonConnection());
      const api = new SolFactoryApi(conn);

      // Verify live daemon connectivity immediately (fail-fast, never mock)
      const [health, dashboard] = await Promise.all([
        api.getHealth(),
        api.getDashboard(get().repoFilterId ?? undefined),
      ]);

      const ws = new SolFactoryWsClient({
        conn,
        onStatus: (wsStatus) => set({ wsStatus }),
        onEvent: (envelope) => {
          const state = get();
          if (envelope.type === 'judge.updated') {
            const payload = envelope.payload as {
              cardId?: string;
              factoryId?: string;
              report?: JudgeReport;
            };
            const report = payload?.report;
            if (payload?.cardId && report) {
              set((s) => {
                const applySummary = (c: Card): Card =>
                  c.id !== payload.cardId
                    ? c
                    : {
                        ...c,
                        verifiabilityTier: report.verifiabilityTier,
                        judgeVerdict: report.latestVerdict,
                        judgeMode: report.mode,
                        judgeAntiCheatStatus: report.antiCheatStatus,
                        judgeBestScore: report.bestScore,
                        judgeCurrentRound: report.currentRound,
                        judgeMaxRounds: report.maxRounds,
                        nightShiftAutoLandAllowed: report.nightShiftAutoLandAllowed,
                      };
                return {
                  factoryDetail: s.factoryDetail
                    ? { ...s.factoryDetail, cards: s.factoryDetail.cards.map(applySummary) }
                    : null,
                  cardDetail:
                    s.cardDetail && s.cardDetail.card.id === payload.cardId
                      ? {
                          ...s.cardDetail,
                          card: applySummary(s.cardDetail.card),
                          judgeReport: report,
                        }
                      : s.cardDetail,
                };
              });
            }
            return;
          }
          if (envelope.type === 'merge_train.updated') {
            const batch = envelope.payload as MergeTrainBatch;
            if (batch?.id && batch?.factoryId) {
              set((s) => {
                const prev = s.mergeTrainBatchesByFactory[batch.factoryId] ?? [];
                const nextBatches = upsertMergeTrainBatch(prev, batch);
                let nextFactory = s.factoryDetail;
                if (nextFactory && nextFactory.factory.id === batch.factoryId) {
                  const itemByCardId = new Map(batch.items.map((it) => [it.cardId, it]));
                  const nextCards = nextFactory.cards.map((c) => {
                    const matched = itemByCardId.get(c.id);
                    if (!matched) return c;
                    return {
                      ...c,
                      mergeBatchId: batch.id,
                      mergeTrainStatus: matched.status,
                      columnState: matched.status === 'landed' ? 'merged' : c.columnState,
                    };
                  });
                  nextFactory = { ...nextFactory, cards: nextCards };
                }
                return {
                  mergeTrainBatchesByFactory: {
                    ...s.mergeTrainBatchesByFactory,
                    [batch.factoryId]: nextBatches,
                  },
                  factoryDetail: nextFactory,
                };
              });
              if (batch.status === 'landed' || batch.status === 'rolled_back') {
                void state.refreshDashboard();
                if (state.activeView === 'briefing') void state.refreshBriefing();
              }
            }
            return;
          }
          if (envelope.type === 'memory.weave_completed') {
            const report = envelope.payload as WeaveRunReport;
            if (report?.id) {
              set((s) => ({
                weaveRuns: upsertWeaveRunReport(s.weaveRuns, report),
                weavingMemory: false,
                briefing: s.briefing
                  ? {
                      ...s.briefing,
                      memoryWeaveAutoSummary: {
                        runId: report.id,
                        autoApplyCount: report.autoApplyCount,
                        retiredCount: report.items.filter(
                          (i) => i.bucket === 'auto_apply' && i.actionKind === 'retire_codified',
                        ).length,
                        promotedL1Count: report.items.filter(
                          (i) => i.bucket === 'auto_apply' && i.actionKind === 'promote_l1_stack',
                        ).length,
                        dedupedCount: report.items.filter(
                          (i) => i.bucket === 'auto_apply' && i.actionKind === 'dedupe_merge',
                        ).length,
                        canUndo: !report.reverted && Boolean(report.snapshotPath),
                        reverted: report.reverted,
                        lineZh: report.briefingLineZh,
                        lineEn: report.briefingLineEn,
                        completedAt: report.completedAt,
                      },
                    }
                  : s.briefing,
              }));
              void state.refreshMemoryEntries();
              void state.refreshRules();
            }
            return;
          }
          if (envelope.type === 'engines.models_updated') {
            const payload = envelope.payload as {
              modelsCacheUpdatedAt: number;
              tierPools: TierPoolConfig;
              engines: EngineStatus[];
            };
            if (payload) {
              set((s) => ({
                tierPools: payload.tierPools ?? s.tierPools,
                modelsCacheUpdatedAt: payload.modelsCacheUpdatedAt ?? s.modelsCacheUpdatedAt,
                modelsRefreshing: false,
                health: s.health
                  ? {
                      ...s.health,
                      engines: payload.engines ?? s.health.engines,
                      tierPools: payload.tierPools ?? s.health.tierPools,
                      modelsCacheUpdatedAt:
                        payload.modelsCacheUpdatedAt ?? s.health.modelsCacheUpdatedAt,
                      modelsRefreshing: false,
                    }
                  : s.health,
              }));
            }
            return;
          }
          if (envelope.type === 'card.message_created') {
            const payload = envelope.payload as CardMessageCreatedPayload;
            if (payload?.cardId && payload?.message) {
              set((s) => {
                const prev = s.cardMessagesByCard[payload.cardId] ?? [];
                const nextMsgs = upsertCardMessage(prev, payload.message);
                const nextCardDetail =
                  s.cardDetail && s.cardDetail.card.id === payload.cardId
                    ? {
                        ...s.cardDetail,
                        cardMessages: upsertCardMessage(
                          s.cardDetail.cardMessages ?? prev,
                          payload.message,
                        ),
                      }
                    : s.cardDetail;
                return {
                  cardMessagesByCard: {
                    ...s.cardMessagesByCard,
                    [payload.cardId]: nextMsgs,
                  },
                  cardDetail: nextCardDetail,
                };
              });
            }
            return;
          }
          if (envelope.type === 'lead.chat_turn') {
            const payload = envelope.payload as LeadChatTurnPayload;
            if (payload?.factoryId && payload?.turn) {
              set((s) => {
                const prev = s.leadChatTurnsByFactory[payload.factoryId] ?? [];
                return {
                  leadChatTurnsByFactory: {
                    ...s.leadChatTurnsByFactory,
                    [payload.factoryId]: upsertLeadChatTurn(prev, payload.turn),
                  },
                };
              });
            }
            return;
          }
          if (envelope.type === 'computer.terminal_chunk') {
            const payload = envelope.payload as TerminalChunkPayload;
            emitTerminalChunk(payload.runId, payload.dataBase64);
            return;
          }
          if (envelope.type === 'computer.browser_frame') {
            const payload = envelope.payload as Omit<BrowserFrameEvent, 'ts'>;
            set((s) => ({
              browserFrames: {
                ...s.browserFrames,
                [payload.runId]: { ...payload, ts: envelope.ts },
              },
            }));
            return;
          }
          if (envelope.type === 'computer.proof_ready') {
            const payload = envelope.payload as ProofReadyPayload;
            set((s) => ({
              proofReadyByCard: { ...s.proofReadyByCard, [payload.cardId]: payload },
            }));
            if (state.selectedCardId === payload.cardId) {
              void state.openCard(payload.cardId);
            }
            return;
          }
          if (envelope.type === 'approval.requested') {
            const payload = envelope.payload as ApprovalRequestedPayload;
            const isRedline = payload.riskLevel === 'high_redline';
            const prevNeedsYou = state.dashboard?.needsYouCount ?? 0;
            const nextNeedsYou = prevNeedsYou + 1;
            const isFocused =
              typeof document !== 'undefined' &&
              typeof document.hasFocus === 'function' &&
              document.hasFocus();
            if (shouldDispatchNativeNotification({ isFocused, isRedline, prevNeedsYou })) {
              const reasonSuffix =
                isRedline && payload.riskReasons.length > 0
                  ? ` — ${localizeRiskReason(state.locale, payload.riskReasons[0])}`
                  : '';
              void sendNativeNotification({
                title: isRedline ? tCurrent('notif.redlineTitle') : tCurrent('notif.approvalTitle'),
                body: `${payload.title}${reasonSuffix}`,
                cardId: payload.cardId,
                isRedline,
                prevNeedsYou,
                nextNeedsYou,
              });
            }
            state.pushToast({
              tone: isRedline ? 'error' : 'warning',
              title: isRedline ? tCurrent('notif.redlineTitle') : tCurrent('notif.approvalTitle'),
              detail: payload.title,
            });
            void state.refreshDashboard();
            if (state.selectedFactoryId === payload.factoryId) {
              void state.refreshFactory(payload.factoryId);
            }
            return;
          }

          const nextDashboard = applyWsEnvelopeToDashboard(
            state.dashboard,
            envelope,
            state.factoryDetail,
          );
          const nextFactoryDetail = applyWsEnvelopeToFactoryDetail(state.factoryDetail, envelope);
          if (nextDashboard !== state.dashboard || nextFactoryDetail !== state.factoryDetail) {
            set({ dashboard: nextDashboard, factoryDetail: nextFactoryDetail });
          }

          if (envelope.type === 'card.translation_ready') {
            const payload = envelope.payload as CardTranslationReadyPayload;
            if (state.cardDetail && state.cardDetail.card.id === payload.cardId) {
              set({
                cardDetail: {
                  ...state.cardDetail,
                  card: {
                    ...state.cardDetail.card,
                    titleZh: payload.titleZh,
                    descriptionZh: payload.descriptionZh,
                    translationStatus: payload.translationStatus,
                  },
                },
              });
            }
          }

          if (envelope.type === 'card.dependencies_unlocked') {
            const payload = envelope.payload as DependenciesUnlockedPayload;
            if (state.cardDetail && payload.unlockedCardIds?.includes(state.cardDetail.card.id)) {
              const nextBlockers = (state.cardDetail.card.blockingUpstreamIds ?? []).filter(
                (id) => id !== payload.upstreamCardId,
              );
              set({
                cardDetail: {
                  ...state.cardDetail,
                  card: {
                    ...state.cardDetail.card,
                    blockingUpstreamIds: nextBlockers,
                    dependencyLocked: false,
                  },
                },
              });
            }
          }

          if (envelope.type === 'decision.created' || envelope.type === 'decision.resolved') {
            const decision = envelope.payload as DecisionForkCard;
            if (state.briefing) {
              const prev = state.briefing.pendingDecisions ?? [];
              const nextDecisions =
                decision.status === 'pending'
                  ? [decision, ...prev.filter((d) => d.id !== decision.id)]
                  : prev.filter((d) => d.id !== decision.id);
              set({
                briefing: {
                  ...state.briefing,
                  pendingDecisions: nextDecisions,
                },
              });
            }
          }

          if (envelope.type === 'night_shift.tsv_appended') {
            const row = envelope.payload as NightShiftTsvRow;
            if (state.briefing) {
              const prev = state.briefing.nightShiftTrail ?? [];
              if (!prev.some((r) => r.id === row.id)) {
                set({
                  briefing: {
                    ...state.briefing,
                    nightShiftTrail: [...prev, row],
                  },
                });
              }
            }
          }

          if (
            envelope.type === 'card.created' ||
            envelope.type === 'card.moved' ||
            envelope.type === 'approval.resolved'
          ) {
            const payloadObj = envelope.payload as {
              cardId?: string;
              id?: string;
              factoryId?: string;
              card?: Card;
            };
            const cardIdFromPayload =
              payloadObj?.card?.id ?? payloadObj?.cardId ?? payloadObj?.id;
            const resolvedInMemory =
              Boolean(state.dashboard) &&
              (envelope.type === 'card.created' ||
                Boolean(payloadObj?.factoryId ?? payloadObj?.card?.factoryId) ||
                Boolean(
                  cardIdFromPayload &&
                    state.factoryDetail &&
                    getCardIndexMap(state.factoryDetail.cards).has(cardIdFromPayload),
                ));
            if (!resolvedInMemory) {
              void state.refreshDashboard();
            }
            if (state.selectedCardId && cardIdFromPayload === state.selectedCardId) {
              void state.openCard(state.selectedCardId);
            }
          }
        },
      });
      ws.connect();

      set({
        conn,
        api,
        ws,
        health,
        dashboard,
        tierPools: health.tierPools ?? null,
        proxyConfig: health.proxy ?? null,
        modelsCacheUpdatedAt: health.modelsCacheUpdatedAt ?? null,
        modelsRefreshing: health.modelsRefreshing ?? false,
        connecting: false,
        connectionError: null,
      });

      void setTrayBadge({
        working: dashboard.workingCount,
        needsYou: dashboard.needsYouCount,
        redlines: dashboard.redlineCount,
      });
    } catch (err) {
      const msg = localizeError(get().locale, err);
      set({
        connecting: false,
        connectionError: msg,
        conn: null,
        api: null,
        ws: null,
        wsStatus: 'closed',
      });
    }
  },

  disconnect: () => {
    const ws = get().ws;
    if (ws) ws.close();
    set({ ws: null, wsStatus: 'closed' });
  },

  setActiveView: (view) => {
    set({
      activeView: view,
      selectedCardId: null,
      cardDetail: null,
      cardLoading: false,
    });
    if (view === 'map') void get().refreshDashboard();
    if (view === 'chat') {
      const targetId = get().selectedFactoryId ?? get().dashboard?.factories[0]?.id;
      if (targetId) {
        if (get().selectedFactoryId !== targetId) {
          set({ selectedFactoryId: targetId });
        }
        void get().refreshLeadChat(targetId);
        if (get().factoryDetail?.factory.id !== targetId) {
          void get().refreshFactory(targetId);
        }
      }
    }
    if (view === 'briefing') void get().refreshBriefing();
    if (view === 'rules') {
      void get().refreshRules();
      void get().refreshMemoryEntries();
      void get().refreshWeaveRuns();
    }
    if (view === 'settings') {
      void get().refreshHealth();
      void get().refreshSettings();
      void get().refreshEnginesDiscovery();
      void get().refreshDashboard();
    }
  },

  setRepoFilter: async (repoId) => {
    set({ repoFilterId: repoId });
    await get().refreshDashboard();
  },

  openFactory: async (factoryId) => {
    set({
      selectedFactoryId: factoryId,
      activeView: 'board',
      selectedCardId: null,
      cardDetail: null,
      cardLoading: false,
    });
    await get().refreshFactory(factoryId);
  },

  openChatForFactory: async (factoryId) => {
    const targetId = factoryId ?? get().selectedFactoryId ?? get().dashboard?.factories[0]?.id ?? null;
    set({
      selectedFactoryId: targetId,
      activeView: 'chat',
      selectedCardId: null,
      cardDetail: null,
      cardLoading: false,
    });
    if (!targetId) return;
    await Promise.all([
      get().refreshLeadChat(targetId),
      get().factoryDetail?.factory.id !== targetId
        ? get().refreshFactory(targetId)
        : Promise.resolve(),
    ]);
  },

  openCard: async (cardId) => {
    const api = get().api;
    if (!api) return;
    set({ selectedCardId: cardId, cardLoading: true });
    try {
      const detail = await api.getCard(cardId, get().locale);
      if (get().selectedCardId === cardId) {
        set((s) => ({
          cardDetail: detail,
          cardLoading: false,
          cardMessagesByCard: detail.cardMessages
            ? { ...s.cardMessagesByCard, [cardId]: detail.cardMessages }
            : s.cardMessagesByCard,
        }));
        if (!detail.cardMessages) {
          void get().refreshCardMessages(cardId);
        }
      }
    } catch (err) {
      set({ cardLoading: false });
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.cardLoadFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  closeCard: () => set({ selectedCardId: null, cardDetail: null, cardLoading: false }),
  setNewFactoryOpen: (open) => set({ newFactoryOpen: open }),
  setAddRepoOpen: (open) => set({ addRepoOpen: open }),
  setThemeStudioOpen: (open) => {
    set({ themeStudioOpen: open });
    if (open) void get().refreshThemes();
  },
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),

  refreshDashboard: async () => {
    const api = get().api;
    if (!api) return;
    try {
      const dashboard = await api.getDashboard(get().repoFilterId ?? undefined);
      set({ dashboard, dataError: null });
      void setTrayBadge({
        working: dashboard.workingCount,
        needsYou: dashboard.needsYouCount,
        redlines: dashboard.redlineCount,
      });
    } catch (err) {
      set({ dataError: localizeError(get().locale, err) });
    }
  },

  refreshHealth: async () => {
    const api = get().api;
    if (!api) return;
    try {
      const health = await api.getHealth();
      set({ health });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.healthFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  refreshFactory: async (factoryId) => {
    const api = get().api;
    if (!api) return;
    try {
      const detail = await api.getFactory(factoryId, get().locale);
      set({ factoryDetail: detail, dataError: null });
      void get().refreshMergeTrains(factoryId);
    } catch (err) {
      const msg = localizeError(get().locale, err);
      set({ dataError: msg });
      get().pushToast({ tone: 'error', title: tCurrent('toast.factoryLoadFailed'), detail: msg });
    }
  },

  refreshLeadChat: async (factoryId) => {
    const api = get().api;
    if (!api) return;
    set({ leadChatLoading: true });
    try {
      const res = await api.getLeadChat(factoryId, get().locale);
      set((s) => ({
        leadChatLoading: false,
        leadChatTurnsByFactory: {
          ...s.leadChatTurnsByFactory,
          [factoryId]: res.turns,
        },
        protectedBoundariesByFactory: {
          ...s.protectedBoundariesByFactory,
          [factoryId]: res.protectedBoundaries,
        },
      }));
    } catch (err) {
      set({ leadChatLoading: false });
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.chatLoadFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  refreshCardMessages: async (cardId) => {
    const api = get().api;
    if (!api) return;
    try {
      const messages = await api.getCardMessages(cardId, get().locale);
      set((s) => ({
        cardMessagesByCard: {
          ...s.cardMessagesByCard,
          [cardId]: messages,
        },
        cardDetail:
          s.cardDetail && s.cardDetail.card.id === cardId
            ? { ...s.cardDetail, cardMessages: messages }
            : s.cardDetail,
      }));
    } catch {
      return;
    }
  },

  refreshBriefing: async () => {
    const api = get().api;
    if (!api) return;
    try {
      const briefing = await api.getMorningBriefing(get().locale);
      set({ briefing });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.briefingFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  refreshRules: async () => {
    const api = get().api;
    if (!api) return;
    try {
      const rules = await api.listRules();
      set({ rules });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.rulesLoadFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  refreshSettings: async () => {
    const api = get().api;
    if (!api) return;
    try {
      const [redlines, routing] = await Promise.all([api.getRedlines(), api.getRouting()]);
      set({ redlines, routing });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.settingsLoadFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  refreshThemes: async () => {
    try {
      const [theme, themes] = await Promise.all([getActiveTheme(), listThemes()]);
      applyThemeToDocument(theme);
      set({ activeTheme: theme, themes, themeError: null });
    } catch (err) {
      set({ themeError: localizeError(get().locale, err) });
    }
  },

  applyThemeById: async (id) => {
    try {
      const theme = await setActiveTheme(id);
      applyThemeToDocument(theme);
      set({ activeTheme: theme, themeError: null });
    } catch (err) {
      const msg = localizeError(get().locale, err);
      set({ themeError: msg });
      get().pushToast({ tone: 'error', title: tCurrent('toast.themeApplyFailed'), detail: msg });
    }
  },

  toggleThemeMode: async (targetMode) => {
    const current = get().activeTheme.mode;
    const nextMode: 'dark' | 'light' = targetMode ?? (current === 'dark' ? 'light' : 'dark');
    const preferredId = nextMode === 'dark' ? 'obsidian-forge-dark' : 'daylight-studio-light';
    const match =
      get().themes.find((th) => th.id === preferredId) ??
      get().themes.find((th) => th.mode === nextMode);
    if (typeof window !== 'undefined' && window.__TAURI_INTERNALS__ && match) {
      await get().applyThemeById(match.id);
      return;
    }
    const fallbackTheme = nextMode === 'dark' ? DEFAULT_OBSIDIAN_THEME : DEFAULT_DAYLIGHT_THEME;
    applyThemeToDocument(fallbackTheme);
    set({ activeTheme: fallbackTheme, themeError: null });
  },

  createRepo: async (body, opts) => {
    const api = get().api;
    if (!api) return;
    const repo = await api.createRepo(body);
    if (!opts?.silent) {
      get().pushToast({ tone: 'success', title: tCurrent('toast.repoRegistered', { name: repo.name }) });
    }
    await get().refreshDashboard();
  },

  updateRepo: async (id, body) => {
    const api = get().api;
    if (!api) return;
    const repo = await api.updateRepo(id, body);
    get().pushToast({ tone: 'success', title: tCurrent('toast.repoUpdated', { name: repo.name }) });
    await get().refreshDashboard();
  },

  deleteRepo: async (id) => {
    const api = get().api;
    if (!api) return;
    await api.deleteRepo(id);
    get().pushToast({ tone: 'info', title: tCurrent('toast.repoRemoved') });
    if (get().repoFilterId === id) set({ repoFilterId: null });
    await get().refreshDashboard();
  },

  createFactory: async (body) => {
    const api = get().api;
    if (!api) throw new Error(tCurrent('error.notConnected'));
    const created = await api.createFactory(body);
    await api.startFactory(created.id);
    await get().refreshDashboard();
    get().pushToast({ tone: 'success', title: tCurrent('toast.factoryStarted', { name: created.name }) });
    return created;
  },

  toggleFactoryStatus: async (factory) => {
    const api = get().api;
    if (!api) return;
    try {
      if (factory.status === 'running') {
        await api.pauseFactory(factory.id);
      } else if (factory.status === 'paused') {
        await api.resumeFactory(factory.id);
      } else {
        await api.startFactory(factory.id);
      }
      await Promise.all([get().refreshFactory(factory.id), get().refreshDashboard()]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.factoryStateFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  toggleFactoryApprovalMode: async (factory) => {
    const api = get().api;
    if (!api) return;
    const nextMode =
      factory.approvalMode === 'human_gate' ? 'ai_gatekeeper_low_risk' : 'human_gate';
    try {
      await api.updateFactory(factory.id, { approvalMode: nextMode });
      await Promise.all([get().refreshFactory(factory.id), get().refreshDashboard()]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.modeSwitchFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  createCard: async (factoryId, body) => {
    const api = get().api;
    if (!api) throw new Error(tCurrent('error.notConnected'));
    const card = await api.createCard(factoryId, body);
    await Promise.all([get().refreshFactory(factoryId), get().refreshDashboard()]);
    get().pushToast({ tone: 'success', title: tCurrent('toast.cardQueued', { title: card.title }) });
    return card;
  },

  quickDrop: async (repoId, text, factoryId) => {
    const api = get().api;
    if (!api) return [];
    const res = await api.quickDrop(repoId, text, factoryId);
    get().pushToast({
      tone: 'success',
      title: tCurrent('toast.quickDropQueued', {
        count: res.cards.length,
        cardWord: tCurrent(res.cards.length === 1 ? 'toast.cardSingular' : 'toast.cardPlural'),
      }),
    });
    await get().refreshDashboard();
    if (factoryId) await get().refreshFactory(factoryId);
    return res.cards;
  },

  syncGithub: async (repoId, factoryId) => {
    const api = get().api;
    if (!api) return;
    try {
      const res = await api.syncGithub(repoId, factoryId);
      get().pushToast({
        tone: 'success',
        title: tCurrent('toast.githubSynced', {
          count: res.syncedCount,
          itemWord: tCurrent(res.syncedCount === 1 ? 'toast.itemSingular' : 'toast.itemPlural'),
        }),
      });
      await get().refreshDashboard();
      if (factoryId) await get().refreshFactory(factoryId);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.githubSyncFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  approveCard: async (cardId, explicitRedlineConfirm = false) => {
    const api = get().api;
    if (!api) return;
    try {
      const card = await api.approveCard(cardId, explicitRedlineConfirm);
      get().pushToast({
        tone: 'success',
        title: tCurrent('toast.cardApproved', { title: card.title }),
        detail: card.mergeSha ? tCurrent('toast.mergeShaDetail', { sha: card.mergeSha.slice(0, 7) }) : undefined,
      });
      await Promise.all([
        get().refreshDashboard(),
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
        get().selectedCardId === cardId ? get().openCard(cardId) : Promise.resolve(),
        get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
      ]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.approvalBlocked'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  rejectCard: async (cardId, feedback, extractRule = false) => {
    const api = get().api;
    if (!api) return;
    try {
      const card = await api.rejectCard(cardId, feedback, extractRule);
      get().pushToast({
        tone: 'info',
        title: tCurrent('toast.cardRejected', { title: card.title }),
        detail: extractRule ? tCurrent('toast.cardRejectedDetail') : undefined,
      });
      await Promise.all([
        get().refreshDashboard(),
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
        get().selectedCardId === cardId ? get().openCard(cardId) : Promise.resolve(),
      ]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.rejectFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  rollbackCard: async (cardId) => {
    const api = get().api;
    if (!api) return;
    try {
      const card = await api.rollbackCard(cardId);
      get().pushToast({
        tone: 'warning',
        title: tCurrent('toast.cardRolledBack', { title: card.title }),
        detail: tCurrent('toast.cardRolledBackDetail'),
      });
      await Promise.all([
        get().refreshDashboard(),
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
        get().selectedCardId === cardId ? get().openCard(cardId) : Promise.resolve(),
        get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
      ]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.rollbackFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  approveAllGlobal: async () => {
    const api = get().api;
    if (!api) return;
    try {
      const res = await api.approveAllGlobal();
      const approvedCount = res.approvedIds.length;
      const skippedCount = res.skippedRedlineIds.length;
      get().pushToast({
        tone: skippedCount > 0 ? 'warning' : 'success',
        title: tCurrent('toast.approveAllCount', {
          count: approvedCount,
          cardWord: tCurrent(approvedCount === 1 ? 'toast.cardSingular' : 'toast.cardPlural'),
        }),
        detail:
          skippedCount > 0
            ? tCurrent('toast.approveAllSkipped', {
                count: skippedCount,
                cardWord: tCurrent(skippedCount === 1 ? 'toast.cardSingular' : 'toast.cardPlural'),
              })
            : tCurrent('toast.approveAllNoSkip'),
      });
      await get().refreshDashboard();
      if (get().selectedFactoryId) await get().refreshFactory(get().selectedFactoryId!);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.approveAllFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  approveAllFactory: async (factoryId) => {
    const api = get().api;
    if (!api) return;
    const plan = computeApproveAllPlan(get().factoryDetail?.cards ?? []);
    try {
      const res = await api.approveAllFactory(factoryId);
      const skipped = res.skippedRedlineIds.length;
      get().pushToast({
        tone: skipped > 0 ? 'warning' : 'success',
        title: tCurrent('toast.approveAllFactoryTitle', {
          approved: res.approvedIds.length,
          total: plan.eligibleCount + plan.skippedRedlineCount,
        }),
        detail:
          skipped > 0
            ? tCurrent('toast.approveAllFactorySkipped', {
                count: skipped,
                cardWord: tCurrent(skipped === 1 ? 'toast.cardSingular' : 'toast.cardPlural'),
              })
            : tCurrent('toast.approveAllFactoryClean'),
      });
      await Promise.all([get().refreshFactory(factoryId), get().refreshDashboard()]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.approveAllFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  sendLeadMessage: async (factoryId, text) => {
    const api = get().api;
    if (!api) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    try {
      const res = await api.sendLeadMessage(factoryId, trimmed);
      set((s) => {
        if (!s.factoryDetail || s.factoryDetail.factory.id !== factoryId) return s;
        if (s.factoryDetail.leadMessages.some((m) => m.id === res.message.id)) return s;
        return {
          factoryDetail: {
            ...s.factoryDetail,
            leadMessages: [...s.factoryDetail.leadMessages, res.message],
          },
        };
      });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.leadMsgFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  evaluateRule: async (body) => {
    const api = get().api;
    if (!api) throw new Error(tCurrent('error.notConnected'));
    const rule = await api.evaluateRule(body);
    await get().refreshRules();
    const loc = get().locale;
    get().pushToast({
      tone: rule.verdict === 'AUTO_APPLY' ? 'success' : rule.verdict === 'NEEDS_YOU' ? 'warning' : 'info',
      title: tCurrent('toast.ruleEvaluated', { verdict: localizeVerdict(loc, rule.verdict) }),
      detail: localizeRuleReason(loc, rule.reason),
    });
    return rule;
  },

  approveRule: async (id) => {
    const api = get().api;
    if (!api) return;
    await api.approveRule(id);
    if (get().lastIgnoredRuleId === id) {
      set({ lastIgnoredRuleId: null });
    }
    get().pushToast({ tone: 'success', title: tCurrent('toast.ruleApproved') });
    await Promise.all([
      get().refreshRules(),
      get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
      get().briefing !== null || get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
    ]);
  },

  ignoreRule: async (id) => {
    const api = get().api;
    if (!api) return;
    await api.ignoreRule(id);
    set({ lastIgnoredRuleId: id });
    get().pushToast({ tone: 'info', title: tCurrent('toast.ruleIgnored') });
    await Promise.all([
      get().refreshRules(),
      get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
      get().briefing !== null || get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
    ]);
  },

  restoreRule: async (id) => {
    const api = get().api;
    if (!api) return;
    await api.restoreRule(id);
    if (get().lastIgnoredRuleId === id) {
      set({ lastIgnoredRuleId: null });
    }
    get().pushToast({ tone: 'success', title: tCurrent('toast.ruleRestored') });
    await Promise.all([
      get().refreshRules(),
      get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
      get().briefing !== null || get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
    ]);
  },

  undoRule: async (id) => {
    const api = get().api;
    if (!api) return;
    await api.undoRule(id);
    get().pushToast({ tone: 'warning', title: tCurrent('toast.ruleUndone') });
    await Promise.all([
      get().refreshRules(),
      get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
      get().briefing !== null || get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
    ]);
  },

  updateCardRigor: async (cardId, rigorTier) => {
    const api = get().api;
    if (!api) return;
    try {
      await api.updateCard(cardId, { rigorTier });
      get().pushToast({ tone: 'success', title: tCurrent('toast.cardRigorUpdated') });
      await Promise.all([
        get().selectedCardId === cardId ? get().openCard(cardId) : Promise.resolve(),
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
      ]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.cardRigorFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  deleteRule: async (id) => {
    const api = get().api;
    if (!api) return;
    try {
      await api.deleteRule(id);
      get().pushToast({ tone: 'info', title: tCurrent('toast.ruleDeleted') });
      await Promise.all([
        get().refreshRules(),
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
      ]);
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.ruleActionFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  purgeArchivedRules: async () => {
    const api = get().api;
    if (!api) return 0;
    try {
      const res = await api.purgeArchivedRules();
      get().pushToast({
        tone: 'info',
        title: tCurrent('toast.rulesPurged', { count: res.removedCount }),
      });
      await get().refreshRules();
      return res.removedCount;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.ruleActionFailed'),
        detail: localizeError(get().locale, err),
      });
      return 0;
    }
  },

  translateRule: async (id) => {
    const api = get().api;
    if (!api) return null;
    const key = `rule:${id}`;
    const existing = inFlightTranslations.get(key);
    if (existing) {
      return (await existing) as MemoryRule | null;
    }
    const task = (async () => {
      try {
        const updated = await api.translateRule(id);
        await Promise.all([
          get().refreshRules(),
          get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
        ]);
        return updated;
      } catch (err) {
        get().pushToast({
          tone: 'error',
          title: tCurrent('toast.cardTranslateFailed'),
          detail: localizeError(get().locale, err),
        });
        return null;
      } finally {
        inFlightTranslations.delete(key);
      }
    })();
    inFlightTranslations.set(key, task);
    return await task;
  },

  saveRedlines: async (cfg) => {
    const api = get().api;
    if (!api) return;
    const saved = await api.putRedlines(cfg);
    set({ redlines: saved });
    get().pushToast({ tone: 'success', title: tCurrent('toast.redlinesSaved') });
  },

  saveRouting: async (cfg) => {
    const api = get().api;
    if (!api) return;
    const saved = await api.putRouting(cfg);
    set({ routing: saved });
    get().pushToast({ tone: 'success', title: tCurrent('toast.routingSaved') });
  },

  sendLeadChat: async (factoryId, body) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.sendLeadChat(factoryId, {
        ...body,
        locale: body.locale ?? get().locale,
      });
      set((s) => {
        let turns = s.leadChatTurnsByFactory[factoryId] ?? [];
        turns = upsertLeadChatTurn(turns, res.userTurn);
        turns = upsertLeadChatTurn(turns, res.leadTurn);
        return {
          leadChatTurnsByFactory: {
            ...s.leadChatTurnsByFactory,
            [factoryId]: turns,
          },
          sharpenResultByFactory:
            res.createdCards.length > 0
              ? { ...s.sharpenResultByFactory, [factoryId]: null }
              : s.sharpenResultByFactory,
        };
      });
      if (res.createdCards.length > 0) {
        get().pushToast({
          tone: 'success',
          title: tCurrent('toast.quickDropQueued', {
            count: res.createdCards.length,
            cardWord: tCurrent(
              res.createdCards.length === 1 ? 'toast.cardSingular' : 'toast.cardPlural',
            ),
          }),
        });
        await Promise.all([get().refreshDashboard(), get().refreshFactory(factoryId)]);
      }
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.chatSendFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  sharpenPrompt: async (factoryId, body) => {
    const api = get().api;
    if (!api) return null;
    set({ sharpening: true });
    try {
      const result = await api.sharpenPrompt(factoryId, {
        ...body,
        locale: body.locale ?? get().locale,
      });
      set((s) => ({
        sharpening: false,
        sharpenResultByFactory: {
          ...s.sharpenResultByFactory,
          [factoryId]: result,
        },
      }));
      return result;
    } catch (err) {
      set({ sharpening: false });
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.sharpenFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  clearSharpenResult: (factoryId) => {
    set((s) => ({
      sharpenResultByFactory: {
        ...s.sharpenResultByFactory,
        [factoryId]: null,
      },
    }));
  },

  queueLeadChat: async (factoryId, body) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.queueLeadChat(factoryId, {
        ...body,
        locale: body.locale ?? get().locale,
      });
      set((s) => {
        const prev = s.leadChatTurnsByFactory[factoryId] ?? [];
        return {
          leadChatTurnsByFactory: {
            ...s.leadChatTurnsByFactory,
            [factoryId]: upsertLeadChatTurn(prev, res.systemTurn),
          },
          sharpenResultByFactory: {
            ...s.sharpenResultByFactory,
            [factoryId]: null,
          },
        };
      });
      if (res.cards.length === 1) {
        get().pushToast({
          tone: 'success',
          title: tCurrent('toast.cardQueued', { title: res.cards[0].title }),
        });
      } else if (res.cards.length > 1) {
        get().pushToast({
          tone: 'success',
          title: tCurrent('toast.quickDropQueued', {
            count: res.cards.length,
            cardWord: tCurrent('toast.cardPlural'),
          }),
        });
      }
      await Promise.all([get().refreshDashboard(), get().refreshFactory(factoryId)]);
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.chatQueueFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  sendCardMessage: async (cardId, body) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.sendCardMessage(cardId, {
        ...body,
        locale: body.locale ?? get().locale,
      });
      set((s) => {
        let msgs = s.cardMessagesByCard[cardId] ?? s.cardDetail?.cardMessages ?? [];
        msgs = upsertCardMessage(msgs, res.userMessage);
        msgs = upsertCardMessage(msgs, res.replyMessage);
        return {
          cardMessagesByCard: {
            ...s.cardMessagesByCard,
            [cardId]: msgs,
          },
          cardDetail:
            s.cardDetail && s.cardDetail.card.id === cardId
              ? { ...s.cardDetail, card: res.card, cardMessages: msgs }
              : s.cardDetail,
          factoryDetail:
            s.factoryDetail && s.factoryDetail.factory.id === res.card.factoryId
              ? {
                  ...s.factoryDetail,
                  cards: upsertCardInList(s.factoryDetail.cards, res.card),
                }
              : s.factoryDetail,
        };
      });
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.cardMsgFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  reworkCardFromThread: async (cardId, body) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.reworkCardFromThread(cardId, {
        ...body,
        locale: body.locale ?? get().locale,
      });
      set((s) => {
        const prev = s.cardMessagesByCard[cardId] ?? s.cardDetail?.cardMessages ?? [];
        const msgs = upsertCardMessage(prev, res.message);
        return {
          cardMessagesByCard: {
            ...s.cardMessagesByCard,
            [cardId]: msgs,
          },
          cardDetail:
            s.cardDetail && s.cardDetail.card.id === cardId
              ? { ...s.cardDetail, card: res.card, cardMessages: msgs }
              : s.cardDetail,
          factoryDetail:
            s.factoryDetail && s.factoryDetail.factory.id === res.card.factoryId
              ? {
                  ...s.factoryDetail,
                  cards: upsertCardInList(s.factoryDetail.cards, res.card),
                }
              : s.factoryDetail,
        };
      });
      get().pushToast({
        tone: 'info',
        title: tCurrent('toast.reworkFromThreadSuccess'),
      });
      await Promise.all([
        get().refreshDashboard(),
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
      ]);
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.reworkFromThreadFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  explainCard: async (cardId) => {
    const api = get().api;
    if (!api) return null;
    set({ cardExplainLoading: true });
    try {
      const res = await api.explainCard(cardId, get().locale);
      set((s) => {
        const prev = s.cardMessagesByCard[cardId] ?? s.cardDetail?.cardMessages ?? [];
        const msgs = upsertCardMessage(prev, res.message);
        return {
          cardExplainLoading: false,
          cardMessagesByCard: {
            ...s.cardMessagesByCard,
            [cardId]: msgs,
          },
          cardDetail:
            s.cardDetail && s.cardDetail.card.id === cardId
              ? { ...s.cardDetail, cardMessages: msgs }
              : s.cardDetail,
        };
      });
      return res;
    } catch (err) {
      set({ cardExplainLoading: false });
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.explainFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  toggleNightShift: async () => {
    const next = !get().nightShiftActive;
    try {
      const res = await setNightShiftPowerGuard(next);
      set({ nightShiftActive: res.active });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.powerGuardFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  loadVerifierSkill: async (repoId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const status = await api.getVerifierSkill(repoId);
      set((s) => ({
        verifierSkillByRepo: { ...s.verifierSkillByRepo, [repoId]: status },
      }));
      return status;
    } catch {
      return null;
    }
  },

  updateProtectedBoundary: async (repoId, config) => {
    const api = get().api;
    if (!api) return null;
    try {
      const updated = await api.updateProtectedBoundary(repoId, config);
      get().pushToast({ tone: 'success', title: tCurrent('toast.boundarySaved') });
      await get().refreshDashboard();
      if (get().selectedFactoryId) {
        await get().refreshFactory(get().selectedFactoryId!);
      }
      return updated;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.boundarySaveFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  bootstrapVerifierSkill: async (repoId, appName) => {
    const api = get().api;
    if (!api) return null;
    try {
      const status = await api.bootstrapVerifierSkill(repoId, appName ? { appName } : {});
      set((s) => ({
        verifierSkillByRepo: { ...s.verifierSkillByRepo, [repoId]: status },
        factoryDetail:
          s.factoryDetail && s.factoryDetail.repo.id === repoId
            ? { ...s.factoryDetail, verifierSkill: status }
            : s.factoryDetail,
      }));
      get().pushToast({ tone: 'success', title: tCurrent('toast.verifierBootstrapped') });
      await get().refreshDashboard();
      return status;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.verifierFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  auditVerifierSkill: async (repoId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const status = await api.auditVerifierSkill(repoId);
      set((s) => ({
        verifierSkillByRepo: { ...s.verifierSkillByRepo, [repoId]: status },
        factoryDetail:
          s.factoryDetail && s.factoryDetail.repo.id === repoId
            ? { ...s.factoryDetail, verifierSkill: status }
            : s.factoryDetail,
      }));
      get().pushToast({ tone: 'info', title: tCurrent('toast.verifierAudited') });
      return status;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.verifierFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  lockUpstreamCard: async (cardId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.lockUpstreamCard(cardId);
      get().pushToast({
        tone: 'success',
        title: tCurrent('toast.upstreamLocked', { count: res.unlockedCardIds.length }),
      });
      await Promise.all([
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
        get().selectedCardId === cardId ? get().openCard(cardId) : Promise.resolve(),
      ]);
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.upstreamLockFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  resolveDecisionFork: async (decisionId, optionId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const resolved = await api.resolveDecisionFork(decisionId, { optionId });
      set((s) => ({
        factoryDetail: s.factoryDetail
          ? {
              ...s.factoryDetail,
              decisionCards: (s.factoryDetail.decisionCards ?? []).map((d) =>
                d.id === decisionId ? resolved : d,
              ),
            }
          : s.factoryDetail,
        briefing: s.briefing
          ? {
              ...s.briefing,
              pendingDecisions: (s.briefing.pendingDecisions ?? []).filter(
                (d) => d.id !== decisionId,
              ),
            }
          : s.briefing,
      }));
      if (resolved.kind === 'merge_intent_conflict' && resolved.factoryId) {
        await get().refreshMergeTrains(resolved.factoryId);
      }
      get().pushToast({ tone: 'success', title: tCurrent('toast.decisionResolved') });
      return resolved;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.decisionResolveFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  translateCard: async (cardId, force = false) => {
    const api = get().api;
    if (!api) return null;
    const key = `card:${cardId}`;
    const existing = inFlightTranslations.get(key);
    if (existing) {
      return (await existing) as Card | null;
    }
    const task = (async () => {
      try {
        const updated = await api.translateCard(cardId, { force });
        set((s) => ({
          factoryDetail: s.factoryDetail
            ? {
                ...s.factoryDetail,
                cards: upsertCardInList(s.factoryDetail.cards, updated),
              }
            : s.factoryDetail,
          cardDetail:
            s.cardDetail && s.cardDetail.card.id === cardId
              ? { ...s.cardDetail, card: updated }
              : s.cardDetail,
        }));
        return updated;
      } catch (err) {
        get().pushToast({
          tone: 'error',
          title: tCurrent('toast.cardTranslateFailed'),
          detail: localizeError(get().locale, err),
        });
        throw err;
      } finally {
        inFlightTranslations.delete(key);
      }
    })();
    inFlightTranslations.set(key, task);
    return await task;
  },

  createHardeningCard: async (ruleId, factoryId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.createHardeningCard(ruleId, { factoryId });
      get().pushToast({
        tone: 'success',
        title: tCurrent('toast.hardeningCardCreated', { title: res.card.title }),
      });
      await Promise.all([
        get().refreshRules(),
        get().selectedFactoryId === factoryId ? get().refreshFactory(factoryId) : Promise.resolve(),
      ]);
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.hardeningCardFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  resolveRuleConflict: async (ruleId, resolution, merged) => {
    const api = get().api;
    if (!api) return null;
    try {
      const updated = await api.resolveRuleConflict(ruleId, {
        resolution,
        ...merged,
      });
      get().pushToast({ tone: 'success', title: tCurrent('toast.ruleConflictResolved') });
      await Promise.all([
        get().refreshRules(),
        get().briefing !== null || get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
      ]);
      return updated;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.ruleConflictFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  auditProseFat: async (repoId, targetFile) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.auditProseFat(repoId, targetFile ? { targetFile } : {});
      set({ proseFatAudit: res });
      get().pushToast({
        tone: 'info',
        title: tCurrent('toast.fatAuditDone', { count: res.items.length }),
      });
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.fatAuditFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  trimProseFat: async (repoId, linesToRemove, targetFile) => {
    const api = get().api;
    if (!api) return null;
    try {
      const res = await api.trimProseFat(repoId, { targetFile, linesToRemove });
      set((s) => ({
        proseFatAudit: s.proseFatAudit
          ? {
              ...s.proseFatAudit,
              items: s.proseFatAudit.items.filter((i) => !linesToRemove.includes(i.ruleLine)),
            }
          : null,
      }));
      get().pushToast({
        tone: 'success',
        title: tCurrent('toast.fatTrimDone', { count: res.removedCount }),
      });
      return res;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.fatTrimFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  saveNightShiftPredicate: async (factoryId, predicate) => {
    const api = get().api;
    if (!api) return null;
    try {
      const updated = await api.putNightShiftPredicate(factoryId, predicate);
      get().pushToast({ tone: 'success', title: tCurrent('toast.predicateSaved') });
      await Promise.all([
        get().refreshFactory(factoryId),
        get().refreshDashboard(),
      ]);
      return updated;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.predicateSaveFailed'),
        detail: localizeError(get().locale, err),
      });
      throw err;
    }
  },

  validateStaging: async (factoryId, body) => {
    const api = get().api;
    if (!api) throw new Error(tCurrent('error.notConnected'));
    return api.validateStaging(factoryId, body);
  },

  // --- V4 Three-Pillar Actions ---
  refreshMergeTrains: async (factoryId) => {
    const api = get().api;
    if (!api) return [];
    try {
      const batches = await api.listMergeTrainBatches(factoryId);
      set((s) => ({
        mergeTrainBatchesByFactory: {
          ...s.mergeTrainBatchesByFactory,
          [factoryId]: batches,
        },
      }));
      return batches;
    } catch {
      return [];
    }
  },

  startMergeTrain: async (factoryId, body = {}) => {
    const api = get().api;
    if (!api) return null;
    try {
      const batch = await api.startMergeTrain(factoryId, body);
      set((s) => ({
        mergeTrainBatchesByFactory: {
          ...s.mergeTrainBatchesByFactory,
          [factoryId]: upsertMergeTrainBatch(
            s.mergeTrainBatchesByFactory[factoryId] ?? [],
            batch,
          ),
        },
      }));
      get().pushToast({
        tone: batch.evictedCount > 0 ? 'warning' : 'success',
        title: tCurrent('toast.mergeTrainStarted', {
          verified: batch.verifiedCount,
          evicted: batch.evictedCount,
        }),
      });
      await Promise.all([get().refreshFactory(factoryId), get().refreshDashboard()]);
      return batch;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.mergeTrainFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  landMergeTrainBatch: async (batchId, body = {}) => {
    const api = get().api;
    if (!api) return null;
    try {
      const batch = await api.landMergeTrainBatch(batchId, body);
      set((s) => ({
        mergeTrainBatchesByFactory: {
          ...s.mergeTrainBatchesByFactory,
          [batch.factoryId]: upsertMergeTrainBatch(
            s.mergeTrainBatchesByFactory[batch.factoryId] ?? [],
            batch,
          ),
        },
      }));
      get().pushToast({
        tone: 'success',
        title: tCurrent('toast.mergeTrainLanded', { count: batch.landedCount }),
      });
      await Promise.all([
        get().refreshFactory(batch.factoryId),
        get().refreshDashboard(),
        get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
      ]);
      return batch;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.mergeTrainLandFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  rollbackMergeTrainBatch: async (batchId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const batch = await api.rollbackMergeTrainBatch(batchId);
      set((s) => ({
        mergeTrainBatchesByFactory: {
          ...s.mergeTrainBatchesByFactory,
          [batch.factoryId]: upsertMergeTrainBatch(
            s.mergeTrainBatchesByFactory[batch.factoryId] ?? [],
            batch,
          ),
        },
      }));
      get().pushToast({
        tone: 'warning',
        title: tCurrent('toast.mergeTrainRolledBack'),
      });
      await Promise.all([
        get().refreshDashboard(),
        get().selectedFactoryId ? get().refreshFactory(get().selectedFactoryId!) : Promise.resolve(),
        get().activeView === 'briefing' ? get().refreshBriefing() : Promise.resolve(),
      ]);
      return batch;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.mergeTrainRollbackFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  resolveMergeTrainConflict: async (batchId, itemId, optionId, resolutionNote) => {
    const api = get().api;
    if (!api) return null;
    try {
      const batch = await api.resolveMergeTrainConflict(batchId, itemId, {
        optionId,
        resolutionNote,
      });
      set((s) => ({
        mergeTrainBatchesByFactory: {
          ...s.mergeTrainBatchesByFactory,
          [batch.factoryId]: upsertMergeTrainBatch(
            s.mergeTrainBatchesByFactory[batch.factoryId] ?? [],
            batch,
          ),
        },
      }));
      get().pushToast({ tone: 'success', title: tCurrent('toast.decisionResolved') });
      await get().refreshFactory(batch.factoryId);
      return batch;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.decisionResolveFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  exportVerifierSkill: async (repoId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const status = await api.exportVerifierSkill(repoId);
      set((s) => ({
        verifierSkillByRepo: { ...s.verifierSkillByRepo, [repoId]: status },
      }));
      get().pushToast({ tone: 'success', title: tCurrent('toast.verifierExported') });
      await get().refreshDashboard();
      return status;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.verifierExportFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  classifyVerifierDrift: async (repoId, body = {}) => {
    const api = get().api;
    if (!api) return null;
    try {
      const report = await api.classifyVerifierDrift(repoId, body);
      set((s) => ({
        verifierDriftByRepo: { ...s.verifierDriftByRepo, [repoId]: report },
      }));
      get().pushToast({
        tone: report.driftKind === 'clean' ? 'success' : 'warning',
        title: tCurrent('toast.verifierDriftChecked', {
          kind: localizeVerifierDriftKind(get().locale, report.driftKind),
        }),
      });
      return report;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.verifierDriftFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  refreshMemoryEntries: async (params) => {
    const api = get().api;
    if (!api) return [];
    try {
      const entries = await api.listMemoryEntries(params);
      set({ memoryEntries: entries });
      return entries;
    } catch {
      return [];
    }
  },

  retireMemoryEntry: async (entryId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const updated = await api.retireMemoryEntry(entryId);
      get().pushToast({ tone: 'warning', title: tCurrent('toast.memoryEntryRetired') });
      await get().refreshMemoryEntries();
      return updated;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.ruleActionFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  translateMemoryEntry: async (entryId) => {
    const api = get().api;
    if (!api) return null;
    const key = `mem:${entryId}`;
    const existing = inFlightTranslations.get(key);
    if (existing) {
      return (await existing) as MemoryEntryV4 | null;
    }
    const task = (async () => {
      try {
        const updated = await api.translateMemoryEntry(entryId);
        await get().refreshMemoryEntries();
        return updated;
      } catch (err) {
        get().pushToast({
          tone: 'error',
          title: tCurrent('toast.cardTranslateFailed'),
          detail: localizeError(get().locale, err),
        });
        return null;
      } finally {
        inFlightTranslations.delete(key);
      }
    })();
    inFlightTranslations.set(key, task);
    return await task;
  },

  refreshWeaveRuns: async () => {
    const api = get().api;
    if (!api) return [];
    try {
      const runs = await api.listWeaveRuns();
      set({ weaveRuns: runs });
      return runs;
    } catch {
      return [];
    }
  },

  runMemoryWeave: async (body = { trigger: 'manual' }) => {
    const api = get().api;
    if (!api) return null;
    set({ weavingMemory: true });
    try {
      const report = await api.runMemoryWeave(body);
      set((s) => ({
        weavingMemory: false,
        weaveRuns: upsertWeaveRunReport(s.weaveRuns, report),
      }));
      get().pushToast({
        tone: 'success',
        title: tCurrent('toast.memoryWeaveDone', {
          auto: report.autoApplyCount,
          approval: report.requireApprovalCount,
        }),
      });
      await Promise.all([get().refreshMemoryEntries(), get().refreshRules()]);
      return report;
    } catch (err) {
      set({ weavingMemory: false });
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.memoryWeaveFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  undoWeaveRun: async (runId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const report = await api.undoWeaveRun(runId);
      set((s) => ({
        weaveRuns: upsertWeaveRunReport(s.weaveRuns, report),
        briefing:
          s.briefing?.memoryWeaveAutoSummary?.runId === runId
            ? {
                ...s.briefing,
                memoryWeaveAutoSummary: {
                  ...s.briefing.memoryWeaveAutoSummary,
                  reverted: true,
                  canUndo: false,
                },
              }
            : s.briefing,
      }));
      get().pushToast({ tone: 'warning', title: tCurrent('toast.memoryWeaveUndone') });
      await Promise.all([get().refreshMemoryEntries(), get().refreshRules()]);
      return report;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.memoryWeaveUndoFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  decideWeaveItem: async (runId, itemId, body) => {
    const api = get().api;
    if (!api) return null;
    try {
      const report = await api.decideWeaveItem(runId, itemId, body);
      set((s) => ({
        weaveRuns: upsertWeaveRunReport(s.weaveRuns, report),
      }));
      get().pushToast({ tone: 'success', title: tCurrent('toast.weaveItemDecided') });
      await Promise.all([get().refreshMemoryEntries(), get().refreshRules()]);
      return report;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.weaveItemFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  refreshEnginesDiscovery: async () => {
    const api = get().api;
    if (!api) return;
    try {
      const [discovery, specialty] = await Promise.all([
        api.getEnginesDiscovery(),
        api.getSpecialtyRouting().catch(() => ({ preferences: get().specialtyPreferences })),
      ]);
      set((s) => ({
        tierPools: discovery.tierPools,
        proxyConfig: discovery.proxy,
        modelsCacheUpdatedAt: discovery.modelsCacheUpdatedAt,
        modelsRefreshing: discovery.modelsRefreshing,
        specialtyPreferences: specialty.preferences,
        health: s.health
          ? {
              ...s.health,
              engines: discovery.engines,
              tierPools: discovery.tierPools,
              proxy: discovery.proxy,
              modelsCacheUpdatedAt: discovery.modelsCacheUpdatedAt,
              modelsRefreshing: discovery.modelsRefreshing,
            }
          : s.health,
      }));
    } catch {
      return;
    }
  },

  refreshEngineModels: async () => {
    const api = get().api;
    if (!api) return;
    set({ modelsRefreshing: true });
    try {
      const res = await api.refreshEngineModels();
      set({
        modelsRefreshing: res.modelsRefreshing,
        modelsCacheUpdatedAt: res.modelsCacheUpdatedAt,
      });
      get().pushToast({ tone: 'info', title: tCurrent('toast.modelsRefreshStarted') });
      if (!res.modelsRefreshing) {
        await get().refreshEnginesDiscovery();
      }
    } catch (err) {
      set({ modelsRefreshing: false });
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.modelsRefreshFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  probeEngineAuth: async () => {
    const api = get().api;
    if (!api) return;
    set({ probingAuth: true });
    try {
      const res = await api.probeEngineAuth();
      set((s) => ({
        probingAuth: false,
        health: s.health ? { ...s.health, engines: res.engines } : s.health,
      }));
      get().pushToast({ tone: 'success', title: tCurrent('toast.authProbeDone') });
    } catch (err) {
      set({ probingAuth: false });
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.authProbeFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  saveSpecialtyRouting: async (preferences) => {
    const api = get().api;
    if (!api) return;
    try {
      const res = await api.putSpecialtyRouting({ preferences });
      set({ specialtyPreferences: res.preferences });
      get().pushToast({ tone: 'success', title: tCurrent('toast.specialtySaved') });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.specialtySaveFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  saveClaudeChannelTier: async (overrideTier) => {
    const api = get().api;
    if (!api) return null;
    try {
      const info = await api.putClaudeChannelTier({ overrideTier });
      set((s) => ({
        health: s.health
          ? {
              ...s.health,
              engines: s.health.engines.map((e) =>
                e.id === 'claude' ? { ...e, channelInfo: info } : e,
              ),
            }
          : s.health,
      }));
      get().pushToast({ tone: 'success', title: tCurrent('toast.claudeTierSaved') });
      await get().refreshEnginesDiscovery();
      return info;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.claudeTierFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  saveProxyConfig: async (body) => {
    const api = get().api;
    if (!api) return null;
    try {
      const saved = await api.putProxyConfig(body);
      set((s) => ({
        proxyConfig: saved,
        health: s.health ? { ...s.health, proxy: saved } : s.health,
      }));
      get().pushToast({ tone: 'success', title: tCurrent('toast.proxySaved') });
      return saved;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.proxySaveFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  launchEngineCliLogin: async (engine) => {
    try {
      await launchCliLogin(engine);
      get().pushToast({
        tone: 'info',
        title: tCurrent('toast.cliLoginLaunched', { engine }),
      });
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('toast.cliLoginFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },

  runCardJudgeSelfCheck: async (cardId) => {
    const api = get().api;
    if (!api) return null;
    try {
      const report = await api.runCardJudgeSelfCheck(cardId);
      set((s) => ({
        cardDetail:
          s.cardDetail && s.cardDetail.card.id === cardId
            ? {
                ...s.cardDetail,
                judgeReport: report,
                card: {
                  ...s.cardDetail.card,
                  judgeVerdict: report.latestVerdict,
                  judgeAntiCheatStatus: report.antiCheatStatus,
                  nightShiftAutoLandAllowed: report.nightShiftAutoLandAllowed,
                },
              }
            : s.cardDetail,
      }));
      get().pushToast({
        tone: report.selfCheck.status === 'passed' ? 'success' : 'warning',
        title: tCurrent('judge.toast.selfCheckPassed'),
      });
      return report;
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('judge.toast.selfCheckFailed'),
        detail: localizeError(get().locale, err),
      });
      return null;
    }
  },

  lockCardDirection: async (cardId, chosenDirection) => {
    const api = get().api;
    if (!api) return;
    try {
      const res = await api.lockCardDirection(cardId, { chosenDirection });
      set((s) => ({
        cardDetail:
          s.cardDetail && s.cardDetail.card.id === cardId
            ? { ...s.cardDetail, card: res.card, judgeReport: res.report }
            : s.cardDetail,
        factoryDetail: s.factoryDetail
          ? {
              ...s.factoryDetail,
              cards: upsertCardInList(s.factoryDetail.cards, res.card),
            }
          : null,
      }));
      get().pushToast({
        tone: 'success',
        title: tCurrent('judge.toast.directionLocked'),
      });
      if (res.unlockedCardIds.length > 0 && get().selectedFactoryId) {
        await get().refreshFactory(get().selectedFactoryId!);
      }
    } catch (err) {
      get().pushToast({
        tone: 'error',
        title: tCurrent('judge.toast.directionLockFailed'),
        detail: localizeError(get().locale, err),
      });
    }
  },
}));
