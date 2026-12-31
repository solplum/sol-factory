import { CheckCircle2, Cpu, Loader2, ShieldCheck, Sparkles, Wrench } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import type { VerifierSkillStatus } from '@/types';

export interface VerifierSkillBarProps {
  status: VerifierSkillStatus | null | undefined;
  onBootstrap?: () => Promise<void> | void;
  onAudit?: () => Promise<void> | void;
  busy?: boolean;
  compact?: boolean;
}

export function VerifierSkillBar({
  status,
  onBootstrap,
  onAudit,
  busy = false,
  compact = false,
}: VerifierSkillBarProps) {
  const { t } = useI18n();
  const exists = Boolean(status?.exists);

  return (
    <div
      data-testid="verifier-skill-bar"
      className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[var(--text-primary)]">
          <Wrench className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]" />
          <span>{t('v2.advanced.verifierHeading')}</span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              exists
                ? 'bg-[var(--color-success)]/15 text-[var(--color-success)]'
                : 'bg-[var(--bg-pill)] text-[var(--text-muted)]'
            }`}
          >
            {exists && <CheckCircle2 className="h-2.5 w-2.5" />}
            {exists
              ? t('v2.advanced.verifierReady', { count: status?.featureMapFiles.length ?? 0 })
              : t('v2.advanced.verifierMissing')}
          </span>
        </div>
        {status && status.missingSections.length > 0 && (
          <div className="mt-0.5 text-[10px] text-[var(--color-warning)]">
            {t('v2.advanced.verifierMissingSections', {
              sections: status.missingSections.join(', '),
            })}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {onBootstrap && (
          <button
            type="button"
            data-testid="verifier-bootstrap-btn"
            disabled={busy}
            onClick={() => void onBootstrap()}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/12 px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
            <span>{t('v2.advanced.bootstrapBtn')}</span>
          </button>
        )}
        {onAudit && (
          <button
            type="button"
            data-testid="verifier-audit-btn"
            disabled={busy}
            onClick={() => void onAudit()}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] px-2.5 py-1 text-[10px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-45"
          >
            <ShieldCheck className="h-3 w-3" />
            <span>{t('v2.advanced.auditBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
}

export interface CardAdvancedTogglesProps {
  arenaEnabled?: boolean;
  onArenaChange?: (enabled: boolean) => void;
  formalVerifyEnabled?: boolean;
  onFormalVerifyChange?: (enabled: boolean) => void;
  readOnly?: boolean;
  verifierSkill?: VerifierSkillStatus | null;
  onBootstrapVerifierSkill?: () => Promise<void> | void;
  onAuditVerifierSkill?: () => Promise<void> | void;
  verifierBusy?: boolean;
  compact?: boolean;
}

export function CardAdvancedToggles({
  arenaEnabled = false,
  onArenaChange,
  formalVerifyEnabled = false,
  onFormalVerifyChange,
  readOnly = false,
  verifierSkill,
  onBootstrapVerifierSkill,
  onAuditVerifierSkill,
  verifierBusy = false,
  compact = false,
}: CardAdvancedTogglesProps) {
  const { t } = useI18n();

  return (
    <div data-testid="card-advanced-toggles" className="space-y-2">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
        <Cpu className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
        <span>{t('v2.advanced.heading')}</span>
      </div>

      <div className={`grid grid-cols-1 gap-2 ${compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs">
          <input
            type="checkbox"
            data-testid="toggle-arena-mode"
            checked={arenaEnabled}
            disabled={readOnly || !onArenaChange}
            onChange={(e) => onArenaChange?.(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent-primary)]"
          />
          <span className="min-w-0">
            <span className="block font-semibold text-[var(--text-primary)]">
              {t('v2.advanced.arenaLabel')}
            </span>
            {!compact && (
              <span className="mt-0.5 block text-[10px] text-[var(--text-muted)]">
                {t('v2.advanced.arenaDesc')}
              </span>
            )}
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 text-xs">
          <input
            type="checkbox"
            data-testid="toggle-formal-verify"
            checked={formalVerifyEnabled}
            disabled={readOnly || !onFormalVerifyChange}
            onChange={(e) => onFormalVerifyChange?.(e.target.checked)}
            className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--accent-primary)]"
          />
          <span className="min-w-0">
            <span className="block font-semibold text-[var(--text-primary)]">
              {t('v2.advanced.formalLabel')}
            </span>
            {!compact && (
              <span className="mt-0.5 block text-[10px] text-[var(--text-muted)]">
                {t('v2.advanced.formalDesc')}
              </span>
            )}
          </span>
        </label>
      </div>

      {(verifierSkill !== undefined || onBootstrapVerifierSkill || onAuditVerifierSkill) && (
        <VerifierSkillBar
          status={verifierSkill}
          onBootstrap={onBootstrapVerifierSkill}
          onAudit={onAuditVerifierSkill}
          busy={verifierBusy}
          compact={compact}
        />
      )}
    </div>
  );
}
