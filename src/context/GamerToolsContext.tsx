import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { useAuth } from './AuthContext';
import { usePreferences } from './PreferencesContext';
import { TEST_DRIVE_BUILD_PRESETS, type PcRigProfile } from '../utils/pcCompatibility';

export type BacklogStatus = 'wishlist' | 'up_next' | 'playing' | 'played' | 'dropped';

export const MAX_UP_NEXT_QUEUE = 3;
export const MAX_COMPARE_GAMES = 4;

export interface BacklogEntry {
  gameId: string;
  status: BacklogStatus;
  title: string;
  updatedAtMs: number;
}

export interface SteamOwnedGameEntry {
  appId: string;
  name: string;
  hoursPlayed: number;
}

export interface SteamProfileSyncState {
  synced: boolean;
  isPrivate?: boolean;
  steamId64?: string;
  personaName?: string;
  avatarUrl?: string;
  ownedGames: SteamOwnedGameEntry[];
  wishlistAppIds: string[];
  message?: string;
}

const BACKLOG_STORAGE_KEY = 'gp_user_backlog_v1';
const COMPARE_STORAGE_KEY = 'gp_compare_ids_v1';
const STEAM_SYNC_STORAGE_KEY = 'gp_steam_sync_cache_v1';
const HIDE_OWNED_STORAGE_KEY = 'gp_hide_steam_owned_v1';

function isBacklogStatus(val: unknown): val is BacklogStatus {
  return val === 'wishlist' || val === 'up_next' || val === 'playing' || val === 'played' || val === 'dropped';
}

function readStoredBacklog(): Record<string, BacklogEntry> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(BACKLOG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, BacklogEntry>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function readStoredCompareIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const params = new URLSearchParams(window.location.search);
    const urlCompare = params.get('compare');
    if (urlCompare) {
      const fromUrl = urlCompare
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^[a-zA-Z0-9_-]{1,80}$/.test(s))
        .slice(0, MAX_COMPARE_GAMES);
      if (fromUrl.length > 0) return fromUrl;
    }
    const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX_COMPARE_GAMES)
      : [];
  } catch {
    return [];
  }
}

function readStoredSteamSync(): SteamProfileSyncState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STEAM_SYNC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SteamProfileSyncState;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

interface GamerToolsContextValue {
  pcRig: PcRigProfile;
  savedPcRig: PcRigProfile;
  setPcRig: (rig: PcRigProfile) => void;
  isSimulatingRig: boolean;
  simulatedBuildId: string | null;
  simulatedBuildLabel: string | null;
  startRigSimulation: (presetId: string) => void;
  exitRigSimulation: () => void;
  rigModalOpen: boolean;
  setRigModalOpen: (open: boolean) => void;

  backlogMap: Record<string, BacklogEntry>;
  upNextCount: number;
  setGameBacklogStatus: (
    gameId: string,
    title: string,
    status: BacklogStatus | null
  ) => Promise<{ ok: boolean; notice?: string }>;
  exportBacklogJson: () => string;
  exportBacklogCsv: () => string;
  importBacklogJson: (jsonText: string) => Promise<{ ok: boolean; count: number; error?: string }>;
  backlogDrawerOpen: boolean;
  setBacklogDrawerOpen: (open: boolean) => void;

  compareIds: string[];
  toggleCompareGame: (gameId: string) => { added: boolean; replaced?: boolean };
  removeCompareGame: (gameId: string) => void;
  clearCompareGames: () => void;
  setCompareIdsDirect: (ids: string[]) => void;
  compareDrawerOpen: boolean;
  setCompareDrawerOpen: (open: boolean) => void;

  focusedGameId: string | null;
  setFocusedGameId: (gameId: string | null) => void;

  steamSync: SteamProfileSyncState | null;
  steamSyncLoading: boolean;
  steamSyncError: string | null;
  hideOwnedGames: boolean;
  setHideOwnedGames: (hide: boolean) => void;
  syncSteamProfile: (profileInput: string) => Promise<void>;
  clearSteamSync: () => void;

  liveEpicFreeTitles: string[];
  setLiveEpicFreeTitles: (titles: string[]) => void;

  wrappedModalOpen: boolean;
  setWrappedModalOpen: (open: boolean) => void;
  myReviewsCount: number;
  myHelpfulVotesCount: number;
  refreshProgressionStats: () => Promise<void>;
}

const GamerToolsContext = createContext<GamerToolsContextValue | null>(null);

export function GamerToolsProvider({ children }: { children: React.ReactNode }) {
  const { authReady, user } = useAuth();
  const { pcRig: savedPcRig, setPcRig: setSavedPcRig, steamProfileInput, setSteamProfileInput } = usePreferences();
  const [simulatedBuildId, setSimulatedBuildId] = useState<string | null>(null);
  const simulatedPreset = simulatedBuildId
    ? TEST_DRIVE_BUILD_PRESETS.find((p) => p.id === simulatedBuildId) || null
    : null;
  const pcRig = simulatedPreset ? simulatedPreset.rig : savedPcRig;
  const isSimulatingRig = Boolean(simulatedPreset);
  const simulatedBuildLabel = simulatedPreset ? simulatedPreset.name : null;

  const setPcRig = useCallback(
    (rig: PcRigProfile) => {
      setSimulatedBuildId(null);
      setSavedPcRig(rig);
    },
    [setSavedPcRig]
  );

  const startRigSimulation = useCallback((presetId: string) => {
    const found = TEST_DRIVE_BUILD_PRESETS.find((p) => p.id === presetId);
    if (found) setSimulatedBuildId(found.id);
  }, []);

  const exitRigSimulation = useCallback(() => {
    setSimulatedBuildId(null);
  }, []);

  const [rigModalOpen, setRigModalOpen] = useState(false);

  const [backlogMap, setBacklogMap] = useState<Record<string, BacklogEntry>>(() => readStoredBacklog());
  const [backlogDrawerOpen, setBacklogDrawerOpen] = useState(false);

  const [compareIds, setCompareIds] = useState<string[]>(() => readStoredCompareIds());
  const [compareDrawerOpen, setCompareDrawerOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(new URLSearchParams(window.location.search).get('compare'));
  });
  const [focusedGameId, setFocusedGameId] = useState<string | null>(null);

  const [steamSync, setSteamSync] = useState<SteamProfileSyncState | null>(() => readStoredSteamSync());
  const [steamSyncLoading, setSteamSyncLoading] = useState(false);
  const [steamSyncError, setSteamSyncError] = useState<string | null>(null);
  const [hideOwnedGames, setHideOwnedGamesState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(HIDE_OWNED_STORAGE_KEY) === '1';
  });
  const [liveEpicFreeTitles, setLiveEpicFreeTitles] = useState<string[]>([]);
  const [wrappedModalOpen, setWrappedModalOpen] = useState(false);
  const [myReviewsCount, setMyReviewsCount] = useState(0);
  const [myHelpfulVotesCount, setMyHelpfulVotesCount] = useState(0);

  const refreshProgressionStats = useCallback(async () => {
    if (!user || !user.emailVerified) {
      setMyReviewsCount(0);
      setMyHelpfulVotesCount(0);
      return;
    }
    try {
      const reviewsQuery = query(
        collection(db, 'gameReviews'),
        where('authorUid', '==', user.uid),
        where('rating', '>=', 1),
        where('rating', '<=', 5),
        limit(100)
      );
      const revSnap = await getDocs(reviewsQuery);
      setMyReviewsCount(revSnap.size);
      const reviewIds = revSnap.docs.map((d) => d.id);
      if (reviewIds.length === 0) {
        setMyHelpfulVotesCount(0);
        return;
      }
      let totalVotes = 0;
      for (let i = 0; i < Math.min(reviewIds.length, 30); i += 10) {
        const chunk = reviewIds.slice(i, i + 10);
        const votesSnap = await getDocs(
          query(
            collection(db, 'gameReviewVotes'),
            where('reviewId', 'in', chunk),
            where('voteType', '==', 'helpful'),
            limit(200)
          )
        );
        totalVotes += votesSnap.size;
      }
      setMyHelpfulVotesCount(totalVotes);
    } catch (err) {
      reportFirestoreError(err, OperationType.LIST, 'gameReviews');
    }
  }, [user]);

  useEffect(() => {
    if (!authReady) return;
    void refreshProgressionStats();
  }, [authReady, refreshProgressionStats]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BACKLOG_STORAGE_KEY, JSON.stringify(backlogMap));
    } catch {
      // Ignore quota
    }
  }, [backlogMap]);

  useEffect(() => {
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(compareIds));
    } catch {
      // Ignore quota
    }
  }, [compareIds]);

  const setHideOwnedGames = useCallback((hide: boolean) => {
    setHideOwnedGamesState(hide);
    try {
      window.localStorage.setItem(HIDE_OWNED_STORAGE_KEY, hide ? '1' : '0');
    } catch {
      // Ignore
    }
  }, []);

  const syncSteamProfile = useCallback(
    async (profileInput: string) => {
      const trimmed = profileInput.trim();
      if (!trimmed) {
        setSteamSyncError('Enter a Steam profile URL, Steam64 ID, or vanity name.');
        return;
      }
      setSteamSyncLoading(true);
      setSteamSyncError(null);
      try {
        const res = await fetch(
          `/api/steam-profile-sync?profile=${encodeURIComponent(trimmed)}`
        );
        const data = (await res.json()) as SteamProfileSyncState & { error?: string };
        if (!res.ok) {
          setSteamSyncError(data.error || 'Could not sync Steam profile.');
          return;
        }
        setSteamSync(data);
        setSteamProfileInput(trimmed);
        if (data.synced) {
          setHideOwnedGames(true);
        } else if (data.message) {
          setSteamSyncError(data.message);
        }
        try {
          window.localStorage.setItem(STEAM_SYNC_STORAGE_KEY, JSON.stringify(data));
        } catch {
          // Ignore quota
        }
      } catch {
        setSteamSyncError('Network error while connecting to Steam Community.');
      } finally {
        setSteamSyncLoading(false);
      }
    },
    [setSteamProfileInput, setHideOwnedGames]
  );

  useEffect(() => {
    if (steamProfileInput && !steamSync && !steamSyncLoading) {
      void syncSteamProfile(steamProfileInput);
    }
  }, [steamProfileInput, steamSync, steamSyncLoading, syncSteamProfile]);

  const clearSteamSync = useCallback(() => {
    setSteamSync(null);
    setSteamSyncError(null);
    setHideOwnedGames(false);
    setSteamProfileInput('');
    try {
      window.localStorage.removeItem(STEAM_SYNC_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, [setHideOwnedGames, setSteamProfileInput]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    let cancelled = false;
    const path = 'userGameLists';
    const q = query(collection(db, path), where('ownerUid', '==', user.uid), limit(200));

    getDocs(q)
      .then((snap) => {
        if (cancelled) return;
        const remoteMap: Record<string, BacklogEntry> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.gameId === 'string' && isBacklogStatus(d.status)) {
            remoteMap[d.gameId] = {
              gameId: d.gameId,
              status: d.status,
              title: typeof d.title === 'string' ? d.title : d.gameId,
              updatedAtMs: d.updatedAt?.toMillis?.() || Date.now(),
            };
          }
        });
        setBacklogMap((prev) => ({ ...prev, ...remoteMap }));
      })
      .catch((err) => {
        reportFirestoreError(err, OperationType.LIST, path);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const upNextCount = Object.values(backlogMap).filter((e) => e.status === 'up_next').length;

  const setGameBacklogStatus = useCallback(
    async (
      gameId: string,
      title: string,
      status: BacklogStatus | null
    ): Promise<{ ok: boolean; notice?: string }> => {
      if (status === 'up_next') {
        const alreadyUpNext = backlogMap[gameId]?.status === 'up_next';
        const count = Object.values(backlogMap).filter((e) => e.status === 'up_next').length;
        if (!alreadyUpNext && count >= MAX_UP_NEXT_QUEUE) {
          return {
            ok: false,
            notice: `Up Next queue is capped at ${MAX_UP_NEXT_QUEUE} games to prevent choice paralysis. Move or complete one first.`,
          };
        }
      }

      const sanitizedGameId = gameId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64);
      setBacklogMap((prev) => {
        const next = { ...prev };
        if (!status) {
          delete next[gameId];
        } else {
          next[gameId] = {
            gameId,
            status,
            title: title.slice(0, 120),
            updatedAtMs: Date.now(),
          };
        }
        return next;
      });

      if (!user || !user.emailVerified) {
        return { ok: true };
      }
      const docId = `${user.uid}_${sanitizedGameId}`.slice(0, 128);
      const docPath = `userGameLists/${docId}`;
      try {
        if (!status) {
          await deleteDoc(doc(db, 'userGameLists', docId));
        } else {
          await setDoc(doc(db, 'userGameLists', docId), {
            ownerUid: user.uid,
            gameId: sanitizedGameId,
            title: title.slice(0, 120),
            status,
            updatedAt: serverTimestamp(),
          });
        }
        return { ok: true };
      } catch (err) {
        reportFirestoreError(err, status ? OperationType.WRITE : OperationType.DELETE, docPath);
        return { ok: true };
      }
    },
    [backlogMap, user]
  );

  const exportBacklogJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      source: "GAMER's PARADISE",
      pcRig: savedPcRig,
      backlog: Object.values(backlogMap),
    };
    return JSON.stringify(payload, null, 2);
  }, [backlogMap, savedPcRig]);

  const exportBacklogCsv = useCallback(() => {
    const rows = ['gameId,title,status,updatedAt'];
    for (const item of Object.values(backlogMap)) {
      const safeTitle = `"${item.title.replace(/"/g, '""')}"`;
      rows.push(`${item.gameId},${safeTitle},${item.status},${new Date(item.updatedAtMs).toISOString()}`);
    }
    return rows.join('\n');
  }, [backlogMap]);

  const importBacklogJson = useCallback(
    async (jsonText: string): Promise<{ ok: boolean; count: number; error?: string }> => {
      try {
        const parsed = JSON.parse(jsonText) as {
          pcRig?: PcRigProfile;
          backlog?: Array<Partial<BacklogEntry>>;
        };
        if (parsed.pcRig && typeof parsed.pcRig === 'object') {
          setPcRig(parsed.pcRig);
        }
        const rawList = Array.isArray(parsed.backlog) ? parsed.backlog : [];
        let imported = 0;
        let upNextUsed = 0;
        const nextMap: Record<string, BacklogEntry> = {};
        for (const item of rawList.slice(0, 200)) {
          if (typeof item.gameId !== 'string' || !item.gameId.trim()) continue;
          let st: BacklogStatus = isBacklogStatus(item.status) ? item.status : 'wishlist';
          if (st === 'up_next') {
            if (upNextUsed >= MAX_UP_NEXT_QUEUE) {
              st = 'wishlist';
            } else {
              upNextUsed += 1;
            }
          }
          nextMap[item.gameId] = {
            gameId: item.gameId.slice(0, 64),
            title: typeof item.title === 'string' && item.title.trim() ? item.title.slice(0, 120) : item.gameId,
            status: st,
            updatedAtMs: typeof item.updatedAtMs === 'number' ? item.updatedAtMs : Date.now(),
          };
          imported += 1;
        }
        if (imported === 0 && !parsed.pcRig) {
          return { ok: false, count: 0, error: 'No valid backlog entries or rig profile found in JSON.' };
        }
        setBacklogMap((prev) => ({ ...prev, ...nextMap }));
        return { ok: true, count: imported };
      } catch {
        return { ok: false, count: 0, error: 'Invalid JSON file format.' };
      }
    },
    [setPcRig]
  );

  const toggleCompareGame = useCallback(
    (gameId: string): { added: boolean; replaced?: boolean } => {
      const exists = compareIds.includes(gameId);
      const replaced = !exists && compareIds.length >= MAX_COMPARE_GAMES;
      setCompareIds((prev) => {
        if (prev.includes(gameId)) {
          return prev.filter((id) => id !== gameId);
        }
        if (prev.length >= MAX_COMPARE_GAMES) {
          return [...prev.slice(1), gameId];
        }
        return [...prev, gameId];
      });
      return { added: !exists, replaced };
    },
    [compareIds]
  );

  const removeCompareGame = useCallback((gameId: string) => {
    setCompareIds((prev) => prev.filter((id) => id !== gameId));
  }, []);

  const clearCompareGames = useCallback(() => {
    setCompareIds([]);
    setCompareDrawerOpen(false);
  }, []);

  const setCompareIdsDirect = useCallback((ids: string[]) => {
    setCompareIds(Array.from(new Set(ids)).slice(0, MAX_COMPARE_GAMES));
  }, []);

  return (
    <GamerToolsContext.Provider
      value={{
        pcRig,
        savedPcRig,
        setPcRig,
        isSimulatingRig,
        simulatedBuildId,
        simulatedBuildLabel,
        startRigSimulation,
        exitRigSimulation,
        rigModalOpen,
        setRigModalOpen,
        backlogMap,
        upNextCount,
        setGameBacklogStatus,
        exportBacklogJson,
        exportBacklogCsv,
        importBacklogJson,
        backlogDrawerOpen,
        setBacklogDrawerOpen,
        compareIds,
        toggleCompareGame,
        removeCompareGame,
        clearCompareGames,
        setCompareIdsDirect,
        compareDrawerOpen,
        setCompareDrawerOpen,
        focusedGameId,
        setFocusedGameId,
        steamSync,
        steamSyncLoading,
        steamSyncError,
        hideOwnedGames,
        setHideOwnedGames,
        syncSteamProfile,
        clearSteamSync,
        liveEpicFreeTitles,
        setLiveEpicFreeTitles,
        wrappedModalOpen,
        setWrappedModalOpen,
        myReviewsCount,
        myHelpfulVotesCount,
        refreshProgressionStats,
      }}
    >
      {children}
    </GamerToolsContext.Provider>
  );
}

export function useGamerTools(): GamerToolsContextValue {
  const ctx = useContext(GamerToolsContext);
  if (!ctx) {
    throw new Error('useGamerTools must be used inside GamerToolsProvider');
  }
  return ctx;
}
