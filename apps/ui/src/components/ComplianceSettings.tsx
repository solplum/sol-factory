import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  FolderGit2,
  Globe,
  KeyRound,
  Pencil,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import { SUPPORTED_LOCALES, localizeAuthMode, localizeRepoKind } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import {
  isTauriRuntime,
  keychainDeleteSecret,
  keychainHasSecret,
  keychainSetSecret,
} from '@/lib/tauri';
import { useFactoryStore } from '@/store/factoryStore';
import type { EngineId, RedlineConfig, Repo, RepoKind, RoleRoutingConfig } from '@/types';

const ENGINE_OPTIONS: EngineId[] = ['agy_acp', 'agy_headless', 'codex', 'claude', 'zcode'];
const EFFORT_OPTIONS = ['low', 'medium', 'high', 'xhigh'] as const;
const REPO_KINDS: RepoKind[] = ['web', 'fullstack', 'cli', 'library'];

export function ComplianceSettings() {
  const { locale, setLocale, t } = useI18n();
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

  const secretKeys = [
    { key: 'ANTHROPIC_API_KEY', label: t('settings.secret.anthropicLabel') },
    { key: 'OPENAI_API_KEY', label: t('settings.secret.openaiLabel') },
  ] as const;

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
      ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY'].map(
        async (k) => [k, await keychainHasSecret(k)] as const,
      ),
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
        title: t('toast.secretUpdated', { key }),
        detail: isTauriRuntime()
          ? t('toast.secretUpdatedKeychain')
          : t('toast.secretUpdatedMemory'),
      });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.secretSaveFailed', { key }),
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
      pushToast({ tone: 'info', title: t('toast.secretRemoved', { key }) });
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.secretDeleteFailed', { key }),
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
        title: t('toast.repoUpdateFailed'),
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
        title: t('toast.redlinesSaveFailed'),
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
        title: t('toast.routingSaveFailed'),
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-[1160px] space-y-6">
        <div>
          <h1 className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]">
            {t('settings.title')}
          </h1>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {t('settings.subtitle')}
          </p>
        </div>

        {/* 0. Interface Language Preference */}
        <section className="forge-surface flex flex-col gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Globe className="h-4 w-4 text-[var(--accent-primary)]" />
              {t('settings.languageHeading')}
              <span className="rounded-full bg-[var(--color-success)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--color-success)]">
                {t('settings.languageSyncedTray')}
              </span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
              {t('settings.languageDesc')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] p-1">
            {SUPPORTED_LOCALES.map((loc) => {
              const active = locale === loc;
              return (
                <button
                  key={loc}
                  type="button"
                  data-testid={`settings-locale-${loc}`}
                  onClick={() => void setLocale(loc)}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[#0B0C0F]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {loc === 'zh-CN' ? t('common.languageZh') : t('common.languageEn')}
                </button>
              );
            })}
          </div>
        </section>

        {/* 1. 4-Engine Compliance Table */}
        <section className="forge-surface overflow-hidden rounded-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />
              {t('settings.engineDiscovery', { count: health?.engines.length ?? 0 })}
            </div>
            {health && (
              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                {t('settings.daemonMeta', {
                  version: health.version,
                  blood: health.bloodVersion,
                  pid: health.pid,
                })}
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-white/[0.02] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.engine')}</th>
                  <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.binaryPath')}</th>
                  <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.version')}</th>
                  <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.authMode')}</th>
                  <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.nightShift')}</th>
                  <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.complianceNote')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {health?.engines.map((eng) => (
                  <tr key={eng.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                        {eng.available ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--color-redline)]" />
                        )}
                        <div>
                          <div className="whitespace-nowrap">{eng.label}</div>
                          <div className="font-mono text-[10px] text-[var(--text-muted)]">
                            {eng.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      {eng.binaryPath ?? t('common.notFound')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[10px] text-[var(--text-secondary)]">
                      {eng.version ?? t('common.none')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        {localizeAuthMode(locale, eng.authMode)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          eng.nightShiftAllowed
                            ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                            : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
                        }`}
                      >
                        {eng.nightShiftAllowed ? t('common.allowed') : t('common.blocked')}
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
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
              <FolderGit2 className="h-4 w-4 text-[var(--accent-primary)]" />
              {t('settings.reposHeading', { count: dashboard?.repos.length ?? 0 })}
            </div>
            <button
              type="button"
              onClick={() => setAddRepoOpen(true)}
              className="flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-[#0B0C0F]"
              style={{ backgroundColor: 'var(--accent-primary)' }}
            >
              <Plus className="h-3.5 w-3.5" />
              {t('map.addRepo')}
            </button>
          </div>
          <div className="space-y-2">
            {dashboard?.repos.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-xs text-[var(--text-muted)]">
                {t('settings.reposEmpty')}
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
                        {t('addRepo.name')}
                        <input
                          type="text"
                          value={repoDraft.name}
                          onChange={(e) => setRepoDraft({ ...repoDraft, name: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        />
                      </label>
                      <label>
                        {t('addRepo.kind')}
                        <select
                          value={repoDraft.repoKind}
                          onChange={(e) =>
                            setRepoDraft({ ...repoDraft, repoKind: e.target.value as RepoKind })
                          }
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          {REPO_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {localizeRepoKind(locale, k)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        {t('settings.repoTargetBranch')}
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
                      {t('settings.repoLocalPath')}
                      <input
                        type="text"
                        value={repoDraft.rootPath}
                        onChange={(e) => setRepoDraft({ ...repoDraft, rootPath: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                    </label>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <label>
                        {t('addRepo.devCommand')}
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
                        {t('addRepo.testCommand')}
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
                        {t('addRepo.lintCommand')}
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
                        <label className="flex items-center gap-1.5 font-mono">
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
                        <label className="flex items-center gap-1.5 font-mono">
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
                        <label className="flex items-center gap-1.5 font-mono">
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
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSaveRepoEdit()}
                          className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F]"
                        >
                          {t('common.saveChanges')}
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
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {repo.name}
                        </span>
                        <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--text-secondary)]">
                          {localizeRepoKind(locale, repo.repoKind)}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          {t('settings.repoBranchLabel', {
                            branch: repo.deliveryPolicy.targetBranch,
                          })}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--text-secondary)]">
                        {repo.rootPath}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 font-mono text-[10px] text-[var(--text-muted)]">
                        {repo.devCommand && <span>{t('settings.repoCmdDev', { cmd: repo.devCommand })}</span>}
                        {repo.testCommand && <span>{t('settings.repoCmdTest', { cmd: repo.testCommand })}</span>}
                        {repo.lintCommand && <span>{t('settings.repoCmdLint', { cmd: repo.lintCommand })}</span>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditRepo(repo)}
                        className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        {t('common.edit')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteRepo(repo.id)}
                        className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:border-[var(--color-redline)]/50 hover:text-[var(--color-redline)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t('common.remove')}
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
            {t('settings.keychainHeading')}
          </div>
          <p className="mb-4 text-[11px] text-[var(--text-muted)]">
            {t('settings.keychainDesc')}
          </p>

          <div className="space-y-3">
            {secretKeys.map(({ key, label }) => {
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
                        className={`whitespace-nowrap rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                          configured
                            ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                            : 'bg-white/8 text-[var(--text-muted)]'
                        }`}
                      >
                        {configured ? t('common.set') : t('common.notSet')}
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
                    placeholder={configured ? t('settings.secretRotatePlaceholder') : 'sk-…'}
                    className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!(keyDrafts[key] ?? '').trim()}
                      onClick={() => void handleSaveSecret(key)}
                      className="whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F] disabled:opacity-40"
                    >
                      {t('common.save')}
                    </button>
                    {configured && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteSecret(key)}
                        className="whitespace-nowrap rounded-lg border border-[var(--color-redline)]/40 px-2.5 py-1.5 text-xs text-[var(--color-redline)]"
                      >
                        {t('common.delete')}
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
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                {t('settings.routingHeading')}
              </h2>
              <button
                type="button"
                onClick={() => void handleSaveRouting()}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[#0B0C0F]"
              >
                <Save className="h-3.5 w-3.5" />
                {t('settings.saveRouting')}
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
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-redline)]">
                <ShieldAlert className="h-4 w-4" />
                {t('settings.redlinesHeading')}
              </div>
              <button
                type="button"
                onClick={() => void handleSaveRedlines()}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--color-redline)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Save className="h-3.5 w-3.5" />
                {t('settings.saveRedlines')}
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block text-[11px] text-[var(--text-secondary)]">
                {t('settings.pathPatterns')}
                <textarea
                  rows={6}
                  value={pathText}
                  onChange={(e) => setPathText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-terminal)] p-3 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-redline)]"
                />
              </label>
              <label className="block text-[11px] text-[var(--text-secondary)]">
                {t('settings.contentPatterns')}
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
                {t('settings.maxFiles')}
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
                {t('settings.maxLines')}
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
