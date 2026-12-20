import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eye,
  Flame,
  Gamepad2,
  Gauge,
  Loader2,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import {
  buildDailySpotlightSlots,
  getGameAdaptivePalette,
  type DailyHubPayload,
  type DailySpotlightSlot,
} from '../data/dailySpotlight';
import { getGotyMeta } from '../data/studioGames';
import { steamHeaderUrl, steamHeroUrl, steamLogoUrl, steamPortraitUrl } from '../data/officialCharacters';
import { useCatalog } from '../context/CatalogContext';
import { useCuration } from '../context/CurationContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  formatFallbackStorePrice,
  getBestFpsSettingsCheatsheet,
} from '../data/gameIntelligence';
import { GPLogoMark } from './GPLogoMark';
import { CornerGamingSticker } from './GamingStickers';
import { GotyBadge } from './GotyBadge';
import { RollingNumber } from './KineticPrimitives';
import { playClickSnap } from '../utils/uiAudio';

const HERO_SIDE_CHARACTERS = [
  { id: 'wukong', src: '/assets/avatars/wukong.png' },
  { id: 'joel', src: '/assets/avatars/joel.png' },
  { id: 'geralt', src: '/assets/avatars/geralt.png' },
  { id: 'ezio', src: '/assets/avatars/ezio_auditore.png' },
  { id: 'kratos', src: '/assets/avatars/kratos.png' },
  { id: 'spider-man', src: '/assets/avatars/spider_man.png' },
  { id: 'master-chief', src: '/assets/avatars/master_chief.png' },
  { id: 'solid-snake', src: '/assets/avatars/solid_snake.png' },
  { id: 'doom-slayer', src: '/assets/avatars/doom_slayer.png' },
  { id: 'aloy', src: '/assets/avatars/aloy.png' },
  { id: 'dante', src: '/assets/avatars/dante.png' },
  { id: '2b', src: '/assets/avatars/2b_nier.png' },
];

interface FeaturedSpotlightProps {
  onBrowseCatalog: () => void;
  onOpenDiscoveryLab?: () => void;
  onOpenGame: (gameId: string, studioId: string) => void;
  onQuickView?: (gameId: string, studioId: string) => void;
  onDailyHubLoaded?: (payload: DailyHubPayload) => void;
}

export const FeaturedSpotlight: React.FC<FeaturedSpotlightProps> = ({
  onBrowseCatalog,
  onOpenDiscoveryLab,
  onOpenGame,
  onQuickView,
  onDailyHubLoaded,
}) => {
  const { allEntries, discoverWorldGame } = useCatalog();
  const { curation } = useCuration();
  const { currency } = usePreferences();
  const [dailyHub, setDailyHub] = useState<DailyHubPayload | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [openingSteamId, setOpeningSteamId] = useState<string | null>(null);
  const [activeStageIdx, setActiveStageIdx] = useState(0);
  const [sideCharIdx, setSideCharIdx] = useState(0);
  const slidesSinceCharChangeRef = useRef(0);
  const heroArtWrapRef = useRef<HTMLDivElement | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [heroHeaderFailed, setHeroHeaderFailed] = useState(false);
  const [logoImgFailed, setLogoImgFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showFpsSheet, setShowFpsSheet] = useState(false);

  const onDailyHubLoadedRef = useRef(onDailyHubLoaded);
  onDailyHubLoadedRef.current = onDailyHubLoaded;
  const dailyHubInFlightRef = useRef(false);

  const loadDailyHub = useCallback(
    async (manual = false) => {
      if (dailyHubInFlightRef.current && !manual) return;
      dailyHubInFlightRef.current = true;
      if (manual) setRefreshing(true);
      try {
        const url = manual
          ? `/api/daily-hub?refresh=1&currency=${currency}`
          : `/api/daily-hub?currency=${currency}`;
        const res = await fetch(url);
        if (res.ok) {
          const payload = (await res.json()) as DailyHubPayload;
          setDailyHub(payload);
          onDailyHubLoadedRef.current?.(payload);
        }
      } catch {
        // Fallback smoothly to deterministic daily AAA rotation
      } finally {
        dailyHubInFlightRef.current = false;
        if (manual) setRefreshing(false);
      }
    },
    [currency]
  );

  useEffect(() => {
    void loadDailyHub(false);
    // Re-check every 6 hours so an open tab picks up the next day's AAA spotlight automatically
    const timer = window.setInterval(() => {
      void loadDailyHub(false);
    }, 6 * 60 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [loadDailyHub]);

  const syncDateKey =
    dailyHub?.syncMeta?.syncDateKey || new Date().toISOString().slice(0, 10);

  const stages: DailySpotlightSlot[] = useMemo(() => {
    const base = buildDailySpotlightSlots(
      allEntries,
      dailyHub?.spotlightTrending || [],
      syncDateKey
    );
    if (!curation.pinnedEnabled || !curation.pinnedGameId) return base;
    const pinned = allEntries.find((e) => e.game.id === curation.pinnedGameId);
    if (!pinned) return base;

    const { game, studio } = pinned;
    const appId = game.steamAppId || '';
    const coverFallback = game.coverImage || game.fallbackImages[0] || '';
    const pinnedSlot: DailySpotlightSlot = {
      id: `owner-pin-${game.id}`,
      steamAppId: appId,
      gameId: game.id,
      studioId: studio.id,
      gameTitle: game.title,
      subtitleTag:
        curation.pinnedHeadline.trim() || `${studio.name} · ${game.category}`,
      heroUrl:
        game.heroBannerImage ||
        (appId ? steamHeroUrl(appId) : coverFallback),
      portraitUrl: appId ? steamPortraitUrl(appId) : coverFallback,
      headerUrl: appId ? steamHeaderUrl(appId) : coverFallback,
      logoUrl: appId ? steamLogoUrl(appId) : '',
      hasOfficialLogo: Boolean(appId),
      palette: getGameAdaptivePalette(game.title, game.tags.join(' ')),
      sourceLabel: "Editor's Game of the Week",
      priceLabel: game.links[0]?.price,
    };
    const rest = base.filter((slot) => slot.gameId !== game.id);
    return [pinnedSlot, ...rest];
  }, [allEntries, dailyHub?.spotlightTrending, syncDateKey, curation.pinnedEnabled, curation.pinnedGameId, curation.pinnedHeadline]);

  const stage = stages[activeStageIdx % Math.max(1, stages.length)] || stages[0];
  const stageGoty = stage
    ? getGotyMeta({
        id: stage.gameId,
        steamAppId: stage.steamAppId,
        title: stage.gameTitle,
      })
    : null;

  // Apply adaptive color glow tokens across the page matching the featured game (golden sync for GOTY)
  useEffect(() => {
    if (!stage) return;
    const root = document.documentElement;
    if (stageGoty) {
      root.style.setProperty('--gp-accent-1', '#F59E0B');
      root.style.setProperty('--gp-accent-2', '#FFD700');
      root.style.setProperty('--gp-accent-glow', 'rgba(245, 158, 11, 0.44)');
    } else {
      root.style.setProperty('--gp-accent-1', stage.palette.primary);
      root.style.setProperty('--gp-accent-2', stage.palette.secondary);
      root.style.setProperty('--gp-accent-glow', stage.palette.glow);
    }
  }, [stage, stageGoty]);

  // Auto-advance spotlight every 5.2s unless hovered/paused; cycle side character independently every 3 slides
  useEffect(() => {
    if (paused || stages.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveStageIdx((prev) => (prev + 1) % stages.length);
      slidesSinceCharChangeRef.current += 1;
      if (slidesSinceCharChangeRef.current >= 3) {
        slidesSinceCharChangeRef.current = 0;
        setSideCharIdx((prev) => (prev + 1) % HERO_SIDE_CHARACTERS.length);
      }
      setHeroImgFailed(false);
      setHeroHeaderFailed(false);
      setLogoImgFailed(false);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused, stages.length]);

  const selectSlide = (idx: number) => {
    const safeIdx = ((idx % stages.length) + stages.length) % stages.length;
    playClickSnap();
    setActiveStageIdx(safeIdx);
    slidesSinceCharChangeRef.current += 1;
    if (slidesSinceCharChangeRef.current >= 3) {
      slidesSinceCharChangeRef.current = 0;
      setSideCharIdx((prev) => (prev + 1) % HERO_SIDE_CHARACTERS.length);
    }
    setHeroImgFailed(false);
    setHeroHeaderFailed(false);
    setLogoImgFailed(false);
  };

  const handleOpenStageGame = async (target: DailySpotlightSlot) => {
    const existsLocally = allEntries.some((e) => e.game.id === target.gameId);
    if (existsLocally) {
      onOpenGame(target.gameId, target.studioId);
      return;
    }

    setOpeningSteamId(target.steamAppId);
    try {
      const res = await discoverWorldGame(target.steamAppId);
      if (res.status === 'added' || res.status === 'already_discovered') {
        onOpenGame(res.game.id, res.game.studioId);
      } else {
        onOpenGame(target.gameId, target.studioId);
      }
    } finally {
      setOpeningSteamId(null);
    }
  };

  const updatedLabel = dailyHub?.syncMeta?.lastUpdatedAt
    ? new Date(dailyHub.syncMeta.lastUpdatedAt).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
    : 'Today';

  return (
    <section
      id="top"
      className="mx-auto max-w-[1280px] px-3 sm:px-6 pt-5 sm:pt-9 pb-5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="fluent-acrylic adaptive-hero-panel rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch transition-all duration-500">
        {/* Left: Clean Left-Aligned Hub Intro + Unobstructed High-Clarity Side Character (Non-Clickable) */}
        <div className="lg:col-span-5 p-5 sm:p-8 md:p-9 flex flex-col justify-between gap-6 sm:gap-7 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -left-24 w-64 h-64 rounded-full blur-3xl opacity-25 transition-colors duration-700"
            style={{ backgroundColor: stage.palette.primary }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-8 -right-6 w-60 h-72 rounded-full blur-3xl opacity-35 dark:opacity-55 transition-colors duration-700"
            style={{ backgroundColor: stage.palette.secondary }}
          />

          {/* Single Crisp Side Character Figure (Changes independently every 3 game slides; NOT an openable link) */}
          {(() => {
            const sideFig =
              HERO_SIDE_CHARACTERS[sideCharIdx % HERO_SIDE_CHARACTERS.length];
            return (
              <img
                key={sideFig.id}
                src={sideFig.src}
                alt=""
                aria-hidden="true"
                draggable={false}
                style={{
                  maskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,1) 62%, rgba(0,0,0,0.45) 86%, rgba(0,0,0,0) 100%)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, rgba(0,0,0,1) 62%, rgba(0,0,0,0.45) 86%, rgba(0,0,0,0) 100%)',
                }}
                className="animate-soft-reveal pointer-events-none select-none hidden sm:block absolute -right-3 bottom-0 h-[84%] max-h-[410px] w-auto object-contain object-right-bottom opacity-45 dark:opacity-90 drop-shadow-[0_14px_28px_rgba(0,0,0,0.8)] z-10"
              />
            );
          })()}

          {/* Soft gradient scrim on left side so white/dark typography retains high contrast without hiding the character */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 w-[68%] bg-gradient-to-r from-white/85 via-white/55 to-transparent dark:from-[#120F1D]/90 dark:via-[#120F1D]/60 dark:to-transparent z-10"
          />

          <div className="space-y-4 relative z-20 max-w-[300px] sm:max-w-[290px] xl:max-w-[320px]">
            <div className="flex items-center justify-between gap-2">
              <GPLogoMark size="lg" />
              <CornerGamingSticker defaultStickerId="controller" />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span
                className="font-semibold transition-colors duration-500"
                style={{ color: stageGoty ? '#D97706' : stage.palette.primary }}
              >
                Windows 64-Bit
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <RollingNumber value={allEntries.length} suffix="+" className="font-semibold text-slate-800 dark:text-slate-100" /> PC Games
              </span>
              <span aria-hidden="true">·</span>
              <span>Daily AAA Sync</span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-[34px] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
              A Must-Have Hub for PC Gamers
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Daily auto-updated AAA spotlights, live Steam deals, PC hardware checks, and Windows 64-bit apps.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 relative z-20">
            <button
              type="button"
              onClick={onBrowseCatalog}
              style={{
                background: stageGoty
                  ? 'linear-gradient(135deg, #D97706 0%, #F59E0B 55%, #B45309 100%)'
                  : stage.palette.primary,
                boxShadow: stageGoty
                  ? '0 10px 28px -6px rgba(245, 158, 11, 0.5)'
                  : `0 10px 26px -6px ${stage.palette.glow}`,
              }}
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:brightness-110 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
            >
              <ArrowDownToLine className="w-4 h-4 shrink-0" />
              Explore Apps &amp; Tools
            </button>
            <button
              type="button"
              onClick={() => {
                if (onOpenDiscoveryLab) {
                  onOpenDiscoveryLab();
                } else {
                  window.location.hash = '#discovery-lab';
                }
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-purple-300/25 bg-white/85 dark:bg-white/[0.08] hover:bg-slate-100 dark:hover:bg-white/[0.14] px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0"
            >
              <Compass className="w-4 h-4 shrink-0" style={{ color: stageGoty ? '#F59E0B' : stage.palette.secondary }} />
              Discovery Lab
            </button>
          </div>
        </div>

        {/* Right: Adaptive 3D Perspective Key Artwork Stage + Daily Sync Controls */}
        <div
          className={`lg:col-span-7 bg-[#0D0B14] border-t lg:border-t-0 lg:border-l flex flex-col justify-between overflow-hidden relative transition-shadow duration-500 ${
            stageGoty
              ? 'border-amber-400/55 shadow-[inset_0_0_0_1px_rgba(255,215,0,0.45),0_0_32px_rgba(245,158,11,0.22)]'
              : 'border-slate-200 dark:border-purple-300/[0.12]'
          }`}
        >
          {/* Top Stage Header Strip */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-white/[0.08] bg-[#120F1D]/90 text-[11px] text-slate-300">
            <div className="flex items-center gap-2 min-w-0">
              <Flame className="w-3.5 h-3.5 shrink-0" style={{ color: stageGoty ? '#FFD700' : stage.palette.primary }} />
              <span
                className={`font-semibold truncate ${
                  stage.id.startsWith('owner-pin-') ? 'text-amber-300' : 'text-white'
                }`}
              >
                {stage.sourceLabel}
              </span>
              {stageGoty && <GotyBadge year={stageGoty.year} award={stageGoty.award} compact />}
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-400 truncate">
                {stage.id.startsWith('owner-pin-') ? 'Pinned Live' : `Auto-Updated ${updatedLabel}`}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void loadDailyHub(true)}
                disabled={refreshing}
                title="Check for today's latest popular Steam AAA games"
                className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/[0.05] hover:bg-white/[0.12] px-2 py-1 text-[10px] font-medium text-slate-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{refreshing ? 'Syncing...' : 'Sync Today'}</span>
              </button>
              <button
                type="button"
                onClick={() => selectSlide(activeStageIdx - 1)}
                aria-label="Previous featured game"
                className="rounded-md border border-white/15 bg-white/[0.05] hover:bg-white/[0.14] p-1 text-slate-200 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => selectSlide(activeStageIdx + 1)}
                aria-label="Next featured game"
                className="rounded-md border border-white/15 bg-white/[0.05] hover:bg-white/[0.14] p-1 text-slate-200 transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Key Artwork Viewport with Full-Bleed Edge-to-Edge Framing + Pointer Parallax */}
          <div
            onMouseMove={(e) => {
              const wrap = heroArtWrapRef.current;
              if (!wrap) return;
              const rect = e.currentTarget.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const dx = ((e.clientX - rect.left) / rect.width - 0.5) * -14;
              const dy = ((e.clientY - rect.top) / rect.height - 0.5) * -10;
              wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.045)`;
            }}
            onMouseLeave={() => {
              if (heroArtWrapRef.current) {
                heroArtWrapRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
              }
            }}
            className="relative w-full aspect-[16/9] sm:aspect-[21/10] bg-[#0B0A11] overflow-hidden group flex items-center justify-center"
          >
            <div
              ref={heroArtWrapRef}
              className="w-full h-full transition-transform duration-300 ease-out will-change-transform"
            >
              {!heroImgFailed ? (
                <img
                  key={`hero-${stage.id}`}
                  src={stage.heroUrl}
                  alt={`${stage.gameTitle} key artwork`}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="animate-hero-3d relative z-10 w-full h-full object-cover object-center"
                />
              ) : stage.headerUrl && !heroHeaderFailed ? (
                <img
                  key={`header-${stage.id}`}
                  src={stage.headerUrl}
                  alt={`${stage.gameTitle} header artwork`}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroHeaderFailed(true)}
                  className="animate-hero-3d relative z-10 w-full h-full object-cover object-center"
                />
              ) : (
                <div className="relative z-10 w-full h-full flex flex-col items-center justify-center gap-3 p-8">
                  <Gamepad2 className="w-10 h-10 text-[#C084FC]/80" />
                  <span className="text-sm font-medium text-slate-300">
                    {stage.gameTitle}
                  </span>
                </div>
              )}
            </div>

            {/* Subtle gradient edge vignette on hero art */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#100D1B]/90 via-[#100D1B]/30 to-transparent z-20" />
          </div>

          {/* Dedicated Bottom Info + Selector Strip */}
          <div className="relative z-10 border-t border-white/[0.1] bg-[#100D1B]/95 p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="font-mono text-[10px] sm:text-[11px] text-slate-300 tabular-nums flex items-center gap-2 flex-wrap">
                  <span>Steam ID {stage.steamAppId}</span>
                  {stage.priceLabel && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-emerald-300">
                        {formatFallbackStorePrice(stage.priceLabel, currency)}
                      </span>
                    </>
                  )}
                  {stage.discountPercent && stage.discountPercent > 0 ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-amber-300">
                        -{stage.discountPercent}% OFF
                      </span>
                    </>
                  ) : null}
                </div>

                {stage.hasOfficialLogo && !logoImgFailed ? (
                  <img
                    key={`logo-${stage.id}`}
                    src={stage.logoUrl}
                    alt={stage.gameTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoImgFailed(true)}
                    className="max-h-10 sm:max-h-12 w-auto max-w-[230px] object-contain drop-shadow-[0_3px_10px_rgba(0,0,0,0.85)]"
                  />
                ) : (
                  <h2 className="font-display text-lg sm:text-xl font-bold text-white tracking-tight truncate">
                    {stage.gameTitle}
                  </h2>
                )}
                <div className="text-xs font-medium text-slate-300 truncate">
                  {stage.subtitleTag}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowFpsSheet((prev) => !prev)}
                  aria-expanded={showFpsSheet}
                  title="Best Settings for FPS Cheatsheet"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    showFpsSheet
                      ? 'border-emerald-400 bg-emerald-600 text-white'
                      : 'border-white/20 bg-white/[0.08] hover:bg-white/[0.16] text-emerald-200'
                  }`}
                >
                  <Gauge className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">FPS Cheatsheet</span>
                </button>
                {onQuickView && (
                  <button
                    type="button"
                    onClick={() => onQuickView(stage.gameId, stage.studioId)}
                    title="Quick View Specs & Trailer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.08] hover:bg-white/[0.16] px-3 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Quick View</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={openingSteamId === stage.steamAppId}
                  onClick={() => void handleOpenStageGame(stage)}
                  style={{
                    background: stageGoty
                      ? 'linear-gradient(135deg, #D97706 0%, #F59E0B 55%, #B45309 100%)'
                      : stage.palette.primary,
                    boxShadow: stageGoty
                      ? '0 8px 24px -6px rgba(245, 158, 11, 0.52)'
                      : `0 8px 22px -6px ${stage.palette.glow}`,
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {openingSteamId === stage.steamAppId ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Opening...
                    </>
                  ) : (
                    <>
                      Open Game
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>

            {showFpsSheet && (() => {
              const sheet = getBestFpsSettingsCheatsheet({
                id: stage.gameId,
                title: stage.gameTitle,
                category: stage.subtitleTag,
                tags: [],
              });
              return (
                <div className="animate-panel-pop rounded-xl border border-emerald-400/30 bg-[#151226]/95 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-300">
                      Best Settings for FPS · {stage.gameTitle}
                    </span>
                    <span className="text-[11px] text-slate-300">{sheet.summary}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {sheet.rows.map((row) => (
                      <div
                        key={row.setting}
                        className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-2 space-y-0.5"
                      >
                        <div className="text-[11px] font-semibold text-white truncate">
                          {row.setting}
                        </div>
                        <div className="text-[11px] text-purple-200 truncate">
                          Set to: <strong className="text-white">{row.recommended}</strong>
                        </div>
                        <div className="flex items-center justify-between text-[10px] font-mono tabular-nums pt-0.5">
                          <span className="font-bold text-emerald-300">{row.fpsGain}</span>
                          <span className="text-slate-400 truncate">{row.visualCost}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Interactive 8-Poster Daily Selector Strip with Active Thumbnail Progress Bar */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 sm:gap-2">
              {stages.map((item, idx) => {
                const active = idx === activeStageIdx % stages.length;
                const itemGoty = getGotyMeta({
                  id: item.gameId,
                  steamAppId: item.steamAppId,
                  title: item.gameTitle,
                });
                return (
                  <div key={item.id} className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => selectSlide(idx)}
                      title={`${item.gameTitle}${itemGoty ? ` — GOTY ${itemGoty.year}` : ''} — ${item.subtitleTag}`}
                      aria-label={`Spotlight ${item.gameTitle}`}
                      aria-pressed={active}
                      style={
                        itemGoty
                          ? {
                              borderColor: active ? '#FFD700' : 'rgba(245, 158, 11, 0.7)',
                              boxShadow: active
                                ? '0 0 20px rgba(255, 215, 0, 0.65), 0 0 8px rgba(245, 158, 11, 0.55)'
                                : '0 0 12px rgba(245, 158, 11, 0.35)',
                            }
                          : active
                            ? {
                                borderColor: item.palette.primary,
                                boxShadow: `0 0 18px ${item.palette.glow}`,
                              }
                            : undefined
                      }
                      className={`relative aspect-[2/3] w-full rounded-md overflow-hidden border bg-[#09080F] transition-all duration-200 ${
                        itemGoty ? 'gp-goty-sheen' : ''
                      } ${
                        active
                          ? itemGoty
                            ? 'scale-[1.04] ring-1 ring-amber-300/75 opacity-100'
                            : 'scale-[1.04] ring-1 ring-white/40 opacity-100'
                          : itemGoty
                            ? 'opacity-90 hover:opacity-100 hover:-translate-y-0.5'
                            : 'border-white/20 opacity-70 hover:opacity-100 hover:-translate-y-0.5'
                      }`}
                    >
                      <img
                        src={item.portraitUrl}
                        alt={item.gameTitle}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fbApplied) return;
                          img.dataset.fbApplied = '1';
                          if (item.headerUrl) {
                            img.src = item.headerUrl;
                          }
                        }}
                        className="w-full h-full object-cover object-top"
                      />
                      {itemGoty && (
                        <span
                          aria-label={`Game of the Year ${itemGoty.year}`}
                          className="gp-goty-badge absolute top-1 left-1 z-10 inline-flex items-center justify-center rounded-full p-0.5"
                        >
                          <Trophy className="w-2.5 h-2.5 stroke-[2.6]" />
                        </span>
                      )}
                    </button>
                    <div className="h-[3px] w-full rounded-full bg-white/10 overflow-hidden">
                      {active && (
                        <div
                          key={`thumb-prog-${stage.id}-${paused ? 'paused' : 'live'}`}
                          className={`h-full rounded-full ${paused ? 'w-full opacity-60' : 'animate-progress-sweep'}`}
                          style={{
                            background: `linear-gradient(90deg, ${item.palette.primary}, ${item.palette.secondary})`,
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
