import { memo, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ChevronDown, ChevronRight, Loader2, RotateCcw } from 'lucide-react';
import type { Locale } from '@/i18n/types';
import { useI18n } from '@/i18n/useI18n';
import type { TranslationStatus } from '@/types';

export function hasCjkChars(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

export function looksMostlyChinese(text: string): boolean {
  const cjk = text.match(/[\u4e00-\u9fff]/g)?.length ?? 0;
  const latin = text.match(/[A-Za-z]/g)?.length ?? 0;
  return cjk > 0 && cjk >= latin / 2;
}

export function needsZhTranslation(
  locale: Locale,
  canonicalEn: string,
  displayZh?: string | null,
): boolean {
  if (locale !== 'zh-CN') return false;
  const trimmedEn = (canonicalEn ?? '').trim();
  if (!trimmedEn) return false;
  const trimmedZh = displayZh?.trim() ?? '';
  if (trimmedZh.length > 0 && hasCjkChars(trimmedZh)) return false;
  return !looksMostlyChinese(trimmedEn);
}

export interface BilingualTextBlockProps {
  canonicalEn: string;
  displayZh?: string | null;
  translationStatus?: TranslationStatus;
  onTranslate?: () => Promise<void> | void;
  translating?: boolean;
  compact?: boolean;
  className?: string;
  textClassName?: string;
  canonicalMode?: 'default' | 'agents_md';
}

export const BilingualTextBlock = memo(function BilingualTextBlock({
  canonicalEn,
  displayZh,
  translationStatus,
  onTranslate,
  translating = false,
  compact = false,
  className = '',
  textClassName = '',
  canonicalMode = 'default',
}: BilingualTextBlockProps) {
  const { locale, t } = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [autoTranslating, setAutoTranslating] = useState(false);
  const [translationFailed, setTranslationFailed] = useState(false);
  const attemptedEnRef = useRef<string | null>(null);

  const trimmedEn = (canonicalEn ?? '').trim();
  const trimmedZh = displayZh?.trim() ?? '';
  const hasZh = trimmedZh.length > 0 && hasCjkChars(trimmedZh);
  const needsAutoTranslate = needsZhTranslation(locale, trimmedEn, trimmedZh);
  const isBusy = translating || autoTranslating || translationStatus === 'pending';
  const showFailed = translationFailed || translationStatus === 'failed';

  useEffect(() => {
    if (hasZh || locale !== 'zh-CN') {
      attemptedEnRef.current = null;
      setTranslationFailed((prev) => (prev ? false : prev));
      setAutoTranslating((prev) => (prev ? false : prev));
      return;
    }
    if (!needsAutoTranslate || !onTranslate) return;
    if (translating || translationStatus === 'pending' || translationStatus === 'failed') return;
    if (attemptedEnRef.current === trimmedEn) return;

    attemptedEnRef.current = trimmedEn;
    let cancelled = false;
    setTranslationFailed(false);
    setAutoTranslating(true);
    Promise.resolve(onTranslate())
      .catch(() => {
        if (!cancelled) {
          setTranslationFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setAutoTranslating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [hasZh, locale, needsAutoTranslate, onTranslate, translating, translationStatus, trimmedEn]);

  if (locale === 'en-US') {
    return (
      <div data-testid="bilingual-text-block" className={className}>
        <div className={textClassName}>{trimmedEn}</div>
      </div>
    );
  }

  const handleToggle = (e: MouseEvent) => {
    e.stopPropagation();
    setExpanded((v) => !v);
  };

  const handleRetry = (e: MouseEvent) => {
    e.stopPropagation();
    if (!onTranslate || isBusy) return;
    attemptedEnRef.current = trimmedEn;
    setTranslationFailed(false);
    setAutoTranslating(true);
    Promise.resolve(onTranslate())
      .catch(() => {
        setTranslationFailed(true);
      })
      .finally(() => {
        setAutoTranslating(false);
      });
  };

  const toggleLabel =
    canonicalMode === 'agents_md'
      ? expanded
        ? t('v2.bilingual.hideAgentsMdEn')
        : t('v2.bilingual.showAgentsMdEn')
      : expanded
        ? t('v2.bilingual.hideCanonicalEn')
        : t('v2.bilingual.showCanonicalEn');

  return (
    <div data-testid="bilingual-text-block" className={`space-y-1 ${className}`}>
      <div className={textClassName}>{hasZh ? trimmedZh : trimmedEn}</div>

      {hasZh && trimmedEn && trimmedEn !== trimmedZh && (
        <div>
          <button
            type="button"
            data-testid="bilingual-toggle-canonical"
            onClick={handleToggle}
            className={`inline-flex items-center gap-1 rounded font-medium text-[var(--color-link)] hover:underline ${
              compact ? 'text-[10px]' : 'text-[11px]'
            }`}
          >
            {expanded ? (
              <ChevronDown className="h-3 w-3 shrink-0" />
            ) : (
              <ChevronRight className="h-3 w-3 shrink-0" />
            )}
            <span>{toggleLabel}</span>
          </button>
        </div>
      )}

      {hasZh && expanded && trimmedEn && trimmedEn !== trimmedZh && (
        <div
          data-testid="bilingual-canonical-en"
          className={`mt-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] font-mono text-[var(--text-secondary)] ${
            compact ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-2 text-[11px]'
          }`}
        >
          {trimmedEn}
        </div>
      )}

      {!hasZh && needsAutoTranslate && onTranslate && isBusy && (
        <span
          data-testid="bilingual-translating"
          className={`inline-flex items-center gap-1 text-[var(--text-muted)] ${
            compact ? 'text-[10px]' : 'text-[11px]'
          }`}
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>{t('v2.bilingual.translating')}</span>
        </span>
      )}

      {!hasZh && needsAutoTranslate && onTranslate && !isBusy && showFailed && (
        <div>
          <button
            type="button"
            data-testid="bilingual-retry-zh"
            onClick={handleRetry}
            className={`inline-flex items-center gap-1 rounded font-medium text-[var(--color-warning)] hover:underline ${
              compact ? 'text-[10px]' : 'text-[11px]'
            }`}
          >
            <RotateCcw className="h-3 w-3" />
            <span>{t('v2.bilingual.retryZh')}</span>
          </button>
        </div>
      )}
    </div>
  );
});
