import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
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
export const PILL_SPRING = { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.9 };
export const CARD_SPRING = { type: 'spring' as const, stiffness: 330, damping: 30, mass: 0.95 };
export const DRAWER_SPRING = { type: 'spring' as const, stiffness: 320, damping: 34, mass: 1 };
export const TOAST_SPRING = { type: 'spring' as const, stiffness: 380, damping: 32, mass: 0.85 };
export const MODAL_SPRING = { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.9 };
export const TAP_SPRING = { type: 'spring' as const, stiffness: 520, damping: 34 };

function parseLeadingNumber(text: string): number | null {
  const match = text.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  return Number.isFinite(num) ? num : null;
}

export function OdometerCount({
  value,
  className = '',
}: {
  value: number | string;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const text = String(value);
  const numericValue = parseLeadingNumber(text);
  const prevNumericRef = useRef<number | null>(numericValue);
  let initialY = '60%';
  if (
    numericValue !== null &&
    prevNumericRef.current !== null &&
    numericValue < prevNumericRef.current
  ) {
    initialY = '-60%';
  }

  useEffect(() => {
    prevNumericRef.current = numericValue;
  }, [numericValue]);

  if (reduced) {
    return <span className={`tabular-nums ${className}`}>{text}</span>;
  }

  return (
    <span className={`tabular-nums inline-flex overflow-hidden align-middle ${className}`}>
      <motion.span
        key={text}
        initial={{ y: initialY, opacity: 0.72 }}
        animate={{ y: '0%', opacity: 1 }}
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

  const svg = (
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

  if (reduced) {
    return <span className="inline-flex shrink-0 items-center">{svg}</span>;
  }

  return (
    <motion.span
      initial={{ scale: 0.85, opacity: 0.7 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={TAP_SPRING}
      className="inline-flex shrink-0 items-center"
    >
      {svg}
    </motion.span>
  );
}

export type KeycapShortcut = 'mod+k' | 'mod+enter' | 'escape' | 'j' | 'k';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('.xterm'));
}

function matchesShortcut(e: KeyboardEvent, shortcut: KeycapShortcut): boolean {
  switch (shortcut) {
    case 'mod+k':
      return (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
    case 'mod+enter':
      return (e.metaKey || e.ctrlKey) && e.key === 'Enter';
    case 'escape':
      return e.key === 'Escape';
    case 'j':
      return !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'j' && !isEditableElement(e.target);
    case 'k':
      return !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'k' && !isEditableElement(e.target);
    default: {
      const _exhaustive: never = shortcut;
      return _exhaustive;
    }
  }
}

export function Keycap({
  keys,
  shortcut,
  pressed = false,
  className = '',
}: {
  keys: string;
  shortcut?: KeycapShortcut;
  pressed?: boolean;
  className?: string;
}) {
  const [livePressed, setLivePressed] = useState(false);
  const holdTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!shortcut || typeof window === 'undefined') return;

    const clearHold = () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!matchesShortcut(e, shortcut)) return;
      clearHold();
      setLivePressed(true);
      holdTimerRef.current = window.setTimeout(() => {
        setLivePressed(false);
        holdTimerRef.current = null;
      }, 140);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (matchesShortcut(e, shortcut) || e.key === 'Meta' || e.key === 'Control') {
        if (holdTimerRef.current === null) {
          setLivePressed(false);
        }
      }
    };

    const onBlur = () => {
      clearHold();
      setLivePressed(false);
    };

    window.addEventListener('keydown', onKeyDown, { passive: true });
    window.addEventListener('keyup', onKeyUp, { passive: true });
    window.addEventListener('blur', onBlur);
    return () => {
      clearHold();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [shortcut]);

  const isPressed = pressed || livePressed;

  return (
    <kbd
      data-keycap={shortcut}
      data-pressed={isPressed ? 'true' : undefined}
      className={`sf-keycap ${className}`}
    >
      {keys}
    </kbd>
  );
}
