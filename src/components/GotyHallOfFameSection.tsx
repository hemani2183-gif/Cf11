import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Flame,
  Star,
  Tag,
  Trophy,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  fetchSteamPricesBatch,
  getGotyMeta,
  type SteamPriceInfo,
  type StudioEntry,
  type StudioGame,
} from '../data/studioGames';
import { evaluatePcCompatibility, isPcRigComplete } from '../utils/pcCompatibility';
import { StudioGameCard } from './StudioGameCard';
import { RollingNumber } from './KineticPrimitives';
import { playClickSnap } from '../utils/uiAudio';

interface GotyHallOfFameSectionProps {
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onQuickView?: (game: StudioGame, studio: StudioEntry) => void;
}

type GotyFilterMode = 'all' | 'playable' | 'on-sale';
type GotySortMode = 'year' | 'rating';

function extractRatingScore(game: StudioGame): number {
  const ext = `${game.externalScoreFallback || ''} ${game.reviewFallback}`.toLowerCase();
  const pctMatch = ext.match(/\b(\d{2,3})\s*(?:%|\/\s*100)/);
  if (pctMatch) return Number(pctMatch[1]);
  const outOfTen = ext.match(/\b([89]\.\d|10(?:\.0)?)\s*\/\s*10/);
  if (outOfTen) return Number(outOfTen[1]) * 10;
  if (/overwhelmingly positive/.test(ext)) return 96;
  if (/very positive/.test(ext)) return 88;
  if (/mostly positive/.test(ext)) return 75;
  if (/anticipated|preorder/.test(ext)) return 84;
  return 80;
}

export const GotyHallOfFameSection: React.FC<GotyHallOfFameSectionProps> = ({
  onSelectGame,
  onQuickView,
}) => {
  const { allEntries, requestRemoveGame } = useCatalog();
  const { pcRig, setRigModalOpen } = useGamerTools();
  const { currency } = usePreferences();

  const [filterMode, setFilterMode] = useState<GotyFilterMode>('all');
  const [sortMode, setSortMode] = useState<GotySortMode>('year');
  const [expanded, setExpanded] = useState(false);
  const [livePrices, setLivePrices] = useState<Record<string, SteamPriceInfo | null>>({});

  const rigReady = isPcRigComplete(pcRig);

  const gotyEntries = useMemo(() => {
    const matched: { game: StudioGame; studio: StudioEntry; gotyYear: number; ratingScore: number }[] = [];
    for (const entry of allEntries) {
      const meta = getGotyMeta(entry.game);
      if (!meta) continue;
      matched.push({
        game: entry.game,
        studio: entry.studio,
        gotyYear: meta.year,
        ratingScore: extractRatingScore(entry.game),
      });
    }
    return matched;
  }, [allEntries]);

  const gotyAppIdsKey = gotyEntries
    .map((e) => e.game.steamAppId)
    .filter((id): id is string => Boolean(id))
    .slice(0, 36)
    .join(',');

  useEffect(() => {
    const appIds = gotyAppIdsKey ? gotyAppIdsKey.split(',') : [];
    if (appIds.length === 0) return;

    let cancelled = false;
    setLivePrices({});

    void fetchSteamPricesBatch(appIds, currency).then((prices) => {
      if (!cancelled) {
        setLivePrices(prices);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [gotyAppIdsKey, currency]);

  const onSaleCount = useMemo(
    () =>
      gotyEntries.filter((e) => {
        const p = e.game.steamAppId ? livePrices[e.game.steamAppId] : null;
        return Boolean(p && p.discountPercent > 0);
      }).length,
    [gotyEntries, livePrices]
  );

  const filteredAndSorted = useMemo(() => {
    let list = gotyEntries;

    if (filterMode === 'playable' && rigReady) {
      list = list.filter(({ game }) => {
        const report = evaluatePcCompatibility(
          pcRig,
          game.fallbackMinSpecs || [],
          game.fallbackRecSpecs || []
        );
        return report.verdict === 'recommended' || report.verdict === 'minimum';
      });
    } else if (filterMode === 'on-sale') {
      list = list.filter(({ game }) => {
        const p = game.steamAppId ? livePrices[game.steamAppId] : null;
        return Boolean(p && p.discountPercent > 0);
      });
    }

    return [...list].sort((a, b) => {
      if (sortMode === 'rating') {
        return b.ratingScore - a.ratingScore || b.gotyYear - a.gotyYear;
      }
      return b.gotyYear - a.gotyYear || b.ratingScore - a.ratingScore;
    });
  }, [gotyEntries, filterMode, sortMode, rigReady, pcRig, livePrices]);

  const visibleEntries = expanded ? filteredAndSorted : filteredAndSorted.slice(0, 9);

  if (gotyEntries.length === 0) return null;

  return (
    <section
      id="goty-hall-of-fame"
      aria-labelledby="goty-heading"
      className="mx-auto max-w-[1280px] px-3 sm:px-6 pt-6 pb-4"
    >
      <div className="gp-goty-section-bg relative rounded-2xl sm:rounded-3xl p-4 sm:p-7 md:p-8 overflow-hidden space-y-6">
        {/* Soft golden crest hairline rule along the very top edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#FFD700]/80 to-transparent"
        />

        {/* Header Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 relative z-10">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-[#FFD700]/90">
              <span className="inline-flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                Official Winners &amp; Masterpiece Editions
              </span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span className="font-mono tabular-nums">
                <RollingNumber value={gotyEntries.length} /> PC Titles
              </span>
            </div>

            <h2
              id="goty-heading"
              className="gp-gold-text font-display text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight flex items-center gap-2.5"
            >
              <span aria-hidden="true">🏆</span>
              <span>Game of the Year Hall of Fame</span>
            </h2>

            <p className="text-xs sm:text-sm text-amber-950/80 dark:text-[#FDE68A]/75 leading-relaxed">
              Critically acclaimed PC masterpieces crowned Game of the Year — framed in gilded cards with live regional prices, rig FPS checks, and instant Quick View.
            </p>
          </div>

          {/* Quick Filter & Sort Controls */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Filter Game of the Year titles"
              className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-amber-500/30 bg-white/75 dark:bg-[#14100B]/85 p-1 backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => {
                  playClickSnap();
                  setFilterMode('all');
                }}
                aria-pressed={filterMode === 'all'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  filterMode === 'all'
                    ? 'gp-goty-badge'
                    : 'text-amber-950/80 dark:text-[#FDE68A]/80 hover:text-amber-950 dark:hover:text-[#FFF3B0] hover:bg-amber-500/10'
                }`}
              >
                <Trophy className="w-3 h-3" aria-hidden="true" />
                All GOTY
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickSnap();
                  if (!rigReady) {
                    setRigModalOpen(true);
                  } else {
                    setFilterMode('playable');
                  }
                }}
                aria-pressed={filterMode === 'playable'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  filterMode === 'playable'
                    ? 'gp-goty-badge'
                    : 'text-amber-950/80 dark:text-[#FDE68A]/80 hover:text-amber-950 dark:hover:text-[#FFF3B0] hover:bg-amber-500/10'
                }`}
              >
                <Cpu className="w-3 h-3" aria-hidden="true" />
                Runs on My Rig
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickSnap();
                  setFilterMode('on-sale');
                }}
                aria-pressed={filterMode === 'on-sale'}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  filterMode === 'on-sale'
                    ? 'gp-goty-badge'
                    : 'text-amber-950/80 dark:text-[#FDE68A]/80 hover:text-amber-950 dark:hover:text-[#FFF3B0] hover:bg-amber-500/10'
                }`}
              >
                <Tag className="w-3 h-3" aria-hidden="true" />
                On Sale Now{onSaleCount > 0 ? ` (${onSaleCount})` : ''}
              </button>
            </div>

            <div
              role="group"
              aria-label="Sort Game of the Year titles"
              className="inline-flex items-center gap-1 rounded-xl border border-amber-500/30 bg-white/75 dark:bg-[#14100B]/85 p-1 backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => {
                  playClickSnap();
                  setSortMode('year');
                }}
                aria-pressed={sortMode === 'year'}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  sortMode === 'year'
                    ? 'bg-amber-500/25 text-amber-950 dark:text-[#FFF3B0] border border-amber-400/50'
                    : 'text-amber-950/75 dark:text-[#FDE68A]/70 hover:text-amber-950 dark:hover:text-[#FFF3B0]'
                }`}
              >
                <Flame className="w-3 h-3" aria-hidden="true" />
                Year
              </button>
              <button
                type="button"
                onClick={() => {
                  playClickSnap();
                  setSortMode('rating');
                }}
                aria-pressed={sortMode === 'rating'}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  sortMode === 'rating'
                    ? 'bg-amber-500/25 text-amber-950 dark:text-[#FFF3B0] border border-amber-400/50'
                    : 'text-amber-950/75 dark:text-[#FDE68A]/70 hover:text-amber-950 dark:hover:text-[#FFF3B0]'
                }`}
              >
                <Star className="w-3 h-3" aria-hidden="true" />
                Rating
              </button>
            </div>
          </div>
        </div>

        {/* Golden Cards Grid */}
        {visibleEntries.length > 0 ? (
          <div className="relative z-10 grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 md:gap-5">
            {visibleEntries.map(({ game, studio }, idx) => (
              <StudioGameCard
                key={`goty-${game.id}`}
                game={game}
                index={idx}
                columnsOnLg={3}
                liveSteamPrice={game.steamAppId ? livePrices[game.steamAppId] : undefined}
                onOpenDetails={(selected) => onSelectGame(selected, studio)}
                onQuickView={onQuickView ? (selected) => onQuickView(selected, studio) : undefined}
                onRemove={(selected) => requestRemoveGame(selected, studio)}
              />
            ))}
          </div>
        ) : (
          <div className="relative z-10 rounded-2xl border border-amber-500/25 bg-black/25 py-8 px-4 text-center space-y-2">
            <Trophy className="w-6 h-6 text-[#FFD700] mx-auto opacity-80" aria-hidden="true" />
            <p className="text-sm font-medium text-amber-950 dark:text-[#FFF3B0]">
              {filterMode === 'on-sale'
                ? 'No Game of the Year titles are currently discounted on Steam right now.'
                : 'No Game of the Year titles match your current PC spec filter.'}
            </p>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 px-3.5 py-1.5 text-xs font-semibold text-amber-950 dark:text-[#FFF3B0] transition-colors"
            >
              Show All {gotyEntries.length} GOTY Titles
            </button>
          </div>
        )}

        {/* Expand / Collapse Footer Action */}
        {filteredAndSorted.length > 9 && (
          <div className="relative z-10 pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => {
                playClickSnap();
                setExpanded((prev) => !prev);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 px-5 py-2.5 text-xs sm:text-sm font-semibold text-amber-950 dark:text-[#FFF3B0] shadow-[0_0_24px_rgba(245,158,11,0.2)] transition-all hover:-translate-y-0.5"
            >
              {expanded ? (
                <>
                  Show Top 9 GOTY Winners
                  <ChevronUp className="w-4 h-4" />
                </>
              ) : (
                <>
                  Show All {filteredAndSorted.length} GOTY Winners
                  <ChevronDown className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
