import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
import { useFactoryStore } from '@/store/factoryStore';
import type { CompiledFactorySpec, FactoryPreset } from '@/types';

const PRESET_SUGGESTIONS: Array<{ preset: FactoryPreset; label: string; prompt: string }> = [
  {
    preset: 'build_loop',
    label: 'Build Loop',
    prompt: 'Implement queued feature tasks in isolated worktrees, run tests, record proof videos, and send passing PRs to Needs you.',
  },
  {
    preset: 'proof_lab',
    label: 'Proof Lab',
    prompt: 'Continuously verify key user flows in the browser with adversarial Breaker checks and Before/After proof videos.',
  },
  {
    preset: 'slop_patrol',
    label: 'Slop Patrol',
    prompt: 'Hunt lint regressions, dead code, and small UI bugs nightly and batch verified fixes for morning approval.',
  },
];

export function NewFactoryModal() {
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
  };

  const handleCompile = async (e: FormEvent) => {
    e.preventDefault();
    if (!api || !prompt.trim() || !effectiveRepoId || compiling) return;
    setCompiling(true);
    try {
      const spec = await api.compileFactory(prompt.trim(), effectiveRepoId);
      setCompiled(spec);
      if (!name.trim()) {
        setName(
          preset === 'proof_lab'
            ? 'Proof Lab'
            : preset === 'slop_patrol'
              ? 'Slop Patrol'
              : 'Build Loop',
        );
      }
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Compile failed',
        detail: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setCompiling(false);
    }
  };

  const handleStart = async () => {
    if (!compiled || !effectiveRepoId || starting) return;
    setStarting(true);
    try {
      const created = await createFactory({
        repoId: effectiveRepoId,
        name: name.trim() || 'New Factory',
        preset,
        leadName: leadName.trim() || 'Daifuku',
        goal: compiled.goal,
        spec: compiled,
      });
      resetAndClose();
      await openFactory(created.id);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Failed to start factory',
        detail: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setStarting(false);
    }
  };

  const boxes = compiled
    ? [
        { title: 'Goal', icon: Target, items: [compiled.goal] },
        {
          title: 'Roles',
          icon: Users,
          items: compiled.roles.map((r) => `${r.roleName} (${r.engine} · ${r.effort})`),
        },
        { title: 'Workflow', icon: GitBranch, items: compiled.workflow },
        { title: 'Checks', icon: CheckCircle2, items: compiled.checks },
        { title: 'Limits', icon: Shield, items: compiled.limits },
        { title: 'Brain', icon: Brain, items: compiled.brain },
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
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="forge-surface flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-[var(--accent-primary)]" />
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Compile a New Factory
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    1 sentence in → 6-box autonomous spec out.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <form onSubmit={(e) => void handleCompile(e)} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="text-[11px] text-[var(--text-secondary)]">
                    Target Repo
                    <select
                      value={effectiveRepoId}
                      onChange={(e) => setRepoId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                    >
                      {dashboard?.repos.length ? (
                        dashboard.repos.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))
                      ) : (
                        <option value="">Register a repo first</option>
                      )}
                    </select>
                  </label>

                  <label className="text-[11px] text-[var(--text-secondary)]">
                    Factory Name
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="UI Proof Lab"
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                  </label>

                  <label className="text-[11px] text-[var(--text-secondary)]">
                    Lead Bot
                    <select
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                    >
                      {['Daifuku', 'Crumb', 'Matcha', 'Gyoza', 'Katsu'].map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Preset quick fills */}
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_SUGGESTIONS.map((item) => (
                    <button
                      key={item.preset}
                      type="button"
                      onClick={() => {
                        setPreset(item.preset);
                        setPrompt(item.prompt);
                      }}
                      className={`rounded-full border px-3 py-1 text-[11px] transition-colors ${
                        preset === item.preset
                          ? 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/14 text-[var(--accent-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <label className="block text-[11px] text-[var(--text-secondary)]">
                  Describe your factory in 1 sentence
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="e.g. Ship responsive checkout bugfixes overnight with real Before/After videos and hold anything touching billing behind Redline Shield."
                    className="mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] px-3 py-2.5 text-xs leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                </label>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={!prompt.trim() || !effectiveRepoId || compiling}
                    className="flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[#0B0C0F] disabled:opacity-40"
                    style={{ backgroundColor: 'var(--accent-primary)' }}
                  >
                    {compiling ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {compiled ? 'Re-compile Spec' : 'Compile 6-Box Spec'}
                  </button>
                </div>
              </form>

              {/* Staggered 6-Box Spec Reveal */}
              {compiled && (
                <div className="mt-6 border-t border-[var(--border-subtle)] pt-5">
                  <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-success)]">
                    Compiled Factory Blueprint
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {boxes.map((box, idx) => {
                      const Icon = box.icon;
                      return (
                        <motion.div
                          key={box.title}
                          initial={{ opacity: 0, y: 14, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{ delay: idx * 0.07, type: 'spring', stiffness: 360, damping: 28 }}
                          className="rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] p-3"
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
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => void handleStart()}
                  className="flex items-center gap-2 rounded-xl px-5 py-2 text-xs font-semibold text-[#0B0C0F] disabled:opacity-40"
                  style={{ backgroundColor: 'var(--color-success)' }}
                >
                  {starting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Start the factory
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
