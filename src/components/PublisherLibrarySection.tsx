import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Flame,
  HardDrive,
  LayoutGrid,
  List,
  SlidersHorizontal,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import {
  fetchSteamPricesBatch,
  getGotyMeta,
  parseGamePriceValue,
  parseReleaseYear,
  type SteamPriceInfo,
  type StudioEntry,
  type StudioGame,
} from '../data/studioGames';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import { estimateGameSizeGb, formatFallbackStorePrice } from '../data/gameIntelligence';
import { StudioLogoMark } from './StudioLogoMark';
import { StudioGameCard } from './StudioGameCard';
import { GotyBadge } from './GotyBadge';
import { CornerGamingSticker } from './GamingStickers';
import { ScrollReveal } from './ScrollReveal';
import { RollingNumber, ShimmerSkeletonCard } from './KineticPrimitives';
import { playClickSnap } from '../utils/uiAudio';

interface PublisherLibrarySectionProps {
  selectedStudioId: string;
  onSelectStudio: (studioId: string) => void;
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onQuickView?: (game: StudioGame, studio: StudioEntry) => void;
  onViewAllStudio: (studio: StudioEntry) => void;
  onViewAllCatalog: () => void;
}

type ShelfKey = 'goty' | 'top-rated' | 'under-999' | 'under-25gb' | 'free-to-play' | 'new-hits' | 'open-world' | 'coop';

const FEATURED_SHOWCASE_COUNT = 6;

export const PublisherLibrarySection: React.FC<PublisherLibrarySectionProps> = ({
  selectedStudioId,
  onSelectStudio,
  onSelectGame,
  onQuickView,
  onViewAllStudio,
  onViewAllCatalog,
}) => {
  const { studios, allEntries, requestRemoveGame } = useCatalog();
  const { currency, layoutMode, setLayoutMode } = usePreferences();
  const activeStudio =
    studios.find((s) => s.id === selectedStudioId) || studios[0];

  const featuredGames = activeStudio ? activeStudio.games.slice(0, FEATURED_SHOWCASE_COUNT) : [];
  const [activeShelf, setActiveShelf] = useState<ShelfKey>('top-rated');
  const shelfRailRef = useRef<HTMLDivElement | null>(null);

  const [steamPricesByAppId, setSteamPricesByAppId] = useState<
    Record<string, SteamPriceInfo | null>
  >({});
  const [refreshingCurrency, setRefreshingCurrency] = useState(false);

  const shelfTabs = useMemo(
    () => [
      { key: 'goty' as ShelfKey, label: 'GOTY' },
      { key: 'top-rated' as ShelfKey, label: 'Top Rated' },
      {
        key: 'under-999' as ShelfKey,
        label: currency === 'USD' ? 'Under $15' : currency === 'EUR' ? 'Under €15' : 'Under ₹999',
      },
      { key: 'under-25gb' as ShelfKey, label: 'Under 25 GB' },
      { key: 'free-to-play' as ShelfKey, label: 'Free & F2P' },
      { key: 'new-hits' as ShelfKey, label: '2025–2026 Hits' },
      { key: 'open-world' as ShelfKey, label: 'Open World' },
      { key: 'coop' as ShelfKey, label: 'Co-op & Multi' },
    ],
    [currency]
  );

  useEffect(() => {
    setSteamPricesByAppId({});
    setRefreshingCurrency(true);
    const t = window.setTimeout(() => setRefreshingCurrency(false), 320);
    return () => window.clearTimeout(t);
  }, [currency]);

  const featuredAppIdsKey = featuredGames
    .map((g) => g.steamAppId)
    .filter((id): id is string => Boolean(id))
    .join(',');

  useEffect(() => {
    const appIds = featuredAppIdsKey ? featuredAppIdsKey.split(',') : [];
    if (appIds.length === 0) return;

    let cancelled = false;
    const fetchLatestPrices = () => {
      void fetchSteamPricesBatch(appIds, currency).then((prices) => {
        if (!cancelled) {
          setSteamPricesByAppId((prev) => ({ ...prev, ...prices }));
        }
      });
    };

    fetchLatestPrices();
    const timer = window.setInterval(fetchLatestPrices, 6 * 60 * 60 * 1000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [featuredAppIdsKey, currency]);

  const shelfEntries = useMemo(() => {
    const budgetCeiling = currency === 'INR' ? 999 : 15;
    const filtered = allEntries.filter(({ game }) => {
      const livePrice = game.steamAppId ? steamPricesByAppId[game.steamAppId] : null;
      const numericPrice = parseGamePriceValue(game, livePrice);
      const year = parseReleaseYear(game);
      const haystack = `${game.category} ${game.tags.join(' ')} ${game.summary}`.toLowerCase();

      switch (activeShelf) {
        case 'goty':
          return Boolean(getGotyMeta(game));
        case 'top-rated':
          return /overwhelmingly positive|very positive|9[0-9]|must-play/i.test(
            `${game.reviewFallback} ${game.externalScoreFallback || ''}`
          );
        case 'under-999':
          return numericPrice > 0 && numericPrice <= (livePrice ? budgetCeiling : 999);
        case 'under-25gb':
          return estimateGameSizeGb(game, game.fallbackMinSpecs, game.fallbackRecSpecs) <= 25;
        case 'free-to-play':
          return numericPrice === 0;
        case 'new-hits':
          return year >= 2025;
        case 'open-world':
          return /open world|sandbox|rpg/i.test(haystack);
        case 'coop':
          return /co-op|coop|multiplayer|online/i.test(haystack);
        default:
          return true;
      }
    });
    if (activeShelf === 'goty') {
      return [...filtered]
        .sort((a, b) => (getGotyMeta(b.game)?.year || 0) - (getGotyMeta(a.game)?.year || 0))
        .slice(0, 18);
    }
    return filtered.slice(0, 14);
  }, [allEntries, activeShelf, steamPricesByAppId, currency]);

  const requestedShelfIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    requestedShelfIdsRef.current.clear();
  }, [currency]);

  const shelfAppIdsKey = shelfEntries
    .map((e) => e.game.steamAppId)
    .filter((id): id is string => Boolean(id))
    .slice(0, 20)
    .join(',');

  useEffect(() => {
    const ids = shelfAppIdsKey ? shelfAppIdsKey.split(',') : [];
    const missing = ids.filter((id) => !requestedShelfIdsRef.current.has(id));
    if (missing.length === 0) return;
    missing.forEach((id) => requestedShelfIdsRef.current.add(id));

    let cancelled = false;
    void fetchSteamPricesBatch(missing, currency).then((prices) => {
      if (!cancelled) {
        setSteamPricesByAppId((prev) => ({ ...prev, ...prices }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shelfAppIdsKey, currency]);

  const scrollShelf = (direction: -1 | 1) => {
    const el = shelfRailRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 340, behavior: 'smooth' });
  };

  const totalCatalogGames = allEntries.length;

  return (
    <section id="studios" className="mx-auto max-w-[1280px] px-3 sm:px-6 py-6 sm:py-8 space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#0EA5E9] bg-clip-text text-transparent">
            Official Store &amp; Web Portals · <RollingNumber value={totalCatalogGames} /> PC Games · Prices Auto-Updated Daily
          </div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Games &amp; Developer Library
            </h2>
            <CornerGamingSticker defaultStickerId="fps-bolt" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <button
            type="button"
            onClick={onViewAllCatalog}
            className="inline-flex items-center gap-2 rounded-xl border border-purple-500/40 dark:border-purple-400/35 bg-purple-100/80 dark:bg-purple-500/15 hover:bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-[#6D28D9] dark:text-purple-100 hover:text-white transition-all hover:-translate-y-0.5 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Browse &amp; Sort All (<RollingNumber value={totalCatalogGames} /> Games)
          </button>
        </div>
      </div>

      {/* Developer Tiles */}
      <div className="relative rounded-2xl p-2.5 sm:p-5 border border-slate-200 dark:border-purple-400/25 bg-white/80 dark:bg-[#151221]/70 adaptive-hero-panel transition-all duration-500">
        <div className="grid grid-rows-2 grid-flow-col auto-cols-[calc((100%-1.5rem)/4)] sm:auto-cols-[calc((100%-2.25rem)/4)] gap-2 sm:gap-3 overflow-x-auto snap-x snap-mandatory pb-1 lg:grid-rows-2 lg:grid-flow-row lg:grid-cols-7 lg:gap-3 lg:overflow-visible lg:pb-0">
          {studios.map((studio) => {
            const active = activeStudio ? studio.id === activeStudio.id : false;
            return (
              <button
                key={studio.id}
                type="button"
                onClick={() => {
                  playClickSnap();
                  onSelectStudio(studio.id);
                }}
                onMouseMove={(e) => {
                  const tile = e.currentTarget.querySelector('.gp-spotlight-card') as HTMLElement | null;
                  if (!tile) return;
                  const rect = tile.getBoundingClientRect();
                  tile.style.setProperty('--gp-mx', `${(e.clientX - rect.left).toFixed(1)}px`);
                  tile.style.setProperty('--gp-my', `${(e.clientY - rect.top).toFixed(1)}px`);
                  tile.style.setProperty('--gp-spot-opacity', '1');
                }}
                onMouseLeave={(e) => {
                  const tile = e.currentTarget.querySelector('.gp-spotlight-card') as HTMLElement | null;
                  tile?.style.setProperty('--gp-spot-opacity', '0');
                }}
                aria-pressed={active}
                className={`snap-start group relative flex flex-col items-center gap-1.5 sm:gap-2.5 text-center transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] ${
                  active ? 'lg:-translate-y-1' : 'lg:hover:-translate-y-1'
                }`}
              >
                <div
                  className={`gp-spotlight-card relative w-full aspect-square min-h-[44px] rounded-xl sm:rounded-2xl flex items-center justify-center p-2 sm:p-3 overflow-hidden transition-all duration-200 ${
                    active ? 'studio-tile-active' : 'studio-tile'
                  }`}
                >
                  <div
                    className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${studio.tileGlow} opacity-80 group-hover:opacity-100 transition-opacity`}
                  />
                  <div className="relative z-10 w-full h-full flex items-center justify-center">
                    <StudioLogoMark studioId={studio.id} studioName={studio.name} />
                  </div>
                </div>
                <div className="w-full px-0.5">
                  <div
                    className={`text-[11px] sm:text-xs font-semibold leading-tight truncate ${
                      active
                        ? 'text-[#6D28D9] dark:text-[#E9D5FF]'
                        : 'text-slate-700 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white'
                    }`}
                  >
                    {studio.name}
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                    {studio.games.length} titles
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Steam-Style Interactive Curated Shelves Rail */}
      <ScrollReveal>
        <div className="fluent-acrylic rounded-2xl p-3.5 sm:p-5 space-y-3.5 border border-slate-200 dark:border-purple-400/20">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] dark:text-[#C084FC] mr-1">
                <Flame className="w-3.5 h-3.5" />
                Curated Shelves:
              </span>
              {shelfTabs.map((tab) => {
                const active = activeShelf === tab.key;
                const isGotyTab = tab.key === 'goty';
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveShelf(tab.key)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                      isGotyTab
                        ? active
                          ? 'gp-goty-badge shadow-[0_0_18px_rgba(245,158,11,0.5)]'
                          : 'border border-amber-500/45 bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-500/20'
                        : active
                          ? 'bg-[#7C3AED] text-white shadow-[0_0_16px_rgba(124,58,237,0.4)]'
                          : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-300 hover:bg-purple-100 dark:hover:bg-purple-500/15'
                    }`}
                  >
                    {isGotyTab && <Trophy className="w-3 h-3 shrink-0" />}
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 self-end md:self-auto">
              <button
                type="button"
                onClick={() => scrollShelf(-1)}
                aria-label="Scroll shelf left"
                className="rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-[#7C3AED] hover:text-white p-1.5 text-slate-700 dark:text-slate-200 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollShelf(1)}
                aria-label="Scroll shelf right"
                className="rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-[#7C3AED] hover:text-white p-1.5 text-slate-700 dark:text-slate-200 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative group/rail">
            <button
              type="button"
              onClick={() => scrollShelf(-1)}
              aria-label="Scroll shelf left"
              className="hidden sm:flex items-center justify-center absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full fluent-acrylic-elevated text-slate-800 dark:text-white opacity-0 group-hover/rail:opacity-100 hover:scale-105 transition-all duration-200 shadow-xl"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollShelf(1)}
              aria-label="Scroll shelf right"
              className="hidden sm:flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full fluent-acrylic-elevated text-slate-800 dark:text-white opacity-0 group-hover/rail:opacity-100 hover:scale-105 transition-all duration-200 shadow-xl"
            >
              <ChevronRight className="w-4 h-4" />
            </button>

            <div
              ref={shelfRailRef}
              className="gp-no-scrollbar gp-edge-mask flex items-stretch gap-3 overflow-x-auto snap-x snap-mandatory pb-1 px-1"
            >
              {refreshingCurrency ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <ShimmerSkeletonCard key={`shimmer-${i}`} variant="shelf" />
                ))
              ) : (
                <>
                  {shelfEntries.map(({ game, studio }) => {
                    const gotyMeta = getGotyMeta(game);
                    const isGoty = Boolean(gotyMeta);
                    const livePrice = game.steamAppId ? steamPricesByAppId[game.steamAppId] : null;
                    const displayPrice =
                      livePrice?.price ||
                      formatFallbackStorePrice(game.links[0]?.price || 'Store', currency);
                    const discount = livePrice?.discountPercent || 0;
                    const cover =
                      game.coverImage ||
                      (game.steamAppId
                        ? `/api/thumb?url=${encodeURIComponent(
                            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.steamAppId}/header.jpg`
                          )}`
                        : game.fallbackImages[0]);
                    return (
                      <div
                        key={`${activeShelf}-${game.id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectGame(game, studio)}
                        onMouseMove={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          e.currentTarget.style.setProperty('--gp-mx', `${(e.clientX - rect.left).toFixed(1)}px`);
                          e.currentTarget.style.setProperty('--gp-my', `${(e.clientY - rect.top).toFixed(1)}px`);
                          e.currentTarget.style.setProperty('--gp-spot-opacity', '1');
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.setProperty('--gp-spot-opacity', '0');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectGame(game, studio);
                          }
                        }}
                        className={`gp-spotlight-card snap-start group/shelf relative shrink-0 w-[230px] sm:w-[255px] rounded-xl cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col justify-between ${
                          isGoty
                            ? 'gp-goty-card'
                            : 'border border-slate-200 dark:border-purple-300/15 bg-white/90 dark:bg-[#12101B]/90 overflow-hidden hover:border-purple-500/70'
                        }`}
                      >
                        <div className={`${isGoty ? 'gp-goty-sheen rounded-t-[10px]' : 'gp-holo-sheen'} relative aspect-[16/9] w-full bg-[#0C0A12] overflow-hidden`}>
                          <img
                            src={cover}
                            alt={game.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.dataset.fbApplied) return;
                              img.dataset.fbApplied = '1';
                              const fb = game.fallbackImages[0];
                              if (fb) img.src = fb;
                            }}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover/shelf:scale-105"
                          />
                          {gotyMeta ? (
                            <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
                              <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact />
                              {discount > 0 && (
                                <span className="rounded-md bg-emerald-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow">
                                  -{discount}%
                                </span>
                              )}
                            </div>
                          ) : (
                            discount > 0 && (
                              <span className="absolute top-2 left-2 rounded-md bg-emerald-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white shadow">
                                -{discount}%
                              </span>
                            )
                          )}
                          {onQuickView && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onQuickView(game, studio);
                              }}
                              title="Quick View"
                              aria-label={`Quick view ${game.title}`}
                              className="absolute top-2 right-2 z-10 rounded-md bg-black/70 hover:bg-[#7C3AED] p-1.5 text-white transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="p-2.5 space-y-1">
                          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                            <span className="truncate">{studio.name} · {game.year}</span>
                            <span className="inline-flex items-center gap-0.5 font-mono tabular-nums shrink-0 text-slate-500 dark:text-slate-400">
                              <HardDrive className="w-2.5 h-2.5" />
                              {estimateGameSizeGb(game, game.fallbackMinSpecs, game.fallbackRecSpecs)} GB
                            </span>
                          </div>
                          <h4
                            className={`text-xs font-semibold truncate ${
                              isGoty
                                ? 'gp-gold-text'
                                : 'text-slate-900 dark:text-white group-hover/shelf:text-[#6D28D9] dark:group-hover/shelf:text-[#E9D5FF]'
                            }`}
                          >
                            {game.title}
                          </h4>
                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                            <span className="inline-flex items-center gap-1 text-amber-500 dark:text-amber-400 truncate">
                              <Star className="w-3 h-3 fill-current shrink-0" />
                              <span className="truncate text-slate-600 dark:text-slate-300 font-medium">
                                {game.reviewFallback}
                              </span>
                            </span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                              {displayPrice}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {shelfEntries.length === 0 && (
                    <div className="w-full py-6 text-center text-xs text-slate-500 dark:text-slate-400 inline-flex items-center justify-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                      No titles matched this filter yet — switch shelf tabs or browse the full catalog.
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </ScrollReveal>

      {/* Active Studio Featured 6 Games Panel + View All */}
      {activeStudio && (
        <ScrollReveal>
          <div
            key={activeStudio.id}
            className="animate-fade-up fluent-acrylic purple-glow-panel rounded-2xl p-3 sm:p-6 md:p-7 space-y-4 sm:space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 sm:pb-4 border-b border-slate-200 dark:border-purple-300/[0.12]">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl studio-tile-active flex items-center justify-center p-1.5 shrink-0">
                  <StudioLogoMark
                    studioId={activeStudio.id}
                    studioName={activeStudio.name}
                    sizeClass="w-8 h-8"
                  />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
                    {activeStudio.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                    {activeStudio.tagline}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5">
                <span className="hidden md:inline text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  Showing {featuredGames.length} of {activeStudio.games.length} games
                </span>
                <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-purple-300/20 bg-white dark:bg-[#13111C] p-0.5">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('grid')}
                    aria-label="Grid card view"
                    aria-pressed={layoutMode === 'grid'}
                    className={`rounded-md p-1.5 transition-colors ${
                      layoutMode === 'grid'
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('compact')}
                    aria-label="Compact list view"
                    aria-pressed={layoutMode === 'compact'}
                    className={`rounded-md p-1.5 transition-colors ${
                      layoutMode === 'compact'
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onViewAllStudio(activeStudio)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C084FC]"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  View All ({activeStudio.games.length} Games)
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Two-up Game Cards or Compact List View */}
            <div
              className={
                layoutMode === 'compact'
                  ? 'space-y-2.5'
                  : 'grid grid-cols-2 gap-2.5 sm:gap-4 md:gap-5'
              }
            >
              {featuredGames.map((game, idx) => (
                <StudioGameCard
                  key={game.id}
                  game={game}
                  index={idx}
                  columnsOnLg={2}
                  layoutVariant={layoutMode === 'compact' ? 'compact-row' : 'card'}
                  liveSteamPrice={game.steamAppId ? steamPricesByAppId[game.steamAppId] : undefined}
                  onOpenDetails={(selected) => onSelectGame(selected, activeStudio)}
                  onQuickView={
                    onQuickView ? (selected) => onQuickView(selected, activeStudio) : undefined
                  }
                  onRemove={(selected) => requestRemoveGame(selected, activeStudio)}
                />
              ))}
            </div>

            {activeStudio.games.length > featuredGames.length && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => onViewAllStudio(activeStudio)}
                  className="inline-flex items-center gap-2 rounded-xl border border-purple-500/40 dark:border-purple-400/35 bg-purple-100/80 dark:bg-purple-500/15 hover:bg-[#7C3AED] dark:hover:bg-[#7C3AED] px-5 py-2.5 text-xs sm:text-sm font-semibold text-[#6D28D9] dark:text-purple-100 hover:text-white transition-colors"
                >
                  View All {activeStudio.games.length} {activeStudio.name} Games
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </ScrollReveal>
      )}
    </section>
  );
};
