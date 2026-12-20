import React, { useState } from 'react';
import { getFrameSpec, type AvatarFrameId } from '../utils/progression';

interface AvatarWithFrameProps {
  src?: string | null;
  alt: string;
  frameId?: AvatarFrameId | string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  fallbackInitials?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarWithFrameProps['size']>, string> = {
  xs: 'w-6 h-6 text-[9px]',
  sm: 'w-7 h-7 text-[10px]',
  md: 'w-9 h-9 text-xs',
  lg: 'w-11 h-11 text-sm',
  xl: 'w-16 h-16 text-lg',
};

const PAD_CLASSES: Record<NonNullable<AvatarWithFrameProps['size']>, string> = {
  xs: 'p-[1.5px]',
  sm: 'p-[2px]',
  md: 'p-[2px]',
  lg: 'p-[2.5px]',
  xl: 'p-[3px]',
};

export const AvatarWithFrame: React.FC<AvatarWithFrameProps> = ({
  src,
  alt,
  frameId,
  size = 'md',
  fallbackInitials,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const spec = getFrameSpec(frameId);
  const showImage = Boolean(src && !failed);
  const initials = (fallbackInitials || alt || 'GP').slice(0, 2).toUpperCase();

  return (
    <span
      title={`${alt} · ${spec.rankTitle}`}
      className={`relative inline-flex rounded-full shrink-0 ${PAD_CLASSES[size]} ${spec.ringCssClass} ${className}`}
    >
      <span
        className={`relative inline-flex items-center justify-center rounded-full overflow-hidden bg-gradient-to-b from-[#2A1F47] to-[#110E1A] text-purple-100 font-bold ${SIZE_CLASSES[size]}`}
      >
        {showImage ? (
          <img
            src={src!}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <span>{initials}</span>
        )}
      </span>
    </span>
  );
};
