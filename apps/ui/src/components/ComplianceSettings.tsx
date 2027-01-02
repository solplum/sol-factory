import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  FolderGit2,
  FolderOpen,
  Globe,
  KeyRound,
  Loader2,
  Network,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldAlert,
  SlidersHorizontal,
  Terminal,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  SUPPORTED_LOCALES,
  localizeEffort,
  localizeEngineLabel,
  localizeError,
  localizeRepoKind,
  localizeRole,
  localizeWorkspaceKind,
} from '@/i18n';
import {
  localizeAuthProbeStatus,
  localizeCapabilityTier,
  localizeClaudeChannelSource,
  localizeProxyMode,
  localizeTaskSpecialty,
  localizeVerifierDriftKind,
  localizeVerifierStorageScope,
} from '@/i18n/semantic';
import { useI18n } from '@/i18n/useI18n';
import { ConfirmSlot, PILL_SPRING } from '@/lib/motion';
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
  CapabilityTier,
  EngineId,
  EngineStatus,
  ProtectedBoundaryConfig,
  ProxyMode,
  RedlineConfig,
  Repo,
  RepoKind,
  RoleRoutingConfig,
  SpecialtyPreference,
  TaskSpecialty,
  TierPoolMember,
} from '@/types';

const ENGINE_OPTIONS: EngineId[] = ['agy_acp', 'agy_headless', 'codex', 'claude', 'zcode'];
const EFFORT_OPTIONS = ['low', 'medium', 'high', 'xhigh'] as const;
const REPO_KINDS: RepoKind[] = ['web', 'fullstack', 'cli', 'library'];
const PROXY_MODES: ProxyMode[] = ['auto_system', 'manual', 'direct'];
const CAPABILITY_TIERS: CapabilityTier[] = ['t1_flagship', 't2_workhorse', 't3_fast'];
const DEFAULT_SPECIALTIES: Array<{ specialty: TaskSpecialty; tier: CapabilityTier }> = [
  { specialty: 'long_horizon_debug', tier: 't1_flagship' },
  { specialty: 'modeling_algo', tier: 't1_flagship' },
  { specialty: 'ui_clean', tier: 't2_workhorse' },
  { specialty: 'mechanical_verify', tier: 't3_fast' },
];

type SettingsTab = 'general' | 'engines' | 'redlines';

function cliLoginKeyForEngine(id: EngineId): 'agy' | 'codex' | 'claude' | null {
  if (id === 'agy_acp' || id === 'agy_headless') return 'agy';
  if (id === 'codex') return 'codex';
  if (id === 'claude') return 'claude';
  return null;
}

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
  const setThemeStudioOpen = useFactoryStore((s) => s.setThemeStudioOpen);
  const toggleThemeMode = useFactoryStore((s) => s.toggleThemeMode);
  const themeMode = useFactoryStore((s) => s.activeTheme.mode);
  const nightShiftActive = useFactoryStore((s) => s.nightShiftActive);
  const toggleNightShift = useFactoryStore((s) => s.toggleNightShift);
  const updateRepo = useFactoryStore((s) => s.updateRepo);
  const deleteRepo = useFactoryStore((s) => s.deleteRepo);
  const verifierSkillByRepo = useFactoryStore((s) => s.verifierSkillByRepo);
  const verifierDriftByRepo = useFactoryStore((s) => s.verifierDriftByRepo);
  const updateProtectedBoundary = useFactoryStore((s) => s.updateProtectedBoundary);
  const bootstrapVerifierSkill = useFactoryStore((s) => s.bootstrapVerifierSkill);
  const auditVerifierSkill = useFactoryStore((s) => s.auditVerifierSkill);
  const exportVerifierSkill = useFactoryStore((s) => s.exportVerifierSkill);
  const classifyVerifierDrift = useFactoryStore((s) => s.classifyVerifierDrift);
  const tierPools = useFactoryStore((s) => s.tierPools);
  const specialtyPreferences = useFactoryStore((s) => s.specialtyPreferences);
  const proxyConfig = useFactoryStore((s) => s.proxyConfig);
  const modelsRefreshing = useFactoryStore((s) => s.modelsRefreshing);
  const probingAuth = useFactoryStore((s) => s.probingAuth);
  const refreshEngineModels = useFactoryStore((s) => s.refreshEngineModels);
  const probeEngineAuth = useFactoryStore((s) => s.probeEngineAuth);
  const saveSpecialtyRouting = useFactoryStore((s) => s.saveSpecialtyRouting);
  const saveClaudeChannelTier = useFactoryStore((s) => s.saveClaudeChannelTier);
  const saveProxyConfig = useFactoryStore((s) => s.saveProxyConfig);
  const launchEngineCliLogin = useFactoryStore((s) => s.launchEngineCliLogin);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [verifierBusyByRepo, setVerifierBusyByRepo] = useState<Record<string, boolean>>({});
  const [exportBusyByRepo, setExportBusyByRepo] = useState<Record<string, boolean>>({});
  const [driftBusyByRepo, setDriftBusyByRepo] = useState<Record<string, boolean>>({});
  const [specialtyOpen, setSpecialtyOpen] = useState(false);
  const [apiKeysOpen, setApiKeysOpen] = useState(false);
  const [savingSpecialty, setSavingSpecialty] = useState(false);
  const [savingProxy, setSavingProxy] = useState(false);
  const [savedKey, setSavedKey] = useState<'proxy' | 'redlines' | 'routing' | null>(null);
  const [proxyModeDraft, setProxyModeDraft] = useState<ProxyMode>('auto_system');
  const [manualHttpProxy, setManualHttpProxy] = useState('');
  const [manualHttpsProxy, setManualHttpsProxy] = useState('');
  const [manualAllProxy, setManualAllProxy] = useState('');
  const [noProxyDraft, setNoProxyDraft] = useState('127.0.0.1,localhost');
  const [specialtyDraft, setSpecialtyDraft] = useState<SpecialtyPreference[]>(() =>
    DEFAULT_SPECIALTIES.map((s) => ({
      specialty: s.specialty,
      preferredEngine: null,
      preferredModel: null,
      preferredEffort: null,
      tier: s.tier,
    })),
  );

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

  const effectiveProxy = proxyConfig ?? health?.proxy ?? null;
  const effectiveTierPools = tierPools ?? health?.tierPools ?? null;

  useEffect(() => {
    if (effectiveProxy) {
      setProxyModeDraft(effectiveProxy.mode);
      setManualHttpProxy(effectiveProxy.manualHttpProxy ?? '');
      setManualHttpsProxy(effectiveProxy.manualHttpsProxy ?? '');
      setManualAllProxy(effectiveProxy.manualAllProxy ?? '');
      setNoProxyDraft(effectiveProxy.noProxy || '127.0.0.1,localhost');
    }
  }, [effectiveProxy]);

  useEffect(() => {
    if (specialtyPreferences.length > 0) {
      const bySpec = new Map(specialtyPreferences.map((p) => [p.specialty, p]));
      setSpecialtyDraft(
        DEFAULT_SPECIALTIES.map((def) => {
          const existing = bySpec.get(def.specialty);
          return (
            existing ?? {
              specialty: def.specialty,
              preferredEngine: null,
              preferredModel: null,
              preferredEffort: null,
              tier: def.tier,
            }
          );
        }),
      );
    }
  }, [specialtyPreferences]);

  const coreCliStatuses = useMemo(() => {
    const engines = health?.engines ?? [];
    const seen = new Set<string>();
    const list: Array<{ cliKey: 'agy' | 'codex' | 'claude'; engine: EngineStatus }> = [];
    for (const eng of engines) {
      const cliKey = cliLoginKeyForEngine(eng.id);
      if (!cliKey || seen.has(cliKey)) continue;
      seen.add(cliKey);
      list.push({ cliKey, engine: eng });
    }
    return list;
  }, [health?.engines]);

  const claudeEngine = useMemo(
    () => (health?.engines ?? []).find((e) => e.id === 'claude') ?? null,
    [health?.engines],
  );

  const flashSaved = (key: 'proxy' | 'redlines' | 'routing') => {
    setSavedKey(key);
    window.setTimeout(() => {
      setSavedKey((cur) => (cur === key ? null : cur));
    }, 1200);
  };

  const handleSaveProxy = async () => {
    setSavingProxy(true);
    try {
      await saveProxyConfig({
        mode: proxyModeDraft,
        manualHttpProxy: manualHttpProxy.trim() || null,
        manualHttpsProxy: manualHttpsProxy.trim() || null,
        manualAllProxy: manualAllProxy.trim() || null,
        noProxy: noProxyDraft.trim() || '127.0.0.1,localhost',
      });
      flashSaved('proxy');
    } finally {
      setSavingProxy(false);
    }
  };

  const handleSaveSpecialty = async () => {
    setSavingSpecialty(true);
    try {
      await saveSpecialtyRouting(specialtyDraft);
    } finally {
      setSavingSpecialty(false);
    }
  };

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
      flashSaved('redlines');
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
      flashSaved('routing');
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
    <div className="h-full overflow-y-auto px-6 py-7 lg:px-9">
      <div className="mx-auto max-w-[1060px] space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            {t('settings.title')}
          </h1>

          <div
            role="tablist"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-1"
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
                  className={`relative whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'font-semibold text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="settings-main-tab-pill"
                      transition={PILL_SPRING}
                      className="absolute inset-0 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {activeTab === 'general' && (
          <div className="flex flex-col">
            <section className="grid grid-cols-1 items-start gap-4 pb-6 md:grid-cols-[minmax(200px,3fr)_minmax(0,7fr)] md:gap-7">
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-[var(--text-muted)]" />
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {t('settings.languageHeading')}
                </h2>
              </div>
              <div className="forge-surface flex flex-wrap items-center justify-start gap-3 rounded-xl px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5">
                  {SUPPORTED_LOCALES.map((loc) => {
                    const active = locale === loc;
                    return (
                      <button
                        key={loc}
                        type="button"
                        data-testid={`settings-locale-${loc}`}
                        onClick={() => void setLocale(loc)}
                        className={`relative whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'font-semibold text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="settings-locale-pill"
                            transition={PILL_SPRING}
                            className="absolute inset-0 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] shadow-xs"
                          />
                        )}
                        <span className="relative z-10">
                          {loc === 'zh-CN' ? t('common.languageZh') : t('common.languageEn')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 items-start gap-4 border-t border-[var(--border-subtle)] py-6 md:grid-cols-[minmax(200px,3fr)_minmax(0,7fr)] md:gap-7">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-[var(--text-muted)]" />
                <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {t('settings.appearanceHeading')}
                </h2>
              </div>
              <div className="forge-surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5">
                  <button
                    type="button"
                    data-testid="settings-theme-dark"
                    onClick={() => void toggleThemeMode('dark')}
                    className={`relative whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      themeMode === 'dark'
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {themeMode === 'dark' && (
                      <motion.span
                        layoutId="settings-theme-pill"
                        transition={PILL_SPRING}
                        className="absolute inset-0 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{t('settings.themeDark')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="settings-theme-light"
                    onClick={() => void toggleThemeMode('light')}
                    className={`relative whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      themeMode === 'light'
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {themeMode === 'light' && (
                      <motion.span
                        layoutId="settings-theme-pill"
                        transition={PILL_SPRING}
                        className="absolute inset-0 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{t('settings.themeLight')}</span>
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="settings-open-theme-studio-btn"
                  onClick={() => setThemeStudioOpen(true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span>{t('settings.openThemeStudio')}</span>
                </button>
              </div>
            </section>

            <section className="grid grid-cols-1 items-start gap-4 border-t border-[var(--border-subtle)] py-6 md:grid-cols-[minmax(200px,3fr)_minmax(0,7fr)] md:gap-7">
              <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                {t('settings.sleepGuardHeading')}
              </h2>
              <div className="forge-surface flex flex-wrap items-center justify-start gap-3 rounded-xl px-4 py-3.5">
                <div className="flex flex-wrap items-center gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-sidebar)] p-0.5">
                  <button
                    type="button"
                    data-testid="settings-sleep-off"
                    onClick={() => {
                      if (nightShiftActive) void toggleNightShift();
                    }}
                    className={`relative whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      !nightShiftActive
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {!nightShiftActive && (
                      <motion.span
                        layoutId="settings-sleep-pill"
                        transition={PILL_SPRING}
                        className="absolute inset-0 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{t('settings.sleepOff')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="settings-sleep-on"
                    onClick={() => {
                      if (!nightShiftActive) void toggleNightShift();
                    }}
                    className={`relative whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      nightShiftActive
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {nightShiftActive && (
                      <motion.span
                        layoutId="settings-sleep-pill"
                        transition={PILL_SPRING}
                        className="absolute inset-0 rounded-md border border-[var(--border-card)] bg-[var(--bg-card)] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{t('settings.sleepOn')}</span>
                  </button>
                </div>
              </div>
            </section>

            <section className="grid grid-cols-1 items-start gap-4 border-t border-[var(--border-subtle)] py-6 md:grid-cols-[minmax(200px,3fr)_minmax(0,7fr)] md:gap-7">
              <div className="flex flex-col items-start gap-3">
                <div className="flex items-center gap-2">
                  <FolderGit2 className="h-4 w-4 text-[var(--text-muted)]" />
                  <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {t('settings.reposHeading', { count: dashboard?.repos.length ?? 0 })}
                  </h2>
                </div>
                <button
                  type="button"
                  data-testid="settings-add-repo-btn"
                  onClick={() => setAddRepoOpen(true)}
                  className="btn-mono-primary flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t('map.addProject')}
                </button>
              </div>
              <div className="space-y-3">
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
                              className="btn-mono-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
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

                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              data-testid={`verifier-scope-badge-${repo.id}`}
                              title={
                                repo.verifierStorageScope === 'repo_interop'
                                  ? t('v4.settings.verifierScopeRepoTooltip')
                                  : t('v4.settings.verifierScopeFactoryTooltip')
                              }
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                repo.verifierStorageScope === 'repo_interop'
                                  ? 'bg-[var(--color-link)]/15 text-[var(--color-link)]'
                                  : 'bg-[var(--bg-pill)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {localizeVerifierStorageScope(locale, repo.verifierStorageScope)}
                            </span>
                            {(repo.stackFingerprint ?? []).map((tag) => (
                              <span
                                key={tag}
                                className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--text-muted)]"
                              >
                                {tag}
                              </span>
                            ))}
                            {verifierDriftByRepo[repo.id] && (
                              <span
                                data-testid={`verifier-drift-result-${repo.id}`}
                                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  verifierDriftByRepo[repo.id].driftKind === 'clean'
                                    ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                                    : verifierDriftByRepo[repo.id].driftKind === 'product_regression'
                                      ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                                      : 'bg-[var(--color-warning)]/15 text-[var(--color-warning)]'
                                }`}
                              >
                                {localizeVerifierDriftKind(
                                  locale,
                                  verifierDriftByRepo[repo.id].driftKind,
                                )}
                              </span>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {(repo.verifierStorageScope ?? 'factory_private') ===
                              'factory_private' && (
                              <button
                                type="button"
                                data-testid={`verifier-export-btn-${repo.id}`}
                                disabled={Boolean(exportBusyByRepo[repo.id])}
                                onClick={async () => {
                                  setExportBusyByRepo((prev) => ({ ...prev, [repo.id]: true }));
                                  try {
                                    await exportVerifierSkill(repo.id);
                                  } finally {
                                    setExportBusyByRepo((prev) => ({ ...prev, [repo.id]: false }));
                                  }
                                }}
                                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-45"
                              >
                                {exportBusyByRepo[repo.id] ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Upload className="h-3 w-3" />
                                )}
                                <span>
                                  {exportBusyByRepo[repo.id]
                                    ? t('v4.settings.verifierExporting')
                                    : t('v4.settings.verifierExportBtn')}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              data-testid={`verifier-drift-btn-${repo.id}`}
                              disabled={Boolean(driftBusyByRepo[repo.id])}
                              onClick={async () => {
                                setDriftBusyByRepo((prev) => ({ ...prev, [repo.id]: true }));
                                try {
                                  await classifyVerifierDrift(repo.id);
                                } finally {
                                  setDriftBusyByRepo((prev) => ({ ...prev, [repo.id]: false }));
                                }
                              }}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45"
                            >
                              {driftBusyByRepo[repo.id] ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Activity className="h-3 w-3" />
                              )}
                              <span>
                                {driftBusyByRepo[repo.id]
                                  ? t('v4.settings.verifierCheckingDrift')
                                  : t('v4.settings.verifierDriftBtn')}
                              </span>
                            </button>
                          </div>
                        </div>

                        {verifierDriftByRepo[repo.id] && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                            <div>{verifierDriftByRepo[repo.id].summary}</div>
                            {verifierDriftByRepo[repo.id].recommendedAction && (
                              <div className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                                {t('v4.settings.verifierDriftAction', {
                                  action: verifierDriftByRepo[repo.id].recommendedAction,
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ),
                  )
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'engines' && (
          <div className="space-y-5">
            <section className="forge-surface rounded-2xl p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('v4.settings.tierSectionHeading')}
                  </span>
                  {effectiveTierPools?.singleEngineMode && (
                    <span className="rounded-full bg-[var(--color-warning)]/15 px-2 py-0.5 text-[10px] font-medium text-[var(--color-warning)]">
                      {t('v4.settings.singleEngineNotice', {
                        count: effectiveTierPools.activeEngineCount,
                      })}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="engines-refresh-models-btn"
                    disabled={modelsRefreshing}
                    onClick={() => void refreshEngineModels()}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)] disabled:opacity-45"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${modelsRefreshing ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {modelsRefreshing
                        ? t('v4.settings.refreshingModels')
                        : t('v4.settings.refreshModelsBtn')}
                    </span>
                  </button>
                  <button
                    type="button"
                    data-testid="engines-probe-auth-btn"
                    disabled={probingAuth}
                    onClick={() => void probeEngineAuth()}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)] disabled:opacity-45"
                  >
                    {probingAuth ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Activity className="h-3 w-3 text-[var(--accent-primary)]" />
                    )}
                    <span>
                      {probingAuth
                        ? t('v4.settings.probingAuth')
                        : t('v4.settings.probeAuthBtn')}
                    </span>
                  </button>
                </div>
              </div>

              <div
                data-testid="tier-cards-grid"
                className="grid grid-cols-1 gap-3 md:grid-cols-3"
              >
                {(
                  [
                    {
                      tier: 't1_flagship' as CapabilityTier,
                      tags: t('v4.settings.tierTags.t1'),
                      members: effectiveTierPools?.t1Flagship ?? [],
                    },
                    {
                      tier: 't2_workhorse' as CapabilityTier,
                      tags: t('v4.settings.tierTags.t2'),
                      members: effectiveTierPools?.t2Workhorse ?? [],
                    },
                    {
                      tier: 't3_fast' as CapabilityTier,
                      tags: t('v4.settings.tierTags.t3'),
                      members: effectiveTierPools?.t3Fast ?? [],
                    },
                  ] as Array<{
                    tier: CapabilityTier;
                    tags: string;
                    members: TierPoolMember[];
                  }>
                ).map(({ tier, tags, members }) => (
                  <div
                    key={tier}
                    data-testid={`tier-card-${tier}`}
                    className="flex flex-col rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {localizeCapabilityTier(locale, tier)}
                      </span>
                      <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                        {members.filter((m) => m.available).length} / {members.length}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">{tags}</p>

                    <div className="mt-3 space-y-1.5">
                      {members.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[var(--border-subtle)] px-2.5 py-2 text-[11px] text-[var(--text-muted)]">
                          {t('v4.settings.tierEmpty')}
                        </div>
                      ) : (
                        members.map((m) => (
                          <div
                            key={`${m.engine}-${m.model}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {m.available ? (
                                  <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--color-success)]" />
                                ) : (
                                  <XCircle className="h-3 w-3 shrink-0 text-[var(--color-redline)]" />
                                )}
                                <span className="truncate font-medium text-[var(--text-primary)]">
                                  {m.displayName}
                                </span>
                              </div>
                              <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--text-muted)]">
                                {localizeEffort(locale, m.effort)}
                                {m.channelLabel ? ` · ${m.channelLabel}` : ''}
                              </div>
                            </div>
                            {m.primary && (
                              <span className="shrink-0 rounded-full bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--accent-primary)]">
                                {t('v4.settings.primaryMemberBadge')}
                              </span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {coreCliStatuses.length > 0 && (
                <div
                  data-testid="engines-auth-strip"
                  className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-4"
                >
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('v4.settings.authStatusHeading')}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {coreCliStatuses.map(({ cliKey, engine }) => {
                      const probeStatus =
                        engine.authProbeStatus ??
                        (engine.authMode === 'missing'
                          ? 'unauthenticated'
                          : engine.authMode === 'api_key'
                            ? 'api_key'
                            : 'authenticated');
                      const unauth =
                        probeStatus === 'unauthenticated' || engine.authMode === 'missing';
                      return (
                        <div
                          key={cliKey}
                          data-testid={`engine-auth-card-${cliKey}`}
                          className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[var(--text-primary)]">
                                {localizeEngineLabel(locale, engine)}
                              </span>
                              <span
                                className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                  probeStatus === 'authenticated' || probeStatus === 'api_key'
                                    ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                                    : unauth
                                      ? 'bg-[var(--color-redline)]/15 text-[var(--color-redline)]'
                                      : 'bg-[var(--bg-pill)] text-[var(--text-muted)]'
                                }`}
                              >
                                {localizeAuthProbeStatus(locale, probeStatus)}
                              </span>
                            </div>

                            {engine.channelInfo && (
                              <div
                                data-testid={`engine-channel-info-${cliKey}`}
                                className="flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--text-secondary)]"
                              >
                                <span className="rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-medium">
                                  {localizeClaudeChannelSource(locale, engine.channelInfo.source)}
                                </span>
                                {engine.channelInfo.effectiveModel && (
                                  <span className="font-mono text-[var(--text-muted)]">
                                    {engine.channelInfo.effectiveModel}
                                  </span>
                                )}
                                <span className="rounded bg-[var(--accent-primary)]/12 px-1.5 py-0.5 font-medium text-[var(--accent-primary)]">
                                  {localizeCapabilityTier(locale, engine.channelInfo.effectiveTier)}
                                </span>
                              </div>
                            )}
                          </div>

                          {unauth && (
                            <button
                              type="button"
                              data-testid={`engine-login-btn-${cliKey}`}
                              onClick={() => void launchEngineCliLogin(cliKey)}
                              className="btn-mono-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-semibold"
                            >
                              <Terminal className="h-3.5 w-3.5" />
                              <span>{t('v4.settings.loginTerminalBtn')}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <section
              data-testid="proxy-settings-card"
              className="forge-surface rounded-2xl p-5"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <Network className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span>{t('v4.settings.proxyHeading')}</span>
                </div>
                <button
                  type="button"
                  data-testid="proxy-save-btn"
                  disabled={savingProxy}
                  onClick={() => void handleSaveProxy()}
                  className="btn-mono-primary inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                >
                  {savedKey === 'proxy' ? <ConfirmSlot active /> : <Save className="h-3.5 w-3.5" />}
                  <span>{t('v4.settings.proxySaveBtn')}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {PROXY_MODES.map((mode) => {
                  const active = proxyModeDraft === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      data-testid={`proxy-mode-${mode}`}
                      onClick={() => setProxyModeDraft(mode)}
                      className={`relative whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-transparent text-[var(--accent-primary)]'
                          : 'border-[var(--border-card)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="settings-proxy-mode-pill"
                          transition={PILL_SPRING}
                          className="absolute inset-0 rounded-lg border border-[var(--accent-primary)] bg-[var(--accent-primary)]/15"
                        />
                      )}
                      <span className="relative z-10">{localizeProxyMode(locale, mode)}</span>
                    </button>
                  );
                })}
              </div>

              {proxyModeDraft === 'auto_system' && (
                <div className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                  {effectiveProxy?.detectedFromSystem &&
                  (effectiveProxy.httpProxy ||
                    effectiveProxy.httpsProxy ||
                    effectiveProxy.allProxy) ? (
                    <div className="space-y-1">
                      <div className="font-medium text-[var(--color-success)]">
                        {t('v4.settings.proxyDetectedSystem')}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">
                        {[
                          effectiveProxy.httpProxy,
                          effectiveProxy.httpsProxy,
                          effectiveProxy.allProxy,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </div>
                  ) : (
                    <span>{t('v4.settings.proxyNoneDetected')}</span>
                  )}
                </div>
              )}

              {proxyModeDraft === 'manual' && (
                <div className="mt-3 grid grid-cols-1 gap-2.5 text-[11px] text-[var(--text-secondary)] sm:grid-cols-2">
                  <label>
                    {t('v4.settings.proxyHttpLabel')}
                    <input
                      type="text"
                      data-testid="proxy-manual-http"
                      value={manualHttpProxy}
                      onChange={(e) => setManualHttpProxy(e.target.value)}
                      placeholder={t('v4.settings.proxyHttpPlaceholder')}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <label>
                    {t('v4.settings.proxyHttpsLabel')}
                    <input
                      type="text"
                      data-testid="proxy-manual-https"
                      value={manualHttpsProxy}
                      onChange={(e) => setManualHttpsProxy(e.target.value)}
                      placeholder={t('v4.settings.proxyHttpPlaceholder')}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <label>
                    {t('v4.settings.proxyAllLabel')}
                    <input
                      type="text"
                      data-testid="proxy-manual-all"
                      value={manualAllProxy}
                      onChange={(e) => setManualAllProxy(e.target.value)}
                      placeholder={t('v4.settings.proxyAllPlaceholder')}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </label>
                  <label>
                    {t('v4.settings.proxyNoProxyLabel')}
                    <input
                      type="text"
                      data-testid="proxy-manual-no-proxy"
                      value={noProxyDraft}
                      onChange={(e) => setNoProxyDraft(e.target.value)}
                      placeholder={t('v4.settings.proxyNoProxyPlaceholder')}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                    />
                  </label>
                </div>
              )}
            </section>

            <section className="forge-surface overflow-hidden rounded-2xl">
              <button
                type="button"
                data-testid="specialty-prefs-toggle"
                onClick={() => setSpecialtyOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]/60"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <SlidersHorizontal className="h-4 w-4 text-[var(--accent-primary)]" />
                    <span>{t('v4.settings.specialtyToggle')}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                    {t('v4.settings.specialtyHint')}
                  </p>
                </div>
                {specialtyOpen ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                )}
              </button>

              {specialtyOpen && (
                <div
                  data-testid="specialty-prefs-content"
                  className="space-y-4 border-t border-[var(--border-subtle)] p-5"
                >
                  <div className="space-y-2">
                    {specialtyDraft.map((pref, idx) => (
                      <div
                        key={pref.specialty}
                        className="grid grid-cols-1 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-2.5 sm:grid-cols-4"
                      >
                        <div className="text-xs font-medium text-[var(--text-primary)]">
                          {localizeTaskSpecialty(locale, pref.specialty)}
                        </div>
                        <span className="inline-flex w-fit rounded-full bg-[var(--bg-pill)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                          {localizeCapabilityTier(locale, pref.tier)}
                        </span>
                        <select
                          value={pref.preferredEngine ?? ''}
                          onChange={(e) => {
                            const next = specialtyDraft.slice();
                            next[idx] = {
                              ...pref,
                              preferredEngine: (e.target.value || null) as EngineId | null,
                            };
                            setSpecialtyDraft(next);
                          }}
                          className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1.5 text-[11px] text-[var(--text-primary)]"
                        >
                          <option value="">{t('v4.settings.specialtyAutoEngine')}</option>
                          {ENGINE_OPTIONS.map((eng) => (
                            <option key={eng} value={eng}>
                              {localizeEngineLabel(locale, eng)}
                            </option>
                          ))}
                        </select>
                        <select
                          value={pref.preferredEffort ?? ''}
                          onChange={(e) => {
                            const next = specialtyDraft.slice();
                            next[idx] = {
                              ...pref,
                              preferredEffort: (e.target.value || null) as
                                | (typeof EFFORT_OPTIONS)[number]
                                | null,
                            };
                            setSpecialtyDraft(next);
                          }}
                          className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2 py-1.5 text-[11px] text-[var(--text-primary)]"
                        >
                          <option value="">{t('v4.settings.specialtyAutoEffort')}</option>
                          {EFFORT_OPTIONS.map((eff) => (
                            <option key={eff} value={eff}>
                              {localizeEffort(locale, eff)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                    <label className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                      <span>{t('v4.settings.channelOverrideLabel')}</span>
                      <select
                        data-testid="claude-channel-tier-select"
                        value={claudeEngine?.channelInfo?.userOverrideTier ?? ''}
                        onChange={(e) =>
                          void saveClaudeChannelTier(
                            (e.target.value || null) as CapabilityTier | null,
                          )
                        }
                        className="rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                      >
                        <option value="">
                          {t('v4.settings.channelOverrideAuto', {
                            tier: localizeCapabilityTier(
                              locale,
                              claudeEngine?.channelInfo?.inferredTier ?? 't1_flagship',
                            ),
                          })}
                        </option>
                        {CAPABILITY_TIERS.map((tier) => (
                          <option key={tier} value={tier}>
                            {localizeCapabilityTier(locale, tier)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      data-testid="specialty-save-btn"
                      disabled={savingSpecialty}
                      onClick={() => void handleSaveSpecialty()}
                      className="btn-mono-primary inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{t('v4.settings.specialtySaveBtn')}</span>
                    </button>
                  </div>
                </div>
              )}
            </section>

            <section className="forge-surface overflow-hidden rounded-2xl">
              <button
                type="button"
                data-testid="api-keys-toggle"
                onClick={() => setApiKeysOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors hover:bg-[var(--bg-surface-subtle)]/60"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                  <KeyRound className="h-4 w-4 text-[var(--accent-primary)]" />
                  <span>{t('v4.settings.apiKeysToggle')}</span>
                </div>
                {apiKeysOpen ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                )}
              </button>

              {apiKeysOpen && (
                <div className="border-t border-[var(--border-subtle)] p-5">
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
                              className="btn-mono-primary whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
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
                </div>
              )}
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
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--color-redline)] px-3 py-1.5 text-xs font-semibold text-[var(--btn-danger-fg)]"
                  >
                    {savedKey === 'redlines' ? <ConfirmSlot active /> : <Save className="h-3.5 w-3.5" />}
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
                    className="btn-mono-primary flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold"
                  >
                    {savedKey === 'routing' ? <ConfirmSlot active /> : <Save className="h-3.5 w-3.5" />}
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
