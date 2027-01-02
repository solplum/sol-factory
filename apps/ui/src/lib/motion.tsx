import { useSyncExternalStore } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface MotionFeedbackState {
  overlayOpen: boolean;
  railPulseKey: number;
}

let state: MotionFeedbackState = {
  overlayOpen: false,
  railPulseKey: 0,
};

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): MotionFeedbackState {
  return state;
}

export function setOverlayOpen(open: boolean): void {
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.overlayOpen = open ? 'true' : 'false';
  }
  if (state.overlayOpen === open) return;
  state = { ...state, overlayOpen: open };
  emit();
}

export function triggerRailPulse(): void {
  state = { ...state, railPulseKey: state.railPulseKey + 1 };
  emit();
}

export function useMotionFeedback(): MotionFeedbackState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export const VIEW_INITIAL = { opacity: 0.92, y: 4 };
export const VIEW_ANIMATE = { opacity: 1, y: 0 };
export const VIEW_EXIT = { opacity: 0, y: -3 };
export const VIEW_TRANSITION = { duration: 0.18, ease: [0.16, 1, 0.3, 1] as const };
export const PILL_SPRING = { type: 'spring' as const, stiffness: 340, damping: 30 };
export const CARD_SPRING = { type: 'spring' as const, stiffness: 320, damping: 28 };
export const DRAWER_SPRING = { type: 'spring' as const, stiffness: 300, damping: 32 };

export function OdometerCount({
  value,
  className = '',
}: {
  value: number | string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const text = String(value);

  if (reduced) {
    return <span className={`tabular-nums ${className}`}>{text}</span>;
  }

  return (
    <span className={`tabular-nums inline-flex overflow-hidden align-middle ${className}`}>
      <motion.span
        key={text}
        initial={{ y: '60%' }}
        animate={{ y: '0%' }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        className="inline-block"
      >
        {text}
      </motion.span>
    </span>
  );
}

export function ConfirmSlot({ active }: { active: boolean }) {
  const reduced = useReducedMotion();
  if (!active) return null;

  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {reduced ? (
        <path
          d="M2.5 7.2L5.6 10.3L11.5 3.8"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <motion.path
          d="M2.5 7.2L5.6 10.3L11.5 3.8"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        />
      )}
    </svg>
  );
}
