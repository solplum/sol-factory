import { useMemo, useState, type FormEvent } from 'react';
import { Check, ChevronDown, ChevronRight, Plus, ScrollText, ShieldAlert, Undo2, X } from 'lucide-react';
import { ProseFatAuditBar, RuleStewardV2Panel } from '@/components/v2/RuleStewardV2Panel';
import { localizeRuleReason, localizeRuleStatus, localizeVerdict } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';
import type { RuleVerdict } from '@/types';

export function RuleStewardView() {
  const { locale, t } = useI18n();
  const rules = useFactoryStore((s) => s.rules);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const proseFatAudit = useFactoryStore((s) => s.proseFatAudit);
  const evaluateRule = useFactoryStore((s) => s.evaluateRule);
  const approveRule = useFactoryStore((s) => s.approveRule);
  const ignoreRule = useFactoryStore((s) => s.ignoreRule);
  const undoRule = useFactoryStore((s) => s.undoRule);
  const createHardeningCard = useFactoryStore((s) => s.createHardeningCard);
  const resolveRuleConflict = useFactoryStore((s) => s.resolveRuleConflict);
  const auditProseFat = useFactoryStore((s) => s.auditProseFat);
  const trimProseFat = useFactoryStore((s) => s.trimProseFat);

  const [filter, setFilter] = useState<'ALL' | RuleVerdict>('ALL');
  const [evalOpen, setEvalOpen] = useState(false);
  const [ruleText, setRuleText] = useState('');
  const [targetFile, setTargetFile] = useState('AGENTS.md');
  const [repoId, setRepoId] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(() => {
    const map: Record<'ALL' | RuleVerdict, number> = {
      ALL: rules.length,
      AUTO_APPLY: 0,
      NEEDS_YOU: 0,
      REJECT: 0,
    };
    for (const r of rules) {
      map[r.verdict] = (map[r.verdict] ?? 0) + 1;
    }
    return map;
  }, [rules]);

  const filtered = useMemo(
    () => (filter === 'ALL' ? rules : rules.filter((r) => r.verdict === filter)),
    [rules, filter],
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
            <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1 text-xs">
              {(['ALL', 'AUTO_APPLY', 'NEEDS_YOU', 'REJECT'] as const).map((tab) => (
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
          {filtered.length === 0 ? (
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
                  />
                  <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                    {localizeRuleReason(locale, rule.reason)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {rule.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void approveRule(rule.id)}
                        className="flex items-center gap-1 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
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
                  )}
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
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {t('rules.auditLogged')}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
