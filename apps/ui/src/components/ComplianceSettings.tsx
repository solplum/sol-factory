import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  FolderGit2,
  KeyRound,
  Pencil,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  isTauriRuntime,
  keychainDeleteSecret,
  keychainHasSecret,
  keychainSetSecret,
} from '@/lib/tauri';
import { useFactoryStore } from '@/store/factoryStore';
import type { EngineId, RedlineConfig, Repo, RepoKind, RoleRoutingConfig } from '@/types';

const SECRET_KEYS = [
  { key: 'ANTHROPIC_API_KEY', label: 'Anthropic API Key (Claude Code Night Shift)' },
  { key: 'OPENAI_API_KEY', label: 'OpenAI API Key (Codex API mode)' },
] as const;

const ENGINE_OPTIONS: EngineId[] = ['agy_acp', 'agy_headless', 'codex', 'claude', 'zcode'];
const EFFORT_OPTIONS = ['low', 'medium', 'high', 'xhigh'] as const;

export function ComplianceSettings() {
  const api = useFactoryStore((s) => s.api);
  const health = useFactoryStore((s) => s.health);
  const dashboard = useFactoryStore((s) => s.dashboard);
  const redlines = useFactoryStore((s) => s.redlines);
  const routing = useFactoryStore((s) => s.routing);
  const saveRedlines = useFactoryStore((s) => s.saveRedlines);
  const saveRouting = useFactoryStore((s) => s.saveRouting);
  const setAddRepoOpen = useFactoryStore((s) => s.setAddRepoOpen);
  const updateRepo = useFactoryStore((s) => s.updateRepo);
  const deleteRepo = useFactoryStore((s) => s.deleteRepo);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [hasKeys, setHasKeys] = useState<Record<string, boolean>>({});
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [editingRepoId, setEditingRepoId] = useState<string | null>(null);
  const [repoDraft, setRepoDraft] = useState<{
    name: string;
    rootPath: string;
    repoKind: RepoKind;
    devCommand: string;
    testCommand: string;
    lintCommand: string;
    targetBranch: string;
    autoCommit: boolean;
    autoPush: boolean;
    openPr: boolean;
  } | null>(null);

  const [redlineDraft, setRedlineDraft] = useState<RedlineConfig | null>(null);
  const [pathText, setPathText] = useState('');
  const [contentText, setContentText] = useState('');

  const [routingDraft, setRoutingDraft] = useState<RoleRoutingConfig | null>(null);

  useEffect(() => {
    void Promise.all(
      SECRET_KEYS.map(async (s) => [s.key, await keychainHasSecret(s.key)] as const),
    ).then((pairs) => {
      setHasKeys(Object.fromEntries(pairs));
    });
  }, []);

  useEffect(() => {
    if (redlines) {
      setRedlineDraft(redlines);
      setPathText(redlines.pathPatterns.join('\n'));
      setContentText(redlines.contentPatterns.join('\n'));
    }
  }, [redlines]);

  useEffect(() => {
    if (routing) {
      setRoutingDraft(routing);
    }
  }, [routing]);

  const handleSaveSecret = async (key: string) => {
    const value = (keyDrafts[key] ?? '').trim();
    if (!value) return;
    try {
      if (isTauriRuntime()) {
        await keychainSetSecret(key, value);
        setHasKeys((prev) => ({ ...prev, [key]: true }));
      } else if (api) {
        await api.setRuntimeSecrets(
          key === 'ANTHROPIC_API_KEY'
            ? { anthropicApiKey: value }
            : { openaiApiKey: value },
        );
        setHasKeys((prev) => ({ ...prev, [key]: true }));
      }
      setKeyDrafts((prev) => ({ ...prev, [key]: '' }));
      pushToast({
        tone: 'success',
        title: `${key} updated`,
        detail: isTauriRuntime()
          ? 'Stored securely in macOS Keychain and injected into daemon memory.'
          : 'Injected into daemon memory for this session only.',
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: `Failed to save ${key}`,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleDeleteSecret = async (key: string) => {
    try {
      if (isTauriRuntime()) {
        await keychainDeleteSecret(key);
      } else if (api) {
        await api.setRuntimeSecrets(
          key === 'ANTHROPIC_API_KEY'
            ? { anthropicApiKey: null }
            : { openaiApiKey: null },
        );
      }
      setHasKeys((prev) => ({ ...prev, [key]: false }));
      pushToast({ tone: 'info', title: `Removed ${key}` });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: `Failed to delete ${key}`,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const startEditRepo = (repo: Repo) => {
    setEditingRepoId(repo.id);
    setRepoDraft({
      name: repo.name,
      rootPath: repo.rootPath,
      repoKind: repo.repoKind,
      devCommand: repo.devCommand ?? '',
      testCommand: repo.testCommand ?? '',
      lintCommand: repo.lintCommand ?? '',
      targetBranch: repo.deliveryPolicy.targetBranch,
      autoCommit: repo.deliveryPolicy.autoCommit,
      autoPush: repo.deliveryPolicy.autoPush,
      openPr: repo.deliveryPolicy.openPr,
    });
  };

  const handleSaveRepoEdit = async () => {
    if (!editingRepoId || !repoDraft) return;
    try {
      await updateRepo(editingRepoId, {
        name: repoDraft.name.trim(),
        rootPath: repoDraft.rootPath.trim(),
        repoKind: repoDraft.repoKind,
        devCommand: repoDraft.devCommand.trim() || null,
        testCommand: repoDraft.testCommand.trim() || null,
        lintCommand: repoDraft.lintCommand.trim() || null,
        deliveryPolicy: {
          targetBranch: repoDraft.targetBranch.trim() || 'main',
          autoCommit: repoDraft.autoCommit,
          autoPush: repoDraft.autoPush,
          openPr: repoDraft.openPr,
        },
      });
      setEditingRepoId(null);
      setRepoDraft(null);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Failed to update repo',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleSaveRedlines = async () => {
    if (!redlineDraft) return;
    try {
      await saveRedlines({
        pathPatterns: pathText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        contentPatterns: contentText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        maxFiles: redlineDraft.maxFiles,
        maxChangedLines: redlineDraft.maxChangedLines,
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Failed to save redline rules',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleSaveRouting = async () => {
    if (!routingDraft) return;
    try {
      await saveRouting(routingDraft);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Failed to save role routing',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-[1160px] space-y-6">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]">
            Compliance & Settings
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Official unmodified CLI runners, macOS Keychain API secrets, role routing, and
            deterministic Redline Shield policy.
          </p>
        </div>

        {/* 1. 4-Engine Compliance Table */}
        <section className="forge-surface overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />
              Official Engine Discovery ({health?.engines.length ?? 0})
            </div>
            {health && (
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                daemon v{health.version} · blood {health.bloodVersion} · pid {health.pid}
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-white/[0.02] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Engine</th>
                  <th className="px-4 py-2.5">Binary Path</th>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Auth Mode</th>
                  <th className="px-4 py-2.5">Night Shift</th>
                  <th className="px-4 py-2.5">Compliance Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {health?.engines.map((eng) => (
                  <tr key={eng.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                        {eng.available ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-success)]" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-[var(--color-redline)]" />
                        )}
                        <div>
                          <div>{eng.label}</div>
                          <div className="font-mono text-[10px] text-[var(--text-muted)]">
                            {eng.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      {eng.binaryPath ?? 'not found'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      {eng.version ?? '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        {eng.authMode}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          eng.nightShiftAllowed
                            ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                            : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
                        }`}
                      >
                        {eng.nightShiftAllowed ? 'Allowed' : 'Blocked'}
                      </span>
                    </td>
                    <td className="max-w-xs px-4 py-2.5 text-[11px] text-[var(--text-secondary)]">
                      {eng.complianceNote}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2. Registered Repositories */}
        <section className="forge-surface rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <FolderGit2 className="h-4 w-4 text-[var(--accent-primary)]" />
              Registered Repositories ({dashboard?.repos.length ?? 0})
            </div>
            <button
              type="button"
              onClick={() => setAddRepoOpen(true)}
              className="flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#0B0C0F]"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              Add repo
            </button>
          </div>
          <div className="space-y-2">
            {dashboard?.repos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-muted)]">
                No repositories registered yet.
              </div>
            ) : (
              dashboard?.repos.map((repo) =>
                editingRepoId === repo.id && repoDraft ? (
                  <div
                    key={repo.id}
                    className="space-y-3 rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--bg-terminal)] p-4 text-[11px] text-[var(--text-secondary)]"
                  >
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <label>
                        Name
                        <input
                          type="text"
                          value={repoDraft.name}
                          onChange={(e) => setRepoDraft({ ...repoDraft, name: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        />
                      </label>
                      <label>
                        Kind
                        <select
                          value={repoDraft.repoKind}
                          onChange={(e) =>
                            setRepoDraft({ ...repoDraft, repoKind: e.target.value as RepoKind })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          <option value="web">web</option>
                          <option value="fullstack">fullstack</option>
                          <option value="cli">cli</option>
                          <option value="library">library</option>
                        </select>
                      </label>
                      <label>
                        Target Branch
                        <input
                          type="text"
                          value={repoDraft.targetBranch}
                          onChange={(e) =>
                            setRepoDraft({ ...repoDraft, targetBranch: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                        />
                      </label>
                    </div>
                    <label className="block">
                      Local Path
                      <input
                        type="text"
                        value={repoDraft.rootPath}
                        onChange={(e) => setRepoDraft({ ...repoDraft, rootPath: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <label>
                        Dev Command
                        <input
                          type="text"
                          value={repoDraft.devCommand}
                          onChange={(e) =>
                            setRepoDraft({ ...repoDraft, devCommand: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                        />
                      </label>
                      <label>
                        Test Command
                        <input
                          type="text"
                          value={repoDraft.testCommand}
                          onChange={(e) =>
                            setRepoDraft({ ...repoDraft, testCommand: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                        />
                      </label>
                      <label>
                        Lint Command
                        <input
                          type="text"
                          value={repoDraft.lintCommand}
                          onChange={(e) =>
                            setRepoDraft({ ...repoDraft, lintCommand: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={repoDraft.autoCommit}
                            onChange={(e) =>
                              setRepoDraft({ ...repoDraft, autoCommit: e.target.checked })
                            }
                            className="accent-[var(--accent-primary)]"
                          />
                          autoCommit
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={repoDraft.autoPush}
                            onChange={(e) =>
                              setRepoDraft({ ...repoDraft, autoPush: e.target.checked })
                            }
                            className="accent-[var(--accent-primary)]"
                          />
                          autoPush
                        </label>
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={repoDraft.openPr}
                            onChange={(e) =>
                              setRepoDraft({ ...repoDraft, openPr: e.target.checked })
                            }
                            className="accent-[var(--accent-primary)]"
                          />
                          openPr
                        </label>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRepoId(null);
                            setRepoDraft(null);
                          }}
                          className="rounded-lg border border-[var(--border-card)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveRepoEdit()}
                          className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F]"
                        >
                          Save Changes
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    key={repo.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {repo.name}
                        </span>
                        <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--text-secondary)]">
                          {repo.repoKind}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          branch: {repo.deliveryPolicy.targetBranch}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--text-secondary)]">
                        {repo.rootPath}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 font-mono text-[10px] text-[var(--text-muted)]">
                        {repo.devCommand && <span>dev: {repo.devCommand}</span>}
                        {repo.testCommand && <span>test: {repo.testCommand}</span>}
                        {repo.lintCommand && <span>lint: {repo.lintCommand}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditRepo(repo)}
                        className="flex items-center gap-1 rounded-lg border border-[var(--border-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteRepo(repo.id)}
                        className="flex items-center gap-1 rounded-lg border border-[var(--border-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:border-[var(--color-redline)]/50 hover:text-[var(--color-redline)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                ),
              )
            )}
          </div>
        </section>

        {/* 3. macOS Keychain API Keys (Write-Only) */}
        <section className="forge-surface rounded-2xl p-5">
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" />
            macOS Keychain API Keys (Write-Only)
          </div>
          <p className="mb-4 text-[11px] text-[var(--text-muted)]">
            Secrets are stored strictly in macOS Keychain and injected into daemon memory on
            demand. Values are never persisted to SQLite or returned by any GET endpoint.
          </p>

          <div className="space-y-3">
            {SECRET_KEYS.map(({ key, label }) => {
              const configured = Boolean(hasKeys[key]);
              return (
                <div
                  key={key}
                  className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-3 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 sm:w-64">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium text-[var(--text-primary)]">
                        {key}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                          configured
                            ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                            : 'bg-white/8 text-[var(--text-muted)]'
                        }`}
                      >
                        {configured ? 'Set' : 'Not set'}
                      </span>
                    </div>
                    <div className="text-[10px] text-[var(--text-muted)]">{label}</div>
                  </div>
                  <input
                    type="password"
                    value={keyDrafts[key] ?? ''}
                    onChange={(e) =>
                      setKeyDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder={configured ? 'Enter new key to rotate…' : 'sk-…'}
                    className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!(keyDrafts[key] ?? '').trim()}
                      onClick={() => void handleSaveSecret(key)}
                      className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F] disabled:opacity-40"
                    >
                      Save
                    </button>
                    {configured && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteSecret(key)}
                        className="rounded-lg border border-[var(--color-redline)]/40 px-2.5 py-1.5 text-xs text-[var(--color-redline)]"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 4. Role Routing Matrix */}
        {routingDraft && (
          <section className="forge-surface rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                Role Routing Matrix
              </h2>
              <button
                type="button"
                onClick={() => void handleSaveRouting()}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F]"
              >
                <Save className="h-3.5 w-3.5" />
                Save Routing
              </button>
            </div>
            <div className="space-y-2">
              {routingDraft.routes.map((entry, idx) => (
                <div
                  key={entry.role}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-2.5 sm:grid-cols-4"
                >
                  <div className="flex items-center font-mono text-xs font-medium text-[var(--text-primary)]">
                    {entry.role}
                  </div>
                  <select
                    value={entry.engine}
                    onChange={(e) => {
                      const routes = routingDraft.routes.slice();
                      routes[idx] = { ...entry, engine: e.target.value as EngineId };
                      setRoutingDraft({ routes });
                    }}
                    className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1.5 font-mono text-[11px] text-[var(--text-primary)]"
                  >
                    {ENGINE_OPTIONS.map((eng) => (
                      <option key={eng} value={eng}>
                        {eng}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={entry.model}
                    onChange={(e) => {
                      const routes = routingDraft.routes.slice();
                      routes[idx] = { ...entry, model: e.target.value };
                      setRoutingDraft({ routes });
                    }}
                    className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1.5 font-mono text-[11px] text-[var(--text-primary)]"
                  />
                  <select
                    value={entry.effort}
                    onChange={(e) => {
                      const routes = routingDraft.routes.slice();
                      routes[idx] = {
                        ...entry,
                        effort: e.target.value as (typeof EFFORT_OPTIONS)[number],
                      };
                      setRoutingDraft({ routes });
                    }}
                    className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1.5 font-mono text-[11px] text-[var(--text-primary)]"
                  >
                    {EFFORT_OPTIONS.map((eff) => (
                      <option key={eff} value={eff}>
                        {eff}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. Deterministic Redline Shield Policy */}
        {redlineDraft && (
          <section className="forge-surface rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-redline)]">
                <ShieldAlert className="h-4 w-4" />
                Deterministic Redline Shield Rules
              </div>
              <button
                type="button"
                onClick={() => void handleSaveRedlines()}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--color-redline)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" />
                Save Redlines
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Path Patterns (one per line)
                <textarea
                  rows={6}
                  value={pathText}
                  onChange={(e) => setPathText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] p-3 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-redline)]"
                />
              </label>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                Diff Content Patterns (one per line)
                <textarea
                  rows={6}
                  value={contentText}
                  onChange={(e) => setContentText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] p-3 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-redline)]"
                />
              </label>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4 text-[11px] text-[var(--text-secondary)]">
              <label>
                Max Changed Files before Redline
                <input
                  type="number"
                  min={1}
                  value={redlineDraft.maxFiles}
                  onChange={(e) =>
                    setRedlineDraft({ ...redlineDraft, maxFiles: Number(e.target.value) || 1 })
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label>
                Max Changed Lines before Redline
                <input
                  type="number"
                  min={1}
                  value={redlineDraft.maxChangedLines}
                  onChange={(e) =>
                    setRedlineDraft({
                      ...redlineDraft,
                      maxChangedLines: Number(e.target.value) || 1,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
