import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  Loader2,
  Scissors,
  ShieldPlus,
  Sparkles,
} from 'lucide-react';
import { BilingualTextBlock } from '@/components/v2/BilingualTextBlock';
import {
  localizeCodificationLevel,
  localizeProseFatCoveredBy,
  localizeProseFatReason,
  localizeRuleConflictSummary,
  localizeRuleSourceKind,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import type { Factory, MemoryRule, ProseFatAuditResponse, Repo } from '@/types';

export interface RuleStewardV2PanelProps {
  rule: MemoryRule;
  allRules?: MemoryRule[];
  factories?: Factory[];
  defaultFactoryId?: string;
  onCreateHardeningCard?: (ruleId: string, factoryId: string) => Promise<void> | void;
  onResolveConflict?: (
    ruleId: string,
    resolution: 'keep_new' | 'keep_existing' | 'merge',
    merged?: { mergedCanonicalEn?: string; mergedDisplayZh?: string },
  ) => Promise<void> | void;
  onTranslateRule?: (ruleId: string) => Promise<void> | void;
}

export function RuleStewardV2Panel({
  rule,
  allRules = [],
  factories = [],
  defaultFactoryId,
  onCreateHardeningCard,
  onResolveConflict,
  onTranslateRule,
}: RuleStewardV2PanelProps) {
  const { locale, t } = useI18n();
  const [selectedFactoryId, setSelectedFactoryId] = useState(
    defaultFactoryId ?? rule.factoryId ?? factories[0]?.id ?? '',
  );
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergedCanonicalEn, setMergedCanonicalEn] = useState(rule.canonicalEn ?? rule.ruleText);
  const [mergedDisplayZh, setMergedDisplayZh] = useState(rule.displayZh ?? '');
  const [busy, setBusy] = useState(false);

  const canonicalText = rule.canonicalEn?.trim() || rule.ruleText;
  const conflictRule = rule.conflictWithRuleId
    ? allRules.find((r) => r.id === rule.conflictWithRuleId)
    : undefined;
  const hasConflict = Boolean(rule.conflictWithRuleId || rule.conflictSummary);
  const effectiveFactoryId = selectedFactoryId || rule.factoryId || factories[0]?.id || '';
  const hardeningCreatedId = rule.hardeningProposal?.createdCardId ?? null;

  const handleHardening = async () => {
    if (!onCreateHardeningCard || !effectiveFactoryId || busy) return;
    setBusy(true);
    try {
      await onCreateHardeningCard(rule.id, effectiveFactoryId);
    } finally {
      setBusy(false);
    }
  };

  const handleConflictAction = async (resolution: 'keep_new' | 'keep_existing' | 'merge') => {
    if (!onResolveConflict || busy) return;
    if (resolution === 'merge' && !mergeOpen) {
      setMergeOpen(true);
      return;
    }
    setBusy(true);
    try {
      await onResolveConflict(
        rule.id,
        resolution,
        resolution === 'merge'
          ? {
              mergedCanonicalEn: mergedCanonicalEn.trim() || canonicalText,
              mergedDisplayZh: mergedDisplayZh.trim() || undefined,
            }
          : undefined,
      );
      setMergeOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-testid={`rule-steward-v2-${rule.id}`} className="mt-2 space-y-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {rule.sourceKind && (
          <span
            data-testid={`rule-source-badge-${rule.id}`}
            className="rounded-full border border-[var(--color-link)]/35 bg-[var(--color-link)]/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-link)]"
          >
            {t('v2.ruleSteward.sourceLabel')}: {localizeRuleSourceKind(locale, rule.sourceKind)}
          </span>
        )}

        {rule.codificationLevel && (
          <span
            data-testid={`rule-codification-badge-${rule.id}`}
            className="rounded-full border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]"
          >
            {t('v2.ruleSteward.codificationLabel')}:{' '}
            {localizeCodificationLevel(locale, rule.codificationLevel)}
          </span>
        )}
      </div>

      <BilingualTextBlock
        canonicalEn={canonicalText}
        displayZh={rule.displayZh}
        canonicalMode="agents_md"
        allowRetranslate={Boolean(onTranslateRule)}
        onTranslate={onTranslateRule ? () => onTranslateRule(rule.id) : undefined}
        textClassName="text-sm font-medium text-[var(--text-primary)]"
      />

      {rule.verdict !== 'REJECT' &&
        rule.status !== 'rejected' &&
        (rule.hardeningProposal || onCreateHardeningCard) && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {hardeningCreatedId ? (
            <span
              data-testid={`hardening-created-badge-${rule.id}`}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success)]/15 px-2.5 py-1 text-[10px] font-semibold text-[var(--color-success)]"
            >
              <CheckCircle2 className="h-3 w-3" />
              {t('v2.ruleSteward.hardeningCreated')}
            </span>
          ) : onCreateHardeningCard ? (
            <>
              {factories.length > 1 && (
                <select
                  value={effectiveFactoryId}
                  onChange={(e) => setSelectedFactoryId(e.target.value)}
                  className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2 py-1 text-[11px] text-[var(--text-primary)] outline-none"
                >
                  {factories.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                data-testid={`create-hardening-btn-${rule.id}`}
                disabled={busy || !effectiveFactoryId}
                title={!effectiveFactoryId ? t('v2.ruleSteward.noFactoryHint') : undefined}
                onClick={() => void handleHardening()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 disabled:opacity-45"
              >
                {busy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldPlus className="h-3.5 w-3.5" />
                )}
                <span>{t('v2.ruleSteward.createHardeningBtn')}</span>
              </button>
            </>
          ) : null}
        </div>
      )}

      {hasConflict && (
        <div
          data-testid={`rule-conflict-panel-${rule.id}`}
          className="space-y-2.5 rounded-xl border border-[var(--color-warning)]/45 bg-[var(--color-warning)]/8 p-3 text-xs"
        >
          <div className="flex items-center gap-1.5 font-semibold text-[var(--color-warning)]">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>{t('v2.ruleSteward.conflictHeading')}</span>
          </div>

          {rule.conflictSummary && (
            <p className="text-[11px] text-[var(--text-secondary)]">
              {localizeRuleConflictSummary(locale, rule.conflictSummary)}
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-2.5">
              <div className="mb-1 text-[10px] font-semibold text-[var(--text-muted)]">
                {t('v2.ruleSteward.conflictExisting')}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)]">
                {conflictRule
                  ? locale === 'zh-CN' && conflictRule.displayZh
                    ? conflictRule.displayZh
                    : conflictRule.canonicalEn ?? conflictRule.ruleText
                  : rule.conflictWithRuleId}
              </div>
            </div>

            <div className="rounded-lg border border-[var(--accent-primary)]/35 bg-[var(--bg-card)] p-2.5">
              <div className="mb-1 text-[10px] font-semibold text-[var(--accent-primary)]">
                {t('v2.ruleSteward.conflictIncoming')}
              </div>
              <div className="text-[11px] text-[var(--text-primary)]">
                {locale === 'zh-CN' && rule.displayZh ? rule.displayZh : canonicalText}
              </div>
            </div>
          </div>

          {mergeOpen && (
            <div className="space-y-2 pt-1">
              <textarea
                rows={2}
                data-testid={`rule-conflict-merge-en-${rule.id}`}
                value={mergedCanonicalEn}
                onChange={(e) => setMergedCanonicalEn(e.target.value)}
                placeholder={t('v2.ruleSteward.mergePlaceholder')}
                className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
              <input
                type="text"
                value={mergedDisplayZh}
                onChange={(e) => setMergedDisplayZh(e.target.value)}
                placeholder={t('v2.ruleSteward.mergeZhPlaceholder')}
                className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
            </div>
          )}

          {onResolveConflict && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid={`conflict-keep-new-${rule.id}`}
                disabled={busy}
                onClick={() => void handleConflictAction('keep_new')}
                className="rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary-fg)] disabled:opacity-45"
              >
                {t('v2.ruleSteward.keepNew')}
              </button>
              <button
                type="button"
                data-testid={`conflict-keep-existing-${rule.id}`}
                disabled={busy}
                onClick={() => void handleConflictAction('keep_existing')}
                className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] disabled:opacity-45"
              >
                {t('v2.ruleSteward.keepExisting')}
              </button>
              <button
                type="button"
                data-testid={`conflict-merge-${rule.id}`}
                disabled={busy}
                onClick={() => void handleConflictAction('merge')}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--color-link)]/45 bg-[var(--color-link)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-link)] disabled:opacity-45"
              >
                <GitMerge className="h-3 w-3" />
                <span>{mergeOpen ? t('v2.ruleSteward.confirmMerge') : t('v2.ruleSteward.merge')}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export interface ProseFatAuditBarProps {
  repos: Repo[];
  auditResult: ProseFatAuditResponse | null;
  onAudit: (repoId: string) => Promise<void> | void;
  onTrim: (repoId: string, linesToRemove: string[], targetFile?: string) => Promise<void> | void;
}

export function ProseFatAuditBar({
  repos,
  auditResult,
  onAudit,
  onTrim,
}: ProseFatAuditBarProps) {
  const { locale, t } = useI18n();
  const [selectedRepoId, setSelectedRepoId] = useState(repos[0]?.id ?? '');
  const [selectedLines, setSelectedLines] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const effectiveRepoId = selectedRepoId || repos[0]?.id || '';

  const handleAudit = async () => {
    if (!effectiveRepoId || busy) return;
    setBusy(true);
    try {
      await onAudit(effectiveRepoId);
      setSelectedLines([]);
    } finally {
      setBusy(false);
    }
  };

  const toggleLine = (line: string) => {
    setSelectedLines((prev) =>
      prev.includes(line) ? prev.filter((l) => l !== line) : [...prev, line],
    );
  };

  const handleTrim = async () => {
    if (!auditResult || selectedLines.length === 0 || busy) return;
    setBusy(true);
    try {
      await onTrim(auditResult.repoId, selectedLines, auditResult.targetFile);
      setSelectedLines([]);
    } finally {
      setBusy(false);
    }
  };

  if (repos.length === 0) return null;

  return (
    <div data-testid="prose-fat-audit-bar" className="forge-surface space-y-3 rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <Scissors className="h-4 w-4 text-[var(--accent-primary)]" />
          <span>{t('v2.ruleSteward.fatAuditBtn')}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {repos.length > 1 && (
            <select
              value={effectiveRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-xs text-[var(--text-primary)] outline-none"
            >
              {repos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            data-testid="prose-fat-audit-trigger"
            title={t('rules.fatAuditTooltip')}
            disabled={busy || !effectiveRepoId}
            onClick={() => void handleAudit()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            <span>{t('v2.ruleSteward.fatAuditBtn')}</span>
          </button>
        </div>
      </div>

      {auditResult && (
        <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[var(--text-secondary)]">
            <span>
              {t('v2.ruleSteward.fatAuditHeading', {
                count: auditResult.items.length,
                scanned: auditResult.scannedLines,
              })}
            </span>
            {auditResult.items.some((i) => i.removable) && (
              <button
                type="button"
                data-testid="prose-fat-trim-btn"
                disabled={busy || selectedLines.length === 0}
                onClick={() => void handleTrim()}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[var(--color-warning)] px-3 py-1 text-xs font-semibold text-[#0B0C0F] disabled:opacity-40"
              >
                <Scissors className="h-3.5 w-3.5" />
                <span>{t('v2.ruleSteward.fatTrimBtn', { count: selectedLines.length })}</span>
              </button>
            )}
          </div>

          {auditResult.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
              {t('v2.ruleSteward.fatAuditEmpty')}
            </div>
          ) : (
            <div className="space-y-1.5">
              {auditResult.items.map((item, idx) => {
                const checked = selectedLines.includes(item.ruleLine);
                return (
                  <label
                    key={`${item.ruleLine}-${idx}`}
                    className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-2.5 text-xs"
                  >
                    <input
                      type="checkbox"
                      disabled={!item.removable}
                      checked={checked}
                      onChange={() => toggleLine(item.ruleLine)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent-primary)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[11px] text-[var(--text-primary)]">
                        {item.ruleLine}
                      </div>
                      <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                        {t('v2.ruleSteward.fatCoveredBy', {
                          coveredBy: localizeProseFatCoveredBy(locale, item.coveredBy),
                        })}{' '}
                        · {localizeProseFatReason(locale, item.reason, item.coveredBy)}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
