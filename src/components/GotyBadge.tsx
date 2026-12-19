import React from 'react';
import { Trophy } from 'lucide-react';

interface GotyBadgeProps {
  year?: number;
  award?: string;
  compact?: boolean;
  className?: string;
}

export const GotyBadge: React.FC<GotyBadgeProps> = ({
  year,
  award,
  compact = false,
  className = '',
}) => {
  const titleText = award
    ? `${award}${year ? ` (${year})` : ''}`
    : `Game of the Year${year ? ` ${year}` : ''}`;

  if (compact) {
    return (
      <span
        title={titleText}
        className={`gp-goty-badge inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9px] font-extrabold tracking-wide leading-none whitespace-nowrap shrink-0 select-none ${className}`}
      >
        <Trophy className="w-2.5 h-2.5 shrink-0 stroke-[2.6]" aria-hidden="true" />
        <span>{year ? `GOTY ${year}` : 'GOTY'}</span>
      </span>
    );
  }

  return (
    <span
      title={titleText}
      className={`gp-goty-badge inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[9.5px] sm:text-[10.5px] font-extrabold tracking-wide leading-none whitespace-nowrap shrink-0 select-none ${className}`}
    >
      <Trophy className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 stroke-[2.6]" aria-hidden="true" />
      <span>{year ? `GOTY ${year}` : 'GOTY'}</span>
    </span>
  );
};

interface GotyHeroCrestProps {
  year?: number;
  award?: string;
  className?: string;
}

export const GotyHeroCrest: React.FC<GotyHeroCrestProps> = ({
  year,
  award,
  className = '',
}) => (
  <div
    title={award || 'Official Game of the Year Winner'}
    className={`gp-goty-badge inline-flex items-center gap-1.5 sm:gap-2 rounded-full px-3 sm:px-3.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-extrabold tracking-wide leading-none whitespace-nowrap shrink-0 select-none ${className}`}
  >
    <Trophy className="w-3.5 h-3.5 shrink-0 stroke-[2.6]" aria-hidden="true" />
    <span>{year ? `Game of the Year ${year}` : 'Game of the Year'}</span>
  </div>
);
