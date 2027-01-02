import { useId } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, Gauge, ShieldCheck, Zap } from 'lucide-react';
import { localizeRigorTier } from '@/i18n';
import { useI18n } from '@/i18n/useI18n';
import { PILL_SPRING } from '@/lib/motion';
import type { RigorTier } from '@/types';

const TIERS: RigorTier[] = ['fast', 'standard', 'rigorous'];

export interface RigorTierSelectorProps {
  value: RigorTier;
  onChange: (tier: RigorTier) => void;
  effectiveTier?: RigorTier;
  rigorAutoEscalated?: boolean;
  rigorEscalationReason?: string | null;
  compact?: boolean;
  disabled?: boolean;
}

export function RigorTierSelector({
  value,
  onChange,
  effectiveTier,
  rigorAutoEscalated = false,
  rigorEscalationReason,
  compact = false,
  disabled = false,
}: RigorTierSelectorProps) {
  const { locale, t } = useI18n();
  const pillGroupId = useId();

  const tierDescription = (tier: RigorTier) => {
    if (tier === 'fast') return t('v2.rigor.fast.desc');
    if (tier === 'rigorous') return t('v2.rigor.rigorous.desc');
    return t('v2.rigor.standard.desc');
  };

  const tierIcon = (tier: RigorTier) => {
    if (tier === 'fast') return Zap;
    if (tier === 'rigorous') return ShieldCheck;
    return Gauge;
  };

  return (
    <div data-testid="rigor-tier-selector" className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
          {t('v2.rigor.label')}
        </span>
        {rigorAutoEscalated && (
          <span
            data-testid="rigor-auto-escalated-badge"
            title={
              rigorEscalationReason
                ? t('v2.rigor.escalationTooltip', { reason: rigorEscalationReason })
                : undefined
            }
            className="inline-flex items-center gap-1 rounded-full border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-warning)]"
          >
            <ArrowUpRight className="h-3 w-3" />
            {t('v2.rigor.autoEscalated', {
              tier: localizeRigorTier(locale, effectiveTier ?? 'rigorous'),
            })}
          </span>
        )}
      </div>

      <div
        role="radiogroup"
        aria-label={t('v2.rigor.label')}
        className={`grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] p-1`}
      >
        {TIERS.map((tier) => {
          const active = value === tier;
          const Icon = tierIcon(tier);
          return (
            <button
              key={tier}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled}
              data-testid={`rigor-tier-${tier}`}
              onClick={() => onChange(tier)}
              className={`relative flex flex-col items-start rounded-lg border border-transparent px-2.5 text-left transition-colors ${
                compact ? 'py-1.5' : 'py-2'
              } ${
                active
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={`rigor-tier-pill-${pillGroupId}`}
                  transition={PILL_SPRING}
                  className="absolute inset-0 rounded-lg border border-[var(--border-card)] bg-[var(--bg-card)] shadow-xs"
                />
              )}
              <span className="relative z-10 flex items-center gap-1 text-xs font-semibold">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{localizeRigorTier(locale, tier)}</span>
              </span>
              {!compact && (
                <span
                  className={`relative z-10 mt-0.5 text-[10px] leading-snug ${
                    active ? 'opacity-90' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {tierDescription(tier)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {compact && (
        <div className="text-[10px] text-[var(--text-muted)]">{tierDescription(value)}</div>
      )}
    </div>
  );
}
