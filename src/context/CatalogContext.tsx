import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  normalizeGenre,
  STUDIO_LIBRARY,
  type StudioEntry,
  type StudioGame,
} from '../data/studioGames';
import { useAuth } from './AuthContext';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  reportFirestoreError,
} from '../lib/firebase';

export interface DiscoveredGameRecord {
  id: string;
  studioId: string;
  studioName: string;
  title: string;
  year: string;
  releaseDateFallback: string;
  category: string;
  tags: string[];
  reviewFallback: string;
  summary: string;
  steamAppId: string;
  coverImage: string;
  heroBannerImage?: string;
  fallbackImages: string[];
  price: string;
  discoveredAt: string;
}

export interface CatalogGameEntry {
  game: StudioGame;
  studio: StudioEntry;
  isDiscovered?: boolean;
}

export interface RemovedGameEntry {
  gameId: string;
  title: string;
  studioName: string;
  steamAppId?: string;
  scope: 'global' | 'local';
}

export interface PendingRemoveTarget {
  game: StudioGame;
  studio: StudioEntry;
  isDiscovered: boolean;
  onRemoved?: () => void;
}

export type DiscoverGameResponse =
  | {
      status: 'added' | 'already_discovered';
      game: DiscoveredGameRecord;
      message: string;
    }
  | {
      status: 'not_found' | 'invalid' | 'rate_limited';
      message: string;
    };

interface CatalogContextValue {
  studios: StudioEntry[];
  allEntries: CatalogGameEntry[];
  serverLoaded: boolean;
  discoveredCount: number;
  discovering: boolean;
  lastGlobalBanner: string | null;
  dismissGlobalBanner: () => void;
  catalogToast: string | null;
  dismissCatalogToast: () => void;
  pendingRemoveTarget: PendingRemoveTarget | null;
  removingGame: boolean;
  removeError: string | null;
  removedEntries: RemovedGameEntry[];
  restoringGameId: string | null;
  requestRemoveGame: (game: StudioGame, studio: StudioEntry, onRemoved?: () => void) => void;
  cancelRemoveGame: () => void;
  confirmRemoveGame: (scope: 'global' | 'local') => Promise<void>;
  restoreGame: (gameId: string, scope: 'global' | 'local') => Promise<void>;
  findGameEntry: (gameId: string) => CatalogGameEntry | null;
  findStudioEntry: (studioId: string) => StudioEntry | null;
  getSimilarEntries: (game: StudioGame, studio: StudioEntry, limit?: number) => CatalogGameEntry[];
  refreshDiscoveredGames: () => Promise<void>;
  discoverWorldGame: (query: string) => Promise<DiscoverGameResponse>;
}

const DISCOVERED_BACKUP_KEY = 'gp_discovered_backup_v1';
const LOCAL_HIDDEN_GAMES_KEY = 'gp_hidden_games_local_v1';

const BUILT_IN_GAME_IDS: Set<string> = new Set(
  STUDIO_LIBRARY.flatMap((s) => s.games.map((g) => g.id))
);

const CatalogContext = createContext<CatalogContextValue | null>(null);

function isValidFirestorePhotoUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length < 1 || url.length > 500) return false;
  return url.startsWith('https://') || url.startsWith('/api/thumb?url=https%3A%2F%2F');
}

function sanitizeRecordForFirestore(
  rec: DiscoveredGameRecord,
  addedByUid: string
): Record<string, unknown> | null {
  const steamAppId = String(rec.steamAppId || '').trim();
  if (!/^[0-9]{2,16}$/.test(steamAppId)) return null;
  if (!isValidFirestorePhotoUrl(rec.coverImage)) return null;

  const rawId = String(rec.id || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
  const safeId = rawId.length >= 2 ? rawId : `game-${steamAppId}`;

  const rawStudioId = String(rec.studioId || 'community-verified')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  const safeStudioId = rawStudioId.length >= 2 ? rawStudioId : 'community-verified';

  const title = (String(rec.title || 'PC Release').trim() || 'PC Release').slice(0, 120);
  const yearMatch = String(rec.year || '').match(/\d{4}/);
  const year = yearMatch ? yearMatch[0] : '2025';
  const tags = (Array.isArray(rec.tags) ? rec.tags : [])
    .map((t) => String(t || '').trim().slice(0, 50))
    .filter(Boolean)
    .slice(0, 6);
  const fallbackImages = (Array.isArray(rec.fallbackImages) ? rec.fallbackImages : [])
    .map((u) => String(u || '').trim().slice(0, 500))
    .filter(Boolean)
    .slice(0, 6);

  const docPayload: Record<string, unknown> = {
    status: 'verified',
    id: safeId,
    studioId: safeStudioId,
    studioName: (String(rec.studioName || 'Global PC Catalog').trim() || 'Global PC Catalog').slice(0, 80),
    title,
    year,
    releaseDateFallback: (String(rec.releaseDateFallback || 'PC Release').trim() || 'PC Release').slice(0, 50),
    category: (String(rec.category || 'Action Adventure').trim() || 'Action Adventure').slice(0, 60),
    tags: tags.length > 0 ? tags : ['PC x64'],
    reviewFallback: (String(rec.reviewFallback || 'Verified on Steam').trim() || 'Verified on Steam').slice(0, 60),
    summary: (
      String(rec.summary || `${title} verified PC release on Steam.`).trim() ||
      `${title} verified PC release on Steam.`
    ).slice(0, 400),
    steamAppId,
    coverImage: rec.coverImage,
    fallbackImages: fallbackImages.length > 0 ? fallbackImages : [rec.coverImage],
    price: (String(rec.price || 'Store Price').trim() || 'Store Price').slice(0, 40),
    discoveredAt: (String(rec.discoveredAt || new Date().toISOString()).trim() || new Date().toISOString()).slice(0, 40),
    addedByUid,
    createdAt: serverTimestamp(),
  };

  if (isValidFirestorePhotoUrl(rec.heroBannerImage)) {
    docPayload.heroBannerImage = rec.heroBannerImage;
  }

  return docPayload;
}

interface LocalHiddenGameRecord {
  gameId: string;
  title: string;
  studioName: string;
  steamAppId?: string;
  hiddenAt: string;
}

interface CloudHiddenGameRecord {
  gameId: string;
  title: string;
  studioName: string;
}

function readLocalHiddenGames(): LocalHiddenGameRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_HIDDEN_GAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalHiddenGameRecord =>
        Boolean(item && typeof item.gameId === 'string' && typeof item.title === 'string')
    );
  } catch {
    return [];
  }
}

function writeLocalHiddenGames(records: LocalHiddenGameRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (records.length === 0) {
      window.localStorage.removeItem(LOCAL_HIDDEN_GAMES_KEY);
    } else {
      window.localStorage.setItem(LOCAL_HIDDEN_GAMES_KEY, JSON.stringify(records.slice(0, 300)));
    }
  } catch {
    // Ignore quota errors
  }
}

function readLocalBackup(): DiscoveredGameRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISCOVERED_BACKUP_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DiscoveredGameRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalBackup(records: DiscoveredGameRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (records.length === 0) {
      window.localStorage.removeItem(DISCOVERED_BACKUP_KEY);
    } else {
      window.localStorage.setItem(DISCOVERED_BACKUP_KEY, JSON.stringify(records.slice(0, 200)));
    }
  } catch {
    // Ignore quota errors
  }
}

function mergeRecords(...groups: DiscoveredGameRecord[][]): DiscoveredGameRecord[] {
  const seenAppIds = new Set<string>();
  const seenIds = new Set<string>();
  const merged: DiscoveredGameRecord[] = [];
  for (const list of groups) {
    for (const item of list) {
      if (!item || !item.id || !item.title) continue;
      if (seenIds.has(item.id)) continue;
      if (item.steamAppId && seenAppIds.has(item.steamAppId)) continue;
      seenIds.add(item.id);
      if (item.steamAppId) seenAppIds.add(item.steamAppId);
      merged.push(item);
    }
  }
  return merged.sort((a, b) =>
    String(b.discoveredAt || '').localeCompare(String(a.discoveredAt || ''))
  );
}

function toStudioGame(rec: DiscoveredGameRecord): StudioGame {
  return {
    id: rec.id,
    title: rec.title,
    year: rec.year,
    releaseDateFallback: rec.releaseDateFallback,
    category: rec.category,
    tags: rec.tags,
    reviewFallback: rec.reviewFallback,
    summary: rec.summary,
    steamAppId: rec.steamAppId,
    coverImage: rec.coverImage,
    heroBannerImage: rec.heroBannerImage,
    fallbackImages:
      rec.fallbackImages && rec.fallbackImages.length > 0 ? rec.fallbackImages : [rec.coverImage],
    links: [
      {
        label: 'Steam',
        url: `https://store.steampowered.com/app/${rec.steamAppId}/`,
        price: rec.price || 'Store Price',
      },
    ],
  };
}

export function CatalogProvider({ children }: { children: React.ReactNode }) {
  const { authReady, user, isOwner } = useAuth();
  const [firestoreRecords, setFirestoreRecords] = useState<DiscoveredGameRecord[]>([]);
  const [firestoreLoaded, setFirestoreLoaded] = useState(false);
  const [serverRecords, setServerRecords] = useState<DiscoveredGameRecord[]>([]);
  const [serverLoaded, setServerLoaded] = useState(false);
  const [localRecords, setLocalRecords] = useState<DiscoveredGameRecord[]>(() => readLocalBackup());
  const [cloudHiddenGames, setCloudHiddenGames] = useState<CloudHiddenGameRecord[]>([]);
  const [localHiddenGames, setLocalHiddenGames] = useState<LocalHiddenGameRecord[]>(() =>
    readLocalHiddenGames()
  );
  const [discovering, setDiscovering] = useState(false);
  const [lastGlobalBanner, setLastGlobalBanner] = useState<string | null>(null);
  const [catalogToast, setCatalogToast] = useState<string | null>(null);
  const [pendingRemoveTarget, setPendingRemoveTarget] = useState<PendingRemoveTarget | null>(null);
  const [removingGame, setRemovingGame] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [restoringGameId, setRestoringGameId] = useState<string | null>(null);
  const syncedAppIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  const showCatalogToast = useCallback((msg: string) => {
    setCatalogToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setCatalogToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const persistDiscoveredGameToFirestore = useCallback(
    async (rec: DiscoveredGameRecord, uid: string): Promise<boolean> => {
      const sanitized = sanitizeRecordForFirestore(rec, uid);
      if (!sanitized) return false;
      const appId = String(sanitized.steamAppId);
      if (syncedAppIdsRef.current.has(appId)) return true;

      try {
        const docRef = doc(db, 'discoveredGames', appId);
        const existingSnap = await getDoc(docRef);
        if (existingSnap.exists()) {
          syncedAppIdsRef.current.add(appId);
          return true;
        }
        await setDoc(docRef, sanitized);
        syncedAppIdsRef.current.add(appId);
        return true;
      } catch (err) {
        reportFirestoreError(err, OperationType.WRITE, `discoveredGames/${appId}`);
        return false;
      }
    },
    []
  );

  // Real-time persistent cloud catalog subscription (survives all container restarts & deploys)
  useEffect(() => {
    if (!authReady) return;
    const discoveredPath = 'discoveredGames';
    const q = query(
      collection(db, discoveredPath),
      where('status', '==', 'verified'),
      limit(200)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const loaded: DiscoveredGameRecord[] = [];
        const loadedAppIds = new Set<string>();
        snapshot.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const steamAppId = String(d.steamAppId || docSnap.id);
          loadedAppIds.add(steamAppId);
          syncedAppIdsRef.current.add(steamAppId);
          loaded.push({
            id: String(d.id || docSnap.id),
            studioId: String(d.studioId || 'community-verified'),
            studioName: String(d.studioName || 'Global PC Catalog'),
            title: String(d.title || ''),
            year: String(d.year || '2025'),
            releaseDateFallback: String(d.releaseDateFallback || 'PC Release'),
            category: String(d.category || 'Action Adventure'),
            tags: Array.isArray(d.tags) ? d.tags.map(String) : ['PC x64'],
            reviewFallback: String(d.reviewFallback || 'Verified on Steam'),
            summary: String(d.summary || ''),
            steamAppId,
            coverImage: String(d.coverImage || ''),
            heroBannerImage: d.heroBannerImage ? String(d.heroBannerImage) : undefined,
            fallbackImages: Array.isArray(d.fallbackImages)
              ? d.fallbackImages.map(String)
              : [String(d.coverImage || '')],
            price: String(d.price || 'Store Price'),
            discoveredAt: String(d.discoveredAt || ''),
          });
        });
        setFirestoreRecords(loaded);
        setFirestoreLoaded(true);
      },
      (error) => {
        setFirestoreLoaded(true);
        reportFirestoreError(error, OperationType.LIST, discoveredPath);
      }
    );

    return unsubscribe;
  }, [authReady]);

  // Real-time subscription for globally hidden built-in catalog games
  useEffect(() => {
    if (!authReady) return;
    const hiddenPath = 'hiddenCatalogGames';
    const q = query(
      collection(db, hiddenPath),
      where('status', '==', 'hidden'),
      limit(200)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: CloudHiddenGameRecord[] = [];
        snapshot.docs.forEach((docSnap) => {
          const d = docSnap.data();
          const gameId = String(d.gameId || docSnap.id).trim();
          if (!gameId) return;
          items.push({
            gameId,
            title: String(d.title || gameId),
            studioName: String(d.studioName || 'PC Catalog'),
          });
        });
        setCloudHiddenGames(items);
      },
      (error) => {
        reportFirestoreError(error, OperationType.LIST, hiddenPath);
      }
    );

    return unsubscribe;
  }, [authReady]);

  const refreshDiscoveredGames = useCallback(async () => {
    try {
      const res = await fetch('/api/discovered-games');
      if (!res.ok) return;
      const data = (await res.json()) as { games?: DiscoveredGameRecord[] };
      if (Array.isArray(data.games)) {
        setServerRecords(data.games);
      }
    } catch {
      // Ignore offline/network errors gracefully
    } finally {
      setServerLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshDiscoveredGames();
  }, [refreshDiscoveredGames]);

  const discoveredRecords = useMemo(
    () => mergeRecords(firestoreRecords, serverRecords, localRecords),
    [firestoreRecords, serverRecords, localRecords]
  );

  // Keep localStorage backup synchronized with merged records
  useEffect(() => {
    if (discoveredRecords.length > 0) {
      writeLocalBackup(discoveredRecords);
    }
  }, [discoveredRecords]);

  // Promote any locally/server-cached discovered games into Firestore once a verified user is present
  useEffect(() => {
    if (!authReady || !firestoreLoaded || !user || !user.emailVerified) return;

    const cloudAppIds = new Set(firestoreRecords.map((r) => r.steamAppId));
    const unsynced = mergeRecords(serverRecords, localRecords).filter(
      (r) => r.steamAppId && !cloudAppIds.has(r.steamAppId) && !syncedAppIdsRef.current.has(r.steamAppId)
    );
    if (unsynced.length === 0) return;

    for (const item of unsynced.slice(0, 15)) {
      void persistDiscoveredGameToFirestore(item, user.uid);
    }
  }, [
    authReady,
    firestoreLoaded,
    user,
    firestoreRecords,
    serverRecords,
    localRecords,
    persistDiscoveredGameToFirestore,
  ]);

  const hiddenIdSet = useMemo(() => {
    const set = new Set<string>();
    for (const item of cloudHiddenGames) {
      set.add(item.gameId);
    }
    for (const item of localHiddenGames) {
      set.add(item.gameId);
      if (item.steamAppId) set.add(item.steamAppId);
    }
    return set;
  }, [cloudHiddenGames, localHiddenGames]);

  const { studios, allEntries } = useMemo(() => {
    const builtInAppIds = new Set<string>();
    const builtInIds = new Set<string>();
    const studioMap = new Map<string, StudioEntry>();

    const clonedStudios: StudioEntry[] = STUDIO_LIBRARY.map((s) => {
      for (const g of s.games) {
        builtInIds.add(g.id);
        if (g.steamAppId) builtInAppIds.add(g.steamAppId);
      }
      const copy: StudioEntry = {
        ...s,
        games: s.games.filter(
          (g) => !hiddenIdSet.has(g.id) && !(g.steamAppId && hiddenIdSet.has(g.steamAppId))
        ),
      };
      studioMap.set(copy.id, copy);
      return copy;
    });

    const communityGames: StudioGame[] = [];

    for (const rec of discoveredRecords) {
      if (builtInIds.has(rec.id) || (rec.steamAppId && builtInAppIds.has(rec.steamAppId))) {
        continue;
      }
      if (hiddenIdSet.has(rec.id) || (rec.steamAppId && hiddenIdSet.has(rec.steamAppId))) {
        continue;
      }
      builtInIds.add(rec.id);
      if (rec.steamAppId) builtInAppIds.add(rec.steamAppId);

      const mapped = toStudioGame(rec);
      const targetStudio = studioMap.get(rec.studioId);
      if (targetStudio) {
        targetStudio.games.unshift(mapped);
      } else {
        communityGames.push(mapped);
      }
    }

    if (communityGames.length > 0) {
      clonedStudios.push({
        id: 'community-verified',
        name: 'Global Community Verified',
        tagline: 'Real-world PC releases searched, verified via Steam, and saved permanently for everyone.',
        tileGlow: 'from-emerald-500/20 via-purple-500/15 to-transparent',
        games: communityGames,
      });
    }

    const activeStudios = clonedStudios.filter((s) => s.games.length > 0);
    const discoveredIds = new Set(discoveredRecords.map((r) => r.id));
    const entries: CatalogGameEntry[] = [];
    for (const studio of activeStudios) {
      for (const game of studio.games) {
        entries.push({
          game,
          studio,
          isDiscovered: discoveredIds.has(game.id),
        });
      }
    }

    return { studios: activeStudios, allEntries: entries };
  }, [discoveredRecords, hiddenIdSet]);

  const findStudioEntry = useCallback(
    (studioId: string): StudioEntry | null => studios.find((s) => s.id === studioId) || null,
    [studios]
  );

  const findGameEntry = useCallback(
    (gameId: string): CatalogGameEntry | null => {
      const trimmed = gameId.trim();
      if (!trimmed) return null;
      const lower = trimmed.toLowerCase();
      return (
        allEntries.find((entry) => entry.game.id === trimmed) ||
        allEntries.find((entry) => entry.game.id.toLowerCase() === lower) ||
        allEntries.find((entry) => entry.game.steamAppId === trimmed) ||
        null
      );
    },
    [allEntries]
  );

  const getSimilarEntries = useCallback(
    (currentGame: StudioGame, currentStudio: StudioEntry, limitCount = 6): CatalogGameEntry[] => {
      const currentCanonical = normalizeGenre(currentGame);
      const currentCategoryWords = new Set(
        currentGame.category.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2)
      );
      const currentTags = new Set(currentGame.tags.map((t) => t.toLowerCase()));

      const scored: Array<{ entry: CatalogGameEntry; score: number }> = [];
      for (const entry of allEntries) {
        if (entry.game.id === currentGame.id) continue;
        let score = 0;
        if (normalizeGenre(entry.game) === currentCanonical) score += 4;
        if (entry.game.category.toLowerCase() === currentGame.category.toLowerCase()) {
          score += 5;
        } else {
          for (const word of entry.game.category.toLowerCase().split(/[^a-z0-9]+/)) {
            if (currentCategoryWords.has(word)) score += 2;
          }
        }
        for (const tag of entry.game.tags) {
          if (currentTags.has(tag.toLowerCase())) score += 3;
        }
        if (entry.studio.id === currentStudio.id) score += 2;
        if (score > 0) scored.push({ entry, score });
      }

      scored.sort((a, b) => b.score - a.score || Number(b.entry.game.year) - Number(a.entry.game.year));
      return scored.slice(0, limitCount).map((s) => s.entry);
    },
    [allEntries]
  );

  const discoverWorldGame = useCallback(
    async (searchText: string): Promise<DiscoverGameResponse> => {
      setDiscovering(true);
      try {
        const res = await fetch('/api/discover-game', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: searchText }),
        });
        const payload = (await res.json()) as DiscoverGameResponse;
        if (res.ok && (payload.status === 'added' || payload.status === 'already_discovered')) {
          setServerRecords((prev) => {
            if (prev.some((r) => r.steamAppId === payload.game.steamAppId)) return prev;
            return [payload.game, ...prev];
          });
          setLocalRecords((prev) => {
            if (prev.some((r) => r.steamAppId === payload.game.steamAppId)) return prev;
            const next = [payload.game, ...prev];
            writeLocalBackup(next);
            return next;
          });

          let savedToCloud = false;
          if (user && user.emailVerified) {
            savedToCloud = await persistDiscoveredGameToFirestore(payload.game, user.uid);
          }

          if (payload.status === 'added') {
            if (savedToCloud) {
              setLastGlobalBanner(
                `Catalog Updated Permanently: "${payload.game.title}" (Steam ID ${payload.game.steamAppId}) is saved for all visitors.`
              );
            } else {
              setLastGlobalBanner(
                `Added "${payload.game.title}" locally. Sign in with Google to save permanently to the cloud catalog for all visitors.`
              );
            }
          }
        }
        return payload;
      } catch {
        return {
          status: 'not_found',
          message: 'Could not reach the Steam verification server. Please try again.',
        };
      } finally {
        setDiscovering(false);
      }
    },
    [user, persistDiscoveredGameToFirestore]
  );

  const requestRemoveGame = useCallback(
    (game: StudioGame, studio: StudioEntry, onRemoved?: () => void) => {
      const isDiscovered =
        !BUILT_IN_GAME_IDS.has(game.id) &&
        discoveredRecords.some(
          (r) => r.id === game.id || (Boolean(game.steamAppId) && r.steamAppId === game.steamAppId)
        );
      setRemoveError(null);
      setPendingRemoveTarget({
        game,
        studio,
        isDiscovered,
        onRemoved,
      });
    },
    [discoveredRecords]
  );

  const cancelRemoveGame = useCallback(() => {
    if (removingGame) return;
    setRemoveError(null);
    setPendingRemoveTarget(null);
  }, [removingGame]);

  const confirmRemoveGame = useCallback(
    async (scope: 'global' | 'local') => {
      if (!pendingRemoveTarget || removingGame) return;
      const { game, studio, isDiscovered, onRemoved } = pendingRemoveTarget;

      setRemovingGame(true);
      setRemoveError(null);

      try {
        if (scope === 'local') {
          setLocalHiddenGames((prev) => {
            const next = [
              ...prev.filter((item) => item.gameId !== game.id),
              {
                gameId: game.id,
                title: game.title,
                studioName: studio.name,
                steamAppId: game.steamAppId,
                hiddenAt: new Date().toISOString(),
              },
            ];
            writeLocalHiddenGames(next);
            return next;
          });
          setPendingRemoveTarget(null);
          onRemoved?.();
          showCatalogToast(`Removed "${game.title}" from your browser view.`);
          return;
        }

        // Global removal (requires verified hub owner)
        if (!isOwner || !user || !user.emailVerified) {
          setRemoveError('Only the verified hub owner can remove games globally.');
          return;
        }

        if (isDiscovered) {
          const matchedRecord = discoveredRecords.find(
            (r) =>
              r.id === game.id || (Boolean(game.steamAppId) && r.steamAppId === game.steamAppId)
          );
          const targetAppId = (game.steamAppId || matchedRecord?.steamAppId || '').trim();

          if (/^[0-9]{2,16}$/.test(targetAppId)) {
            try {
              await deleteDoc(doc(db, 'discoveredGames', targetAppId));
            } catch (err) {
              try {
                handleFirestoreError(err, OperationType.DELETE, `discoveredGames/${targetAppId}`);
              } catch (structuredErr) {
                console.error(structuredErr);
              }
              setRemoveError('Could not remove game from cloud catalog. Please try again.');
              return;
            }

            if (auth.currentUser) {
              try {
                const token = await auth.currentUser.getIdToken();
                await fetch(`/api/discovered-games/${encodeURIComponent(targetAppId)}`, {
                  method: 'DELETE',
                  headers: { Authorization: `Bearer ${token}` },
                });
              } catch {
                // Non-fatal if server cache had no copy
              }
            }

            syncedAppIdsRef.current.delete(targetAppId);
            setServerRecords((prev) =>
              prev.filter((r) => r.steamAppId !== targetAppId && r.id !== game.id)
            );
            setLocalRecords((prev) => {
              const next = prev.filter((r) => r.steamAppId !== targetAppId && r.id !== game.id);
              writeLocalBackup(next);
              return next;
            });
            setLocalHiddenGames((prev) => {
              const next = prev.filter((item) => item.gameId !== game.id);
              writeLocalHiddenGames(next);
              return next;
            });

            setPendingRemoveTarget(null);
            onRemoved?.();
            showCatalogToast(`Removed "${game.title}" for all visitors.`);
            return;
          }
        }

        // Built-in catalog title: hide globally via Firestore hiddenCatalogGames/{gameId}
        const safeGameId = game.id.trim().slice(0, 80);
        if (!/^[a-zA-Z0-9_-]{1,80}$/.test(safeGameId)) {
          setRemoveError('This game ID cannot be updated globally.');
          return;
        }

        try {
          await setDoc(doc(db, 'hiddenCatalogGames', safeGameId), {
            gameId: safeGameId,
            title: game.title.slice(0, 120),
            studioName: studio.name.slice(0, 80),
            status: 'hidden',
            hiddenByUid: user.uid,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `hiddenCatalogGames/${safeGameId}`);
          } catch (structuredErr) {
            console.error(structuredErr);
          }
          setRemoveError('Could not remove game globally. Please check owner sign-in and retry.');
          return;
        }

        setLocalHiddenGames((prev) => {
          const next = prev.filter((item) => item.gameId !== safeGameId);
          writeLocalHiddenGames(next);
          return next;
        });

        setPendingRemoveTarget(null);
        onRemoved?.();
        showCatalogToast(`Removed "${game.title}" for all visitors.`);
      } finally {
        setRemovingGame(false);
      }
    },
    [pendingRemoveTarget, removingGame, isOwner, user, discoveredRecords, showCatalogToast]
  );

  const restoreGame = useCallback(
    async (gameId: string, scope: 'global' | 'local') => {
      setRestoringGameId(gameId);
      try {
        if (scope === 'local') {
          const target = localHiddenGames.find((g) => g.gameId === gameId);
          setLocalHiddenGames((prev) => {
            const next = prev.filter((item) => item.gameId !== gameId);
            writeLocalHiddenGames(next);
            return next;
          });
          showCatalogToast(`Restored "${target?.title || 'game'}" to your catalog.`);
          return;
        }

        if (!isOwner) return;
        const target = cloudHiddenGames.find((g) => g.gameId === gameId);
        try {
          await deleteDoc(doc(db, 'hiddenCatalogGames', gameId));
          showCatalogToast(`Restored "${target?.title || 'game'}" for all visitors.`);
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.DELETE, `hiddenCatalogGames/${gameId}`);
          } catch (structuredErr) {
            console.error(structuredErr);
          }
          showCatalogToast('Could not restore game right now.');
        }
      } finally {
        setRestoringGameId(null);
      }
    },
    [isOwner, localHiddenGames, cloudHiddenGames, showCatalogToast]
  );

  const removedEntries = useMemo<RemovedGameEntry[]>(() => {
    const map = new Map<string, RemovedGameEntry>();
    if (isOwner) {
      for (const g of cloudHiddenGames) {
        map.set(g.gameId, {
          gameId: g.gameId,
          title: g.title,
          studioName: g.studioName,
          scope: 'global',
        });
      }
    }
    for (const g of localHiddenGames) {
      if (!map.has(g.gameId)) {
        map.set(g.gameId, {
          gameId: g.gameId,
          title: g.title,
          studioName: g.studioName,
          steamAppId: g.steamAppId,
          scope: 'local',
        });
      }
    }
    return Array.from(map.values());
  }, [isOwner, cloudHiddenGames, localHiddenGames]);

  const dismissGlobalBanner = useCallback(() => setLastGlobalBanner(null), []);
  const dismissCatalogToast = useCallback(() => setCatalogToast(null), []);

  return (
    <CatalogContext.Provider
      value={{
        studios,
        allEntries,
        serverLoaded,
        discoveredCount: discoveredRecords.length,
        discovering,
        lastGlobalBanner,
        dismissGlobalBanner,
        catalogToast,
        dismissCatalogToast,
        pendingRemoveTarget,
        removingGame,
        removeError,
        removedEntries,
        restoringGameId,
        requestRemoveGame,
        cancelRemoveGame,
        confirmRemoveGame,
        restoreGame,
        findGameEntry,
        findStudioEntry,
        getSimilarEntries,
        refreshDiscoveredGames,
        discoverWorldGame,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used inside CatalogProvider');
  }
  return ctx;
}
