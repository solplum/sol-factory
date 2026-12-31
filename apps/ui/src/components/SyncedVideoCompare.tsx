import { useEffect, useRef, useState } from 'react';
import { Columns2, Pause, Play, SlidersHorizontal, Video } from 'lucide-react';
import { formatDurationMs } from '@/lib/format';

export interface SyncedVideoCompareProps {
  beforeUrl?: string | null;
  afterUrl?: string | null;
  proofUrl?: string | null;
  beforePoster?: string | null;
  afterPoster?: string | null;
  durationMs?: number | null;
  compact?: boolean;
  label?: string;
}

export type CompareMode = 'split' | 'side-by-side' | 'single';

export function resolveCompareMode(
  beforeUrl?: string | null,
  afterUrl?: string | null,
  proofUrl?: string | null,
): CompareMode {
  if (beforeUrl && afterUrl) return 'split';
  if (proofUrl || afterUrl || beforeUrl) return 'single';
  return 'single';
}

export function SyncedVideoCompare({
  beforeUrl,
  afterUrl,
  proofUrl,
  beforePoster,
  afterPoster,
  durationMs,
  compact = false,
  label,
}: SyncedVideoCompareProps) {
  const hasPair = Boolean(beforeUrl && afterUrl);
  const singleSrc = proofUrl || afterUrl || beforeUrl || null;

  const [mode, setMode] = useState<CompareMode>(hasPair ? 'split' : 'single');
  const [splitPct, setSplitPct] = useState(50);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState((durationMs ?? 0) / 1000);
  const [speed, setSpeed] = useState(1);

  const beforeRef = useRef<HTMLVideoElement | null>(null);
  const afterRef = useRef<HTMLVideoElement | null>(null);
  const singleRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setMode(hasPair ? 'split' : 'single');
    setPlaying(false);
    setProgress(0);
    setCurrentTimeSec(0);
  }, [beforeUrl, afterUrl, proofUrl, hasPair]);

  useEffect(() => {
    const videos = [beforeRef.current, afterRef.current, singleRef.current];
    for (const v of videos) {
      if (v) v.playbackRate = speed;
    }
  }, [speed, mode]);

  const togglePlay = () => {
    const next = !playing;
    if (hasPair && mode !== 'single') {
      const b = beforeRef.current;
      const a = afterRef.current;
      if (next) {
        if (b && a) {
          a.currentTime = b.currentTime;
          void Promise.all([b.play(), a.play()]).catch(() => setPlaying(false));
        }
      } else {
        b?.pause();
        a?.pause();
      }
    } else if (singleRef.current) {
      if (next) {
        void singleRef.current.play().catch(() => setPlaying(false));
      } else {
        singleRef.current.pause();
      }
    }
    setPlaying(next);
  };

  const handleScrub = (nextPct: number) => {
    const clamped = Math.max(0, Math.min(100, nextPct));
    setProgress(clamped);
    const primary = hasPair && mode !== 'single' ? beforeRef.current : singleRef.current;
    const dur = primary?.duration && Number.isFinite(primary.duration) ? primary.duration : durationSec;
    if (!dur || dur <= 0) return;
    const targetTime = (clamped / 100) * dur;
    setCurrentTimeSec(targetTime);
    if (beforeRef.current) beforeRef.current.currentTime = targetTime;
    if (afterRef.current) afterRef.current.currentTime = targetTime;
    if (singleRef.current) singleRef.current.currentTime = targetTime;
  };

  const syncTimeFrom = (video: HTMLVideoElement) => {
    const dur = video.duration && Number.isFinite(video.duration) ? video.duration : durationSec;
    if (dur > 0) {
      setDurationSec(dur);
      setCurrentTimeSec(video.currentTime);
      setProgress((video.currentTime / dur) * 100);
    }
    if (hasPair && mode !== 'single' && afterRef.current) {
      const drift = Math.abs(afterRef.current.currentTime - video.currentTime);
      if (drift > 0.12) {
        afterRef.current.currentTime = video.currentTime;
      }
    }
  };

  if (!hasPair && !singleSrc) {
    return (
      <div
        className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-card)] bg-[var(--bg-terminal)] text-center ${
          compact ? 'h-full min-h-[110px] p-3' : 'h-56 p-6'
        }`}
      >
        <Video className="mb-2 h-5 w-5 text-[var(--text-muted)]" />
        <div className="text-[11px] font-medium text-[var(--text-secondary)]">
          No proof video captured yet
        </div>
        {!compact && (
          <div className="mt-1 text-[10px] text-[var(--text-muted)]">
            Proof recordings stream live over HTTP 206 once the prover finishes.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)]">
      {/* Stage */}
      <div className={`relative w-full overflow-hidden bg-black ${compact ? 'min-h-[104px] flex-1' : 'aspect-video'}`}>
        {hasPair && mode === 'split' ? (
          <>
            {/* AFTER (base layer) */}
            <video
              ref={afterRef}
              src={afterUrl!}
              poster={afterPoster ?? undefined}
              muted
              playsInline
              loop
              preload="metadata"
              className="absolute inset-0 h-full w-full object-contain"
            />
            {/* BEFORE (clipped overlay) */}
            <div
              className="absolute inset-0 overflow-hidden"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              <video
                ref={beforeRef}
                src={beforeUrl!}
                poster={beforePoster ?? undefined}
                muted
                playsInline
                loop
                preload="metadata"
                onTimeUpdate={(e) => syncTimeFrom(e.currentTarget)}
                onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || durationSec)}
                onEnded={() => setPlaying(false)}
                className="h-full w-full object-contain"
              />
            </div>

            {/* Divider line */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-[var(--accent-primary)] shadow-[0_0_12px_var(--accent-primary)]"
              style={{ left: `${splitPct}%` }}
            >
              <div className="absolute top-1/2 left-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-[var(--accent-primary)] text-[9px] font-bold text-[#0B0C0F] shadow-lg">
                ⇄
              </div>
            </div>

            {/* Labels */}
            <span className="pointer-events-none absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/90 backdrop-blur">
              Before
            </span>
            <span
              className="pointer-events-none absolute top-2 right-2 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#0B0C0F] backdrop-blur"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              After
            </span>

            {/* Invisible range slider across stage */}
            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Before and after split divider"
              className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
            />
          </>
        ) : hasPair && mode === 'side-by-side' ? (
          <div className="grid h-full w-full grid-cols-2 gap-px bg-[var(--border-subtle)]">
            <div className="relative h-full bg-black">
              <video
                ref={beforeRef}
                src={beforeUrl!}
                poster={beforePoster ?? undefined}
                muted
                playsInline
                loop
                preload="metadata"
                onTimeUpdate={(e) => syncTimeFrom(e.currentTarget)}
                onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || durationSec)}
                className="h-full w-full object-contain"
              />
              <span className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-white/90">
                Before
              </span>
            </div>
            <div className="relative h-full bg-black">
              <video
                ref={afterRef}
                src={afterUrl!}
                poster={afterPoster ?? undefined}
                muted
                playsInline
                loop
                preload="metadata"
                className="h-full w-full object-contain"
              />
              <span
                className="absolute top-1.5 right-1.5 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#0B0C0F]"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                After
              </span>
            </div>
          </div>
        ) : (
          <div className="relative h-full w-full bg-black">
            <video
              ref={singleRef}
              src={singleSrc!}
              poster={afterPoster ?? beforePoster ?? undefined}
              muted
              playsInline
              loop
              preload="metadata"
              onTimeUpdate={(e) => syncTimeFrom(e.currentTarget)}
              onLoadedMetadata={(e) => setDurationSec(e.currentTarget.duration || durationSec)}
              onEnded={() => setPlaying(false)}
              className="h-full w-full object-contain"
            />
            {label && (
              <span className="absolute top-2 left-2 rounded bg-black/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-white/90">
                {label}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Transport bar */}
      <div className="flex items-center gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-2.5 py-1.5">
        <button
          type="button"
          onClick={togglePlay}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-card)] text-[var(--text-primary)] hover:bg-[var(--accent-primary)] hover:text-[#0B0C0F]"
          aria-label={playing ? 'Pause proof video' : 'Play proof video'}
        >
          {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
        </button>

        <input
          type="range"
          min={0}
          max={100}
          step={0.1}
          value={progress}
          onChange={(e) => handleScrub(Number(e.target.value))}
          aria-label="Scrub proof playback"
          className="h-1 flex-1 cursor-pointer accent-[var(--accent-primary)]"
        />

        <span className="tabular-nums shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
          {formatDurationMs(currentTimeSec * 1000)} / {formatDurationMs(durationSec * 1000)}
        </span>

        {!compact && (
          <button
            type="button"
            onClick={() => setSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : 1))}
            className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            title="Playback speed"
          >
            {speed}x
          </button>
        )}

        {hasPair && !compact && (
          <div className="flex items-center rounded border border-[var(--border-subtle)] p-0.5">
            <button
              type="button"
              onClick={() => setMode('split')}
              className={`rounded px-1.5 py-0.5 text-[10px] ${
                mode === 'split'
                  ? 'bg-[var(--accent-primary)] text-[#0B0C0F]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
              title="Split scrubber mode"
            >
              <SlidersHorizontal className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setMode('side-by-side')}
              className={`rounded px-1.5 py-0.5 text-[10px] ${
                mode === 'side-by-side'
                  ? 'bg-[var(--accent-primary)] text-[#0B0C0F]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
              title="Side-by-side mode"
            >
              <Columns2 className="h-3 w-3" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
