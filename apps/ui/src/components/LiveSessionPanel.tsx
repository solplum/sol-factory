import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { ArrowDown, Copy, Globe, MousePointerClick, Pause, Play, TerminalSquare } from 'lucide-react';
import {
  localizeEngineLabel,
  localizeError,
  localizeRole,
  localizeWsStatus,
  tCurrent,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { decodeBase64ToBytes } from '@/lib/format';
import { ConfirmSlot, OdometerCount, PILL_SPRING } from '@/lib/motion';
import { subscribeTerminalChunks, useFactoryStore } from '@/store/factoryStore';
import type { AgentRun } from '@/types';

const MAX_RECENT_CHUNKS = 200;
const ANSI_CSI_REGEX = /\x1b\[[0-9;?]*[ -/]*[@-~]/g;

function stripAnsi(text: string): string {
  return text.replace(ANSI_CSI_REGEX, '');
}

function readTermIsAtBottom(term: Terminal, container: HTMLElement | null): boolean {
  const activeBuf = term.buffer?.active;
  if (activeBuf && typeof activeBuf.viewportY === 'number' && typeof activeBuf.baseY === 'number') {
    return activeBuf.viewportY >= activeBuf.baseY - 1;
  }
  const viewport = container?.querySelector('.xterm-viewport');
  if (viewport) {
    return viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 8;
  }
  return true;
}

function readTermTextForCopy(term: Terminal, recentBase64Chunks: string[]): string {
  if (typeof term.hasSelection === 'function' && term.hasSelection()) {
    const selected = typeof term.getSelection === 'function' ? term.getSelection() : '';
    if (selected) return selected;
  }
  const activeBuf = term.buffer?.active;
  if (activeBuf && typeof activeBuf.getLine === 'function' && typeof activeBuf.length === 'number') {
    const lines: string[] = [];
    for (let i = 0; i < activeBuf.length; i += 1) {
      const line = activeBuf.getLine(i);
      if (line && typeof line.translateToString === 'function') {
        lines.push(line.translateToString(true));
      }
    }
    const joined = lines.join('\n').trimEnd();
    if (joined) return joined;
  }
  const decoder = new TextDecoder();
  const decoded: string[] = [];
  for (let i = 0; i < recentBase64Chunks.length; i += 1) {
    try {
      decoded.push(decoder.decode(decodeBase64ToBytes(recentBase64Chunks[i])));
    } catch {
      decoded.push(recentBase64Chunks[i]);
    }
  }
  return stripAnsi(decoded.join(''));
}

export function LiveBrowserCanvas({ run }: { run: AgentRun }) {
  const { locale, t } = useI18n();
  const api = useFactoryStore((s) => s.api);
  const browserFrames = useFactoryStore((s) => s.browserFrames);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [paused, setPaused] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const frame = browserFrames[run.id];

  const handleTogglePause = async () => {
    if (!api) return;
    const next = !paused;
    try {
      await api.browserTakeover(run.id, { action: next ? 'pause' : 'resume' });
      setPaused(next);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.browserTakeoverError'),
        detail: localizeError(locale, err),
      });
    }
  };

  const handleCanvasClick = async (e: MouseEvent<HTMLDivElement>) => {
    if (!api || !paused || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 1280);
    const y = Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * 800);
    try {
      await api.browserTakeover(run.id, { action: 'click', x, y });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.takeoverClickFailed'),
        detail: localizeError(locale, err),
      });
    }
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] text-[var(--text-terminal)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
          <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--color-link)]" />
          <span className="truncate">{t('live.liveBrowser')}</span>
          {frame && (
            <span className="tabular-nums shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
              {t('live.stepCounter', { step: frame.stepIndex, total: frame.totalSteps })}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleTogglePause()}
          className={`flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-medium transition-colors ${
            paused
              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--bg-pill)] text-[var(--text-secondary)] hover:bg-[var(--bg-pill-hover)] hover:text-[var(--text-primary)]'
          }`}
        >
          {paused ? <Play className="h-2.5 w-2.5" /> : <Pause className="h-2.5 w-2.5" />}
          {paused ? t('live.resume') : t('live.takeover')}
        </button>
      </div>

      <div
        onClick={(e) => void handleCanvasClick(e)}
        className={`relative flex h-52 items-center justify-center overflow-hidden bg-black ${
          paused ? 'cursor-crosshair' : ''
        }`}
      >
        {frame ? (
          <>
            <img
              ref={imgRef}
              src={`data:image/jpeg;base64,${frame.jpegBase64}`}
              alt={t('live.viewportAlt')}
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
                className="ml-2 inline-block whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-semibold text-[var(--accent-primary-fg)] shadow-lg"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {frame.cursor.label || t('live.defaultCursor')}
              </span>
            </div>
            {paused && (
              <div className="pointer-events-none absolute bottom-2 left-2 rounded-md border border-[var(--accent-primary)]/60 bg-black/80 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-primary)] backdrop-blur">
                {t('live.takeoverBanner')}
              </div>
            )}
          </>
        ) : (
          <div className="px-4 text-center">
            <Globe className="mx-auto mb-1.5 h-5 w-5 text-[var(--text-terminal-muted)]" />
            <div className="text-[11px] text-[var(--text-terminal-muted)]">
              {t('live.waitingCdp', { role: localizeRole(locale, run.roleName) })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function LiveTerminalPane({ run }: { run: AgentRun }) {
  const { locale, t } = useI18n();
  const reducedMotion = Boolean(useReducedMotion());
  const api = useFactoryStore((s) => s.api);
  const ws = useFactoryStore((s) => s.ws);
  const wsStatus = useFactoryStore((s) => s.wsStatus);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const atBottomRef = useRef(true);
  const unreadCountRef = useRef(0);
  const unreadRafRef = useRef<number | null>(null);
  const recentChunksRef = useRef<string[]>([]);
  const copyTimerRef = useRef<number | null>(null);

  const [atBottom, setAtBottom] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [copied, setCopied] = useState(false);

  const syncScrollState = useCallback(() => {
    const term = termRef.current;
    if (!term) return;
    const nextBottom = readTermIsAtBottom(term, containerRef.current);
    if (nextBottom !== atBottomRef.current) {
      atBottomRef.current = nextBottom;
      setAtBottom(nextBottom);
      if (nextBottom && unreadCountRef.current > 0) {
        unreadCountRef.current = 0;
        setUnreadCount(0);
      }
    }
  }, []);

  const handleScrollToBottom = useCallback(() => {
    const term = termRef.current;
    if (term && typeof term.scrollToBottom === 'function') {
      term.scrollToBottom();
    }
    const viewport = containerRef.current?.querySelector('.xterm-viewport');
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight;
    }
    atBottomRef.current = true;
    unreadCountRef.current = 0;
    setAtBottom(true);
    setUnreadCount(0);
  }, []);

  const handleCopy = useCallback(async () => {
    const term = termRef.current;
    if (!term) return;
    const text = readTermTextForCopy(term, recentChunksRef.current);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 1600);
    } catch {
      pushToast({ tone: 'error', title: t('toast.clipboardUnavailable') });
    }
  }, [pushToast, t]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      if (unreadRafRef.current !== null) {
        cancelAnimationFrame(unreadRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const cs = getComputedStyle(document.documentElement);
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 11,
      fontFamily: '"SF Mono", "JetBrains Mono", Menlo, monospace',
      theme: {
        background: cs.getPropertyValue('--bg-terminal').trim() || '#090B0E',
        foreground: cs.getPropertyValue('--text-terminal').trim() || '#F2F3F5',
        cursor: cs.getPropertyValue('--accent-primary').trim() || '#F97316',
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

    const dataDispose = term.onData((data) => {
      const sent = ws?.sendPtyInput(run.id, data);
      if (!sent && api) {
        void api.sendPtyInput(run.id, data).catch(() => {
          term.writeln(`\r\n\x1b[31m${tCurrent('live.ptyInputFailed')}\x1b[0m`);
        });
      }
    });

    const scrollDispose =
      typeof term.onScroll === 'function' ? term.onScroll(() => syncScrollState()) : null;

    const viewport = el.querySelector('.xterm-viewport');
    const onViewportScroll = () => syncScrollState();
    viewport?.addEventListener('scroll', onViewportScroll, { passive: true });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            try {
              fit.fit();
              if (term.rows > 0 && term.cols > 0) {
                ws?.sendPtyResize(run.id, term.rows, term.cols);
              }
            } catch {
              // Ignore transient resize errors
            }
          })
        : null;
    resizeObserver?.observe(el);

    return () => {
      resizeObserver?.disconnect();
      viewport?.removeEventListener('scroll', onViewportScroll);
      scrollDispose?.dispose();
      dataDispose.dispose();
      term.dispose();
      termRef.current = null;
    };
  }, [run.id, api, ws, syncScrollState]);

  useEffect(() => {
    const term = termRef.current;
    if (!term) return;

    term.reset();
    recentChunksRef.current = [];
    atBottomRef.current = true;
    unreadCountRef.current = 0;
    setAtBottom(true);
    setUnreadCount(0);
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
        .catch(() => undefined);
    }

    let pendingChunks: Uint8Array[] = [];
    let pendingBytes = 0;
    let flushScheduled = false;

    const flushTerminalChunks = () => {
      flushScheduled = false;
      const currentTerm = termRef.current;
      const chunkCount = pendingChunks.length;
      if (cancelled || !currentTerm || chunkCount === 0) {
        pendingChunks = [];
        pendingBytes = 0;
        return;
      }
      if (chunkCount === 1) {
        currentTerm.write(pendingChunks[0]);
      } else {
        const merged = new Uint8Array(pendingBytes);
        let offset = 0;
        for (let i = 0; i < chunkCount; i++) {
          const chunk = pendingChunks[i];
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        currentTerm.write(merged);
      }
      pendingChunks = [];
      pendingBytes = 0;

      if (!atBottomRef.current) {
        unreadCountRef.current += chunkCount;
        if (unreadRafRef.current === null) {
          unreadRafRef.current = requestAnimationFrame(() => {
            unreadRafRef.current = null;
            if (!cancelled && !atBottomRef.current) {
              setUnreadCount(unreadCountRef.current);
            }
          });
        }
      }
    };

    const unsub = subscribeTerminalChunks(run.id, (b64) => {
      if (!termRef.current) return;
      if (recentChunksRef.current.length >= MAX_RECENT_CHUNKS) {
        recentChunksRef.current.shift();
      }
      recentChunksRef.current.push(b64);
      let chunk: Uint8Array;
      try {
        chunk = decodeBase64ToBytes(b64);
      } catch {
        chunk = new TextEncoder().encode(b64);
      }
      pendingChunks.push(chunk);
      pendingBytes += chunk.byteLength;
      if (!flushScheduled) {
        flushScheduled = true;
        queueMicrotask(flushTerminalChunks);
      }
    });

    return () => {
      cancelled = true;
      pendingChunks = [];
      pendingBytes = 0;
      unsub();
    };
  }, [run.id, api]);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] text-[var(--text-terminal)]">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
          <TerminalSquare className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
          <span className="truncate">
            {localizeRole(locale, run.roleName)} · {localizeEngineLabel(locale, run.engine)}
          </span>
        </div>
        <span
          className={`whitespace-nowrap text-[9px] font-semibold uppercase tracking-wider ${
            wsStatus === 'open' ? 'text-[var(--color-success)]' : 'text-[var(--color-warning)]'
          }`}
        >
          {wsStatus === 'open' ? t('live.ptyLive') : localizeWsStatus(locale, wsStatus)}
        </span>
      </div>
      <div className="relative h-52 w-full overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
        <div
          data-testid="live-terminal-capsule"
          className="pointer-events-none absolute right-3 bottom-2.5 z-20 flex items-center gap-1.5"
        >
          <AnimatePresence initial={false}>
            {!atBottom && (
              <motion.button
                key="scroll-bottom"
                type="button"
                data-testid="terminal-scroll-bottom-btn"
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.94 }}
                transition={PILL_SPRING}
                onClick={handleScrollToBottom}
                className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[var(--accent-primary)]/50 bg-[var(--bg-elevated)]/92 px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-primary)] shadow-lg backdrop-blur-sm transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <ArrowDown className="h-3 w-3 shrink-0" />
                {unreadCount > 0 ? (
                  <OdometerCount value={t('live.unreadStreamCount', { count: unreadCount })} />
                ) : (
                  <span>{t('live.scrollToBottom')}</span>
                )}
              </motion.button>
            )}
          </AnimatePresence>
          <button
            type="button"
            data-testid="terminal-copy-btn"
            title={t('live.copyOutputTitle')}
            onClick={() => void handleCopy()}
            className="pointer-events-auto inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/75 px-2.5 py-1 text-[10px] font-medium text-[var(--text-terminal)] shadow-lg backdrop-blur-sm transition-colors hover:border-white/30 hover:bg-black/90"
          >
            {copied ? <ConfirmSlot active /> : <Copy className="h-3 w-3 shrink-0" />}
            <span>{copied ? t('common.copied') : t('live.copyOutput')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function LiveSessionPanel({ runs }: { runs: AgentRun[] }) {
  const { t } = useI18n();
  const browserRun = useMemo(() => runs.find((r) => r.paneKind === 'browser'), [runs]);
  const terminalRun = useMemo(
    () => runs.find((r) => r.paneKind === 'terminal') ?? runs.find((r) => r.id !== browserRun?.id) ?? runs[0],
    [runs, browserRun?.id],
  );

  if (runs.length === 0) return null;

  return (
    <section data-testid="live-session-panel" className="space-y-2.5">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
        {t('live.heading')}
      </h3>
      <div className="grid grid-cols-1 gap-3">
        {browserRun && <LiveBrowserCanvas run={browserRun} />}
        {terminalRun && <LiveTerminalPane run={terminalRun} />}
      </div>
    </section>
  );
}
