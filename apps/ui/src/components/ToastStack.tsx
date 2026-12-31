import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';

export function ToastStack() {
  const { t } = useI18n();
  const toasts = useFactoryStore((s) => s.toasts);
  const dismissToast = useFactoryStore((s) => s.dismissToast);
  const current = toasts[0];

  return (
    <div
      data-testid="toast-stack"
      className="pointer-events-none fixed top-14 left-1/2 z-[90] w-[360px] max-w-[calc(100vw-2rem)] -translate-x-1/2"
    >
      <AnimatePresence mode="wait" initial={false}>
        {current && (() => {
          const border =
            current.tone === 'success'
              ? 'border-[var(--color-success)]/45'
              : current.tone === 'warning'
                ? 'border-[var(--accent-primary)]/45'
                : current.tone === 'error'
                  ? 'border-[var(--color-redline)]/45'
                  : 'border-[var(--border-card)]';
          const Icon =
            current.tone === 'success'
              ? CheckCircle2
              : current.tone === 'warning'
                ? ShieldAlert
                : current.tone === 'error'
                  ? AlertCircle
                  : Info;
          const iconColor =
            current.tone === 'success'
              ? 'text-[var(--color-success)]'
              : current.tone === 'warning'
                ? 'text-[var(--accent-primary)]'
                : current.tone === 'error'
                  ? 'text-[var(--color-redline)]'
                  : 'text-[var(--color-link)]';

          return (
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: -10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border ${border} bg-[var(--bg-elevated)]/95 p-3 shadow-2xl backdrop-blur-md`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[var(--text-primary)]">{current.title}</div>
                {current.detail && (
                  <div className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {current.detail}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(current.id)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label={t('common.dismissNotification')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}
