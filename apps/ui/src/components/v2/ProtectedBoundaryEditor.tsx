import { Save, Shield } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import type { ProtectedBoundaryConfig } from '@/types';

export interface ProtectedBoundaryEditorProps {
  value: ProtectedBoundaryConfig;
  onChange: (next: ProtectedBoundaryConfig) => void;
  onSave?: () => Promise<void> | void;
  saving?: boolean;
  compact?: boolean;
}

export function ProtectedBoundaryEditor({
  value,
  onChange,
  onSave,
  saving = false,
  compact = false,
}: ProtectedBoundaryEditorProps) {
  const { t } = useI18n();
  const pathsText = value.protectedPaths.join('\n');

  const handlePathsChange = (raw: string) => {
    const lines = raw.split('\n');
    const normalized = lines.map((l) => l.trim()).filter(Boolean);
    onChange({
      ...value,
      protectedPaths: raw.endsWith('\n') ? [...normalized, ''] : normalized,
    });
  };

  const handleBlur = () => {
    const cleaned = value.protectedPaths.map((l) => l.trim()).filter(Boolean);
    if (cleaned.length !== value.protectedPaths.length) {
      onChange({ ...value, protectedPaths: cleaned });
    }
  };

  return (
    <div
      data-testid="protected-boundary-editor"
      className={`space-y-2.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Shield className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
          <span>{t('v2.boundary.heading')}</span>
        </div>
        <span className="tabular-nums rounded-full bg-[var(--bg-pill)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-secondary)]">
          {t('v2.boundary.pathCount', {
            count: value.protectedPaths.filter((p) => p.trim().length > 0).length,
          })}
        </span>
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
        {t('v2.boundary.desc')}
      </p>

      <label className="block text-[11px] text-[var(--text-secondary)]">
        {t('v2.boundary.pathsLabel')}
        <textarea
          data-testid="protected-boundary-paths"
          rows={compact ? 3 : 4}
          value={pathsText}
          onChange={(e) => handlePathsChange(e.target.value)}
          onBlur={handleBlur}
          placeholder={t('v2.boundary.pathsPlaceholder')}
          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-2 font-mono text-[11px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)]"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-primary)]">
          <input
            type="checkbox"
            data-testid="protected-boundary-compat-toggle"
            checked={value.onlineCompatRequired}
            onChange={(e) =>
              onChange({
                ...value,
                onlineCompatRequired: e.target.checked,
              })
            }
            className="h-3.5 w-3.5 accent-[var(--accent-primary)]"
          />
          <span>{t('v2.boundary.onlineCompat')}</span>
        </label>

        {onSave && (
          <button
            type="button"
            data-testid="protected-boundary-save"
            disabled={saving}
            onClick={() => void onSave()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-fg)] disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{t('v2.boundary.saveBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
