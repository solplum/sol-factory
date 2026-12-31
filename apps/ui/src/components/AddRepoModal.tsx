import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { FolderGit2, X } from 'lucide-react';
import { useFactoryStore } from '@/store/factoryStore';
import type { RepoKind } from '@/types';

export function AddRepoModal() {
  const open = useFactoryStore((s) => s.addRepoOpen);
  const setAddRepoOpen = useFactoryStore((s) => s.setAddRepoOpen);
  const createRepo = useFactoryStore((s) => s.createRepo);
  const pushToast = useFactoryStore((s) => s.pushToast);

  const [name, setName] = useState('');
  const [rootPath, setRootPath] = useState('');
  const [repoKind, setRepoKind] = useState<RepoKind>('web');
  const [defaultBranch, setDefaultBranch] = useState('main');
  const [devCommand, setDevCommand] = useState('');
  const [devUrl, setDevUrl] = useState('');
  const [testCommand, setTestCommand] = useState('');
  const [lintCommand, setLintCommand] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !rootPath.trim() || saving) return;
    setSaving(true);
    try {
      await createRepo({
        name: name.trim(),
        rootPath: rootPath.trim(),
        repoKind,
        defaultBranch: defaultBranch.trim() || 'main',
        devCommand: devCommand.trim() || null,
        devUrl: devUrl.trim() || null,
        testCommand: testCommand.trim() || null,
        lintCommand: lintCommand.trim() || null,
      });
      setAddRepoOpen(false);
      setName('');
      setRootPath('');
      setDevCommand('');
      setDevUrl('');
      setTestCommand('');
      setLintCommand('');
    } catch (err) {
      pushToast({
        tone: 'error',
        title: 'Failed to register repo',
        detail: err instanceof Error ? err.message : String(err),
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
          onClick={() => setAddRepoOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm"
        >
          <motion.form
            initial={{ scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmit(e)}
            className="forge-surface w-full max-w-lg overflow-hidden rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <FolderGit2 className="h-4 w-4 text-[var(--accent-primary)]" />
                Register Repository
              </div>
              <button
                type="button"
                onClick={() => setAddRepoOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 p-5 text-[11px] text-[var(--text-secondary)]">
              <div className="grid grid-cols-2 gap-3">
                <label>
                  Name
                  <input
                    required
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="my-app"
                    className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                  />
                </label>
                <label>
                  Kind
                  <select
                    value={repoKind}
                    onChange={(e) => setRepoKind(e.target.value as RepoKind)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 text-xs text-[var(--text-primary)] outline-none"
                  >
                    <option value="web">web</option>
                    <option value="fullstack">fullstack</option>
                    <option value="cli">cli</option>
                    <option value="library">library</option>
                  </select>
                </label>
              </div>

              <label className="block">
                Local Absolute Path
                <input
                  required
                  type="text"
                  value={rootPath}
                  onChange={(e) => setRootPath(e.target.value)}
                  placeholder="/Users/you/workspace/my-app"
                  className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label>
                  Default Branch
                  <input
                    type="text"
                    value={defaultBranch}
                    onChange={(e) => setDefaultBranch(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                  />
                </label>
                <label>
                  Dev URL (optional)
                  <input
                    type="text"
                    value={devUrl}
                    onChange={(e) => setDevUrl(e.target.value)}
                    placeholder="http://127.0.0.1:3000"
                    className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                  />
                </label>
              </div>

              <label className="block">
                Dev Command (optional)
                <input
                  type="text"
                  value={devCommand}
                  onChange={(e) => setDevCommand(e.target.value)}
                  placeholder="pnpm dev"
                  className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label>
                  Test Command
                  <input
                    type="text"
                    value={testCommand}
                    onChange={(e) => setTestCommand(e.target.value)}
                    placeholder="pnpm test"
                    className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                  />
                </label>
                <label>
                  Lint Command
                  <input
                    type="text"
                    value={lintCommand}
                    onChange={(e) => setLintCommand(e.target.value)}
                    placeholder="pnpm lint"
                    className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-2.5 py-2 font-mono text-xs text-[var(--text-primary)] outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-sidebar)] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setAddRepoOpen(false)}
                className="rounded-lg border border-[var(--border-card)] px-3.5 py-1.5 text-xs text-[var(--text-secondary)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg px-4 py-1.5 text-xs font-semibold text-[#0B0C0F] disabled:opacity-40"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                Register Repo
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
