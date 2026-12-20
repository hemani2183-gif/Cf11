import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Check,
  Cpu,
  ExternalLink,
  Film,
  Gamepad2,
  GitCompareArrows,
  Images,
  Layers,
  MonitorCheck,
  Star,
  Store,
  TrendingDown,
  Trash2,
  X,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import { useGamerTools, type BacklogStatus } from '../context/GamerToolsContext';
import {
  formatFallbackStorePrice,
  formatUsdInCurrency,
  getGameRedFlags,
  getGameSubscriptions,
} from '../data/gameIntelligence';
import {
  fetchSteamGamePreview,
  getGotyMeta,
  steamPreviewMemoryCache,
  type PcSpecRow,
  type SteamGamePreview,
  type StoreLink,
  type StudioEntry,
  type StudioGame,
} from '../data/studioGames';
import {
  estimateGamePerformanceTag,
  evaluatePcCompatibility,
  isPcRigComplete,
} from '../utils/pcCompatibility';
import { getGamePortHealth } from '../data/portHealth';
import { PortHealthBadge } from './PortHealthBadge';
import { TrailerVideoPlayer } from './TrailerVideoPlayer';
import { PerfMeterBadge } from './KineticPrimitives';
import { GotyBadge } from './GotyBadge';
import { setTrailerDucking } from '../utils/ambientAudioEngine';

interface QuickViewModalProps {
  game: StudioGame | null;
  studio: StudioEntry | null;
  onClose: () => void;
  onOpenFullPage: (game: StudioGame, studio: StudioEntry) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  game,
  studio,
  onClose,
  onOpenFullPage,
}) => {
  const { requestRemoveGame } = useCatalog();
  const { currency } = usePreferences();
  const {
    pcRig,
    liveEpicFreeTitles,
    setRigModalOpen,
    backlogMap,
    setGameBacklogStatus,
    compareIds,
    toggleCompareGame,
  } = useGamerTools();

  const [details, setDetails] = useState<SteamGamePreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [mediaMode, setMediaMode] = useState<'trailer' | 'screenshot'>('screenshot');
  const [shotIdx, setShotIdx] = useState(0);

  useEffect(() => {
    if (!game) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game, onClose]);

  useEffect(() => {
    if (!game) return;
    setShotIdx(0);

    if (!game.steamAppId) {
      setDetails(null);
      setLoading(false);
      setMediaMode(game.youtubeTrailerId ? 'trailer' : 'screenshot');
      return;
    }

    const cacheKey = `${currency}:${game.steamAppId}`;
    const cached = steamPreviewMemoryCache.get(cacheKey);
    if (cached && cached.trailers !== undefined) {
      setDetails(cached);
      setLoading(false);
      setMediaMode(cached.trailers.length > 0 || game.youtubeTrailerId ? 'trailer' : 'screenshot');
      return;
    }

    let cancelled = false;
    setLoading(true);
    void fetchSteamGamePreview(game.steamAppId, currency).then((payload) => {
      if (cancelled) return;
      if (payload) {
        setDetails(payload);
        setMediaMode(
          payload.trailers && payload.trailers.length > 0
            ? 'trailer'
            : game.youtubeTrailerId
              ? 'trailer'
              : 'screenshot'
        );
      } else {
        setDetails(null);
        setMediaMode(game.youtubeTrailerId ? 'trailer' : 'screenshot');
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [game, currency]);

  const officialCover = useMemo(() => {
    if (!game) return '';
    return game.coverImage
      ? game.coverImage
      : game.steamAppId
        ? `/api/thumb?url=${encodeURIComponent(
            `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.steamAppId}/header.jpg`
          )}`
        : game.fallbackImages[0];
  }, [game]);

  const screenshots = useMemo(() => {
    if (!game) return [];
    const steamShots = details?.screenshots || [];
    if (steamShots.length > 0) return steamShots.slice(0, 6);
    return [officialCover, ...game.fallbackImages].filter(Boolean).slice(0, 5);
  }, [game, details?.screenshots, officialCover]);

  const minSpecs: PcSpecRow[] =
    details?.minimumSpecs && details.minimumSpecs.length > 0
      ? details.minimumSpecs
      : game?.fallbackMinSpecs || [];
  const recSpecs: PcSpecRow[] =
    details?.recommendedSpecs && details.recommendedSpecs.length > 0
      ? details.recommendedSpecs
      : game?.fallbackRecSpecs || [];

  const rigConfigured = isPcRigComplete(pcRig);
  const rigReport = useMemo(
    () => (rigConfigured ? evaluatePcCompatibility(pcRig, minSpecs, recSpecs) : null),
    [rigConfigured, pcRig, minSpecs, recSpecs]
  );

  const perfTag = useMemo(
    () => (game ? estimateGamePerformanceTag(pcRig, game, minSpecs, recSpecs) : null),
    [pcRig, game, minSpecs, recSpecs]
  );

  const youtubeDuckActive = Boolean(
    game &&
      mediaMode === 'trailer' &&
      !(details?.trailers && details.trailers.length > 0) &&
      game.youtubeTrailerId
  );

  useEffect(() => {
    setTrailerDucking('quickview-yt', youtubeDuckActive);
    return () => {
      setTrailerDucking('quickview-yt', false);
    };
  }, [youtubeDuckActive]);

  if (!game || !studio) return null;

  const trailers = details?.trailers || [];
  const hasTrailer = trailers.length > 0 || Boolean(game.youtubeTrailerId);
  const backlogStatus = backlogMap[game.id]?.status || null;
  const isCompared = compareIds.includes(game.id);
  const gotyMeta = getGotyMeta(game);
  const reviewLabel = details?.reviewDesc || game.reviewFallback;
  const releaseDateText = details?.releaseDate || game.releaseDateFallback;
  const subs = getGameSubscriptions(game, liveEpicFreeTitles);
  const redFlags = getGameRedFlags(game, studio.id, details?.categories || []);
  const histLow = details?.historicalLow;

  const getStoreDisplayPrice = (link: StoreLink) => {
    if (link.label === 'Steam' && details?.priceInfo?.price) {
      return details.priceInfo;
    }
    return {
      price: formatFallbackStorePrice(link.price, currency),
      initialPrice: '',
      discountPercent: 0,
    };
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${game.title} quick view`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`animate-panel-pop fluent-acrylic-elevated relative w-full max-w-4xl rounded-2xl overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.75)] my-auto ${
          gotyMeta ? 'gp-goty-hero-banner' : ''
        }`}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-[#13101D]/90">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              <span className="font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                {studio.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>{game.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{releaseDateText}</span>
            </div>
            <div className="flex items-center gap-2.5 min-w-0">
              <h3 className={`text-lg sm:text-xl font-bold truncate ${gotyMeta ? 'gp-gold-text' : 'text-slate-900 dark:text-white'}`}>
                {game.title}
              </h3>
              {gotyMeta && <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact />}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => requestRemoveGame(game, studio, onClose)}
              aria-label={`Remove ${game.title}`}
              title="Remove Game from Catalog"
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/35 dark:border-red-400/25 bg-red-500/10 hover:bg-red-600 hover:text-white hover:border-red-600 px-2.5 py-2 text-xs font-semibold text-red-700 dark:text-red-300 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Remove</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick view"
              className="rounded-xl border border-slate-200 dark:border-white/[0.12] bg-slate-100/80 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.14] p-2 text-slate-700 dark:text-slate-200 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 7 cols: Trailer / Screenshots Stage */}
          <div className="lg:col-span-7 bg-[#0A0910] flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-white/[0.08] bg-[#120F1C]">
              <div className="flex items-center gap-1 rounded-lg bg-white/[0.05] p-1 border border-white/[0.07]">
                <button
                  type="button"
                  disabled={!hasTrailer}
                  onClick={() => setMediaMode('trailer')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-40 ${
                    mediaMode === 'trailer'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Trailer
                </button>
                <button
                  type="button"
                  onClick={() => setMediaMode('screenshot')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    mediaMode === 'screenshot'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Images className="w-3.5 h-3.5" />
                  Screenshots ({screenshots.length})
                </button>
              </div>
              {game.platformBadge && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 truncate">
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                  {game.platformBadge}
                </span>
              )}
            </div>

            <div className="relative aspect-[16/9] w-full bg-black">
              {loading ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400 gp-shimmer">
                  <Film className="w-6 h-6 text-[#C084FC]/70" />
                  <span>Loading official preview...</span>
                </div>
              ) : mediaMode === 'trailer' && trailers[0] ? (
                <TrailerVideoPlayer
                  trailer={trailers[0]}
                  fallbackPoster={officialCover}
                  compactPreview
                  autoPlayMuted
                />
              ) : mediaMode === 'trailer' && game.youtubeTrailerId ? (
                <iframe
                  title={`${game.title} Official Trailer`}
                  src={`https://www.youtube-nocookie.com/embed/${game.youtubeTrailerId}?rel=0`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <img
                  src={screenshots[shotIdx] || officialCover}
                  alt={`${game.title} preview ${shotIdx + 1}`}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fbApplied) return;
                    img.dataset.fbApplied = '1';
                    const fb = game.fallbackImages[0] || officialCover;
                    if (fb) img.src = fb;
                  }}
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {/* Thumbnail Strip */}
            <div className="p-3 bg-[#100E18] flex items-center gap-2 overflow-x-auto border-t border-white/[0.06]">
              {screenshots.map((shot, idx) => (
                <button
                  key={`${shot}-${idx}`}
                  type="button"
                  onClick={() => {
                    setMediaMode('screenshot');
                    setShotIdx(idx);
                  }}
                  className={`relative shrink-0 w-24 aspect-[16/9] rounded-md overflow-hidden border transition-all ${
                    mediaMode === 'screenshot' && shotIdx === idx
                      ? 'border-purple-400 ring-2 ring-purple-400/50'
                      : 'border-white/15 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={shot}
                    alt={`${game.title} thumbnail ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Right 5 cols: Summary, Specs Check, Stores & Actions */}
          <div className="lg:col-span-5 p-5 flex flex-col justify-between gap-4 bg-white/80 dark:bg-[#171423]/95">
            <div className="space-y-4">
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-4">
                {details?.shortDescription || game.summary}
              </p>

              {/* Rating & Tags (unboxed middot metadata) */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  {reviewLabel}
                </span>
                {details?.positivePercent != null && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300 font-semibold">
                      {details.positivePercent}% positive
                    </span>
                  </>
                )}
              </div>

              {/* Quick PC Compatibility Readout */}
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.03] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                    <MonitorCheck className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                    Can Your PC Run This?
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRigModalOpen(true)}
                      className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline"
                    >
                      Test-Drive
                    </button>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                    <button
                      type="button"
                      onClick={() => setRigModalOpen(true)}
                      className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
                    >
                      {rigConfigured ? 'Edit PC Specs' : 'Enter PC Specs'}
                    </button>
                  </div>
                </div>

                {rigReport ? (
                  <div className="space-y-1">
                    {perfTag && <PerfMeterBadge tag={perfTag} size="sm" />}
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      <span
                        className={`font-semibold ${
                          rigReport.verdict === 'recommended'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : rigReport.verdict === 'minimum'
                              ? 'text-sky-700 dark:text-sky-300'
                              : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {rigReport.headline}:{' '}
                      </span>
                      {rigReport.subtext}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {minSpecs[0]?.value
                        ? `Min GPU / Specs: ${minSpecs.find((s) => /graphics|gpu|processor/i.test(s.label))?.value || minSpecs[0].value}`
                        : 'Open Full Page or enter your GPU, CPU & RAM to check performance.'}
                    </span>
                  </p>
                )}
              </div>

              {/* Is the PC Port Fixed Yet? (Compact) */}
              <PortHealthBadge info={getGamePortHealth(game, studio.id)} compact />

              {/* Subscription & Historical Low Intelligence */}
              {(subs.length > 0 || histLow?.cheapestPriceEverUsd != null) && (
                <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-white/[0.03] px-3 py-2.5 space-y-1.5 text-xs">
                  {subs.map((s) => (
                    <div
                      key={s.service}
                      className="flex items-center gap-1.5 font-semibold text-[#6D28D9] dark:text-[#C084FC]"
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>Included in {s.service}</span>
                    </div>
                  ))}
                  {histLow?.cheapestPriceEverUsd != null && (
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                        <TrendingDown className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        {histLow.isHistoricalLow
                          ? 'At All-Time Historical Low!'
                          : histLow.nearHistoricalLow
                            ? 'Near Historical Low'
                            : 'Historical Low'}
                      </span>
                      <span
                        className={`font-bold ${
                          histLow.isHistoricalLow
                            ? 'text-emerald-600 dark:text-emerald-300'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {formatUsdInCurrency(histLow.cheapestPriceEverUsd, currency)}
                        {histLow.cheapestDate ? ` (${histLow.cheapestDate})` : ''}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Deal-Breaker Red-Flag Warnings (DRM / Launchers / Stutter / Anti-Cheat) */}
              {redFlags.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    PC Edition Notes &amp; Red Flags
                  </div>
                  <ul className="space-y-1">
                    {redFlags.map((flag) => (
                      <li
                        key={flag.id}
                        title={flag.detail}
                        className="text-[11px] text-amber-900 dark:text-amber-100/90 leading-snug"
                      >
                        <span className="font-semibold">{flag.label}:</span>{' '}
                        <span className="opacity-85">{flag.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Storefront Regional Links */}
              <div className="space-y-1.5">
                {game.links.slice(0, 3).map((link) => {
                  const p = getStoreDisplayPrice(link);
                  return (
                    <a
                      key={link.label}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-purple-300/20 bg-white dark:bg-white/[0.04] hover:bg-[#7C3AED] hover:text-white hover:border-[#7C3AED] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Store className="w-3.5 h-3.5" />
                        {link.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        {p.initialPrice && (
                          <span className="line-through opacity-60 text-[11px]">
                            {p.initialPrice}
                          </span>
                        )}
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          {p.price}
                        </span>
                        {p.discountPercent > 0 && (
                          <span className="font-bold text-amber-500">
                            -{p.discountPercent}%
                          </span>
                        )}
                        <ExternalLink className="w-3 h-3 opacity-75" />
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="space-y-2.5 pt-3 border-t border-slate-200 dark:border-white/[0.08]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {(['wishlist', 'playing', 'played'] as BacklogStatus[]).map((statusOption) => {
                    const active = backlogStatus === statusOption;
                    return (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() =>
                          void setGameBacklogStatus(
                            game.id,
                            game.title,
                            active ? null : statusOption
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold capitalize transition-colors ${
                          active
                            ? 'bg-[#7C3AED] text-white'
                            : 'bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-purple-100 dark:hover:bg-purple-500/20'
                        }`}
                      >
                        <Bookmark className={`w-3 h-3 ${active ? 'fill-current' : ''}`} />
                        {statusOption}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => toggleCompareGame(game.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                    isCompared
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-300 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-[#7C3AED] hover:text-white'
                  }`}
                >
                  {isCompared ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <GitCompareArrows className="w-3.5 h-3.5" />
                  )}
                  {isCompared ? 'Compared' : 'Compare'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullPage(game, studio);
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                Open Full Game Page (Specs &amp; Reviews)
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
