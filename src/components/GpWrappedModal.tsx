import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Clock,
  Cpu,
  Download,
  Flame,
  Gamepad2,
  Loader2,
  Sparkles,
  Tag,
  Trophy,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import { useGamerTools } from '../context/GamerToolsContext';
import {
  CURRENCY_META,
  formatUsdInCurrency,
  getGameTimeAndMood,
  parseCurrencyPriceToUsd,
} from '../data/gameIntelligence';
import { normalizeGenre } from '../data/studioGames';
import {
  HANDHELD_PRESETS,
  getEffectiveRigHardware,
  isPcRigComplete,
} from '../utils/pcCompatibility';
import {
  calculateGamerXp,
  getProxiedSteamHeaderUrl,
} from '../utils/progression';
import { AvatarWithFrame } from './AvatarWithFrame';

function estimateNumericHours(hoursLabel: string): number {
  if (/6–12|under/i.test(hoursLabel)) return 9;
  if (/45–100/i.test(hoursLabel)) return 62;
  if (/endless/i.test(hoursLabel)) return 35;
  if (/podcast/i.test(hoursLabel)) return 16;
  return 24;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export const GpWrappedModal: React.FC = () => {
  const { user } = useAuth();
  const { findGameEntry, allEntries } = useCatalog();
  const {
    currency,
    selectedAvatar,
    selectedFrameId,
    dailyStreak,
    dailySolvedCount,
  } = usePreferences();
  const {
    wrappedModalOpen,
    setWrappedModalOpen,
    backlogMap,
    pcRig,
    myReviewsCount,
    myHelpfulVotesCount,
  } = useGamerTools();

  const [downloading, setDownloading] = useState(false);
  const year = new Date().getFullYear();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!wrappedModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWrappedModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [wrappedModalOpen, setWrappedModalOpen]);

  const stats = useMemo(() => {
    const entries = Object.values(backlogMap);
    const played = entries.filter((e) => e.status === 'played');
    const playing = entries.filter((e) => e.status === 'playing');
    const wishlisted = entries.filter((e) => e.status === 'wishlist');

    let estimatedHoursPlayed = 0;
    let estimatedSavingsUsd = 0;
    const studioCounts = new Map<string, number>();
    const genreCounts = new Map<string, number>();
    const topGames: Array<{ title: string; steamAppId?: string; status: string }> = [];

    for (const item of entries) {
      const resolved = findGameEntry(item.gameId);
      const game = resolved?.game;
      const studio = resolved?.studio;

      if (studio?.name) {
        studioCounts.set(studio.name, (studioCounts.get(studio.name) || 0) + 1);
      }
      if (game) {
        const g = normalizeGenre(game);
        genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
        const mood = getGameTimeAndMood(game);
        if (item.status === 'played' || item.status === 'playing') {
          const hrs = estimateNumericHours(mood.hoursLabel);
          estimatedHoursPlayed += item.status === 'played' ? hrs : Math.round(hrs * 0.45);
        }
        // Estimate typical best seasonal deal savings (base price vs ~35% tracked sale low)
        const baseUsd = parseCurrencyPriceToUsd(game.links[0]?.price);
        if (baseUsd && baseUsd > 0) {
          estimatedSavingsUsd += baseUsd * 0.35;
        }
      } else if (item.status === 'played') {
        estimatedHoursPlayed += 20;
      }

      if (topGames.length < 3 && (item.status === 'played' || item.status === 'playing' || item.status === 'wishlist')) {
        topGames.push({
          title: game?.title || item.title,
          steamAppId: game?.steamAppId,
          status: item.status === 'played' ? 'Played' : item.status === 'playing' ? 'Playing' : 'Wishlisted',
        });
      }
    }

    if (topGames.length === 0) {
      allEntries.slice(0, 3).forEach((e) => {
        topGames.push({
          title: e.game.title,
          steamAppId: e.game.steamAppId,
          status: e.studio.name,
        });
      });
    }

    const topStudio =
      Array.from(studioCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      'Rockstar Games';
    const topGenre =
      Array.from(genreCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ||
      'Action & Adventure';

    const xp = calculateGamerXp({
      reviewsCount: myReviewsCount,
      helpfulVotesCount: myHelpfulVotesCount,
      dailySolvedCount,
      dailyStreak,
      playedGamesCount: played.length,
    });

    const rigConfigured = isPcRigComplete(pcRig);
    const effRig = getEffectiveRigHardware(pcRig);
    const rigLabel = rigConfigured
      ? effRig.handheld !== 'desktop'
        ? `${HANDHELD_PRESETS[effRig.handheld].shortLabel} · ${effRig.ramGb} GB · ${effRig.resolution.toUpperCase()}`
        : `${effRig.gpuText} · ${effRig.ramGb} GB · ${effRig.resolution.toUpperCase()}`
      : 'Not Configured Yet';

    return {
      playedCount: played.length,
      playingCount: playing.length,
      wishlistedCount: wishlisted.length,
      totalTracked: entries.length,
      estimatedHoursPlayed,
      estimatedSavingsFormatted: formatUsdInCurrency(estimatedSavingsUsd, currency),
      topStudio,
      topGenre,
      topGames,
      xp,
      rigLabel,
      displayName: user?.displayName || selectedAvatar.characterName,
    };
  }, [
    backlogMap,
    findGameEntry,
    allEntries,
    currency,
    myReviewsCount,
    myHelpfulVotesCount,
    dailySolvedCount,
    dailyStreak,
    pcRig,
    user,
    selectedAvatar,
  ]);

  if (!wrappedModalOpen) return null;

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const canvas = canvasRef.current || document.createElement('canvas');
      const W = 1080;
      const H = 1350;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark-obsidian ambient backdrop
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#0B0914');
      bg.addColorStop(0.5, '#151028');
      bg.addColorStop(1, '#090B14');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Violet & Gold ambient glows
      const glow1 = ctx.createRadialGradient(200, 180, 20, 200, 180, 560);
      glow1.addColorStop(0, 'rgba(124, 58, 237, 0.36)');
      glow1.addColorStop(1, 'rgba(124, 58, 237, 0)');
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, W, H);

      const glow2 = ctx.createRadialGradient(900, 1120, 20, 900, 1120, 540);
      glow2.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
      glow2.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, W, H);

      // Subtle outer glass border
      drawRoundedRect(ctx, 36, 36, W - 72, H - 72, 42);
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.34)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Header branding
      ctx.fillStyle = '#C084FC';
      ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`GAMER'S PARADISE · ${year} WRAPPED`, 80, 108);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 58px "Outfit", system-ui, sans-serif';
      ctx.fillText(stats.displayName.slice(0, 22), 80, 182);

      // Rank + XP subtitle
      ctx.fillStyle = '#FCD34D';
      ctx.font = '700 26px "JetBrains Mono", monospace';
      ctx.fillText(
        `${stats.xp.currentRank.rankTitle.toUpperCase()}  ·  ${stats.xp.totalXp.toLocaleString()} XP`,
        80,
        232
      );

      // 4 Hero KPI Glass Cards (2x2 Grid)
      const kpis = [
        { label: 'GAMES PLAYED', val: String(stats.playedCount), sub: `${stats.wishlistedCount} wishlisted`, accent: '#C084FC' },
        { label: 'EST. HOURS PLAYED', val: `${stats.estimatedHoursPlayed}h`, sub: `${stats.playingCount} playing now`, accent: '#38BDF8' },
        { label: 'EST. DEAL SAVINGS', val: stats.estimatedSavingsFormatted || '₹0', sub: `Currency: ${CURRENCY_META[currency].code}`, accent: '#34D399' },
        { label: 'DAILY STREAK', val: `${dailyStreak} days`, sub: `${dailySolvedCount} puzzles solved`, accent: '#FBBF24' },
      ];

      kpis.forEach((k, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = 80 + col * 470;
        const by = 285 + row * 185;
        const bw = 450;
        const bh = 160;

        drawRoundedRect(ctx, bx, by, bw, bh, 26);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 18px "JetBrains Mono", monospace';
        ctx.fillText(k.label, bx + 28, by + 46);

        ctx.fillStyle = k.accent;
        ctx.font = '800 54px "Outfit", system-ui, sans-serif';
        ctx.fillText(k.val.slice(0, 14), bx + 28, by + 108);

        ctx.fillStyle = '#CBD5E1';
        ctx.font = '500 19px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(k.sub, bx + 28, by + 140);
      });

      // Top Studio, Genre & Rig Summary Panel
      drawRoundedRect(ctx, 80, 678, 920, 198, 28);
      ctx.fillStyle = 'rgba(124, 58, 237, 0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.fillText('TOP DEVELOPER STUDIO', 114, 724);
      ctx.fillText('TOP GENRE', 560, 724);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 32px "Outfit", system-ui, sans-serif';
      ctx.fillText(stats.topStudio.slice(0, 22), 114, 766);
      ctx.fillText(stats.topGenre.slice(0, 22), 560, 766);

      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      ctx.fillText('SAVED PC RIG', 114, 816);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '600 22px "JetBrains Mono", monospace';
      ctx.fillText(stats.rigLabel.slice(0, 56), 114, 850);

      // Highlighted Top 3 Games Strip (with CORS-clean proxied thumbnails!)
      ctx.fillStyle = '#E2E8F0';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.fillText('FEATURED HIGHLIGHTS', 80, 932);

      const loadedThumbs = await Promise.all(
        stats.topGames.map((g) =>
          g.steamAppId ? loadCorsImage(getProxiedSteamHeaderUrl(g.steamAppId)) : Promise.resolve(null)
        )
      );

      stats.topGames.forEach((g, idx) => {
        const cx = 80 + idx * 314;
        const cy = 958;
        const cw = 292;
        const ch = 260;

        drawRoundedRect(ctx, cx, cy, cw, ch, 22);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const img = loadedThumbs[idx];
        ctx.save();
        drawRoundedRect(ctx, cx + 12, cy + 12, cw - 24, 152, 14);
        ctx.clip();
        if (img) {
          ctx.drawImage(img, cx + 12, cy + 12, cw - 24, 152);
        } else {
          ctx.fillStyle = '#1E1933';
          ctx.fillRect(cx + 12, cy + 12, cw - 24, 152);
        }
        ctx.restore();

        ctx.fillStyle = '#C084FC';
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillText(`#${idx + 1} · ${g.status.toUpperCase()}`, cx + 16, cy + 194);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 22px "Outfit", system-ui, sans-serif';
        ctx.fillText(g.title.slice(0, 19), cx + 16, cy + 230);
      });

      // Footer
      ctx.fillStyle = '#64748B';
      ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText("Generated locally on GAMER's PARADISE · Share Your PC Gaming Year", 80, 1280);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = url;
      link.download = 'gamers-paradise-wrapped.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-6 overflow-y-auto"
      onClick={() => setWrappedModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="My GP Wrapped Recap"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop relative w-full max-w-2xl rounded-3xl border border-purple-400/35 bg-gradient-to-br from-[#0F0C1B] via-[#17122B] to-[#0B0D18] text-white shadow-[0_30px_90px_rgba(0,0,0,0.75)] overflow-hidden"
      >
        {/* Top Ambient Radial Accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[220px] rounded-full bg-purple-600/25 blur-3xl"
        />

        {/* Header */}
        <div className="relative px-6 pt-5 pb-4 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <AvatarWithFrame
              src={selectedAvatar.portraitUrl}
              alt={stats.displayName}
              frameId={selectedFrameId}
              size="lg"
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-purple-300 font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                GP Wrapped · {year}
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold truncate">
                {stats.displayName}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setWrappedModalOpen(false)}
            aria-label="Close GP Wrapped modal"
            className="rounded-xl p-2 text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Stats */}
        <div className="relative p-6 space-y-5">
          {/* 4 Headline Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-slate-400">
                <Gamepad2 className="w-3.5 h-3.5 text-purple-300" />
                Played
              </div>
              <div className="font-display text-2xl font-extrabold tabular-nums">
                {stats.playedCount}
              </div>
              <div className="text-[11px] text-slate-300">
                {stats.wishlistedCount} wishlisted
              </div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-slate-400">
                <Clock className="w-3.5 h-3.5 text-sky-300" />
                Est. Hours
              </div>
              <div className="font-display text-2xl font-extrabold tabular-nums text-sky-300">
                {stats.estimatedHoursPlayed}h
              </div>
              <div className="text-[11px] text-slate-300">
                {stats.playingCount} playing now
              </div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-slate-400">
                <Tag className="w-3.5 h-3.5 text-emerald-300" />
                Est. Savings
              </div>
              <div className="font-display text-2xl font-extrabold tabular-nums text-emerald-300 truncate">
                {stats.estimatedSavingsFormatted || '₹0'}
              </div>
              <div className="text-[11px] text-slate-300">
                vs tracked deals
              </div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-slate-400">
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                Daily Streak
              </div>
              <div className="font-display text-2xl font-extrabold tabular-nums text-amber-300">
                {dailyStreak}d
              </div>
              <div className="text-[11px] text-slate-300">
                {dailySolvedCount} solved
              </div>
            </div>
          </div>

          {/* Studio, Genre, Rank & PC Rig Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-purple-300/20 bg-purple-500/10 p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-purple-200/80">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                Top Studio &amp; Genre
              </div>
              <div className="font-display text-lg font-bold truncate">{stats.topStudio}</div>
              <div className="text-xs text-purple-200/90">{stats.topGenre}</div>
            </div>

            <div className="rounded-2xl border border-white/12 bg-white/[0.05] p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase text-slate-400">
                <Award className="w-3.5 h-3.5 text-cyan-300" />
                GP Rank &amp; XP
              </div>
              <div className="font-display text-lg font-bold flex items-center gap-2">
                <span>{stats.xp.currentRank.rankTitle}</span>
                <span className="font-mono text-xs text-amber-300 tabular-nums">
                  {stats.xp.totalXp.toLocaleString()} XP
                </span>
              </div>
              <div className="text-[11px] text-slate-300 flex items-center gap-1.5 truncate">
                <Cpu className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="truncate">{stats.rigLabel}</span>
              </div>
            </div>
          </div>

          {/* Top 3 Highlighted Titles */}
          <div className="grid grid-cols-3 gap-2.5">
            {stats.topGames.map((g, idx) => (
              <div
                key={`${g.title}-${idx}`}
                className="rounded-xl border border-white/10 bg-black/30 overflow-hidden"
              >
                <div className="aspect-[16/9] bg-[#141022]">
                  {g.steamAppId && (
                    <img
                      src={getProxiedSteamHeaderUrl(g.steamAppId)}
                      alt={g.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="p-2">
                  <div className="text-[10px] font-mono text-purple-300 uppercase">
                    #{idx + 1} · {g.status}
                  </div>
                  <div className="text-xs font-semibold truncate">{g.title}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Offscreen Canvas for Crisp 1080x1350 PNG Export */}
          <canvas ref={canvasRef} width={1080} height={1350} className="hidden" />

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
            <span className="text-xs text-slate-400">
              Exports a crisp 1080×1350 portrait card ready for Discord, X &amp; Instagram.
            </span>
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadPng()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] hover:brightness-110 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg transition-all disabled:opacity-60"
            >
              {downloading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Rendering PNG...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  Download Shareable PNG
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
