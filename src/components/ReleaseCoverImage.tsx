import React, { useEffect, useState } from 'react';
import { HardDriveDownload } from 'lucide-react';
import {
  fetchLiveOfficialCover,
  getCategoryLocalCover,
  getReleaseCoverDataUrl,
  isGenericPlaceholderCoverUrl,
  resolveStaticOfficialAppCover,
} from '../lib/releaseCovers';
import type { ReleaseCategory } from '../types/release';

interface ReleaseCoverImageProps {
  coverImageUrl: string;
  title: string;
  category: ReleaseCategory;
  downloadUrl?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

type RenderStage = 'primary' | 'official_static' | 'official_live' | 'local' | 'failed';

export const ReleaseCoverImage: React.FC<ReleaseCoverImageProps> = ({
  coverImageUrl,
  title,
  category,
  downloadUrl,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [liveOfficialUrl, setLiveOfficialUrl] = useState<string | null>(null);
  const [stage, setStage] = useState<RenderStage>('primary');
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);

  const trimmed = (coverImageUrl || '').trim();
  const firestoreMatch = trimmed.match(/^\/gp-cover\/([a-zA-Z0-9_-]+)$/);
  const firestoreCoverId = firestoreMatch?.[1] || null;
  const staticOfficial = resolveStaticOfficialAppCover(title);
  const localSrc = getCategoryLocalCover(category);

  useEffect(() => {
    let active = true;
    setNaturalSize(null);
    setLiveOfficialUrl(null);

    if (firestoreCoverId) {
      setStage('primary');
      setResolvedUrl(null);
      void getReleaseCoverDataUrl(firestoreCoverId).then((dataUrl) => {
        if (!active) return;
        if (dataUrl) {
          setResolvedUrl(dataUrl);
          setStage('primary');
        } else if (staticOfficial) {
          setStage('official_static');
        } else {
          setStage('official_live');
        }
      });
      return () => {
        active = false;
      };
    }

    if (isGenericPlaceholderCoverUrl(trimmed)) {
      if (staticOfficial) {
        setResolvedUrl(staticOfficial);
        setStage('official_static');
      } else {
        setResolvedUrl(null);
        setStage('official_live');
      }
      return () => {
        active = false;
      };
    }

    setResolvedUrl(trimmed);
    setStage('primary');
    return () => {
      active = false;
    };
  }, [trimmed, firestoreCoverId, staticOfficial]);

  useEffect(() => {
    if (stage !== 'official_live') return;
    let active = true;
    void fetchLiveOfficialCover(title, downloadUrl).then((foundUrl) => {
      if (!active) return;
      if (foundUrl) {
        setLiveOfficialUrl(foundUrl);
      } else {
        setStage('local');
      }
    });
    return () => {
      active = false;
    };
  }, [stage, title, downloadUrl]);

  let activeSrc: string | null = null;
  if (stage === 'primary') {
    activeSrc = resolvedUrl;
  } else if (stage === 'official_static') {
    activeSrc = staticOfficial;
  } else if (stage === 'official_live') {
    activeSrc = liveOfficialUrl;
  } else if (stage === 'local') {
    activeSrc = localSrc;
  }

  const handleImageError = () => {
    setNaturalSize(null);
    if (stage === 'primary') {
      if (staticOfficial && staticOfficial !== resolvedUrl) {
        setStage('official_static');
      } else {
        setStage('official_live');
      }
      return;
    }
    if (stage === 'official_static') {
      setStage('official_live');
      return;
    }
    if (stage === 'official_live') {
      setStage('local');
      return;
    }
    setStage('failed');
  };

  if (
    (stage === 'primary' && firestoreCoverId && !resolvedUrl) ||
    (stage === 'official_live' && !liveOfficialUrl)
  ) {
    return (
      <div className="w-full h-full animate-pulse bg-gradient-to-br from-[#1C212A] to-[#12151B]" />
    );
  }

  if (stage === 'failed' || !activeSrc) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1C212A] to-[#12151B] p-6">
        <HardDriveDownload className="w-8 h-8 text-[#C084FC]/70" />
        {fallbackLabel && (
          <span className="text-xs text-slate-400 text-center truncate max-w-full">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  const isSquareOrIcon =
    naturalSize !== null &&
    (naturalSize.h > naturalSize.w ||
      naturalSize.w / naturalSize.h > 2.15 ||
      Math.abs(naturalSize.w - naturalSize.h) <= Math.max(naturalSize.w, naturalSize.h) * 0.25);

  const isLogoOrBoxArt =
    activeSrc.endsWith('.ico') ||
    activeSrc.includes('favicon') ||
    (activeSrc.includes('/assets/releases/') && (naturalSize === null || isSquareOrIcon)) ||
    isSquareOrIcon;

  if (isLogoOrBoxArt) {
    return (
      <div className="relative w-full h-full overflow-hidden bg-[#0E1017] flex items-center justify-center">
        <img
          src={activeSrc}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover scale-125 blur-2xl opacity-35"
        />
        <div className="relative z-10 w-[62%] max-w-[144px] aspect-square rounded-2xl bg-[#161324]/95 border border-white/15 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_12px_24px_rgba(0,0,0,0.55)] flex items-center justify-center overflow-hidden transition-transform duration-200 ease-out group-hover:scale-[1.04]">
          <img
            src={activeSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            onLoad={(e) =>
              setNaturalSize({
                w: e.currentTarget.naturalWidth,
                h: e.currentTarget.naturalHeight,
              })
            }
            onError={handleImageError}
            className="w-full h-full object-contain rounded-lg"
          />
        </div>
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={(e) =>
        setNaturalSize({
          w: e.currentTarget.naturalWidth,
          h: e.currentTarget.naturalHeight,
        })
      }
      onError={handleImageError}
      className={className}
    />
  );
};
