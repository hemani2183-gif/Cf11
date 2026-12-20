import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Bookmark,
  Check,
  ExternalLink,
  Eye,
  Film,
  Gamepad2,
  Gauge,
  GitCompareArrows,
  HardDrive,
  Images,
  Layers,
  Star,
  Store,
  Tag,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGamerTools } from '../context/GamerToolsContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  estimateGameSizeGb,
  formatDownloadTime,
  formatFallbackStorePrice,
  getGameSubscriptions,
  getMultiplayerCrossplayInfo,
} from '../data/gameIntelligence';
import { estimateGamePerformanceTag } from '../utils/pcCompatibility';
import {
  fetchSteamGamePreview,
  getGotyMeta,
  steamPreviewMemoryCache,
  type SteamGamePreview,
  type SteamPriceInfo,
  type StoreLink,
  type StudioGame,
} from '../data/studioGames';
import { TrailerVideoPlayer } from './TrailerVideoPlayer';
import { GotyBadge } from './GotyBadge';
import { PerfMeterBadge, dispatchWishlistFly } from './KineticPrimitives';
import { playHoverTick, playSuccessChime } from '../utils/uiAudio';

interface StudioGameCardProps {
  game: StudioGame;
  index: number;
  columnsOnLg?: 2 | 3;
  layoutVariant?: 'card' | 'compact-row';
  liveSteamPrice?: SteamPriceInfo | null;
  onOpenDetails: (game: StudioGame) => void;
  onQuickView?: (game: StudioGame) => void;
  onRemove?: (game: StudioGame) => void;
}

export const StudioGameCard: React.FC<StudioGameCardProps> = ({
  game,
  index,
  columnsOnLg = 2,
  layoutVariant = 'card',
  liveSteamPrice,
  onOpenDetails,
  onQuickView,
  onRemove,
}) => {
  const officialCover = game.coverImage
    ? game.coverImage
    : game.steamAppId
      ? `/api/thumb?url=${encodeURIComponent(
          `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.steamAppId}/header.jpg`
        )}`
      : game.fallbackImages[0];

  const { currency, internetMbps, reducedMotion } = usePreferences();
  const {
    pcRig,
    liveEpicFreeTitles,
    backlogMap,
    setGameBacklogStatus,
    compareIds,
    toggleCompareGame,
    setFocusedGameId,
  } = useGamerTools();

  const cacheKey = game.steamAppId ? `${currency}:${game.steamAppId}` : '';

  const cardRef = useRef<HTMLElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const gotyPopoverRef = useRef<HTMLDivElement | null>(null);
  const hoverVideoTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const [imgSrc, setImgSrc] = useState(officialCover);
  const [hovered, setHovered] = useState(false);
  const [inlineVideoActive, setInlineVideoActive] = useState(false);
  const [inlineMuted, setInlineMuted] = useState(true);
  const [wishlistBurst, setWishlistBurst] = useState(false);
  const [popoverMediaMode, setPopoverMediaMode] = useState<'screenshots' | 'trailer'>('screenshots');
  const [liveData, setLiveData] = useState<SteamGamePreview | null>(() =>
    cacheKey ? steamPreviewMemoryCache.get(cacheKey) || null : null
  );
  const [activeShotIndex, setActiveShotIndex] = useState(0);
  const backlogStatus = backlogMap[game.id]?.status || null;
  const isCompared = compareIds.includes(game.id);
  const gotyMeta = getGotyMeta(game);
  const isGoty = Boolean(gotyMeta);
  const [gotyPopoverLayout, setGotyPopoverLayout] = useState<{
    isDesktop: boolean;
    top: number;
    left: number;
    side: 'left' | 'right';
    arrowTopPx: number;
    maxHeight: number;
  }>({
    isDesktop: true,
    top: 12,
    left: 12,
    side: 'right',
    arrowTopPx: 180,
    maxHeight: 560,
  });

  useEffect(() => {
    setImgSrc(officialCover);
  }, [officialCover]);

  useEffect(() => {
    setLiveData(cacheKey ? steamPreviewMemoryCache.get(cacheKey) || null : null);
  }, [cacheKey]);

  const previewShots =
    liveData && liveData.screenshots.length > 0
      ? liveData.screenshots.slice(0, 4)
      : [imgSrc, ...game.fallbackImages.filter((u) => u !== imgSrc)].slice(0, 4);

  useEffect(() => {
    if (!hovered || !game.steamAppId || !cacheKey) return;

    const cached = steamPreviewMemoryCache.get(cacheKey);
    if (cached) {
      setLiveData(cached);
      return;
    }

    let cancelled = false;
    void fetchSteamGamePreview(game.steamAppId, currency).then((data) => {
      if (!cancelled && data) {
        setLiveData(data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hovered, game.steamAppId, cacheKey, currency]);

  useEffect(() => {
    if (!hovered || previewShots.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveShotIndex((prev) => (prev + 1) % previewShots.length);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [hovered, previewShots.length]);

  const activeTags = Array.from(
    new Set([
      ...(liveData?.genres || []),
      ...(liveData?.categories || []),
      ...game.tags,
    ])
  ).slice(0, 5);

  const releaseDateText = liveData?.releaseDate || game.releaseDateFallback;
  const reviewLabel = liveData?.reviewDesc || game.reviewFallback;
  const reviewCount = liveData?.totalReviews;
  const popoverDescription = liveData?.shortDescription || game.summary;
  const effectiveSteamPrice = liveData?.priceInfo || liveSteamPrice || null;

  const perfTag = estimateGamePerformanceTag(
    pcRig,
    game,
    liveData?.minimumSpecs || game.fallbackMinSpecs || [],
    liveData?.recommendedSpecs || game.fallbackRecSpecs || []
  );
  const subMatches = getGameSubscriptions(game, liveEpicFreeTitles);
  const installSizeGb = estimateGameSizeGb(
    game,
    liveData?.minimumSpecs || game.fallbackMinSpecs,
    liveData?.recommendedSpecs || game.fallbackRecSpecs
  );
  const downloadEta = formatDownloadTime(installSizeGb, internetMbps);
  const coopInfo = getMultiplayerCrossplayInfo(game);

  const showPopoverLeft =
    columnsOnLg === 3 ? index % 3 === 2 : index % 2 === 1;

  const getStoreDisplayPrice = (link: StoreLink) => {
    if (link.label === 'Steam' && effectiveSteamPrice?.price) {
      return {
        price: effectiveSteamPrice.price,
        initialPrice: effectiveSteamPrice.initialPrice,
        discountPercent: effectiveSteamPrice.discountPercent,
      };
    }
    return {
      price: formatFallbackStorePrice(link.price, currency),
      initialPrice: '',
      discountPercent: 0,
    };
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const xPct = px / rect.width;
    const yPct = py / rect.height;
    el.style.setProperty('--gp-mx', `${px.toFixed(1)}px`);
    el.style.setProperty('--gp-my', `${py.toFixed(1)}px`);
    el.style.setProperty('--gp-spot-opacity', '1');
    if (!reducedMotion) {
      const rx = Math.max(-4, Math.min(4, (0.5 - yPct) * 5)).toFixed(2);
      const ry = Math.max(-4, Math.min(4, (xPct - 0.5) * 6)).toFixed(2);
      el.style.setProperty('--gp-rx', `${rx}deg`);
      el.style.setProperty('--gp-ry', `${ry}deg`);
    }
    if (glowRef.current) {
      glowRef.current.style.opacity = '1';
      glowRef.current.style.background = `radial-gradient(300px circle at ${(xPct * 100).toFixed(1)}% ${(yPct * 100).toFixed(1)}%, var(--gp-accent-glow, rgba(168,85,247,0.18)), transparent 65%)`;
    }
  };

  const resetPointerTilt = useCallback(() => {
    const el = cardRef.current;
    if (el) {
      el.style.setProperty('--gp-rx', '0deg');
      el.style.setProperty('--gp-ry', '0deg');
      el.style.setProperty('--gp-spot-opacity', '0');
    }
    if (glowRef.current) {
      glowRef.current.style.opacity = '0';
    }
  }, []);

  const cancelGotyClose = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleGotyClose = useCallback(() => {
    if (hoverVideoTimerRef.current !== null) {
      window.clearTimeout(hoverVideoTimerRef.current);
      hoverVideoTimerRef.current = null;
    }
    resetPointerTilt();
    cancelGotyClose();
    closeTimerRef.current = window.setTimeout(() => {
      setHovered(false);
      setInlineVideoActive(false);
      setInlineMuted(true);
      closeTimerRef.current = null;
    }, 120);
  }, [cancelGotyClose, resetPointerTilt]);

  const updateGotyPopoverPosition = useCallback(() => {
    const cardEl = cardRef.current;
    if (!cardEl || typeof window === 'undefined') return;
    const rect = cardEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isDesktop = vw >= 1024;
    const maxHeight = Math.max(260, vh - 24);

    if (!isDesktop) {
      setGotyPopoverLayout({
        isDesktop: false,
        top: 12,
        left: 12,
        side: 'right',
        arrowTopPx: 180,
        maxHeight: Math.round(vh * 0.82),
      });
      return;
    }

    const popWidth = 375;
    const gap = 14;
    const margin = 12;

    const rightLeft = rect.right + gap;
    const leftLeft = rect.left - gap - popWidth;

    let side: 'left' | 'right' = showPopoverLeft ? 'left' : 'right';
    if (side === 'right' && rightLeft + popWidth > vw - margin) {
      if (leftLeft >= margin) {
        side = 'left';
      }
    } else if (side === 'left' && leftLeft < margin) {
      if (rightLeft + popWidth <= vw - margin) {
        side = 'right';
      }
    }

    const rawLeft = side === 'left' ? leftLeft : rightLeft;
    const left = Math.max(margin, Math.min(vw - popWidth - margin, rawLeft));

    const measuredHeight = gotyPopoverRef.current?.offsetHeight || 500;
    const effectiveHeight = Math.min(measuredHeight, maxHeight);
    const cardCenterY = rect.top + rect.height / 2;
    const rawTop = cardCenterY - effectiveHeight / 2;
    const top = Math.max(margin, Math.min(vh - effectiveHeight - margin, rawTop));
    const arrowTopPx = Math.max(24, Math.min(effectiveHeight - 24, cardCenterY - top));

    setGotyPopoverLayout({
      isDesktop: true,
      top: Math.round(top),
      left: Math.round(left),
      side,
      arrowTopPx: Math.round(arrowTopPx),
      maxHeight: Math.round(maxHeight),
    });
  }, [showPopoverLeft]);

  useLayoutEffect(() => {
    if (!isGoty || !hovered) return;
    updateGotyPopoverPosition();

    let rafId = 0;
    const scheduleUpdate = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        updateGotyPopoverPosition();
      });
    };

    const settleRaf = window.requestAnimationFrame(() => {
      updateGotyPopoverPosition();
    });

    window.addEventListener('scroll', scheduleUpdate, true);
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.cancelAnimationFrame(settleRaf);
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate, true);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, [isGoty, hovered, updateGotyPopoverPosition, liveData, popoverMediaMode]);

  useEffect(() => {
    return () => {
      if (hoverVideoTimerRef.current !== null) {
        window.clearTimeout(hoverVideoTimerRef.current);
      }
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  const hasLiveTrailer = Boolean(liveData?.trailers?.[0] || game.youtubeTrailerId);
  const primaryLink = game.links[0];
  const primaryPrice = primaryLink ? getStoreDisplayPrice(primaryLink) : null;

  if (layoutVariant === 'compact-row') {
    return (
      <article
        role="button"
        tabIndex={0}
        onClick={() => onOpenDetails(game)}
        onFocus={() => setFocusedGameId(game.id)}
        onMouseEnter={() => setFocusedGameId(game.id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenDetails(game);
          }
        }}
        className={`group/row flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl px-3 py-2.5 cursor-pointer transition-all ${
          isGoty
            ? 'gp-goty-card-compact gp-goty-sheen'
            : 'border border-slate-200 dark:border-purple-300/[0.14] bg-white/92 dark:bg-[#13111B]/92 hover:border-purple-500/70'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <img
            src={imgSrc}
            alt={game.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => {
              const fb = game.fallbackImages[0];
              if (fb && imgSrc !== fb) setImgSrc(fb);
            }}
            className="w-24 aspect-[16/9] rounded-lg object-cover shrink-0 bg-[#0E0D13]"
          />
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h4
                className={`text-xs sm:text-sm font-semibold truncate ${
                  isGoty
                    ? 'text-amber-950 dark:text-[#FFF3B0] group-hover/row:text-amber-700 dark:group-hover/row:text-[#FFD700]'
                    : 'text-slate-900 dark:text-white group-hover/row:text-[#6D28D9] dark:group-hover/row:text-[#E9D5FF]'
                }`}
              >
                {game.title}
              </h4>
              {gotyMeta && (
                <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact />
              )}
              <span
                className={`font-mono text-[10px] shrink-0 ${
                  isGoty ? 'text-slate-700 dark:text-amber-200/80' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {game.year}
              </span>
            </div>
            <div
              className={`flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] ${
                isGoty ? 'text-slate-700 dark:text-amber-100/75' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <span
                className={`font-medium ${
                  isGoty ? 'text-amber-900 dark:text-amber-300' : 'text-[#6D28D9] dark:text-[#C084FC]'
                }`}
              >
                {game.category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{installSizeGb} GB ({downloadEta})</span>
              {perfTag && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-300">
                    {perfTag.label}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {primaryPrice && (
            <div className="text-right pr-1">
              <div className="font-mono tabular-nums text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {primaryPrice.price}
              </div>
              {primaryPrice.discountPercent > 0 && (
                <div className="font-mono text-[10px] font-bold text-emerald-500">
                  -{primaryPrice.discountPercent}%
                </div>
              )}
            </div>
          )}
          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onQuickView(game);
              }}
              aria-label={`Quick view ${game.title}`}
              title="Quick View"
              className="rounded-lg border border-slate-200 dark:border-white/12 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-[#7C3AED] hover:text-white transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const adding = !backlogStatus;
              if (adding) {
                dispatchWishlistFly(e.currentTarget, imgSrc);
                playSuccessChime();
              }
              void setGameBacklogStatus(game.id, game.title, adding ? 'wishlist' : null);
            }}
            aria-label={backlogStatus ? `Remove ${game.title} from ${backlogStatus}` : `Save ${game.title} to wishlist`}
            title="Wishlist (W)"
            className={`rounded-lg border p-1.5 transition-colors ${
              backlogStatus
                ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                : 'border-slate-200 dark:border-white/12 text-slate-600 dark:text-slate-300 hover:border-purple-400'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${backlogStatus ? 'fill-current' : ''}`} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleCompareGame(game.id);
            }}
            aria-label={isCompared ? `Remove ${game.title} from comparison` : `Add ${game.title} to comparison`}
            title="Compare up to 4 Games (C)"
            className={`rounded-lg border p-1.5 transition-colors ${
              isCompared
                ? 'bg-emerald-600 border-emerald-600 text-white'
                : 'border-slate-200 dark:border-white/12 text-slate-600 dark:text-slate-300 hover:border-emerald-400'
            }`}
          >
            {isCompared ? <Check className="w-3.5 h-3.5" /> : <GitCompareArrows className="w-3.5 h-3.5" />}
          </button>
          {onRemove && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(game);
              }}
              aria-label={`Remove ${game.title}`}
              title="Remove Game"
              className="rounded-lg border border-slate-200 dark:border-white/12 p-1.5 text-slate-500 hover:text-red-500 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </article>
    );
  }

  return (
    <article
      ref={cardRef}
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetails(game)}
      onFocus={() => setFocusedGameId(game.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetails(game);
        }
      }}
      onMouseMove={handlePointerMove}
      onMouseEnter={() => {
        if (isGoty) {
          cancelGotyClose();
        }
        setFocusedGameId(game.id);
        setActiveShotIndex(0);
        setPopoverMediaMode('screenshots');
        setHovered(true);
        playHoverTick();
        if (
          !reducedMotion &&
          typeof window !== 'undefined' &&
          window.innerWidth >= 1024
        ) {
          if (hoverVideoTimerRef.current !== null) {
            window.clearTimeout(hoverVideoTimerRef.current);
          }
          hoverVideoTimerRef.current = window.setTimeout(() => {
            setInlineVideoActive(true);
          }, 600);
        }
      }}
      onMouseLeave={() => {
        if (isGoty) {
          scheduleGotyClose();
          return;
        }
        setHovered(false);
        setInlineVideoActive(false);
        setInlineMuted(true);
        if (hoverVideoTimerRef.current !== null) {
          window.clearTimeout(hoverVideoTimerRef.current);
          hoverVideoTimerRef.current = null;
        }
        resetPointerTilt();
      }}
      className={`group/card gp-card-3d gp-spotlight-card relative self-stretch min-w-0 cursor-pointer rounded-lg sm:rounded-xl backdrop-blur-md flex flex-col justify-between focus-visible:outline-2 focus-visible:outline-offset-2 ${
        isGoty
          ? `gp-goty-card focus-visible:outline-[#FFD700] ${hovered ? 'z-30' : 'z-10'}`
          : `border bg-white/92 dark:bg-[#13111B]/92 focus-visible:outline-[#C084FC] ${
              hovered
                ? 'z-30 border-purple-500/80 dark:border-purple-400/80 shadow-[0_16px_38px_rgba(124,58,237,0.26)] dark:shadow-[0_0_38px_rgba(147,51,234,0.42)]'
                : 'z-10 border-slate-200 dark:border-purple-300/[0.14] hover:border-purple-400/65 dark:hover:border-purple-400/55 shadow-sm dark:shadow-none'
            }`
      }`}
    >
      {/* Dynamic Cursor Radial Glow Layer */}
      <div
        ref={glowRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-lg sm:rounded-xl opacity-0 transition-opacity duration-200 z-0"
      />
      {/* 16:9 Game Key Art Cover + Netflix-Style 600ms Hover Trailer Preview */}
      <div
        className={`${
          isGoty ? 'gp-goty-sheen border-amber-400/35' : 'gp-holo-sheen border-slate-200/80 dark:border-white/[0.07]'
        } relative z-10 aspect-[16/9] w-full bg-[#0E0D13] overflow-hidden rounded-t-[6px] sm:rounded-t-[10px] border-b`}
      >
        <img
          src={imgSrc}
          alt={game.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => {
            const fb = game.fallbackImages[0];
            if (fb && imgSrc !== fb) {
              setImgSrc(fb);
            }
          }}
          className={`w-full h-full object-cover transition-all duration-300 ease-out ${
            hovered ? 'scale-[1.04]' : ''
          } ${inlineVideoActive && hasLiveTrailer ? 'opacity-0' : 'opacity-100'}`}
        />

        {inlineVideoActive && hasLiveTrailer && (
          <div className="animate-soft-reveal absolute inset-0 z-10 bg-black">
            {liveData?.trailers?.[0] ? (
              <TrailerVideoPlayer
                trailer={liveData.trailers[0]}
                fallbackPoster={imgSrc}
                compactPreview
                autoPlayMuted
                mutedOverride={inlineMuted}
                hideControls
              />
            ) : game.youtubeTrailerId ? (
              <iframe
                title={`${game.title} Live Preview`}
                src={`https://www.youtube-nocookie.com/embed/${game.youtubeTrailerId}?autoplay=1&mute=${inlineMuted ? 1 : 0}&controls=0&rel=0&playsinline=1`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                className="w-full h-full border-0 pointer-events-none scale-[1.04]"
              />
            ) : null}

            <div className="pointer-events-none absolute top-2 left-2 rounded-md bg-black/70 border border-white/15 px-1.5 py-0.5 text-[9px] font-mono font-semibold text-purple-200 backdrop-blur-sm">
              PREVIEW
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInlineMuted((prev) => !prev);
              }}
              aria-label={inlineMuted ? 'Unmute trailer preview' : 'Mute trailer preview'}
              title={inlineMuted ? 'Unmute preview' : 'Mute preview'}
              className="absolute bottom-2 right-2 z-20 rounded-full border border-white/25 bg-black/75 hover:bg-[#7C3AED] p-1.5 text-white backdrop-blur-md transition-colors"
            >
              {inlineMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#13111B]/80 via-transparent to-transparent z-10" />
        {gotyMeta && !(inlineVideoActive && hasLiveTrailer) && (
          <div className="pointer-events-none absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5 z-20">
            <GotyBadge year={gotyMeta.year} award={gotyMeta.award} />
          </div>
        )}
        {game.platformBadge && !(inlineVideoActive && hasLiveTrailer) && (
          <div className="absolute bottom-1.5 left-1.5 sm:bottom-2.5 sm:left-3 z-20 inline-flex items-center gap-1 sm:gap-1.5 rounded-md border border-sky-400/45 bg-[#0D1426]/90 px-1.5 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[11px] font-semibold text-sky-200 shadow-lg max-w-[calc(100%-0.75rem)] truncate">
            <Gamepad2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">{game.platformBadge}</span>
          </div>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setHovered((prev) => !prev);
          }}
          aria-label={`Preview screenshots and details for ${game.title}`}
          className="lg:hidden absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5 z-20 inline-flex items-center gap-1 rounded-md border border-purple-300/30 bg-[#121118]/85 px-1.5 py-0.5 sm:px-2 sm:py-1 text-[10px] sm:text-[11px] font-medium text-purple-200"
        >
          <Images className="w-3 h-3 shrink-0" />
          <span className="hidden xs:inline">Preview</span>
        </button>
      </div>

      {/* Details & Store Links with Prices */}
      <div className="relative z-10 p-2.5 sm:p-5 flex-1 flex flex-col justify-between gap-2.5 sm:gap-4 min-w-0">
        <div className="space-y-1 sm:space-y-1.5 min-w-0">
          {/* Small Steam ID line + Quick View, Wishlist & Compare tools */}
          <div
            className={`flex items-center justify-between gap-2 text-[10px] font-mono tabular-nums ${
              isGoty ? 'text-slate-700 dark:text-amber-200/75' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <span className="truncate">
              {game.steamAppId ? `Steam ID ${game.steamAppId}` : 'PC Release'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {onQuickView && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHovered(false);
                    onQuickView(game);
                  }}
                  aria-label={`Quick view ${game.title}`}
                  title="Quick View Specs & Trailer"
                  className="rounded-md p-1 transition-colors hover:bg-purple-100 dark:hover:bg-purple-500/20 text-slate-500 dark:text-slate-400 hover:text-[#7C3AED] dark:hover:text-[#C084FC]"
                >
                  <Eye className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  const adding = !backlogStatus;
                  if (adding) {
                    setWishlistBurst(true);
                    window.setTimeout(() => setWishlistBurst(false), 450);
                    dispatchWishlistFly(e.currentTarget, imgSrc);
                    playSuccessChime();
                  }
                  void setGameBacklogStatus(
                    game.id,
                    game.title,
                    adding ? 'wishlist' : null
                  );
                }}
                aria-label={
                  backlogStatus
                    ? `Remove ${game.title} from ${backlogStatus}`
                    : `Save ${game.title} to wishlist`
                }
                title={
                  backlogStatus
                    ? `Saved (${backlogStatus}) · Click to remove`
                    : 'Save to Wishlist'
                }
                className={`relative rounded-md p-1 transition-all ${
                  wishlistBurst ? 'gp-wishlist-target-pop' : ''
                } ${
                  backlogStatus
                    ? 'bg-[#7C3AED] text-white'
                    : 'hover:bg-slate-200 dark:hover:bg-white/[0.1] text-slate-500 dark:text-slate-400 hover:text-[#7C3AED] dark:hover:text-[#C084FC]'
                }`}
              >
                {wishlistBurst && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#C084FC]"
                    style={{ animation: 'gpMicroBurst 420ms ease-out forwards' }}
                  />
                )}
                <Bookmark
                  className={`w-3 h-3 ${backlogStatus ? 'fill-current' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCompareGame(game.id);
                }}
                aria-label={
                  isCompared
                    ? `Remove ${game.title} from comparison`
                    : `Add ${game.title} to comparison`
                }
                title={isCompared ? 'Added to Compare' : 'Compare up to 4 Games (C)'}
                className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-sans text-[10px] font-semibold transition-colors ${
                  isCompared
                    ? 'bg-emerald-600 text-white'
                    : 'hover:bg-slate-200 dark:hover:bg-white/[0.1] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {isCompared ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <GitCompareArrows className="w-3 h-3" />
                )}
              </button>
              {onRemove && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHovered(false);
                    onRemove(game);
                  }}
                  aria-label={`Remove ${game.title}`}
                  title="Remove Game"
                  className="rounded-md p-1 transition-colors hover:bg-red-500/15 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1 sm:gap-2 min-w-0 truncate">
              <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium truncate">
                <span className="hidden sm:inline">Category: </span>
                {game.category}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums shrink-0">{game.year}</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="hidden sm:inline">
                {game.platformBadge ? 'PS5 & Xbox Series X|S' : 'PC x64'}
              </span>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] dark:text-purple-200 group-hover/card:text-[#7C3AED] dark:group-hover/card:text-[#C084FC] transition-colors shrink-0">
              Full Details
              <ArrowRight className="w-3 h-3 transition-transform duration-150 group-hover/card:translate-x-0.5" />
            </span>
          </div>
          <h4
            className={`text-xs sm:text-base font-semibold transition-colors line-clamp-2 leading-snug ${
              isGoty
                ? 'text-amber-950 dark:text-[#FFF3B0] group-hover/card:text-amber-700 dark:group-hover/card:text-[#FFD700]'
                : 'text-slate-900 dark:text-white group-hover/card:text-[#6D28D9] dark:group-hover/card:text-[#E9D5FF]'
            }`}
          >
            {game.title}
          </h4>
          <p className="text-[11px] sm:text-sm text-slate-600 dark:text-slate-300/90 leading-snug sm:leading-relaxed line-clamp-2 sm:line-clamp-none">
            {game.summary}
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 pt-0.5 text-[10px] sm:text-[11px] font-medium">
            <span
              title={`Estimated ${installSizeGb} GB install · ${downloadEta} at ${internetMbps} Mbps`}
              className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate"
            >
              <HardDrive className="w-3 h-3 shrink-0 text-sky-500/80" />
              <span>{installSizeGb} GB · {downloadEta}</span>
            </span>

            {coopInfo.isMultiplayer && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span
                  title={`${coopInfo.badges.join(', ')} (${coopInfo.maxPlayers})`}
                  className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300 truncate"
                >
                  <Users className="w-3 h-3 shrink-0" />
                  <span className="truncate">{coopInfo.badges.slice(0, 2).join(' · ')}</span>
                </span>
              </>
            )}

            {perfTag && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <PerfMeterBadge
                  tag={perfTag}
                  size="xs"
                  className="transition-transform duration-200 group-hover/card:scale-[1.03]"
                />
              </>
            )}

            {subMatches.length > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-400">·</span>
                <span
                  title={subMatches[0].note}
                  className="inline-flex items-center gap-1 text-[#6D28D9] dark:text-[#C084FC] truncate"
                >
                  <Layers className="w-3 h-3 shrink-0" />
                  <span className="truncate">{subMatches.map((s) => s.service).join(' · ')}</span>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="pt-2 sm:pt-3 border-t border-slate-200/80 dark:border-white/[0.06] flex flex-wrap items-center gap-1.5 sm:gap-2 transition-transform duration-200 group-hover/card:scale-[1.015] origin-left">
          {game.links.map((link) => {
            const p = getStoreDisplayPrice(link);
            return (
              <a
                key={link.label}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="w-full sm:w-auto inline-flex items-center justify-between sm:justify-start gap-1.5 sm:gap-2 rounded-lg border border-slate-200 dark:border-purple-300/20 bg-slate-100/80 dark:bg-white/[0.04] hover:bg-[#7C3AED] hover:border-[#7C3AED] dark:hover:border-[#A855F7] hover:shadow-[0_0_16px_rgba(139,92,246,0.35)] px-2 py-1.5 sm:px-3 sm:py-2 text-[10px] sm:text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-white transition-all min-w-0"
              >
                <span className="inline-flex items-center gap-1 sm:gap-1.5 min-w-0 truncate">
                  <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="truncate">{link.label}</span>
                </span>
                <span className="inline-flex items-center gap-1 shrink-0">
                  <span className="font-mono tabular-nums text-[10px] sm:text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 group-hover:text-emerald-200">
                    {p.price}
                  </span>
                  {p.discountPercent > 0 && (
                    <span className="font-mono text-[9px] sm:text-[10px] font-bold text-emerald-500 dark:text-emerald-400">
                      -{p.discountPercent}%
                    </span>
                  )}
                  <ExternalLink className="w-2.5 h-2.5 sm:w-3 sm:h-3 opacity-75 shrink-0" />
                </span>
              </a>
            );
          })}
        </div>
      </div>

      {/* Steam-style Hover Comment & Screenshot Box (Non-GOTY inline; GOTY portaled to document.body with position: fixed) */}
      {(() => {
        if (!hovered) return null;

        const renderPopoverInner = () => (
          <>
            {/* Header: Title & Release Date */}
          <div>
            {game.steamAppId && (
              <div className={`text-[10px] font-mono tabular-nums mb-0.5 ${isGoty ? 'text-slate-700 dark:text-amber-200/80' : 'text-slate-500 dark:text-slate-400'}`}>
                Steam ID {game.steamAppId}
              </div>
            )}
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                <h5 className={`text-base font-bold leading-snug ${isGoty ? 'text-amber-950 dark:text-[#FFF3B0]' : 'text-slate-900 dark:text-white'}`}>
                  {game.title}
                </h5>
                {gotyMeta && <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact />}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`text-[11px] font-medium whitespace-nowrap ${isGoty ? 'text-amber-800 dark:text-[#FFD700]' : 'text-[#6D28D9] dark:text-[#C084FC]'}`}>
                  {game.category}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setHovered(false);
                  }}
                  aria-label="Close preview"
                  className="lg:hidden rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/[0.08]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Released: <span className="text-slate-800 dark:text-slate-200">{releaseDateText}</span>
            </p>
            {game.platformBadge && (
              <p className="text-xs font-semibold text-sky-600 dark:text-sky-300 mt-1">
                Platform: {game.platformBadge}
              </p>
            )}
          </div>

          {/* Live Media Stage: Screenshots OR Live Trailer Preview */}
          <div className="space-y-2">
            {hasLiveTrailer && (
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-white/[0.04] p-0.5 border border-slate-200 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setPopoverMediaMode('screenshots')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition-colors ${
                    popoverMediaMode === 'screenshots'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Images className="w-3 h-3" />
                  Screenshots
                </button>
                <button
                  type="button"
                  onClick={() => setPopoverMediaMode('trailer')}
                  className={`flex-1 inline-flex items-center justify-center gap-1 rounded-md py-1 text-[11px] font-medium transition-colors ${
                    popoverMediaMode === 'trailer'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Film className="w-3 h-3" />
                  Live Trailer
                </button>
              </div>
            )}

            <div className="relative aspect-[16/9] w-full rounded-lg overflow-hidden bg-[#0E0D13] border border-purple-300/20">
              {popoverMediaMode === 'trailer' && liveData?.trailers?.[0] ? (
                <TrailerVideoPlayer
                  trailer={liveData.trailers[0]}
                  fallbackPoster={imgSrc}
                  compactPreview
                  autoPlayMuted
                />
              ) : popoverMediaMode === 'trailer' && game.youtubeTrailerId ? (
                <iframe
                  title={`${game.title} Trailer Preview`}
                  src={`https://www.youtube-nocookie.com/embed/${game.youtubeTrailerId}?autoplay=1&mute=1&rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <>
                  <img
                    src={previewShots[activeShotIndex] || game.fallbackImages[0]}
                    alt={`${game.title} screenshot ${activeShotIndex + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fbApplied) return;
                      img.dataset.fbApplied = '1';
                      const fallback =
                        game.fallbackImages.length > 0
                          ? game.fallbackImages[activeShotIndex % game.fallbackImages.length]
                          : '';
                      if (fallback) {
                        img.src = fallback;
                      }
                    }}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-1.5 right-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-mono text-purple-200">
                    {activeShotIndex + 1} / {previewShots.length}
                  </div>
                </>
              )}
            </div>

            {popoverMediaMode === 'screenshots' && (
              <div className="grid grid-cols-4 gap-1.5">
                {previewShots.map((shotUrl, shotIdx) => (
                  <button
                    key={`${shotUrl}-${shotIdx}`}
                    type="button"
                    onMouseEnter={() => setActiveShotIndex(shotIdx)}
                    onClick={() => setActiveShotIndex(shotIdx)}
                    className={`relative aspect-[16/9] rounded overflow-hidden border transition-all ${
                      activeShotIndex === shotIdx
                        ? 'border-purple-500 ring-1 ring-purple-500/60'
                        : 'border-slate-300 dark:border-white/10 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={shotUrl}
                      alt={`${game.title} thumbnail ${shotIdx + 1}`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fbApplied) return;
                        img.dataset.fbApplied = '1';
                        const fallback =
                          game.fallbackImages.length > 0
                            ? game.fallbackImages[shotIdx % game.fallbackImages.length]
                            : '';
                        if (fallback) {
                          img.src = fallback;
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Summary */}
          <p className="text-xs text-slate-700 dark:text-slate-200/90 leading-relaxed line-clamp-3">
            {popoverDescription}
          </p>

          {/* Store Prices Breakdown */}
          <div className="rounded-lg border border-slate-200 dark:border-purple-300/15 bg-slate-100/90 dark:bg-[#12101B]/90 px-3 py-2 space-y-1.5 text-xs">
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 font-medium">
              <Tag className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
              Store Pricing:
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {game.links.map((link) => {
                const p = getStoreDisplayPrice(link);
                return (
                  <span key={link.label} className="inline-flex items-center gap-1">
                    <span className="text-slate-700 dark:text-slate-300">{link.label}:</span>
                    <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-300">
                      {p.price}
                    </span>
                    {p.initialPrice && (
                      <span className="font-mono text-[10px] text-slate-500 line-through">
                        {p.initialPrice}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>

          {/* Steam Player Reviews Box */}
          <div className="rounded-lg border border-slate-200 dark:border-purple-300/15 bg-slate-100/90 dark:bg-[#12101B]/90 px-3 py-2 flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Player Reviews:
            </span>
            <span className="font-semibold text-sky-600 dark:text-sky-300">
              {reviewLabel}
              {reviewCount && reviewCount > 0 ? (
                <span className="text-slate-500 dark:text-slate-400 font-normal ml-1">
                  ({reviewCount.toLocaleString()})
                </span>
              ) : null}
            </span>
          </div>

          {/* Category & User Tags + CTA */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Category &amp; User tags:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {activeTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded border border-purple-300/40 dark:border-purple-300/20 bg-purple-100 dark:bg-purple-500/15 px-2 py-0.5 text-[11px] font-medium text-purple-900 dark:text-purple-100"
                >
                  {tag}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {onQuickView && (
                <button
                  type="button"
                  onClick={() => {
                    cancelGotyClose();
                    setHovered(false);
                    onQuickView(game);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-purple-300/40 dark:border-purple-300/25 bg-purple-50 dark:bg-white/[0.06] hover:bg-purple-100 dark:hover:bg-white/[0.12] px-3 py-2 text-xs font-semibold text-[#6D28D9] dark:text-purple-200 transition-colors shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Quick View
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenDetails(game)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-2 text-xs font-semibold text-white transition-colors"
              >
                Open Full Page
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          </>
        );

        if (!isGoty) {
          return (
            <div
              role="dialog"
              aria-label={`${game.title} preview`}
              onClick={(e) => e.stopPropagation()}
              className={`animate-panel-pop fixed inset-x-3 bottom-3 max-h-[82vh] overflow-y-auto lg:overflow-visible lg:max-h-none lg:inset-x-auto lg:bottom-auto lg:absolute lg:top-1/2 lg:-translate-y-1/2 z-50 lg:w-[375px] rounded-2xl p-4 space-y-3 border border-purple-400/55 fluent-acrylic-elevated shadow-[0_20px_50px_rgba(15,23,42,0.28)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.85),0_0_38px_rgba(147,51,234,0.45)] ${
                showPopoverLeft ? 'lg:right-[calc(100%+14px)]' : 'lg:left-[calc(100%+14px)]'
              }`}
            >
              <div
                aria-hidden="true"
                className={`hidden lg:block absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 bg-white dark:bg-[#191625] border-purple-400/55 ${
                  showPopoverLeft
                    ? '-right-2 border-t border-r'
                    : '-left-2 border-b border-l'
                }`}
              />
              {renderPopoverInner()}
            </div>
          );
        }

        if (typeof document === 'undefined') return null;

        return createPortal(
          <div
            ref={gotyPopoverRef}
            role="dialog"
            aria-label={`${game.title} preview`}
            onMouseEnter={cancelGotyClose}
            onMouseLeave={scheduleGotyClose}
            onClick={(e) => e.stopPropagation()}
            style={
              gotyPopoverLayout.isDesktop
                ? {
                    position: 'fixed',
                    zIndex: 60,
                    top: gotyPopoverLayout.top,
                    left: gotyPopoverLayout.left,
                    width: 375,
                  }
                : {
                    position: 'fixed',
                    zIndex: 60,
                    left: 12,
                    right: 12,
                    bottom: 12,
                  }
            }
            className="animate-panel-pop overflow-visible"
          >
            {gotyPopoverLayout.isDesktop && (
              <div
                aria-hidden="true"
                style={{ top: gotyPopoverLayout.arrowTopPx }}
                className={`hidden lg:block absolute -translate-y-1/2 z-20 w-3.5 h-3.5 rotate-45 bg-[#FEF3C7] dark:bg-[#19140C] border-amber-600/75 dark:border-[#FFD700]/70 ${
                  gotyPopoverLayout.side === 'left'
                    ? '-right-1.5 border-t border-r'
                    : '-left-1.5 border-b border-l'
                }`}
              />
            )}
            <div
              style={{ maxHeight: gotyPopoverLayout.maxHeight }}
              className="gp-goty-card overflow-y-auto rounded-2xl p-4 space-y-3 shadow-[0_20px_50px_rgba(180,83,9,0.34)] dark:shadow-[0_24px_60px_rgba(0,0,0,0.88),0_0_42px_rgba(245,158,11,0.45)]"
            >
              {renderPopoverInner()}
            </div>
          </div>,
          document.body
        );
      })()}
    </article>
  );
};
