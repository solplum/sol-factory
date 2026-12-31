import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';

export function ToastStack() {
  const { t } = useI18n();
  const toasts = useFactoryStore((s) => s.toasts);
  const dismissToast = useFactoryStore((s) => s.dismissToast);

  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[90] flex w-80 flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const border =
            toast.tone === 'success'
              ? 'border-[var(--color-success)]/40'
              : toast.tone === 'warning'
                ? 'border-[var(--accent-primary)]/45'
                : toast.tone === 'error'
                  ? 'border-[var(--color-redline)]/45'
                  : 'border-[var(--border-card)]';
          const Icon =
            toast.tone === 'success'
              ? CheckCircle2
              : toast.tone === 'warning'
                ? ShieldAlert
                : toast.tone === 'error'
                  ? AlertCircle
                  : Info;
          const iconColor =
            toast.tone === 'success'
              ? 'text-[var(--color-success)]'
              : toast.tone === 'warning'
                ? 'text-[var(--accent-primary)]'
                : toast.tone === 'error'
                  ? 'text-[var(--color-redline)]'
                  : 'text-[var(--color-link)]';

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border ${border} bg-[var(--bg-elevated)]/95 p-3 shadow-2xl backdrop-blur-md`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[var(--text-primary)]">{toast.title}</div>
                {toast.detail && (
                  <div className="mt-0.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                    {toast.detail}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                aria-label={t('common.dismissNotification')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
