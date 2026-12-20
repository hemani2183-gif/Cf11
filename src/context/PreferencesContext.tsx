import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { useAuth } from './AuthContext';
import {
  findCharacterAvatarById,
  OFFICIAL_CHARACTER_AVATARS,
  type OfficialCharacterAvatar,
} from '../data/officialCharacters';
import type { AccentColorId, CurrencyCode } from '../data/gameIntelligence';
import { ACCENT_THEMES } from '../data/gameIntelligence';
import {
  DEFAULT_PC_RIG,
  type HandheldProfile,
  type PcRigProfile,
  type TargetResolution,
} from '../utils/pcCompatibility';
import { setUiAudioEnabled, setUiAudioReducedMotion } from '../utils/uiAudio';
import {
  getYesterdayDateKey,
  isValidAvatarFrameId,
  readDailyLocalStats,
  writeDailyLocalStats,
  type AvatarFrameId,
} from '../utils/progression';

export type ThemeMode = 'dark' | 'light';
export type LayoutMode = 'grid' | 'compact';
export type ThemePresetId = 'neon-purple' | 'cyber-amber' | 'emerald-matrix' | 'oled-black';

export const THEME_PRESETS: Record<
  ThemePresetId,
  { id: ThemePresetId; label: string; accent: AccentColorId; oled: boolean; swatch: string; ring: string }
> = {
  'neon-purple': {
    id: 'neon-purple',
    label: 'Neon Purple',
    accent: 'violet',
    oled: false,
    swatch: '#7C3AED',
    ring: '#C084FC',
  },
  'cyber-amber': {
    id: 'cyber-amber',
    label: 'Cyber Amber',
    accent: 'amber',
    oled: false,
    swatch: '#F59E0B',
    ring: '#FCD34D',
  },
  'emerald-matrix': {
    id: 'emerald-matrix',
    label: 'Emerald Matrix',
    accent: 'emerald',
    oled: false,
    swatch: '#10B981',
    ring: '#34D399',
  },
  'oled-black': {
    id: 'oled-black',
    label: 'OLED Pure Black',
    accent: 'violet',
    oled: true,
    swatch: '#000000',
    ring: '#A855F7',
  },
};

interface UxPolishLocalPrefs {
  oledBlack: boolean;
  reducedMotion: boolean;
  uiAudioEnabled: boolean;
}

const UX_POLISH_STORAGE_KEY = 'gp_ux_polish_v1';

function readUxPolishPrefs(): UxPolishLocalPrefs {
  if (typeof window === 'undefined') {
    return { oledBlack: false, reducedMotion: false, uiAudioEnabled: false };
  }
  try {
    const raw = window.localStorage.getItem(UX_POLISH_STORAGE_KEY);
    if (!raw) {
      return { oledBlack: false, reducedMotion: false, uiAudioEnabled: false };
    }
    const parsed = JSON.parse(raw) as Partial<UxPolishLocalPrefs>;
    return {
      oledBlack: Boolean(parsed.oledBlack),
      reducedMotion: Boolean(parsed.reducedMotion),
      uiAudioEnabled: Boolean(parsed.uiAudioEnabled),
    };
  } catch {
    return { oledBlack: false, reducedMotion: false, uiAudioEnabled: false };
  }
}

interface StoredPreferences {
  themeMode: ThemeMode;
  uiScale: number;
  avatarId: string;
  currency: CurrencyCode;
  pcRig: PcRigProfile;
  steamProfileInput: string;
  internetMbps: number;
  weeklyPlayHours: number;
  accentColor: AccentColorId;
  layoutMode: LayoutMode;
  showSideCharacters: boolean;
  selectedFrameId: AvatarFrameId;
  dailyStreak: number;
  dailySolvedCount: number;
  lastDailyDate: string;
}

const STORAGE_KEY = 'gp_user_prefs_v1';
const LEGACY_RIG_KEY = 'gp_pc_rig_v2';

function readLegacyRig(): PcRigProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LEGACY_RIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PcRigProfile>;
    return {
      gpuText: typeof parsed.gpuText === 'string' ? parsed.gpuText : '',
      cpuText: typeof parsed.cpuText === 'string' ? parsed.cpuText : '',
      ramGb: typeof parsed.ramGb === 'string' ? parsed.ramGb : '',
      resolution:
        parsed.resolution === '1440p' || parsed.resolution === '4k' ? parsed.resolution : '1080p',
      handheld:
        parsed.handheld === 'rog-ally' ||
        parsed.handheld === 'legion-go' ||
        parsed.handheld === 'steam-deck'
          ? parsed.handheld
          : 'desktop',
    };
  } catch {
    return null;
  }
}

const DEFAULT_PREFS: StoredPreferences = {
  themeMode: 'dark',
  uiScale: 100,
  avatarId: OFFICIAL_CHARACTER_AVATARS[0].id,
  currency: 'INR',
  pcRig: DEFAULT_PC_RIG,
  steamProfileInput: '',
  internetMbps: 100,
  weeklyPlayHours: 10,
  accentColor: 'violet',
  layoutMode: 'grid',
  showSideCharacters: true,
  selectedFrameId: 'player-one',
  dailyStreak: 0,
  dailySolvedCount: 0,
  lastDailyDate: '',
};

function clampScale(raw: number): number {
  if (!Number.isFinite(raw)) return 100;
  return Math.min(150, Math.max(75, Math.round(raw / 5) * 5));
}

function clampMbps(raw: number): number {
  if (!Number.isFinite(raw)) return 100;
  return Math.min(10000, Math.max(1, Math.round(raw)));
}

function clampWeeklyHours(raw: number): number {
  if (!Number.isFinite(raw)) return 10;
  return Math.min(168, Math.max(0, Math.round(raw)));
}

function isAccentColor(val: unknown): val is AccentColorId {
  return val === 'violet' || val === 'emerald' || val === 'rose' || val === 'amber' || val === 'cyan';
}

function sanitizeRig(raw: Partial<PcRigProfile> | undefined | null): PcRigProfile {
  const res: TargetResolution =
    raw?.resolution === '1440p' || raw?.resolution === '4k' ? raw.resolution : '1080p';
  const hh: HandheldProfile =
    raw?.handheld === 'rog-ally' || raw?.handheld === 'legion-go' || raw?.handheld === 'steam-deck'
      ? raw.handheld
      : 'desktop';
  return {
    gpuText: typeof raw?.gpuText === 'string' ? raw.gpuText.slice(0, 80) : '',
    cpuText: typeof raw?.cpuText === 'string' ? raw.cpuText.slice(0, 80) : '',
    ramGb: typeof raw?.ramGb === 'string' ? raw.ramGb.replace(/[^0-9]/g, '').slice(0, 6) : '',
    resolution: res,
    handheld: hh,
  };
}

function clampDailyCount(raw: number): number {
  if (!Number.isFinite(raw)) return 0;
  return Math.min(9999, Math.max(0, Math.floor(raw)));
}

function sanitizeDateKey(val: unknown): string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val) ? val : '';
}

function readLocalPrefs(): StoredPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const dailyStats = readDailyLocalStats();
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const legacyRig = readLegacyRig();
    if (!raw) {
      return {
        ...DEFAULT_PREFS,
        pcRig: legacyRig || DEFAULT_PC_RIG,
        dailyStreak: clampDailyCount(dailyStats.streak),
        dailySolvedCount: clampDailyCount(dailyStats.solvedCount),
        lastDailyDate: sanitizeDateKey(dailyStats.lastDailyDate),
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredPreferences>;
    return {
      themeMode: parsed.themeMode === 'light' ? 'light' : 'dark',
      uiScale: clampScale(Number(parsed.uiScale ?? 100)),
      avatarId:
        typeof parsed.avatarId === 'string' &&
        OFFICIAL_CHARACTER_AVATARS.some((a) => a.id === parsed.avatarId)
          ? parsed.avatarId
          : DEFAULT_PREFS.avatarId,
      currency:
        parsed.currency === 'USD' || parsed.currency === 'EUR' ? parsed.currency : 'INR',
      pcRig: parsed.pcRig ? sanitizeRig(parsed.pcRig) : legacyRig || DEFAULT_PC_RIG,
      steamProfileInput:
        typeof parsed.steamProfileInput === 'string'
          ? parsed.steamProfileInput.slice(0, 140)
          : '',
      internetMbps: clampMbps(Number(parsed.internetMbps ?? 100)),
      weeklyPlayHours: clampWeeklyHours(Number(parsed.weeklyPlayHours ?? 10)),
      accentColor: isAccentColor(parsed.accentColor) ? parsed.accentColor : 'violet',
      layoutMode: parsed.layoutMode === 'compact' ? 'compact' : 'grid',
      showSideCharacters: parsed.showSideCharacters !== false,
      selectedFrameId: isValidAvatarFrameId(parsed.selectedFrameId)
        ? parsed.selectedFrameId
        : 'player-one',
      dailyStreak: clampDailyCount(Math.max(Number(parsed.dailyStreak ?? 0), dailyStats.streak)),
      dailySolvedCount: clampDailyCount(
        Math.max(Number(parsed.dailySolvedCount ?? 0), dailyStats.solvedCount)
      ),
      lastDailyDate:
        sanitizeDateKey(parsed.lastDailyDate) || sanitizeDateKey(dailyStats.lastDailyDate),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface PreferencesContextValue {
  themeMode: ThemeMode;
  uiScale: number;
  avatarId: string;
  selectedAvatar: OfficialCharacterAvatar;
  currency: CurrencyCode;
  pcRig: PcRigProfile;
  steamProfileInput: string;
  internetMbps: number;
  weeklyPlayHours: number;
  accentColor: AccentColorId;
  themePreset: ThemePresetId;
  oledBlack: boolean;
  reducedMotion: boolean;
  uiAudioEnabled: boolean;
  layoutMode: LayoutMode;
  showSideCharacters: boolean;
  selectedFrameId: AvatarFrameId;
  dailyStreak: number;
  dailySolvedCount: number;
  lastDailyDate: string;
  syncingPrefs: boolean;
  setThemeMode: (mode: ThemeMode) => void;
  toggleThemeMode: () => void;
  setUiScale: (scale: number) => void;
  setAvatarId: (id: string) => void;
  setCurrency: (currency: CurrencyCode) => void;
  setPcRig: (rig: PcRigProfile) => void;
  setSteamProfileInput: (value: string) => void;
  setInternetMbps: (mbps: number) => void;
  setWeeklyPlayHours: (hours: number) => void;
  setAccentColor: (accent: AccentColorId) => void;
  setThemePreset: (preset: ThemePresetId) => void;
  setReducedMotion: (reduced: boolean) => void;
  setUiAudio: (enabled: boolean) => void;
  setLayoutMode: (layout: LayoutMode) => void;
  setShowSideCharacters: (show: boolean) => void;
  setSelectedFrameId: (frameId: AvatarFrameId) => void;
  recordDailyPuzzleWin: (dateKey: string) => void;
  resetPreferences: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { authReady, user } = useAuth();
  const [prefs, setPrefs] = useState<StoredPreferences>(() => readLocalPrefs());
  const [uxPolish, setUxPolish] = useState<UxPolishLocalPrefs>(() => readUxPolishPrefs());
  const [syncingPrefs, setSyncingPrefs] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.themeMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    if (prefs.themeMode === 'dark' && uxPolish.oledBlack) {
      root.classList.add('gp-oled');
    } else {
      root.classList.remove('gp-oled');
    }

    if (uxPolish.reducedMotion) {
      root.classList.add('gp-reduced-motion');
    } else {
      root.classList.remove('gp-reduced-motion');
    }

    setUiAudioEnabled(uxPolish.uiAudioEnabled);
    setUiAudioReducedMotion(uxPolish.reducedMotion);

    root.style.fontSize = `${(16 * prefs.uiScale) / 100}px`;

    const themeSpec = ACCENT_THEMES[prefs.accentColor] || ACCENT_THEMES.violet;
    root.style.setProperty('--gp-accent-1', themeSpec.primary);
    root.style.setProperty('--gp-accent-2', themeSpec.secondary);
    root.style.setProperty('--gp-accent-glow', themeSpec.glow);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        prefs.themeMode === 'dark' ? (uxPolish.oledBlack ? '#000000' : '#121118') : '#F4F5FB'
      );
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      window.localStorage.setItem(LEGACY_RIG_KEY, JSON.stringify(prefs.pcRig));
      window.localStorage.setItem(UX_POLISH_STORAGE_KEY, JSON.stringify(uxPolish));
      writeDailyLocalStats({
        streak: prefs.dailyStreak,
        solvedCount: prefs.dailySolvedCount,
        lastDailyDate: prefs.lastDailyDate,
      });
    } catch {
      // Ignore storage quota exceptions
    }
  }, [prefs, uxPolish]);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    let cancelled = false;
    const profilePath = `userProfiles/${user.uid}`;
    getDoc(doc(db, 'userProfiles', user.uid))
      .then((snap) => {
        if (cancelled || !snap.exists()) return;
        const d = snap.data();
        setPrefs((prev) => ({
          themeMode: d.themeMode === 'light' || d.themeMode === 'dark' ? d.themeMode : prev.themeMode,
          uiScale: typeof d.uiScale === 'number' ? clampScale(d.uiScale) : prev.uiScale,
          avatarId:
            typeof d.avatarId === 'string' &&
            OFFICIAL_CHARACTER_AVATARS.some((a) => a.id === d.avatarId)
              ? d.avatarId
              : prev.avatarId,
          currency:
            d.currency === 'INR' || d.currency === 'USD' || d.currency === 'EUR'
              ? d.currency
              : prev.currency,
          pcRig: sanitizeRig({
            gpuText: typeof d.rigGpu === 'string' ? d.rigGpu : prev.pcRig.gpuText,
            cpuText: typeof d.rigCpu === 'string' ? d.rigCpu : prev.pcRig.cpuText,
            ramGb: typeof d.rigRamGb === 'string' ? d.rigRamGb : prev.pcRig.ramGb,
            resolution:
              d.rigResolution === '1080p' || d.rigResolution === '1440p' || d.rigResolution === '4k'
                ? d.rigResolution
                : prev.pcRig.resolution,
            handheld:
              d.rigHandheld === 'desktop' ||
              d.rigHandheld === 'rog-ally' ||
              d.rigHandheld === 'legion-go' ||
              d.rigHandheld === 'steam-deck'
                ? d.rigHandheld
                : prev.pcRig.handheld,
          }),
          steamProfileInput:
            typeof d.steamProfileInput === 'string'
              ? d.steamProfileInput.slice(0, 140)
              : prev.steamProfileInput,
          internetMbps: typeof d.internetMbps === 'number' ? clampMbps(d.internetMbps) : prev.internetMbps,
          weeklyPlayHours:
            typeof d.weeklyPlayHours === 'number' ? clampWeeklyHours(d.weeklyPlayHours) : prev.weeklyPlayHours,
          accentColor: isAccentColor(d.accentColor) ? d.accentColor : prev.accentColor,
          layoutMode: d.layoutMode === 'compact' || d.layoutMode === 'grid' ? d.layoutMode : prev.layoutMode,
          showSideCharacters:
            typeof d.showSideCharacters === 'boolean' ? d.showSideCharacters : prev.showSideCharacters,
          selectedFrameId: isValidAvatarFrameId(d.selectedFrameId)
            ? d.selectedFrameId
            : prev.selectedFrameId,
          dailyStreak:
            typeof d.dailyStreak === 'number'
              ? clampDailyCount(Math.max(d.dailyStreak, prev.dailyStreak))
              : prev.dailyStreak,
          dailySolvedCount:
            typeof d.dailySolvedCount === 'number'
              ? clampDailyCount(Math.max(d.dailySolvedCount, prev.dailySolvedCount))
              : prev.dailySolvedCount,
          lastDailyDate:
            sanitizeDateKey(d.lastDailyDate) > prev.lastDailyDate
              ? sanitizeDateKey(d.lastDailyDate)
              : prev.lastDailyDate,
        }));
      })
      .catch((err) => {
        reportFirestoreError(err, OperationType.GET, profilePath);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const scheduleCloudSave = useCallback(
    (nextPrefs: StoredPreferences) => {
      if (!user || !user.emailVerified) return;
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(async () => {
        const profilePath = `userProfiles/${user.uid}`;
        setSyncingPrefs(true);
        try {
          await setDoc(
            doc(db, 'userProfiles', user.uid),
            {
              avatarId: nextPrefs.avatarId,
              themeMode: nextPrefs.themeMode,
              uiScale: nextPrefs.uiScale,
              currency: nextPrefs.currency,
              rigGpu: nextPrefs.pcRig.gpuText.slice(0, 80),
              rigCpu: nextPrefs.pcRig.cpuText.slice(0, 80),
              rigRamGb: nextPrefs.pcRig.ramGb.replace(/[^0-9]/g, '').slice(0, 8),
              rigResolution: nextPrefs.pcRig.resolution || '1080p',
              rigHandheld: nextPrefs.pcRig.handheld || 'desktop',
              steamProfileInput: nextPrefs.steamProfileInput.slice(0, 140),
              internetMbps: nextPrefs.internetMbps,
              weeklyPlayHours: nextPrefs.weeklyPlayHours,
              accentColor: nextPrefs.accentColor,
              layoutMode: nextPrefs.layoutMode,
              showSideCharacters: nextPrefs.showSideCharacters,
              selectedFrameId: nextPrefs.selectedFrameId,
              dailyStreak: clampDailyCount(nextPrefs.dailyStreak),
              dailySolvedCount: clampDailyCount(nextPrefs.dailySolvedCount),
              lastDailyDate: sanitizeDateKey(nextPrefs.lastDailyDate),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (err) {
          reportFirestoreError(err, OperationType.WRITE, profilePath);
        } finally {
          setSyncingPrefs(false);
        }
      }, 450);
    },
    [user]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  const updatePrefs = useCallback(
    (updater: (prev: StoredPreferences) => StoredPreferences) => {
      setPrefs((prev) => {
        const next = updater(prev);
        scheduleCloudSave(next);
        return next;
      });
    },
    [scheduleCloudSave]
  );

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      updatePrefs((prev) => ({ ...prev, themeMode: mode }));
    },
    [updatePrefs]
  );

  const toggleThemeMode = useCallback(() => {
    updatePrefs((prev) => ({
      ...prev,
      themeMode: prev.themeMode === 'dark' ? 'light' : 'dark',
    }));
  }, [updatePrefs]);

  const setUiScale = useCallback(
    (scale: number) => {
      const clamped = clampScale(scale);
      updatePrefs((prev) => ({ ...prev, uiScale: clamped }));
    },
    [updatePrefs]
  );

  const setAvatarId = useCallback(
    (id: string) => {
      if (!OFFICIAL_CHARACTER_AVATARS.some((a) => a.id === id)) return;
      updatePrefs((prev) => ({ ...prev, avatarId: id }));
    },
    [updatePrefs]
  );

  const setCurrency = useCallback(
    (currency: CurrencyCode) => {
      updatePrefs((prev) => ({ ...prev, currency }));
    },
    [updatePrefs]
  );

  const setPcRig = useCallback(
    (rig: PcRigProfile) => {
      const safe = sanitizeRig(rig);
      updatePrefs((prev) => ({ ...prev, pcRig: safe }));
    },
    [updatePrefs]
  );

  const setSteamProfileInput = useCallback(
    (value: string) => {
      updatePrefs((prev) => ({ ...prev, steamProfileInput: value.slice(0, 140) }));
    },
    [updatePrefs]
  );

  const setInternetMbps = useCallback(
    (mbps: number) => {
      updatePrefs((prev) => ({ ...prev, internetMbps: clampMbps(mbps) }));
    },
    [updatePrefs]
  );

  const setWeeklyPlayHours = useCallback(
    (hours: number) => {
      updatePrefs((prev) => ({ ...prev, weeklyPlayHours: clampWeeklyHours(hours) }));
    },
    [updatePrefs]
  );

  const setAccentColor = useCallback(
    (accentColor: AccentColorId) => {
      setUxPolish((prev) => (prev.oledBlack ? { ...prev, oledBlack: false } : prev));
      updatePrefs((prev) => ({ ...prev, accentColor }));
    },
    [updatePrefs]
  );

  const setThemePreset = useCallback(
    (preset: ThemePresetId) => {
      const spec = THEME_PRESETS[preset];
      setUxPolish((prev) => ({ ...prev, oledBlack: spec.oled }));
      updatePrefs((prev) => ({
        ...prev,
        themeMode: spec.oled ? 'dark' : prev.themeMode,
        accentColor: spec.accent,
      }));
    },
    [updatePrefs]
  );

  const setReducedMotion = useCallback((reducedMotion: boolean) => {
    setUxPolish((prev) => ({ ...prev, reducedMotion }));
  }, []);

  const setUiAudio = useCallback((uiAudioEnabled: boolean) => {
    setUxPolish((prev) => ({ ...prev, uiAudioEnabled }));
  }, []);

  const setLayoutMode = useCallback(
    (layoutMode: LayoutMode) => {
      updatePrefs((prev) => ({ ...prev, layoutMode }));
    },
    [updatePrefs]
  );

  const setShowSideCharacters = useCallback(
    (showSideCharacters: boolean) => {
      updatePrefs((prev) => ({ ...prev, showSideCharacters }));
    },
    [updatePrefs]
  );

  const setSelectedFrameId = useCallback(
    (frameId: AvatarFrameId) => {
      if (!isValidAvatarFrameId(frameId)) return;
      updatePrefs((prev) => ({ ...prev, selectedFrameId: frameId }));
    },
    [updatePrefs]
  );

  const recordDailyPuzzleWin = useCallback(
    (dateKey: string) => {
      const safeDate = sanitizeDateKey(dateKey);
      if (!safeDate) return;
      updatePrefs((prev) => {
        if (prev.lastDailyDate === safeDate) return prev;
        const yesterday = getYesterdayDateKey(safeDate);
        const nextStreak = prev.lastDailyDate === yesterday ? prev.dailyStreak + 1 : 1;
        return {
          ...prev,
          dailyStreak: clampDailyCount(nextStreak),
          dailySolvedCount: clampDailyCount(prev.dailySolvedCount + 1),
          lastDailyDate: safeDate,
        };
      });
    },
    [updatePrefs]
  );

  const resetPreferences = useCallback(() => {
    setUxPolish({ oledBlack: false, reducedMotion: false, uiAudioEnabled: false });
    updatePrefs((prev) => ({
      ...DEFAULT_PREFS,
      pcRig: prev.pcRig,
      steamProfileInput: prev.steamProfileInput,
      selectedFrameId: prev.selectedFrameId,
      dailyStreak: prev.dailyStreak,
      dailySolvedCount: prev.dailySolvedCount,
      lastDailyDate: prev.lastDailyDate,
    }));
  }, [updatePrefs]);

  const themePreset: ThemePresetId = uxPolish.oledBlack
    ? 'oled-black'
    : prefs.accentColor === 'amber'
      ? 'cyber-amber'
      : prefs.accentColor === 'emerald'
        ? 'emerald-matrix'
        : 'neon-purple';

  const selectedAvatar = useMemo(
    () => findCharacterAvatarById(prefs.avatarId),
    [prefs.avatarId]
  );

  return (
    <PreferencesContext.Provider
      value={{
        themeMode: prefs.themeMode,
        uiScale: prefs.uiScale,
        avatarId: prefs.avatarId,
        selectedAvatar,
        currency: prefs.currency,
        pcRig: prefs.pcRig,
        steamProfileInput: prefs.steamProfileInput,
        internetMbps: prefs.internetMbps,
        weeklyPlayHours: prefs.weeklyPlayHours,
        accentColor: prefs.accentColor,
        themePreset,
        oledBlack: uxPolish.oledBlack,
        reducedMotion: uxPolish.reducedMotion,
        uiAudioEnabled: uxPolish.uiAudioEnabled,
        layoutMode: prefs.layoutMode,
        showSideCharacters: prefs.showSideCharacters,
        selectedFrameId: prefs.selectedFrameId,
        dailyStreak: prefs.dailyStreak,
        dailySolvedCount: prefs.dailySolvedCount,
        lastDailyDate: prefs.lastDailyDate,
        syncingPrefs,
        setThemeMode,
        toggleThemeMode,
        setUiScale,
        setAvatarId,
        setCurrency,
        setPcRig,
        setSteamProfileInput,
        setInternetMbps,
        setWeeklyPlayHours,
        setAccentColor,
        setThemePreset,
        setReducedMotion,
        setUiAudio,
        setLayoutMode,
        setShowSideCharacters,
        setSelectedFrameId,
        recordDailyPuzzleWin,
        resetPreferences,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used inside PreferencesProvider');
  }
  return ctx;
}
