import { memo } from 'react';

interface BotAvatarProps {
  name: string;
  color?: string;
  size?: number;
  active?: boolean;
  needsYou?: boolean;
  className?: string;
}

const BOT_COLORS: Record<string, string> = {
  daifuku: '#F97316',
  crumb: '#F59E0B',
  matcha: '#22C55E',
  gyoza: '#38BDF8',
  katsu: '#A78BFA',
  you: '#F97316',
};

function hashColor(name: string): string {
  const palette = ['#F97316', '#22C55E', '#38BDF8', '#F59E0B', '#A78BFA', '#FB7185'];
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return palette[h % palette.length];
}

export const BotAvatar = memo(function BotAvatar({
  name,
  color,
  size = 36,
  active = false,
  needsYou = false,
  className = '',
}: BotAvatarProps) {
  const key = name.trim().toLowerCase();
  const accent = color || BOT_COLORS[key] || hashColor(key);
  const ringColor = needsYou ? 'var(--accent-primary)' : active ? 'var(--color-success)' : 'rgba(255,255,255,0.12)';

  const eyeVariant =
    key === 'daifuku'
      ? 'round'
      : key === 'crumb'
        ? 'visor'
        : key === 'matcha'
          ? 'happy'
          : key === 'gyoza'
            ? 'wide'
            : key === 'katsu'
              ? 'spark'
              : 'round';

  const idSuffix = key.replace(/[^a-z0-9]/g, '') || 'bot';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        boxShadow: needsYou
          ? '0 0 0 1.5px var(--accent-primary), 0 0 18px -2px var(--color-glow)'
          : active
            ? '0 0 0 1.5px rgba(34,197,94,0.65), 0 0 14px -4px rgba(34,197,94,0.45)'
            : `0 0 0 1px ${ringColor}`,
      }}
      title={name}
    >
      <svg viewBox="0 0 48 48" width={size} height={size} className="overflow-visible rounded-full">
        <defs>
          <radialGradient id={`bg-${idSuffix}`} cx="35%" cy="25%" r="80%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.34" />
            <stop offset="100%" stopColor="#101319" stopOpacity="1" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="23" fill={`url(#bg-${idSuffix})`} />
        {/* Antenna */}
        <line x1="24" y1="7" x2="24" y2="12" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="24" cy="6.2" r="2.2" fill={accent} />
        {/* Head shell */}
        <rect
          x="11"
          y="13"
          width="26"
          height="21"
          rx="8"
          fill="#171B24"
          stroke={accent}
          strokeOpacity="0.7"
          strokeWidth="1.6"
        />
        {/* Side ears */}
        <rect x="7.5" y="20" width="3.5" height="7" rx="1.6" fill={accent} fillOpacity="0.65" />
        <rect x="37" y="20" width="3.5" height="7" rx="1.6" fill={accent} fillOpacity="0.65" />
        {/* Screen face */}
        <rect x="14.5" y="16.5" width="19" height="12" rx="4.5" fill="#0B0D12" />
        {/* Eyes */}
        {eyeVariant === 'visor' ? (
          <>
            <rect x="17" y="21" width="14" height="3" rx="1.5" fill={accent} />
            <circle cx="20" cy="22.5" r="0.8" fill="#FFFFFF" fillOpacity="0.8" />
          </>
        ) : eyeVariant === 'happy' ? (
          <>
            <path d="M17.5 23.2 Q20 19.6 22.5 23.2" fill="none" stroke={accent} strokeWidth="2.1" strokeLinecap="round" />
            <path d="M25.5 23.2 Q28 19.6 30.5 23.2" fill="none" stroke={accent} strokeWidth="2.1" strokeLinecap="round" />
          </>
        ) : eyeVariant === 'wide' ? (
          <>
            <circle cx="19.5" cy="22.5" r="2.8" fill={accent} />
            <circle cx="28.5" cy="22.5" r="2.8" fill={accent} />
            <circle cx="18.7" cy="21.7" r="0.9" fill="#FFFFFF" />
            <circle cx="27.7" cy="21.7" r="0.9" fill="#FFFFFF" />
          </>
        ) : eyeVariant === 'spark' ? (
          <>
            <path d="M19.5 19.7 L20.4 21.8 L22.5 22.5 L20.4 23.2 L19.5 25.3 L18.6 23.2 L16.5 22.5 L18.6 21.8 Z" fill={accent} />
            <path d="M28.5 19.7 L29.4 21.8 L31.5 22.5 L29.4 23.2 L28.5 25.3 L27.6 23.2 L25.5 22.5 L27.6 21.8 Z" fill={accent} />
          </>
        ) : (
          <>
            <rect x="17.8" y="20" width="3.8" height="5" rx="1.9" fill={accent} />
            <rect x="26.4" y="20" width="3.8" height="5" rx="1.9" fill={accent} />
            <circle cx="19" cy="21.2" r="0.9" fill="#FFFFFF" fillOpacity="0.85" />
            <circle cx="27.6" cy="21.2" r="0.9" fill="#FFFFFF" fillOpacity="0.85" />
          </>
        )}
        {/* Chin light bar */}
        <rect x="20" y="30.8" width="8" height="1.6" rx="0.8" fill={accent} fillOpacity="0.55" />
        {/* Shoulders */}
        <path
          d="M14 40 C15 35.8, 33 35.8, 34 40"
          fill="#1B202C"
          stroke={accent}
          strokeOpacity="0.35"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
      {(active || needsYou) && (
        <span
          className="absolute -right-0.5 -bottom-0.5 block rounded-full border-2 border-[var(--bg-canvas)]"
          style={{
            width: Math.max(8, Math.round(size * 0.25)),
            height: Math.max(8, Math.round(size * 0.25)),
            backgroundColor: needsYou ? 'var(--accent-primary)' : 'var(--color-success)',
          }}
        />
      )}
    </div>
  );
});

export function YouAvatar({ size = 48 }: { size?: number }) {
  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        boxShadow: '0 0 0 2px var(--accent-primary), 0 0 28px -6px var(--color-glow)',
      }}
    >
      <svg viewBox="0 0 48 48" width={size} height={size} className="rounded-full">
        <defs>
          <radialGradient id="you-grad" cx="30%" cy="22%" r="85%">
            <stop offset="0%" stopColor="#FB923C" stopOpacity="0.5" />
            <stop offset="65%" stopColor="#1B191E" />
            <stop offset="100%" stopColor="#0D0F14" />
          </radialGradient>
        </defs>
        <circle cx="24" cy="24" r="24" fill="url(#you-grad)" />
        <circle cx="24" cy="18.5" r="7.5" fill="#F2F3F5" />
        <path d="M10.5 41 C12 31.5, 36 31.5, 37.5 41" fill="#F2F3F5" />
        <circle cx="24" cy="18.5" r="7.5" fill="#F97316" fillOpacity="0.12" />
      </svg>
    </div>
  );
}
