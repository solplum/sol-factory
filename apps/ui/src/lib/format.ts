import { getActiveLocale, translate, type Locale } from '@/i18n';

export function formatRelativeTime(ts: number, locale: Locale = getActiveLocale()): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 10) return translate(locale, 'time.justNow');
  if (diffSec < 60) return translate(locale, 'time.secondsAgo', { n: diffSec });
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return translate(locale, 'time.minutesAgo', { n: diffMin });
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return translate(locale, 'time.hoursAgo', { n: diffHr });
  const diffDay = Math.floor(diffHr / 24);
  return translate(locale, 'time.daysAgo', { n: diffDay });
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return '0.0s';
  if (ms < 1000) return `${ms}ms`;
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const m = Math.floor(totalSec / 60);
  const s = Math.floor(totalSec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const nativeFromBase64 = (
  Uint8Array as unknown as { fromBase64?: (b64: string) => Uint8Array }
).fromBase64;

export function decodeBase64ToBytes(b64: string): Uint8Array {
  if (typeof nativeFromBase64 === 'function') {
    return nativeFromBase64.call(Uint8Array, b64);
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function computeThroughputMultiplier(
  series: Array<{ count: number }>,
  locale: Locale = getActiveLocale(),
): string {
  if (series.length === 0) return translate(locale, 'time.perDay', { n: 0 });
  const sum = series.reduce((acc, p) => acc + p.count, 0);
  const avg = sum / series.length;
  const formatted = avg >= 10 ? avg.toFixed(0) : avg.toFixed(1);
  return translate(locale, 'time.perDay', { n: formatted });
}
