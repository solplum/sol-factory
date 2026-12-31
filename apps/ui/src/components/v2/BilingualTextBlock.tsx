import { useState, type MouseEvent } from 'react';
import { ChevronDown, ChevronRight, Languages, Loader2 } from 'lucide-react';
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
  allowRetranslate?: boolean;
}

export function BilingualTextBlock({
  canonicalEn,
  displayZh,
  translationStatus,
  onTranslate,
  translating = false,
  compact = false,
  className = '',
  textClassName = '',
  canonicalMode = 'default',
  allowRetranslate = false,
}: BilingualTextBlockProps) {
  const { locale, t } = useI18n();
  const [expanded, setExpanded] = useState(false);

  const trimmedEn = canonicalEn ?? '';
  const trimmedZh = displayZh?.trim() ?? '';

  if (locale === 'en-US') {
    return (
      <div data-testid="bilingual-text-block" className={className}>
        <div className={textClassName}>{trimmedEn}</div>
      </div>
    );
  }

  // Reject English-poisoned displayZh (copied from canonicalEn with zero CJK characters).
  const hasZh = trimmedZh.length > 0 && hasCjkChars(trimmedZh);
  const alreadyChinese = !hasZh && looksMostlyChinese(trimmedEn);
  const isBusy = translating || translationStatus === 'pending';

  const handleToggle = (e: MouseEvent) => {
    e.stopPropagation();
    setExpanded((v) => !v);
  };

  const handleTranslate = (e: MouseEvent) => {
    e.stopPropagation();
    if (!onTranslate || isBusy) return;
    void onTranslate();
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

      {hasZh && ((trimmedEn && trimmedEn !== trimmedZh) || (allowRetranslate && onTranslate)) && (
        <div className="flex flex-wrap items-center gap-3">
          {trimmedEn && trimmedEn !== trimmedZh && (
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
          )}
          {allowRetranslate && onTranslate && (
            <button
              type="button"
              data-testid="bilingual-retranslate"
              disabled={isBusy}
              onClick={handleTranslate}
              className={`inline-flex items-center gap-1 rounded font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent-primary)] disabled:opacity-50 ${
                compact ? 'text-[10px]' : 'text-[11px]'
              }`}
            >
              {isBusy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Languages className="h-3 w-3" />
              )}
              <span>{isBusy ? t('v2.bilingual.translating') : t('v2.bilingual.retranslateZh')}</span>
            </button>
          )}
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

      {!hasZh && !alreadyChinese && trimmedEn && onTranslate && (
        <div>
          <button
            type="button"
            data-testid="bilingual-generate-zh"
            disabled={isBusy}
            onClick={handleTranslate}
            className={`inline-flex items-center gap-1 rounded font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent-primary)] disabled:opacity-50 ${
              compact ? 'text-[10px]' : 'text-[11px]'
            }`}
          >
            {isBusy ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Languages className="h-3 w-3" />
            )}
            <span>
              {isBusy
                ? t('v2.bilingual.translating')
                : translationStatus === 'failed'
                  ? t('v2.bilingual.retryZh')
                  : t('v2.bilingual.generateZh')}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
