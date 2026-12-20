import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  CalendarClock,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  Cpu,
  Dices,
  ExternalLink,
  EyeOff,
  Flame,
  Gauge,
  GitCompareArrows,
  HelpCircle,
  Layers,
  Link2,
  ListChecks,
  Loader2,
  Percent,
  Plus,
  RefreshCw,
  RotateCw,
  Sparkles,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCatalog, type CatalogGameEntry } from '../context/CatalogContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  formatFallbackStorePrice,
  getGameSubscriptions,
  getGameTimeAndMood,
  getMultiplayerCrossplayInfo,
  type CurrencyCode,
  type TimeToBeatBucket,
} from '../data/gameIntelligence';
import { CornerGamingSticker, InteractiveStickerBar } from './GamingStickers';
import {
  PerfMeterBadge,
  RollingNumber,
  dispatchWishlistFly,
} from './KineticPrimitives';
import { playSuccessChime, playWheelTick } from '../utils/uiAudio';
import { copyTextReliable } from '../utils/clipboard';
import { GotyBadge } from './GotyBadge';
import { DailyPuzzlePanel } from './DailyPuzzlePanel';
import { WeeklyVersusCard } from './WeeklyVersusCard';
import {
  CANONICAL_GENRES,
  getGotyMeta,
  normalizeGenre,
  parseGamePriceValue,
  parseReleaseYear,
  steamPreviewMemoryCache,
  type CanonicalGenre,
  type StudioGame,
} from '../data/studioGames';
import {
  UPCOMING_AAA_COUNTDOWNS,
  getGameAdaptivePalette,
  type DailyDiscountRadarItem,
  type DailyHubPayload,
  type UpcomingAaaCountdown,
} from '../data/dailySpotlight';
import {
  HANDHELD_PRESETS,
  estimateCpuTierFromText,
  estimateGamePerformanceTag,
  estimateGpuTierFromText,
  evaluatePcCompatibility,
  getEffectiveRigHardware,
  isPcRigComplete,
  parseRamInputGb,
  type PcRigProfile,
} from '../utils/pcCompatibility';

type LabTab = 'wheel' | 'daily' | 'matcher' | 'squad' | 'collections' | 'radar' | 'countdowns';
type PriceCeiling = 'any' | 'free' | 'under1500' | 'under3000';
type MoodChoice = 'adrenaline' | 'story' | 'chill' | 'tactical';
type WorldScaleChoice = 'openworld' | 'cinematic' | 'arena';
type SessionChoice = 'quick' | 'epic';

const TIME_MOOD_OPTIONS: { id: TimeToBeatBucket; label: string }[] = [
  { id: 'all', label: 'All Lengths' },
  { id: 'under-10h', label: 'Under 10 Hours' },
  { id: 'endless-coop', label: 'Endless Co-op' },
  { id: 'podcast-friendly', label: 'Podcast-Friendly' },
  { id: 'epic-40h', label: '40h+ Epic' },
];

interface CuratedCollectionItem {
  id: string;
  title: string;
  description: string;
  tags: string[];
  gameIds: string[];
  authorName: string;
  authorUid: string;
  isStarter?: boolean;
}

const STARTER_COLLECTIONS: CuratedCollectionItem[] = [
  {
    id: 'starter-gtx1050ti',
    title: 'Best AAA Games on GTX 1050 Ti / Entry GPUs',
    description: 'Smooth 1080p–900p adventures that shine without needing an RTX upgrade.',
    tags: ['GTX 1050 Ti', '60 FPS', 'Optimized'],
    gameIds: ['gta5', 'rdr2', 'witcher3', 'portal2', 'left4dead2'],
    authorName: 'Community Curated',
    authorUid: 'starter',
    isStarter: true,
  },
  {
    id: 'starter-under500',
    title: 'Essential PC Co-op & Story Picks Under ₹1,000',
    description: 'High-value PC staples that regularly hit steep seasonal lows.',
    tags: ['Budget Kings', 'Co-op', 'Story'],
    gameIds: ['mad-max', 'it-takes-two', 'titanfall2', 'elden-ring'],
    authorName: 'Community Curated',
    authorUid: 'starter',
    isStarter: true,
  },
  {
    id: 'starter-zero-mtx',
    title: 'Zero-Microtransaction Single-Player Epics',
    description: 'Complete campaigns from start to finish with zero in-game cash shops.',
    tags: ['Offline', 'Story', 'Zero MTX'],
    gameIds: ['black-myth-wukong', 'ghost-tsushima', 'gow-ragnarok', 'elden-ring'],
    authorName: 'Community Curated',
    authorUid: 'starter',
    isStarter: true,
  },
];

interface GamerDiscoveryLabProps {
  dailyHub: DailyHubPayload | null;
  onDailyHubRefresh: (payload: DailyHubPayload) => void;
  onOpenGame: (gameId: string, studioId: string) => void;
  onOpenSquadRoom?: (roomId: string) => void;
}

const WHEEL_COLORS = [
  '#7C3AED',
  '#EC4899',
  '#2563EB',
  '#10B981',
  '#F59E0B',
  '#6366F1',
  '#E11D48',
  '#0EA5E9',
  '#8B5CF6',
  '#14B8A6',
];

function estimateGameHardwareDemand(game: StudioGame): { gpuTier: number; cpuTier: number; ramGb: number } {
  const year = parseReleaseYear(game);
  const text = `${game.title} ${game.category} ${game.tags.join(' ')}`.toLowerCase();

  // Lightweight / retro / LEGO / older classics
  if (year <= 2014 || /\blego\b|platformer|pixel|indie|2d|visual novel|portal|left 4 dead|half-life/.test(text)) {
    return { gpuTier: 1, cpuTier: 2, ramGb: 4 };
  }
  if (year <= 2019) {
    return { gpuTier: 3, cpuTier: 3, ramGb: 8 };
  }
  if (/cyberpunk|wukong|wilds|alan wake|flight simulator|stalker|gta vi|starfield|dragons dogma/.test(text) || year >= 2025) {
    return { gpuTier: 5, cpuTier: 4, ramGb: 16 };
  }
  return { gpuTier: 4, cpuTier: 3, ramGb: 16 };
}

function canUserPcLikelyRun(
  entry: CatalogGameEntry,
  rig: PcRigProfile,
  currency: CurrencyCode
): boolean {
  const eff = getEffectiveRigHardware(rig);
  const cacheKey = entry.game.steamAppId ? `${currency}:${entry.game.steamAppId}` : '';
  const cached = cacheKey ? steamPreviewMemoryCache.get(cacheKey) : undefined;
  const minSpecs = cached?.minimumSpecs?.length ? cached.minimumSpecs : entry.game.fallbackMinSpecs || [];
  if (minSpecs.length > 0) {
    const report = evaluatePcCompatibility(
      eff,
      minSpecs,
      cached?.recommendedSpecs || entry.game.fallbackRecSpecs || minSpecs
    );
    if (report.canRun !== null) return report.canRun;
  }

  const userGpu = estimateGpuTierFromText(eff.gpuText);
  const userCpu = estimateCpuTierFromText(eff.cpuText);
  const userRam = parseRamInputGb(eff.ramGb) ?? 8;
  const demand = estimateGameHardwareDemand(entry.game);
  return userGpu >= demand.gpuTier && userCpu >= demand.cpuTier && userRam >= demand.ramGb;
}

function getCountdownParts(targetIso: string, nowMs: number) {
  const diffMs = Math.max(0, new Date(targetIso).getTime() - nowMs);
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
    isLive: diffMs === 0,
  };
}

function downloadLaunchIcs(cd: UpcomingAaaCountdown) {
  const dtStart = new Date(cd.targetIsoDate);
  const dtEnd = new Date(dtStart.getTime() + 60 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    "PRODID:-//GAMER's PARADISE//Launch Tracker//EN",
    'BEGIN:VEVENT',
    `UID:${cd.id}@gamersparadise.app`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(dtStart)}`,
    `DTEND:${fmt(dtEnd)}`,
    `SUMMARY:${cd.title} (${cd.platformNote})`,
    `DESCRIPTION:${cd.summary.replace(/\n/g, ' ')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${cd.gameId}-launch.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const SpinWheelDisc = React.memo(function SpinWheelDisc({
  slices,
}: {
  slices: CatalogGameEntry[];
}) {
  const n = slices.length;
  return (
    <svg
      viewBox="0 0 200 200"
      shapeRendering="geometricPrecision"
      className="w-full h-full rounded-full overflow-hidden bg-[#0E0B18] select-none pointer-events-none"
    >
      {n === 0 ? (
        <circle cx="100" cy="100" r="98" fill="#1F1934" />
      ) : (
        slices.map((slice, idx) => {
          const angle = (2 * Math.PI) / n;
          const startAngle = idx * angle - Math.PI / 2;
          const endAngle = startAngle + angle;
          const x1 = 100 + 98 * Math.cos(startAngle);
          const y1 = 100 + 98 * Math.sin(startAngle);
          const x2 = 100 + 98 * Math.cos(endAngle);
          const y2 = 100 + 98 * Math.sin(endAngle);
          const largeArc = angle > Math.PI ? 1 : 0;
          const d =
            n === 1
              ? 'M 100 2 A 98 98 0 1 1 99.9 2 Z'
              : `M 100 100 L ${x1} ${y1} A 98 98 0 ${largeArc} 1 ${x2} ${y2} Z`;
          const midAngleDeg = ((idx + 0.5) * 360) / n - 90;
          const shortName =
            slice.game.title.length > 15
              ? `${slice.game.title.slice(0, 14)}…`
              : slice.game.title;

          return (
            <g key={slice.game.id}>
              <path
                d={d}
                fill={WHEEL_COLORS[idx % WHEEL_COLORS.length]}
                stroke="#0D0A16"
                strokeWidth="1.2"
              />
              <text
                x="152"
                y="100"
                fill="#FFFFFF"
                stroke="#09070F"
                strokeWidth="1.8"
                paintOrder="stroke"
                fontSize="6.4"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="middle"
                transform={`rotate(${midAngleDeg}, 100, 100)`}
              >
                {shortName}
              </text>
            </g>
          );
        })
      )}
      <circle
        cx="100"
        cy="100"
        r="17"
        fill="#120E1D"
        stroke="#FFFFFF"
        strokeWidth="2.5"
      />
      <text
        x="100"
        y="100.5"
        fill="#E9D5FF"
        fontSize="7"
        fontWeight="800"
        textAnchor="middle"
        dominantBaseline="middle"
      >
        GP
      </text>
    </svg>
  );
});

export const GamerDiscoveryLab: React.FC<GamerDiscoveryLabProps> = ({
  dailyHub,
  onDailyHubRefresh,
  onOpenGame,
  onOpenSquadRoom,
}) => {
  const { user, signInWithGoogle } = useAuth();
  const { allEntries, discoverWorldGame } = useCatalog();
  const { currency, steamProfileInput, reducedMotion } = usePreferences();
  const {
    pcRig,
    setRigModalOpen,
    backlogMap,
    setGameBacklogStatus,
    compareIds,
    toggleCompareGame,
    steamSync,
    steamSyncLoading,
    steamSyncError,
    hideOwnedGames,
    setHideOwnedGames,
    syncSteamProfile,
    clearSteamSync,
    liveEpicFreeTitles,
  } = useGamerTools();

  const [activeTab, setActiveTab] = useState<LabTab>('wheel');
  const [steamInputDraft, setSteamInputDraft] = useState(steamProfileInput || '');
  const [timeFilter, setTimeFilter] = useState<TimeToBeatBucket>('all');

  useEffect(() => {
    if (steamProfileInput && !steamInputDraft) {
      setSteamInputDraft(steamProfileInput);
    }
  }, [steamProfileInput, steamInputDraft]);

  // --- Tab 1: Spin-the-Wheel State ---
  const [wheelGenre, setWheelGenre] = useState<CanonicalGenre>('All Genres');
  const [priceCeiling, setPriceCeiling] = useState<PriceCeiling>('any');
  const [onlyPlayableOnMyPc, setOnlyPlayableOnMyPc] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [wheelSlices, setWheelSlices] = useState<CatalogGameEntry[]>([]);
  const [pickedWinner, setPickedWinner] = useState<CatalogGameEntry | null>(null);
  const [winnerModalOpen, setWinnerModalOpen] = useState(false);
  const [copiedWheelUrl, setCopiedWheelUrl] = useState(false);
  const wheelDiscRef = useRef<HTMLDivElement | null>(null);
  const wheelPinRef = useRef<HTMLDivElement | null>(null);
  const wheelRotationRef = useRef(0);
  const spinRafRef = useRef<number | null>(null);
  const pinResetTimerRef = useRef<number | null>(null);
  const spinTimersRef = useRef<number[]>([]);

  // Read ?wheel= filters from URL on initial mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const rawWheel = new URLSearchParams(window.location.search).get('wheel');
    if (!rawWheel) return;
    setActiveTab('wheel');
    for (const part of rawWheel.split(',')) {
      const [k, ...rest] = part.split(':');
      const v = decodeURIComponent(rest.join(':')).trim();
      if (k === 'genre' && (CANONICAL_GENRES as readonly string[]).includes(v)) {
        setWheelGenre(v as CanonicalGenre);
      } else if (k === 'price' && (v === 'any' || v === 'free' || v === 'under1500' || v === 'under3000')) {
        setPriceCeiling(v);
      } else if (k === 'time' && (v === 'all' || v === 'under-10h' || v === 'endless-coop' || v === 'podcast-friendly' || v === 'epic-40h')) {
        setTimeFilter(v);
      } else if (k === 'pc') {
        setOnlyPlayableOnMyPc(v === '1');
      }
    }
  }, []);

  // --- Tab 2: Mood & Taste Matcher State ---
  const [mood, setMood] = useState<MoodChoice>('adrenaline');
  const [worldScale, setWorldScale] = useState<WorldScaleChoice>('openworld');
  const [sessionLength, setSessionLength] = useState<SessionChoice>('epic');

  // --- Tab 3: Squad Co-op Finder & Voting Room ---
  const [squadInputs, setSquadInputs] = useState<string[]>([steamProfileInput || '', '', '']);
  const [squadLoading, setSquadLoading] = useState(false);
  const [squadError, setSquadError] = useState<string | null>(null);
  const [squadSyncResult, setSquadSyncResult] = useState<{
    profiles: Array<{
      input: string;
      synced: boolean;
      personaName?: string;
      ownedCount: number;
      isPrivate?: boolean;
      message?: string;
    }>;
    sharedAppIds: string[];
    sharedOwnedGames: Array<{ appId: string; name: string }>;
  } | null>(null);
  const [squadPriceMax, setSquadPriceMax] = useState<'any' | 'free' | 'under1000' | 'under2000'>('any');
  const [squadVoteSelection, setSquadVoteSelection] = useState<string[]>([]);
  const [squadRoomTitle, setSquadRoomTitle] = useState('Tonight Co-op Ballot');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createdRoomId, setCreatedRoomId] = useState<string | null>(null);

  // --- Tab 4: Curated Community Lists ---
  const [communityCollections, setCommunityCollections] = useState<CuratedCollectionItem[]>([]);
  const [collectionVoteCounts, setCollectionVoteCounts] = useState<Record<string, number>>({});
  const [myCollectionVotes, setMyCollectionVotes] = useState<Set<string>>(new Set());
  const [newColOpen, setNewColOpen] = useState(false);
  const [newColTitle, setNewColTitle] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [newColTags, setNewColTags] = useState('Co-op, PC Picks');
  const [newColGameIds, setNewColGameIds] = useState<string[]>(['rdr2', 'elden-ring']);
  const [savingCollection, setSavingCollection] = useState(false);

  // --- Tab 5: Discount Radar State ---
  const [radarFilter, setRadarFilter] = useState<'all' | 'action' | 'rpg' | 'horror' | 'racing'>('all');
  const [radarRefreshing, setRadarRefreshing] = useState(false);
  const [openingRadarId, setOpeningRadarId] = useState<string | null>(null);

  // --- Tab 6: Countdown Ticker & PC Port Watch ---
  const [onlyPcPortWatch, setOnlyPcPortWatch] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (activeTab !== 'countdowns') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTab]);

  // Firestore listeners for Curated Collections & Upvotes
  useEffect(() => {
    const unsubCols = onSnapshot(
      query(
        collection(db, 'curatedCollections'),
        where('status', '==', 'active'),
        limit(24)
      ),
      (snap) => {
        const list: CuratedCollectionItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || 'Community List'),
            description: String(data.description || ''),
            tags: Array.isArray(data.tags) ? data.tags.map(String) : ['Curated'],
            gameIds: Array.isArray(data.gameIds) ? data.gameIds.map(String) : [],
            authorName: String(data.authorName || 'Player'),
            authorUid: String(data.authorUid || ''),
          };
        });
        setCommunityCollections(list);
      },
      () => undefined
    );

    const unsubVotes = onSnapshot(
      query(
        collection(db, 'curatedCollectionVotes'),
        where('voteType', '==', 'upvote'),
        limit(300)
      ),
      (snap) => {
        const counts: Record<string, number> = {};
        const mine = new Set<string>();
        snap.docs.forEach((d) => {
          const data = d.data();
          const colId = String(data.collectionId || '');
          if (!colId) return;
          counts[colId] = (counts[colId] || 0) + 1;
          if (user?.uid && data.authorUid === user.uid) {
            mine.add(colId);
          }
        });
        setCollectionVoteCounts(counts);
        setMyCollectionVotes(mine);
      },
      () => undefined
    );

    return () => {
      unsubCols();
      unsubVotes();
    };
  }, [user?.uid]);

  const rigReady = isPcRigComplete(pcRig);

  const ownedAppIdSet = useMemo(() => {
    const s = new Set<string>();
    if (steamSync?.synced) {
      steamSync.ownedGames.forEach((og) => s.add(String(og.appId)));
    }
    return s;
  }, [steamSync]);

  const ownedTitleSet = useMemo(() => {
    const s = new Set<string>();
    if (steamSync?.synced) {
      steamSync.ownedGames.forEach((og) => s.add(og.name.trim().toLowerCase()));
    }
    return s;
  }, [steamSync]);

  const isOwnedOnSteam = (game: StudioGame): boolean => {
    if (!steamSync?.synced) return false;
    if (game.steamAppId && ownedAppIdSet.has(game.steamAppId)) return true;
    return ownedTitleSet.has(game.title.trim().toLowerCase());
  };

  // Playtime-based genre affinity + wishlist drops when Steam ID is synced
  const steamPersonalInsights = useMemo(() => {
    if (!steamSync?.synced) return null;

    const genreHours = new Map<CanonicalGenre, number>();
    const sortedOwned = [...steamSync.ownedGames]
      .filter((og) => og.hoursPlayed > 0)
      .sort((a, b) => b.hoursPlayed - a.hoursPlayed)
      .slice(0, 40);

    for (const og of sortedOwned) {
      const match = allEntries.find(
        (e) =>
          (e.game.steamAppId && e.game.steamAppId === String(og.appId)) ||
          e.game.title.toLowerCase() === og.name.toLowerCase()
      );
      if (match) {
        const g = normalizeGenre(match.game);
        genreHours.set(g, (genreHours.get(g) || 0) + og.hoursPlayed);
      }
    }

    const topGenreEntry = Array.from(genreHours.entries()).sort((a, b) => b[1] - a[1])[0];
    const favoriteGenre = topGenreEntry ? topGenreEntry[0] : null;
    const topPlayedGame = sortedOwned[0] || null;

    const recommendedUnowned = allEntries
      .filter((entry) => {
        if (isOwnedOnSteam(entry.game)) return false;
        if (favoriteGenre && normalizeGenre(entry.game) !== favoriteGenre) return false;
        return true;
      })
      .slice(0, 3);

    const wishlistDrops = (dailyHub?.discountRadar || []).filter((item) =>
      steamSync.wishlistAppIds.includes(String(item.steamAppId))
    );

    return {
      favoriteGenre,
      topPlayedGame,
      recommendedUnowned,
      wishlistDrops,
    };
  }, [steamSync, allEntries, dailyHub?.discountRadar]);

  const eligibleWheelPool = useMemo(() => {
    return allEntries.filter((entry) => {
      if (hideOwnedGames && isOwnedOnSteam(entry.game)) {
        return false;
      }
      if (wheelGenre !== 'All Genres' && normalizeGenre(entry.game) !== wheelGenre) {
        return false;
      }
      if (timeFilter !== 'all') {
        const tm = getGameTimeAndMood(entry.game);
        if (!tm.buckets.includes(timeFilter)) return false;
      }
      const priceVal = parseGamePriceValue(entry.game);
      if (priceCeiling === 'free' && priceVal !== 0) return false;
      if (priceCeiling === 'under1500' && !(priceVal === 0 || priceVal <= 1500)) return false;
      if (priceCeiling === 'under3000' && !(priceVal === 0 || priceVal <= 3000)) return false;

      if (onlyPlayableOnMyPc && rigReady) {
        if (!canUserPcLikelyRun(entry, pcRig, currency)) {
          return false;
        }
      }
      return true;
    });
  }, [
    allEntries,
    hideOwnedGames,
    steamSync,
    wheelGenre,
    timeFilter,
    priceCeiling,
    onlyPlayableOnMyPc,
    rigReady,
    pcRig,
    currency,
  ]);

  // Keep 10 clean wheel wedges synced when filter pool changes (never disrupt an active spin)
  const poolSignature = useMemo(
    () => eligibleWheelPool.map((e) => e.game.id).join('|'),
    [eligibleWheelPool]
  );

  useEffect(() => {
    if (spinning) return;
    if (eligibleWheelPool.length === 0) {
      setWheelSlices([]);
      return;
    }
    const shuffled = [...eligibleWheelPool].sort(() => Math.random() - 0.5);
    setWheelSlices(shuffled.slice(0, 10));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poolSignature]);

  useEffect(() => {
    return () => {
      if (spinRafRef.current !== null) {
        window.cancelAnimationFrame(spinRafRef.current);
        spinRafRef.current = null;
      }
      if (pinResetTimerRef.current !== null) {
        window.clearTimeout(pinResetTimerRef.current);
        pinResetTimerRef.current = null;
      }
      spinTimersRef.current.forEach((id) => window.clearTimeout(id));
      spinTimersRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (!winnerModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWinnerModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [winnerModalOpen]);

  const handleShuffleWheelSlices = () => {
    if (spinning || eligibleWheelPool.length <= 1) return;
    const shuffled = [...eligibleWheelPool].sort(() => Math.random() - 0.5);
    setWheelSlices(shuffled.slice(0, 10));
    playWheelTick(0.75);
  };

  const handleSpinWheel = () => {
    if (spinning || eligibleWheelPool.length === 0) return;

    if (spinRafRef.current !== null) {
      window.cancelAnimationFrame(spinRafRef.current);
      spinRafRef.current = null;
    }
    if (pinResetTimerRef.current !== null) {
      window.clearTimeout(pinResetTimerRef.current);
      pinResetTimerRef.current = null;
    }
    spinTimersRef.current.forEach((id) => window.clearTimeout(id));
    spinTimersRef.current = [];

    // Keep the currently visible wedges intact during the spin so SVG DOM never flashes or remounts
    const activeSlices =
      wheelSlices.length > 0
        ? wheelSlices
        : [...eligibleWheelPool].sort(() => Math.random() - 0.5).slice(0, 10);
    if (wheelSlices.length === 0) {
      setWheelSlices(activeSlices);
    }

    const winnerIndex = Math.floor(Math.random() * activeSlices.length);
    const winner = activeSlices[winnerIndex];

    const sliceAngle = 360 / activeSlices.length;
    // Top pointer sits at 0deg; compute target so slice center lands neatly under top pointer
    const sliceCenterDeg = winnerIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * (sliceAngle * 0.45);
    const desiredMod = (360 - sliceCenterDeg + jitter + 360) % 360;
    const startRotation = wheelRotationRef.current;
    const currentMod = ((startRotation % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const nextRotation = startRotation + 6 * 360 + deltaMod;

    setPickedWinner(null);
    setWinnerModalOpen(false);
    setSpinning(true);

    const isReduced =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (isReduced) {
      wheelRotationRef.current = nextRotation;
      if (wheelDiscRef.current) {
        wheelDiscRef.current.style.transform = `translate3d(0, 0, 0) rotate(${nextRotation.toFixed(2)}deg)`;
      }
      const doneTimer = window.setTimeout(() => {
        setSpinning(false);
        setPickedWinner(winner);
        setWinnerModalOpen(true);
        playSuccessChime();
      }, 80);
      spinTimersRef.current.push(doneTimer);
      return;
    }

    const durationMs = 4200;
    const startTime = performance.now();
    let lastSpokeBucket = Math.floor(startRotation / sliceAngle);
    let lastTickMs = 0;

    const triggerPinFlick = (strength: number) => {
      const pinEl = wheelPinRef.current;
      if (!pinEl) return;
      const degTilt = -(10 + Math.round(strength * 10));
      pinEl.style.transform = `translateX(-50%) rotate(${degTilt}deg) scale(1.06)`;
      if (pinResetTimerRef.current !== null) {
        window.clearTimeout(pinResetTimerRef.current);
      }
      pinResetTimerRef.current = window.setTimeout(() => {
        if (wheelPinRef.current) {
          wheelPinRef.current.style.transform = 'translateX(-50%) rotate(0deg) scale(1)';
        }
      }, 65);
    };

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      // Smooth quintic-like deceleration ease-out
      const eased = 1 - Math.pow(1 - progress, 4.2);
      const currentDeg = startRotation + (nextRotation - startRotation) * eased;
      wheelRotationRef.current = currentDeg;

      if (wheelDiscRef.current) {
        wheelDiscRef.current.style.transform = `translate3d(0, 0, 0) rotate(${currentDeg.toFixed(3)}deg)`;
      }

      // Trigger crisp physical pin deflection & tick sound on real spoke crossings
      const currentBucket = Math.floor(currentDeg / sliceAngle);
      if (currentBucket !== lastSpokeBucket) {
        lastSpokeBucket = currentBucket;
        if (now - lastTickMs >= 42) {
          lastTickMs = now;
          const strength = Math.max(0.25, 1 - progress * 0.72);
          triggerPinFlick(strength);
          playWheelTick(strength);
        }
      }

      if (progress < 1) {
        spinRafRef.current = window.requestAnimationFrame(step);
      } else {
        spinRafRef.current = null;
        wheelRotationRef.current = nextRotation;
        if (wheelDiscRef.current) {
          wheelDiscRef.current.style.transform = `translate3d(0, 0, 0) rotate(${nextRotation.toFixed(3)}deg)`;
        }
        if (wheelPinRef.current) {
          wheelPinRef.current.style.transform = 'translateX(-50%) rotate(0deg) scale(1)';
        }
        setSpinning(false);
        setPickedWinner(winner);
        setWinnerModalOpen(true);
        playSuccessChime();
      }
    };

    spinRafRef.current = window.requestAnimationFrame(step);
  };

  // --- Mood & Taste Matcher Scoring ---
  const matchedGames = useMemo(() => {
    const pool = allEntries.filter((entry) => {
      if (hideOwnedGames && isOwnedOnSteam(entry.game)) return false;
      if (timeFilter !== 'all') {
        return getGameTimeAndMood(entry.game).buckets.includes(timeFilter);
      }
      return true;
    });

    const scored = pool.map((entry) => {
      const g = entry.game;
      const genre = normalizeGenre(g);
      const text = `${g.title} ${g.category} ${g.tags.join(' ')} ${g.summary}`.toLowerCase();
      let score = 0;
      const reasons: string[] = [];

      if (mood === 'adrenaline') {
        if (genre === 'Shooter' || genre === 'Racing & Sports' || genre === 'Fighting') {
          score += 5;
          reasons.push('High-octane action');
        }
        if (/combat|fast|arcade|battle|survival|horror|doom|007|forza/.test(text)) score += 3;
      } else if (mood === 'story') {
        if (/story|narrative|cinematic|western|epic|single-player|campaign/.test(text)) {
          score += 6;
          reasons.push('Deep story campaign');
        }
        if (genre === 'Action & Adventure' || genre === 'RPG') score += 3;
      } else if (mood === 'chill') {
        if (/lego|co-op|creative|builder|open world|simulation|sandbox|explore|horizon/.test(text)) {
          score += 6;
          reasons.push('Relaxed & creative');
        }
        if (genre === 'Racing & Sports' || genre === 'Strategy & Simulation') score += 3;
      } else if (mood === 'tactical') {
        if (genre === 'Strategy & Simulation' || /stealth|hitman|tactical|metal gear|soulslike|elden|sekiro|turn-based/.test(text)) {
          score += 6;
          reasons.push('Strategic mastery');
        }
      }

      if (worldScale === 'openworld') {
        if (/open world|open-world|sandbox|exploration|gta|red dead|witcher|forza|mad max|hogwarts|elden/.test(text)) {
          score += 5;
          reasons.push('Expansive open world');
        }
      } else if (worldScale === 'cinematic') {
        if (/cinematic|linear|remake|chapters|unravel|resident evil|last of us|plague|god of war|007/.test(text)) {
          score += 5;
          reasons.push('Tightly crafted campaign');
        }
      } else if (worldScale === 'arena') {
        if (/multiplayer|pvp|fighting|co-op|ranked|competitive|fc\s?2|fifa|counter-strike|tekken|street fighter/.test(text)) {
          score += 5;
          reasons.push('Match-ready action');
        }
      }

      if (sessionLength === 'quick') {
        if (/fighting|arcade|racing|football|fc\s?2|hitman|lego|shooter|roguelike/.test(text)) {
          score += 3;
          reasons.push('Quick drop-in');
        }
      } else {
        if (/rpg|open world|campaign|story|100|saga/.test(text)) {
          score += 3;
          reasons.push('Deep weekend sink');
        }
      }

      // Bonus for flagship high-review titles
      if (/overwhelmingly|very positive|goty|award/i.test(g.reviewFallback)) score += 1;

      return {
        entry,
        score,
        rationale: reasons.slice(0, 2).join(' · ') || genre,
      };
    });

    scored.sort(
      (a, b) =>
        b.score - a.score || parseReleaseYear(b.entry.game) - parseReleaseYear(a.entry.game)
    );
    return scored.slice(0, 6);
  }, [allEntries, hideOwnedGames, steamSync, timeFilter, mood, worldScale, sessionLength]);

  // --- Discount Radar Helpers ---
  const filteredRadar: DailyDiscountRadarItem[] = useMemo(() => {
    const raw = dailyHub?.discountRadar || [];
    const visible =
      hideOwnedGames && steamSync?.synced
        ? raw.filter((item) => !ownedAppIdSet.has(String(item.steamAppId)))
        : raw;
    if (radarFilter === 'all') return visible;
    return visible.filter((item) => {
      const g = `${item.title} ${item.genres.join(' ')}`.toLowerCase();
      if (radarFilter === 'action') return /action|adventure|shooter|stealth|fighting/.test(g);
      if (radarFilter === 'rpg') return /rpg|soulslike|fantasy|sci-fi/.test(g);
      if (radarFilter === 'horror') return /horror|survival|resident evil|silent hill/.test(g);
      if (radarFilter === 'racing') return /racing|sports|forza|fifa|fc\s?2/.test(g);
      return true;
    });
  }, [dailyHub?.discountRadar, radarFilter, hideOwnedGames, steamSync, ownedAppIdSet]);

  const handleRefreshRadar = async () => {
    setRadarRefreshing(true);
    try {
      const res = await fetch(`/api/daily-hub?refresh=1&currency=${currency}`);
      if (res.ok) {
        const data = (await res.json()) as DailyHubPayload;
        onDailyHubRefresh(data);
      }
    } finally {
      setRadarRefreshing(false);
    }
  };

  const handleOpenRadarItem = async (item: DailyDiscountRadarItem) => {
    const localMatch = allEntries.find((e) => e.game.steamAppId === item.steamAppId);
    if (localMatch) {
      onOpenGame(localMatch.game.id, localMatch.studio.id);
      return;
    }
    setOpeningRadarId(item.steamAppId);
    try {
      const res = await discoverWorldGame(item.steamAppId);
      if (res.status === 'added' || res.status === 'already_discovered') {
        onOpenGame(res.game.id, res.game.studioId);
      }
    } finally {
      setOpeningRadarId(null);
    }
  };

  const handleCountdownOpen = (cd: UpcomingAaaCountdown) => {
    const match = allEntries.find((e) => e.game.id === cd.gameId);
    onOpenGame(match ? match.game.id : cd.gameId, match ? match.studio.id : cd.studioId);
  };

  return (
    <section
      id="discovery-lab"
      className="mx-auto max-w-[1280px] px-3 sm:px-6 py-5 sm:py-7 space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
            <span className="bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#0EA5E9] bg-clip-text text-transparent">
              Interactive AAA Discovery Suite
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Gamer Discovery Lab
            </h2>
            <CornerGamingSticker defaultStickerId="gg-trophy" />
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Spin a spec-aware AAA wheel, match games to your mood, catch today’s biggest Steam price drops, and track upcoming launches.
          </p>
        </div>

        {/* 6-Mode Tab Switcher */}
        <div
          role="tablist"
          aria-label="Gamer Discovery Lab modes"
          className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 dark:border-purple-300/20 bg-white/80 dark:bg-[#13101D]/85 p-1 shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'wheel'}
            onClick={() => setActiveTab('wheel')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'wheel'
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Dices className="w-3.5 h-3.5" />
            Wheel
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'daily'}
            onClick={() => setActiveTab('daily')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'daily'
                ? 'bg-gradient-to-r from-[#F59E0B] to-[#EC4899] text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Daily Puzzle
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'matcher'}
            onClick={() => setActiveTab('matcher')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'matcher'
                ? 'bg-gradient-to-r from-[#6366F1] to-[#0EA5E9] text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Mood Matcher
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'squad'}
            onClick={() => setActiveTab('squad')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'squad'
                ? 'bg-gradient-to-r from-[#0EA5E9] to-[#10B981] text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Squad Co-op
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'collections'}
            onClick={() => setActiveTab('collections')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'collections'
                ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Curated Lists
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'radar'}
            onClick={() => setActiveTab('radar')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'radar'
                ? 'bg-gradient-to-r from-[#10B981] to-[#0EA5E9] text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            Discount Radar
            {dailyHub?.discountRadar?.length ? (
              <span className="font-mono tabular-nums text-[10px] opacity-90">
                ({dailyHub.discountRadar.length})
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'countdowns'}
            onClick={() => setActiveTab('countdowns')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'countdowns'
                ? 'bg-gradient-to-r from-[#F59E0B] to-[#F43F5E] text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5" />
            2026–2027 Launches
          </button>
        </div>
      </div>

      {/* Public Steam ID Sync & Time-to-Beat Strip */}
      <div className="fluent-acrylic rounded-2xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Public Steam ID Sync Input / Active Profile */}
          {steamSync?.synced ? (
            <div className="flex flex-wrap items-center gap-2.5">
              {steamSync.avatarUrl && (
                <img
                  src={steamSync.avatarUrl}
                  alt={steamSync.personaName || 'Steam Profile'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg border border-sky-400/40 object-cover"
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span>{steamSync.personaName || 'Steam Library Synced'}</span>
                  <span className="font-mono tabular-nums text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    · {steamSync.ownedGames.length} owned
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {steamSync.wishlistAppIds.length > 0
                    ? `${steamSync.wishlistAppIds.length} wishlist IDs tracked`
                    : 'Playtime affinity active'}
                </div>
              </div>

              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideOwnedGames}
                  onChange={(e) => setHideOwnedGames(e.target.checked)}
                  className="rounded border-slate-300 text-[#7C3AED] focus:ring-[#7C3AED]"
                />
                <EyeOff className="w-3 h-3 text-[#7C3AED] dark:text-[#C084FC]" />
                Hide Owned
              </label>

              <button
                type="button"
                onClick={clearSteamSync}
                aria-label="Disconnect Steam profile"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/10 hover:bg-rose-500/15 hover:text-rose-500 px-2 py-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 transition-colors"
              >
                <X className="w-3 h-3" />
                Unlink
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void syncSteamProfile(steamInputDraft);
              }}
              className="flex flex-wrap items-center gap-2 flex-1 max-w-xl"
            >
              <div className="relative flex-1 min-w-[200px]">
                <Link2 className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-sky-500" />
                <input
                  type="text"
                  value={steamInputDraft}
                  onChange={(e) => setSteamInputDraft(e.target.value)}
                  placeholder="Paste public Steam URL or ID (e.g. steamcommunity.com/id/...)"
                  aria-label="Public Steam profile URL or Steam ID"
                  className="w-full rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={steamSyncLoading || !steamInputDraft.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                {steamSyncLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Syncing...
                  </>
                ) : (
                  'Sync Steam Library'
                )}
              </button>
            </form>
          )}

          {/* Time-to-Beat & Mood Filter Chips */}
          {(activeTab === 'wheel' || activeTab === 'matcher') && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <Clock className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
              {TIME_MOOD_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeFilter(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    timeFilter === opt.id
                      ? 'bg-[#7C3AED] text-white'
                      : 'border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-purple-500/15'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {steamSyncError && (
          <p className="text-[11px] text-amber-600 dark:text-amber-300">{steamSyncError}</p>
        )}

        {steamPersonalInsights &&
          (steamPersonalInsights.recommendedUnowned.length > 0 ||
            steamPersonalInsights.wishlistDrops.length > 0) && (
            <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.07] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {steamPersonalInsights.recommendedUnowned.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                    Because you play {steamPersonalInsights.favoriteGenre || steamPersonalInsights.topPlayedGame?.name}:
                  </span>
                  {steamPersonalInsights.recommendedUnowned.map((rec) => (
                    <button
                      key={rec.game.id}
                      type="button"
                      onClick={() => onOpenGame(rec.game.id, rec.studio.id)}
                      className="rounded-md border border-purple-400/30 bg-purple-500/10 hover:bg-[#7C3AED] hover:text-white px-2 py-0.5 text-[11px] font-medium text-purple-800 dark:text-purple-200 transition-colors"
                    >
                      {rec.game.title}
                    </button>
                  ))}
                </div>
              )}

              {steamPersonalInsights.wishlistDrops.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    Wishlist Price Drops Today:
                  </span>
                  {steamPersonalInsights.wishlistDrops.slice(0, 3).map((drop) => (
                    <button
                      key={drop.steamAppId}
                      type="button"
                      onClick={() => void handleOpenRadarItem(drop)}
                      className="rounded-md border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-600 hover:text-white px-2 py-0.5 font-mono tabular-nums text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 transition-colors"
                    >
                      {drop.title} (-{drop.discountPercent}%)
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
      </div>

      {/* Main Container Panel */}
      <div className="fluent-acrylic adaptive-hero-panel rounded-2xl p-4 sm:p-6 transition-all duration-500">
        {/* ================= TAB: DAILY GUESS THE GAME PUZZLE ================= */}
        {activeTab === 'daily' && <DailyPuzzlePanel onOpenGame={onOpenGame} />}

        {/* ================= TAB 1: SPIN-THE-WHEEL ================= */}
        {activeTab === 'wheel' && (
          <div className="animate-panel-pop grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {/* Left: Interactive SVG Wheel */}
            <div className="lg:col-span-5 flex flex-col items-center gap-4">
              <div className="relative w-[270px] h-[270px] sm:w-[320px] sm:h-[320px] select-none">
                {/* Pointer Triangle synced dynamically to real wheel spoke crossings */}
                <div
                  ref={wheelPinRef}
                  aria-hidden="true"
                  style={{
                    transform: 'translateX(-50%) rotate(0deg) scale(1)',
                    transformOrigin: 'top center',
                    transition: 'transform 70ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className="absolute -top-2.5 left-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-amber-400 drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)] will-change-transform"
                />

                {/* GPU-Composited Rotating Wheel Wrapper */}
                <div className="w-full h-full rounded-full p-1.5 bg-gradient-to-br from-purple-500/40 via-pink-500/40 to-sky-500/40 shadow-[0_14px_40px_rgba(124,58,237,0.32)]">
                  <div
                    ref={wheelDiscRef}
                    style={{
                      transform: `translate3d(0, 0, 0) rotate(${wheelRotationRef.current.toFixed(3)}deg)`,
                      willChange: 'transform',
                      backfaceVisibility: 'hidden',
                    }}
                    className="w-full h-full rounded-full overflow-hidden"
                  >
                    <SpinWheelDisc slices={wheelSlices} />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={handleSpinWheel}
                  disabled={spinning || eligibleWheelPool.length === 0}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#A855F7] to-[#EC4899] hover:brightness-110 px-6 py-3 text-sm font-bold text-white shadow-[0_10px_28px_rgba(124,58,237,0.4)] transition-all hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {spinning ? (
                    <>
                      <RotateCw className="w-4 h-4 animate-spin" />
                      Spinning {eligibleWheelPool.length} AAA Games...
                    </>
                  ) : (
                    <>
                      <Dices className="w-4 h-4" />
                      Spin AAA Game Wheel
                    </>
                  )}
                </button>

                {eligibleWheelPool.length > 10 && (
                  <button
                    type="button"
                    onClick={handleShuffleWheelSlices}
                    disabled={spinning}
                    title="Load a new random 10-game wheel from your matching pool"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-purple-300/25 bg-white/85 dark:bg-white/[0.06] hover:bg-[#7C3AED] hover:text-white px-3.5 py-3 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Shuffle Slices
                  </button>
                )}
              </div>
            </div>

            {/* Right: Smart Filters + Winning Game Reveal */}
            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/75 dark:bg-[#110E1B]/80 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Wheel Filter Rules
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="font-mono tabular-nums text-xs text-[#6D28D9] dark:text-[#C084FC] font-semibold">
                      <RollingNumber value={eligibleWheelPool.length} /> matching titles
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const encodedWheel = `genre:${encodeURIComponent(wheelGenre)},price:${priceCeiling},time:${timeFilter},pc:${onlyPlayableOnMyPc ? '1' : '0'}`;
                        const url = `${window.location.origin}/?wheel=${encodedWheel}`;
                        void copyTextReliable(url).then((ok) => {
                          if (ok) {
                            setCopiedWheelUrl(true);
                            window.setTimeout(() => setCopiedWheelUrl(false), 2200);
                          }
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-purple-400/35 bg-purple-500/10 hover:bg-[#7C3AED] hover:text-white px-2 py-1 text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] transition-colors"
                    >
                      {copiedWheelUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedWheelUrl ? 'Copied Wheel Link' : 'Share Pool URL'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="wheel-genre"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      Genre
                    </label>
                    <select
                      id="wheel-genre"
                      value={wheelGenre}
                      onChange={(e) => setWheelGenre(e.target.value as CanonicalGenre)}
                      className="w-full rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                    >
                      {CANONICAL_GENRES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="wheel-price"
                      className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                    >
                      Price Ceiling
                    </label>
                    <select
                      id="wheel-price"
                      value={priceCeiling}
                      onChange={(e) => setPriceCeiling(e.target.value as PriceCeiling)}
                      className="w-full rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-3 py-2 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                    >
                      <option value="any">Any Price</option>
                      <option value="free">Free-to-Play Only</option>
                      <option value="under1500">
                        {currency === 'INR'
                          ? 'Free or Under ₹1,500'
                          : currency === 'USD'
                            ? 'Free or Under ~$18'
                            : 'Free or Under ~€16'}
                      </option>
                      <option value="under3000">
                        {currency === 'INR'
                          ? 'Free or Under ₹3,000'
                          : currency === 'USD'
                            ? 'Free or Under ~$35'
                            : 'Free or Under ~€32'}
                      </option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-200 dark:border-white/[0.07]">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlyPlayableOnMyPc}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setOnlyPlayableOnMyPc(checked);
                        if (checked && !rigReady) {
                          setRigModalOpen(true);
                        }
                      }}
                      className="rounded border-slate-300 text-[#7C3AED] focus:ring-[#7C3AED]"
                    />
                    Only Games My Rig Can Run
                  </label>

                  <button
                    type="button"
                    onClick={() => setRigModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-purple-300/20 bg-slate-100/80 dark:bg-white/[0.05] hover:bg-purple-500/15 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <Cpu className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                    {rigReady
                      ? pcRig.handheld && pcRig.handheld !== 'desktop'
                        ? HANDHELD_PRESETS[pcRig.handheld].shortLabel
                        : `${pcRig.gpuText.split('(')[0].trim()} · ${pcRig.ramGb} GB · ${(pcRig.resolution || '1080p').toUpperCase()}`
                      : 'Save PC / Handheld Specs'}
                  </button>
                </div>

                {onlyPlayableOnMyPc && !rigReady && (
                  <p className="text-[11px] text-amber-600 dark:text-amber-300">
                    Your PC hardware fields start blank—click &ldquo;Save PC / Handheld Specs&rdquo; to enter your GPU, CPU, and RAM for spec filtering.
                  </p>
                )}
              </div>

              {/* Picked Winner Card */}
              {pickedWinner ? (
                (() => {
                  const g = pickedWinner.game;
                  const s = pickedWinner.studio;
                  const palette = getGameAdaptivePalette(g.title, g.category);
                  const savedStatus = backlogMap[g.id]?.status;
                  const inCompare = compareIds.includes(g.id);
                  const cachedWinner = g.steamAppId ? steamPreviewMemoryCache.get(`${currency}:${g.steamAppId}`) : undefined;
                  const perfTag = estimateGamePerformanceTag(
                    pcRig,
                    g,
                    cachedWinner?.minimumSpecs || g.fallbackMinSpecs,
                    cachedWinner?.recommendedSpecs || g.fallbackRecSpecs
                  );
                  const subs = getGameSubscriptions(g, liveEpicFreeTitles);
                  const winnerPrice = formatFallbackStorePrice(g.links[0]?.price || '', currency);
                  const gotyMeta = getGotyMeta(g);
                  return (
                    <div
                      key={g.id}
                      style={
                        gotyMeta
                          ? undefined
                          : {
                              borderColor: palette.primary,
                              boxShadow: `0 14px 34px -10px ${palette.glow}`,
                            }
                      }
                      className={`animate-panel-pop rounded-2xl grid grid-cols-1 sm:grid-cols-12 ${
                        gotyMeta
                          ? 'gp-goty-card'
                          : 'border bg-white/95 dark:bg-[#151123] overflow-hidden'
                      }`}
                    >
                      <div className={`sm:col-span-5 relative aspect-[16/10] sm:aspect-auto bg-[#0C0915] overflow-hidden ${gotyMeta ? 'gp-goty-sheen sm:rounded-l-[14px] rounded-t-[14px] sm:rounded-tr-none' : ''}`}>
                        <img
                          src={g.coverImage || g.fallbackImages[0]}
                          alt={g.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (img.dataset.fbApplied) return;
                            img.dataset.fbApplied = '1';
                            const fb = g.fallbackImages[0];
                            if (fb) img.src = fb;
                          }}
                          className="w-full h-full object-cover"
                        />
                        {gotyMeta && (
                          <div className="absolute top-2.5 left-2.5 z-10">
                            <GotyBadge year={gotyMeta.year} award={gotyMeta.award} />
                          </div>
                        )}
                      </div>
                      <div className="sm:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            <span style={{ color: gotyMeta ? '#F59E0B' : palette.primary }} className="font-bold">
                              Wheel Pick
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{s.name}</span>
                            <span aria-hidden="true">·</span>
                            <span>{g.year}</span>
                            {winnerPrice && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                  {winnerPrice}
                                </span>
                              </>
                            )}
                          </div>
                          <h4 className={`text-lg font-bold leading-tight ${gotyMeta ? 'gp-gold-text' : 'text-slate-900 dark:text-white'}`}>
                            {g.title}
                          </h4>
                          {(perfTag || subs.length > 0) && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                              {perfTag && <PerfMeterBadge tag={perfTag} size="xs" />}
                              {subs[0] && (
                                <span className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-300">
                                  <Layers className="w-3 h-3" />
                                  In {subs[0].service}
                                </span>
                              )}
                            </div>
                          )}
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                            {g.summary}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenGame(g.id, s.id)}
                            style={{ backgroundColor: palette.primary }}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all"
                          >
                            Open Game &amp; Check PC Specs
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void setGameBacklogStatus(
                                g.id,
                                g.title,
                                savedStatus === 'wishlist' ? null : 'wishlist'
                              )
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                              savedStatus
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                            }`}
                          >
                            {savedStatus ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                            {savedStatus ? 'Wishlisted' : 'Wishlist'}
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleCompareGame(g.id)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                              inCompare
                                ? 'border-[#7C3AED] bg-[#7C3AED]/15 text-[#6D28D9] dark:text-[#E9D5FF]'
                                : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                            }`}
                          >
                            <GitCompareArrows className="w-3.5 h-3.5" />
                            {inCompare ? 'In Compare' : 'Compare'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-purple-300/25 p-5 text-center space-y-1.5">
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    Ready to Spin Across {eligibleWheelPool.length} Games
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Choose a genre or price limit above and press &ldquo;Spin AAA Game Wheel&rdquo; to pick your next PC title.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= TAB 2: MOOD & TASTE MATCHER ================= */}
        {activeTab === 'matcher' && (
          <div className="animate-panel-pop space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Step 1: Mood */}
              <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/75 dark:bg-[#110E1B]/80 p-3.5 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9] dark:text-[#C084FC]">
                  1 · Current Mood
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['adrenaline', 'Adrenaline Rush'],
                      ['story', 'Deep Story'],
                      ['chill', 'Chill & Co-op'],
                      ['tactical', 'Master Tactician'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setMood(val)}
                      className={`rounded-lg px-2.5 py-2 text-xs font-medium text-left transition-all ${
                        mood === val
                          ? 'bg-[#7C3AED] text-white shadow'
                          : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-300 hover:bg-purple-500/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2: World Scale */}
              <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/75 dark:bg-[#110E1B]/80 p-3.5 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  2 · World Scale
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      ['openworld', 'Massive Open World'],
                      ['cinematic', 'Tightly Crafted Campaign'],
                      ['arena', 'Sports, Racing & Arena'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setWorldScale(val)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium text-left transition-all ${
                        worldScale === val
                          ? 'bg-[#0EA5E9] text-white shadow'
                          : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-300 hover:bg-sky-500/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 3: Session Length */}
              <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/75 dark:bg-[#110E1B]/80 p-3.5 space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-pink-600 dark:text-pink-400">
                  3 · Time Available
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      ['quick', 'Quick Drop-In (20–45 min)'],
                      ['epic', 'Weekend Marathon (10+ hrs)'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSessionLength(val)}
                      className={`rounded-lg px-3 py-2 text-xs font-medium text-left transition-all ${
                        sessionLength === val
                          ? 'bg-[#EC4899] text-white shadow'
                          : 'bg-slate-100 dark:bg-white/[0.05] text-slate-700 dark:text-slate-300 hover:bg-pink-500/15'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Matched Games Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {matchedGames.map(({ entry, rationale }) => {
                const g = entry.game;
                const s = entry.studio;
                const saved = backlogMap[g.id]?.status;
                const tm = getGameTimeAndMood(g);
                const cachedMatch = g.steamAppId ? steamPreviewMemoryCache.get(`${currency}:${g.steamAppId}`) : undefined;
                const perfTag = estimateGamePerformanceTag(
                  pcRig,
                  g,
                  cachedMatch?.minimumSpecs || g.fallbackMinSpecs,
                  cachedMatch?.recommendedSpecs || g.fallbackRecSpecs
                );
                const subs = getGameSubscriptions(g, liveEpicFreeTitles);
                const localizedPrice = formatFallbackStorePrice(g.links[0]?.price || 'Store Price', currency);
                const gotyMeta = getGotyMeta(g);
                return (
                  <div
                    key={g.id}
                    className={`gp-card-3d rounded-xl flex flex-col justify-between ${
                      gotyMeta
                        ? 'gp-goty-card'
                        : 'border border-slate-200 dark:border-purple-300/15 bg-white/90 dark:bg-[#13101E] overflow-hidden'
                    }`}
                  >
                    <div
                      onClick={() => onOpenGame(g.id, s.id)}
                      className="cursor-pointer group"
                    >
                      <div className={`aspect-[16/9] bg-[#0B0914] overflow-hidden relative ${gotyMeta ? 'gp-goty-sheen rounded-t-[10px]' : ''}`}>
                        <img
                          src={g.coverImage || g.fallbackImages[0]}
                          alt={g.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (img.dataset.fbApplied) return;
                            img.dataset.fbApplied = '1';
                            const fb = g.fallbackImages[0];
                            if (fb) img.src = fb;
                          }}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        {gotyMeta && (
                          <div className="absolute top-2.5 left-2.5 z-10">
                            <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact />
                          </div>
                        )}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#13101E] via-transparent to-transparent opacity-80" />
                      </div>
                      <div className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-medium">
                          <span className="text-[#6D28D9] dark:text-[#C084FC] truncate">
                            {rationale} · {tm.hoursLabel}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {g.year}
                          </span>
                        </div>
                        <h4 className={`text-sm font-bold transition-colors line-clamp-1 ${gotyMeta ? 'gp-gold-text' : 'text-slate-900 dark:text-white group-hover:text-[#7C3AED] dark:group-hover:text-[#C084FC]'}`}>
                          {g.title}
                        </h4>
                        {(perfTag || subs[0]) && (
                          <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                            {perfTag && (
                              <span className="text-purple-600 dark:text-purple-300 font-semibold">
                                {perfTag.label}
                              </span>
                            )}
                            {subs[0] && (
                              <span className="text-sky-600 dark:text-sky-300 font-semibold">
                                · In {subs[0].service}
                              </span>
                            )}
                          </div>
                        )}
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {g.summary}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-3.5 pt-2 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {localizedPrice}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void setGameBacklogStatus(
                              g.id,
                              g.title,
                              saved === 'wishlist' ? null : 'wishlist'
                            )
                          }
                          aria-label={`Wishlist ${g.title}`}
                          className={`rounded-md p-1.5 transition-colors ${
                            saved
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : 'text-slate-500 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                          }`}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenGame(g.id, s.id)}
                          className="rounded-md bg-[#7C3AED] hover:bg-[#8B5CF6] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors"
                        >
                          Open
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 3: LIVE DAILY STEAM DISCOUNT RADAR ================= */}
        {activeTab === 'radar' && (
          <div className="animate-panel-pop space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'All AAA Drops'],
                    ['action', 'Action & Shooter'],
                    ['rpg', 'RPG & Fantasy'],
                    ['horror', 'Horror & Survival'],
                    ['racing', 'Racing & Sports'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRadarFilter(key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      radarFilter === key
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 dark:border-white/15 bg-white/75 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-emerald-500/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void handleRefreshRadar()}
                disabled={radarRefreshing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-purple-300/20 bg-white/80 dark:bg-white/[0.05] hover:bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${radarRefreshing ? 'animate-spin' : ''}`} />
                {radarRefreshing ? 'Scanning Steam...' : 'Scan Live Steam Drops'}
              </button>
            </div>

            {filteredRadar.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredRadar.slice(0, 9).map((deal) => {
                  const dealGoty = getGotyMeta({
                    steamAppId: deal.steamAppId,
                    title: deal.title,
                  });
                  return (
                  <div
                    key={deal.steamAppId}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty('--gp-mx', `${(e.clientX - rect.left).toFixed(1)}px`);
                      e.currentTarget.style.setProperty('--gp-my', `${(e.clientY - rect.top).toFixed(1)}px`);
                      e.currentTarget.style.setProperty('--gp-spot-opacity', '1');
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.setProperty('--gp-spot-opacity', '0');
                    }}
                    className={`gp-card-3d gp-spotlight-card rounded-xl flex flex-col justify-between ${
                      dealGoty
                        ? 'gp-goty-card'
                        : 'border border-slate-200 dark:border-purple-300/15 bg-white/90 dark:bg-[#13101E] overflow-hidden'
                    }`}
                  >
                    <div>
                      <div className={`${dealGoty ? 'gp-goty-sheen rounded-t-[10px]' : 'gp-holo-sheen'} aspect-[16/9] bg-[#0B0914] relative overflow-hidden`}>
                        <img
                          src={deal.headerUrl}
                          alt={deal.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
                          {dealGoty ? (
                            <GotyBadge year={dealGoty.year} award={dealGoty.award} compact />
                          ) : (
                            <div className="inline-flex items-center gap-1.5 rounded-md bg-black/75 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-300 backdrop-blur-sm">
                              <span className="relative flex h-1.5 w-1.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
                              </span>
                              LIVE STEAM
                            </div>
                          )}
                        </div>
                        <div className="absolute top-2.5 right-2.5 z-10 rounded-md bg-emerald-500 px-2 py-0.5 font-mono tabular-nums text-xs font-extrabold text-white shadow">
                          -<RollingNumber value={deal.discountPercent} />%
                        </div>
                      </div>

                      <div className="p-4 space-y-1.5">
                        <div className="text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC] truncate">
                          {deal.genres.join(' · ') || 'Steam AAA Special'}
                        </div>
                        <h4 className={`text-sm font-bold line-clamp-1 ${dealGoty ? 'gp-gold-text' : 'text-slate-900 dark:text-white'}`}>
                          {deal.title}
                        </h4>
                        <div className="flex items-baseline gap-2 font-mono tabular-nums pt-0.5">
                          <span className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                            {deal.salePrice}
                          </span>
                          {deal.originalPrice && (
                            <span className="text-xs text-slate-400 line-through">
                              {deal.originalPrice}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-3.5 pt-2 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={openingRadarId === deal.steamAppId}
                        onClick={() => void handleOpenRadarItem(deal)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-60"
                      >
                        {openingRadarId === deal.steamAppId ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Opening...
                          </>
                        ) : (
                          'Specs & Details'
                        )}
                      </button>

                      <a
                        href={deal.storeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#6D28D9] dark:hover:text-[#C084FC]"
                      >
                        Steam <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 dark:border-white/10 p-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-2.5">
                  <Flame className="w-5 h-5 text-emerald-500 shrink-0" />
                  <span>
                    {dailyHub
                      ? 'No AAA discounts matched this sub-filter right now—try All AAA Drops or scan live Steam specials.'
                      : 'Loading today’s verified Steam AAA price drops...'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRefreshRadar()}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shrink-0"
                >
                  Scan Live Steam Drops
                </button>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 5: SQUAD CO-OP FINDER & VOTING ROOM ================= */}
        {activeTab === 'squad' && (() => {
          const coopPool = allEntries.filter((e) => {
            const info = getMultiplayerCrossplayInfo(e.game);
            if (!info.isMultiplayer) return false;
            const p = parseGamePriceValue(e.game);
            if (squadPriceMax === 'free') return p === 0;
            if (squadPriceMax === 'under1000') return p === 0 || p <= 1000;
            if (squadPriceMax === 'under2000') return p === 0 || p <= 2000;
            return true;
          });

          const sharedMatches = squadSyncResult?.sharedAppIds?.length
            ? allEntries.filter(
                (e) =>
                  e.game.steamAppId &&
                  squadSyncResult.sharedAppIds.includes(String(e.game.steamAppId))
              )
            : [];

          const displayCoopList = (sharedMatches.length > 0 ? sharedMatches : coopPool).slice(0, 12);

          const handleSquadSync = async (e: React.FormEvent) => {
            e.preventDefault();
            const cleaned = squadInputs.map((s) => s.trim()).filter(Boolean).slice(0, 4);
            if (cleaned.length < 2) {
              setSquadError('Enter at least 2 public Steam URLs or Steam64 IDs.');
              return;
            }
            setSquadLoading(true);
            setSquadError(null);
            try {
              const res = await fetch(
                `/api/steam-squad-sync?profiles=${encodeURIComponent(cleaned.join(','))}`
              );
              const data = await res.json();
              if (!res.ok) {
                setSquadError(data.error || 'Could not compare Steam profiles.');
              } else {
                setSquadSyncResult(data);
              }
            } catch {
              setSquadError('Network error reaching Steam Community.');
            } finally {
              setSquadLoading(false);
            }
          };

          const handleCreateSquadRoom = async () => {
            const chosenIds =
              squadVoteSelection.length > 0
                ? squadVoteSelection.slice(0, 5)
                : displayCoopList.slice(0, 5).map((x) => x.game.id);
            if (chosenIds.length === 0 || creatingRoom) return;
            setCreatingRoom(true);
            try {
              const creatorName = user?.displayName?.split(' ')[0] || 'Squad Host';
              const res = await fetch('/api/squad-rooms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  title: squadRoomTitle.trim() || 'Tonight Co-op Ballot',
                  creatorName,
                  gameIds: chosenIds,
                }),
              });
              if (res.ok) {
                const room = await res.json();
                setCreatedRoomId(room.roomId);
                if (user?.emailVerified) {
                  await setDoc(doc(db, 'squadVoteRooms', room.roomId), {
                    roomId: room.roomId,
                    title: (squadRoomTitle.trim() || 'Tonight Co-op Ballot').slice(0, 80),
                    gameIds: chosenIds,
                    creatorUid: user.uid,
                    creatorName: creatorName.slice(0, 60),
                    status: 'active',
                    createdAt: serverTimestamp(),
                  }).catch(() => undefined);
                }
                onOpenSquadRoom?.(room.roomId);
              }
            } finally {
              setCreatingRoom(false);
            }
          };

          return (
            <div className="animate-panel-pop space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <form
                  onSubmit={(e) => void handleSquadSync(e)}
                  className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/75 dark:bg-[#110E1B]/80 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Multi-Profile Squad Co-op Finder (2–4 Friends)
                    </h3>
                    {squadInputs.length < 4 && (
                      <button
                        type="button"
                        onClick={() => setSquadInputs((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-purple-500/15"
                      >
                        <Plus className="w-3 h-3" />
                        Add Friend Slot
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {squadInputs.map((val, idx) => (
                      <input
                        key={idx}
                        type="text"
                        value={val}
                        onChange={(e) =>
                          setSquadInputs((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                        }
                        placeholder={`Friend ${idx + 1} Steam URL or ID`}
                        aria-label={`Friend ${idx + 1} Steam profile URL`}
                        className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Or filter Co-op Ceiling:</span>
                      {(
                        [
                          ['any', 'All'],
                          ['free', 'Free'],
                          ['under1000', currency === 'INR' ? '≤ ₹1,000' : '≤ ~$12'],
                          ['under2000', currency === 'INR' ? '≤ ₹2,000' : '≤ ~$24'],
                        ] as const
                      ).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSquadPriceMax(k)}
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                            squadPriceMax === k
                              ? 'bg-[#7C3AED] text-white'
                              : 'bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>

                    <button
                      type="submit"
                      disabled={squadLoading}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                    >
                      {squadLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Users className="w-3.5 h-3.5" />}
                      {squadLoading ? 'Checking Libraries...' : 'Find Shared Owned'}
                    </button>
                  </div>
                  {squadError && <p className="text-[11px] text-amber-600 dark:text-amber-300">{squadError}</p>}
                  {squadSyncResult && (
                    <div className="pt-2 border-t border-slate-200 dark:border-white/[0.07] space-y-1 text-[11px]">
                      <div className="flex flex-wrap gap-2">
                        {squadSyncResult.profiles.map((p, i) => (
                          <span
                            key={i}
                            className={`font-mono ${
                              p.synced ? 'text-emerald-600 dark:text-emerald-300' : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {p.personaName || p.input}: {p.synced ? `${p.ownedCount} games` : p.message || 'Private'}
                          </span>
                        ))}
                      </div>
                      <p className="text-slate-600 dark:text-slate-300 font-medium">
                        {squadSyncResult.sharedOwnedGames.length > 0
                          ? `Shared across everyone: ${squadSyncResult.sharedOwnedGames.slice(0, 6).map((g) => g.name).join(', ')}`
                          : 'No overlapping public Steam games found—showing top affordable co-op picks instead.'}
                      </p>
                    </div>
                  )}
                </form>

                {/* Launch Squad Voting Room Panel */}
                <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/75 dark:bg-[#110E1B]/80 p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-[#6D28D9] dark:text-[#C084FC]">
                      Real-Time Squad Ballot ({squadVoteSelection.length || Math.min(5, displayCoopList.length)}/5 games)
                    </div>
                    <input
                      type="text"
                      value={squadRoomTitle}
                      onChange={(e) => setSquadRoomTitle(e.target.value)}
                      placeholder="Ballot room title"
                      aria-label="Squad voting room title"
                      className="w-full rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tick up to 5 games below (or launch with the top 5 shown) to share a live Yes/No voting link with friends.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={creatingRoom || displayCoopList.length === 0}
                      onClick={() => void handleCreateSquadRoom()}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#0EA5E9] hover:brightness-110 px-4 py-2.5 text-xs font-bold text-white transition-all disabled:opacity-50"
                    >
                      {creatingRoom ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Users className="w-3.5 h-3.5" />}
                      Launch Squad Voting Room
                    </button>
                    {createdRoomId && (
                      <button
                        type="button"
                        onClick={() => onOpenSquadRoom?.(createdRoomId)}
                        className="w-full text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] underline"
                      >
                        Re-open Active Room #{createdRoomId}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {displayCoopList.map(({ game, studio }) => {
                  const cp = getMultiplayerCrossplayInfo(game);
                  const checked = squadVoteSelection.includes(game.id);
                  const priceStr = formatFallbackStorePrice(game.links[0]?.price || 'Store Price', currency);
                  return (
                    <div
                      key={game.id}
                      className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                        checked
                          ? 'border-[#7C3AED] bg-purple-500/10'
                          : 'border-slate-200 dark:border-white/[0.08] bg-white/85 dark:bg-[#13101E]'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenGame(game.id, studio.id)}
                            className="text-sm font-bold text-slate-900 dark:text-white hover:text-[#7C3AED] dark:hover:text-[#C084FC] text-left line-clamp-1"
                          >
                            {game.title}
                          </button>
                          <span className="font-mono tabular-nums text-xs font-semibold text-emerald-600 dark:text-emerald-300 shrink-0">
                            {priceStr}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {cp.maxPlayers} · {cp.badges.join(' · ')}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() =>
                            setSquadVoteSelection((prev) =>
                              prev.includes(game.id)
                                ? prev.filter((x) => x !== game.id)
                                : prev.length < 5
                                  ? [...prev, game.id]
                                  : prev
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            checked
                              ? 'bg-[#7C3AED] text-white'
                              : 'border border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-purple-500/15'
                          }`}
                        >
                          {checked ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                          {checked ? 'In Ballot' : 'Add to Ballot'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenGame(game.id, studio.id)}
                          className="text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC] hover:underline"
                        >
                          Open Game
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* ================= TAB 6: USER-CURATED PUBLIC COLLECTIONS ================= */}
        {activeTab === 'collections' && (() => {
          const allLists = [...communityCollections, ...STARTER_COLLECTIONS];
          const handleUpvote = async (col: CuratedCollectionItem) => {
            if (col.isStarter) return;
            if (!user?.emailVerified) {
              await signInWithGoogle();
              return;
            }
            const voteId = `${col.id}_${user.uid}`;
            if (myCollectionVotes.has(col.id)) {
              await deleteDoc(doc(db, 'curatedCollectionVotes', voteId)).catch(() => undefined);
            } else {
              await setDoc(doc(db, 'curatedCollectionVotes', voteId), {
                collectionId: col.id,
                authorUid: user.uid,
                voteType: 'upvote',
                createdAt: serverTimestamp(),
              }).catch(() => undefined);
            }
          };

          const handleCreateCollection = async (e: React.FormEvent) => {
            e.preventDefault();
            if (!user?.emailVerified) {
              await signInWithGoogle();
              return;
            }
            if (newColTitle.trim().length < 3 || newColGameIds.length === 0 || savingCollection) return;
            setSavingCollection(true);
            try {
              const colId = `col_${user.uid.slice(0, 6)}_${Date.now().toString(36)}`;
              const tags = newColTags
                .split(',')
                .map((s) => s.trim().slice(0, 40))
                .filter(Boolean)
                .slice(0, 5);
              await setDoc(doc(db, 'curatedCollections', colId), {
                id: colId,
                title: newColTitle.trim().slice(0, 80),
                description: (newColDesc.trim() || 'Community-built PC game collection').slice(0, 300),
                tags: tags.length > 0 ? tags : ['PC Picks'],
                gameIds: newColGameIds.slice(0, 20),
                authorUid: user.uid,
                authorName: (user.displayName || 'Player').slice(0, 60),
                status: 'active',
                createdAt: serverTimestamp(),
              });
              setNewColTitle('');
              setNewColDesc('');
              setNewColOpen(false);
            } finally {
              setSavingCollection(false);
            }
          };

          return (
            <div className="animate-panel-pop space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Community-Curated PC Game Collections
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Explore hardware-tuned &amp; budget collections, upvote favorites, or publish your own themed list.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!user?.emailVerified) {
                      void signInWithGoogle();
                      return;
                    }
                    setNewColOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {user?.emailVerified ? (newColOpen ? 'Cancel' : 'Publish New List') : 'Sign In to Publish List'}
                </button>
              </div>

              {newColOpen && user?.emailVerified && (
                <form
                  onSubmit={(e) => void handleCreateCollection(e)}
                  className="rounded-xl border border-purple-400/35 bg-white/85 dark:bg-[#110E1B] p-4 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={80}
                      value={newColTitle}
                      onChange={(e) => setNewColTitle(e.target.value)}
                      placeholder="List title (e.g. Best Story Games Under ₹500)"
                      className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={newColTags}
                      onChange={(e) => setNewColTags(e.target.value)}
                      placeholder="Tags comma-separated (e.g. GTX 1050 Ti, Story)"
                      className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-3 py-2 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <input
                    type="text"
                    maxLength={300}
                    value={newColDesc}
                    onChange={(e) => setNewColDesc(e.target.value)}
                    placeholder="Short description of why this collection works..."
                    className="w-full rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Add game to collection"
                      value=""
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val && !newColGameIds.includes(val) && newColGameIds.length < 20) {
                          setNewColGameIds((prev) => [...prev, val]);
                        }
                      }}
                      className="rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white"
                    >
                      <option value="">+ Add Game ({newColGameIds.length}/20)...</option>
                      {allEntries.slice(0, 80).map((item) => (
                        <option key={item.game.id} value={item.game.id}>
                          {item.game.title}
                        </option>
                      ))}
                    </select>
                    {newColGameIds.map((gid) => {
                      const found = allEntries.find((e) => e.game.id === gid);
                      return (
                        <button
                          key={gid}
                          type="button"
                          onClick={() => setNewColGameIds((prev) => prev.filter((x) => x !== gid))}
                          className="inline-flex items-center gap-1 rounded-md bg-purple-500/15 px-2 py-1 text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC]"
                        >
                          {found?.game.title || gid} <X className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingCollection || newColGameIds.length === 0}
                      className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {savingCollection ? 'Publishing...' : 'Publish Community List'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {allLists.map((col) => {
                  const votes = collectionVoteCounts[col.id] || 0;
                  const upvoted = myCollectionVotes.has(col.id);
                  const resolvedGames = col.gameIds
                    .map((id) => allEntries.find((e) => e.game.id === id))
                    .filter((x): x is CatalogGameEntry => Boolean(x));

                  return (
                    <div
                      key={col.id}
                      className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/90 dark:bg-[#13101E] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                            By {col.authorName}
                          </span>
                          <span>{col.tags.slice(0, 3).join(' · ')}</span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                          {col.title}
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {col.description}
                        </p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {resolvedGames.slice(0, 5).map(({ game, studio }) => (
                            <button
                              key={game.id}
                              type="button"
                              onClick={() => onOpenGame(game.id, studio.id)}
                              className="rounded-md border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] hover:border-[#7C3AED] px-2 py-0.5 text-[11px] font-medium text-slate-800 dark:text-slate-200 transition-colors"
                            >
                              {game.title}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {col.gameIds.length} titles
                        </span>
                        {!col.isStarter ? (
                          <button
                            type="button"
                            onClick={() => void handleUpvote(col)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                              upvoted
                                ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                                : 'border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-purple-500/15'
                            }`}
                          >
                            <ThumbsUp className="w-3 h-3" />
                            Upvote ({votes})
                          </button>
                        ) : (
                          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
                            Featured Template
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* ================= TAB 4: UPCOMING 2026-2027 AAA LAUNCHES ================= */}
        {activeTab === 'countdowns' && (() => {
          const sortedCountdowns = [...UPCOMING_AAA_COUNTDOWNS]
            .filter((cd) => {
              if (!onlyPcPortWatch) return true;
              return /anticipated|pc window|gta vi|wolverine|console/i.test(`${cd.title} ${cd.platformNote}`);
            })
            .sort((a, b) => new Date(a.targetIsoDate).getTime() - new Date(b.targetIsoDate).getTime());

          return (
            <div className="animate-panel-pop space-y-4">
              {/* Timeline & PC Port Watch Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-[#110E1B]/80 px-4 py-3">
                <div className="flex items-center gap-3 overflow-x-auto text-[11px] font-mono tabular-nums">
                  {sortedCountdowns.map((item, idx) => (
                    <React.Fragment key={item.id}>
                      <span style={{ color: item.accentHex }} className="font-bold whitespace-nowrap">
                        {new Date(item.targetIsoDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} · {item.title.split('—')[0].trim()}
                      </span>
                      {idx < sortedCountdowns.length - 1 && (
                        <span aria-hidden="true" className="text-slate-400">→</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setOnlyPcPortWatch((prev) => !prev)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    onlyPcPortWatch
                      ? 'border-rose-500 bg-rose-600 text-white'
                      : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-rose-500/15'
                  }`}
                >
                  PC Port Watch ({onlyPcPortWatch ? 'Console-First Only' : 'Show All'})
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {sortedCountdowns.map((cd) => {
                  const t = getCountdownParts(cd.targetIsoDate, nowMs);
                  const saved = backlogMap[cd.gameId]?.status;

                  return (
                    <div
                      key={cd.id}
                      style={{ borderTop: `3px solid ${cd.accentHex}` }}
                      className="gp-card-3d rounded-xl border border-slate-200 dark:border-purple-300/15 bg-white/90 dark:bg-[#13101E] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        <div className="aspect-[16/9] bg-[#0B0914] relative overflow-hidden">
                          <img
                            src={cd.coverUrl}
                            alt={cd.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              const img = e.currentTarget;
                              if (img.dataset.fbApplied) return;
                              img.dataset.fbApplied = '1';
                              img.style.opacity = '0';
                            }}
                            className="w-full h-full object-cover"
                          />
                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#13101E] via-transparent to-transparent opacity-85" />
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-white">
                            <span className="font-semibold">{cd.windowLabel}</span>
                          </div>
                        </div>

                        <div className="p-4 space-y-3">
                          <div className="space-y-1">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {cd.platformNote}
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                              {cd.title}
                            </h4>
                            <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                              {cd.summary}
                            </p>
                          </div>

                          {/* Live Tabular Countdown */}
                          <div className="grid grid-cols-4 gap-1.5 text-center rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-black/30 p-2 font-mono tabular-nums">
                            <div>
                              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {t.days}
                              </div>
                              <div className="text-[9px] uppercase text-slate-500 dark:text-slate-400">
                                Days
                              </div>
                            </div>
                            <div>
                              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {t.hours}
                              </div>
                              <div className="text-[9px] uppercase text-slate-500 dark:text-slate-400">
                                Hrs
                              </div>
                            </div>
                            <div>
                              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {t.mins}
                              </div>
                              <div className="text-[9px] uppercase text-slate-500 dark:text-slate-400">
                                Min
                              </div>
                            </div>
                            <div>
                              <div
                                style={{ color: cd.accentHex }}
                                className="text-sm font-extrabold"
                              >
                                {t.secs}
                              </div>
                              <div className="text-[9px] uppercase text-slate-500 dark:text-slate-400">
                                Sec
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-1 flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCountdownOpen(cd)}
                          style={{ backgroundColor: cd.accentHex }}
                          className="inline-flex items-center justify-center flex-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all"
                        >
                          Open Release
                        </button>

                        <button
                          type="button"
                          onClick={() => downloadLaunchIcs(cd)}
                          title="Export Launch Event (.ics Calendar)"
                          aria-label={`Export ${cd.title} to calendar`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          .ics
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void setGameBacklogStatus(
                              cd.gameId,
                              cd.title,
                              saved === 'wishlist' ? null : 'wishlist'
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                            saved
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                          }`}
                        >
                          {saved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                          {saved ? 'Tracked' : 'Track'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        <div className="pt-4 mt-2 border-t border-slate-200 dark:border-white/[0.07]">
          <InteractiveStickerBar />
        </div>
      </div>

      {/* Celebratory Spin-the-Wheel Winner Spotlight Modal */}
      {winnerModalOpen && pickedWinner && (() => {
        const g = pickedWinner.game;
        const s = pickedWinner.studio;
        const palette = getGameAdaptivePalette(g.title, g.category);
        const savedStatus = backlogMap[g.id]?.status;
        const cachedWinner = g.steamAppId ? steamPreviewMemoryCache.get(`${currency}:${g.steamAppId}`) : undefined;
        const perfTag = estimateGamePerformanceTag(
          pcRig,
          g,
          cachedWinner?.minimumSpecs || g.fallbackMinSpecs,
          cachedWinner?.recommendedSpecs || g.fallbackRecSpecs
        );
        const winnerCover = g.coverImage || g.fallbackImages[0];
        const winnerPrice = formatFallbackStorePrice(g.links[0]?.price || '', currency);
        const modalGoty = getGotyMeta(g);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
            onClick={() => setWinnerModalOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Wheel Spotlight Winner: ${g.title}`}
              onClick={(e) => e.stopPropagation()}
              style={
                modalGoty
                  ? undefined
                  : {
                      borderColor: palette.primary,
                      boxShadow: `0 24px 72px -10px ${palette.glow}`,
                    }
              }
              className={`animate-panel-pop fluent-acrylic-elevated w-full max-w-lg rounded-2xl overflow-hidden ${
                modalGoty ? 'gp-goty-hero-banner' : 'border'
              }`}
            >
              <div className={`relative aspect-[16/9] w-full bg-[#09080F] overflow-hidden ${modalGoty ? 'gp-goty-sheen' : ''}`}>
                <img
                  src={winnerCover}
                  alt={g.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.dataset.fbApplied) return;
                    img.dataset.fbApplied = '1';
                    const fb = g.fallbackImages[0];
                    if (fb) img.src = fb;
                  }}
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#120F1D] via-[#120F1D]/25 to-transparent" />
                {modalGoty && (
                  <div className="absolute top-3 left-3 z-10">
                    <GotyBadge year={modalGoty.year} award={modalGoty.award} />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setWinnerModalOpen(false)}
                  aria-label="Close wheel spotlight"
                  className="absolute top-3 right-3 z-10 rounded-full bg-black/65 hover:bg-black/85 p-1.5 text-white border border-white/15"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
                  <div>
                    <div
                      style={{ color: modalGoty ? '#FFD700' : palette.secondary }}
                      className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Wheel Spotlight Pick
                    </div>
                    <h3 className={`font-display text-xl sm:text-2xl font-extrabold leading-tight drop-shadow ${modalGoty ? 'gp-gold-text' : 'text-white'}`}>
                      {g.title}
                    </h3>
                  </div>
                  {winnerPrice && (
                    <span className="rounded-lg bg-emerald-500/90 px-2.5 py-1 font-mono text-xs font-bold text-white shrink-0">
                      {winnerPrice}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold">{s.name}</span>
                  <span aria-hidden="true">·</span>
                  <span>{g.year}</span>
                  <span aria-hidden="true">·</span>
                  <span>{g.category}</span>
                  {perfTag && <PerfMeterBadge tag={perfTag} size="sm" />}
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {g.summary}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setWinnerModalOpen(false);
                      onOpenGame(g.id, s.id);
                    }}
                    style={{ backgroundColor: palette.primary }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:brightness-110 transition-all"
                  >
                    Open Game &amp; Check Specs
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      const adding = savedStatus !== 'wishlist';
                      if (adding) {
                        dispatchWishlistFly(e.currentTarget, winnerCover);
                        playSuccessChime();
                      }
                      void setGameBacklogStatus(
                        g.id,
                        g.title,
                        adding ? 'wishlist' : null
                      );
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      savedStatus
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {savedStatus ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    {savedStatus ? 'Wishlisted' : 'Wishlist'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setWinnerModalOpen(false);
                      window.setTimeout(() => handleSpinWheel(), 60);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-[#7C3AED]/10 hover:bg-[#7C3AED]/20 px-3 py-2.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC] transition-colors"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Spin Again
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Weekly Versus Showdown Poll Card */}
      <WeeklyVersusCard />
    </section>
  );
};
