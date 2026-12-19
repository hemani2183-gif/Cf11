import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Globe,
  LayoutGrid,
  List,
  Loader2,
  Search,
  SlidersHorizontal,
  Tag,
} from 'lucide-react';
import {
  CANONICAL_GENRES,
  fetchSteamPricesBatch,
  normalizeGenre,
  parseGamePriceValue,
  parseReleaseYear,
  type CanonicalGenre,
  type SteamPriceInfo,
  type StudioEntry,
  type StudioGame,
} from '../data/studioGames';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { StudioLogoMark } from './StudioLogoMark';
import { StudioGameCard } from './StudioGameCard';
import { RollingNumber } from './KineticPrimitives';

type PriceSortOption = 'default' | 'price-asc' | 'price-desc' | 'free-sale';
type YearSortOption = 'mixed' | 'year-desc' | 'year-asc';

interface StudioCatalogPageProps {
  studio: StudioEntry | null; // null means Browse All Games across every studio
  initialSearchQuery?: string;
  onBack: () => void;
  onSelectStudio: (studioId: string | 'all-games') => void;
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onQuickView?: (game: StudioGame, studio: StudioEntry) => void;
}

const PAGE_SIZE = 48;

export const StudioCatalogPage: React.FC<StudioCatalogPageProps> = ({
  studio,
  initialSearchQuery = '',
  onBack,
  onSelectStudio,
  onSelectGame,
  onQuickView,
}) => {
  const { studios, allEntries, discoverWorldGame, discovering, requestRemoveGame } = useCatalog();
  const { currency, layoutMode, setLayoutMode } = usePreferences();
  const { steamSync, hideOwnedGames, setHideOwnedGames } = useGamerTools();
  const isAllMode = studio === null;

  const ownedAppIdSet = useMemo(() => {
    const s = new Set<string>();
    for (const item of steamSync?.ownedGames || []) {
      s.add(String(item.appId));
    }
    return s;
  }, [steamSync?.ownedGames]);

  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  const [selectedGenre, setSelectedGenre] = useState<CanonicalGenre>('All Genres');
  const [priceSort, setPriceSort] = useState<PriceSortOption>('default');
  const [yearSort, setYearSort] = useState<YearSortOption>('mixed');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [discoverFeedback, setDiscoverFeedback] = useState<string | null>(null);
  const [steamPricesByAppId, setSteamPricesByAppId] = useState<
    Record<string, SteamPriceInfo | null>
  >({});

  useEffect(() => {
    setSteamPricesByAppId({});
  }, [currency]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setSelectedGenre('All Genres');
    setPriceSort('default');
    setYearSort('mixed');
    setVisibleCount(PAGE_SIZE);
    setDiscoverFeedback(null);
  }, [studio?.id]);

  useEffect(() => {
    if (initialSearchQuery) {
      setSearchQuery(initialSearchQuery);
      setVisibleCount(PAGE_SIZE);
    }
  }, [initialSearchQuery]);

  const sourceEntries = useMemo(() => {
    if (!studio) return allEntries;
    return studio.games.map((game) => ({ game, studio }));
  }, [studio, allEntries]);

  const genreCounts = useMemo(() => {
    const counts: Record<string, number> = { 'All Genres': sourceEntries.length };
    for (const genre of CANONICAL_GENRES) {
      if (genre !== 'All Genres') counts[genre] = 0;
    }
    for (const item of sourceEntries) {
      const g = normalizeGenre(item.game);
      counts[g] = (counts[g] || 0) + 1;
    }
    return counts;
  }, [sourceEntries]);

  const filteredAndSortedEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = sourceEntries.filter(({ game, studio: itemStudio }) => {
      if (hideOwnedGames && steamSync?.synced && game.steamAppId && ownedAppIdSet.has(game.steamAppId)) {
        return false;
      }
      if (selectedGenre !== 'All Genres' && normalizeGenre(game) !== selectedGenre) {
        return false;
      }
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.summary.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        itemStudio.name.toLowerCase().includes(q) ||
        (game.steamAppId || '').includes(q) ||
        game.tags.some((t) => t.toLowerCase().includes(q))
      );
    });

    if (priceSort === 'default' && yearSort === 'mixed') {
      return filtered;
    }

    return [...filtered].sort((a, b) => {
      if (priceSort === 'free-sale') {
        const aPrice = parseGamePriceValue(
          a.game,
          a.game.steamAppId ? steamPricesByAppId[a.game.steamAppId] : null
        );
        const bPrice = parseGamePriceValue(
          b.game,
          b.game.steamAppId ? steamPricesByAppId[b.game.steamAppId] : null
        );
        const aDisc = a.game.steamAppId
          ? steamPricesByAppId[a.game.steamAppId]?.discountPercent || 0
          : 0;
        const bDisc = b.game.steamAppId
          ? steamPricesByAppId[b.game.steamAppId]?.discountPercent || 0
          : 0;
        const aScore = aPrice === 0 ? 1000 : aDisc;
        const bScore = bPrice === 0 ? 1000 : bDisc;
        if (bScore !== aScore) return bScore - aScore;
        if (aPrice !== bPrice) return aPrice - bPrice;
      } else if (priceSort === 'price-asc') {
        const aPrice = parseGamePriceValue(
          a.game,
          a.game.steamAppId ? steamPricesByAppId[a.game.steamAppId] : null
        );
        const bPrice = parseGamePriceValue(
          b.game,
          b.game.steamAppId ? steamPricesByAppId[b.game.steamAppId] : null
        );
        if (aPrice !== bPrice) return aPrice - bPrice;
      } else if (priceSort === 'price-desc') {
        const aPrice = parseGamePriceValue(
          a.game,
          a.game.steamAppId ? steamPricesByAppId[a.game.steamAppId] : null
        );
        const bPrice = parseGamePriceValue(
          b.game,
          b.game.steamAppId ? steamPricesByAppId[b.game.steamAppId] : null
        );
        const aFinite = Number.isFinite(aPrice) ? aPrice : -1;
        const bFinite = Number.isFinite(bPrice) ? bPrice : -1;
        if (bFinite !== aFinite) return bFinite - aFinite;
      }

      if (yearSort === 'year-desc') {
        const diff = parseReleaseYear(b.game) - parseReleaseYear(a.game);
        if (diff !== 0) return diff;
      } else if (yearSort === 'year-asc') {
        const diff = parseReleaseYear(a.game) - parseReleaseYear(b.game);
        if (diff !== 0) return diff;
      }

      return a.game.title.localeCompare(b.game.title);
    });
  }, [sourceEntries, searchQuery, selectedGenre, priceSort, yearSort, steamPricesByAppId, hideOwnedGames, steamSync?.synced, ownedAppIdSet]);

  const visibleEntries = useMemo(
    () => filteredAndSortedEntries.slice(0, visibleCount),
    [filteredAndSortedEntries, visibleCount]
  );

  const requestedCatalogIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    requestedCatalogIdsRef.current.clear();
  }, [currency]);

  const visibleAppIdsKey = visibleEntries
    .map((entry) => entry.game.steamAppId)
    .filter((id): id is string => typeof id === 'string' && id.length > 0)
    .slice(0, 105)
    .join(',');

  // Fetch live Steam prices for currently visible entries cleanly via deduplicated batcher
  useEffect(() => {
    const ids = visibleAppIdsKey ? visibleAppIdsKey.split(',') : [];
    const missingAppIds = ids.filter((id) => !requestedCatalogIdsRef.current.has(id));
    if (missingAppIds.length === 0) return;
    missingAppIds.forEach((id) => requestedCatalogIdsRef.current.add(id));

    let cancelled = false;
    void fetchSteamPricesBatch(missingAppIds, currency).then((prices) => {
      if (!cancelled) {
        setSteamPricesByAppId((prev) => ({ ...prev, ...prices }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [visibleAppIdsKey, currency]);

  const handleSearchWorldSteam = async () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2 || discovering) return;
    setDiscoverFeedback(null);
    const result = await discoverWorldGame(trimmed);
    if (result.status === 'added' || result.status === 'already_discovered') {
      setDiscoverFeedback(result.message);
      setSelectedGenre('All Genres');
    } else {
      setDiscoverFeedback(result.message);
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-3 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Bar Back + Count */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-white/[0.04] hover:bg-[#7C3AED] hover:border-[#7C3AED] dark:hover:border-[#A855F7] hover:text-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          Back to Library
        </button>

        <div className="flex items-center gap-2.5">
          <div className="text-xs font-mono tabular-nums text-[#6D28D9] dark:text-[#C084FC]">
            Showing <RollingNumber value={visibleEntries.length} /> of <RollingNumber value={filteredAndSortedEntries.length} /> matching titles
          </div>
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
        </div>
      </div>

      {/* Main Catalog Container */}
      <div className="fluent-acrylic purple-glow-panel rounded-2xl p-4 sm:p-6 md:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-purple-300/[0.12]">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl studio-tile-active flex items-center justify-center p-2.5 shrink-0">
              {studio ? (
                <StudioLogoMark studioId={studio.id} studioName={studio.name} />
              ) : (
                <LayoutGrid className="w-8 h-8 text-[#C084FC]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-[#6D28D9] dark:text-[#C084FC]">
                {isAllMode
                  ? <>Complete PC Catalog · <RollingNumber value={allEntries.length} /> Verified Titles</>
                  : <>Full Developer Catalog · <RollingNumber value={studio.games.length} /> Official Releases</>}
              </div>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-900 dark:text-white truncate">
                {studio ? studio.name : 'All PC Games Library'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">
                {studio
                  ? studio.tagline
                  : 'Sort the entire multi-studio catalog by genre, Steam price, and release year.'}
              </p>
            </div>
          </div>

          {/* Search Input */}
          <div className="relative w-full sm:w-72 shrink-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setDiscoverFeedback(null);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={studio ? `Search ${studio.name} games...` : `Filter all ${allEntries.length} PC games...`}
              aria-label={studio ? `Search ${studio.name} catalog` : 'Filter all PC games'}
              className="w-full rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#121118]/85 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
            />
          </div>
        </div>

        {/* Studio Switcher Row: All Games + Every Studio */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelectStudio('all-games')}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isAllMode
                ? 'border-[#7C3AED] dark:border-[#C084FC] bg-[#7C3AED] text-white shadow-[0_0_16px_rgba(139,92,246,0.35)]'
                : 'border-slate-200 dark:border-white/[0.1] bg-slate-100/80 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
            <span>All Games ({allEntries.length})</span>
          </button>

          {studios.map((entry) => {
            const active = studio?.id === entry.id;
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => onSelectStudio(entry.id)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#7C3AED] dark:border-[#C084FC] bg-[#7C3AED] text-white shadow-[0_0_16px_rgba(139,92,246,0.35)]'
                    : 'border-slate-200 dark:border-white/[0.1] bg-slate-100/80 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                <span className="w-4 h-4 flex items-center justify-center shrink-0 rounded bg-[#181426] p-0.5">
                  <StudioLogoMark studioId={entry.id} studioName={entry.name} />
                </span>
                <span>{entry.name}</span>
              </button>
            );
          })}
        </div>

        {/* Genre Dropdown + Price Sort + Release Year Sort Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1">
          <label className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Genre
            </span>
            <select
              value={selectedGenre}
              onChange={(e) => {
                setSelectedGenre(e.target.value as CanonicalGenre);
                setVisibleCount(PAGE_SIZE);
              }}
              aria-label="Filter games by genre"
              className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#121118] px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
            >
              {CANONICAL_GENRES.map((genre) => (
                <option key={genre} value={genre}>
                  {genre} ({genreCounts[genre] || 0})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Tag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Price
            </span>
            <select
              value={priceSort}
              onChange={(e) => setPriceSort(e.target.value as PriceSortOption)}
              aria-label="Sort games by price"
              className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#121118] px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
            >
              <option value="default">Default Price Order</option>
              <option value="free-sale">Free &amp; On Sale First</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Calendar className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              Release Year
            </span>
            <select
              value={yearSort}
              onChange={(e) => setYearSort(e.target.value as YearSortOption)}
              aria-label="Sort games by release year"
              className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#121118] px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
            >
              <option value="mixed">Mixed Release Years</option>
              <option value="year-desc">Newest First (2026 → Classic)</option>
              <option value="year-asc">Classic First (Oldest → Newest)</option>
            </select>
          </label>
        </div>

        {steamSync?.synced && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-emerald-900 dark:text-emerald-200 font-medium">
              Steam synced ({steamSync.personaName || steamSync.steamId64} · {steamSync.ownedGames.length} owned)
            </span>
            <label className="inline-flex items-center gap-2 font-semibold text-emerald-800 dark:text-emerald-100 cursor-pointer">
              <input
                type="checkbox"
                checked={hideOwnedGames}
                onChange={(e) => setHideOwnedGames(e.target.checked)}
                className="rounded border-emerald-500 text-[#7C3AED] focus:ring-[#7C3AED]"
              />
              Hide games I already own
            </label>
          </div>
        )}

        {discoverFeedback && (
          <div className="rounded-xl border border-purple-400/30 bg-purple-500/10 px-4 py-2.5 text-xs font-medium text-slate-800 dark:text-purple-100">
            {discoverFeedback}
          </div>
        )}

        {/* Two-up Mobile / 3-up Desktop Grid */}
        {filteredAndSortedEntries.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/70 dark:bg-[#13111B]/70 p-8 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              No games matched {searchQuery ? `“${searchQuery}”` : 'these filters'}.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {searchQuery.trim().length >= 2 && (
                <button
                  type="button"
                  disabled={discovering}
                  onClick={() => void handleSearchWorldSteam()}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-60"
                >
                  {discovering ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  {discovering
                    ? 'Checking Steam Store...'
                    : `Check World / Steam & Auto-Add "${searchQuery.trim()}"`}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGenre('All Genres');
                  setPriceSort('default');
                  setYearSort('mixed');
                  setDiscoverFeedback(null);
                }}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.1] transition-colors"
              >
                Reset Filters
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              className={
                layoutMode === 'compact'
                  ? 'space-y-2.5'
                  : 'grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 md:gap-5'
              }
            >
              {visibleEntries.map(({ game, studio: entryStudio }, idx) => (
                <StudioGameCard
                  key={game.id}
                  game={game}
                  index={idx}
                  columnsOnLg={3}
                  layoutVariant={layoutMode === 'compact' ? 'compact-row' : 'card'}
                  liveSteamPrice={
                    game.steamAppId ? steamPricesByAppId[game.steamAppId] : undefined
                  }
                  onOpenDetails={(selected) => onSelectGame(selected, entryStudio)}
                  onQuickView={
                    onQuickView ? (selected) => onQuickView(selected, entryStudio) : undefined
                  }
                  onRemove={(selected) => requestRemoveGame(selected, entryStudio)}
                />
              ))}
            </div>

            {filteredAndSortedEntries.length > visibleEntries.length && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="rounded-xl border border-purple-500/40 dark:border-purple-400/35 bg-purple-100/80 dark:bg-purple-500/15 hover:bg-[#7C3AED] px-6 py-2.5 text-xs sm:text-sm font-semibold text-[#6D28D9] dark:text-purple-100 hover:text-white transition-colors"
                >
                  Load More Games ({visibleEntries.length} of{' '}
                  {filteredAndSortedEntries.length})
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
