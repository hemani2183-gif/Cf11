import React, { useId } from 'react';

interface GPLogoMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<GPLogoMarkProps['size']>, string> = {
  sm: 'w-9 h-9',
  md: 'w-14 h-14',
  lg: 'w-24 h-24',
};

export const GPLogoMark: React.FC<GPLogoMarkProps> = ({
  size = 'md',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const ringGradId = `gp-ring-${uid}`;
  const coreGradId = `gp-core-${uid}`;
  const shineGradId = `gp-shine-${uid}`;

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${SIZE_CLASSES[size]} ${className}`}
    >
      {/* Bright Multi-Hue Outer Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1.5 rounded-full bg-gradient-to-tr from-[#FF2A85]/55 via-[#A855F7]/55 to-[#22D3EE]/55 blur-md opacity-85"
      />
      <svg
        viewBox="0 0 120 120"
        className="relative w-full h-full drop-shadow-[0_6px_18px_rgba(168,85,247,0.48)]"
        fill="none"
        role="img"
        aria-label="GAMER's PARADISE GP circle logo"
      >
        <defs>
          <linearGradient id={ringGradId} x1="8" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22D3EE" />
            <stop offset="50%" stopColor="#A855F7" />
            <stop offset="100%" stopColor="#FF2E93" />
          </linearGradient>
          <radialGradient id={coreGradId} cx="35%" cy="28%" r="78%">
            <stop offset="0%" stopColor="#F43F5E" />
            <stop offset="48%" stopColor="#9333EA" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </radialGradient>
          <linearGradient id={shineGradId} x1="60" y1="12" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Outer bright gradient ring */}
        <circle cx="60" cy="60" r="56" fill={`url(#${ringGradId})`} />

        {/* Crisp inner dark separator + vibrant circular core */}
        <circle cx="60" cy="60" r="50" fill="#120E1D" />
        <circle cx="60" cy="60" r="46" fill={`url(#${coreGradId})`} />

        {/* Glossy upper specular highlight */}
        <ellipse cx="60" cy="36" rx="34" ry="20" fill={`url(#${shineGradId})`} />

        {/* Bold geometric GP monogram */}
        <text
          x="60"
          y="74"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="44"
          fontWeight="900"
          letterSpacing="-1.5"
          fontFamily="Outfit, Plus Jakarta Sans, sans-serif"
          style={{ paintOrder: 'stroke', stroke: 'rgba(18, 14, 29, 0.45)', strokeWidth: '4px' }}
        >
          GP
        </text>
      </svg>
    </div>
  );
};
