import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Gift,
  Layers,
  Mail,
  Newspaper,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import { useGamerTools } from '../context/GamerToolsContext';
import {
  CURRENCY_META,
  formatUsdInCurrency,
  getGameSubscriptions,
  type CurrencyCode,
} from '../data/gameIntelligence';
import { getGotyMeta } from '../data/studioGames';
import { GotyBadge } from './GotyBadge';
import {
  MediaPosterFallback,
  RollingNumber,
  ShimmerSkeletonCard,
} from './KineticPrimitives';

interface DealItem {
  id: string;
  title: string;
  store: string;
  steamAppId?: string | null;
  salePrice: string;
  normalPrice: string;
  salePriceUsd?: number | null;
  normalPriceUsd?: number | null;
  cheapestPriceUsd?: number | null;
  cheapestDate?: string | null;
  isHistoricalLow?: boolean;
  savingsPercent: number;
  url: string;
  imageUrl: string | null;
}

interface FreeStoreItem {
  id: string;
  title: string;
  store: string;
  status: 'Free Now' | 'Upcoming Free';
  originalPrice: string;
  endDate: string;
  url: string;
  imageUrl: string | null;
}

interface GiveawayItem {
  id: string;
  title: string;
  platform: string;
  worth: string;
  url: string;
  endDate: string;
  imageUrl: string | null;
}

interface NewsItem {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  url: string;
  imageUrl: string | null;
}

interface SyncMeta {
  lastUpdatedAt: string;
  nextScheduledAt: string;
  syncDateKey: string;
  autoDailyEnabled: boolean;
}

interface GamingFeedPayload {
  deals: DealItem[];
  freeItems: FreeStoreItem[];
  giveaways: GiveawayItem[];
  news: NewsItem[];
  fetchedAt: string;
  syncMeta?: SyncMeta;
}

type FeedTab = 'deals' | 'free' | 'giveaways' | 'news';

interface PriceWatchRule {
  id: string;
  title: string;
  targetPrice: string;
}

interface DealAlertPrefs {
  webhookUrl: string;
  emailTo: string;
  includeFreebies: boolean;
  watches: PriceWatchRule[];
}

const DEAL_ALERTS_STORAGE_KEY = 'gp_deal_alerts_v1';

function readDealAlertPrefs(): DealAlertPrefs {
  if (typeof window === 'undefined') {
    return {
      webhookUrl: '',
      emailTo: '',
      includeFreebies: true,
      watches: [{ id: 'rdr2-watch', title: 'Red Dead Redemption 2', targetPrice: '₹1,000' }],
    };
  }
  try {
    const raw = window.localStorage.getItem(DEAL_ALERTS_STORAGE_KEY);
    if (!raw) {
      return {
        webhookUrl: '',
        emailTo: '',
        includeFreebies: true,
        watches: [{ id: 'rdr2-watch', title: 'Red Dead Redemption 2', targetPrice: '₹1,000' }],
      };
    }
    const p = JSON.parse(raw) as Partial<DealAlertPrefs>;
    return {
      webhookUrl: typeof p.webhookUrl === 'string' ? p.webhookUrl : '',
      emailTo: typeof p.emailTo === 'string' ? p.emailTo : '',
      includeFreebies: p.includeFreebies !== false,
      watches: Array.isArray(p.watches) ? p.watches.slice(0, 12) : [],
    };
  } catch {
    return { webhookUrl: '', emailTo: '', includeFreebies: true, watches: [] };
  }
}

const STORE_PORTALS = [
  { label: 'Steam Specials', url: 'https://store.steampowered.com/specials' },
  { label: 'Epic Free Games', url: 'https://store.epicgames.com/en-US/free-games' },
  { label: 'GOG Deals', url: 'https://www.gog.com/en/games/discounted' },
  { label: 'Steam News Hub', url: 'https://store.steampowered.com/news/' },
];

function formatCountdown(targetMs: number, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(mins)}m`;
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

function resolveFreeEndMs(endDate: string, nowMs: number): number {
  const parsed = Date.parse(endDate);
  if (Number.isFinite(parsed) && parsed > nowMs) return parsed;
  const d = new Date(nowMs);
  const day = d.getUTCDay();
  const daysUntilThu = (4 - day + 7) % 7 || 7;
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + daysUntilThu, 15, 0, 0));
  return target.getTime();
}

interface SeasonalSaleEvent {
  name: string;
  startMs: number;
  note: string;
}

function getNextSteamSeasonalSale(nowMs: number): SeasonalSaleEvent {
  const year = new Date(nowMs).getUTCFullYear();
  const makeSchedule = (y: number): SeasonalSaleEvent[] => [
    { name: 'Steam Spring Sale', startMs: Date.UTC(y, 2, 13, 17, 0, 0), note: 'Major seasonal discounts across PC favorites' },
    { name: 'Steam Summer Sale', startMs: Date.UTC(y, 5, 26, 17, 0, 0), note: 'Biggest annual Steam discount event' },
    { name: 'Steam Autumn Sale', startMs: Date.UTC(y, 8, 29, 17, 0, 0), note: 'Fall blockbuster deals & Steam Awards' },
    { name: 'Steam Winter Sale', startMs: Date.UTC(y, 11, 18, 18, 0, 0), note: 'Holiday blowout discounts & year-end lows' },
  ];
  const candidates = [...makeSchedule(year), ...makeSchedule(year + 1)];
  return candidates.find((evt) => evt.startMs > nowMs) || candidates[candidates.length - 1];
}

function formatFullCountdown(targetMs: number, nowMs: number): { days: string; hours: string; mins: string; secs: string } {
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    days: String(Math.floor(diffSec / 86400)),
    hours: pad(Math.floor((diffSec % 86400) / 3600)),
    mins: pad(Math.floor((diffSec % 3600) / 60)),
    secs: pad(diffSec % 60),
  };
}

const CardThumbnail: React.FC<{
  src: string | null;
  alt: string;
  badgeLabel: string;
  discountPercent?: number;
  statusBadge?: string;
  aspectClassName?: string;
}> = ({
  src,
  alt,
  badgeLabel,
  discountPercent,
  statusBadge,
  aspectClassName = 'aspect-[16/9]',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div
      className={`relative ${aspectClassName} w-full bg-[#0E0D13] overflow-hidden border-b border-slate-200 dark:border-white/[0.07]`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <MediaPosterFallback
          title={alt}
          storeLabel={badgeLabel}
          discountPercent={discountPercent}
          statusBadge={statusBadge}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#13111B]/75 via-transparent to-transparent" />
    </div>
  );
};

export const NewsAndDealsSection: React.FC = () => {
  const { currency, setCurrency } = usePreferences();
  const { liveEpicFreeTitles, setLiveEpicFreeTitles } = useGamerTools();
  const [activeTab, setActiveTab] = useState<FeedTab>('deals');
  const [feed, setFeed] = useState<GamingFeedPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const nextSteamSale = useMemo(() => getNextSteamSeasonalSale(nowMs), [nowMs]);
  const saleClock = useMemo(
    () => formatFullCountdown(nextSteamSale.startMs, nowMs),
    [nextSteamSale.startMs, nowMs]
  );

  const freeRadarItems = useMemo(() => {
    const activeFree = (feed?.freeItems || [])
      .filter((f) => f.status === 'Free Now')
      .slice(0, 2)
      .map((f) => ({
        id: f.id,
        title: f.title,
        label: f.store,
        url: f.url,
      }));
    const freeWeekendNews = (feed?.news || [])
      .filter((n) => /free\s*(weekend|to play|trial|claim)/i.test(n.title))
      .slice(0, 2)
      .map((n) => ({
        id: n.id,
        title: n.title,
        label: 'Free Weekend / Trial',
        url: n.url,
      }));
    return [...activeFree, ...freeWeekendNews].slice(0, 3);
  }, [feed?.freeItems, feed?.news]);

  const [alertPrefs, setAlertPrefs] = useState<DealAlertPrefs>(() => readDealAlertPrefs());
  const [newWatchTitle, setNewWatchTitle] = useState('');
  const [newWatchTarget, setNewWatchTarget] = useState('');
  const [webhookSending, setWebhookSending] = useState(false);
  const [webhookFeedback, setWebhookFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(DEAL_ALERTS_STORAGE_KEY, JSON.stringify(alertPrefs));
    } catch {
      // Ignore quota errors
    }
  }, [alertPrefs]);

  const handleAddWatch = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newWatchTitle.trim();
    if (!title) return;
    const price = newWatchTarget.trim() || `${CURRENCY_META[currency].symbol}999`;
    setAlertPrefs((prev) => ({
      ...prev,
      watches: [
        { id: `${Date.now()}`, title: title.slice(0, 80), targetPrice: price.slice(0, 20) },
        ...prev.watches,
      ].slice(0, 12),
    }));
    setNewWatchTitle('');
    setNewWatchTarget('');
  };

  const handleSendTestWebhook = async () => {
    setWebhookSending(true);
    setWebhookFeedback(null);
    const firstWatch = alertPrefs.watches[0];
    try {
      const res = await fetch('/api/alerts/test-webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: alertPrefs.webhookUrl.trim(),
          watchTitle: firstWatch?.title || '',
          targetPrice: firstWatch?.targetPrice || '',
          includeFreebies: alertPrefs.includeFreebies,
        }),
      });
      const data = (await res.json()) as { sent?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setWebhookFeedback({
          ok: false,
          msg: data.error || 'Could not deliver Discord webhook alert.',
        });
      } else {
        setWebhookFeedback({
          ok: true,
          msg: data.message || 'Live deal alert delivered to Discord!',
        });
      }
    } catch {
      setWebhookFeedback({
        ok: false,
        msg: 'Network error contacting alert relay server.',
      });
    } finally {
      setWebhookSending(false);
    }
  };

  const emailDigestHref = useMemo(() => {
    const recipient = alertPrefs.emailTo.trim();
    const watchLines =
      alertPrefs.watches.length > 0
        ? alertPrefs.watches.map((w) => `- ${w.title} (Alert below ${w.targetPrice})`).join('\n')
        : '- No custom price targets configured';
    const freeLines = (feed?.freeItems || [])
      .filter((f) => f.status === 'Free Now')
      .slice(0, 3)
      .map((f) => `- FREE NOW: ${f.title} (${f.store}) -> ${f.url}`)
      .join('\n');
    const dealLines = (feed?.deals || [])
      .slice(0, 4)
      .map((d) => {
        const sale =
          typeof d.salePriceUsd === 'number'
            ? formatUsdInCurrency(d.salePriceUsd, currency)
            : d.salePrice;
        return `- ${d.title} (${d.store}): ${sale} (-${d.savingsPercent}%${d.isHistoricalLow ? ' ★ All-Time Low' : ''})`;
      })
      .join('\n');
    const body = `GAMER's PARADISE PC Deal & Giveaway Digest (${currency})\n\nTracked Price Alerts:\n${watchLines}\n\n100% Free PC Games:\n${freeLines || '- Check Epic Free Games weekly'}\n\nTop Discounts:\n${dealLines || '- Live feed syncing'}\n`;
    return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent("GAMER's PARADISE — PC Deal & Freebie Alert Digest")}&body=${encodeURIComponent(body)}`;
  }, [alertPrefs, feed, currency]);

  const loadFeed = useCallback(
    async (isManual = false) => {
      if (isManual) setRefreshing(true);
      try {
        const endpoint = isManual ? '/api/gaming-feed?refresh=1' : '/api/gaming-feed';
        const res = await fetch(endpoint);
        if (res.ok) {
          const data = (await res.json()) as GamingFeedPayload;
          setFeed(data);
          const activeFree = (data.freeItems || [])
            .filter((item) => item.status === 'Free Now')
            .map((item) => item.title);
          setLiveEpicFreeTitles(activeFree);
        }
      } catch {
        // Fallback store portals remain available
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [setLiveEpicFreeTitles]
  );

  const syncMetaRef = useRef(feed?.syncMeta);
  syncMetaRef.current = feed?.syncMeta;

  useEffect(() => {
    void loadFeed(false);

    const checkDailyRefresh = () => {
      if (document.visibilityState === 'visible') {
        const meta = syncMetaRef.current;
        const nextIso = meta?.nextScheduledAt;
        const todayKey = new Date().toISOString().slice(0, 10);
        if (
          !meta ||
          meta.syncDateKey !== todayKey ||
          (nextIso && Date.now() >= new Date(nextIso).getTime())
        ) {
          void loadFeed(false);
        }
      }
    };

    const timer = window.setInterval(checkDailyRefresh, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', checkDailyRefresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkDailyRefresh);
    };
  }, [loadFeed]);

  const lastSyncFormatted = feed?.syncMeta?.lastUpdatedAt
    ? new Date(feed.syncMeta.lastUpdatedAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Syncing today';

  return (
    <section id="deals-news" className="mx-auto max-w-[1280px] px-3 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6D28D9] dark:text-[#C084FC] font-medium">
            <span>Daily Auto-Synced Tracker</span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
            <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 font-normal">
              <CalendarClock className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C084FC]" />
              Updates every 24h · Last synced: {lastSyncFormatted}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            PC Gaming News, Sales, Free Items &amp; Giveaways
          </h2>
        </div>

        {/* Store Direct Shortcuts */}
        <div className="flex flex-wrap items-center gap-2">
          {STORE_PORTALS.map((portal) => (
            <a
              key={portal.label}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-purple-300/15 bg-white/80 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.09] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              {portal.label}
              <ExternalLink className="w-3 h-3 text-[#6D28D9] dark:text-[#C084FC]" />
            </a>
          ))}
        </div>
      </div>

      {/* Live Steam Seasonal Sale Countdown & Free Weekend Radar */}
      <div className="fluent-acrylic rounded-2xl p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center border border-purple-400/20">
        <div className="lg:col-span-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#6D28D9] dark:text-[#C084FC]">
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              Next Steam Seasonal Sale
            </div>
            <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
              {nextSteamSale.name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {nextSteamSale.note}
            </div>
          </div>

          <div
            aria-label={`Countdown to ${nextSteamSale.name}`}
            className="flex items-center gap-1.5 font-mono tabular-nums shrink-0"
          >
            {[
              { val: saleClock.days, unit: 'D' },
              { val: saleClock.hours, unit: 'H' },
              { val: saleClock.mins, unit: 'M' },
              { val: saleClock.secs, unit: 'S' },
            ].map((cell) => (
              <div
                key={cell.unit}
                className="min-w-[42px] rounded-lg border border-purple-400/30 bg-[#7C3AED]/10 dark:bg-white/[0.05] px-2 py-1.5 text-center"
              >
                <div className="text-sm font-bold text-slate-900 dark:text-white leading-none">
                  {cell.val}
                </div>
                <div className="text-[9px] text-[#6D28D9] dark:text-[#C084FC] mt-0.5">
                  {cell.unit}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 lg:border-l lg:border-slate-200 dark:lg:border-white/[0.08] lg:pl-5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Free Weekend &amp; Play Free Radar
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('free')}
              className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
            >
              View All Free →
            </button>
          </div>
          {freeRadarItems.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {freeRadarItems.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-200 transition-colors max-w-full"
                >
                  <span className="truncate max-w-[190px]">{item.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                </a>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-600 dark:text-slate-400">
              No active Steam Free Weekends spotted yet — check Epic&apos;s weekly free rotation and{' '}
              <a
                href="https://store.steampowered.com/genre/Free%20to%20Play/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
              >
                Steam Free-to-Play
              </a>
              .
            </div>
          )}
        </div>
      </div>

      <div className="fluent-acrylic purple-glow-panel rounded-2xl p-3.5 sm:p-6 space-y-5">
        {/* Tabs + Sync Now */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Gaming feed categories"
            className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.03] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'deals'}
              onClick={() => setActiveTab('deals')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'deals'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
              }`}
            >
              <Tag className="w-3.5 h-3.5" />
              Steam &amp; Epic Sales
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'free'}
              onClick={() => setActiveTab('free')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'free'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Free on Epic &amp; Steam
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'giveaways'}
              onClick={() => setActiveTab('giveaways')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'giveaways'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              PC Giveaways
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'news'}
              onClick={() => setActiveTab('news')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'news'
                  ? 'bg-[#7C3AED] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
              }`}
            >
              <Newspaper className="w-3.5 h-3.5" />
              Gaming News
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Inline Regional Currency Toggle */}
            <div
              role="group"
              aria-label="Deal Pricing Currency"
              className="inline-flex items-center rounded-lg border border-slate-200 dark:border-white/[0.1] bg-slate-100/80 dark:bg-white/[0.04] p-0.5"
            >
              {(['INR', 'USD', 'EUR'] as CurrencyCode[]).map((code) => {
                const active = currency === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    aria-pressed={active}
                    className={`px-2 py-1 text-[11px] font-mono font-semibold rounded-md transition-colors ${
                      active
                        ? 'bg-[#7C3AED] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {CURRENCY_META[code].symbol} {code}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => loadFeed(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-purple-300/20 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-100 dark:hover:bg-[#7C3AED]/30 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? 'Syncing...' : 'Sync Today Now'}
            </button>
          </div>
        </div>

        {/* Feed Content */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <ShimmerSkeletonCard colSpan2 />
            {[1, 2, 3, 4].map((i) => (
              <ShimmerSkeletonCard key={i} />
            ))}
          </div>
        ) : activeTab === 'deals' ? (
          feed && feed.deals.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {feed.deals.slice(0, 5).map((deal, idx) => {
                const isHeroBento = idx === 0;
                const displaySale =
                  typeof deal.salePriceUsd === 'number'
                    ? formatUsdInCurrency(deal.salePriceUsd, currency)
                    : deal.salePrice;
                const displayNormal =
                  typeof deal.normalPriceUsd === 'number'
                    ? formatUsdInCurrency(deal.normalPriceUsd, currency)
                    : deal.normalPrice;
                const displayCheapest =
                  typeof deal.cheapestPriceUsd === 'number'
                    ? formatUsdInCurrency(deal.cheapestPriceUsd, currency)
                    : null;
                const subs = getGameSubscriptions({ title: deal.title }, liveEpicFreeTitles);
                const dealWindowEnd = feed?.syncMeta?.nextScheduledAt
                  ? Date.parse(feed.syncMeta.nextScheduledAt)
                  : nowMs + 14 * 3600 * 1000;
                const dealGoty = getGotyMeta({
                  steamAppId: deal.steamAppId || undefined,
                  title: deal.title,
                });

                return (
                  <a
                    key={deal.id}
                    href={deal.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--gp-mx', `${(e.clientX - rect.left).toFixed(1)}px`);
                      e.currentTarget.style.setProperty('--gp-my', `${(e.clientY - rect.top).toFixed(1)}px`);
                      e.currentTarget.style.setProperty('--gp-spot-opacity', '1');
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.setProperty('--gp-spot-opacity', '0');
                    }}
                    className={`gp-spotlight-card group rounded-xl hover:-translate-y-0.5 transition-all ${
                      dealGoty
                        ? 'gp-goty-card'
                        : 'border border-slate-200 dark:border-white/[0.1] bg-white/90 dark:bg-[#13111B]/85 backdrop-blur-md overflow-hidden hover:border-purple-400/60 hover:shadow-[0_10px_24px_rgba(124,58,237,0.18)] dark:hover:shadow-[0_0_24px_rgba(147,51,234,0.28)]'
                    } ${
                      isHeroBento
                        ? 'md:col-span-2 lg:col-span-2 grid grid-cols-1 md:grid-cols-12'
                        : 'flex flex-col justify-between'
                    }`}
                  >
                    <div className={`${isHeroBento ? 'md:col-span-7 relative' : 'relative'} ${dealGoty ? 'gp-goty-sheen overflow-hidden rounded-t-[10px]' : ''}`}>
                      <CardThumbnail
                        src={deal.imageUrl}
                        alt={deal.title}
                        badgeLabel={deal.store}
                        discountPercent={deal.savingsPercent}
                        aspectClassName={
                          isHeroBento
                            ? 'aspect-[16/9] md:aspect-auto md:h-full md:min-h-[245px]'
                            : 'aspect-[16/9]'
                        }
                      />
                      {isHeroBento ? (
                        <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-black/75 px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-300 backdrop-blur-md">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                            </span>
                            LIVE · Ends in {formatCountdown(dealWindowEnd, nowMs)}
                          </div>
                          {dealGoty && <GotyBadge year={dealGoty.year} award={dealGoty.award} compact />}
                        </div>
                      ) : (
                        dealGoty && (
                          <div className="absolute top-2.5 left-2.5 z-20">
                            <GotyBadge year={dealGoty.year} award={dealGoty.award} compact />
                          </div>
                        )
                      )}
                    </div>
                    <div
                      className={`${
                        isHeroBento ? 'md:col-span-5 p-5' : 'p-4 flex-1'
                      } flex flex-col justify-between gap-3`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium">
                            {isHeroBento ? `#1 Featured Deal · ${deal.store}` : deal.store}
                          </span>
                          <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-semibold">
                            <RollingNumber value={deal.savingsPercent} prefix="-" suffix="% OFF" />
                          </span>
                        </div>
                        <h3
                          className={`${
                            isHeroBento ? 'text-base sm:text-lg font-bold' : 'text-sm font-semibold'
                          } transition-colors line-clamp-2 ${
                            dealGoty
                              ? 'gp-gold-text'
                              : 'text-slate-900 dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-purple-300'
                          }`}
                        >
                          {deal.title}
                        </h3>
                        {(deal.isHistoricalLow || displayCheapest || subs.length > 0) && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                            {deal.isHistoricalLow ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                All-Time Low
                              </span>
                            ) : displayCheapest ? (
                              <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                All-Time Low: {displayCheapest}
                                {deal.cheapestDate ? ` (${deal.cheapestDate})` : ''}
                              </span>
                            ) : null}
                            {subs.length > 0 && (
                              <span className="inline-flex items-center gap-1 font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                                <Layers className="w-3 h-3 shrink-0" />
                                In {subs[0].service}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-white/[0.06] text-xs">
                        <div className="flex items-center gap-2 font-mono tabular-nums">
                          <span
                            className={`${
                              isHeroBento ? 'text-base font-bold' : 'font-semibold'
                            } text-slate-900 dark:text-white`}
                          >
                            {displaySale}
                          </span>
                          {displayNormal && (
                            <span className="text-slate-400 dark:text-slate-500 line-through">{displayNormal}</span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 group-hover:text-[#6D28D9] dark:group-hover:text-purple-300 font-semibold">
                          View Deal <ExternalLink className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.02] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-300">
              <span>Live deal feed is currently unavailable—open Steam Specials or Epic Games directly.</span>
              <a
                href="https://store.steampowered.com/specials"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white shrink-0"
              >
                Open Steam Specials <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )
        ) : activeTab === 'free' ? (
          feed && feed.freeItems && feed.freeItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {feed.freeItems.map((item, idx) => {
                const isHeroBento = idx === 0;
                const endTargetMs = resolveFreeEndMs(item.endDate, nowMs);
                const freeGoty = getGotyMeta({ title: item.title });
                return (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--gp-mx', `${(e.clientX - rect.left).toFixed(1)}px`);
                      e.currentTarget.style.setProperty('--gp-my', `${(e.clientY - rect.top).toFixed(1)}px`);
                      e.currentTarget.style.setProperty('--gp-spot-opacity', '1');
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.setProperty('--gp-spot-opacity', '0');
                    }}
                    className={`gp-spotlight-card group rounded-xl hover:-translate-y-0.5 transition-all ${
                      freeGoty
                        ? 'gp-goty-card'
                        : 'border border-slate-200 dark:border-white/[0.1] bg-white/90 dark:bg-[#13111B]/85 backdrop-blur-md overflow-hidden hover:border-purple-400/60 hover:shadow-[0_10px_24px_rgba(124,58,237,0.18)] dark:hover:shadow-[0_0_24px_rgba(147,51,234,0.28)]'
                    } ${
                      isHeroBento
                        ? 'md:col-span-2 lg:col-span-2 grid grid-cols-1 md:grid-cols-12'
                        : 'flex flex-col justify-between'
                    }`}
                  >
                    <div className={`${isHeroBento ? 'md:col-span-7 relative' : 'relative'} ${freeGoty ? 'gp-goty-sheen overflow-hidden rounded-t-[10px]' : ''}`}>
                      <CardThumbnail
                        src={item.imageUrl}
                        alt={item.title}
                        badgeLabel={item.store}
                        statusBadge={item.status}
                        aspectClassName={
                          isHeroBento
                            ? 'aspect-[16/9] md:aspect-auto md:h-full md:min-h-[235px]'
                            : 'aspect-[16/9]'
                        }
                      />
                      {isHeroBento && item.status === 'Free Now' ? (
                        <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-black/75 px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-300 backdrop-blur-md">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                            </span>
                            CLAIM FREE · {formatCountdown(endTargetMs, nowMs)} left
                          </div>
                          {freeGoty && <GotyBadge year={freeGoty.year} award={freeGoty.award} compact />}
                        </div>
                      ) : (
                        freeGoty && (
                          <div className="absolute top-2.5 left-2.5 z-20">
                            <GotyBadge year={freeGoty.year} award={freeGoty.award} compact />
                          </div>
                        )
                      )}
                    </div>
                    <div
                      className={`${
                        isHeroBento ? 'md:col-span-5 p-5' : 'p-4 flex-1'
                      } flex flex-col justify-between gap-3`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium">{item.store}</span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              item.status === 'Free Now'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-sky-600 dark:text-sky-300'
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <h3
                          className={`${
                            isHeroBento ? 'text-base sm:text-lg font-bold' : 'text-sm font-semibold'
                          } transition-colors line-clamp-2 ${
                            freeGoty
                              ? 'gp-gold-text'
                              : 'text-slate-900 dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-purple-300'
                          }`}
                        >
                          {item.title}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-white/[0.06] text-xs">
                        <div className="flex items-center gap-2 font-mono tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-300 font-semibold">FREE</span>
                          {item.originalPrice && item.originalPrice !== 'Free' && (
                            <span className="text-slate-400 dark:text-slate-500 line-through">{item.originalPrice}</span>
                          )}
                        </div>
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 group-hover:text-[#6D28D9] dark:group-hover:text-purple-300 font-semibold">
                          {item.endDate} <ExternalLink className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  </a>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.02] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-300">
              <span>Check weekly free games directly on the Epic Games Store.</span>
              <a
                href="https://store.epicgames.com/en-US/free-games"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white shrink-0"
              >
                Open Epic Free Games <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )
        ) : activeTab === 'giveaways' ? (
          feed && feed.giveaways.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {feed.giveaways.map((g) => {
                const gwGoty = getGotyMeta({ title: g.title });
                return (
                <a
                  key={g.id}
                  href={g.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`group rounded-xl flex flex-col justify-between hover:-translate-y-0.5 transition-all ${
                    gwGoty
                      ? 'gp-goty-card'
                      : 'border border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#13111B]/85 overflow-hidden hover:border-purple-400/60 hover:shadow-[0_10px_24px_rgba(124,58,237,0.18)] dark:hover:shadow-[0_0_24px_rgba(147,51,234,0.28)]'
                  }`}
                >
                  <div className={`relative ${gwGoty ? 'gp-goty-sheen overflow-hidden rounded-t-[10px]' : ''}`}>
                    <CardThumbnail src={g.imageUrl} alt={g.title} badgeLabel={g.platform} />
                    {gwGoty && (
                      <div className="absolute top-2.5 left-2.5 z-20">
                        <GotyBadge year={gwGoty.year} award={gwGoty.award} compact />
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium truncate">{g.platform}</span>
                        <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                          {g.worth} → Free
                        </span>
                      </div>
                      <h3
                        className={`text-sm font-semibold transition-colors line-clamp-2 ${
                          gwGoty
                            ? 'gp-gold-text'
                            : 'text-slate-900 dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-purple-300'
                        }`}
                      >
                        {g.title}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 dark:border-white/[0.06] text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">Ends: {g.endDate}</span>
                      <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 group-hover:text-[#6D28D9] dark:group-hover:text-purple-300">
                        Claim <ExternalLink className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </a>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.02] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-300">
              <span>Check this week&apos;s free PC games directly on the Epic Games Store.</span>
              <a
                href="https://store.epicgames.com/en-US/free-games"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white shrink-0"
              >
                Open Epic Free Games <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )
        ) : feed && feed.news.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {feed.news.map((item) => (
              <a
                key={item.id}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-[#13111B]/85 overflow-hidden flex flex-col justify-between hover:border-purple-400/60 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(124,58,237,0.18)] dark:hover:shadow-[0_0_24px_rgba(147,51,234,0.28)] transition-all"
              >
                <CardThumbnail src={item.imageUrl} alt={item.title} badgeLabel={item.source} />
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium truncate">{item.source}</span>
                      <span className="font-mono tabular-nums shrink-0">{item.publishedAt}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-purple-300 transition-colors line-clamp-2">
                      {item.title}
                    </h3>
                  </div>
                  <div className="flex items-center justify-end pt-2 border-t border-slate-200/80 dark:border-white/[0.06] text-xs text-slate-600 dark:text-slate-300 group-hover:text-[#6D28D9] dark:group-hover:text-purple-300">
                    <span className="inline-flex items-center gap-1">
                      Read Article <ExternalLink className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.02] p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-300">
            <span>Browse the latest Steam announcements and PC gaming news directly.</span>
            <a
              href="https://store.steampowered.com/news/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-medium text-white shrink-0"
            >
              Open Steam News <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>

      {/* Discord Webhook & Email Deal Alerts */}
      <div className="fluent-acrylic purple-glow-panel rounded-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
              <BellRing className="w-3.5 h-3.5" />
              Automated Deal &amp; Freebie Alerts
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Discord Webhook &amp; Email Price Drop Watchlist
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Subscribe a Discord channel or compile a one-click email digest for 100%-off Epic/Steam giveaways and custom price targets.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={alertPrefs.includeFreebies}
              onChange={(e) =>
                setAlertPrefs((prev) => ({ ...prev, includeFreebies: e.target.checked }))
              }
              className="rounded border-slate-300 dark:border-white/25 text-[#7C3AED] focus:ring-[#7C3AED]"
            />
            Include 100%-off giveaways
          </label>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Price Target Watchlist */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-4 space-y-3">
            <form onSubmit={handleAddWatch} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={newWatchTitle}
                onChange={(e) => setNewWatchTitle(e.target.value)}
                placeholder="Game title (e.g., Red Dead Redemption 2)"
                aria-label="Alert game title"
                className="sm:col-span-6 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
              />
              <input
                type="text"
                value={newWatchTarget}
                onChange={(e) => setNewWatchTarget(e.target.value)}
                placeholder={`Max (${CURRENCY_META[currency].symbol}1,000)`}
                aria-label="Alert target price"
                className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
              />
              <button
                type="submit"
                className="sm:col-span-3 inline-flex items-center justify-center gap-1 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-2 text-xs font-semibold text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Alert
              </button>
            </form>

            {alertPrefs.watches.length > 0 && (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {alertPrefs.watches.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-lg border border-slate-200/80 dark:border-white/[0.06] bg-slate-50/80 dark:bg-[#13111C]/80 px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {w.title}
                      </span>
                      <span className="ml-2 font-mono text-emerald-600 dark:text-emerald-300 font-medium">
                        &lt; {w.targetPrice}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setAlertPrefs((prev) => ({
                          ...prev,
                          watches: prev.watches.filter((item) => item.id !== w.id),
                        }))
                      }
                      aria-label={`Remove alert for ${w.title}`}
                      className="rounded p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Discord Webhook & Email Digest Delivery */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-4 space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                Discord Channel Webhook URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={alertPrefs.webhookUrl}
                  onChange={(e) => {
                    setAlertPrefs((prev) => ({ ...prev, webhookUrl: e.target.value }));
                    setWebhookFeedback(null);
                  }}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="flex-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={webhookSending || !alertPrefs.webhookUrl.trim()}
                  onClick={() => void handleSendTestWebhook()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white shrink-0 disabled:opacity-45"
                >
                  <Send className="w-3.5 h-3.5" />
                  {webhookSending ? 'Sending...' : 'Send Test Alert'}
                </button>
              </div>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-slate-200/80 dark:border-white/[0.06]">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300 block">
                Email Digest Recipient
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  value={alertPrefs.emailTo}
                  onChange={(e) =>
                    setAlertPrefs((prev) => ({ ...prev, emailTo: e.target.value }))
                  }
                  placeholder="you@example.com"
                  className="flex-1 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
                />
                <a
                  href={emailDigestHref}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-100 dark:bg-white/[0.06] hover:bg-purple-500/15 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0"
                >
                  <Mail className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C084FC]" />
                  Email Deal Digest
                </a>
              </div>
            </div>

            {webhookFeedback && (
              <p
                className={`text-xs font-medium ${
                  webhookFeedback.ok
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : 'text-rose-500 dark:text-rose-400'
                }`}
              >
                {webhookFeedback.msg}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
