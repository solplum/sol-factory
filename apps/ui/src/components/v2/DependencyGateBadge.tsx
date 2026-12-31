import { type MouseEvent } from 'react';
import { CheckCircle2, Loader2, Lock, Unlock } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import type { Card } from '@/types';

export interface DependencyGateBadgeProps {
  card: Card;
  onLockUpstream?: (cardId: string) => Promise<void> | void;
  locking?: boolean;
  compact?: boolean;
}

export function DependencyGateBadge({
  card,
  onLockUpstream,
  locking = false,
  compact = false,
}: DependencyGateBadgeProps) {
  const { t } = useI18n();
  const blockingIds = card.blockingUpstreamIds ?? [];
  const isBlocked = Boolean(card.dependencyLocked || blockingIds.length > 0);
  const needsUserLock = Boolean(card.requiresUserLock && !card.lockedByUserAt);
  const alreadyLocked = Boolean(card.requiresUserLock && card.lockedByUserAt);

  if (!isBlocked && !needsUserLock && !alreadyLocked) {
    return null;
  }

  const handleLockClick = (e: MouseEvent) => {
    e.stopPropagation();
    if (!onLockUpstream || locking) return;
    void onLockUpstream(card.id);
  };

  return (
    <div
      data-testid="dependency-gate-badge"
      className={`flex flex-wrap items-center gap-1.5 ${compact ? 'mt-1.5' : 'mt-2'}`}
    >
      {isBlocked && (
        <span
          data-testid="dependency-blocked-pill"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--color-warning)]/45 bg-[var(--color-warning)]/14 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-warning)]"
        >
          <Lock className="h-2.5 w-2.5 shrink-0" />
          <span>
            {blockingIds.length > 0
              ? t('v2.depGate.blockedBy', { deps: blockingIds.join(', ') })
              : t('v2.depGate.blockedGeneric')}
          </span>
        </span>
      )}

      {needsUserLock && (
        <button
          type="button"
          data-testid="lock-and-unlock-downstream-btn"
          disabled={locking || !onLockUpstream}
          onClick={handleLockClick}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[var(--accent-primary)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-primary-fg)] shadow-xs transition-opacity hover:opacity-90 disabled:opacity-45"
        >
          {locking ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Unlock className="h-3 w-3" />
          )}
          <span>{locking ? t('v2.depGate.locking') : t('v2.depGate.lockAndUnlock')}</span>
        </button>
      )}

      {alreadyLocked && (
        <span
          data-testid="upstream-locked-pill"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--color-success)]/40 bg-[var(--color-success)]/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--color-success)]"
        >
          <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
          <span>{t('v2.depGate.lockedBadge')}</span>
        </span>
      )}
    </div>
  );
}
