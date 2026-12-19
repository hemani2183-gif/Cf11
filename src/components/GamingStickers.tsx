import React, { useEffect, useState } from 'react';

export interface StickerDef {
  id: string;
  label: string;
  tagline: string;
  accent: string;
  renderSvg: (className?: string) => React.ReactNode;
}

const STICKER_COUNTS_KEY = 'gp_sticker_clicks_v1';
const ACTIVE_STICKER_KEY = 'gp_active_corner_sticker_v1';

export const GAMING_STICKERS: StickerDef[] = [
  {
    id: 'controller',
    label: 'Pro Pad',
    tagline: 'Controller Ready',
    accent: '#8B5CF6',
    renderSvg: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 36c-3 7-1 15 5 17 4.5 1.5 9-3.5 12-8 1.5-2.2 3.5-3 6-3h-6 6c2.5 0 4.5.8 6 3 3 4.5 7.5 9.5 12 8 6-2 8-10 5-17l-4-11c-2.2-6-7.5-9.5-14-9.5H30c-6.5 0-11.8 3.5-14 9.5L12 36Z"
          fill="#1E1B4B"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M15 36c-2.4 5.5-.8 11.8 3.6 13.3 3.2 1 6.5-2.5 9-6 1.5-2.2 3.5-3.3 6.4-3.3h-4 4c2.9 0 4.9 1.1 6.4 3.3 2.5 3.5 5.8 7 9 6 4.4-1.5 6-7.8 3.6-13.3l-3.6-9.8c-1.8-4.7-6-7.7-11.2-7.7H29.8c-5.2 0-9.4 3-11.2 7.7L15 36Z"
          fill="url(#padGrad)"
        />
        <path d="M22 26v10M17 31h10" stroke="#F8FAFC" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="42" cy="27" r="2.2" fill="#38BDF8" />
        <circle cx="47" cy="31" r="2.2" fill="#F43F5E" />
        <circle cx="42" cy="35" r="2.2" fill="#10B981" />
        <circle cx="37" cy="31" r="2.2" fill="#F59E0B" />
        <defs>
          <linearGradient id="padGrad" x1="12" y1="18" x2="52" y2="50" gradientUnits="userSpaceOnUse">
            <stop stopColor="#7C3AED" />
            <stop offset="1" stopColor="#2563EB" />
          </linearGradient>
        </defs>
      </svg>
    ),
  },
  {
    id: 'gg-trophy',
    label: 'GG Trophy',
    tagline: 'GOTY Vibes',
    accent: '#F59E0B',
    renderSvg: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M20 12h24v14c0 7.2-5.4 13-12 13s-12-5.8-12-13V12Z"
          fill="#F59E0B"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M20 16h-6c0 8 2.5 13 6.5 14M44 16h6c0 8-2.5 13-6.5 14"
          stroke="#FBBF24"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M32 39v9M22 48h20v5H22v-5Z"
          fill="#D97706"
          stroke="#FFFFFF"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M32 17l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7L32 17Z"
          fill="#FEF3C7"
        />
      </svg>
    ),
  },
  {
    id: 'fps-bolt',
    label: '144Hz FPS',
    tagline: 'Ultra Smooth',
    accent: '#10B981',
    renderSvg: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M35 8L15 36h15l-3 20 22-29H34L35 8Z"
          fill="#10B981"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <path
          d="M33.5 13L19 34h12.5l-2 14.5L45 29H32.5l1-16Z"
          fill="#34D399"
        />
      </svg>
    ),
  },
  {
    id: 'headset',
    label: 'Esports Audio',
    tagline: 'Spatial 3D Sound',
    accent: '#EC4899',
    renderSvg: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M14 35v-4a18 18 0 0 1 36 0v4"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M14 35v-4a18 18 0 0 1 36 0v4"
          stroke="#EC4899"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <rect x="10" y="31" width="9" height="17" rx="4.5" fill="#BE185D" stroke="#FFFFFF" strokeWidth="2.8" />
        <rect x="45" y="31" width="9" height="17" rx="4.5" fill="#BE185D" stroke="#FFFFFF" strokeWidth="2.8" />
        <path d="M47 46c-2 6-7 9-14 9" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'wasd',
    label: 'WASD Pro',
    tagline: 'PC Master Rig',
    accent: '#0EA5E9',
    renderSvg: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect x="24" y="12" width="16" height="16" rx="4" fill="#0EA5E9" stroke="#FFFFFF" strokeWidth="2.8" />
        <rect x="8" y="32" width="16" height="16" rx="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2.8" />
        <rect x="24" y="32" width="16" height="16" rx="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2.8" />
        <rect x="40" y="32" width="16" height="16" rx="4" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2.8" />
        <text x="32" y="23" fill="#FFFFFF" fontSize="8.5" fontWeight="800" textAnchor="middle">W</text>
        <text x="16" y="43" fill="#FFFFFF" fontSize="8.5" fontWeight="800" textAnchor="middle">A</text>
        <text x="32" y="43" fill="#FFFFFF" fontSize="8.5" fontWeight="800" textAnchor="middle">S</text>
        <text x="48" y="43" fill="#FFFFFF" fontSize="8.5" fontWeight="800" textAnchor="middle">D</text>
      </svg>
    ),
  },
  {
    id: 'crosshair',
    label: 'Ace Aim',
    tagline: 'Clutch Shots',
    accent: '#F43F5E',
    renderSvg: (className = 'w-8 h-8') => (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="20" fill="#881337" stroke="#FFFFFF" strokeWidth="3.2" />
        <circle cx="32" cy="32" r="12" stroke="#FB7185" strokeWidth="2.5" />
        <path d="M32 8v10M32 46v10M8 32h10M46 32h10" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
        <circle cx="32" cy="32" r="3.5" fill="#F43F5E" />
      </svg>
    ),
  },
];

export function readStickerCounts(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STICKER_COUNTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/**
 * Interactive die-cut vector corner sticker (no AI raster images).
 * Clicking pops a playful animation, updates saved reactions, and cycles to the next gaming sticker.
 */
export const CornerGamingSticker: React.FC<{
  defaultStickerId: string;
  className?: string;
}> = ({ defaultStickerId, className = '' }) => {
  const initialIdx = Math.max(
    0,
    GAMING_STICKERS.findIndex((s) => s.id === defaultStickerId)
  );
  const [idx, setIdx] = useState(initialIdx);
  const [popping, setPopping] = useState(false);

  const sticker = GAMING_STICKERS[idx % GAMING_STICKERS.length];

  const handleClick = () => {
    setPopping(true);
    setIdx((prev) => (prev + 1) % GAMING_STICKERS.length);
    window.setTimeout(() => setPopping(false), 320);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      title={`${sticker.label} Sticker — Click to swap sticker`}
      aria-label={`${sticker.label} gaming sticker — click to cycle sticker`}
      className={`group inline-flex items-center justify-center rounded-xl p-1 transition-transform duration-200 hover:scale-110 hover:-rotate-6 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] ${
        popping ? 'scale-125 rotate-12' : '-rotate-6'
      } ${className}`}
    >
      <span className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]">
        {sticker.renderSvg('w-9 h-9 sm:w-11 sm:h-11')}
      </span>
    </button>
  );
};

/**
 * Interactive Die-Cut Sticker Bar — lets users tap stickers for instant tactile pops & saved counts.
 */
export const InteractiveStickerBar: React.FC = () => {
  const [counts, setCounts] = useState<Record<string, number>>(() => readStickerCounts());
  const [activeId, setActiveId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'controller';
    return window.localStorage.getItem(ACTIVE_STICKER_KEY) || 'controller';
  });
  const [bouncingId, setBouncingId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STICKER_COUNTS_KEY, JSON.stringify(counts));
    } catch {
      // Ignore storage quota errors
    }
  }, [counts]);

  const handleTapSticker = (sticker: StickerDef) => {
    setActiveId(sticker.id);
    setBouncingId(sticker.id);
    try {
      window.localStorage.setItem(ACTIVE_STICKER_KEY, sticker.id);
    } catch {
      // Ignore
    }
    setCounts((prev) => ({
      ...prev,
      [sticker.id]: (prev[sticker.id] || 0) + 1,
    }));
    window.setTimeout(() => setBouncingId(null), 320);
  };

  const activeSticker =
    GAMING_STICKERS.find((s) => s.id === activeId) || GAMING_STICKERS[0];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/75 dark:bg-[#141022]/80 px-3.5 py-2.5">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
          Interactive Gamer Stickers:
        </span>
        <span
          className="text-xs font-medium truncate"
          style={{ color: activeSticker.accent }}
        >
          {activeSticker.tagline}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        {GAMING_STICKERS.map((st) => {
          const isActive = st.id === activeId;
          const isBouncing = st.id === bouncingId;
          const count = counts[st.id] || 0;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => handleTapSticker(st)}
              title={`Tap ${st.label} sticker (${st.tagline})`}
              aria-label={`Tap ${st.label} sticker`}
              style={
                isActive
                  ? {
                      borderColor: st.accent,
                      boxShadow: `0 4px 16px -4px ${st.accent}80`,
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95 ${
                isBouncing ? 'scale-115 -rotate-6' : ''
              } ${
                isActive
                  ? 'bg-slate-900 text-white dark:bg-white/[0.12] dark:text-white'
                  : 'border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300'
              }`}
            >
              {st.renderSvg('w-6 h-6 shrink-0')}
              <span className="hidden sm:inline">{st.label}</span>
              {count > 0 && (
                <span className="font-mono tabular-nums text-[10px] opacity-85">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
