import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Globe,
  Loader2,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useCatalog, type DiscoverGameResponse } from '../context/CatalogContext';
import { getGotyMeta, type StudioEntry, type StudioGame } from '../data/studioGames';
import { GotyBadge } from './GotyBadge';

interface GlobalGameSearchBarProps {
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onBrowseAllWithQuery?: (query: string) => void;
  autoFocus?: boolean;
}

export const GlobalGameSearchBar: React.FC<GlobalGameSearchBarProps> = ({
  onSelectGame,
  onBrowseAllWithQuery,
  autoFocus = false,
}) => {
  const { allEntries, discovering, discoverWorldGame } = useCatalog();
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [discoverResult, setDiscoverResult] = useState<DiscoverGameResponse | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();

  const localMatches = useMemo(() => {
    if (!lower) return [];
    const exactOrPrefix = allEntries.filter(
      ({ game }) =>
        game.title.toLowerCase().includes(lower) ||
        (game.steamAppId && game.steamAppId === trimmed)
    );
    if (exactOrPrefix.length >= 6) return exactOrPrefix.slice(0, 7);

    const seen = new Set(exactOrPrefix.map((e) => e.game.id));
    const tagMatches = allEntries.filter(
      ({ game, studio }) =>
        !seen.has(game.id) &&
        (studio.name.toLowerCase().includes(lower) ||
          game.category.toLowerCase().includes(lower) ||
          game.tags.some((t) => t.toLowerCase().includes(lower)))
    );
    return [...exactOrPrefix, ...tagMatches].slice(0, 7);
  }, [allEntries, lower, trimmed]);

  const hasStrongTitleMatch = useMemo(() => {
    if (!lower) return false;
    return localMatches.some(
      ({ game }) =>
        game.title.toLowerCase() === lower ||
        game.title.toLowerCase().includes(lower) ||
        game.steamAppId === trimmed
    );
  }, [localMatches, lower, trimmed]);

  const handleGlobalDiscover = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (trimmed.length < 2) return;
    setDropdownOpen(true);

    // If an exact title match is already in local catalog, jump straight to it on Enter
    const exactLocal = localMatches.find(
      ({ game }) =>
        game.title.toLowerCase() === lower || (game.steamAppId && game.steamAppId === trimmed)
    );
    if (exactLocal) {
      onSelectGame(exactLocal.game, exactLocal.studio);
      setDropdownOpen(false);
      setQuery('');
      setDiscoverResult(null);
      return;
    }

    setDiscoverResult(null);
    const result = await discoverWorldGame(trimmed);
    setDiscoverResult(result);
  };

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      <form onSubmit={handleGlobalDiscover} className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onFocus={() => {
            if (trimmed.length > 0) setDropdownOpen(true);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setDiscoverResult(null);
            setDropdownOpen(e.target.value.trim().length > 0);
          }}
          placeholder="Search any PC game (auto-adds real games)..."
          aria-label="Search games across library and world catalog"
          className="w-full rounded-xl border border-slate-200 dark:border-purple-300/20 bg-slate-100/80 dark:bg-white/[0.06] pl-8 pr-8 py-1.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:bg-white dark:focus:bg-[#171522] focus:outline-none transition-colors"
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setDiscoverResult(null);
              setDropdownOpen(false);
            }}
            aria-label="Clear game search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {dropdownOpen && trimmed.length > 0 && (
        <div
          role="listbox"
          aria-label="Game search results"
          className="animate-panel-pop absolute left-0 right-0 mt-2 z-50 rounded-2xl border border-slate-200 dark:border-purple-400/35 fluent-acrylic-elevated shadow-2xl overflow-hidden max-h-[75vh] flex flex-col"
        >
          {/* Local & Discovered Instant Matches */}
          {localMatches.length > 0 && (
            <div className="divide-y divide-slate-200/70 dark:divide-white/[0.06] overflow-y-auto">
              {localMatches.map(({ game, studio, isDiscovered }) => {
                const gotyMeta = getGotyMeta(game);
                return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => {
                    onSelectGame(game, studio);
                    setDropdownOpen(false);
                    setQuery('');
                    setDiscoverResult(null);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-left transition-colors ${
                    gotyMeta
                      ? 'border-l-[3px] border-amber-400 bg-amber-500/[0.06] dark:bg-amber-500/[0.08] hover:bg-amber-500/15'
                      : 'hover:bg-purple-500/10 dark:hover:bg-purple-500/15'
                  }`}
                >
                  <img
                    src={game.coverImage || game.fallbackImages[0]}
                    alt={game.title}
                    referrerPolicy="no-referrer"
                    className={`w-16 h-9 rounded object-cover shrink-0 bg-slate-900 border ${
                      gotyMeta ? 'border-amber-400/75 shadow-[0_0_10px_rgba(245,158,11,0.3)]' : 'border-white/10'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                      <span className={`truncate ${gotyMeta ? 'gp-gold-text' : 'text-slate-900 dark:text-white'}`}>
                        {game.title}
                      </span>
                      {gotyMeta && <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact />}
                      {isDiscovered && (
                        <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 shrink-0">
                          · Added
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                      {studio.name} · {game.year}
                      {game.steamAppId ? ` · Steam ${game.steamAppId}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-300 tabular-nums">
                      {game.links[0]?.price || 'Store'}
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 ml-auto mt-0.5" />
                  </div>
                </button>
                );
              })}
            </div>
          )}

          {/* Global Verification & Auto-Add Action */}
          <div className="p-3 border-t border-slate-200/80 dark:border-purple-300/15 bg-slate-50/90 dark:bg-[#13111D]/95 space-y-2.5">
            {discovering ? (
              <div className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 py-1">
                <Loader2 className="w-4 h-4 animate-spin text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
                <span>Checking real-world Steam catalog for &ldquo;{trimmed}&rdquo;...</span>
              </div>
            ) : discoverResult ? (
              discoverResult.status === 'added' || discoverResult.status === 'already_discovered' ? (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{discoverResult.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const entry =
                        localMatches.find((e) => e.game.steamAppId === discoverResult.game.steamAppId) ||
                        allEntries.find((e) => e.game.steamAppId === discoverResult.game.steamAppId);
                      if (entry) {
                        onSelectGame(entry.game, entry.studio);
                        setDropdownOpen(false);
                        setQuery('');
                        setDiscoverResult(null);
                      }
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                  >
                    Open {discoverResult.game.title}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-3 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold">Game Not Found</div>
                    <div className="opacity-90 mt-0.5">{discoverResult.message}</div>
                  </div>
                </div>
              )
            ) : (
              <div className="flex flex-col gap-2">
                {!hasStrongTitleMatch && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
                    <span>
                      Not in our starter list? Verify &amp; auto-add globally from Steam:
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleGlobalDiscover()}
                    disabled={trimmed.length < 2}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                  >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    {hasStrongTitleMatch ? 'Check World Catalog Anyway' : `Search & Add "${trimmed}"`}
                  </button>
                  {onBrowseAllWithQuery && localMatches.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onBrowseAllWithQuery(trimmed);
                        setDropdownOpen(false);
                      }}
                      className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      Filter All
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
