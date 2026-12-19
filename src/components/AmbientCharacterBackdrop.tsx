import React, { useEffect, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';

interface BackdropFigure {
  id: string;
  src: string;
  glowTint: string;
}

const RIGHT_SIDE_CHARACTERS: BackdropFigure[] = [
  { id: 'wukong-outer', src: '/assets/avatars/wukong.png', glowTint: 'rgba(217, 119, 6, 0.28)' },
  { id: 'kratos-outer', src: '/assets/avatars/kratos.png', glowTint: 'rgba(239, 68, 68, 0.28)' },
  { id: 'geralt-outer', src: '/assets/avatars/geralt.png', glowTint: 'rgba(148, 163, 184, 0.26)' },
  { id: 'master-chief-outer', src: '/assets/avatars/master_chief.png', glowTint: 'rgba(16, 185, 129, 0.28)' },
  { id: 'solid-snake-outer', src: '/assets/avatars/solid_snake.png', glowTint: 'rgba(59, 130, 246, 0.28)' },
  { id: 'doom-slayer-outer', src: '/assets/avatars/doom_slayer.png', glowTint: 'rgba(249, 115, 22, 0.28)' },
  { id: '2b-outer', src: '/assets/avatars/2b_nier.png', glowTint: 'rgba(168, 85, 247, 0.28)' },
];

const LEFT_SIDE_CHARACTERS: BackdropFigure[] = [
  { id: 'spider-man-outer', src: '/assets/avatars/spider_man.png', glowTint: 'rgba(225, 29, 72, 0.26)' },
  { id: 'cloud-outer', src: '/assets/avatars/cloud_strife.png', glowTint: 'rgba(14, 165, 233, 0.28)' },
  { id: 'aloy-outer', src: '/assets/avatars/aloy.png', glowTint: 'rgba(14, 165, 233, 0.26)' },
  { id: 'dante-outer', src: '/assets/avatars/dante.png', glowTint: 'rgba(225, 29, 72, 0.28)' },
  { id: 'lara-outer', src: '/assets/avatars/lara_croft.png', glowTint: 'rgba(16, 185, 129, 0.26)' },
  { id: 'john-marston-outer', src: '/assets/avatars/john_marston.png', glowTint: 'rgba(245, 158, 11, 0.28)' },
  { id: 'agent-47-outer', src: '/assets/avatars/agent_47.png', glowTint: 'rgba(99, 102, 241, 0.26)' },
];

/**
 * Wide-viewport outer flank characters & gaming gear silhouettes.
 * Shown only on 2xl+ screens (>= 1536px) so they never overlap or collide with
 * cards on laptops/standard 1280-1440px monitors. Strictly non-clickable.
 */
export const AmbientCharacterBackdrop: React.FC = () => {
  const { showSideCharacters, reducedMotion } = usePreferences();
  const [idx, setIdx] = useState(0);
  const [scrollOpacity, setScrollOpacity] = useState(1);
  const [pointerShift, setPointerShift] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || osReduced) return;

    const timer = window.setInterval(() => {
      setIdx((prev) => prev + 1);
    }, 12000);

    return () => window.clearInterval(timer);
  }, [reducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      const y = window.scrollY || 0;
      // Stay full-strength at hero top, smoothly fade out between 220px and 600px
      const next = Math.max(0, Math.min(1, 1 - (y - 220) / 380));
      setScrollOpacity(next);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion || osReduced || typeof window === 'undefined') {
      setPointerShift({ x: 0, y: 0 });
      return;
    }

    let raf = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(() => {
        setPointerShift({ x: nx * 12, y: ny * 8 });
      });
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [reducedMotion]);

  if (!showSideCharacters || scrollOpacity <= 0.02) return null;

  const leftChar = LEFT_SIDE_CHARACTERS[idx % LEFT_SIDE_CHARACTERS.length];
  const rightChar = RIGHT_SIDE_CHARACTERS[idx % RIGHT_SIDE_CHARACTERS.length];

  return (
    <div
      aria-hidden="true"
      style={{
        opacity: scrollOpacity,
        transition: 'opacity 180ms ease-out',
      }}
      className="pointer-events-none select-none fixed inset-x-0 top-14 h-[760px] z-0 overflow-hidden hidden 2xl:block"
    >
      {/* Left Outer Wing */}
      <div
        className="absolute left-0 top-6 h-[640px] w-[250px]"
        style={{
          transform: `translate3d(${(-pointerShift.x).toFixed(1)}px, ${(pointerShift.y * 0.7).toFixed(1)}px, 0)`,
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          className="absolute top-24 -left-10 w-[250px] h-[380px] rounded-full blur-[85px] opacity-35 dark:opacity-75 transition-colors duration-1000"
          style={{
            background: `radial-gradient(circle at 40% 50%, ${leftChar.glowTint}, transparent 72%)`,
          }}
        />
        <img
          key={leftChar.id}
          src={leftChar.src}
          alt=""
          draggable={false}
          style={{
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0.35) 84%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0.35) 84%, transparent 100%)',
          }}
          className="animate-soft-reveal relative z-10 h-full w-full object-contain object-left-bottom opacity-35 dark:opacity-80 drop-shadow-[0_18px_36px_rgba(0,0,0,0.8)]"
        />
      </div>

      {/* Right Outer Wing */}
      <div
        className="absolute right-0 top-6 h-[640px] w-[250px]"
        style={{
          transform: `translate3d(${(pointerShift.x).toFixed(1)}px, ${(-pointerShift.y * 0.7).toFixed(1)}px, 0)`,
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          className="absolute top-24 -right-10 w-[250px] h-[380px] rounded-full blur-[85px] opacity-35 dark:opacity-75 transition-colors duration-1000"
          style={{
            background: `radial-gradient(circle at 60% 50%, ${rightChar.glowTint}, transparent 72%)`,
          }}
        />
        <img
          key={rightChar.id}
          src={rightChar.src}
          alt=""
          draggable={false}
          style={{
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0.35) 84%, transparent 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,1) 58%, rgba(0,0,0,0.35) 84%, transparent 100%)',
          }}
          className="animate-soft-reveal relative z-10 h-full w-full object-contain object-right-bottom opacity-35 dark:opacity-80 drop-shadow-[0_18px_36px_rgba(0,0,0,0.85)]"
        />
      </div>
    </div>
  );
};
