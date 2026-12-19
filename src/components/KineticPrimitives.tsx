import React, { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import type { LivePerformanceTag } from '../utils/pcCompatibility';

/* ---------------- 1. Rolling Odometer Number Counter ---------------- */
interface RollingNumberProps {
  value: number;
  durationMs?: number;
  prefix?: string;
  suffix?: string;
  format?: 'comma' | 'raw';
  className?: string;
}

export const RollingNumber: React.FC<RollingNumberProps> = ({
  value,
  durationMs = 680,
  prefix = '',
  suffix = '',
  format = 'comma',
  className = '',
}) => {
  const { reducedMotion } = usePreferences();
  const [display, setDisplay] = useState<number>(value);
  const prevRef = useRef<number>(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    if (from === to) return;

    if (
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    ) {
      prevRef.current = to;
      setDisplay(to);
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(from + (to - from) * eased);
      setDisplay(current);
      if (t < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = to;
        setDisplay(to);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, durationMs, reducedMotion]);

  const formatted = format === 'comma' ? display.toLocaleString() : String(display);
  return (
    <span className={`font-mono tabular-nums inline-block ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

/* ---------------- 2. Color-Coded Performance Arc Meter ---------------- */
interface PerfMeterBadgeProps {
  tag: LivePerformanceTag;
  size?: 'xs' | 'sm' | 'md';
  showDetail?: boolean;
  className?: string;
}

export const PerfMeterBadge: React.FC<PerfMeterBadgeProps> = ({
  tag,
  size = 'xs',
  showDetail = false,
  className = '',
}) => {
  const pct =
    tag.tone === 'great'
      ? 0.94
      : tag.tone === 'good'
        ? 0.72
        : tag.tone === 'upscale'
          ? 0.5
          : 0.24;

  const strokeColor =
    tag.tone === 'great'
      ? '#10B981'
      : tag.tone === 'good'
        ? '#0EA5E9'
        : tag.tone === 'upscale'
          ? '#F59E0B'
          : '#F43F5E';

  const pillClasses =
    tag.tone === 'great'
      ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
      : tag.tone === 'good'
        ? 'border-sky-500/35 bg-sky-500/12 text-sky-700 dark:text-sky-300'
        : tag.tone === 'upscale'
          ? 'border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-300'
          : 'border-rose-500/35 bg-rose-500/12 text-rose-700 dark:text-rose-300';

  const radius = 8;
  const circumference = Math.PI * radius; // semicircle length
  const dashOffset = circumference * (1 - pct);

  const svgDim = size === 'md' ? 24 : size === 'sm' ? 20 : 16;

  return (
    <div
      title={tag.detail}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-mono tabular-nums ${pillClasses} ${className}`}
    >
      <svg
        width={svgDim}
        height={Math.round(svgDim * 0.65)}
        viewBox="0 0 22 14"
        aria-hidden="true"
        className="shrink-0 overflow-visible"
      >
        <path
          d="M 3 12 A 8 8 0 0 1 19 12"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.2"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 3 12 A 8 8 0 0 1 19 12"
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span
        className={`font-semibold truncate ${
          size === 'md' ? 'text-xs' : size === 'sm' ? 'text-[11px]' : 'text-[10px]'
        }`}
      >
        {tag.label}
      </span>
      {showDetail && (
        <span className="hidden sm:inline text-[10px] opacity-80 font-sans truncate">
          · {tag.detail}
        </span>
      )}
    </div>
  );
};

/* ---------------- 3. Smart Typography Poster Fallback ---------------- */
interface MediaPosterFallbackProps {
  title: string;
  storeLabel?: string;
  discountPercent?: number;
  statusBadge?: string;
  compact?: boolean;
}

export const MediaPosterFallback: React.FC<MediaPosterFallbackProps> = ({
  title,
  storeLabel,
  discountPercent,
  statusBadge,
  compact = false,
}) => {
  return (
    <div className="relative w-full h-full overflow-hidden bg-gradient-to-br from-[#231942] via-[#131022] to-[#0A0912] flex flex-col justify-between p-3.5 sm:p-4 text-left select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full blur-2xl opacity-45"
        style={{
          background:
            'radial-gradient(circle, var(--gp-accent-1, #7C3AED), transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-8 w-32 h-32 rounded-full blur-2xl opacity-35"
        style={{
          background:
            'radial-gradient(circle, var(--gp-accent-2, #0EA5E9), transparent 70%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-purple-200 backdrop-blur-sm">
          <Sparkles className="w-2.5 h-2.5 text-[#C084FC]" />
          {storeLabel || 'PC Edition'}
        </span>
        {discountPercent && discountPercent > 0 ? (
          <span className="rounded-md bg-emerald-500 px-2 py-0.5 font-mono text-[10px] font-extrabold text-white shadow">
            -{discountPercent}%
          </span>
        ) : statusBadge ? (
          <span className="rounded-md bg-sky-500/90 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow">
            {statusBadge}
          </span>
        ) : null}
      </div>

      <div className="relative z-10 space-y-1">
        <div
          className={`font-display font-extrabold text-white tracking-tight leading-tight line-clamp-2 drop-shadow ${
            compact ? 'text-sm' : 'text-base sm:text-lg'
          }`}
        >
          {title}
        </div>
        <div className="h-0.5 w-10 rounded-full bg-gradient-to-r from-[#A855F7] to-[#0EA5E9]" />
      </div>
    </div>
  );
};

/* ---------------- 4. Dark-Mode Shimmer Skeleton Card ---------------- */
interface ShimmerSkeletonCardProps {
  colSpan2?: boolean;
  variant?: 'game' | 'deal' | 'shelf';
}

export const ShimmerSkeletonCard: React.FC<ShimmerSkeletonCardProps> = ({
  colSpan2 = false,
  variant = 'deal',
}) => {
  if (variant === 'shelf') {
    return (
      <div className="shrink-0 w-[230px] sm:w-[255px] rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-[#12101B]/90 overflow-hidden">
        <div className="aspect-[16/9] gp-shimmer" />
        <div className="p-2.5 space-y-2">
          <div className="h-2.5 w-24 rounded gp-shimmer" />
          <div className="h-3.5 w-4/5 rounded gp-shimmer" />
          <div className="flex justify-between pt-1">
            <div className="h-3 w-20 rounded gp-shimmer" />
            <div className="h-3 w-12 rounded gp-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#13111B]/85 overflow-hidden ${
        colSpan2 ? 'md:col-span-2 grid grid-cols-1 md:grid-cols-12' : ''
      }`}
    >
      <div
        className={`${
          colSpan2 ? 'md:col-span-7 aspect-[16/9] md:aspect-auto md:min-h-[210px]' : 'aspect-[16/9]'
        } gp-shimmer`}
      />
      <div className={`${colSpan2 ? 'md:col-span-5' : ''} p-4 space-y-3`}>
        <div className="flex justify-between">
          <div className="h-3 w-24 rounded gp-shimmer" />
          <div className="h-3 w-14 rounded gp-shimmer" />
        </div>
        <div className="h-4 w-5/6 rounded gp-shimmer" />
        <div className="h-3 w-2/3 rounded gp-shimmer" />
        <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] flex justify-between">
          <div className="h-3.5 w-16 rounded gp-shimmer" />
          <div className="h-3.5 w-20 rounded gp-shimmer" />
        </div>
      </div>
    </div>
  );
};

/* ---------------- 5. Fly-to-Wishlist Motion Feedback Overlay ---------------- */
interface FlyTicket {
  id: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  coverSrc?: string;
}

export function dispatchWishlistFly(sourceEl: HTMLElement | null, coverSrc?: string): void {
  if (typeof window === 'undefined' || !sourceEl) return;
  const rect = sourceEl.getBoundingClientRect();
  window.dispatchEvent(
    new CustomEvent('gp:wishlist-fly', {
      detail: {
        startX: rect.left + rect.width / 2,
        startY: rect.top + rect.height / 2,
        coverSrc,
      },
    })
  );
}

export const FlyToWishlistOverlay: React.FC = () => {
  const { reducedMotion } = usePreferences();
  const [tickets, setTickets] = useState<FlyTicket[]>([]);

  useEffect(() => {
    const handler = (ev: Event) => {
      if (
        reducedMotion ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const detail = (ev as CustomEvent<{ startX: number; startY: number; coverSrc?: string }>)
        .detail;
      if (!detail) return;
      const target = document.querySelector('[data-gp-wishlist-target]');
      if (!target) return;
      const targetRect = target.getBoundingClientRect();
      const id = Date.now() + Math.random();
      const ticket: FlyTicket = {
        id,
        startX: detail.startX,
        startY: detail.startY,
        endX: targetRect.left + targetRect.width / 2,
        endY: targetRect.top + targetRect.height / 2,
        coverSrc: detail.coverSrc,
      };
      setTickets((prev) => [...prev.slice(-4), ticket]);

      // Pulse target badge shortly before arrival
      window.setTimeout(() => {
        target.classList.add('gp-wishlist-target-pop');
        window.setTimeout(() => {
          target.classList.remove('gp-wishlist-target-pop');
        }, 420);
      }, 460);

      window.setTimeout(() => {
        setTickets((prev) => prev.filter((t) => t.id !== id));
      }, 650);
    };

    window.addEventListener('gp:wishlist-fly', handler);
    return () => window.removeEventListener('gp:wishlist-fly', handler);
  }, [reducedMotion]);

  if (tickets.length === 0) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
      {tickets.map((t) => (
        <FlyParticle key={t.id} ticket={t} />
      ))}
    </div>
  );
};

const FlyParticle: React.FC<{ ticket: FlyTicket }> = ({ ticket }) => {
  const [launched, setLaunched] = useState(false);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setLaunched(true));
    });
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const dx = ticket.endX - ticket.startX;
  const dy = ticket.endY - ticket.startY;

  return (
    <div
      style={{
        left: `${ticket.startX}px`,
        top: `${ticket.startY}px`,
        transform: launched
          ? `translate3d(${dx}px, ${dy}px, 0) scale(0.35)`
          : 'translate3d(-18px, -18px, 0) scale(1)',
        opacity: launched ? 0.15 : 0.98,
        transition:
          'transform 540ms cubic-bezier(0.22, 1, 0.36, 1), opacity 540ms ease-in',
      }}
      className="fixed w-9 h-9 -ml-4 -mt-4 rounded-xl overflow-hidden border-2 border-[#C084FC] bg-[#161124] shadow-[0_0_24px_rgba(168,85,247,0.8)]"
    >
      {ticket.coverSrc ? (
        <img
          src={ticket.coverSrc}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-[#7C3AED] to-[#EC4899]" />
      )}
    </div>
  );
};
