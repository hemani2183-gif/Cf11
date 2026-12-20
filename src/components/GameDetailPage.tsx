import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bookmark,
  Check,
  Clock,
  Code2,
  Copy,
  Cpu,
  ExternalLink,
  Film,
  FolderOpen,
  Gamepad2,
  Gauge,
  GitCompareArrows,
  HardDrive,
  Images,
  Layers,
  Maximize2,
  MessageSquarePlus,
  MessageSquareQuote,
  MonitorCheck,
  Package,
  Share2,
  ShieldAlert,
  Sliders,
  Star,
  Store,
  ThumbsUp,
  Trash2,
  TrendingDown,
  Wrench,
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
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useCatalog } from '../context/CatalogContext';
import { useCuration } from '../context/CurationContext';
import { useGamerTools, type BacklogStatus } from '../context/GamerToolsContext';
import { steamHeroUrl, steamLogoUrl } from '../data/officialCharacters';
import { StudioGameCard } from './StudioGameCard';
import { CanIRunItWidget } from './CanIRunItWidget';
import { PortHealthBadge } from './PortHealthBadge';
import { BeforeYouBuyCard } from './BeforeYouBuyCard';
import { TrailerVideoPlayer } from './TrailerVideoPlayer';
import { MediaLightboxModal } from './MediaLightboxModal';
import { ScrollReveal } from './ScrollReveal';
import { PerfMeterBadge, dispatchWishlistFly } from './KineticPrimitives';
import { GotyBadge, GotyHeroCrest } from './GotyBadge';
import { getGamePortHealth } from '../data/portHealth';
import { playSuccessChime } from '../utils/uiAudio';
import { setTrailerDucking } from '../utils/ambientAudioEngine';
import { copyTextReliable } from '../utils/clipboard';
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
  estimateGameSizeGb,
  formatDownloadTime,
  formatFallbackStorePrice,
  formatUsdInCurrency,
  getBestFpsSettingsCheatsheet,
  getGameEditionsComparison,
  getGameModsAndFixes,
  getGameRedFlags,
  getGameSubscriptions,
  getGameTechMatrix,
  getGameTimeAndMood,
  getPriceHistoryAndVerdict,
  getUpscalerSupportTags,
} from '../data/gameIntelligence';
import {
  HANDHELD_PRESETS,
  estimateGamePerformanceTag,
  getEffectiveRigHardware,
  isPcRigComplete,
} from '../utils/pcCompatibility';
import { AvatarWithFrame } from './AvatarWithFrame';

interface GameReviewItem {
  id: string;
  gameId: string;
  authorUid: string;
  authorName: string;
  authorPhotoUrl: string;
  authorFrameId?: string;
  rating: number;
  comment: string;
  rigGpu?: string;
  rigResolution?: string;
  reportedFps?: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

interface GameReviewVoteItem {
  id: string;
  reviewId: string;
  gameId: string;
  authorUid: string;
  voteType: 'helpful';
}

interface GameDetailPageProps {
  game: StudioGame;
  studio: StudioEntry;
  backLabel?: string;
  onBack: () => void;
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onQuickView?: (game: StudioGame, studio: StudioEntry) => void;
}

const StarRatingDisplay: React.FC<{ value: number; size?: 'sm' | 'md' }> = ({
  value,
  size = 'sm',
}) => {
  const iconClass = size === 'md' ? 'w-5 h-5' : 'w-3.5 h-3.5';
  return (
    <div className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = value >= star - 0.25;
        return (
          <Star
            key={star}
            className={`${iconClass} ${
              filled ? 'text-amber-400 fill-amber-400' : 'text-slate-600'
            }`}
          />
        );
      })}
    </div>
  );
};

export const GameDetailPage: React.FC<GameDetailPageProps> = ({
  game,
  studio,
  backLabel,
  onBack,
  onSelectGame,
  onQuickView,
}) => {
  const { authReady, user, isOwner, authBusy, signInWithGoogle } = useAuth();
  const { selectedAvatar, selectedFrameId, currency, internetMbps } = usePreferences();
  const { getSimilarEntries, requestRemoveGame } = useCatalog();
  const {
    pcRig,
    isSimulatingRig,
    setRigModalOpen,
    liveEpicFreeTitles,
    backlogMap,
    setGameBacklogStatus,
    compareIds,
    toggleCompareGame,
    setCompareDrawerOpen,
    setFocusedGameId,
    refreshProgressionStats,
  } = useGamerTools();

  const cacheKey = game.steamAppId ? `${currency}:${game.steamAppId}` : '';

  const backlogStatus = backlogMap[game.id]?.status || null;
  const isCompared = compareIds.includes(game.id);

  const officialCover = game.coverImage
    ? game.coverImage
    : game.steamAppId
      ? `/api/thumb?url=${encodeURIComponent(
          `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.steamAppId}/header.jpg`
        )}`
      : game.fallbackImages[0];

  const officialHeroBanner =
    game.heroBannerImage ||
    (game.steamAppId ? steamHeroUrl(game.steamAppId) : officialCover);
  const officialLogoOverlay = game.steamAppId ? steamLogoUrl(game.steamAppId) : null;
  const [heroBannerErr, setHeroBannerErr] = useState(false);
  const [logoOverlayErr, setLogoOverlayErr] = useState(false);

  const { editorPicksMap } = useCuration();
  const editorPick = editorPicksMap[game.id] || null;

  const similarCandidates = useMemo(
    () => getSimilarEntries(game, studio, 40),
    [getSimilarEntries, game, studio]
  );

  type SimilarPivot = 'best' | 'shorter' | 'coop' | 'rig' | 'budget';
  const [similarPivot, setSimilarPivot] = useState<SimilarPivot>('best');

  useEffect(() => {
    setSimilarPivot('best');
  }, [game.id]);

  const budgetCapLabel =
    currency === 'USD' ? 'Under $12' : currency === 'EUR' ? 'Under €12' : 'Under ₹999';

  const similarGames = useMemo(() => {
    if (similarPivot === 'best') {
      return similarCandidates.slice(0, 6);
    }

    const estimateHours = (g: StudioGame): number => {
      const profile = getGameTimeAndMood(g);
      if (profile.buckets.includes('under-10h')) return 9;
      if (profile.buckets.includes('epic-40h')) return 65;
      if (profile.hoursLabel.toLowerCase().includes('endless')) return 40;
      if (profile.hoursLabel.toLowerCase().includes('drop-in')) return 18;
      return 24;
    };

    const currentHours = estimateHours(game);
    const maxShortHours = Math.min(currentHours - 1, 20);

    const parsePriceInr = (g: StudioGame): number | null => {
      const raw = String(g.links[0]?.price || '').trim();
      if (!raw) return null;
      if (/^free/i.test(raw)) return 0;
      const inrMatch = raw.match(/₹\s*([0-9,]+(?:\.[0-9]+)?)/);
      if (inrMatch) {
        const v = Number(inrMatch[1].replace(/,/g, ''));
        return Number.isFinite(v) ? v : null;
      }
      const usdMatch = raw.match(/\$\s*([0-9,]+(?:\.[0-9]+)?)/);
      if (usdMatch) {
        const v = Number(usdMatch[1].replace(/,/g, ''));
        return Number.isFinite(v) ? v * 85 : null;
      }
      const eurMatch = raw.match(/€\s*([0-9,]+(?:\.[0-9]+)?)/);
      if (eurMatch) {
        const v = Number(eurMatch[1].replace(/,/g, ''));
        return Number.isFinite(v) ? (v / 0.92) * 85 : null;
      }
      return null;
    };

    const filtered = similarCandidates.filter(({ game: g }) => {
      if (similarPivot === 'shorter') {
        const h = estimateHours(g);
        return h <= Math.max(12, maxShortHours);
      }
      if (similarPivot === 'coop') {
        const text = `${g.category} ${g.tags.join(' ')} ${g.summary}`.toLowerCase();
        return /co-op|coop|multiplayer|pvp|online|squad|team/.test(text);
      }
      if (similarPivot === 'rig') {
        const tag = estimateGamePerformanceTag(
          pcRig,
          g,
          g.fallbackMinSpecs || [],
          g.fallbackRecSpecs || []
        );
        return Boolean(tag && (tag.tone === 'great' || tag.tone === 'good'));
      }
      if (similarPivot === 'budget') {
        const inr = parsePriceInr(g);
        if (inr === null) return false;
        if (currency === 'USD') return inr / 85 <= 12;
        if (currency === 'EUR') return (inr / 85) * 0.92 <= 12;
        return inr <= 999;
      }
      return true;
    });

    return filtered.slice(0, 6);
  }, [similarCandidates, similarPivot, game, pcRig, currency]);

  const [details, setDetails] = useState<SteamGamePreview | null>(() =>
    cacheKey ? steamPreviewMemoryCache.get(cacheKey) || null : null
  );
  const [loadingDetails, setLoadingDetails] = useState<boolean>(Boolean(cacheKey && !details));

  // Media switcher: video trailer index OR screenshot gallery index + fullscreen lightbox
  const [mediaMode, setMediaMode] = useState<'trailer' | 'screenshot'>('trailer');
  const [activeTrailerIdx, setActiveTrailerIdx] = useState(0);
  const [activeShotIdx, setActiveShotIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const heroBannerImgRef = useRef<HTMLDivElement | null>(null);
  const fpsSectionRef = useRef<HTMLDivElement | null>(null);

  // Detail interactive drawers / tools
  const [editionsOpen, setEditionsOpen] = useState(false);
  const [shareEmbedOpen, setShareEmbedOpen] = useState(false);
  const [embedPreviewMode, setEmbedPreviewMode] = useState<'none' | 'canirunit' | 'fps'>('none');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyFailedId, setCopyFailedId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [backlogNotice, setBacklogNotice] = useState<string | null>(null);

  // Firestore community reviews & persistent helpful votes
  const [reviews, setReviews] = useState<GameReviewItem[]>([]);
  const [reviewVotes, setReviewVotes] = useState<GameReviewVoteItem[]>([]);
  const [votingReviewId, setVotingReviewId] = useState<string | null>(null);
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [draftRating, setDraftRating] = useState<number>(5);
  const [draftComment, setDraftComment] = useState<string>('');
  const [draftReportedFps, setDraftReportedFps] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const gotyMeta = getGotyMeta(game);

  useEffect(() => {
    setFocusedGameId(game.id);
    setShowStickyBar(false);
    const wantsFpsTab =
      typeof window !== 'undefined' &&
      (window.location.search.includes('tab=fps') || window.location.hash.includes('tab=fps'));
    if (wantsFpsTab) {
      window.setTimeout(() => {
        fpsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 280);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setHeroBannerErr(false);
    setLogoOverlayErr(false);
    setLightboxOpen(false);
    setEditionsOpen(false);
    setShareEmbedOpen(false);
    setEmbedPreviewMode('none');
    setBacklogNotice(null);
    setReviewNotice(null);
    setReviewsError(null);
    return () => {
      setFocusedGameId(null);
    };
  }, [game.id, setFocusedGameId]);

  useEffect(() => {
    if (!gotyMeta || typeof document === 'undefined') return;
    const root = document.documentElement;
    const prev1 = root.style.getPropertyValue('--gp-accent-1');
    const prev2 = root.style.getPropertyValue('--gp-accent-2');
    const prevGlow = root.style.getPropertyValue('--gp-accent-glow');

    root.style.setProperty('--gp-accent-1', '#F59E0B');
    root.style.setProperty('--gp-accent-2', '#FFD700');
    root.style.setProperty('--gp-accent-glow', 'rgba(245, 158, 11, 0.44)');

    return () => {
      if (prev1) root.style.setProperty('--gp-accent-1', prev1);
      else root.style.removeProperty('--gp-accent-1');
      if (prev2) root.style.setProperty('--gp-accent-2', prev2);
      else root.style.removeProperty('--gp-accent-2');
      if (prevGlow) root.style.setProperty('--gp-accent-glow', prevGlow);
      else root.style.removeProperty('--gp-accent-glow');
    };
  }, [gotyMeta]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!shareEmbedOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareEmbedOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shareEmbedOpen]);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyBar(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setActiveTrailerIdx(0);
    setActiveShotIdx(0);

    if (!game.steamAppId || !cacheKey) {
      setDetails(null);
      setLoadingDetails(false);
      setMediaMode(game.youtubeTrailerId ? 'trailer' : 'screenshot');
      return;
    }

    const cached = steamPreviewMemoryCache.get(cacheKey);
    if (cached && cached.minimumSpecs !== undefined && cached.trailers !== undefined) {
      setDetails(cached);
      setLoadingDetails(false);
      setMediaMode(cached.trailers.length > 0 ? 'trailer' : 'screenshot');
      return;
    }

    let cancelled = false;
    setLoadingDetails(true);
    void fetchSteamGamePreview(game.steamAppId, currency).then((payload) => {
      if (cancelled) return;
      if (!payload) {
        setLoadingDetails(false);
        return;
      }
      setDetails(payload);
      setLoadingDetails(false);
      setMediaMode(
        payload.trailers && payload.trailers.length > 0
          ? 'trailer'
          : game.youtubeTrailerId
            ? 'trailer'
            : 'screenshot'
      );
    });

    return () => {
      cancelled = true;
    };
  }, [game.id, game.steamAppId, game.youtubeTrailerId, cacheKey, currency]);

  useEffect(() => {
    if (!authReady) return;
    setLoadingReviews(true);
    setReviewsError(null);
    const reviewsPath = 'gameReviews';
    const q = query(
      collection(db, reviewsPath),
      where('gameId', '==', game.id),
      where('rating', '>=', 1),
      where('rating', '<=', 5),
      limit(50)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: GameReviewItem[] = snapshot.docs
          .map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              gameId: String(d.gameId || game.id),
              authorUid: String(d.authorUid || ''),
              authorName: String(d.authorName || 'PC Gamer'),
              authorPhotoUrl: String(d.authorPhotoUrl || ''),
              authorFrameId: typeof d.authorFrameId === 'string' ? d.authorFrameId : undefined,
              rating: Number(d.rating || 5),
              comment: String(d.comment || ''),
              rigGpu: typeof d.rigGpu === 'string' ? d.rigGpu : '',
              rigResolution: typeof d.rigResolution === 'string' ? d.rigResolution : '',
              reportedFps: typeof d.reportedFps === 'string' ? d.reportedFps : '',
              createdAt: (d.createdAt as Timestamp | null) || null,
              updatedAt: (d.updatedAt as Timestamp | null) || null,
            };
          })
          .sort((a, b) => {
            const at = a.updatedAt?.toMillis?.() ?? a.createdAt?.toMillis?.() ?? 0;
            const bt = b.updatedAt?.toMillis?.() ?? b.createdAt?.toMillis?.() ?? 0;
            return bt - at;
          });
        setReviews(items);
        setReviewsError(null);
        setLoadingReviews(false);
      },
      (err) => {
        setLoadingReviews(false);
        setReviewsError('Unable to load community reviews right now.');
        reportFirestoreError(err, OperationType.LIST, reviewsPath);
      }
    );

    return unsubscribe;
  }, [authReady, game.id]);

  // Real-time Firestore listener for helpful votes on this game's reviews
  useEffect(() => {
    if (!authReady) return;
    const votesPath = 'gameReviewVotes';
    const q = query(
      collection(db, votesPath),
      where('gameId', '==', game.id),
      where('voteType', '==', 'helpful'),
      limit(200)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: GameReviewVoteItem[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            reviewId: String(d.reviewId || ''),
            gameId: String(d.gameId || game.id),
            authorUid: String(d.authorUid || ''),
            voteType: 'helpful',
          };
        });
        setReviewVotes(items);
      },
      (err) => {
        reportFirestoreError(err, OperationType.LIST, votesPath);
      }
    );

    return unsubscribe;
  }, [authReady, game.id]);

  const voteStatsByReviewId = useMemo(() => {
    const map: Record<string, { count: number; userVoted: boolean }> = {};
    for (const v of reviewVotes) {
      if (!map[v.reviewId]) {
        map[v.reviewId] = { count: 0, userVoted: false };
      }
      map[v.reviewId].count += 1;
      if (user && v.authorUid === user.uid) {
        map[v.reviewId].userVoted = true;
      }
    }
    return map;
  }, [reviewVotes, user]);

  const userExistingReview = useMemo(
    () => (user ? reviews.find((r) => r.authorUid === user.uid) || null : null),
    [reviews, user]
  );

  useEffect(() => {
    if (userExistingReview) {
      setDraftRating(userExistingReview.rating);
      setDraftComment(userExistingReview.comment);
      setDraftReportedFps(userExistingReview.reportedFps || '');
    } else {
      setDraftRating(5);
      setDraftComment('');
      setDraftReportedFps('');
    }
  }, [userExistingReview]);

  const communityRatingAvg = useMemo(() => {
    if (reviews.length === 0) return null;
    const sum = reviews.reduce((acc, item) => acc + item.rating, 0);
    return sum / reviews.length;
  }, [reviews]);

  const trailers = details?.trailers || [];
  const youtubeTrailerActive = Boolean(
    mediaMode === 'trailer' && !trailers[activeTrailerIdx] && game.youtubeTrailerId
  );

  useEffect(() => {
    setTrailerDucking('gamedetail-yt', youtubeTrailerActive);
    return () => {
      setTrailerDucking('gamedetail-yt', false);
    };
  }, [youtubeTrailerActive]);

  const screenshots = useMemo(() => {
    const steamShots = details?.screenshots || [];
    if (steamShots.length > 0) return steamShots;
    return [officialCover, ...game.fallbackImages].filter(Boolean).slice(0, 5);
  }, [details?.screenshots, officialCover, game.fallbackImages]);

  const minSpecs: PcSpecRow[] =
    details?.minimumSpecs && details.minimumSpecs.length > 0
      ? details.minimumSpecs
      : game.fallbackMinSpecs || [];

  const recSpecs: PcSpecRow[] =
    details?.recommendedSpecs && details.recommendedSpecs.length > 0
      ? details.recommendedSpecs
      : game.fallbackRecSpecs || [];

  const activeTags = useMemo(() => {
    return Array.from(
      new Set([
        ...(details?.genres || []),
        ...(details?.categories || []),
        ...game.tags,
      ])
    ).slice(0, 6);
  }, [details?.genres, details?.categories, game.tags]);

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

  const subs = useMemo(
    () => getGameSubscriptions(game, liveEpicFreeTitles),
    [game, liveEpicFreeTitles]
  );

  const redFlags = useMemo(
    () => getGameRedFlags(game, studio.id, details?.categories || []),
    [game, studio.id, details?.categories]
  );

  const timeMood = useMemo(() => getGameTimeAndMood(game), [game]);

  const livePerfTag = useMemo(
    () => estimateGamePerformanceTag(pcRig, game, minSpecs, recSpecs),
    [pcRig, game, minSpecs, recSpecs]
  );

  const fpsCheatsheet = useMemo(() => getBestFpsSettingsCheatsheet(game), [game]);
  const upscalerTags = useMemo(() => getUpscalerSupportTags(game), [game]);
  const techMatrix = useMemo(() => getGameTechMatrix(game, studio.id), [game, studio.id]);
  const portHealth = useMemo(() => getGamePortHealth(game, studio.id), [game, studio.id]);
  const modsAndFixes = useMemo(() => getGameModsAndFixes(game, studio.id), [game, studio.id]);
  const editionsList = useMemo(() => getGameEditionsComparison(game), [game]);
  const installSizeGb = useMemo(
    () => estimateGameSizeGb(game, minSpecs, recSpecs),
    [game, minSpecs, recSpecs]
  );
  const downloadEta = formatDownloadTime(installSizeGb, internetMbps);
  const priceHistory = useMemo(() => {
    const steamLink = game.links.find((l) => l.label === 'Steam') || game.links[0];
    const fallbackPrice = details?.priceInfo?.price || steamLink?.price || 'Store Price';
    const isFreeTitle = /^free/i.test(fallbackPrice);
    return getPriceHistoryAndVerdict(
      game.title,
      isFreeTitle ? 0 : details?.historicalLow?.currentBestUsd ?? undefined,
      undefined,
      details?.historicalLow?.cheapestPriceEverUsd ?? null,
      details?.priceInfo?.discountPercent || 0,
      fallbackPrice
    );
  }, [game.title, game.links, details?.priceInfo, details?.historicalLow]);

  const handleCopyText = async (id: string, text: string) => {
    const ok = await copyTextReliable(text);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    if (ok) {
      setCopyFailedId(null);
      setCopiedId(id);
    } else {
      setCopiedId(null);
      setCopyFailedId(id);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
      setCopyFailedId((prev) => (prev === id ? null : prev));
      copyTimerRef.current = null;
    }, 2400);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      setReviewNotice('Please sign in with a verified Google account to submit a review.');
      return;
    }

    const trimmed = draftComment.trim();
    if (trimmed.length < 3 || trimmed.length > 1000) {
      setReviewNotice('Review must be between 3 and 1,000 characters.');
      return;
    }

    const safeGameId = game.id.trim().slice(0, 80);
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(safeGameId)) {
      setReviewNotice('Reviews are unavailable for this game identifier.');
      return;
    }

    const reviewId = `${safeGameId}_${user.uid}`;
    const displayName =
      (user.displayName || user.email?.split('@')[0] || 'PC Gamer').trim().slice(0, 60) ||
      'PC Gamer';
    const rawAvatar = selectedAvatar?.portraitUrl?.trim() || '';
    const rawGooglePhoto = user.photoURL?.trim() || '';
    const candidatePhoto = rawAvatar || rawGooglePhoto;
    const isAllowedPhoto =
      candidatePhoto.length <= 500 &&
      (candidatePhoto.startsWith('https://') ||
        candidatePhoto.startsWith('/api/thumb?url=https%3A%2F%2F') ||
        /^\/assets\/avatars\/[a-zA-Z0-9_-]+\.(png|jpg|jpeg|webp)$/.test(candidatePhoto));
    const photoUrl = isAllowedPhoto ? candidatePhoto : '';

    const effRig = getEffectiveRigHardware(pcRig);
    const rigComplete = isPcRigComplete(pcRig);
    const handheldPrefix =
      effRig.handheld !== 'desktop' ? `${HANDHELD_PRESETS[effRig.handheld].shortLabel} · ` : '';
    const rigGpu = rigComplete ? `${handheldPrefix}${effRig.gpuText}`.slice(0, 80) : '';
    const rigResolution = rigComplete ? effRig.resolution : '';
    const reportedFps = draftReportedFps.trim().slice(0, 40);

    setSubmittingReview(true);
    setReviewNotice(null);

    try {
      const reviewRef = doc(db, 'gameReviews', reviewId);
      const rigFields: Record<string, string> = {};
      if (rigGpu) rigFields.rigGpu = rigGpu;
      if (rigResolution) rigFields.rigResolution = rigResolution;
      if (reportedFps) rigFields.reportedFps = reportedFps;

      if (userExistingReview) {
        await updateDoc(reviewRef, {
          authorName: displayName,
          authorPhotoUrl: photoUrl,
          authorFrameId: selectedFrameId,
          rating: Math.round(Math.min(5, Math.max(1, draftRating))),
          comment: trimmed,
          ...rigFields,
          updatedAt: serverTimestamp(),
        });
        setReviewNotice('Your review has been updated.');
      } else {
        await setDoc(reviewRef, {
          gameId: safeGameId,
          authorUid: user.uid,
          authorName: displayName,
          authorPhotoUrl: photoUrl,
          authorFrameId: selectedFrameId,
          rating: Math.round(Math.min(5, Math.max(1, draftRating))),
          comment: trimmed,
          ...rigFields,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setReviewNotice('Your review has been published.');
      }
      void refreshProgressionStats();
    } catch (error) {
      setReviewNotice('Could not save your review right now. Please try again.');
      reportFirestoreError(
        error,
        userExistingReview ? OperationType.UPDATE : OperationType.CREATE,
        `gameReviews/${reviewId}`
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = async (review: GameReviewItem) => {
    if (!user) return;
    if (!isOwner && review.authorUid !== user.uid) return;

    setDeletingReviewId(review.id);
    setReviewNotice(null);
    try {
      await deleteDoc(doc(db, 'gameReviews', review.id));
      setReviewNotice('Review removed.');
      void refreshProgressionStats();
    } catch (error) {
      setReviewNotice('Could not remove review. Please try again.');
      reportFirestoreError(error, OperationType.DELETE, `gameReviews/${review.id}`);
    } finally {
      setDeletingReviewId(null);
    }
  };

  const handleToggleHelpfulVote = async (review: GameReviewItem) => {
    if (!user || !user.emailVerified) {
      setReviewNotice('Sign in with a verified Google account to mark reviews helpful.');
      return;
    }

    const safeGameId = game.id.trim().slice(0, 80);
    if (!/^[a-zA-Z0-9_-]{1,80}$/.test(safeGameId)) return;

    const voteId = `${review.id}_${user.uid}`;
    if (voteId.length > 192) return;

    const alreadyVoted = Boolean(voteStatsByReviewId[review.id]?.userVoted);
    setVotingReviewId(review.id);

    try {
      const voteRef = doc(db, 'gameReviewVotes', voteId);
      if (alreadyVoted) {
        await deleteDoc(voteRef);
      } else {
        await setDoc(voteRef, {
          reviewId: review.id,
          gameId: safeGameId,
          authorUid: user.uid,
          voteType: 'helpful',
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      setReviewNotice('Could not update helpful vote right now.');
      reportFirestoreError(
        error,
        alreadyVoted ? OperationType.DELETE : OperationType.CREATE,
        `gameReviewVotes/${voteId}`
      );
    } finally {
      setVotingReviewId(null);
    }
  };

  const steamRatingLabel = details?.reviewDesc || game.reviewFallback;
  const steamPositivePct = details?.positivePercent;
  const steamReviewCount = details?.totalReviews || 0;
  const releaseDateText = details?.releaseDate || game.releaseDateFallback;
  const primaryStoreLink = game.links.find((l) => l.label === 'Steam') || game.links[0] || null;
  const stickyPriceLabel =
    details?.priceInfo?.price ||
    (primaryStoreLink ? formatFallbackStorePrice(primaryStoreLink.price, currency) : '');

  return (
    <section aria-label={`${game.title} details`} className="mx-auto max-w-[1280px] px-3 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
      {/* Floating Sticky Action Bar (appears after scrolling past hero) */}
      {showStickyBar && (
        <div
          role="region"
          aria-label="Quick game actions"
          className="fixed top-[53px] sm:top-[61px] inset-x-0 z-30 fluent-acrylic-elevated border-b border-purple-400/25 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.65)] animate-fade-in"
        >
          <div className="mx-auto max-w-[1280px] px-3 sm:px-6 h-12 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={officialCover}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="w-10 h-6 rounded object-cover border border-white/15 shrink-0 hidden sm:block"
              />
              <span
                className={`font-display text-xs sm:text-sm font-bold truncate ${
                  gotyMeta ? 'gp-gold-text' : 'text-slate-900 dark:text-white'
                }`}
              >
                {game.title}
              </span>
              {gotyMeta && (
                <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact className="hidden sm:inline-flex" />
              )}
              {livePerfTag && (
                <PerfMeterBadge tag={livePerfTag} size="xs" className="hidden md:inline-flex shrink-0" />
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {stickyPriceLabel && (
                <span className="font-mono tabular-nums text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                  {stickyPriceLabel}
                </span>
              )}
              <button
                type="button"
                onClick={async (e) => {
                  const triggerEl = e.currentTarget;
                  const nextStatus = backlogStatus === 'wishlist' ? null : 'wishlist';
                  setBacklogNotice(null);
                  const res = await setGameBacklogStatus(game.id, game.title, nextStatus);
                  if (res.notice) setBacklogNotice(res.notice);
                  if (nextStatus === 'wishlist' && !res.notice) {
                    dispatchWishlistFly(triggerEl, officialCover);
                    playSuccessChime();
                  }
                }}
                aria-label={backlogStatus === 'wishlist' ? `Remove ${game.title} from wishlist` : `Wishlist ${game.title}`}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  backlogStatus === 'wishlist'
                    ? 'bg-[#7C3AED] text-white'
                    : 'border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] text-slate-800 dark:text-slate-100 hover:bg-[#7C3AED] hover:text-white'
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${backlogStatus === 'wishlist' ? 'fill-white' : ''}`} />
                <span className="hidden sm:inline">
                  {backlogStatus === 'wishlist' ? 'Wishlisted' : 'Wishlist'}
                </span>
              </button>
              {primaryStoreLink && (
                <a
                  href={primaryStoreLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:from-[#8B5CF6] hover:to-[#7C3AED] px-3 py-1.5 text-xs font-semibold text-white shadow transition-all whitespace-nowrap"
                >
                  <span>{primaryStoreLink.label}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Back Button & Breadcrumb Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-300 dark:border-purple-400/35 bg-white dark:bg-[#1B1729] hover:bg-[#7C3AED] hover:border-[#7C3AED] dark:hover:border-[#A855F7] hover:text-white px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white transition-all whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C084FC]"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          {backLabel || 'Back to Games & Developer Library'}
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          {game.steamAppId && (
            <>
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-300">
                Steam ID {game.steamAppId}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="text-[#6D28D9] dark:text-[#C084FC] font-semibold">{studio.name}</span>
          <span aria-hidden="true">·</span>
          <span>{game.category}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{releaseDateText}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <HardDrive className="w-3.5 h-3.5 text-sky-500" />
            {installSizeGb} GB ({downloadEta})
          </span>
          <button
            type="button"
            onClick={() => setShareEmbedOpen(true)}
            className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/10 hover:bg-[#7C3AED] hover:text-white px-2.5 py-1 text-xs font-semibold text-[#6D28D9] dark:text-purple-200 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share &amp; Embed
          </button>
          <button
            type="button"
            onClick={() => requestRemoveGame(game, studio, onBack)}
            aria-label={`Remove ${game.title}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/35 dark:border-red-400/25 bg-red-500/10 hover:bg-red-600 hover:text-white hover:border-red-600 px-2.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </button>
        </div>
      </div>

      {/* Official Non-AI Panoramic Character & Title Artwork Banner with Pointer Parallax */}
      <div
        onMouseMove={(e) => {
          const wrap = heroBannerImgRef.current;
          if (!wrap) return;
          const rect = e.currentTarget.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const dx = ((e.clientX - rect.left) / rect.width - 0.5) * -16;
          const dy = ((e.clientY - rect.top) / rect.height - 0.5) * -10;
          wrap.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(1.045)`;
        }}
        onMouseLeave={() => {
          if (heroBannerImgRef.current) {
            heroBannerImgRef.current.style.transform = 'translate3d(0px, 0px, 0) scale(1)';
          }
        }}
        className={`relative rounded-2xl overflow-hidden bg-[#0D0B14] aspect-[21/7] min-h-[160px] sm:min-h-[220px] shadow-lg ${
          gotyMeta ? 'gp-goty-hero-banner' : 'border border-slate-200 dark:border-purple-400/25'
        }`}
      >
        <div
          ref={heroBannerImgRef}
          className="w-full h-full transition-transform duration-300 ease-out will-change-transform"
        >
          <img
            src={heroBannerErr ? officialCover : officialHeroBanner}
            alt={`${game.title} official character & world art`}
            referrerPolicy="no-referrer"
            onError={() => {
              if (!heroBannerErr) setHeroBannerErr(true);
            }}
            className="animate-soft-reveal w-full h-full object-cover object-center"
          />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0C0B12]/90 via-[#0C0B12]/40 to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C0B12]/80 via-transparent to-transparent" />
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-end p-4 sm:p-7 gap-2.5">
          <div className="flex flex-wrap items-end gap-3 sm:gap-4">
            {officialLogoOverlay && !logoOverlayErr ? (
              <img
                src={officialLogoOverlay}
                alt={game.title}
                referrerPolicy="no-referrer"
                onError={() => setLogoOverlayErr(true)}
                className="max-h-14 sm:max-h-20 w-auto max-w-[240px] sm:max-w-[340px] object-contain drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)]"
              />
            ) : (
              <div
                className={`font-display text-xl sm:text-3xl font-bold drop-shadow ${
                  gotyMeta ? 'gp-gold-text' : 'text-white'
                }`}
              >
                {game.title}
              </div>
            )}
            {gotyMeta && <GotyHeroCrest year={gotyMeta.year} award={gotyMeta.award} className="mb-1" />}
          </div>
        </div>
      </div>

      {/* Main Hero Grid: Left Trailer/Screenshots Theater + Right Ratings & Storefront Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left 7 Columns: Video Trailer Player & Screenshots Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="fluent-acrylic purple-glow-panel rounded-2xl overflow-hidden">
            {/* Mode Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-purple-300/[0.12] bg-slate-100/90 dark:bg-[#14111F]">
              <div className="flex items-center gap-1 rounded-lg bg-slate-200/80 dark:bg-white/[0.04] p-1 border border-slate-300/70 dark:border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setMediaMode('trailer')}
                  disabled={trailers.length === 0 && !game.youtubeTrailerId}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                    mediaMode === 'trailer'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Trailers &amp; Videos ({trailers.length || (game.youtubeTrailerId ? 1 : 0)})
                </button>
                <button
                  type="button"
                  onClick={() => setMediaMode('screenshot')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    mediaMode === 'screenshot'
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.05]'
                  }`}
                >
                  <Images className="w-3.5 h-3.5" />
                  Screenshots ({screenshots.length})
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {mediaMode === 'trailer' && trailers[activeTrailerIdx] ? (
                  <span className="text-xs text-slate-600 dark:text-slate-300 truncate max-w-[220px]">
                    {trailers[activeTrailerIdx].name}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-purple-300/25 bg-white dark:bg-white/[0.06] hover:bg-[#7C3AED] hover:text-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    Expand
                  </button>
                )}
              </div>
            </div>

            {/* 16:9 Active Video or Screenshot Stage */}
            <div className="relative aspect-[16/9] w-full bg-[#09080E]">
              {loadingDetails ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-xs text-slate-400 animate-pulse">
                  <Film className="w-7 h-7 text-[#C084FC]/70" />
                  <span>Loading official trailers &amp; screenshots...</span>
                </div>
              ) : mediaMode === 'trailer' && trailers[activeTrailerIdx] ? (
                <TrailerVideoPlayer
                  trailer={trailers[activeTrailerIdx]}
                  fallbackPoster={officialCover}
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
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label={`Open fullscreen gallery for ${game.title}`}
                  className="group/shot relative w-full h-full block cursor-zoom-in focus-visible:outline-2 focus-visible:outline-[#C084FC]"
                >
                  <img
                    src={screenshots[activeShotIdx] || officialCover}
                    alt={`${game.title} view ${activeShotIdx + 1}`}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (img.dataset.fbApplied) return;
                      img.dataset.fbApplied = '1';
                      const fb =
                        game.fallbackImages.length > 0
                          ? game.fallbackImages[activeShotIdx % game.fallbackImages.length]
                          : officialCover;
                      if (fb) img.src = fb;
                    }}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover/shot:scale-[1.02]"
                  />
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-black/75 border border-white/20 px-2.5 py-1 text-[11px] font-medium text-white opacity-85 group-hover/shot:opacity-100 transition-opacity">
                    <Maximize2 className="w-3 h-3" />
                    Fullscreen Gallery
                  </span>
                </button>
              )}
            </div>

            {/* Selector Thumbnails Strip */}
            <div className="p-3 bg-slate-100/90 dark:bg-[#12101B] border-t border-slate-200 dark:border-white/[0.06] flex items-center gap-2.5 overflow-x-auto">
              {mediaMode === 'trailer' && trailers.length > 0 ? (
                trailers.map((t, idx) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTrailerIdx(idx)}
                    className={`relative shrink-0 w-36 aspect-[16/9] rounded-lg overflow-hidden border transition-all text-left ${
                      activeTrailerIdx === idx
                        ? 'border-purple-500 dark:border-purple-400 ring-2 ring-purple-500/40 dark:ring-purple-400/50'
                        : 'border-slate-300 dark:border-white/10 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={t.thumbnail || officialCover}
                      alt={t.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex items-end p-1.5">
                      <span className="text-[10px] font-medium text-white line-clamp-1">
                        {t.name}
                      </span>
                    </div>
                  </button>
                ))
              ) : (
                screenshots.map((shot, idx) => (
                  <button
                    key={`${shot}-${idx}`}
                    type="button"
                    onClick={() => {
                      setMediaMode('screenshot');
                      setActiveShotIdx(idx);
                    }}
                    className={`relative shrink-0 w-32 aspect-[16/9] rounded-lg overflow-hidden border transition-all ${
                      mediaMode === 'screenshot' && activeShotIdx === idx
                        ? 'border-purple-500 dark:border-purple-400 ring-2 ring-purple-500/40 dark:ring-purple-400/50'
                        : 'border-slate-300 dark:border-white/10 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={shot}
                      alt={`${game.title} screenshot ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.dataset.fbApplied) return;
                        img.dataset.fbApplied = '1';
                        const fb =
                          game.fallbackImages.length > 0
                            ? game.fallbackImages[idx % game.fallbackImages.length]
                            : officialCover;
                        if (fb) img.src = fb;
                      }}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))
              )}
            </div>
          </div>

          {/* About This Game */}
          <div className="fluent-acrylic rounded-2xl p-6 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">About {game.title}</h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Typical Playtime: {timeMood.hoursLabel}
              </span>
            </div>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {details?.fullDescription || game.summary}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span>Categories &amp; Features:</span>
              {activeTags.map((tag, idx) => (
                <React.Fragment key={tag}>
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span className="text-purple-700 dark:text-purple-200 font-medium">{tag}</span>
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Technical Feature Matrix Strip */}
          <div className="fluent-acrylic rounded-2xl p-5 space-y-3 border border-slate-200 dark:border-purple-300/15">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                PC Technical Feature Matrix
              </h3>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Display, Input &amp; Handheld Verification
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {techMatrix.map((item) => (
                <div
                  key={item.key}
                  title={item.detail}
                  className={`rounded-xl border px-3 py-2 space-y-0.5 ${
                    item.supported
                      ? 'border-emerald-500/30 bg-emerald-500/10'
                      : 'border-amber-500/30 bg-amber-500/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-900 dark:text-white">
                    <span className="truncate">{item.label}</span>
                    {item.supported ? (
                      <Check className="w-3 h-3 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                    )}
                  </div>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 60-Second Before You Buy Summary Card */}
          <BeforeYouBuyCard
            gameTitle={game.title}
            pcRig={pcRig}
            perfTag={livePerfTag}
            portHealth={portHealth}
            hoursLabel={timeMood.hoursLabel}
            redFlags={redFlags}
            subs={subs}
            priceHistory={priceHistory}
            currency={currency}
            isSimulatingRig={isSimulatingRig}
            onOpenRigModal={() => setRigModalOpen(true)}
          />

          {/* Is the PC Port Fixed Yet? Port Health Tracker */}
          <PortHealthBadge info={portHealth} />

          {/* PC Edition Notes & Red Flags */}
          {redFlags.length > 0 && (
            <div className="fluent-acrylic rounded-2xl p-5 space-y-3 border border-amber-500/25">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                PC Edition Heads-Up &amp; Launcher / DRM Notes
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {redFlags.map((flag) => (
                  <div
                    key={flag.id}
                    className={`rounded-xl border p-3 space-y-1 ${
                      flag.severity === 'high'
                        ? 'border-rose-500/35 bg-rose-500/10'
                        : 'border-amber-500/30 bg-amber-500/10'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        flag.severity === 'high'
                          ? 'text-rose-700 dark:text-rose-200'
                          : 'text-amber-800 dark:text-amber-200'
                      }`}
                    >
                      {flag.label}
                    </div>
                    <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                      {flag.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right 5 Columns: Contiguous Ratings & Store Purchase Module */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
          <div className="fluent-acrylic purple-glow-panel rounded-2xl overflow-hidden">
            <div className="relative aspect-[16/9] w-full bg-[#0E0D13] border-b border-slate-200 dark:border-white/[0.08]">
              <img
                src={officialCover}
                alt={game.title}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fbApplied) return;
                  img.dataset.fbApplied = '1';
                  const fb = game.fallbackImages[0];
                  if (fb) img.src = fb;
                }}
                className="w-full h-full object-cover"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 dark:from-[#161322] via-transparent to-transparent" />
              {game.platformBadge && (
                <div className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 rounded-md border border-sky-400/45 bg-[#0D1426]/90 px-2.5 py-1 text-xs font-semibold text-sky-200 shadow-lg">
                  <Gamepad2 className="w-4 h-4 text-sky-400 shrink-0" />
                  {game.platformBadge}
                </div>
              )}
            </div>

            <div className="p-6 space-y-5">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
                  {game.title}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Developer:{' '}
                    <span className="text-slate-800 dark:text-slate-200 font-medium">
                      {details?.developers?.join(', ') || studio.name}
                    </span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Released: <span className="text-slate-800 dark:text-slate-200 font-medium">{releaseDateText}</span>
                  </span>
                </div>
              </div>

              {editorPick && (
                <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                    <MessageSquareQuote className="w-3.5 h-3.5 shrink-0" />
                    <span>Editor&apos;s Pick</span>
                  </div>
                  <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                    {editorPick.note}
                  </p>
                </div>
              )}

              {/* Quick Gamer Tools: 5-Status Personal Backlog & Compare up to 4 Games */}
              <div className="space-y-2 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.03] p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="inline-flex items-center gap-1 px-1 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      <Bookmark className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                      List:
                    </span>
                    {(['up_next', 'playing', 'wishlist', 'played', 'dropped'] as BacklogStatus[]).map(
                      (statusOption) => {
                        const active = backlogStatus === statusOption;
                        const label =
                          statusOption === 'up_next'
                            ? 'Up Next'
                            : statusOption === 'playing'
                              ? 'Playing'
                              : statusOption === 'wishlist'
                                ? 'Wishlist'
                                : statusOption === 'played'
                                  ? 'Played'
                                  : 'Dropped';
                        return (
                          <button
                            key={statusOption}
                            type="button"
                            onClick={async (e) => {
                              const triggerEl = e.currentTarget;
                              const nextStatus = active ? null : statusOption;
                              setBacklogNotice(null);
                              const res = await setGameBacklogStatus(
                                game.id,
                                game.title,
                                nextStatus
                              );
                              if (res.notice) setBacklogNotice(res.notice);
                              if (nextStatus && !res.notice) {
                                dispatchWishlistFly(triggerEl, officialCover);
                                playSuccessChime();
                              }
                            }}
                            className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors ${
                              active
                                ? 'bg-[#7C3AED] text-white'
                                : 'bg-white dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-purple-100 dark:hover:bg-purple-500/20'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      }
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const res = toggleCompareGame(game.id);
                      if (res.added && compareIds.length >= 1) {
                        setCompareDrawerOpen(true);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      isCompared
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-300 dark:border-purple-300/25 bg-white dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 hover:bg-[#7C3AED] hover:text-white'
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
                {backlogNotice && (
                  <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 px-1">
                    {backlogNotice}
                  </p>
                )}
              </div>

              {/* Live Rig FPS Estimate (when saved) */}
              {livePerfTag && (
                <div className="rounded-xl border border-purple-400/30 bg-purple-500/10 px-3.5 py-2.5 space-y-1 text-xs">
                  <PerfMeterBadge tag={livePerfTag} size="md" />
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 pl-0.5">
                    {livePerfTag.detail}
                  </div>
                </div>
              )}

              {/* Ratings Comparison: GAMER's PARADISE vs Steam & Critic Scores */}
              <div className="rounded-xl border border-purple-400/25 dark:border-purple-300/20 bg-slate-50/95 dark:bg-[#12101C]/90 p-4 space-y-3.5">
                <div className="text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                  Ratings Across Platforms
                </div>

                {/* Rating 1: GAMER's PARADISE Website Rating */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/[0.06]">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">GAMER&apos;s PARADISE Rating</div>
                    <div className="mt-1 flex items-center gap-2">
                      {communityRatingAvg !== null ? (
                        <>
                          <StarRatingDisplay value={communityRatingAvg} size="sm" />
                          <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                            {communityRatingAvg.toFixed(1)} / 5.0
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-slate-600 dark:text-slate-300">No community ratings yet</span>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}
                  </span>
                </div>

                {/* Rating 2: Steam Community Rating */}
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/[0.06]">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Steam Player Rating</div>
                    <div className="mt-0.5 text-sm font-semibold text-sky-700 dark:text-sky-300">
                      {steamRatingLabel}
                      {steamPositivePct !== null && (
                        <span className="ml-2 font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                          ({steamPositivePct}% positive)
                        </span>
                      )}
                    </div>
                  </div>
                  {steamReviewCount > 0 && (
                    <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {steamReviewCount.toLocaleString()} reviews
                    </span>
                  )}
                </div>

                {/* Rating 3: External / Metacritic Score */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">Critic / Platform Score</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      <Award className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                      {details?.metacriticScore ? (
                        <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                          {details.metacriticScore} / 100 Metacritic
                        </span>
                      ) : (
                        <span>{game.externalScoreFallback || 'Verified Official Store Listing'}</span>
                      )}
                    </div>
                  </div>
                  {details?.metacriticUrl && (
                    <a
                      href={details.metacriticUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-purple-700 dark:text-purple-300 hover:text-purple-900 dark:hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      View
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Subscription & Historical Low Deal Intelligence */}
              {(subs.length > 0 || details?.historicalLow) && (
                <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/75 dark:bg-white/[0.03] p-3.5 space-y-2 text-xs">
                  {subs.map((sub) => (
                    <div key={sub.service} className="flex items-start gap-2">
                      <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-semibold text-sky-700 dark:text-sky-300">
                          Included in {sub.service}:{' '}
                        </span>
                        <span className="text-slate-600 dark:text-slate-300">{sub.note}</span>
                      </div>
                    </div>
                  ))}
                  {details?.historicalLow && details.historicalLow.cheapestPriceEverUsd !== null && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-white/[0.06] font-mono tabular-nums">
                      <span
                        className={
                          details.historicalLow.isHistoricalLow
                            ? 'font-bold text-amber-600 dark:text-amber-300'
                            : 'text-slate-600 dark:text-slate-300'
                        }
                      >
                        {details.historicalLow.isHistoricalLow
                          ? '★ Matching All-Time Low!'
                          : details.historicalLow.nearHistoricalLow
                            ? 'Near Historical Low'
                            : 'Routine Sale'}
                      </span>
                      <span className="text-slate-700 dark:text-slate-200">
                        Record Low:{' '}
                        {formatUsdInCurrency(details.historicalLow.cheapestPriceEverUsd, currency)}
                        {details.historicalLow.cheapestDate
                          ? ` (${details.historicalLow.cheapestDate})`
                          : ''}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* 12-Month Price History Sparkline & Buy vs Wait Verdict */}
              <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/75 dark:bg-white/[0.03] p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-white">
                    <TrendingDown className="w-3.5 h-3.5 text-emerald-500" />
                    12-Month Price Verdict
                  </span>
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      priceHistory.verdict === 'buy_now' || priceHistory.verdict === 'free'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {priceHistory.headline}
                  </span>
                </div>
                {priceHistory.verdict !== 'free' && (
                  <div className="flex items-center gap-3">
                    <svg
                      viewBox="0 0 180 42"
                      className="w-36 h-9 shrink-0 overflow-visible"
                      aria-label="12 month price sparkline"
                    >
                      {(() => {
                        const pts = priceHistory.points;
                        const maxP = Math.max(...pts.map((p) => p.priceUsd), 1);
                        const minP = Math.min(...pts.map((p) => p.priceUsd));
                        const span = Math.max(maxP - minP, 0.5);
                        const coords = pts.map((pt, i) => {
                          const x = 4 + (i / Math.max(pts.length - 1, 1)) * 172;
                          const y = 36 - ((pt.priceUsd - minP) / span) * 28;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        });
                        const lastCoord = coords[coords.length - 1].split(',');
                        return (
                          <>
                            <polyline
                              fill="none"
                              stroke="var(--gp-accent-1, #7C3AED)"
                              strokeWidth="2.2"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              points={coords.join(' ')}
                            />
                            <circle
                              cx={lastCoord[0]}
                              cy={lastCoord[1]}
                              r="3.2"
                              fill="#10B981"
                            />
                          </>
                        );
                      })()}
                    </svg>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      {priceHistory.cadenceNote} Est. Low:{' '}
                      <strong className="font-mono text-slate-900 dark:text-white">
                        {formatUsdInCurrency(priceHistory.lowestUsd, currency)}
                      </strong>
                    </p>
                  </div>
                )}
              </div>

              {/* Storefront Prices & Direct Links */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span>Official Stores &amp; Live {currency} Pricing</span>
                  <button
                    type="button"
                    onClick={() => setEditionsOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
                  >
                    <Package className="w-3 h-3" />
                    {editionsOpen ? 'Hide Editions' : 'Compare Editions'}
                  </button>
                </div>

                {editionsOpen && (
                  <div className="rounded-xl border border-purple-400/30 bg-purple-500/10 p-3 space-y-2 text-xs">
                    {editionsList.map((ed) => (
                      <div
                        key={ed.name}
                        className="rounded-lg bg-white/80 dark:bg-[#13111C]/90 border border-slate-200 dark:border-white/[0.08] p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 dark:text-white">{ed.name}</span>
                          <span
                            className={`text-[10px] font-semibold ${
                              ed.includesStoryDlc || ed.name === 'Standard Edition'
                                ? 'text-emerald-600 dark:text-emerald-300'
                                : 'text-amber-600 dark:text-amber-300'
                            }`}
                          >
                            {ed.verdict}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">
                          {ed.extras.join(' · ')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5">
                  {game.links.map((link) => {
                    const p = getStoreDisplayPrice(link);
                    return (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex items-center justify-between gap-3 rounded-xl border border-purple-300/35 dark:border-purple-300/20 bg-white/80 dark:bg-white/[0.04] hover:bg-[#7C3AED] hover:text-white hover:border-[#A855F7] hover:shadow-[0_0_20px_rgba(139,92,246,0.45)] px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100 transition-all"
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Store className="w-4 h-4 shrink-0" />
                          <span>{link.label}</span>
                        </span>
                        <span className="inline-flex items-center gap-2">
                          {p.initialPrice && (
                            <span className="font-mono text-xs text-slate-400 group-hover:text-purple-200 line-through">
                              {p.initialPrice}
                            </span>
                          )}
                          <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 group-hover:text-emerald-200 dark:text-emerald-300">
                            {p.price}
                          </span>
                          {p.discountPercent > 0 && (
                            <span className="font-mono text-xs font-bold text-emerald-600 group-hover:text-emerald-200 dark:text-emerald-400">
                              -{p.discountPercent}%
                            </span>
                          )}
                          <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Minimum & Recommended PC Requirements Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[#6D28D9] dark:text-[#C084FC]">
              Hardware Compatibility
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              {game.platformBadge ? 'Platform & System Requirements' : 'Minimum & Recommended PC Requirements'}
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Windows 64-Bit specification breakdown
          </span>
        </div>

        <CanIRunItWidget
          gameTitle={game.title}
          minSpecs={minSpecs}
          recSpecs={recSpecs}
          loading={loadingDetails}
        />

        {/* Best Settings for FPS Cheatsheet + Upscaler Support */}
        <div
          id="fps-cheatsheet"
          ref={fpsSectionRef}
          className="fluent-acrylic rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC]" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Best Settings for FPS Cheatsheet
              </h3>
            </div>
            <span className="text-xs text-slate-600 dark:text-slate-300">
              {fpsCheatsheet.summary}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              Supported Upscalers &amp; Frame-Gen:
            </span>
            {upscalerTags.map((u) => (
              <span
                key={u.name}
                title={u.detail}
                className="rounded-md border border-sky-400/35 bg-sky-500/10 px-2 py-0.5 font-mono font-semibold text-sky-700 dark:text-sky-300"
              >
                {u.name}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {fpsCheatsheet.rows.map((row) => (
              <div
                key={row.setting}
                className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    {row.setting}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {row.fpsGain}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                  Set to: {row.recommended}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Visual Impact: {row.visualCost}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Essential Mods, PC Fixes & Windows Save/Config Paths */}
        <div className="fluent-acrylic rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/[0.08]">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Essential Mods, PC Fixes &amp; Save Paths
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <a
                href={modsAndFixes.nexusModsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-[#7C3AED] hover:text-white px-2.5 py-1 font-semibold transition-colors"
              >
                Nexus Mods <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={modsAndFixes.pcGamingWikiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-[#7C3AED] hover:text-white px-2.5 py-1 font-semibold transition-colors"
              >
                PCGamingWiki <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={modsAndFixes.steamDbUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.05] hover:bg-[#7C3AED] hover:text-white px-2.5 py-1 font-semibold transition-colors"
              >
                SteamDB <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {modsAndFixes.qolFixes.map((fix) => (
              <div
                key={fix.title}
                className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] p-3 space-y-1"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">{fix.title}</div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  {fix.detail}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-[#100E18] px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  <FolderOpen className="w-3 h-3 text-amber-500" />
                  Windows Save Folder
                </div>
                <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">
                  {modsAndFixes.savePath}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText('savePath', modsAndFixes.savePath)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.06] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#7C3AED] hover:text-white shrink-0"
              >
                {copiedId === 'savePath' ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-[#100E18] px-3 py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  <FolderOpen className="w-3 h-3 text-sky-500" />
                  Config / INI Path
                </div>
                <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 truncate">
                  {modsAndFixes.configPath}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText('configPath', modsAndFixes.configPath)}
                className="rounded-lg border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.06] px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#7C3AED] hover:text-white shrink-0"
              >
                {copiedId === 'configPath' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Minimum Requirements */}
          <div className="fluent-acrylic rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-white/[0.08]">
              <Cpu className="w-5 h-5 text-[#6D28D9] dark:text-[#C084FC]" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Minimum Requirements</h3>
            </div>
            {loadingDetails ? (
              <div className="space-y-2.5 animate-pulse">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-4 rounded bg-slate-200 dark:bg-white/[0.06]" />
                ))}
              </div>
            ) : minSpecs.length > 0 ? (
              <dl className="divide-y divide-slate-200 dark:divide-white/[0.06] text-sm">
                {minSpecs.map((spec, idx) => (
                  <div key={`${spec.label}-${idx}`} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">{spec.label}</dt>
                    <dd className="sm:col-span-2 text-slate-800 dark:text-slate-100">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Runs on standard Windows 10 / 11 64-bit PC hardware. Check the official store link for full hardware tables.
              </p>
            )}
          </div>

          {/* Recommended Requirements */}
          <div className="fluent-acrylic rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-white/[0.08]">
              <MonitorCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Recommended Requirements</h3>
            </div>
            {loadingDetails ? (
              <div className="space-y-2.5 animate-pulse">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-4 rounded bg-slate-200 dark:bg-white/[0.06]" />
                ))}
              </div>
            ) : recSpecs.length > 0 ? (
              <dl className="divide-y divide-slate-200 dark:divide-white/[0.06] text-sm">
                {recSpecs.map((spec, idx) => (
                  <div key={`${spec.label}-${idx}`} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 font-medium">{spec.label}</dt>
                    <dd className="sm:col-span-2 text-slate-800 dark:text-slate-100">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                64-bit Windows 11 with a dedicated GPU and SSD recommended for high-framerate 1080p/1440p gameplay.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Add a Review & Community Reviews Section */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[#6D28D9] dark:text-[#C084FC]">
              GAMER&apos;s PARADISE Community
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Player Reviews &amp; Ratings
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Verified Google Sign-In required to post a rating
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Review Composer */}
          <div className="lg:col-span-5 fluent-acrylic purple-glow-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <MessageSquarePlus className="w-5 h-5 text-[#6D28D9] dark:text-[#C084FC]" />
              <h3>{userExistingReview ? 'Update Your Review' : 'Add a Review'}</h3>
            </div>

            {!user ? (
              <div className="space-y-4 py-2">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Sign in with Google to leave a star rating and review for {game.title}.
                </p>
                <button
                  type="button"
                  onClick={signInWithGoogle}
                  disabled={authBusy}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-3 text-sm font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {authBusy ? 'Signing In...' : 'Sign in with Google to Review'}
                </button>
              </div>
            ) : !user.emailVerified ? (
              <div className="rounded-xl border border-amber-500/35 dark:border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>Please verify your Google account email before posting reviews.</span>
              </div>
            ) : (
              <form onSubmit={handleSubmitReview} className="space-y-4">
                <div className="space-y-1.5">
                  <div className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Your Rating ({draftRating} / 5)
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setDraftRating(star)}
                        aria-label={`Rate ${star} out of 5 stars`}
                        className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/[0.06] transition-colors focus-visible:outline-2 focus-visible:outline-[#C084FC]"
                      >
                        <Star
                          className={`w-6 h-6 transition-transform ${
                            star <= draftRating
                              ? 'text-amber-400 fill-amber-400 scale-105'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="game-review-comment" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Review Commentary
                  </label>
                  <textarea
                    id="game-review-comment"
                    rows={4}
                    required
                    minLength={3}
                    maxLength={1000}
                    value={draftComment}
                    onChange={(e) => setDraftComment(e.target.value)}
                    placeholder={`Share your PC performance, gameplay thoughts, or tips for ${game.title}...`}
                    className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none resize-none"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Posting as {user.displayName || 'Verified Gamer'}</span>
                    <span className="font-mono tabular-nums">{draftComment.length}/1000</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.03] px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-semibold text-slate-800 dark:text-white">Auto Rig Stamp:</span>{' '}
                    {isPcRigComplete(pcRig)
                      ? `${pcRig.handheld && pcRig.handheld !== 'desktop' ? `${HANDHELD_PRESETS[pcRig.handheld].shortLabel} · ` : ''}${getEffectiveRigHardware(pcRig).gpuText} · ${(pcRig.resolution || '1080p').toUpperCase()}`
                      : 'None saved yet'}
                  </div>
                  <input
                    type="text"
                    maxLength={40}
                    value={draftReportedFps}
                    onChange={(e) => setDraftReportedFps(e.target.value)}
                    placeholder="Optional reported FPS (e.g. ~60 FPS Med)"
                    aria-label="Reported FPS on your PC"
                    className="w-full rounded-xl border border-slate-300 dark:border-white/[0.1] bg-white dark:bg-white/[0.04] px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                {reviewNotice && (
                  <p className="text-xs font-medium text-purple-700 dark:text-purple-200">{reviewNotice}</p>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={submittingReview || loadingReviews}
                    className="flex-1 inline-flex items-center justify-center rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2.5 text-sm font-semibold text-white transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {submittingReview
                      ? 'Saving...'
                      : userExistingReview
                        ? 'Update Review'
                        : 'Publish Review'}
                  </button>

                  {userExistingReview && (
                    <button
                      type="button"
                      disabled={deletingReviewId === userExistingReview.id}
                      onClick={() => handleDeleteReview(userExistingReview)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-400/35 dark:border-red-400/25 bg-red-500/10 hover:bg-red-500/20 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-200 transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Live Community Reviews Feed */}
          <div className="lg:col-span-7 space-y-3">
            {loadingReviews ? (
              <div className="fluent-acrylic rounded-2xl p-6 space-y-3 animate-pulse">
                <div className="h-4 w-40 rounded bg-slate-200 dark:bg-white/[0.08]" />
                <div className="h-4 w-full rounded bg-slate-100 dark:bg-white/[0.05]" />
              </div>
            ) : reviewsError ? (
              <div className="fluent-acrylic rounded-2xl p-6 border border-amber-500/35 text-sm text-amber-800 dark:text-amber-200">
                {reviewsError}
              </div>
            ) : reviews.length === 0 ? (
              <div className="fluent-acrylic rounded-2xl p-8 text-center space-y-2">
                <Star className="w-7 h-7 text-[#6D28D9]/70 dark:text-[#C084FC]/70 mx-auto" />
                <h4 className="text-base font-semibold text-slate-900 dark:text-white">No website reviews yet</h4>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Be the first signed-in gamer to rate {game.title} on GAMER&apos;s PARADISE.
                </p>
              </div>
            ) : (
              reviews.map((rev) => {
                const isAuthor = Boolean(user && rev.authorUid === user.uid);
                const canDelete = Boolean(isOwner || isAuthor);
                const dateLabel = rev.updatedAt?.toDate?.()?.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                }) || 'Recently';
                const showAvatarImg = Boolean(rev.authorPhotoUrl);

                const voteStats = voteStatsByReviewId[rev.id] || {
                  count: 0,
                  userVoted: false,
                };

                return (
                  <article
                    key={rev.id}
                    className="fluent-acrylic rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarWithFrame
                          src={showAvatarImg ? rev.authorPhotoUrl : null}
                          alt={rev.authorName}
                          frameId={isAuthor ? selectedFrameId : rev.authorFrameId}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white truncate">
                            <span className="truncate">{rev.authorName}</span>
                            {isAuthor && (
                              <span className="text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC]">
                                · You
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <StarRatingDisplay value={rev.rating} size="sm" />
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{dateLabel}</span>
                          </div>
                        </div>
                      </div>

                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingReviewId === rev.id}
                          onClick={() => handleDeleteReview(rev)}
                          aria-label="Remove review"
                          className="rounded-lg border border-red-400/30 dark:border-red-400/20 bg-red-500/10 hover:bg-red-500/20 px-2.5 py-1 text-xs text-red-700 dark:text-red-200 transition-colors shrink-0 disabled:opacity-50"
                        >
                          Remove
                        </button>
                      )}
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                      {rev.comment}
                    </p>

                    {(rev.rigGpu || rev.reportedFps) && (
                      <div className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-mono text-emerald-800 dark:text-emerald-200">
                        <Gauge className="w-3 h-3 shrink-0" />
                        <span>
                          Played on {[rev.rigGpu, rev.rigResolution, rev.reportedFps].filter(Boolean).join(' · ')}
                        </span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={votingReviewId === rev.id}
                        onClick={() => void handleToggleHelpfulVote(rev)}
                        aria-pressed={voteStats.userVoted}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50 ${
                          voteStats.userVoted
                            ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                            : 'border-slate-200 dark:border-white/[0.12] bg-slate-100/80 dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 hover:border-purple-400 hover:text-[#6D28D9] dark:hover:text-[#C084FC]'
                        }`}
                      >
                        <ThumbsUp
                          className={`w-3.5 h-3.5 ${voteStats.userVoted ? 'fill-current' : ''}`}
                        />
                        <span>Helpful</span>
                        <span className="font-mono tabular-nums font-semibold">
                          ({voteStats.count})
                        </span>
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Similar Games Section at Bottom */}
      {similarCandidates.length > 0 && (
        <ScrollReveal>
          <div className="pt-4 border-t border-slate-200 dark:border-purple-300/[0.12] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <div className="text-xs font-medium text-[#6D28D9] dark:text-[#C084FC]">
                  Recommended Next · Matched by Genre &amp; Tags
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  Similar Games You May Like
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Click any title to inspect trailers, specs &amp; prices
              </span>
            </div>

            {/* Interactive Pivot Filter Chips */}
            <div
              role="tablist"
              aria-label="Filter similar games"
              className="flex flex-wrap items-center gap-1.5"
            >
              {(
                [
                  { id: 'best', label: 'Best Matches' },
                  { id: 'shorter', label: 'Shorter' },
                  { id: 'coop', label: 'Co-op & Multi' },
                  { id: 'rig', label: 'Runs on My Rig' },
                  { id: 'budget', label: budgetCapLabel },
                ] as const
              ).map((chip) => {
                const active = similarPivot === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSimilarPivot(chip.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all duration-150 whitespace-nowrap ${
                      active
                        ? 'border-[#7C3AED] bg-[#7C3AED] text-white shadow-sm'
                        : 'border-slate-200 dark:border-white/[0.12] bg-white/75 dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 hover:border-purple-400/60 hover:bg-purple-500/10'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>

            {similarGames.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.03] px-5 py-8 text-center space-y-3">
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No close matches found for this filter.
                </p>
                <button
                  type="button"
                  onClick={() => setSimilarPivot('best')}
                  className="inline-flex items-center justify-center rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors"
                >
                  Show All Matches
                </button>
              </div>
            ) : (
              <div
                key={similarPivot}
                className="animate-panel-pop grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4 md:gap-5"
              >
                {similarGames.map(({ game: simGame, studio: simStudio }, idx) => (
                  <StudioGameCard
                    key={simGame.id}
                    game={simGame}
                    index={idx}
                    columnsOnLg={3}
                    onOpenDetails={(picked) => onSelectGame(picked, simStudio)}
                    onQuickView={
                      onQuickView ? (picked) => onQuickView(picked, simStudio) : undefined
                    }
                    onRemove={(picked) => requestRemoveGame(picked, simStudio)}
                  />
                ))}
              </div>
            )}
          </div>
        </ScrollReveal>
      )}

      <MediaLightboxModal
        open={lightboxOpen}
        items={screenshots}
        initialIndex={activeShotIdx}
        title={game.title}
        isGoty={Boolean(gotyMeta)}
        gotyYear={gotyMeta?.year}
        gotyAward={gotyMeta?.award}
        onClose={() => setLightboxOpen(false)}
      />

      {/* Share Preview Card & Embeddable Widget Modal */}
      {shareEmbedOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto"
          onClick={() => setShareEmbedOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Share and embed ${game.title}`}
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-2xl rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100 my-auto"
          >
            <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC]" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Share Preview Link &amp; Embeddable Widgets
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    onClick={() => {
                      const origin = window.location.origin;
                      const richLink = `${origin}/?game=${encodeURIComponent(game.id)}`;
                      void navigator
                        .share({
                          title: `${game.title} — GAMER's PARADISE`,
                          text: `Check FPS benchmarks, deals & mods for ${game.title}`,
                          url: richLink,
                        })
                        .catch(() => undefined);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-purple-400/35 bg-purple-500/10 hover:bg-[#7C3AED] hover:text-white px-2.5 py-1 text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] transition-colors"
                  >
                    <Share2 className="w-3 h-3" />
                    System Share
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShareEmbedOpen(false)}
                  aria-label="Close share dialog"
                  className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
              {(() => {
                const origin = typeof window !== 'undefined' ? window.location.origin : '';
                const safeAttrTitle = game.title
                  .replace(/&/g, '&amp;')
                  .replace(/"/g, '&quot;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;');
                const richLink = `${origin}/?game=${encodeURIComponent(game.id)}`;
                const canIRunUrl = `${origin}/?embed=canirunit&game=${encodeURIComponent(game.id)}`;
                const fpsUrl = `${origin}/?embed=fps&game=${encodeURIComponent(game.id)}`;
                const canIRunEmbed = `<iframe src="${canIRunUrl}" width="100%" height="360" style="border:0;border-radius:16px;" title="Can My PC Run ${safeAttrTitle}"></iframe>`;
                const fpsEmbed = `<iframe src="${fpsUrl}" width="100%" height="340" style="border:0;border-radius:16px;" title="${safeAttrTitle} FPS Cheatsheet"></iframe>`;
                return (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          Discord / WhatsApp Rich Preview Link (Live Price &amp; Steam Score OG Meta)
                        </span>
                        <a
                          href={richLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline shrink-0"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          readOnly
                          value={richLink}
                          onFocus={(e) => e.currentTarget.select()}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#100E18] px-3 py-2 font-mono text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCopyText('richLink', richLink)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-2 font-semibold text-white shrink-0"
                        >
                          {copiedId === 'richLink' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === 'richLink'
                            ? 'Copied'
                            : copyFailedId === 'richLink'
                              ? 'Select & Ctrl+C'
                              : 'Copy'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          Embed &ldquo;Can My PC Run It?&rdquo; Checker Widget (&lt;iframe&gt;)
                        </span>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEmbedPreviewMode((m) => (m === 'canirunit' ? 'none' : 'canirunit'))
                            }
                            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 hover:underline"
                          >
                            {embedPreviewMode === 'canirunit' ? 'Hide Preview' : 'Live Preview'}
                          </button>
                          <a
                            href={canIRunUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
                          >
                            Test Widget <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <textarea
                          readOnly
                          rows={2}
                          value={canIRunEmbed}
                          onFocus={(e) => e.currentTarget.select()}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#100E18] p-2.5 font-mono text-[11px] resize-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCopyText('canIRunEmbed', canIRunEmbed)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 font-semibold hover:bg-[#7C3AED] hover:text-white shrink-0"
                        >
                          {copiedId === 'canIRunEmbed' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === 'canIRunEmbed'
                            ? 'Copied'
                            : copyFailedId === 'canIRunEmbed'
                              ? 'Select & Ctrl+C'
                              : 'Copy'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          Embed &ldquo;FPS Cheatsheet&rdquo; Mini-Widget (&lt;iframe&gt;)
                        </span>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setEmbedPreviewMode((m) => (m === 'fps' ? 'none' : 'fps'))
                            }
                            className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-300 hover:underline"
                          >
                            {embedPreviewMode === 'fps' ? 'Hide Preview' : 'Live Preview'}
                          </button>
                          <a
                            href={fpsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
                          >
                            Test Widget <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <textarea
                          readOnly
                          rows={2}
                          value={fpsEmbed}
                          onFocus={(e) => e.currentTarget.select()}
                          className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-[#100E18] p-2.5 font-mono text-[11px] resize-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCopyText('fpsEmbed', fpsEmbed)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 font-semibold hover:bg-[#7C3AED] hover:text-white shrink-0"
                        >
                          {copiedId === 'fpsEmbed' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === 'fpsEmbed'
                            ? 'Copied'
                            : copyFailedId === 'fpsEmbed'
                              ? 'Select & Ctrl+C'
                              : 'Copy'}
                        </button>
                      </div>
                    </div>

                    {embedPreviewMode !== 'none' && (
                      <div className="rounded-xl border border-purple-400/30 bg-slate-950/80 overflow-hidden">
                        <div className="px-3 py-1.5 border-b border-white/10 flex items-center justify-between text-[11px] text-slate-300">
                          <span>
                            Live Embed Preview ({embedPreviewMode === 'canirunit' ? 'Can My PC Run It' : 'FPS Cheatsheet'})
                          </span>
                          <button
                            type="button"
                            onClick={() => setEmbedPreviewMode('none')}
                            className="text-slate-400 hover:text-white"
                          >
                            Close Preview
                          </button>
                        </div>
                        <iframe
                          src={embedPreviewMode === 'canirunit' ? canIRunUrl : fpsUrl}
                          title={`${safeAttrTitle} Embed Live Preview`}
                          className="w-full h-[320px] border-0 bg-[#121118]"
                        />
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
