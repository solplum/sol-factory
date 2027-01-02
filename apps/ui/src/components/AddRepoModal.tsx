import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  FolderGit2,
  FolderOpen,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import { localizeError, localizeRepoKind, localizeWorkspaceKind } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { MODAL_SPRING } from '@/lib/motion';
import { pickDirectory } from '@/lib/tauri';
import { useFactoryStore } from '@/store/factoryStore';
import { ProtectedBoundaryEditor } from '@/components/v2/ProtectedBoundaryEditor';
import type {
  ProjectInspectResponse,
  ProtectedBoundaryConfig,
  RepoKind,
  WorkspaceKind,
} from '@/types';

const REPO_KINDS: RepoKind[] = ['web', 'fullstack', 'cli', 'library'];

export function AddRepoModal() {
  const { locale, t } = useI18n();
  const reducedMotion = Boolean(useReducedMotion());
  const api = useFactoryStore((s) => s.api);
  const open = useFactoryStore((s) => s.addRepoOpen);
  const setAddRepoOpen = useFactoryStore((s) => s.setAddRepoOpen);
  const createRepo = useFactoryStore((s) => s.createRepo);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [rootPath, setRootPath] = useState('');
  const [name, setName] = useState('');
  const [workspaceKind, setWorkspaceKind] = useState<WorkspaceKind>('git_repo');
  const [repoKind, setRepoKind] = useState<RepoKind>('web');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [devCommand, setDevCommand] = useState('');
  const [devUrl, setDevUrl] = useState('');
  const [testCommand, setTestCommand] = useState('');
  const [lintCommand, setLintCommand] = useState('');
  const [extraDirs, setExtraDirs] = useState<string[]>([]);
  const [extraDirDraft, setExtraDirDraft] = useState('');
  const [protectedBoundary, setProtectedBoundary] = useState<ProtectedBoundaryConfig>({
    protectedPaths: [],
    onlineCompatRequired: false,
  });

  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState<ProjectInspectResponse | null>(null);
  const [mixedMode, setMixedMode] = useState<'unified' | 'sub_repos'>('unified');
  const [selectedSubRepoPaths, setSelectedSubRepoPaths] = useState<string[]>([]);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const inspectTimerRef = useRef<number | null>(null);

  const runInspect = async (targetPath: string) => {
    const trimmed = targetPath.trim();
    if (!api || !trimmed) {
      setInspectResult(null);
      return;
    }
    setInspecting(true);
    try {
      const res = await api.inspectProject(trimmed);
      setInspectResult(res);
      if (res.exists && res.isDir) {
        setWorkspaceKind(res.workspaceKind);
        if (res.suggestedName) setName(res.suggestedName);
        if (res.defaultBranch) setDefaultBranch(res.defaultBranch);
        setRepoKind(res.suggestedRepoKind);
        setDevCommand(res.suggestedDevCommand ?? '');
        setDevUrl(res.suggestedDevUrl ?? '');
        setTestCommand(res.suggestedTestCommand ?? '');
        setLintCommand(res.suggestedLintCommand ?? '');
        if (res.workspaceKind === 'mixed_workspace' && res.subRepos.length > 0) {
          setSelectedSubRepoPaths(res.subRepos.map((s) => s.rootPath));
        } else {
          setMixedMode('unified');
          setSelectedSubRepoPaths([]);
        }
      }
    } catch {
      setInspectResult(null);
    } finally {
      setInspecting(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    if (inspectTimerRef.current !== null) {
      window.clearTimeout(inspectTimerRef.current);
      inspectTimerRef.current = null;
    }
    const trimmed = rootPath.trim();
    if (!trimmed) {
      setInspectResult(null);
      return;
    }
    inspectTimerRef.current = window.setTimeout(() => {
      void runInspect(trimmed);
    }, 320);
    return () => {
      if (inspectTimerRef.current !== null) {
        window.clearTimeout(inspectTimerRef.current);
        inspectTimerRef.current = null;
      }
    };
  }, [rootPath, open]);

  const resetAndClose = () => {
    setAddRepoOpen(false);
    setRootPath('');
    setName('');
    setWorkspaceKind('git_repo');
    setRepoKind('web');
    setDefaultBranch('main');
    setDevCommand('');
    setDevUrl('');
    setTestCommand('');
    setLintCommand('');
    setExtraDirs([]);
    setExtraDirDraft('');
    setProtectedBoundary({ protectedPaths: [], onlineCompatRequired: false });
    setInspectResult(null);
    setMixedMode('unified');
    setSelectedSubRepoPaths([]);
    setAdvancedOpen(false);
  };

  const handleChooseFolder = async () => {
    try {
      const picked = await pickDirectory({
        title: t('addRepo.title'),
        defaultPath: rootPath.trim() || undefined,
      });
      if (picked) {
        setRootPath(picked);
        void runInspect(picked);
      }
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.pickFolderFailed'),
        detail: localizeError(locale, err),
      });
    }
  };

  const addExtraDir = (dir: string) => {
    const clean = dir.trim();
    if (!clean || extraDirs.includes(clean)) return;
    setExtraDirs((prev) => [...prev, clean]);
  };

  const handlePickExtraDir = async () => {
    try {
      const picked = await pickDirectory({ title: t('addRepo.extraDirs') });
      if (picked) addExtraDir(picked);
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.pickFolderFailed'),
        detail: localizeError(locale, err),
      });
    }
  };

  const isMixedWithSubs =
    inspectResult?.workspaceKind === 'mixed_workspace' && inspectResult.subRepos.length > 0;

  const toggleSubRepo = (subRoot: string) => {
    setSelectedSubRepoPaths((prev) =>
      prev.includes(subRoot) ? prev.filter((p) => p !== subRoot) : [...prev, subRoot],
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rootPath.trim() || saving) return;

    if (isMixedWithSubs && mixedMode === 'sub_repos') {
      const chosen = inspectResult!.subRepos.filter((s) =>
        selectedSubRepoPaths.includes(s.rootPath),
      );
      if (chosen.length === 0) return;
      setSaving(true);
      try {
        for (const sub of chosen) {
          await createRepo(
            {
              name: sub.name,
              rootPath: sub.rootPath,
              workspaceKind: 'git_repo',
              repoKind: sub.repoKind,
              defaultBranch: sub.defaultBranch || 'main',
            },
            { silent: true },
          );
        }
        pushToast({
          tone: 'success',
          title: t('toast.reposImported', { count: chosen.length }),
        });
        resetAndClose();
      } catch (err) {
        pushToast({
          tone: 'error',
          title: t('toast.registerRepoFailed'),
          detail: localizeError(locale, err),
        });
      } finally {
        setSaving(false);
      }
      return;
    }

    const derivedName =
      name.trim() ||
      rootPath
        .trim()
        .replace(/\/+$/, '')
        .split('/')
        .pop() ||
      'project';

    setSaving(true);
    try {
      const cleanProtectedPaths = protectedBoundary.protectedPaths
        .map((p) => p.trim())
        .filter(Boolean);
      await createRepo({
        name: derivedName,
        rootPath: rootPath.trim(),
        workspaceKind,
        repoKind,
        defaultBranch: defaultBranch.trim() || 'main',
        extraDirs: extraDirs.length > 0 ? extraDirs : undefined,
        devCommand: devCommand.trim() || null,
        devUrl: devUrl.trim() || null,
        testCommand: testCommand.trim() || null,
        lintCommand: lintCommand.trim() || null,
        protectedBoundary:
          cleanProtectedPaths.length > 0 || protectedBoundary.onlineCompatRequired
            ? {
                protectedPaths: cleanProtectedPaths,
                onlineCompatRequired: protectedBoundary.onlineCompatRequired,
              }
            : undefined,
      });
      resetAndClose();
    } catch (err) {
      pushToast({
        tone: 'error',
        title: t('toast.registerRepoFailed'),
        detail: localizeError(locale, err),
      });
    } finally {
      setSaving(false);
    }
  };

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
          <motion.form
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={reducedMotion ? { duration: 0.01 } : MODAL_SPRING}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmit(e)}
            className="forge-surface flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <FolderGit2 className="h-4 w-4 text-[var(--accent-primary)]" />
                {t('addRepo.title')}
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

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 text-[11px] text-[var(--text-secondary)]">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="add-repo-path">{t('addRepo.localPath')}</label>
                  {inspecting ? (
                    <span className="inline-flex items-center gap-1 text-[10px] text-[var(--text-muted)]">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      {t('addRepo.inspecting')}
                    </span>
                  ) : inspectResult ? (
                    inspectResult.exists && inspectResult.isDir ? (
                      <span
                        data-testid="detected-workspace-badge"
                        className="rounded-full bg-[var(--color-success)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-success)]"
                      >
                        {localizeWorkspaceKind(locale, inspectResult.workspaceKind)}
                      </span>
                    ) : (
                      <span className="text-[10px] text-[var(--color-redline)]">
                        {t('addRepo.pathMissing')}
                      </span>
                    )
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <input
                    id="add-repo-path"
                    required
                    type="text"
                    value={rootPath}
                    onChange={(e) => setRootPath(e.target.value)}
                    placeholder={t('addRepo.localPathPlaceholder')}
                    className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                  <button
                    type="button"
                    data-testid="choose-folder-btn"
                    onClick={() => void handleChooseFolder()}
                    className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)]/60"
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
                    {t('addRepo.chooseFolder')}
                  </button>
                </div>
              </div>

              {isMixedWithSubs && (
                <div
                  data-testid="mixed-workspace-selector"
                  className="space-y-2.5 rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--accent-primary)]/8 p-3.5"
                >
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('addRepo.mixedModeLabel', { count: inspectResult!.subRepos.length })}
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setMixedMode('unified')}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        mixedMode === 'unified'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                          : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t('addRepo.modeUnified')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMixedMode('sub_repos')}
                      className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        mixedMode === 'sub_repos'
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                          : 'border-[var(--border-card)] bg-[var(--bg-card)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t('addRepo.modeSubRepos')}
                    </button>
                  </div>

                  {mixedMode === 'sub_repos' && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        {t('addRepo.selectSubReposHint')}
                      </div>
                      {inspectResult!.subRepos.map((sub) => {
                        const checked = selectedSubRepoPaths.includes(sub.rootPath);
                        return (
                          <label
                            key={sub.rootPath}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2 text-xs"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSubRepo(sub.rootPath)}
                                className="accent-[var(--accent-primary)]"
                              />
                              <span className="truncate font-medium text-[var(--text-primary)]">
                                {sub.name}
                              </span>
                              <span className="truncate font-mono text-[10px] text-[var(--text-muted)]">
                                {sub.relPath}
                              </span>
                            </span>
                            <span className="shrink-0 rounded bg-[var(--bg-pill)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
                              {localizeRepoKind(locale, sub.repoKind)} · {sub.defaultBranch}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {(!isMixedWithSubs || mixedMode === 'unified') && (
                <>
                  <label className="block">
                    {t('addRepo.name')}
                    <input
                      required
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t('addRepo.namePlaceholder')}
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                  </label>

                  <div className="border-t border-[var(--border-subtle)] pt-3">
                    <button
                      type="button"
                      data-testid="add-repo-advanced-toggle"
                      onClick={() => setAdvancedOpen((v) => !v)}
                      className="flex w-full items-center justify-between text-left text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      <span>{t('addRepo.advancedToggle')}</span>
                      {advancedOpen ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {advancedOpen && (
                      <div className="mt-3 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <label>
                            {t('addRepo.kind')}
                            <select
                              value={repoKind}
                              onChange={(e) => setRepoKind(e.target.value as RepoKind)}
                              className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                            >
                              {REPO_KINDS.map((k) => (
                                <option key={k} value={k}>
                                  {localizeRepoKind(locale, k)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            {t('addRepo.defaultBranch')}
                            <input
                              type="text"
                              value={defaultBranch}
                              onChange={(e) => setDefaultBranch(e.target.value)}
                              className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <label>
                            {t('addRepo.devUrl')}
                            <input
                              type="text"
                              value={devUrl}
                              onChange={(e) => setDevUrl(e.target.value)}
                              placeholder={t('addRepo.devUrlPlaceholder')}
                              className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                            />
                          </label>
                          <label>
                            {t('addRepo.devCommand')}
                            <input
                              type="text"
                              value={devCommand}
                              onChange={(e) => setDevCommand(e.target.value)}
                              placeholder={t('addRepo.devCommandPlaceholder')}
                              className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <label>
                            {t('addRepo.testCommand')}
                            <input
                              type="text"
                              value={testCommand}
                              onChange={(e) => setTestCommand(e.target.value)}
                              placeholder={t('addRepo.testCommandPlaceholder')}
                              className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                            />
                          </label>
                          <label>
                            {t('addRepo.lintCommand')}
                            <input
                              type="text"
                              value={lintCommand}
                              onChange={(e) => setLintCommand(e.target.value)}
                              placeholder={t('addRepo.lintCommandPlaceholder')}
                              className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                            />
                          </label>
                        </div>

                        <div>
                          <div className="mb-1">{t('addRepo.extraDirs')}</div>
                          {extraDirs.length > 0 && (
                            <div className="mb-2 flex flex-wrap gap-1.5">
                              {extraDirs.map((dir) => (
                                <span
                                  key={dir}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2 py-1 font-mono text-[10px] text-[var(--text-primary)]"
                                >
                                  <span>{dir}</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExtraDirs((prev) => prev.filter((d) => d !== dir))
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
                              value={extraDirDraft}
                              onChange={(e) => setExtraDirDraft(e.target.value)}
                              placeholder={t('addRepo.extraDirPlaceholder')}
                              className="flex-1 rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-2.5 py-1.5 font-mono text-xs text-[var(--text-primary)] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                addExtraDir(extraDirDraft);
                                setExtraDirDraft('');
                              }}
                              className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                            >
                              <Plus className="h-3 w-3" />
                              {t('addRepo.addExtraDir')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handlePickExtraDir()}
                              aria-label={t('addRepo.chooseFolder')}
                              title={t('addRepo.chooseFolder')}
                              className="flex items-center justify-center rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <ProtectedBoundaryEditor
                          value={protectedBoundary}
                          onChange={setProtectedBoundary}
                          compact
                        />
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-lg border border-[var(--border-card)] px-3.5 py-1.5 text-xs text-[var(--text-secondary)]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={
                  saving ||
                  !rootPath.trim() ||
                  (isMixedWithSubs && mixedMode === 'sub_repos' && selectedSubRepoPaths.length === 0)
                }
                className="btn-mono-primary rounded-lg px-4 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                {isMixedWithSubs && mixedMode === 'sub_repos'
                  ? t('addRepo.submitSubRepos', { count: selectedSubRepoPaths.length })
                  : t('addRepo.submit')}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
