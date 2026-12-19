import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  GitCompareArrows,
  Plus,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { MAX_COMPARE_GAMES, useGamerTools } from '../context/GamerToolsContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  estimateGameSizeGb,
  formatDownloadTime,
  formatFallbackStorePrice,
  formatUsdInCurrency,
  getGameRedFlags,
  getGameTimeAndMood,
  getMultiplayerCrossplayInfo,
  getPriceHistoryAndVerdict,
} from '../data/gameIntelligence';
import {
  fetchSteamGamePreview,
  normalizeGenre,
  parseReleaseYear,
  steamPreviewMemoryCache,
  type PcSpecRow,
  type SteamGamePreview,
  type StudioEntry,
  type StudioGame,
} from '../data/studioGames';
import {
  estimateGamePerformanceTag,
  evaluatePcCompatibility,
} from '../utils/pcCompatibility';
import { copyTextReliable } from '../utils/clipboard';

interface CompareGamesDrawerProps {
  onOpenGame: (game: StudioGame, studio: StudioEntry) => void;
}

function findSpec(rows: PcSpecRow[], pattern: RegExp): string {
  const match = rows.find((r) => pattern.test(`${r.label} ${r.value}`));
  return match?.value || '—';
}

export const CompareDrawerDock: React.FC = () => {
  const { findGameEntry } = useCatalog();
  const { compareIds, compareDrawerOpen, setCompareDrawerOpen, removeCompareGame } =
    useGamerTools();

  if (compareIds.length === 0 || compareDrawerOpen) return null;

  const entries = compareIds
    .map((id) => findGameEntry(id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  if (entries.length === 0) return null;

  return (
    <div className="animate-panel-pop fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-2xl fluent-acrylic-elevated purple-glow-panel rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-2xl">
      <div className="flex items-center gap-2 min-w-0 overflow-x-auto">
        <GitCompareArrows className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
        {entries.map(({ game }) => (
          <div
            key={game.id}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-purple-300/20 bg-white/85 dark:bg-white/[0.06] px-2 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 shrink-0 max-w-[155px]"
          >
            <span className="truncate">{game.title}</span>
            <button
              type="button"
              onClick={() => removeCompareGame(game.id)}
              aria-label={`Remove ${game.title} from comparison`}
              className="text-slate-400 hover:text-rose-500"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        {entries.length === 1 && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Pick 1–3 more games
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => setCompareDrawerOpen(true)}
        className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
      >
        Compare ({entries.length}/{MAX_COMPARE_GAMES})
      </button>
    </div>
  );
};

export const CompareGamesDrawer: React.FC<CompareGamesDrawerProps> = ({ onOpenGame }) => {
  const { allEntries, findGameEntry } = useCatalog();
  const { currency, internetMbps } = usePreferences();
  const {
    compareIds,
    toggleCompareGame,
    removeCompareGame,
    clearCompareGames,
    compareDrawerOpen,
    setCompareDrawerOpen,
    pcRig,
    setRigModalOpen,
  } = useGamerTools();

  const [detailsMap, setDetailsMap] = useState<Record<string, SteamGamePreview | null>>({});
  const [copiedLink, setCopiedLink] = useState(false);
  const [quickAddId, setQuickAddId] = useState('');

  useEffect(() => {
    if (!compareDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCompareDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [compareDrawerOpen, setCompareDrawerOpen]);

  useEffect(() => {
    if (!compareDrawerOpen) return;
    let cancelled = false;

    compareIds.forEach((id) => {
      const entry = findGameEntry(id);
      const appId = entry?.game.steamAppId;
      if (!appId) return;

      const cacheKey = `${currency}:${appId}`;
      const cached = steamPreviewMemoryCache.get(cacheKey);
      if (cached) {
        setDetailsMap((prev) => ({ ...prev, [cacheKey]: cached }));
        return;
      }

      void fetchSteamGamePreview(appId, currency).then((payload) => {
        if (!cancelled && payload) {
          setDetailsMap((prev) => ({ ...prev, [cacheKey]: payload }));
        }
      });
    });

    return () => {
      cancelled = true;
    };
  }, [compareDrawerOpen, compareIds, findGameEntry, currency]);

  const entries = useMemo(
    () =>
      compareIds
        .map((id) => findGameEntry(id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [compareIds, findGameEntry]
  );

  const quickAddCandidates = useMemo(() => {
    return allEntries
      .filter((e) => !compareIds.includes(e.game.id))
      .slice(0, 60);
  }, [allEntries, compareIds]);

  if (!compareDrawerOpen) return null;

  const handleCopyShareUrl = async () => {
    if (compareIds.length === 0) return;
    const url = `${window.location.origin}/?compare=${encodeURIComponent(compareIds.join(','))}`;
    const ok = await copyTextReliable(url);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const columnsData = entries.map(({ game, studio }) => {
    const cacheKey = game.steamAppId ? `${currency}:${game.steamAppId}` : '';
    const live = cacheKey ? detailsMap[cacheKey] || steamPreviewMemoryCache.get(cacheKey) : null;
    const cover =
      game.coverImage ||
      (game.steamAppId
        ? `/api/thumb?url=${encodeURIComponent(
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.steamAppId}/header.jpg`
          )}`
        : game.fallbackImages[0]);

    const minSpecs = live?.minimumSpecs?.length ? live.minimumSpecs : game.fallbackMinSpecs || [];
    const recSpecs = live?.recommendedSpecs?.length ? live.recommendedSpecs : game.fallbackRecSpecs || [];
    const compat = evaluatePcCompatibility(pcRig, minSpecs, recSpecs);
    const perfTag = estimateGamePerformanceTag(pcRig, game, minSpecs, recSpecs);
    const sizeGb = estimateGameSizeGb(game, minSpecs, recSpecs);
    const dlEta = formatDownloadTime(sizeGb, internetMbps);
    const timeMood = getGameTimeAndMood(game);
    const redFlags = getGameRedFlags(game, studio.id, live?.categories || []);
    const crossplay = getMultiplayerCrossplayInfo(game);
    const priceText =
      live?.priceInfo?.price ||
      formatFallbackStorePrice(game.links[0]?.price || 'Store Price', currency);
    const discountPct = live?.priceInfo?.discountPercent || 0;
    const histLowUsd = live?.historicalLow?.cheapestPriceEverUsd ?? null;
    const priceAnalysis = getPriceHistoryAndVerdict(
      game.title,
      live?.historicalLow?.currentBestUsd ?? null,
      null,
      histLowUsd,
      discountPct,
      priceText
    );

    const steamScore =
      live?.positivePercent != null
        ? `${live.positivePercent}% (${live.reviewDesc})`
        : game.reviewFallback;
    const criticText = live?.metacriticScore
      ? `${live.metacriticScore}/100 Metacritic`
      : game.externalScoreFallback || 'Verified Release';

    return {
      game,
      studio,
      cover,
      minSpecs,
      recSpecs,
      compat,
      perfTag,
      sizeGb,
      dlEta,
      timeMood,
      redFlags,
      crossplay,
      priceText,
      discountPct,
      histLowLabel:
        histLowUsd != null
          ? formatUsdInCurrency(histLowUsd, currency)
          : formatUsdInCurrency(priceAnalysis.lowestUsd, currency),
      priceVerdict: priceAnalysis.verdict,
      steamScore,
      criticText,
    };
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={() => setCompareDrawerOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="2-to-4 Game Side-by-Side Comparison Matrix"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-6xl max-h-[92vh] rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col text-slate-900 dark:text-slate-100"
      >
        {/* Header Bar */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <GitCompareArrows className="w-5 h-5 text-[#7C3AED] dark:text-[#C084FC]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Side-by-Side Comparison Matrix ({entries.length}/{MAX_COMPARE_GAMES})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compare prices, historical lows, install size, playtime, red flags, and FPS on your rig across up to 4 games.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {entries.length < MAX_COMPARE_GAMES && quickAddCandidates.length > 0 && (
              <div className="inline-flex items-center gap-1">
                <select
                  aria-label="Quick add game to comparison"
                  value={quickAddId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setQuickAddId('');
                    if (val) toggleCompareGame(val);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-100 max-w-[180px]"
                >
                  <option value="">+ Quick Add Game...</option>
                  {quickAddCandidates.map((cand) => (
                    <option key={cand.game.id} value={cand.game.id}>
                      {cand.game.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => void handleCopyShareUrl()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/10 hover:bg-[#7C3AED] hover:text-white px-2.5 py-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC] transition-colors"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Link Copied' : 'Copy ?compare= Link'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setRigModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-purple-300/20 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
            >
              <Settings2 className="w-3.5 h-3.5" />
              My PC Specs
            </button>

            {entries.length > 0 && (
              <button
                type="button"
                onClick={clearCompareGames}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-200 hover:bg-rose-500/20"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </button>
            )}

            <button
              type="button"
              onClick={() => setCompareDrawerOpen(false)}
              aria-label="Close comparison matrix"
              className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Comparison Matrix Body */}
        <div className="p-4 sm:p-5 overflow-auto flex-1">
          {columnsData.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-purple-300/25 bg-slate-50/70 dark:bg-white/[0.02] p-10 text-center space-y-2.5">
              <Plus className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No Games Selected Yet (Up to 4)
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Press <kbd className="font-mono px-1 py-0.5 rounded bg-slate-200 dark:bg-white/10">C</kbd> on any game card, use Quick Add above, or tap Compare inside Quick View to build a 2–4 game split matrix.
              </p>
            </div>
          ) : (
            <div className="min-w-[680px]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="align-top border-b border-slate-200 dark:border-white/[0.08]">
                    <th className="w-40 py-2 pr-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Metric
                    </th>
                    {columnsData.map((col) => (
                      <th key={col.game.id} className="pb-4 px-2.5 min-w-[200px] max-w-[260px]">
                        <div className="rounded-xl border border-slate-200 dark:border-purple-300/20 bg-white/85 dark:bg-[#14121E]/90 overflow-hidden">
                          <div className="relative aspect-[16/9] bg-[#0D0B14]">
                            <img
                              src={col.cover}
                              alt={col.game.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.dataset.fbApplied) return;
                                img.dataset.fbApplied = '1';
                                const fb = col.game.fallbackImages[0];
                                if (fb) img.src = fb;
                              }}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removeCompareGame(col.game.id)}
                              aria-label={`Remove ${col.game.title}`}
                              className="absolute top-2 right-2 rounded-lg bg-black/75 hover:bg-rose-600 p-1 text-white transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="p-2.5 space-y-1">
                            <div className="text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC] truncate">
                              {col.studio.name} · {parseReleaseYear(col.game)}
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                              {col.game.title}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setCompareDrawerOpen(false);
                                onOpenGame(col.game, col.studio);
                              }}
                              className="mt-1 w-full inline-flex items-center justify-center gap-1 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors"
                            >
                              Open Game
                              <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Price &amp; Hist. Low
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5 font-mono tabular-nums">
                        <div className="font-bold text-emerald-600 dark:text-emerald-300">
                          {col.priceText}
                          {col.discountPct > 0 ? ` (-${col.discountPct}%)` : ''}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Low: {col.histLowLabel} ·{' '}
                          <span
                            className={
                              col.priceVerdict === 'buy_now' || col.priceVerdict === 'free'
                                ? 'text-emerald-600 dark:text-emerald-300 font-semibold'
                                : 'text-amber-600 dark:text-amber-300 font-semibold'
                            }
                          >
                            {col.priceVerdict === 'free'
                              ? 'Free'
                              : col.priceVerdict === 'buy_now'
                                ? 'Buy Now'
                                : 'Wait for Sale'}
                          </span>
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Install Size &amp; ETA
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5 font-mono tabular-nums text-slate-800 dark:text-slate-100">
                        <div className="font-semibold">{col.sizeGb} GB</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {col.dlEta} at {internetMbps} Mbps
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Playtime &amp; Genre
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5 text-slate-800 dark:text-slate-100">
                        <div className="font-semibold font-mono tabular-nums">{col.timeMood.hoursLabel}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {normalizeGenre(col.game)}
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Steam &amp; Critic
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5">
                        <div className="font-semibold text-sky-700 dark:text-sky-300">
                          {col.steamScore}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {col.criticText}
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Your Rig FPS
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5">
                        {col.compat.verdict === 'incomplete' ? (
                          <button
                            type="button"
                            onClick={() => setRigModalOpen(true)}
                            className="font-semibold text-[#6D28D9] dark:text-[#C084FC] underline"
                          >
                            Enter PC Specs
                          </button>
                        ) : (
                          <div className="space-y-0.5">
                            {col.perfTag && (
                              <div className="font-mono font-bold text-[#6D28D9] dark:text-[#C084FC]">
                                {col.perfTag.label}
                              </div>
                            )}
                            <div
                              className={`text-[11px] font-medium ${
                                col.compat.verdict === 'recommended'
                                  ? 'text-emerald-600 dark:text-emerald-300'
                                  : col.compat.verdict === 'minimum'
                                    ? 'text-amber-600 dark:text-amber-300'
                                    : 'text-rose-600 dark:text-rose-300'
                              }`}
                            >
                              {col.compat.headline}
                            </div>
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Launchers &amp; DRM
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5 text-[11px]">
                        {col.redFlags.length > 0 ? (
                          <span className="text-amber-700 dark:text-amber-300 font-medium">
                            {col.redFlags.map((f) => f.label).join(' · ')}
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-300 font-medium">
                            Clean · Standard Steam / Offline
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Co-op &amp; Crossplay
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5 text-[11px] text-slate-700 dark:text-slate-200">
                        {col.crossplay.badges.join(' · ')}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="py-3 pr-3 font-semibold text-slate-600 dark:text-slate-300">
                      Min / Rec GPU &amp; RAM
                    </td>
                    {columnsData.map((col) => (
                      <td key={col.game.id} className="py-3 px-2.5 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        <div>
                          <strong className="text-slate-800 dark:text-slate-100">Min:</strong>{' '}
                          {findSpec(col.minSpecs, /graphics|video|gpu/i)} · {findSpec(col.minSpecs, /memory|ram/i)}
                        </div>
                        <div>
                          <strong className="text-slate-800 dark:text-slate-100">Rec:</strong>{' '}
                          {findSpec(col.recSpecs, /graphics|video|gpu/i)} · {findSpec(col.recSpecs, /memory|ram/i)}
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
