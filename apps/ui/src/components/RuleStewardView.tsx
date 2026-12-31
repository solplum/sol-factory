import { useMemo, useState, type FormEvent } from 'react';
import {
  Archive,
  Check,
  ChevronDown,
  ChevronRight,
  Layers,
  Loader2,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { BilingualTextBlock, needsZhTranslation } from '@/components/v2/BilingualTextBlock';
import { ProseFatAuditBar, RuleStewardV2Panel } from '@/components/v2/RuleStewardV2Panel';
import {
  localizeRuleReason,
  localizeRuleStatus,
  localizeVerdict,
  localizeWeaveReason,
} from '@/i18n';
import { localizeMemoryScope, localizeWeaveActionKind } from '@/i18n/semantic';
import { useI18n } from '@/i18n/useI18n';
import { formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';
import type { MemoryScope, RuleVerdict } from '@/types';

const SCOPE_TABS: MemoryScope[] = ['l2_project', 'l1_stack', 'l0_global'];

export function RuleStewardView() {
  const { locale, t } = useI18n();
  const rules = useFactoryStore((s) => s.rules);
  const memoryEntries = useFactoryStore((s) => s.memoryEntries);
  const weaveRuns = useFactoryStore((s) => s.weaveRuns);
  const weavingMemory = useFactoryStore((s) => s.weavingMemory);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const proseFatAudit = useFactoryStore((s) => s.proseFatAudit);
  const evaluateRule = useFactoryStore((s) => s.evaluateRule);
  const approveRule = useFactoryStore((s) => s.approveRule);
  const ignoreRule = useFactoryStore((s) => s.ignoreRule);
  const undoRule = useFactoryStore((s) => s.undoRule);
  const deleteRule = useFactoryStore((s) => s.deleteRule);
  const purgeArchivedRules = useFactoryStore((s) => s.purgeArchivedRules);
  const translateRule = useFactoryStore((s) => s.translateRule);
  const retireMemoryEntry = useFactoryStore((s) => s.retireMemoryEntry);
  const translateMemoryEntry = useFactoryStore((s) => s.translateMemoryEntry);
  const createHardeningCard = useFactoryStore((s) => s.createHardeningCard);
  const resolveRuleConflict = useFactoryStore((s) => s.resolveRuleConflict);
  const auditProseFat = useFactoryStore((s) => s.auditProseFat);
  const trimProseFat = useFactoryStore((s) => s.trimProseFat);
  const runMemoryWeave = useFactoryStore((s) => s.runMemoryWeave);
  const undoWeaveRun = useFactoryStore((s) => s.undoWeaveRun);
  const decideWeaveItem = useFactoryStore((s) => s.decideWeaveItem);

  const [scopeFilter, setScopeFilter] = useState<MemoryScope>('l2_project');
  const [filter, setFilter] = useState<'ALL' | RuleVerdict>('ALL');
  const [evalOpen, setEvalOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [ruleText, setRuleText] = useState('');
  const [targetFile, setTargetFile] = useState('AGENTS.md');
  const [repoId, setRepoId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [replaceSelections, setReplaceSelections] = useState<Record<string, string>>({});
  const [weaveActionBusyId, setWeaveActionBusyId] = useState<string | null>(null);
  const [undoingRunId, setUndoingRunId] = useState<string | null>(null);
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [purgingArchive, setPurgingArchive] = useState(false);

  const latestWeave = weaveRuns[0] ?? null;

  const l0Entries = useMemo(
    () => memoryEntries.filter((e) => e.scope === 'l0_global' && e.status === 'active'),
    [memoryEntries],
  );
  const l0MaxCap = latestWeave?.l0MaxCap ?? 12;
  const l0Count = l0Entries.length > 0 ? l0Entries.length : latestWeave?.l0CountAfter ?? 0;

  const scopedEntries = useMemo(
    () => memoryEntries.filter((e) => e.scope === scopeFilter),
    [memoryEntries, scopeFilter],
  );

  const pendingWeaveItems = useMemo(
    () =>
      (latestWeave?.items ?? []).filter(
        (item) => item.bucket === 'require_approval' && item.approved === null,
      ),
    [latestWeave],
  );

  const liveRules = useMemo(
    () => rules.filter((r) => r.status === 'active' || r.status === 'pending'),
    [rules],
  );
  const archivedRules = useMemo(
    () => rules.filter((r) => r.status === 'rejected' || r.status === 'reverted'),
    [rules],
  );

  const counts = useMemo(() => {
    const map: Record<'ALL' | RuleVerdict, number> = {
      ALL: liveRules.length,
      AUTO_APPLY: 0,
      NEEDS_YOU: 0,
      REJECT: 0,
    };
    for (const r of liveRules) {
      map[r.verdict] = (map[r.verdict] ?? 0) + 1;
    }
    return map;
  }, [liveRules]);

  const filtered = useMemo(
    () => (filter === 'ALL' ? liveRules : liveRules.filter((r) => r.verdict === filter)),
    [liveRules, filter],
  );

  const handleEvaluate = async (e: FormEvent) => {
    e.preventDefault();
    if (!ruleText.trim() || submitting) return;
    setSubmitting(true);
    try {
      await evaluateRule({
        ruleText: ruleText.trim(),
        targetFile: targetFile.trim() || null,
        repoId: repoId || null,
      });
      setRuleText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-[1160px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
              <ScrollText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]">
                {t('rules.title')}
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                {t('rules.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              data-testid="l0-quota-indicator"
              title={t('rules.l0QuotaTooltip')}
              className={`tabular-nums inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                l0Count >= l0MaxCap
                  ? 'border-[var(--color-warning)]/50 bg-[var(--color-warning)]/14 text-[var(--color-warning)]'
                  : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
              }`}
            >
              <Layers className="h-3 w-3 text-[var(--accent-primary)]" />
              {t('v4.rules.l0Quota', { count: l0Count, max: l0MaxCap })}
            </span>

            <button
              type="button"
              data-testid="weave-memory-btn"
              title={t('rules.weaveTooltip')}
              disabled={weavingMemory}
              onClick={() => void runMemoryWeave({ trigger: 'manual' })}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              {weavingMemory ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{weavingMemory ? t('v4.rules.weavingBtn') : t('v4.rules.weaveBtn')}</span>
            </button>

            <button
              type="button"
              data-testid="rules-evaluate-toggle"
              onClick={() => setEvalOpen((v) => !v)}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
              {t('rules.evaluateToggle')}
              {evalOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            data-testid="memory-scope-pills"
            className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1 text-xs"
          >
            {SCOPE_TABS.map((scope) => (
              <button
                key={scope}
                type="button"
                data-testid={`memory-scope-pill-${scope}`}
                title={t(`rules.scopeTooltip.${scope}` as const)}
                onClick={() => setScopeFilter(scope)}
                className={`whitespace-nowrap rounded-full px-3 py-1 font-medium transition-colors ${
                  scopeFilter === scope
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {localizeMemoryScope(locale, scope)}
              </button>
            ))}
          </div>

          {scopeFilter === 'l2_project' && (
            <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1 text-xs">
              {(['ALL', 'AUTO_APPLY', 'NEEDS_YOU'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`tabular-nums whitespace-nowrap rounded-full px-3 py-1 font-medium transition-colors ${
                    filter === tab
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab === 'ALL' ? t('common.all') : localizeVerdict(locale, tab)} ({counts[tab]})
                </button>
              ))}
            </div>
          )}
        </div>

        {latestWeave && (
          <section
            data-testid="weave-run-summary"
            className="forge-surface space-y-3 rounded-2xl p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                  <span>{t('v4.rules.weaveSummaryHeading')}</span>
                  <span className="text-[10px] font-normal text-[var(--text-muted)]">
                    {formatRelativeTime(latestWeave.completedAt, locale)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {locale === 'zh-CN' ? latestWeave.briefingLineZh : latestWeave.briefingLineEn}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid="weave-bucket-auto"
                  className="tabular-nums rounded-full bg-[var(--color-success)]/15 px-2.5 py-1 text-[10px] font-semibold text-[var(--color-success)]"
                >
                  {t('v4.rules.weaveAutoCount', { count: latestWeave.autoApplyCount })}
                </span>
                <span
                  data-testid="weave-bucket-approval"
                  className="tabular-nums rounded-full bg-[var(--accent-primary)]/15 px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-primary)]"
                >
                  {t('v4.rules.weaveApprovalCount', { count: latestWeave.requireApprovalCount })}
                </span>
                <span
                  data-testid="weave-bucket-noop"
                  className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-muted)]"
                >
                  {t('v4.rules.weaveNoOpCount', { count: latestWeave.noOpCount })}
                </span>

                {latestWeave.reverted ? (
                  <span
                    data-testid="weave-run-reverted-badge"
                    className="rounded-full bg-[var(--bg-pill)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-muted)]"
                  >
                    {t('v4.rules.weaveReverted')}
                  </span>
                ) : (
                  <button
                    type="button"
                    data-testid="weave-run-undo-btn"
                    disabled={undoingRunId === latestWeave.id}
                    onClick={async () => {
                      setUndoingRunId(latestWeave.id);
                      try {
                        await undoWeaveRun(latestWeave.id);
                      } finally {
                        setUndoingRunId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--color-warning)]/45 bg-[var(--color-warning)]/12 px-2.5 py-1 text-[11px] font-semibold text-[var(--color-warning)] hover:bg-[var(--color-warning)]/20 disabled:opacity-45"
                  >
                    <Undo2 className="h-3 w-3" />
                    <span>{t('v4.rules.weaveUndoBtn')}</span>
                  </button>
                )}
              </div>
            </div>

            {pendingWeaveItems.length > 0 && (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {t('v4.rules.weavePendingHeading', { count: pendingWeaveItems.length })}
                </div>
                {pendingWeaveItems.map((item) => {
                  const needsReplace = item.replaceCandidates.length > 0;
                  const selectedReplaceId =
                    replaceSelections[item.id] ?? item.replaceCandidates[0]?.id ?? '';
                  const busy = weaveActionBusyId === item.id;
                  return (
                    <div
                      key={item.id}
                      data-testid={`weave-approval-card-${item.id}`}
                      className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface-subtle)] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-[var(--accent-primary)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                            {localizeWeaveActionKind(locale, item.actionKind)}
                          </span>
                          <span className="rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                            {localizeMemoryScope(locale, item.targetScope)}
                          </span>
                          {item.verifiedRepoIds.length > 0 && (
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {t('v4.rules.verifiedRepos', { count: item.verifiedRepoIds.length })}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            data-testid={`weave-item-approve-${item.id}`}
                            disabled={busy || (needsReplace && !selectedReplaceId)}
                            onClick={async () => {
                              setWeaveActionBusyId(item.id);
                              try {
                                await decideWeaveItem(latestWeave.id, item.id, {
                                  approve: true,
                                  replaceEntryId: needsReplace ? selectedReplaceId : undefined,
                                });
                              } finally {
                                setWeaveActionBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-primary-fg)] disabled:opacity-45"
                          >
                            <Check className="h-3 w-3" />
                            <span>{t('common.approve')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`weave-item-reject-${item.id}`}
                            disabled={busy}
                            onClick={async () => {
                              setWeaveActionBusyId(item.id);
                              try {
                                await decideWeaveItem(latestWeave.id, item.id, { approve: false });
                              } finally {
                                setWeaveActionBusyId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] disabled:opacity-45"
                          >
                            <X className="h-3 w-3" />
                            <span>{t('common.ignore')}</span>
                          </button>
                        </div>
                      </div>

                      <div className="mt-2">
                        <BilingualTextBlock
                          canonicalEn={item.canonicalEn}
                          displayZh={item.displayZh}
                          textClassName="text-xs font-medium text-[var(--text-primary)]"
                        />
                      </div>

                      {item.reason && (
                        <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                          {localizeWeaveReason(locale, item.reason, item.actionKind)}
                        </p>
                      )}

                      {needsReplace && (
                        <div className="mt-2.5 rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/8 p-2.5">
                          <label className="block text-[10px] font-semibold text-[var(--color-warning)]">
                            {t('v4.rules.l0ReplaceLabel')}
                            <select
                              data-testid={`l0-replace-select-${item.id}`}
                              value={selectedReplaceId}
                              onChange={(e) =>
                                setReplaceSelections((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              className="mt-1.5 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                            >
                              <option value="">{t('v4.rules.l0ReplacePlaceholder')}</option>
                              {item.replaceCandidates.map((cand) => (
                                <option key={cand.id} value={cand.id}>
                                  {locale === 'zh-CN' && cand.displayZh
                                    ? cand.displayZh
                                    : cand.canonicalEn}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {evalOpen && (
          <form onSubmit={(e) => void handleEvaluate(e)} className="forge-surface rounded-2xl p-4">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t('rules.proposeHeading')}
            </div>
            <div className="flex flex-col gap-2 md:flex-row">
              <input
                type="text"
                value={ruleText}
                onChange={(e) => setRuleText(e.target.value)}
                placeholder={t('rules.rulePlaceholder')}
                className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
              />
              <input
                type="text"
                value={targetFile}
                onChange={(e) => setTargetFile(e.target.value)}
                placeholder="AGENTS.md"
                className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none md:w-44 focus:border-[var(--accent-primary)]"
              />
              <select
                value={repoId}
                onChange={(e) => setRepoId(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] outline-none md:w-40"
              >
                <option value="">{t('rules.globalScope')}</option>
                {dashboard?.repos.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!ruleText.trim() || submitting}
                className="whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {t('rules.evaluateBtn')}
              </button>
            </div>
          </form>
        )}

        {scopeFilter !== 'l2_project' ? (
          <div data-testid={`memory-scope-list-${scopeFilter}`} className="space-y-3">
            {scopedEntries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-muted)]">
                {t('v4.rules.scopeEmpty')}
              </div>
            ) : (
              scopedEntries.map((entry) => (
                <div
                  key={entry.id}
                  data-testid={`memory-entry-${entry.id}`}
                  className="forge-surface space-y-2 rounded-2xl p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-[var(--accent-primary)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary)]">
                        {localizeMemoryScope(locale, entry.scope)}
                      </span>
                      {entry.status === 'retired' && (
                        <span className="rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] text-[var(--text-muted)]">
                          {t('rules.retiredBadge')}
                        </span>
                      )}
                      {entry.stackTag && (
                        <span className="rounded-full border border-[var(--border-card)] bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                          {t('v4.rules.stackTagBadge', { tag: entry.stackTag })}
                        </span>
                      )}
                      {entry.verifiedRepoIds.length > 0 && (
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {t('v4.rules.verifiedRepos', { count: entry.verifiedRepoIds.length })}
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {entry.storagePath}
                      </span>
                    </div>
                    {entry.status === 'active' && (
                      <button
                        type="button"
                        data-testid={`retire-memory-${entry.id}`}
                        onClick={() => void retireMemoryEntry(entry.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1 text-[10px] text-[var(--text-secondary)] hover:border-[var(--color-warning)]/50 hover:text-[var(--color-warning)]"
                      >
                        <Archive className="h-3 w-3" />
                        <span>{t('rules.retireBtn')}</span>
                      </button>
                    )}
                  </div>
                  <BilingualTextBlock
                    canonicalEn={entry.canonicalEn}
                    displayZh={entry.displayZh}
                    translating={translatingId === entry.id}
                    onTranslate={async () => {
                      setTranslatingId(entry.id);
                      try {
                        const res = await translateMemoryEntry(entry.id);
                        if (!res) throw new Error('translation_failed');
                      } finally {
                        setTranslatingId(null);
                      }
                    }}
                    textClassName="text-sm font-medium text-[var(--text-primary)]"
                  />
                </div>
              ))
            )}
          </div>
        ) : (
          <>
            {dashboard?.repos && dashboard.repos.length > 0 && (
              <ProseFatAuditBar
                repos={dashboard.repos}
                auditResult={proseFatAudit}
                onAudit={async (targetRepoId) => {
                  await auditProseFat(targetRepoId);
                }}
                onTrim={async (targetRepoId, linesToRemove, targetFilePath) => {
                  await trimProseFat(targetRepoId, linesToRemove, targetFilePath);
                }}
              />
            )}

            <div className="space-y-3">
              {scopedEntries
                .filter((e) => e.status === 'active')
                .map((entry) => (
                  <div
                    key={entry.id}
                    data-testid={`memory-entry-${entry.id}`}
                    className="forge-surface space-y-2 rounded-2xl p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[var(--color-success)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-success)]">
                          {localizeMemoryScope(locale, entry.scope)}
                        </span>
                        {entry.verifiedRepoIds.length > 0 && (
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {t('v4.rules.verifiedRepos', { count: entry.verifiedRepoIds.length })}
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {entry.storagePath}
                        </span>
                      </div>
                      <button
                        type="button"
                        data-testid={`retire-memory-${entry.id}`}
                        onClick={() => void retireMemoryEntry(entry.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1 text-[10px] text-[var(--text-secondary)] hover:border-[var(--color-warning)]/50 hover:text-[var(--color-warning)]"
                      >
                        <Archive className="h-3 w-3" />
                        <span>{t('rules.retireBtn')}</span>
                      </button>
                    </div>
                    <BilingualTextBlock
                      canonicalEn={entry.canonicalEn}
                      displayZh={entry.displayZh}
                      translating={translatingId === entry.id}
                      onTranslate={async () => {
                        setTranslatingId(entry.id);
                        try {
                          const res = await translateMemoryEntry(entry.id);
                          if (!res) throw new Error('translation_failed');
                        } finally {
                          setTranslatingId(null);
                        }
                      }}
                      textClassName="text-sm font-medium text-[var(--text-primary)]"
                    />
                  </div>
                ))}
              {filtered.length === 0 && scopedEntries.filter((e) => e.status === 'active').length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-8 text-center text-xs text-[var(--text-muted)]">
                  {t('rules.empty')}
                </div>
              ) : (
                filtered.map((rule) => (
                  <div
                    key={rule.id}
                    className="forge-surface flex flex-col justify-between gap-3 rounded-2xl p-4 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            rule.verdict === 'AUTO_APPLY'
                              ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                              : rule.verdict === 'NEEDS_YOU'
                                ? 'bg-[var(--accent-primary)]/18 text-[var(--accent-primary)]'
                                : 'bg-[var(--bg-pill)] text-[var(--text-muted)]'
                          }`}
                        >
                          {localizeVerdict(locale, rule.verdict)}
                        </span>
                        <span className="rounded bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                          {localizeRuleStatus(locale, rule.status)}
                        </span>
                        {rule.targetFile && (
                          <span className="font-mono text-[10px] text-[var(--text-muted)]">
                            {rule.targetFile}
                          </span>
                        )}
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {formatRelativeTime(rule.createdAt, locale)}
                        </span>
                      </div>
                      <RuleStewardV2Panel
                        rule={rule}
                        allRules={rules}
                        factories={dashboard?.factories ?? []}
                        defaultFactoryId={rule.factoryId ?? dashboard?.factories[0]?.id}
                        onCreateHardeningCard={async (ruleId, factoryId) => {
                          await createHardeningCard(ruleId, factoryId);
                        }}
                        onResolveConflict={async (ruleId, resolution, merged) => {
                          await resolveRuleConflict(ruleId, resolution, merged);
                        }}
                        onTranslateRule={async (ruleId) => {
                          setTranslatingId(ruleId);
                          try {
                            const res = await translateRule(ruleId);
                            if (!res) throw new Error('translation_failed');
                          } finally {
                            setTranslatingId(null);
                          }
                        }}
                      />
                      <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                        {localizeRuleReason(locale, rule.reason)}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {rule.status === 'pending' && (() => {
                        const awaitingZh = needsZhTranslation(
                          locale,
                          rule.canonicalEn ?? rule.ruleText,
                          rule.displayZh,
                        );
                        return (
                          <>
                            <button
                              type="button"
                              disabled={awaitingZh}
                              title={awaitingZh ? t('rules.approveWaitingZhTooltip') : undefined}
                              onClick={() => void approveRule(rule.id)}
                              className="flex items-center gap-1 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Check className="h-3.5 w-3.5" />
                              {t('common.approve')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void ignoreRule(rule.id)}
                              className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                            >
                              <X className="h-3.5 w-3.5" />
                              {t('common.ignore')}
                            </button>
                          </>
                        );
                      })()}
                      {rule.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void undoRule(rule.id)}
                          className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 px-3 py-1.5 text-xs font-medium text-[var(--color-warning)]"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          {t('common.undo')}
                        </button>
                      )}
                      {rule.verdict === 'REJECT' && rule.status === 'rejected' && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] text-[var(--text-muted)]">
                          {t('rules.auditLogged')}
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {archivedRules.length > 0 && (
              <section
                data-testid="rules-audit-archive"
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-sidebar)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    data-testid="rules-archive-toggle"
                    onClick={() => setArchiveOpen((v) => !v)}
                    className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {archiveOpen ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    <Archive className="h-3.5 w-3.5" />
                    <span>{t('rules.archiveHeading', { count: archivedRules.length })}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="rules-archive-clear-btn"
                    disabled={purgingArchive}
                    onClick={async () => {
                      setPurgingArchive(true);
                      try {
                        await purgeArchivedRules();
                      } finally {
                        setPurgingArchive(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] text-[var(--text-secondary)] hover:border-[var(--color-redline)]/50 hover:text-[var(--color-redline)] disabled:opacity-45"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t('rules.archiveClearBtn')}</span>
                  </button>
                </div>

                {archiveOpen && (
                  <div className="space-y-2 border-t border-[var(--border-subtle)] p-4">
                    <p className="text-[11px] text-[var(--text-muted)]">{t('rules.archiveHint')}</p>
                    {archivedRules.map((rule) => (
                      <div
                        key={rule.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-xs"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">
                              {localizeRuleStatus(locale, rule.status)}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {formatRelativeTime(rule.createdAt, locale)}
                            </span>
                          </div>
                          <div className="text-[var(--text-secondary)]">
                            {locale === 'zh-CN' && rule.displayZh ? rule.displayZh : rule.ruleText}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {localizeRuleReason(locale, rule.reason)}
                          </div>
                        </div>
                        <button
                          type="button"
                          data-testid={`delete-rule-${rule.id}`}
                          onClick={() => void deleteRule(rule.id)}
                          title={t('rules.deleteBtn')}
                          className="shrink-0 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] p-1.5 text-[var(--text-muted)] hover:border-[var(--color-redline)]/50 hover:text-[var(--color-redline)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
