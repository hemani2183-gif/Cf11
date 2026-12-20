import React, { useEffect, useRef } from 'react';
import {
  Award,
  Check,
  Coins,
  Cpu,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserCheck,
  Volume2,
  Wifi,
  X,
  ZoomIn,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import {
  THEME_PRESETS,
  usePreferences,
  type ThemePresetId,
} from '../context/PreferencesContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { playClickSnap, setUiAudioEnabled } from '../utils/uiAudio';
import { OFFICIAL_CHARACTER_AVATARS } from '../data/officialCharacters';
import {
  ACCENT_THEMES,
  CURRENCY_META,
  type AccentColorId,
  type CurrencyCode,
} from '../data/gameIntelligence';
import {
  HANDHELD_PRESETS,
  getEffectiveRigHardware,
  isPcRigComplete,
} from '../utils/pcCompatibility';
import {
  RANK_FRAMES,
  calculateGamerXp,
  isFrameUnlocked,
} from '../utils/progression';
import { AvatarWithFrame } from './AvatarWithFrame';

interface SettingsMenuProps {
  open: boolean;
  onClose: () => void;
  onOpenUpload: () => void;
  onOpenCuration?: () => void;
}

const SCALE_PRESETS = [75, 100, 125, 150];

export const SettingsMenu: React.FC<SettingsMenuProps> = ({
  open,
  onClose,
  onOpenUpload,
  onOpenCuration,
}) => {
  const { user, isOwner, authBusy, signInWithGoogle, signOutUser } = useAuth();
  const {
    themeMode,
    uiScale,
    avatarId,
    selectedAvatar,
    currency,
    accentColor,
    themePreset,
    reducedMotion,
    uiAudioEnabled,
    layoutMode,
    showSideCharacters,
    selectedFrameId,
    dailyStreak,
    dailySolvedCount,
    internetMbps,
    weeklyPlayHours,
    syncingPrefs,
    toggleThemeMode,
    setUiScale,
    setAvatarId,
    setCurrency,
    setAccentColor,
    setThemePreset,
    setReducedMotion,
    setUiAudio,
    setLayoutMode,
    setShowSideCharacters,
    setSelectedFrameId,
    setInternetMbps,
    setWeeklyPlayHours,
    resetPreferences,
  } = usePreferences();
  const {
    savedPcRig: pcRig,
    isSimulatingRig,
    simulatedBuildLabel,
    setRigModalOpen,
    backlogMap,
    myReviewsCount,
    myHelpfulVotesCount,
    setWrappedModalOpen,
  } = useGamerTools();
  const { removedEntries, restoringGameId, restoreGame } = useCatalog();
  const rigConfigured = isPcRigComplete(pcRig);
  const effRig = getEffectiveRigHardware(pcRig);

  const playedGamesCount = Object.values(backlogMap).filter((e) => e.status === 'played').length;
  const xpStats = calculateGamerXp({
    reviewsCount: myReviewsCount,
    helpfulVotesCount: myHelpfulVotesCount,
    dailySolvedCount,
    dailyStreak,
    playedGamesCount,
  });

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-start justify-center sm:justify-end bg-black/50 backdrop-blur-[2px] p-0 sm:pt-16 sm:pr-6"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Site Settings & Profile Menu"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full sm:w-[400px] max-h-[88vh] sm:max-h-[84vh] rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Display &amp; Account Settings
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {syncingPrefs
                ? 'Saving preferences...'
                : 'Applies across GAMER’s PARADISE only'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings menu"
            className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* 1. Account Section */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 space-y-3">
            <div className="flex items-center gap-3 min-w-0">
              <AvatarWithFrame
                src={selectedAvatar.portraitUrl}
                alt={selectedAvatar.characterName}
                frameId={selectedFrameId}
                size="lg"
              />

              <div className="min-w-0 flex-1">
                {user ? (
                  <>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
                      <span className="truncate">{user.displayName || 'PC Gamer'}</span>
                      {isOwner && (
                        <ShieldCheck
                          className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC] shrink-0"
                          aria-label="Verified Owner"
                        />
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                      {user.email}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      Guest Explorer
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Sign in with Google to save avatar &amp; post reviews
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {user ? (
                <>
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUpload();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload Release
                    </button>
                  )}
                  {isOwner && onOpenCuration && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCuration();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      Owner Curation Studio
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      void signOutUser();
                      onClose();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap disabled:opacity-50"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void signInWithGoogle()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  {authBusy ? 'Signing In...' : 'Sign in with Google'}
                </button>
              )}
            </div>
          </div>

          {/* 1b. Reviewer Rank, XP Bar, Avatar Frame Picker & My GP Wrapped */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Award className="w-4 h-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <div className={`text-xs font-bold truncate ${xpStats.currentRank.badgeColorClass}`}>
                    {xpStats.currentRank.rankTitle}
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {xpStats.totalXp.toLocaleString()} XP
                    {xpStats.nextRank
                      ? ` · ${xpStats.nextRank.minXp - xpStats.totalXp} to ${xpStats.nextRank.rankTitle}`
                      : ' · Max Rank'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  setWrappedModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#7C3AED] to-[#EC4899] hover:brightness-110 px-2.5 py-1.5 text-[11px] font-semibold text-white whitespace-nowrap shrink-0 transition-all"
              >
                <Sparkles className="w-3 h-3" />
                My GP Wrapped
              </button>
            </div>

            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#F59E0B] transition-all duration-500"
                style={{ width: `${xpStats.progressPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>{xpStats.reviewsCount} reviews (+{xpStats.reviewsXp})</span>
              <span>{xpStats.helpfulVotesCount} helpful (+{xpStats.helpfulVotesXp})</span>
              <span>{xpStats.dailySolvedCount} daily (+{xpStats.dailyXp + xpStats.streakBonusXp})</span>
              <span>{xpStats.playedGamesCount} played (+{xpStats.playedXp})</span>
            </div>

            <div className="space-y-1.5 pt-1 border-t border-slate-200/80 dark:border-white/[0.06]">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                Avatar Frame Picker
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {RANK_FRAMES.map((frame) => {
                  const unlocked = isFrameUnlocked(frame.id, xpStats.totalXp);
                  const active = selectedFrameId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setSelectedFrameId(frame.id)}
                      title={
                        unlocked
                          ? `${frame.rankTitle} — ${frame.frameLabel}`
                          : `Unlock at ${frame.minXp} XP (${frame.rankTitle})`
                      }
                      aria-label={
                        unlocked
                          ? `Equip ${frame.rankTitle} frame`
                          : `${frame.rankTitle} frame locked, requires ${frame.minXp} XP`
                      }
                      aria-pressed={active}
                      className={`relative flex flex-col items-center gap-1 rounded-lg p-1.5 border text-[9px] font-semibold transition-all ${
                        active
                          ? 'border-[#7C3AED] dark:border-[#C084FC] bg-white dark:bg-white/[0.1]'
                          : unlocked
                            ? 'border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] hover:border-purple-400/50'
                            : 'border-slate-200/60 dark:border-white/[0.06] bg-slate-200/40 dark:bg-white/[0.02] opacity-55 cursor-not-allowed'
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center p-[2px]"
                        style={{ background: frame.swatchGradient }}
                      >
                        <span className="w-full h-full rounded-full bg-[#120F1D] flex items-center justify-center">
                          {unlocked ? (
                            active ? <Check className="w-2.5 h-2.5 text-white" /> : null
                          ) : (
                            <Lock className="w-2.5 h-2.5 text-slate-400" />
                          )}
                        </span>
                      </span>
                      <span className="truncate w-full text-center font-mono">
                        {unlocked ? frame.rankTitle.split(' ')[0] : `${frame.minXp}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Dark Mode On / Off */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {themeMode === 'dark' ? (
                <Moon className="w-4 h-4 text-[#C084FC] shrink-0" />
              ) : (
                <Sun className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  Dark Mode
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {themeMode === 'dark' ? 'On · Windows 11 Obsidian' : 'Off · Crisp Daylight Glass'}
                </div>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={themeMode === 'dark'}
              aria-label="Toggle Dark Mode"
              onClick={toggleThemeMode}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] ${
                themeMode === 'dark' ? 'bg-[#7C3AED]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
                  themeMode === 'dark' ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 2b. Regional Storefront Currency Switcher */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Store Currency &amp; Region
                </span>
              </div>
              <span className="font-mono text-[11px] font-bold text-[#6D28D9] dark:text-[#C084FC]">
                {CURRENCY_META[currency].label}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['INR', 'USD', 'EUR'] as CurrencyCode[]).map((code) => {
                const active = currency === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    aria-pressed={active}
                    className={`rounded-lg py-1.5 text-xs font-mono font-semibold border transition-colors ${
                      active
                        ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                        : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {CURRENCY_META[code].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Display Scale (75% - 150%) */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ZoomIn className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC]" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Interface Scale
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold tabular-nums text-[#6D28D9] dark:text-[#C084FC]">
                  {uiScale}%
                </span>
                <button
                  type="button"
                  onClick={resetPreferences}
                  title="Reset display settings to defaults"
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/[0.08] transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>
            </div>

            <input
              type="range"
              min={75}
              max={150}
              step={5}
              value={uiScale}
              onChange={(e) => setUiScale(Number(e.target.value))}
              aria-label="Display Scale Percentage"
              className="w-full accent-[#7C3AED] cursor-pointer"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {SCALE_PRESETS.map((preset) => {
                const active = uiScale === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setUiScale(preset)}
                    className={`rounded-lg py-1.5 text-xs font-mono font-semibold tabular-nums border transition-colors ${
                      active
                        ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                        : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    {preset}%
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3b. Accent Theme, Layout Density & Side Character Backdrop */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC]" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Theme Presets &amp; Layout
                </span>
              </div>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {THEME_PRESETS[themePreset].label}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((presetKey) => {
                const preset = THEME_PRESETS[presetKey];
                const selected = themePreset === presetKey;
                return (
                  <button
                    key={presetKey}
                    type="button"
                    onClick={() => setThemePreset(presetKey)}
                    aria-pressed={selected}
                    className={`flex items-center gap-2 rounded-lg px-2.5 py-2 border text-[11px] font-semibold transition-all text-left ${
                      selected
                        ? 'border-slate-900 dark:border-white bg-white dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-sm'
                        : 'border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/40"
                      style={{
                        backgroundColor: preset.swatch,
                        boxShadow: `0 0 8px ${preset.ring}`,
                      }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              {(Object.keys(ACCENT_THEMES) as AccentColorId[]).map((key) => {
                const theme = ACCENT_THEMES[key];
                const selected = accentColor === key && themePreset !== 'oled-black';
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAccentColor(key)}
                    title={theme.label}
                    aria-label={`Use ${theme.label} accent`}
                    aria-pressed={selected}
                    className={`flex-1 flex items-center justify-center gap-1 rounded-lg py-1.5 border text-[10px] font-semibold transition-all ${
                      selected
                        ? 'border-slate-900 dark:border-white bg-white dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-sm'
                        : 'border-slate-200 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: theme.dotHex }}
                    />
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                aria-pressed={layoutMode === 'grid'}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold border transition-colors ${
                  layoutMode === 'grid'
                    ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-300'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Card Grid
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('compact')}
                aria-pressed={layoutMode === 'compact'}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold border transition-colors ${
                  layoutMode === 'compact'
                    ? 'bg-[#7C3AED] border-[#7C3AED] text-white'
                    : 'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-700 dark:text-slate-300'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Compact List
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-white/[0.06]">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
                <Eye className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Side Character Renders (2XL)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={showSideCharacters}
                aria-label="Toggle side character backdrop"
                onClick={() => setShowSideCharacters(!showSideCharacters)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  showSideCharacters ? 'bg-[#7C3AED]' : 'bg-slate-300 dark:bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    showSideCharacters ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-white/[0.06]">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
                <Volume2 className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Console UI Sound Effects
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={uiAudioEnabled}
                aria-label="Toggle UI Sound Effects"
                onClick={() => {
                  const next = !uiAudioEnabled;
                  setUiAudioEnabled(next);
                  setUiAudio(next);
                  if (next) playClickSnap();
                }}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  uiAudioEnabled ? 'bg-[#7C3AED]' : 'bg-slate-300 dark:bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    uiAudioEnabled ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/80 dark:border-white/[0.06]">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Reduced Motion
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                aria-label="Toggle Reduced Motion"
                onClick={() => setReducedMotion(!reducedMotion)}
                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  reducedMotion ? 'bg-[#7C3AED]' : 'bg-slate-300 dark:bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    reducedMotion ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200/80 dark:border-white/[0.06]">
              <label className="space-y-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  <Wifi className="w-3 h-3 text-sky-500" />
                  Internet Mbps
                </span>
                <input
                  type="number"
                  min={1}
                  max={10000}
                  value={internetMbps}
                  onChange={(e) => setInternetMbps(Number(e.target.value) || 100)}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  Weekly Play Hrs
                </span>
                <input
                  type="number"
                  min={1}
                  max={168}
                  value={weeklyPlayHours}
                  onChange={(e) => setWeeklyPlayHours(Number(e.target.value) || 10)}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-white"
                />
              </label>
            </div>
          </div>

          {/* 4. Website-Only Profile Photo Picker (Official Game Characters Only) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC]" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Website Profile Avatar
                </span>
              </div>
              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                Character Portraits ({OFFICIAL_CHARACTER_AVATARS.length})
              </span>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Selected: <strong className="text-slate-800 dark:text-slate-200">{selectedAvatar.characterName}</strong> ({selectedAvatar.gameTitle}). Only changes your avatar on this website.
            </p>

            <div className="grid grid-cols-4 gap-2">
              {OFFICIAL_CHARACTER_AVATARS.map((char) => {
                const isSelected = char.id === avatarId;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => setAvatarId(char.id)}
                    title={`${char.characterName} — ${char.gameTitle}`}
                    aria-label={`Select ${char.characterName} avatar`}
                    aria-pressed={isSelected}
                    className={`group relative aspect-[3/4] rounded-lg overflow-hidden border bg-gradient-to-b from-[#271E42] via-[#181326] to-[#0F0C18] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#A855F7] ${
                      isSelected
                        ? 'border-[#7C3AED] dark:border-[#C084FC] ring-2 ring-[#7C3AED]/60 dark:ring-[#C084FC]/60 scale-[1.02]'
                        : 'border-slate-300 dark:border-white/12 opacity-90 hover:opacity-100 hover:border-purple-400/60'
                    }`}
                  >
                    <img
                      src={char.portraitUrl}
                      alt={char.characterName}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-top pt-1"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-1 py-1">
                      <div className="text-[9px] font-semibold text-white truncate leading-tight">
                        {char.shortName || char.characterName.split(' ')[0]}
                      </div>
                    </div>
                    {isSelected && (
                      <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#7C3AED] text-white flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5. My PC Specs & Handheld Mode */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Cpu className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  My PC &amp; Handheld Rig
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {isSimulatingRig
                    ? `Simulating: ${simulatedBuildLabel}`
                    : rigConfigured
                      ? effRig.handheld !== 'desktop'
                        ? `${HANDHELD_PRESETS[effRig.handheld].shortLabel} · ${effRig.ramGb} GB · ${effRig.resolution.toUpperCase()}`
                        : `${effRig.gpuText} · ${effRig.ramGb} GB · ${effRig.resolution.toUpperCase()}`
                      : 'Save once for automatic live FPS tags'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                setRigModalOpen(true);
              }}
              className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              {rigConfigured ? 'Edit Rig' : 'Set Rig'}
            </button>
          </div>

          {/* 6. Removed / Hidden Games Manager */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  Removed Games
                </span>
              </div>
              <span className="font-mono text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {removedEntries.length}
              </span>
            </div>

            {removedEntries.length === 0 ? (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                No removed games. Click the trash icon on any game card or detail page to remove a title.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                {removedEntries.map((entry) => {
                  const restoring = restoringGameId === entry.gameId;
                  return (
                    <div
                      key={`${entry.scope}-${entry.gameId}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200/80 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.04] px-2.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                          {entry.title}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          {entry.studioName} · {entry.scope === 'global' ? 'Hidden for Everyone' : 'Hidden on This Browser'}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={restoring}
                        onClick={() => void restoreGame(entry.gameId, entry.scope)}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 px-2 py-1 text-[10px] font-semibold text-white transition-colors shrink-0 disabled:opacity-50"
                      >
                        {restoring ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3 h-3" />
                        )}
                        Restore
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-white/[0.08] text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Monitor className="w-3.5 h-3.5" />
              GAMER&apos;s PARADISE Preferences
            </span>
            <span className="font-mono">{uiScale}% · {themeMode === 'dark' ? 'Dark' : 'Light'}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
