import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { TOAST_SPRING } from '@/lib/motion';
import { useFactoryStore } from '@/store/factoryStore';

export function ToastStack() {
  const { t } = useI18n();
  const reducedMotion = Boolean(useReducedMotion());
  const toasts = useFactoryStore((s) => s.toasts);
  const dismissToast = useFactoryStore((s) => s.dismissToast);
  const current = toasts[0];

  const border =
    current?.tone === 'success'
      ? 'border-[var(--color-success)]/45'
      : current?.tone === 'warning'
        ? 'border-[var(--accent-primary)]/45'
        : current?.tone === 'error'
          ? 'border-[var(--color-redline)]/45'
          : 'border-[var(--border-card)]';
  const Icon =
    current?.tone === 'success'
      ? CheckCircle2
      : current?.tone === 'warning'
        ? ShieldAlert
        : current?.tone === 'error'
          ? AlertCircle
          : Info;
  const iconColor =
    current?.tone === 'success'
      ? 'text-[var(--color-success)]'
      : current?.tone === 'warning'
        ? 'text-[var(--accent-primary)]'
        : current?.tone === 'error'
          ? 'text-[var(--color-redline)]'
          : 'text-[var(--color-link)]';

  return (
    <div
      data-testid="toast-stack"
      data-no-drag
      className="pointer-events-none fixed top-[7px] left-1/2 z-[90] w-[340px] max-w-[calc(100vw-2rem)] -translate-x-1/2"
    >
      <AnimatePresence initial={false}>
        {current && (
          <motion.div
            key="toast-shell"
            data-no-drag
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
            transition={reducedMotion ? { duration: 0.01 } : TOAST_SPRING}
            className={`pointer-events-auto overflow-hidden rounded-lg border ${border} bg-[var(--bg-elevated)] px-2.5 py-1 shadow-lg`}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={reducedMotion ? { duration: 0.01 } : TOAST_SPRING}
                className="flex items-center gap-2"
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11.5px] font-semibold leading-tight text-[var(--text-primary)]">{current.title}</div>
                  {current.detail && (
                    <div className="truncate text-[10.5px] leading-tight text-[var(--text-secondary)]">
                      {current.detail}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(current.id)}
                  className="shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={t('common.dismissNotification')}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
