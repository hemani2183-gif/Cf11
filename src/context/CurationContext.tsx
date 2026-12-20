import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
import { db, handleFirestoreError, OperationType, reportFirestoreError } from '../lib/firebase';
import { useAuth } from './AuthContext';

export type BannerAccent = 'emerald' | 'amber' | 'violet';

export interface SiteCurationConfig {
  pinnedGameId: string;
  pinnedHeadline: string;
  pinnedEnabled: boolean;
  bannerEnabled: boolean;
  bannerMessage: string;
  bannerTargetUrl: string;
  bannerGameId: string;
  bannerAccent: BannerAccent;
}

export interface EditorPickEntry {
  gameId: string;
  note: string;
  updatedAtMs: number;
}

const DEFAULT_CURATION: SiteCurationConfig = {
  pinnedGameId: '',
  pinnedHeadline: '',
  pinnedEnabled: false,
  bannerEnabled: false,
  bannerMessage: '',
  bannerTargetUrl: '',
  bannerGameId: '',
  bannerAccent: 'violet',
};

const BANNER_DISMISS_PREFIX = 'gp_banner_dismissed_v1:';
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;

function sanitizeBannerTargetUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^#[a-zA-Z0-9_\-=&%]+$/.test(trimmed)) return trimmed;
  return '';
}

function getBannerSignature(cfg: SiteCurationConfig): string {
  return `${cfg.bannerAccent}|${cfg.bannerMessage.trim()}|${cfg.bannerGameId.trim()}|${cfg.bannerTargetUrl.trim()}`;
}

function readBannerDismissed(sig: string): boolean {
  if (typeof window === 'undefined' || !sig) return false;
  try {
    return window.sessionStorage.getItem(`${BANNER_DISMISS_PREFIX}${sig}`) === '1';
  } catch {
    return false;
  }
}

interface CurationContextValue {
  curation: SiteCurationConfig;
  curationLoaded: boolean;
  editorPicksMap: Record<string, EditorPickEntry>;
  editorPicksList: EditorPickEntry[];
  bannerDismissed: boolean;
  dismissBanner: () => void;
  saveCuration: (next: Partial<SiteCurationConfig>) => Promise<void>;
  saveEditorPick: (gameId: string, note: string) => Promise<void>;
  removeEditorPick: (gameId: string) => Promise<void>;
}

const CurationContext = createContext<CurationContextValue | null>(null);

export const CurationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, isOwner } = useAuth();
  const [curation, setCuration] = useState<SiteCurationConfig>(DEFAULT_CURATION);
  const [curationLoaded, setCurationLoaded] = useState(false);
  const [editorPicksMap, setEditorPicksMap] = useState<Record<string, EditorPickEntry>>({});
  const [dismissedSig, setDismissedSig] = useState<string>('');

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    let retried = false;
    let retryTimer: number | null = null;
    let activeUnsub: (() => void) | null = null;

    const subscribe = () => {
      if (cancelled) return;
      const ref = doc(db, 'siteConfig', 'curation');
      activeUnsub = onSnapshot(
        ref,
        (snap) => {
          if (!snap.exists()) {
            setCuration(DEFAULT_CURATION);
            setCurationLoaded(true);
            return;
          }
          const data = snap.data();
          const accentRaw = String(data.bannerAccent || 'violet');
          const safeAccent: BannerAccent =
            accentRaw === 'emerald' || accentRaw === 'amber' ? accentRaw : 'violet';
          const next: SiteCurationConfig = {
            pinnedGameId: String(data.pinnedGameId || '').slice(0, 80),
            pinnedHeadline: String(data.pinnedHeadline || '').slice(0, 140),
            pinnedEnabled: Boolean(data.pinnedEnabled),
            bannerEnabled: Boolean(data.bannerEnabled),
            bannerMessage: String(data.bannerMessage || '').slice(0, 200),
            bannerTargetUrl: sanitizeBannerTargetUrl(String(data.bannerTargetUrl || '')),
            bannerGameId: String(data.bannerGameId || '').slice(0, 80),
            bannerAccent: safeAccent,
          };
          setCuration(next);
          setCurationLoaded(true);
        },
        (err) => {
          if (!cancelled && !retried) {
            retried = true;
            retryTimer = window.setTimeout(() => {
              subscribe();
            }, 2000);
            return;
          }
          setCurationLoaded(true);
          reportFirestoreError(err, OperationType.GET, 'siteConfig/curation');
        }
      );
    };

    subscribe();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (activeUnsub) activeUnsub();
    };
  }, [authReady]);

  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;
    let retried = false;
    let retryTimer: number | null = null;
    let activeUnsub: (() => void) | null = null;

    const subscribe = () => {
      if (cancelled) return;
      const q = query(
        collection(db, 'editorPicks'),
        where('status', '==', 'active'),
        limit(100)
      );
      activeUnsub = onSnapshot(
        q,
        (snap) => {
          const nextMap: Record<string, EditorPickEntry> = {};
          snap.docs.forEach((docSnap) => {
            const data = docSnap.data();
            const gameId = String(data.gameId || docSnap.id).slice(0, 80);
            const note = String(data.note || '').trim().slice(0, 240);
            if (!gameId || !note) return;
            nextMap[gameId] = {
              gameId,
              note,
              updatedAtMs: data.updatedAt?.toMillis?.() || 0,
            };
          });
          setEditorPicksMap(nextMap);
        },
        (err) => {
          if (!cancelled && !retried) {
            retried = true;
            retryTimer = window.setTimeout(() => {
              subscribe();
            }, 2000);
            return;
          }
          reportFirestoreError(err, OperationType.LIST, 'editorPicks');
        }
      );
    };

    subscribe();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (activeUnsub) activeUnsub();
    };
  }, [authReady]);

  const currentBannerSig = useMemo(() => getBannerSignature(curation), [curation]);

  const bannerDismissed = useMemo(() => {
    if (!curation.bannerEnabled || !curation.bannerMessage.trim()) return true;
    if (dismissedSig === currentBannerSig) return true;
    return readBannerDismissed(currentBannerSig);
  }, [curation.bannerEnabled, curation.bannerMessage, dismissedSig, currentBannerSig]);

  const dismissBanner = useCallback(() => {
    if (!currentBannerSig) return;
    setDismissedSig(currentBannerSig);
    try {
      window.sessionStorage.setItem(`${BANNER_DISMISS_PREFIX}${currentBannerSig}`, '1');
    } catch {
      // Ignore storage quota issues
    }
  }, [currentBannerSig]);

  const saveCuration = useCallback(
    async (patch: Partial<SiteCurationConfig>) => {
      if (!isOwner) {
        throw new Error('Only the verified hub owner can update live site curation.');
      }
      const merged: SiteCurationConfig = {
        pinnedGameId: String(patch.pinnedGameId ?? curation.pinnedGameId).trim().slice(0, 80),
        pinnedHeadline: String(patch.pinnedHeadline ?? curation.pinnedHeadline).trim().slice(0, 140),
        pinnedEnabled: Boolean(patch.pinnedEnabled ?? curation.pinnedEnabled),
        bannerEnabled: Boolean(patch.bannerEnabled ?? curation.bannerEnabled),
        bannerMessage: String(patch.bannerMessage ?? curation.bannerMessage).trim().slice(0, 200),
        bannerTargetUrl: sanitizeBannerTargetUrl(
          String(patch.bannerTargetUrl ?? curation.bannerTargetUrl)
        ),
        bannerGameId: String(patch.bannerGameId ?? curation.bannerGameId).trim().slice(0, 80),
        bannerAccent: patch.bannerAccent ?? curation.bannerAccent,
      };
      if (merged.pinnedGameId && !SAFE_ID_RE.test(merged.pinnedGameId)) {
        throw new Error('Invalid pinned game ID format.');
      }
      if (merged.bannerGameId && !SAFE_ID_RE.test(merged.bannerGameId)) {
        throw new Error('Invalid banner game ID format.');
      }
      if (merged.pinnedEnabled && !merged.pinnedGameId) {
        throw new Error('Pick a game before enabling Game of the Week.');
      }
      if (merged.bannerEnabled && !merged.bannerMessage) {
        throw new Error('Enter a short announcement message before enabling the banner.');
      }

      try {
        await setDoc(doc(db, 'siteConfig', 'curation'), {
          ...merged,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteConfig/curation');
      }
    },
    [curation, isOwner]
  );

  const saveEditorPick = useCallback(
    async (rawGameId: string, rawNote: string) => {
      if (!isOwner) {
        throw new Error('Only the verified hub owner can manage Editor’s Picks.');
      }
      const gameId = rawGameId.trim().slice(0, 80);
      const note = rawNote.trim().slice(0, 240);
      if (!SAFE_ID_RE.test(gameId)) {
        throw new Error('Select a valid game first.');
      }
      if (note.length < 1) {
        throw new Error('Write a short Editor’s Pick blurb (up to 240 characters).');
      }
      try {
        await setDoc(doc(db, 'editorPicks', gameId), {
          gameId,
          note,
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `editorPicks/${gameId}`);
      }
    },
    [isOwner]
  );

  const removeEditorPick = useCallback(
    async (rawGameId: string) => {
      if (!isOwner) {
        throw new Error('Only the verified hub owner can remove Editor’s Picks.');
      }
      const gameId = rawGameId.trim().slice(0, 80);
      if (!SAFE_ID_RE.test(gameId)) return;
      try {
        await deleteDoc(doc(db, 'editorPicks', gameId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `editorPicks/${gameId}`);
      }
    },
    [isOwner]
  );

  const editorPicksList = useMemo(
    () =>
      Object.values(editorPicksMap).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [editorPicksMap]
  );

  const value = useMemo<CurationContextValue>(
    () => ({
      curation,
      curationLoaded,
      editorPicksMap,
      editorPicksList,
      bannerDismissed,
      dismissBanner,
      saveCuration,
      saveEditorPick,
      removeEditorPick,
    }),
    [
      curation,
      curationLoaded,
      editorPicksMap,
      editorPicksList,
      bannerDismissed,
      dismissBanner,
      saveCuration,
      saveEditorPick,
      removeEditorPick,
    ]
  );

  return <CurationContext.Provider value={value}>{children}</CurationContext.Provider>;
};

export function useCuration(): CurationContextValue {
  const ctx = useContext(CurationContext);
  if (!ctx) {
    throw new Error('useCuration must be used inside CurationProvider');
  }
  return ctx;
}
