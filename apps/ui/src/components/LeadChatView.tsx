import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  KanbanSquare,
  RefreshCw,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { BotAvatar } from '@/components/BotAvatar';
import { localizeRigorTier, localizeRole } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';
import type {
  ClarifyOption,
  ClarifyQuestion,
  LeadChatTurn,
  ChatRigorTier,
  SharpenResult,
  SuggestedCardDraft,
} from '@/types';

const RIGOR_CYCLE: ChatRigorTier[] = ['auto', 'light', 'standard', 'strict'];

function nextRigorTier(current: ChatRigorTier): ChatRigorTier {
  const idx = RIGOR_CYCLE.indexOf(current);
  return RIGOR_CYCLE[(idx + 1) % RIGOR_CYCLE.length];
}

function SharpenResultCard({
  result,
  rigorTier,
  busy,
  onDismiss,
  onQueue,
}: {
  result: SharpenResult;
  rigorTier: ChatRigorTier;
  busy: boolean;
  onDismiss?: () => void;
  onQueue: (opts: {
    prompt: string;
    leadRestatement: string;
    acceptanceCriteria: string[];
    rigorTier: ChatRigorTier;
    confirmBoundaries: boolean;
  }) => void;
}) {
  const { t } = useI18n();
  const [selectedTerms, setSelectedTerms] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const term of result.reframeTerms) {
      init[term.id] = term.selectedByDefault;
    }
    return init;
  });

  useEffect(() => {
    const init: Record<string, boolean> = {};
    for (const term of result.reframeTerms) {
      init[term.id] = term.selectedByDefault;
    }
    setSelectedTerms(init);
  }, [result]);

  const toggleTerm = (id: string) => {
    setSelectedTerms((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleQueue = () => {
    const chosenTermNames = result.reframeTerms
      .filter((term) => selectedTerms[term.id])
      .map((term) => term.term);
    const basePrompt = result.rewrittenPrompt.trim();
    const finalPrompt =
      chosenTermNames.length > 0 && !chosenTermNames.every((name) => basePrompt.includes(name))
        ? `${basePrompt}\n(${chosenTermNames.join(', ')})`
        : basePrompt;
    onQueue({
      prompt: finalPrompt,
      leadRestatement: result.leadRestatement,
      acceptanceCriteria: result.acceptanceCriteria,
      rigorTier: result.rigorTier ?? rigorTier,
      confirmBoundaries: result.touchedBoundaries.length > 0,
    });
  };

  return (
    <div
      data-testid="sharpen-result-card"
      className="forge-surface space-y-3.5 rounded-2xl p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-primary)]">
          <Wand2 className="h-4 w-4" />
          <span>{t('chat.sharpenHeading')}</span>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-pill)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3 w-3" />
            {t('chat.sharpenDismiss')}
          </button>
        )}
      </div>

      {result.leadRestatement && (
        <div
          data-testid="sharpen-restatement"
          className="rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/8 px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)]"
        >
          <span className="mr-1.5 text-[10px] font-semibold text-[var(--accent-primary)]">
            {t('chat.restatementLabel')}:
          </span>
          {result.leadRestatement}
        </div>
      )}

      {result.reframeTriggered && result.reframeTerms.length > 0 && (
        <div
          data-testid="reframe-terms-section"
          className="space-y-2 rounded-xl border border-[var(--color-link)]/35 bg-[var(--color-link)]/8 p-3"
        >
          <div className="text-[11px] font-semibold text-[var(--color-link)]">
            {t('chat.reframeHeading')}
          </div>
          {result.reframeReason && (
            <div className="text-[11px] text-[var(--text-secondary)]">{result.reframeReason}</div>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {result.reframeTerms.map((term) => {
              const checked = Boolean(selectedTerms[term.id]);
              return (
                <label
                  key={term.id}
                  data-testid={`reframe-term-${term.id}`}
                  className={`flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                    checked
                      ? 'border-[var(--color-link)]/60 bg-[var(--bg-card)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] opacity-75'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleTerm(term.id)}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--color-link)]"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-primary)]">{term.term}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-[var(--text-secondary)]">
                      {term.plainMeaning}
                    </div>
                    {term.addsValue && (
                      <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                        {t('chat.reframeAddsValue', { value: term.addsValue })}
                      </div>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          {t('chat.sharpenRewrittenLabel')}
        </div>
        <div
          data-testid="sharpen-rewritten-prompt"
          className="whitespace-pre-wrap rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--text-primary)]"
        >
          {result.rewrittenPrompt}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {result.blindSpots.length > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-warning)]">
              {t('chat.sharpenBlindSpots')}
            </div>
            <ul className="space-y-1 text-[11px] leading-snug text-[var(--text-secondary)]">
              {result.blindSpots.map((spot, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-[var(--color-warning)]" />
                  <span>{spot}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {result.acceptanceCriteria.length > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-success)]">
              {t('chat.sharpenAcceptance')}
            </div>
            <ul className="space-y-1 text-[11px] leading-snug text-[var(--text-secondary)]">
              {result.acceptanceCriteria.map((item, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[var(--color-success)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {(result.rawSourceStart || result.experimentVsTaste) && (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {result.rawSourceStart && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
              <div className="mb-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                {t('chat.sharpenRawStart')}
              </div>
              <div>{result.rawSourceStart}</div>
            </div>
          )}
          {result.experimentVsTaste && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
              <div className="mb-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                {t('chat.sharpenExperimentTaste')}
              </div>
              <div>{result.experimentVsTaste}</div>
            </div>
          )}
        </div>
      )}

      {result.touchedBoundaries.length > 0 && (
        <div
          data-testid="boundary-warning"
          className="rounded-xl border border-[var(--color-redline)]/40 bg-[var(--color-redline)]/8 p-3 text-xs"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[var(--color-redline)]">
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{t('chat.boundaryWarningHeading')}</span>
          </div>
          <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
            {t('chat.boundaryWarningDesc')}
          </p>
          <ul className="mt-1.5 space-y-1 text-[11px] text-[var(--color-redline)]">
            {result.touchedBoundaries.map((b, idx) => (
              <li key={idx}>· {b}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="button"
          data-testid="sharpen-queue-btn"
          disabled={busy}
          onClick={handleQueue}
          className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-45"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {t('chat.useThisAndStart')}
        </button>
      </div>
    </div>
  );
}

function SuggestedDraftsBlock({
  turn,
  busy,
  onQueueSelected,
}: {
  turn: LeadChatTurn;
  busy: boolean;
  onQueueSelected: (drafts: SuggestedCardDraft[]) => void;
}) {
  const { t } = useI18n();
  const drafts = turn.suggestedCards ?? [];
  const [selected, setSelected] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    for (const d of drafts) map[d.id] = d.selected;
    return map;
  });

  const chosenDrafts = drafts.filter((d) => selected[d.id]);

  return (
    <div
      data-testid="suggested-cards-section"
      className="mt-3 space-y-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] p-3"
    >
      <div className="text-[11px] font-semibold text-[var(--text-primary)]">
        {t('chat.suggestedCardsHeading', { count: drafts.length })}
      </div>
      <div className="space-y-1.5">
        {drafts.map((draft) => {
          const checked = Boolean(selected[draft.id]);
          return (
            <label
              key={draft.id}
              className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs"
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() =>
                  setSelected((prev) => ({ ...prev, [draft.id]: !prev[draft.id] }))
                }
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent-primary)]"
              />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[var(--text-primary)]">{draft.title}</div>
                {draft.leadRestatement && (
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    {draft.leadRestatement}
                  </div>
                )}
              </div>
            </label>
          );
        })}
      </div>
      <div className="flex justify-end pt-1">
        <button
          type="button"
          data-testid="queue-selected-drafts-btn"
          disabled={busy || chosenDrafts.length === 0}
          onClick={() => onQueueSelected(chosenDrafts)}
          className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-40"
          style={{ backgroundColor: 'var(--accent-primary)' }}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {t('chat.queueSelectedDrafts', { count: chosenDrafts.length })}
        </button>
      </div>
    </div>
  );
}

export function LeadChatView() {
  const { locale, t } = useI18n();
  const dashboard = useFactoryStore((s) => s.dashboard);
  const selectedFactoryId = useFactoryStore((s) => s.selectedFactoryId);
  const factoryDetail = useFactoryStore((s) => s.factoryDetail);
  const leadChatTurnsByFactory = useFactoryStore((s) => s.leadChatTurnsByFactory);
  const sharpenResultByFactory = useFactoryStore((s) => s.sharpenResultByFactory);
  const sharpening = useFactoryStore((s) => s.sharpening);
  const openChatForFactory = useFactoryStore((s) => s.openChatForFactory);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const openCard = useFactoryStore((s) => s.openCard);
  const setActiveView = useFactoryStore((s) => s.setActiveView);
  const syncGithub = useFactoryStore((s) => s.syncGithub);
  const sendLeadChat = useFactoryStore((s) => s.sendLeadChat);
  const sharpenPrompt = useFactoryStore((s) => s.sharpenPrompt);
  const clearSharpenResult = useFactoryStore((s) => s.clearSharpenResult);
  const queueLeadChat = useFactoryStore((s) => s.queueLeadChat);

  const [inputText, setInputText] = useState('');
  const [includeJargon, setIncludeJargon] = useState(false);
  const [rigorTier, setRigorTier] = useState<ChatRigorTier>('auto');
  const [sending, setSending] = useState(false);
  const [queuing, setQueuing] = useState(false);
  const streamRef = useRef<HTMLDivElement | null>(null);
  const sharpenRef = useRef<HTMLDivElement | null>(null);

  const factories = dashboard?.factories ?? [];
  const activeFactory = useMemo(() => {
    if (selectedFactoryId) {
      const match = factories.find((f) => f.id === selectedFactoryId);
      if (match) return match;
    }
    if (factoryDetail?.factory) return factoryDetail.factory;
    return factories[0] ?? null;
  }, [factories, factoryDetail?.factory, selectedFactoryId]);

  const activeRepo = useMemo(() => {
    if (!activeFactory) return null;
    if (factoryDetail?.repo.id === activeFactory.repoId) return factoryDetail.repo;
    return dashboard?.repos.find((r) => r.id === activeFactory.repoId) ?? null;
  }, [activeFactory, dashboard?.repos, factoryDetail?.repo]);

  const turns = activeFactory ? leadChatTurnsByFactory[activeFactory.id] ?? [] : [];
  const activeSharpen = activeFactory ? sharpenResultByFactory[activeFactory.id] ?? null : null;

  const cardsById = useMemo(() => {
    const map = new Map<string, { seqNumber: number; title: string }>();
    for (const c of factoryDetail?.cards ?? []) {
      map.set(c.id, { seqNumber: c.seqNumber, title: c.title });
    }
    return map;
  }, [factoryDetail?.cards]);

  useEffect(() => {
    if (activeSharpen && sharpenRef.current) {
      if (typeof sharpenRef.current.scrollIntoView === 'function') {
        sharpenRef.current.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
      return;
    }
    if (streamRef.current) {
      streamRef.current.scrollTop = streamRef.current.scrollHeight;
    }
  }, [turns.length, activeSharpen]);

  if (!activeFactory) {
    return (
      <div
        data-testid="lead-chat-empty-factory"
        className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center"
      >
        <div className="text-sm font-semibold text-[var(--text-primary)]">
          {t('chat.noFactoryTitle')}
        </div>
        <p className="max-w-sm text-xs text-[var(--text-secondary)]">
          {t('chat.noFactoryDesc')}
        </p>
        <button
          type="button"
          onClick={() => setActiveView('map')}
          className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]"
        >
          {t('board.backToMap')}
        </button>
      </div>
    );
  }

  const handleSend = async (mode: 'chat' | 'direct_queue' = 'chat') => {
    const text = inputText.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const res = await sendLeadChat(activeFactory.id, {
        text,
        rigorTier,
        mode,
      });
      if (res) {
        setInputText('');
      }
    } finally {
      setSending(false);
    }
  };

  const handleSharpen = async () => {
    const text = inputText.trim();
    if (!text || sharpening) return;
    await sharpenPrompt(activeFactory.id, {
      text,
      rigorTier,
      includeJargon,
    });
  };

  const handleAnswerClarify = async (question: ClarifyQuestion, option: ClarifyOption) => {
    if (sending) return;
    setSending(true);
    try {
      await sendLeadChat(activeFactory.id, {
        text: option.label,
        rigorTier,
        mode: 'chat',
        selectedAnswers: [{ questionId: question.id, value: option.value }],
      });
    } finally {
      setSending(false);
    }
  };

  const handleQueueFromTurn = async (turn: LeadChatTurn) => {
    if (queuing) return;
    setQueuing(true);
    try {
      await queueLeadChat(activeFactory.id, {
        turnId: turn.id,
        leadRestatement: turn.leadRestatement ?? undefined,
        rigorTier: turn.rigorTier ?? rigorTier,
        confirmBoundaries: Boolean(turn.touchedBoundaries && turn.touchedBoundaries.length > 0),
      });
    } finally {
      setQueuing(false);
    }
  };

  const handleQueueSelectedDrafts = async (turn: LeadChatTurn, drafts: SuggestedCardDraft[]) => {
    if (queuing || drafts.length === 0) return;
    setQueuing(true);
    try {
      await queueLeadChat(activeFactory.id, {
        turnId: turn.id,
        rigorTier: turn.rigorTier ?? rigorTier,
        selectedDrafts: drafts.map((d) => ({
          title: d.title,
          description: d.description,
          leadRestatement: d.leadRestatement,
          acceptanceCriteria: d.acceptanceCriteria,
        })),
        confirmBoundaries: Boolean(turn.touchedBoundaries && turn.touchedBoundaries.length > 0),
      });
    } finally {
      setQueuing(false);
    }
  };

  const handleQueueFromSharpen = async (opts: {
    prompt: string;
    leadRestatement: string;
    acceptanceCriteria: string[];
    rigorTier: ChatRigorTier;
    confirmBoundaries: boolean;
  }) => {
    if (queuing) return;
    setQueuing(true);
    try {
      await queueLeadChat(activeFactory.id, {
        prompt: opts.prompt,
        leadRestatement: opts.leadRestatement,
        acceptanceCriteria: opts.acceptanceCriteria,
        rigorTier: opts.rigorTier,
        confirmBoundaries: opts.confirmBoundaries,
      });
      setInputText('');
    } finally {
      setQueuing(false);
    }
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSend('direct_queue');
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend('chat');
    }
  };

  const starters = [t('chat.starter1'), t('chat.starter2'), t('chat.starter3')];

  return (
    <div
      data-testid="lead-chat-view"
      className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--bg-canvas)]"
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/85 px-5 py-2.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-3">
          <BotAvatar
            name={activeFactory.leadName}
            avatar={activeFactory.leadAvatar}
            size={30}
            active={activeFactory.workingCount > 0}
            needsYou={activeFactory.needsYouCount > 0}
          />
          <div className="flex min-w-0 items-center gap-2">
            {factories.length > 1 ? (
              <select
                data-testid="chat-factory-switcher"
                aria-label={t('chat.factorySwitchAria')}
                value={activeFactory.id}
                onChange={(e) => void openChatForFactory(e.target.value)}
                className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              >
                {factories.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {activeFactory.name}
              </span>
            )}
            <span className="truncate rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
              {activeFactory.leadName}
              {activeRepo ? ` · ${activeRepo.name}` : ''}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {activeRepo && (
            <button
              type="button"
              data-testid="chat-sync-github-btn"
              onClick={() => void syncGithub(activeRepo.id, activeFactory.id)}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              title={t('board.syncGhTitle')}
            >
              <RefreshCw className="h-3 w-3" />
              {t('chat.syncGithub')}
            </button>
          )}
          <button
            type="button"
            data-testid="chat-view-board-btn"
            onClick={() => void openFactory(activeFactory.id)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-primary)]"
          >
            <KanbanSquare className="h-3.5 w-3.5" />
            {t('chat.viewBoard')}
          </button>
        </div>
      </div>

      <div ref={streamRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
        <div className="mx-auto max-w-3xl space-y-4">
          {turns.length === 0 && !activeSharpen ? (
            <div
              data-testid="lead-chat-empty-state"
              className="forge-surface rounded-2xl px-6 py-10 text-center"
            >
              <div className="mx-auto mb-3 flex justify-center">
                <BotAvatar
                  name={activeFactory.leadName}
                  avatar={activeFactory.leadAvatar}
                  size={44}
                  active={activeFactory.workingCount > 0}
                />
              </div>
              <h1 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {t('chat.emptyTitle', { lead: activeFactory.leadName })}
              </h1>
              <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
                {t('chat.emptyDesc', { lead: activeFactory.leadName })}
              </p>

              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {starters.map((starter, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setInputText(starter)}
                    className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-left text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            turns.map((turn) => {
              const isUser = turn.role === 'user';
              const isSystem = turn.role === 'system';
              const hasQuestions = Boolean(turn.questions && turn.questions.length > 0);
              const hasDrafts = Boolean(turn.suggestedCards && turn.suggestedCards.length > 0);
              const hasBoundaries = Boolean(
                turn.touchedBoundaries && turn.touchedBoundaries.length > 0,
              );
              const hasQueuedCards = Boolean(turn.queuedCardIds && turn.queuedCardIds.length > 0);

              return (
                <div
                  key={turn.id}
                  data-testid={`chat-turn-${turn.role}`}
                  className={
                    isUser
                      ? 'ml-auto max-w-[85%] rounded-2xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/12 px-4 py-3 text-xs leading-relaxed text-[var(--text-primary)]'
                      : isSystem
                        ? 'rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3 text-xs text-[var(--text-secondary)]'
                        : 'forge-surface rounded-2xl px-4 py-3.5 text-xs text-[var(--text-primary)]'
                  }
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-secondary)]">
                      {turn.role === 'lead'
                        ? activeFactory.leadName
                        : localizeRole(locale, turn.role)}
                    </span>
                    <span>{formatRelativeTime(turn.ts, locale)}</span>
                  </div>

                  {!isUser && turn.leadRestatement && (
                    <div
                      data-testid="lead-restatement"
                      className="mb-2.5 rounded-xl border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/8 px-3 py-2 text-xs font-medium leading-relaxed text-[var(--text-primary)]"
                    >
                      <span className="mr-1.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                        {t('chat.restatementLabel')}:
                      </span>
                      {turn.leadRestatement}
                    </div>
                  )}

                  {turn.text && turn.text !== turn.leadRestatement && (
                    <div className="whitespace-pre-wrap leading-relaxed">{turn.text}</div>
                  )}

                  {hasQuestions && (
                    <div
                      data-testid="clarify-questions"
                      className="mt-3 space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3"
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('chat.clarifyHeading')}
                      </div>
                      {turn.questions!.map((q) => (
                        <div key={q.id} className="space-y-1.5">
                          <div className="text-xs font-medium text-[var(--text-primary)]">
                            {q.prompt}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {q.options.map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={sending}
                                onClick={() => void handleAnswerClarify(q, opt)}
                                className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:opacity-45"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {turn.sharpenResult && (
                    <div className="mt-3">
                      <SharpenResultCard
                        result={turn.sharpenResult}
                        rigorTier={rigorTier}
                        busy={queuing}
                        onQueue={(opts) => void handleQueueFromSharpen(opts)}
                      />
                    </div>
                  )}

                  {hasDrafts && (
                    <SuggestedDraftsBlock
                      turn={turn}
                      busy={queuing}
                      onQueueSelected={(drafts) => void handleQueueSelectedDrafts(turn, drafts)}
                    />
                  )}

                  {hasBoundaries && (
                    <div
                      data-testid="boundary-warning"
                      className="mt-3 rounded-xl border border-[var(--color-redline)]/40 bg-[var(--color-redline)]/8 p-3"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--color-redline)]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>{t('chat.boundaryWarningHeading')}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                        {t('chat.boundaryWarningDesc')}
                      </p>
                      <ul className="mt-1.5 space-y-1 text-[11px] text-[var(--color-redline)]">
                        {turn.touchedBoundaries!.map((b, idx) => (
                          <li key={idx}>· {b}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {turn.readyToQueue && !hasDrafts && !hasQueuedCards && !turn.sharpenResult && (
                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        data-testid="turn-create-card-btn"
                        disabled={queuing}
                        onClick={() => void handleQueueFromTurn(turn)}
                        className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-45"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {t('chat.createCardAndStart')}
                      </button>
                    </div>
                  )}

                  {hasQueuedCards && (
                    <div className="mt-3 space-y-1.5 border-t border-[var(--border-subtle)] pt-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        {t('chat.queuedCardsLabel')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {turn.queuedCardIds!.map((cardId) => {
                          const meta = cardsById.get(cardId);
                          return (
                            <button
                              key={cardId}
                              type="button"
                              data-testid={`queued-card-chip-${cardId}`}
                              onClick={() => void openCard(cardId)}
                              title={t('chat.openCardHint')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-success)]/40 bg-[var(--color-success)]/12 px-2.5 py-1 text-[11px] font-medium text-[var(--color-success)] transition-colors hover:bg-[var(--color-success)]/20"
                            >
                              <span>
                                {meta ? `#${meta.seqNumber} ${meta.title}` : `#${cardId.slice(0, 6)}`}
                              </span>
                              <ArrowUpRight className="h-3 w-3" />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {activeSharpen && (
            <div ref={sharpenRef}>
              <SharpenResultCard
                result={activeSharpen}
                rigorTier={rigorTier}
                busy={queuing}
                onDismiss={() => clearSharpenResult(activeFactory.id)}
                onQueue={(opts) => void handleQueueFromSharpen(opts)}
              />
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/90 px-5 py-3.5 backdrop-blur-md">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--border-card)] bg-[var(--bg-card)] p-2.5 shadow-sm focus-within:border-[var(--accent-primary)]/60">
          <textarea
            rows={3}
            data-testid="lead-chat-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder={t('chat.inputPlaceholder')}
            className="w-full resize-none bg-transparent px-1.5 py-1 text-xs leading-relaxed text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
          />

          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="sharpen-btn"
                disabled={!inputText.trim() || sharpening}
                onClick={() => void handleSharpen()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-primary)]/20 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {sharpening ? t('chat.polishing') : t('chat.polishPrompt')}
              </button>

              <label
                title={t('chat.suggestTermsTitle')}
                className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-2 py-1.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <input
                  type="checkbox"
                  data-testid="include-jargon-toggle"
                  checked={includeJargon}
                  onChange={(e) => setIncludeJargon(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
                />
                <span>{t('chat.suggestTerms')}</span>
              </label>

              <button
                type="button"
                data-testid="rigor-tier-pill"
                onClick={() => setRigorTier((prev) => nextRigorTier(prev))}
                title={t('chat.rigorTooltip')}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-pill)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-card)] hover:text-[var(--text-primary)]"
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>{t('chat.rigorLabel', { tier: localizeRigorTier(locale, rigorTier) })}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden font-mono text-[10px] text-[var(--text-muted)] sm:inline">
                {t('chat.directQueueHint')}
              </span>
              <button
                type="button"
                data-testid="lead-chat-send-btn"
                disabled={!inputText.trim() || sending}
                onClick={() => void handleSend('chat')}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <Send className="h-3.5 w-3.5" />
                {t('chat.sendBtn')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
