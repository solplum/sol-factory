import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  FolderGit2,
  FolderOpen,
  Globe,
  KeyRound,
  Pencil,
  Plus,
  Save,
  ShieldAlert,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  SUPPORTED_LOCALES,
  localizeAuthMode,
  localizeEffort,
  localizeEngineComplianceNote,
  localizeEngineLabel,
  localizeError,
  localizeRepoKind,
  localizeRole,
  localizeWorkspaceKind,
} from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import {
  isTauriRuntime,
  keychainDeleteSecret,
  keychainHasSecret,
  keychainSetSecret,
  pickDirectory,
} from '@/lib/tauri';
import { useFactoryStore } from '@/store/factoryStore';
import { ProtectedBoundaryEditor } from '@/components/v2/ProtectedBoundaryEditor';
import { VerifierSkillBar } from '@/components/v2/CardAdvancedToggles';
import type {
  EngineId,
  ProtectedBoundaryConfig,
  RedlineConfig,
  Repo,
  RepoKind,
  RoleRoutingConfig,
} from '@/types';

const ENGINE_OPTIONS: EngineId[] = ['agy_acp', 'agy_headless', 'codex', 'claude', 'zcode'];
const EFFORT_OPTIONS = ['low', 'medium', 'high', 'xhigh'] as const;
const REPO_KINDS: RepoKind[] = ['web', 'fullstack', 'cli', 'library'];

type SettingsTab = 'general' | 'engines' | 'redlines';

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
  const verifierSkillByRepo = useFactoryStore((s) => s.verifierSkillByRepo);
  const updateProtectedBoundary = useFactoryStore((s) => s.updateProtectedBoundary);
  const bootstrapVerifierSkill = useFactoryStore((s) => s.bootstrapVerifierSkill);
  const auditVerifierSkill = useFactoryStore((s) => s.auditVerifierSkill);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [verifierBusyByRepo, setVerifierBusyByRepo] = useState<Record<string, boolean>>({});

  const secretKeys = [
    { key: 'ANTHROPIC_API_KEY', label: t('settings.secret.anthropicLabel') },
    { key: 'OPENAI_API_KEY', label: t('settings.secret.openaiLabel') },
  ] as const;

  const [hasKeys, setHasKeys] = useState<Record<string, boolean>>({});
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [editingRepoId, setEditingRepoId] = useState<string | null>(null);
  const [extraDirInput, setExtraDirInput] = useState('');
  const [repoDraft, setRepoDraft] = useState<{
    name: string;
    rootPath: string;
    repoKind: RepoKind;
    extraDirs: string[];
    devCommand: string;
    testCommand: string;
    lintCommand: string;
    targetBranch: string;
    autoCommit: boolean;
    autoPush: boolean;
    openPr: boolean;
    protectedBoundary: ProtectedBoundaryConfig;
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
        detail: localizeError(locale, err),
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
        detail: localizeError(locale, err),
      });
    }
  };

  const startEditRepo = (repo: Repo) => {
    setEditingRepoId(repo.id);
    setExtraDirInput('');
    setRepoDraft({
      name: repo.name,
      rootPath: repo.rootPath,
      repoKind: repo.repoKind,
      extraDirs: [...(repo.extraDirs ?? [])],
      devCommand: repo.devCommand ?? '',
      testCommand: repo.testCommand ?? '',
      lintCommand: repo.lintCommand ?? '',
      targetBranch: repo.deliveryPolicy.targetBranch,
      autoCommit: repo.deliveryPolicy.autoCommit,
      autoPush: repo.deliveryPolicy.autoPush,
      openPr: repo.deliveryPolicy.openPr,
      protectedBoundary: repo.protectedBoundary ?? {
        protectedPaths: [],
        onlineCompatRequired: false,
      },
    });
  };

  const addExtraDirToDraft = (dir: string) => {
    const clean = dir.trim();
    if (!clean || !repoDraft) return;
    if (repoDraft.extraDirs.includes(clean)) return;
    setRepoDraft({ ...repoDraft, extraDirs: [...repoDraft.extraDirs, clean] });
  };

  const handlePickExtraDir = async () => {
    try {
      const picked = await pickDirectory({ title: t('addRepo.extraDirs') });
      if (picked) addExtraDirToDraft(picked);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.pickFolderFailed'),
        detail: localizeError(locale, err),
      });
    }
  };

  const handleSaveRepoEdit = async () => {
    if (!editingRepoId || !repoDraft) return;
    try {
      await updateRepo(editingRepoId, {
        name: repoDraft.name.trim(),
        rootPath: repoDraft.rootPath.trim(),
        repoKind: repoDraft.repoKind,
        extraDirs: repoDraft.extraDirs,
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
      await updateProtectedBoundary(editingRepoId, {
        protectedPaths: repoDraft.protectedBoundary.protectedPaths
          .map((p) => p.trim())
          .filter(Boolean),
        onlineCompatRequired: repoDraft.protectedBoundary.onlineCompatRequired,
      });
      setEditingRepoId(null);
      setRepoDraft(null);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.repoUpdateFailed'),
        detail: localizeError(locale, err),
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
        detail: localizeError(locale, err),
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
        detail: localizeError(locale, err),
      });
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'general', label: t('settings.tab.general') },
    { id: 'engines', label: t('settings.tab.engines') },
    { id: 'redlines', label: t('settings.tab.redlines') },
  ];

  return (
    <div className="h-full overflow-y-auto px-6 py-6">
      <div className="mx-auto max-w-[1160px] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[20px] font-semibold tracking-tight text-[var(--text-primary)]">
              {t('settings.title')}
            </h1>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {t('settings.subtitle')}
            </p>
          </div>

          <div
            role="tablist"
            className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-1"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`settings-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'general' && (
          <div className="space-y-6">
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
              <div className="flex shrink-0 items-center gap-1 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-1">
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
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {loc === 'zh-CN' ? t('common.languageZh') : t('common.languageEn')}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="forge-surface rounded-2xl p-5">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <FolderGit2 className="h-4 w-4 text-[var(--accent-primary)]" />
                  {t('settings.reposHeading', { count: dashboard?.repos.length ?? 0 })}
                </div>
                <button
                  type="button"
                  onClick={() => setAddRepoOpen(true)}
                  className="flex items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('map.addProject')}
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
                        className="space-y-3 rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--bg-surface-subtle)] p-4 text-[11px] text-[var(--text-secondary)]"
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

                        <div>
                          <div className="mb-1 text-[11px] text-[var(--text-secondary)]">
                            {t('addRepo.extraDirs')}
                          </div>
                          {repoDraft.extraDirs.length > 0 && (
                            <div className="mb-2 flex flex-wrap gap-1.5">
                              {repoDraft.extraDirs.map((dir) => (
                                <span
                                  key={dir}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1 font-mono text-[10px] text-[var(--text-primary)]"
                                >
                                  <span>{dir}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRepoDraft({
                                        ...repoDraft,
                                        extraDirs: repoDraft.extraDirs.filter((d) => d !== dir),
                                      })
                                    }
                                    aria-label={t('common.remove')}
                                    className="text-[var(--text-muted)] hover:text-[var(--color-redline)]"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={extraDirInput}
                              onChange={(e) => setExtraDirInput(e.target.value)}
                              placeholder={t('addRepo.extraDirPlaceholder')}
                              className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                addExtraDirToDraft(extraDirInput);
                                setExtraDirInput('');
                              }}
                              className="whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                            >
                              {t('addRepo.addExtraDir')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePickExtraDir()}
                              className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              {t('addRepo.chooseFolder')}
                            </button>
                          </div>
                        </div>

                        <ProtectedBoundaryEditor
                          value={repoDraft.protectedBoundary}
                          onChange={(next) =>
                            setRepoDraft({ ...repoDraft, protectedBoundary: next })
                          }
                          compact
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex flex-wrap items-center gap-4">
                            <label className="flex items-center gap-1.5 text-xs">
                              <input
                                type="checkbox"
                                checked={repoDraft.autoCommit}
                                onChange={(e) =>
                                  setRepoDraft({ ...repoDraft, autoCommit: e.target.checked })
                                }
                                className="accent-[var(--accent-primary)]"
                              />
                              {t('settings.delivery.autoCommit')}
                            </label>
                            <label className="flex items-center gap-1.5 text-xs">
                              <input
                                type="checkbox"
                                checked={repoDraft.autoPush}
                                onChange={(e) =>
                                  setRepoDraft({ ...repoDraft, autoPush: e.target.checked })
                                }
                                className="accent-[var(--accent-primary)]"
                              />
                              {t('settings.delivery.autoPush')}
                            </label>
                            <label className="flex items-center gap-1.5 text-xs">
                              <input
                                type="checkbox"
                                checked={repoDraft.openPr}
                                onChange={(e) =>
                                  setRepoDraft({ ...repoDraft, openPr: e.target.checked })
                                }
                                className="accent-[var(--accent-primary)]"
                              />
                              {t('settings.delivery.openPr')}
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
                              className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
                            >
                              {t('common.saveChanges')}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        key={repo.id}
                        className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-4 py-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-[var(--text-primary)]">
                                {repo.name}
                              </span>
                              <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                                {localizeWorkspaceKind(locale, repo.workspaceKind)}
                              </span>
                              <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[9px] uppercase text-[var(--text-secondary)]">
                                {localizeRepoKind(locale, repo.repoKind)}
                              </span>
                              <span className="font-mono text-[10px] text-[var(--text-muted)]">
                                {t('settings.repoBranchLabel', {
                                  branch: repo.deliveryPolicy.targetBranch,
                                })}
                              </span>
                              {(repo.extraDirs?.length ?? 0) > 0 && (
                                <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                                  {t('settings.repoExtraDirsCount', {
                                    count: repo.extraDirs!.length,
                                  })}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--text-secondary)]">
                              {repo.rootPath}
                            </div>
                            <div className="mt-1 flex flex-wrap gap-3 font-mono text-[10px] text-[var(--text-muted)]">
                              {repo.devCommand && (
                                <span>{t('settings.repoCmdDev', { cmd: repo.devCommand })}</span>
                              )}
                              {repo.testCommand && (
                                <span>{t('settings.repoCmdTest', { cmd: repo.testCommand })}</span>
                              )}
                              {repo.lintCommand && (
                                <span>{t('settings.repoCmdLint', { cmd: repo.lintCommand })}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => startEditRepo(repo)}
                              className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {t('common.edit')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteRepo(repo.id)}
                              className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-muted)] hover:border-[var(--color-redline)]/50 hover:text-[var(--color-redline)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {t('common.remove')}
                            </button>
                          </div>
                        </div>

                        <VerifierSkillBar
                          status={verifierSkillByRepo[repo.id] ?? null}
                          busy={Boolean(verifierBusyByRepo[repo.id])}
                          compact
                          onBootstrap={async () => {
                            setVerifierBusyByRepo((prev) => ({ ...prev, [repo.id]: true }));
                            try {
                              await bootstrapVerifierSkill(repo.id, repo.name);
                            } finally {
                              setVerifierBusyByRepo((prev) => ({ ...prev, [repo.id]: false }));
                            }
                          }}
                          onAudit={async () => {
                            setVerifierBusyByRepo((prev) => ({ ...prev, [repo.id]: true }));
                            try {
                              await auditVerifierSkill(repo.id);
                            } finally {
                              setVerifierBusyByRepo((prev) => ({ ...prev, [repo.id]: false }));
                            }
                          }}
                        />
                      </div>
                    ),
                  )
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'engines' && (
          <div className="space-y-6">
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
                  <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                    <tr>
                      <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.engine')}</th>
                      <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.binaryPath')}</th>
                      <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.version')}</th>
                      <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.authMode')}</th>
                      <th className="whitespace-nowrap px-4 py-2.5">{t('settings.col.nightShift')}</th>
                      <th className="whitespace-nowrap px-4 py-2.5">
                        {t('settings.col.complianceNote')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {health?.engines.map((eng) => (
                      <tr key={eng.id} className="hover:bg-[var(--bg-surface-subtle)]/60">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                            {eng.available ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-[var(--color-redline)]" />
                            )}
                            <div>
                              <div className="whitespace-nowrap">
                                {localizeEngineLabel(locale, eng)}
                              </div>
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
                          <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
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
                          {localizeEngineComplianceNote(locale, eng, eng.complianceCode)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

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
                      className="flex flex-col gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 sm:flex-row sm:items-center"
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
                                : 'bg-[var(--bg-pill)] text-[var(--text-muted)]'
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
                          className="whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-40"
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
          </div>
        )}

        {activeTab === 'redlines' && (
          <div className="space-y-6">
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
                      className="mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-3 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-redline)]"
                    />
                  </label>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    {t('settings.contentPatterns')}
                    <textarea
                      rows={6}
                      value={contentText}
                      onChange={(e) => setContentText(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-3 font-mono text-[11px] text-[var(--text-primary)] outline-none focus:border-[var(--color-redline)]"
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
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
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
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </label>
                </div>
              </section>
            )}

            {routingDraft && (
              <section className="forge-surface rounded-2xl p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('settings.routingHeading')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleSaveRouting()}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {t('settings.saveRouting')}
                  </button>
                </div>
                <div className="space-y-2">
                  {routingDraft.routes.map((entry, idx) => (
                    <div
                      key={entry.role}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-2.5 sm:grid-cols-4"
                    >
                      <div className="flex items-center text-xs font-medium text-[var(--text-primary)]">
                        {localizeRole(locale, entry.role)}
                      </div>
                      <select
                        value={entry.engine}
                        onChange={(e) => {
                          const routes = routingDraft.routes.slice();
                          routes[idx] = { ...entry, engine: e.target.value as EngineId };
                          setRoutingDraft({ routes });
                        }}
                        className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1.5 text-[11px] text-[var(--text-primary)]"
                      >
                        {ENGINE_OPTIONS.map((eng) => (
                          <option key={eng} value={eng}>
                            {localizeEngineLabel(locale, eng)}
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
                        className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1.5 text-[11px] text-[var(--text-primary)]"
                      >
                        {EFFORT_OPTIONS.map((eff) => (
                          <option key={eff} value={eff}>
                            {localizeEffort(locale, eff)}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
