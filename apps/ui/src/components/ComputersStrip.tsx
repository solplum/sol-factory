import { useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Bot,
  Globe,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Pause,
  Play,
  Send,
  TerminalSquare,
  Video,
  X,
} from 'lucide-react';
import { SyncedVideoCompare } from '@/components/SyncedVideoCompare';
import { localizePane, localizeRole, localizeWsStatus, tCurrent } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { decodeBase64ToBytes, formatRelativeTime } from '@/lib/format';
import { subscribeTerminalChunks, useFactoryStore } from '@/store/factoryStore';
import type { AgentRun, ExpandedPaneKind, Factory, LeadMessage, ProofArtifact } from '@/types';

interface ComputersStripProps {
  factory: Factory;
  activeRuns: AgentRun[];
  leadMessages: LeadMessage[];
  proofArtifacts?: ProofArtifact[];
}

function LiveBrowserCanvas({
  run,
  expanded,
  onExpand,
}: {
  run: AgentRun | undefined;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { t } = useI18n();
  const api = useFactoryStore((s) => s.api);
  const browserFrames = useFactoryStore((s) => s.browserFrames);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [paused, setPaused] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const frame = run ? browserFrames[run.id] : undefined;

  const handleTogglePause = async () => {
    if (!api || !run) return;
    const next = !paused;
    try {
      await api.browserTakeover(run.id, { action: next ? 'pause' : 'resume' });
      setPaused(next);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.browserTakeoverError'),
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleCanvasClick = async (e: MouseEvent<HTMLDivElement>) => {
    if (!api || !run || !paused || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 1280);
    const y = Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * 800);
    try {
      await api.browserTakeover(run.id, { action: 'click', x, y });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.takeoverClickFailed'),
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
          <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--color-link)]" />
          <span className="truncate">{t('computers.liveBrowser')}</span>
          {frame && (
            <span className="tabular-nums shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
              {t('computers.stepCounter', { step: frame.stepIndex, total: frame.totalSteps })}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {run && (
            <button
              type="button"
              onClick={() => void handleTogglePause()}
              className={`flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                paused
                  ? 'bg-[var(--accent-primary)] text-[#0B0C0F]'
                  : 'bg-white/6 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {paused ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
              {paused ? t('computers.resume') : t('computers.takeover')}
            </button>
          )}
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title={t('computers.expandBrowser')}
              aria-label={t('computers.expandBrowser')}
              className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-white/8 hover:text-[var(--text-primary)]"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div
        onClick={(e) => void handleCanvasClick(e)}
        className={`relative flex flex-1 items-center justify-center overflow-hidden bg-black ${
          paused ? 'cursor-crosshair' : ''
        } ${expanded ? 'min-h-[65vh]' : 'min-h-[140px]'}`}
      >
        {frame ? (
          <>
            <img
              ref={imgRef}
              src={`data:image/jpeg;base64,${frame.jpegBase64}`}
              alt={t('computers.viewportAlt')}
              className="h-full w-full object-contain"
              draggable={false}
            />
            <div
              className="pointer-events-none absolute -translate-x-1 -translate-y-1 transition-all duration-150"
              style={{
                left: `${Math.max(4, Math.min(92, (frame.cursor.x / 1280) * 100))}%`,
                top: `${Math.max(4, Math.min(90, (frame.cursor.y / 800) * 100))}%`,
              }}
            >
              <MousePointerClick
                className="h-4 w-4 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]"
                style={{ color: 'var(--accent-primary)' }}
              />
              <span
                className="ml-2 inline-block whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-semibold text-[#0B0C0F] shadow-lg"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {frame.cursor.label || t('computers.defaultCursor')}
              </span>
            </div>
            {paused && (
              <div className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-[var(--accent-primary)]/60 bg-black/80 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-primary)] backdrop-blur">
                {t('computers.takeoverBanner')}
              </div>
            )}
          </>
        ) : (
          <div className="px-4 text-center">
            <Globe className="mx-auto mb-1.5 h-5 w-5 text-[var(--text-muted)]" />
            <div className="text-[11px] text-[var(--text-secondary)]">
              {run
                ? t('computers.waitingCdp', { role: run.roleName })
                : t('computers.noBrowserSession')}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LiveTerminalPane({
  run,
  expanded,
  onExpand,
}: {
  run: AgentRun | undefined;
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { locale, t } = useI18n();
  const api = useFactoryStore((s) => s.api);
  const ws = useFactoryStore((s) => s.ws);
  const wsStatus = useFactoryStore((s) => s.wsStatus);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new Terminal({
      cursorBlink: true,
      fontSize: expanded ? 12 : 10.5,
      fontFamily: '"SF Mono", "JetBrains Mono", Menlo, monospace',
      theme: {
        background:
          getComputedStyle(document.documentElement).getPropertyValue('--bg-terminal').trim() ||
          '#090B0E',
        foreground:
          getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim() ||
          '#F2F3F5',
        cursor:
          getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() ||
          '#F97316',
      },
      convertEol: true,
      scrollback: 2500,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(el);
    try {
      fit.fit();
    } catch {
      // Container may not have dimensions yet
    }
    termRef.current = term;
    fitRef.current = fit;

    const dataDispose = term.onData((data) => {
      if (!run) return;
      const sent = ws?.sendPtyInput(run.id, data);
      if (!sent && api) {
        void api.sendPtyInput(run.id, data).catch(() => {
          term.writeln(`\r\n\x1b[31m${tCurrent('computers.ptyInputFailed')}\x1b[0m`);
        });
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      try {
        fit.fit();
        if (run && term.rows > 0 && term.cols > 0) {
          ws?.sendPtyResize(run.id, term.rows, term.cols);
        }
      } catch {
        // Ignore transient resize errors
      }
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      dataDispose.dispose();
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }, [run?.id, expanded, api, ws]);

  useEffect(() => {
    const term = termRef.current;
    if (!term || !run) return;

    term.reset();
    let cancelled = false;

    if (api) {
      void api
        .getRunLogs(run.id, 0, 200)
        .then((res) => {
          if (cancelled || !termRef.current) return;
          for (const chunk of res.chunks) {
            termRef.current.write(chunk.data);
          }
        })
        .catch(() => {
          // Real live chunks will still stream over WS
        });
    }

    const unsub = subscribeTerminalChunks(run.id, (b64) => {
      if (!termRef.current) return;
      try {
        termRef.current.write(decodeBase64ToBytes(b64));
      } catch {
        termRef.current.write(b64);
      }
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [run?.id, api]);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
          <TerminalSquare className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
          <span className="truncate">
            {run ? `${run.roleName} · ${run.engine}` : t('computers.liveTerminal')}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className={`whitespace-nowrap text-[9px] font-semibold uppercase tracking-wider ${
              wsStatus === 'open' ? 'text-[var(--color-success)]' : 'text-[var(--color-warning)]'
            }`}
          >
            {run
              ? wsStatus === 'open'
                ? t('computers.ptyLive')
                : localizeWsStatus(locale, wsStatus)
              : t('computers.ptyIdle')}
          </span>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title={t('computers.expandTerminal')}
              aria-label={t('computers.expandTerminal')}
              className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-white/8 hover:text-[var(--text-primary)]"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
      <div
        className={`relative w-full flex-1 overflow-hidden ${expanded ? 'min-h-[65vh]' : 'min-h-[140px]'}`}
      >
        {!run ? (
          <div className="flex h-full flex-col items-center justify-center p-4 text-center">
            <TerminalSquare className="mb-1.5 h-5 w-5 text-[var(--text-muted)]" />
            <div className="text-[11px] text-[var(--text-secondary)]">
              {t('computers.noPtySession')}
            </div>
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full" />
        )}
      </div>
    </div>
  );
}

function LeadCommandPane({
  factory,
  leadMessages,
  activeRuns,
  expanded,
  onExpand,
}: {
  factory: Factory;
  leadMessages: LeadMessage[];
  activeRuns: AgentRun[];
  expanded: boolean;
  onExpand?: () => void;
}) {
  const { locale, t } = useI18n();
  const sendLeadMessage = useFactoryStore((s) => s.sendLeadMessage);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [leadMessages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      await sendLeadMessage(factory.id, draft);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const sparkValues = [
    activeRuns.length > 0 ? 70 : 18,
    Math.min(100, 20 + factory.workingCount * 22),
    Math.min(100, 15 + factory.mergedToday * 18),
    Math.min(100, 12 + factory.needsYouCount * 24),
    Math.min(100, 25 + activeRuns.filter((r) => r.status === 'running').length * 25),
    factory.status === 'running' ? 88 : 22,
  ];

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
          <Bot className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
          <span className="truncate">
            {factory.leadName} · {t('common.lead')}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="flex h-3.5 items-end gap-0.5">
            {sparkValues.map((v, i) => (
              <span
                key={i}
                className="w-1 rounded-t-xs"
                style={{
                  height: `${Math.max(20, v)}%`,
                  backgroundColor:
                    factory.status === 'running' ? 'var(--color-success)' : 'var(--accent-primary)',
                  opacity: 0.45 + (i / sparkValues.length) * 0.55,
                }}
              />
            ))}
          </div>
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              title={t('computers.expandLead')}
              aria-label={t('computers.expandLead')}
              className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-white/8 hover:text-[var(--text-primary)]"
            >
              <Maximize2 className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div
        ref={listRef}
        className={`flex-1 space-y-1.5 overflow-y-auto p-2.5 ${expanded ? 'min-h-[55vh]' : 'min-h-[100px]'}`}
      >
        {leadMessages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-4 text-center text-[11px] text-[var(--text-muted)]">
            <Activity className="mb-1 h-4 w-4" />
            {t('computers.steerLeadEmpty', { name: factory.leadName })}
          </div>
        ) : (
          leadMessages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
                m.role === 'user'
                  ? 'ml-5 border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/12 text-[var(--text-primary)]'
                  : m.role === 'system'
                    ? 'bg-white/4 font-mono text-[10px] text-[var(--text-muted)]'
                    : 'mr-4 border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              <div className="mb-0.5 flex items-center justify-between gap-2 text-[9px] text-[var(--text-muted)]">
                <span className="font-semibold uppercase">{localizeRole(locale, m.role)}</span>
                <span>{formatRelativeTime(m.ts, locale)}</span>
              </div>
              <div>{m.text}</div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex items-center gap-1.5 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-1.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('computers.messageLeadPlaceholder', { name: factory.leadName })}
          className="flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          className="flex h-6 w-6 items-center justify-center rounded-md text-[#0B0C0F] disabled:opacity-40"
          style={{ backgroundColor: 'var(--accent-primary)' }}
          aria-label={t('computers.sendLeadAria')}
        >
          <Send className="h-3 w-3" />
        </button>
      </form>
    </div>
  );
}

export function ComputersStrip({
  factory,
  activeRuns,
  leadMessages,
  proofArtifacts = [],
}: ComputersStripProps) {
  const { locale, t } = useI18n();
  const api = useFactoryStore((s) => s.api);
  const expandedPane = useFactoryStore((s) => s.expandedPane);
  const setExpandedPane = useFactoryStore((s) => s.setExpandedPane);

  const browserRun = useMemo(
    () => activeRuns.find((r) => r.paneKind === 'browser') ?? activeRuns[0],
    [activeRuns],
  );
  const terminalRun = useMemo(
    () => activeRuns.find((r) => r.paneKind === 'terminal') ?? activeRuns[0],
    [activeRuns],
  );

  const latestProofUrls = useMemo(() => {
    if (!api) return { before: null, after: null, proof: null, durationMs: null };
    const before = proofArtifacts.find((a) => a.kind === 'before_mp4');
    const after = proofArtifacts.find((a) => a.kind === 'after_mp4');
    const proof = proofArtifacts.find((a) => a.kind === 'video_mp4');
    return {
      before: before ? api.artifactStreamUrl(before.streamUrl || before.id) : null,
      after: after ? api.artifactStreamUrl(after.streamUrl || after.id) : null,
      proof: proof ? api.artifactStreamUrl(proof.streamUrl || proof.id) : null,
      durationMs: proof?.durationMs ?? after?.durationMs ?? before?.durationMs ?? null,
    };
  }, [api, proofArtifacts]);

  const renderPane = (kind: Exclude<ExpandedPaneKind, null>, expanded: boolean) => {
    const expandFn = expanded ? undefined : () => setExpandedPane(kind);
    if (kind === 'browser') {
      return <LiveBrowserCanvas run={browserRun} expanded={expanded} onExpand={expandFn} />;
    }
    if (kind === 'terminal') {
      return <LiveTerminalPane run={terminalRun} expanded={expanded} onExpand={expandFn} />;
    }
    if (kind === 'recorder') {
      return (
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1.5">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
              <Video className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
              <span className="truncate">{t('computers.proofHeader')}</span>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="font-mono text-[9px] uppercase text-[var(--text-muted)]">
                H.264 206
              </span>
              {expandFn && (
                <button
                  type="button"
                  onClick={expandFn}
                  title={t('computers.expandRecorder')}
                  aria-label={t('computers.expandRecorder')}
                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-white/8 hover:text-[var(--text-primary)]"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <div className="flex-1 p-1.5">
            <SyncedVideoCompare
              beforeUrl={latestProofUrls.before}
              afterUrl={latestProofUrls.after}
              proofUrl={latestProofUrls.proof}
              durationMs={latestProofUrls.durationMs}
              compact={!expanded}
              label={t('computers.latestProof')}
            />
          </div>
        </div>
      );
    }
    return (
      <LeadCommandPane
        factory={factory}
        leadMessages={leadMessages}
        activeRuns={activeRuns}
        expanded={expanded}
        onExpand={expandFn}
      />
    );
  };

  const paneKinds: Array<Exclude<ExpandedPaneKind, null>> = ['browser', 'terminal', 'recorder', 'lead'];

  return (
    <>
      <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)]/95 px-4 py-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            {t('computers.header', {
              count: activeRuns.length,
              sessionWord:
                activeRuns.length === 1
                  ? t('computers.sessionSingular')
                  : t('computers.sessionPlural'),
            })}
          </span>
        </div>
        <div className="grid h-[196px] grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
          {paneKinds.map((kind) => (
            <div key={kind} className="relative h-full min-h-0">
              {renderPane(kind, false)}
            </div>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {expandedPane && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6 backdrop-blur-sm"
            onClick={() => setExpandedPane(null)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 12 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="flex h-[84vh] w-full max-w-[1220px] flex-col rounded-2xl border border-[var(--border-card)] bg-[var(--bg-canvas)] p-3 shadow-2xl"
            >
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {t('computers.focusModeTitle', { pane: localizePane(locale, expandedPane) })}
                </span>
                <button
                  type="button"
                  onClick={() => setExpandedPane(null)}
                  className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                  {t('common.close')}
                  <X className="ml-1 h-3.5 w-3.5" />
                </button>
              </div>
              <div className="min-h-0 flex-1">{renderPane(expandedPane, true)}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
