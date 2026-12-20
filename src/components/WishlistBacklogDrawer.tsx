import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Gamepad2,
  Image as ImageIcon,
  Layers,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  MAX_UP_NEXT_QUEUE,
  useGamerTools,
  type BacklogStatus,
} from '../context/GamerToolsContext';
import {
  formatFallbackStorePrice,
  formatUsdInCurrency,
  getGameSubscriptions,
  getGameTimeAndMood,
  getMultiplayerCrossplayInfo,
  parseCurrencyPriceToUsd,
} from '../data/gameIntelligence';
import { estimateGamePerformanceTag, isPcRigComplete } from '../utils/pcCompatibility';
import {
  fetchSteamPricesBatch,
  type SteamPriceInfo,
  type StudioEntry,
  type StudioGame,
} from '../data/studioGames';

interface WishlistBacklogDrawerProps {
  onOpenGame: (game: StudioGame, studio: StudioEntry) => void;
}

type DrawerMode = 'list' | 'smart' | 'card';
type FilterTab = 'all' | BacklogStatus;

const STATUS_LABELS: Record<BacklogStatus, string> = {
  up_next: 'Up Next',
  playing: 'Playing',
  wishlist: 'Wishlist',
  played: 'Played',
  dropped: 'Dropped',
};

const ALL_STATUSES: BacklogStatus[] = ['up_next', 'playing', 'wishlist', 'played', 'dropped'];

function estimateNumericHours(hoursLabel: string): number {
  if (/6–12|under/i.test(hoursLabel)) return 9;
  if (/45–100/i.test(hoursLabel)) return 60;
  if (/endless/i.test(hoursLabel)) return 30;
  if (/podcast/i.test(hoursLabel)) return 15;
  return 22;
}

export const WishlistBacklogDrawer: React.FC<WishlistBacklogDrawerProps> = ({
  onOpenGame,
}) => {
  const { user } = useAuth();
  const {
    currency,
    pcRig,
    selectedAvatar,
    weeklyPlayHours,
    setWeeklyPlayHours,
  } = usePreferences();
  const { allEntries, findGameEntry } = useCatalog();
  const {
    backlogMap,
    upNextCount,
    setGameBacklogStatus,
    exportBacklogJson,
    exportBacklogCsv,
    importBacklogJson,
    backlogDrawerOpen,
    setBacklogDrawerOpen,
    steamSync,
    liveEpicFreeTitles,
    setWrappedModalOpen,
  } = useGamerTools();

  const [mode, setMode] = useState<DrawerMode>('list');
  const [tab, setTab] = useState<FilterTab>('all');
  const [pricesByAppId, setPricesByAppId] = useState<Record<string, SteamPriceInfo | null>>({});
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const [pasteJsonOpen, setPasteJsonOpen] = useState(false);
  const [pasteJsonText, setPasteJsonText] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!backlogDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBacklogDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [backlogDrawerOpen, setBacklogDrawerOpen]);

  const savedEntries = useMemo(() => {
    return Object.values(backlogMap)
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
      .map((item) => ({
        item,
        resolved: findGameEntry(item.gameId),
      }));
  }, [backlogMap, findGameEntry]);

  useEffect(() => {
    setPricesByAppId({});
  }, [currency]);

  const savedAppIdsKey = savedEntries
    .map((x) => x.resolved?.game.steamAppId)
    .filter((id): id is string => Boolean(id))
    .slice(0, 35)
    .join(',');

  useEffect(() => {
    if (!backlogDrawerOpen || !savedAppIdsKey) return;
    const appIds = savedAppIdsKey.split(',');

    let cancelled = false;
    void fetchSteamPricesBatch(appIds, currency).then((prices) => {
      if (!cancelled) {
        setPricesByAppId((prev) => ({ ...prev, ...prices }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [backlogDrawerOpen, savedAppIdsKey, currency]);

  const counts = useMemo(() => {
    return {
      all: savedEntries.length,
      up_next: savedEntries.filter((x) => x.item.status === 'up_next').length,
      playing: savedEntries.filter((x) => x.item.status === 'playing').length,
      wishlist: savedEntries.filter((x) => x.item.status === 'wishlist').length,
      played: savedEntries.filter((x) => x.item.status === 'played').length,
      dropped: savedEntries.filter((x) => x.item.status === 'dropped').length,
    };
  }, [savedEntries]);

  const backlogMetrics = useMemo(() => {
    const activeEntries = savedEntries.filter(
      (x) =>
        x.item.status === 'up_next' ||
        x.item.status === 'playing' ||
        x.item.status === 'wishlist'
    );
    let totalHours = 0;
    let totalUsdValue = 0;

    for (const { resolved } of activeEntries) {
      const g = resolved?.game;
      if (!g) {
        totalHours += 18;
        continue;
      }
      const mood = getGameTimeAndMood(g);
      totalHours += estimateNumericHours(mood.hoursLabel);

      const live = g.steamAppId ? pricesByAppId[g.steamAppId] : null;
      const usdVal =
        parseCurrencyPriceToUsd(live?.price) ??
        parseCurrencyPriceToUsd(g.links[0]?.price);
      if (usdVal) totalUsdValue += usdVal;
    }

    const hrsPerWeek = Math.max(1, weeklyPlayHours || 10);
    const estWeeks = Math.max(1, Math.ceil(totalHours / hrsPerWeek));
    const estMonths = Math.round((estWeeks / 4.33) * 10) / 10;

    return {
      activeCount: activeEntries.length,
      totalHours,
      estWeeks,
      estMonths,
      formattedValue: formatUsdInCurrency(totalUsdValue, currency),
    };
  }, [savedEntries, pricesByAppId, weeklyPlayHours, currency]);

  const smartLists = useMemo(() => {
    const rigReady = isPcRigComplete(pcRig);
    const runsGreat = rigReady
      ? allEntries
          .filter((e) => {
            const tag = estimateGamePerformanceTag(pcRig, e.game, e.game.fallbackMinSpecs, e.game.fallbackRecSpecs);
            return tag?.tone === 'great';
          })
          .slice(0, 6)
      : [];
    const quickBeats = allEntries
      .filter((e) => getGameTimeAndMood(e.game).buckets.includes('under-10h'))
      .slice(0, 6);
    const coopCrossplay = allEntries
      .filter((e) => getMultiplayerCrossplayInfo(e.game).isMultiplayer)
      .slice(0, 6);
    const ownedAppSet = new Set((steamSync?.ownedGames || []).map((g) => g.appId));
    const inSubOrOwned = allEntries
      .filter(
        (e) =>
          (e.game.steamAppId && ownedAppSet.has(e.game.steamAppId)) ||
          getGameSubscriptions(e.game, liveEpicFreeTitles).length > 0
      )
      .slice(0, 6);

    return [
      {
        id: 'runs-great',
        title: rigReady ? 'Runs 60+ FPS on Your Rig' : 'Set PC Specs to Unlock Rig Filter',
        subtitle: rigReady
          ? `Tailored for ${pcRig.gpuText || pcRig.handheld} @ ${(pcRig.resolution || '1080p').toUpperCase()}`
          : 'Configure GPU/CPU in PC Specs to auto-filter smoothly playable games.',
        items: runsGreat,
      },
      {
        id: 'quick-beats',
        title: 'Under 12 Hours (Weekend Finishers)',
        subtitle: 'Tight single-player campaigns that actually shrink your backlog.',
        items: quickBeats,
      },
      {
        id: 'coop-ready',
        title: 'Squad Co-op & Crossplay Ready',
        subtitle: 'Multiplayer games supporting PC + PS5 / Xbox or LAN co-op.',
        items: coopCrossplay,
      },
      {
        id: 'subs-owned',
        title: 'Included in Game Pass / EA Play / Epic Free / Owned',
        subtitle: 'Play immediately without buying duplicate storefront keys.',
        items: inSubOrOwned,
      },
    ];
  }, [allEntries, pcRig, steamSync, liveEpicFreeTitles]);

  // Draw Shareable 1200x675 Gamer Profile Card
  useEffect(() => {
    if (!backlogDrawerOpen || mode !== 'card' || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = 1200;
    const h = 675;

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0D0B16');
    grad.addColorStop(0.55, '#19132E');
    grad.addColorStop(1, '#0A1220');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle accent radial glow
    const glow = ctx.createRadialGradient(240, 140, 20, 240, 140, 520);
    glow.addColorStop(0, 'rgba(124, 58, 237, 0.38)');
    glow.addColorStop(1, 'rgba(124, 58, 237, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Border frame
    ctx.strokeStyle = 'rgba(192, 132, 252, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Header brand + display name
    ctx.fillStyle = '#C084FC';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.fillText("GAMER's PARADISE · PC GAMER PROFILE CARD", 58, 78);

    const displayName = user?.displayName || selectedAvatar.characterName;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 46px Inter, system-ui, sans-serif';
    ctx.fillText(displayName, 58, 134);

    const rigSummary = isPcRigComplete(pcRig)
      ? `${pcRig.gpuText || pcRig.handheld} · ${pcRig.cpuText || 'Handheld APU'} · ${pcRig.ramGb || '16'} GB · ${(pcRig.resolution || '1080p').toUpperCase()}`
      : 'PC Rig: Configure specs in My PC Rig';
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '500 21px "JetBrains Mono", monospace';
    ctx.fillText(rigSummary.slice(0, 74), 58, 174);

    // Stats strip
    const genreCounts = new Map<string, number>();
    for (const { resolved } of savedEntries) {
      const cat = resolved?.game.category;
      if (cat) genreCounts.set(cat, (genreCounts.get(cat) || 0) + 1);
    }
    const topGenres =
      Array.from(genreCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([g]) => g)
        .join(' · ') || 'Action RPG · Open World · Co-op';

    const stats = [
      { label: 'GAMES BEATEN', val: String(counts.played) },
      { label: 'UP NEXT QUEUE', val: `${counts.up_next}/3` },
      { label: 'ACTIVE BACKLOG', val: `${backlogMetrics.totalHours}h (~${backlogMetrics.estWeeks}w)` },
      { label: 'TOP GENRES', val: topGenres },
    ];

    let sx = 58;
    stats.forEach((st, idx) => {
      const boxW = idx === 3 ? 430 : 210;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(sx, 206, boxW, 82);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, 206, boxW, 82);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 13px Inter, system-ui, sans-serif';
      ctx.fillText(st.label, sx + 16, 232);

      ctx.fillStyle = idx === 0 ? '#6EE7B7' : '#FFFFFF';
      ctx.font = idx === 3 ? '600 17px Inter, system-ui, sans-serif' : '800 24px Inter, system-ui, sans-serif';
      ctx.fillText(st.val.slice(0, 38), sx + 16, 268);
      sx += boxW + 16;
    });

    // Top 9 Games Grid
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 20px Inter, system-ui, sans-serif';
    ctx.fillText('TOP TRACKED / FAVORITE GAMES', 58, 336);

    const topNine = (
      savedEntries.length > 0
        ? savedEntries.slice(0, 9).map((s) => ({
            title: s.resolved?.game.title || s.item.title,
            status: STATUS_LABELS[s.item.status],
          }))
        : allEntries.slice(0, 9).map((e) => ({
            title: e.game.title,
            status: e.studio.name,
          }))
    ).slice(0, 9);

    topNine.forEach((g, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const bx = 58 + col * 366;
      const by = 358 + row * 82;

      ctx.fillStyle = 'rgba(124, 58, 237, 0.14)';
      ctx.fillRect(bx, by, 350, 68);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.25)';
      ctx.strokeRect(bx, by, 350, 68);

      ctx.fillStyle = '#C084FC';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText(`#0${idx + 1} · ${g.status.toUpperCase()}`, bx + 14, by + 24);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 17px Inter, system-ui, sans-serif';
      ctx.fillText(g.title.slice(0, 29), bx + 14, by + 50);
    });

    ctx.fillStyle = '#64748B';
    ctx.font = '500 15px Inter, system-ui, sans-serif';
    ctx.fillText("Generated locally with GAMER's PARADISE", 58, 628);
  }, [backlogDrawerOpen, mode, user, selectedAvatar, pcRig, savedEntries, counts, backlogMetrics, allEntries]);

  if (!backlogDrawerOpen) return null;

  const visibleEntries =
    tab === 'all'
      ? savedEntries
      : savedEntries.filter((x) => x.item.status === tab);

  const handleStatusChange = async (
    gameId: string,
    title: string,
    nextStatus: BacklogStatus | null
  ) => {
    const res = await setGameBacklogStatus(gameId, title, nextStatus);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = null;
    }
    if (!res.ok && res.notice) {
      setStatusNotice(res.notice);
      noticeTimerRef.current = window.setTimeout(() => {
        setStatusNotice(null);
        noticeTimerRef.current = null;
      }, 4000);
    } else {
      setStatusNotice(null);
    }
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadGamerCard = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'gamers-paradise-profile-card.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await importBacklogJson(text);
    setImportMessage(
      res.ok
        ? `Imported ${res.count} games & settings successfully.`
        : res.error || 'Could not import JSON file.'
    );
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      onClick={() => setBacklogDrawerOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Personal Wishlist & Played Backlog"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-xl h-full flex flex-col border-l border-purple-400/25 text-slate-900 dark:text-slate-100"
      >
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Bookmark className="w-5 h-5 text-[#7C3AED] dark:text-[#C084FC]" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Backlog Killer &amp; Gamer Dashboard
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {user
                  ? 'Synced to your Google account'
                  : 'Zero-login browser save · Sign in to sync across devices'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setBacklogDrawerOpen(false);
                setWrappedModalOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#EC4899] hover:brightness-110 px-2.5 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap transition-all"
            >
              <Sparkles className="w-3 h-3" />
              My GP Wrapped
            </button>
            <button
              type="button"
              onClick={() => setBacklogDrawerOpen(false)}
              aria-label="Close wishlist drawer"
              className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Top Drawer Mode Switcher */}
        <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-white/[0.08] flex items-center gap-1.5 bg-slate-100/60 dark:bg-white/[0.02]">
          {[
            { id: 'list' as DrawerMode, label: 'My Backlog', icon: Bookmark },
            { id: 'smart' as DrawerMode, label: 'Smart Auto-Lists', icon: Sparkles },
            { id: 'card' as DrawerMode, label: 'Gamer Card & Data', icon: ImageIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setMode(item.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* MODE 1: Backlog List + Calculator */}
        {mode === 'list' && (
          <>
            {/* Backlog Time & Value Calculator */}
            <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/[0.08] bg-[#7C3AED]/[0.06] dark:bg-[#7C3AED]/10 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                  <Clock className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                  <span>
                    Queue: <strong className="font-mono tabular-nums">{backlogMetrics.totalHours}h</strong>
                    {' · '}
                    <strong className="font-mono tabular-nums text-[#6D28D9] dark:text-[#C084FC]">
                      ~{backlogMetrics.estWeeks}w ({backlogMetrics.estMonths} mo)
                    </strong>
                  </span>
                </div>
                <span className="font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-300">
                  Value: {backlogMetrics.formattedValue || formatUsdInCurrency(0, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                <span>Weekly Play Budget:</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={weeklyPlayHours}
                    onChange={(e) => setWeeklyPlayHours(Number(e.target.value) || 10)}
                    aria-label="Weekly play hours"
                    className="w-16 rounded-md border border-slate-300 dark:border-white/15 bg-white dark:bg-[#13111C] px-2 py-0.5 text-xs font-mono tabular-nums text-slate-900 dark:text-white text-right"
                  />
                  <span>hrs/week</span>
                </div>
              </div>
            </div>

            {/* Status Filter Bar (All + 5 Statuses) */}
            <div className="px-4 py-2.5 border-b border-slate-200/70 dark:border-white/[0.08] flex flex-wrap gap-1.5">
              {(['all', ...ALL_STATUSES] as FilterTab[]).map((key) => {
                const active = tab === key;
                const label = key === 'all' ? 'All' : STATUS_LABELS[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    className={`rounded-lg py-1 px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#7C3AED] text-white'
                        : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.1]'
                    }`}
                  >
                    {label}{' '}
                    <span className="font-mono tabular-nums text-[10px] opacity-85">
                      ({key === 'up_next' ? `${counts[key]}/${MAX_UP_NEXT_QUEUE}` : counts[key]})
                    </span>
                  </button>
                );
              })}
            </div>

            {statusNotice && (
              <div className="mx-4 mt-3 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                {statusNotice}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {visibleEntries.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-8 text-center space-y-2">
                  <Gamepad2 className="w-8 h-8 text-slate-400 mx-auto" />
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    No games in {tab === 'all' ? 'your list' : STATUS_LABELS[tab]} yet
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Use the bookmark button or press <kbd className="font-mono px-1 rounded border border-slate-300 dark:border-white/20">W</kbd> on any game to track Up Next (max 3), Playing, Wishlist, Played, or Dropped.
                  </p>
                </div>
              ) : (
                visibleEntries.map(({ item, resolved }) => {
                  const game = resolved?.game;
                  const studio = resolved?.studio;
                  const livePrice = game?.steamAppId ? pricesByAppId[game.steamAppId] : null;
                  const priceLabel =
                    livePrice?.price ||
                    formatFallbackStorePrice(game?.links[0]?.price || '', currency);
                  const discount = livePrice?.discountPercent || 0;
                  const cover =
                    game?.coverImage ||
                    (game?.steamAppId
                      ? `/api/thumb?url=${encodeURIComponent(
                          `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.steamAppId}/header.jpg`
                        )}`
                      : game?.fallbackImages[0]);

                  return (
                    <div
                      key={item.gameId}
                      className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/85 dark:bg-[#13111C]/85 p-3 space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          disabled={!game || !studio}
                          onClick={() => {
                            if (game && studio) {
                              setBacklogDrawerOpen(false);
                              onOpenGame(game, studio);
                            }
                          }}
                          className="w-24 aspect-[16/9] rounded-lg overflow-hidden bg-[#0E0D13] shrink-0 text-left disabled:opacity-60"
                        >
                          {cover && (
                            <img
                              src={cover}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          )}
                        </button>

                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            disabled={!game || !studio}
                            onClick={() => {
                              if (game && studio) {
                                setBacklogDrawerOpen(false);
                                onOpenGame(game, studio);
                              }
                            }}
                            className="text-left text-xs sm:text-sm font-bold text-slate-900 dark:text-white hover:text-[#7C3AED] dark:hover:text-[#C084FC] line-clamp-1"
                          >
                            {game?.title || item.title}
                          </button>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                            {studio && <span className="truncate">{studio.name}</span>}
                            {priceLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-300">
                                  {priceLabel}
                                </span>
                              </>
                            )}
                            {discount > 0 && (
                              <span className="font-mono text-[10px] font-bold text-emerald-500">
                                -{discount}%
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleStatusChange(item.gameId, item.title, null)}
                          aria-label={`Remove ${item.title}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-5 gap-1">
                        {ALL_STATUSES.map((st) => {
                          const active = item.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => void handleStatusChange(item.gameId, item.title, st)}
                              className={`inline-flex items-center justify-center gap-1 rounded-md py-1 px-1 text-[10px] font-medium border transition-colors whitespace-nowrap ${
                                active
                                  ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                                  : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                              }`}
                            >
                              {active && <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />}
                              {STATUS_LABELS[st]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* MODE 2: Smart Auto-Lists */}
        {mode === 'smart' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {smartLists.map((list) => (
              <div
                key={list.id}
                className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#13111C]/80 p-3.5 space-y-2.5"
              >
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                    {list.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {list.subtitle}
                  </p>
                </div>

                {list.items.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                    No matching entries yet for your current filters/profile.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {list.items.map((entry) => {
                      const inQueue = backlogMap[entry.game.id];
                      return (
                        <div
                          key={entry.game.id}
                          className="rounded-lg border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/70 dark:bg-white/[0.03] px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setBacklogDrawerOpen(false);
                              onOpenGame(entry.game, entry.studio);
                            }}
                            className="text-left min-w-0 flex-1 font-semibold text-slate-900 dark:text-white hover:text-[#7C3AED] dark:hover:text-[#C084FC] truncate"
                          >
                            {entry.game.title}
                            <span className="ml-1.5 text-[10px] font-normal text-slate-500 dark:text-slate-400">
                              · {getGameTimeAndMood(entry.game).hoursLabel}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleStatusChange(
                                entry.game.id,
                                entry.game.title,
                                inQueue ? null : upNextCount < MAX_UP_NEXT_QUEUE ? 'up_next' : 'wishlist'
                              )
                            }
                            className={`rounded-md px-2 py-1 text-[10px] font-semibold shrink-0 border ${
                              inQueue
                                ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                                : 'border-slate-300 dark:border-white/15 hover:bg-purple-500/15'
                            }`}
                          >
                            {inQueue ? STATUS_LABELS[inQueue.status] : '+ Queue'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* MODE 3: Shareable 1200x675 Gamer Card & JSON/CSV Data */}
        {mode === 'card' && (
          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#13111C]/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Shareable PNG Gamer Profile Card
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    1200×675 card for Discord, Reddit &amp; Steam profiles with Top 9 games, beaten stats &amp; PC specs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadGamerCard}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </button>
              </div>

              <canvas
                ref={canvasRef}
                width={1200}
                height={675}
                className="w-full h-auto rounded-lg border border-purple-400/25 shadow-lg"
              />
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#13111C]/80 p-4 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  One-Click Data Export &amp; Import
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Back up or transfer your Wishlist, Up Next, Played backlog &amp; PC Rig profile anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      'gamers-paradise-backlog.json',
                      exportBacklogJson(),
                      'application/json;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-purple-500/15 py-2 px-3 text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={() =>
                    triggerDownload(
                      'gamers-paradise-backlog.csv',
                      exportBacklogCsv(),
                      'text/csv;charset=utf-8'
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-purple-500/15 py-2 px-3 text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-500" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-purple-500/15 py-2 px-3 text-xs font-semibold"
                >
                  <Upload className="w-3.5 h-3.5 text-sky-500" />
                  Import JSON File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                onClick={() => setPasteJsonOpen((v) => !v)}
                className="text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC] hover:underline"
              >
                {pasteJsonOpen ? 'Hide JSON Paste Box' : 'Or paste exported JSON directly'}
              </button>

              {pasteJsonOpen && (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={pasteJsonText}
                    onChange={(e) => setPasteJsonText(e.target.value)}
                    placeholder='{"backlog":[...],"pcRig":{...}}'
                    className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-black/40 p-2.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await importBacklogJson(pasteJsonText);
                      setImportMessage(
                        res.ok
                          ? `Imported ${res.count} games & settings successfully.`
                          : res.error || 'Could not parse JSON.'
                      );
                    }}
                    className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Apply Pasted JSON
                  </button>
                </div>
              )}

              {importMessage && (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-300">
                  <Check className="w-3.5 h-3.5" />
                  {importMessage}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
