import React from 'react';
import { Globe } from 'lucide-react';

interface StudioLogoMarkProps {
  studioId: string;
  studioName?: string;
  sizeClass?: string;
}

const STUDIO_DISPLAY_NAMES: Record<string, string> = {
  rockstar: 'Rockstar Games',
  ea: 'Electronic Arts',
  ubisoft: 'Ubisoft',
  cdpr: 'CD PROJEKT RED',
  valve: 'Valve',
  playstation: 'PlayStation PC',
  bethesda: 'Bethesda',
  capcom: 'Capcom',
  xbox: 'Xbox Game Studios',
  'square-enix': 'Square Enix',
  '2k': '2K Games',
  'bandai-namco': 'Bandai Namco',
  'warner-lego': 'Warner Bros. & LEGO',
  'ioi-action': 'IO Interactive · 007',
};

const WIDE_LOGOS = new Set([
  'cdpr',
  'valve',
  'bethesda',
  'capcom',
  'square-enix',
  'bandai-namco',
  'ioi-action',
]);

export const StudioLogoMark: React.FC<StudioLogoMarkProps> = ({
  studioId,
  studioName,
  sizeClass = 'w-full h-full',
}) => {
  if (studioId === 'community-verified') {
    return (
      <div
        className={`${sizeClass} flex items-center justify-center text-emerald-400`}
        title={studioName || 'Global Community Verified'}
      >
        <Globe className="w-3/4 h-3/4 stroke-[1.8]" />
      </div>
    );
  }

  const safeId = STUDIO_DISPLAY_NAMES[studioId] ? studioId : 'rockstar';
  const label = studioName || STUDIO_DISPLAY_NAMES[safeId] || 'Developer';
  const isWide = WIDE_LOGOS.has(safeId);

  return (
    <img
      src={`/assets/logos/${safeId}.svg`}
      alt={`${label} official logo`}
      loading="lazy"
      className={`${sizeClass} object-contain select-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] ${
        isWide ? 'p-1 sm:p-1.5' : 'p-0.5 sm:p-1'
      }`}
    />
  );
};
