import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Brain,
  CheckCircle2,
  GitBranch,
  Loader2,
  Shield,
  Sparkles,
  Target,
  Users,
  X,
} from 'lucide-react';
import {
  localizeCompiledSpecItem,
  localizeEffort,
  localizeEngineLabel,
  localizeError,
  localizePreset,
  localizeRole,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { MODAL_SPRING, PILL_SPRING } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';
import { RigorTierSelector } from '@/components/v2/RigorTierSelector';
import type { CompiledFactorySpec, FactoryPreset, NightShiftPredicate, RigorTier } from '@/types';

const PRESET_IDS: FactoryPreset[] = ['build_loop', 'proof_lab', 'slop_patrol', 'night_shift'];

export function NewFactoryModal() {
  const { locale, t } = useI18n();
  const reducedMotion = Boolean(useReducedMotion());
  const api = useFactoryStore((s) => s.api);
  const open = useFactoryStore((s) => s.newFactoryOpen);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const setNewFactoryOpen = useFactoryStore((s) => s.setNewFactoryOpen);
  const createFactory = useFactoryStore((s) => s.createFactory);
  const openFactory = useFactoryStore((s) => s.openFactory);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [repoId, setRepoId] = useState('');
  const [name, setName] = useState('');
  const [leadName, setLeadName] = useState('Daifuku');
  const [preset, setPreset] = useState<FactoryPreset>('build_loop');
  const [defaultRigorTier, setDefaultRigorTier] = useState<RigorTier>('standard');
  const [predicateDesc, setPredicateDesc] = useState('');
  const [predicateCmd, setPredicateCmd] = useState('');
  const [predicateTarget, setPredicateTarget] = useState('');
  const [prompt, setPrompt] = useState('');
  const [compiling, setCompiling] = useState(false);
  const [starting, setStarting] = useState(false);
  const [compiled, setCompiled] = useState<CompiledFactorySpec | null>(null);

  const effectiveRepoId = repoId || dashboard?.repos[0]?.id || '';

  const resetAndClose = () => {
    setNewFactoryOpen(false);
    setCompiled(null);
    setPrompt('');
    setName('');
    setDefaultRigorTier('standard');
    setPredicateDesc('');
    setPredicateCmd('');
    setPredicateTarget('');
  };

  const presetPrompt = (id: FactoryPreset) => {
    if (id === 'proof_lab') return t('newFactory.presetPrompt.proof_lab');
    if (id === 'slop_patrol') return t('newFactory.presetPrompt.slop_patrol');
    if (id === 'night_shift') return t('newFactory.presetPrompt.night_shift');
    return t('newFactory.presetPrompt.build_loop');
  };

  const handleCompile = async (e: FormEvent) => {
    e.preventDefault();
    if (!api || !prompt.trim() || !effectiveRepoId || compiling) return;
    setCompiling(true);
    try {
      const spec = await api.compileFactory(prompt.trim(), effectiveRepoId);
      setCompiled(spec);
      if (!name.trim()) {
        setName(localizePreset(locale, preset));
      }
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.compileFailed'),
        detail: localizeError(locale, err),
      });
    } finally {
      setCompiling(false);
    }
  };

  const handleStart = async () => {
    if (!compiled || !effectiveRepoId || starting) return;
    setStarting(true);
    try {
      const nightShiftPredicate: NightShiftPredicate | null =
        preset === 'night_shift' && predicateCmd.trim()
          ? {
              id: `pred-${Date.now()}`,
              description: predicateDesc.trim() || compiled.goal,
              checkCommand: predicateCmd.trim(),
              targetCondition: predicateTarget.trim() || 'exit_code == 0',
              met: false,
              lastCheckedAt: null,
            }
          : null;
      const created = await createFactory({
        repoId: effectiveRepoId,
        name: name.trim() || t('newFactory.defaultName'),
        preset,
        leadName: leadName.trim() || 'Daifuku',
        leadAvatar: (leadName.trim() || 'Daifuku').toLowerCase(),
        goal: compiled.goal,
        defaultRigorTier,
        nightShiftPredicate,
        spec: compiled,
      });
      resetAndClose();
      await openFactory(created.id);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.startFactoryFailed'),
        detail: localizeError(locale, err),
      });
    } finally {
      setStarting(false);
    }
  };

  const boxes = compiled
    ? [
        {
          title: t('newFactory.box.goal'),
          icon: Target,
          items: [localizeCompiledSpecItem(locale, compiled.goal)],
        },
        {
          title: t('newFactory.box.roles'),
          icon: Users,
          items: compiled.roles.map(
            (r) =>
              `${localizeRole(locale, r.roleName)} (${localizeEngineLabel(locale, r.engine)} · ${localizeEffort(locale, r.effort)})`,
          ),
        },
        {
          title: t('newFactory.box.workflow'),
          icon: GitBranch,
          items: compiled.workflow.map((line) => localizeCompiledSpecItem(locale, line)),
        },
        {
          title: t('newFactory.box.checks'),
          icon: CheckCircle2,
          items: compiled.checks.map((line) => localizeCompiledSpecItem(locale, line)),
        },
        {
          title: t('newFactory.box.limits'),
          icon: Shield,
          items: compiled.limits.map((line) => localizeCompiledSpecItem(locale, line)),
        },
        {
          title: t('newFactory.box.brain'),
          icon: Brain,
          items: compiled.brain.map((line) => localizeCompiledSpecItem(locale, line)),
        },
      ]
    : [];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={resetAndClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
        >
          <motion.div
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={reducedMotion ? { duration: 0.01 } : MODAL_SPRING}
            onClick={(e) => e.stopPropagation()}
            className="forge-surface flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-[var(--accent-primary)]" />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    {t('newFactory.title')}
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {t('newFactory.subtitle')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label={t('common.close')}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <form onSubmit={(e) => void handleCompile(e)} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="text-[11px] text-[var(--text-secondary)]">
                    {t('newFactory.targetRepo')}
                    <select
                      value={effectiveRepoId}
                      onChange={(e) => setRepoId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                    >
                      {dashboard?.repos.length ? (
                        dashboard.repos.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))
                      ) : (
                        <option value="">{t('newFactory.registerRepoFirst')}</option>
                      )}
                    </select>
                  </label>

                  <label className="text-[11px] text-[var(--text-secondary)]">
                    {t('newFactory.factoryName')}
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('newFactory.factoryNamePlaceholder')}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                  </label>

                  <label className="text-[11px] text-[var(--text-secondary)]">
                    {t('newFactory.leadBot')}
                    <select
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                    >
                      {['Daifuku', 'Crumb', 'Matcha', 'Gyoza', 'Katsu'].map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PRESET_IDS.map((id) => {
                    const active = preset === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setPreset(id);
                          setPrompt(presetPrompt(id));
                        }}
                        className={`relative whitespace-nowrap rounded-full border px-3 py-1 text-[11px] transition-colors ${
                          active
                            ? 'border-transparent text-[var(--accent-primary)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="new-factory-preset-pill"
                            transition={PILL_SPRING}
                            className="absolute inset-0 rounded-full border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/14"
                          />
                        )}
                        <span className="relative z-10">{localizePreset(locale, id)}</span>
                      </button>
                    );
                  })}
                </div>

                <RigorTierSelector
                  value={defaultRigorTier}
                  onChange={setDefaultRigorTier}
                  compact
                />

                {preset === 'night_shift' && (
                  <div
                    data-testid="new-factory-night-shift-predicate"
                    className="space-y-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-3 text-[11px] text-[var(--text-secondary)]"
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {t('newFactory.nightShiftHeading')}
                    </div>
                    <label className="block">
                      {t('newFactory.nightShiftDesc')}
                      <input
                        type="text"
                        value={predicateDesc}
                        onChange={(e) => setPredicateDesc(e.target.value)}
                        placeholder={t('newFactory.nightShiftDescPlaceholder')}
                        className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                      />
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label>
                        {t('newFactory.nightShiftCmd')}
                        <input
                          type="text"
                          value={predicateCmd}
                          onChange={(e) => setPredicateCmd(e.target.value)}
                          placeholder={t('newFactory.nightShiftCmdPlaceholder')}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                        />
                      </label>
                      <label>
                        {t('newFactory.nightShiftTarget')}
                        <input
                          type="text"
                          value={predicateTarget}
                          onChange={(e) => setPredicateTarget(e.target.value)}
                          placeholder={t('newFactory.nightShiftTargetPlaceholder')}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                        />
                      </label>
                    </div>
                  </div>
                )}

                <label className="block text-[11px] text-[var(--text-secondary)]">
                  {t('newFactory.promptLabel')}
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder={t('newFactory.promptPlaceholder')}
                    className="mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2.5 text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                </label>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!prompt.trim() || !effectiveRepoId || compiling}
                    className="btn-mono-primary flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    {compiling ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {compiled ? t('newFactory.recompileBtn') : t('newFactory.compileBtn')}
                  </button>
                </div>
              </form>

              {compiled && (
                <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                  <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-success)]">
                    {t('newFactory.blueprintHeading')}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {boxes.map((box, idx) => {
                      const Icon = box.icon;
                      return (
                        <motion.div
                          key={box.title}
                          initial={{ opacity: 0, y: 14, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{
                            delay: idx * 0.07,
                            type: 'spring',
                            stiffness: 360,
                            damping: 28,
                          }}
                          className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-3"
                        >
                          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--accent-primary)]">
                            <Icon className="h-3.5 w-3.5" />
                            {box.title}
                          </div>
                          <ul className="space-y-1 text-[11px] leading-snug text-[var(--text-secondary)]">
                            {box.items.map((line, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--text-muted)]" />
                                <span>{line}</span>
                              </li>
                            ))}
                          </ul>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {compiled && (
              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="rounded-xl border border-[var(--border-card)] px-4 py-2 text-xs text-[var(--text-secondary)]"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => void handleStart()}
                  className="flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-40"
                  style={{ backgroundColor: 'var(--color-success)' }}
                >
                  {starting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {t('newFactory.startBtn')}
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
