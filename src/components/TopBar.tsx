import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  Command,
  GitCompareArrows,
  LogIn,
  Search,
  Settings,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { type ReleaseCategory } from '../types/release';
import type { StudioEntry, StudioGame } from '../data/studioGames';
import { GPLogoMark } from './GPLogoMark';
import { usePreferences } from '../context/PreferencesContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { SettingsMenu } from './SettingsMenu';
import { GlobalGameSearchBar } from './GlobalGameSearchBar';
import { playClickSnap, setUiAudioEnabled } from '../utils/uiAudio';

interface TopBarProps {
  isOwner: boolean;
  isSignedIn: boolean;
  userName?: string | null;
  authBusy: boolean;
  onSelectCategory: (cat: ReleaseCategory | 'all') => void;
  onNavigateSection?: (sectionId: string, category?: ReleaseCategory | 'all') => void;
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onBrowseAllWithQuery?: (query: string) => void;
  onOpenCommandPalette?: () => void;
  onOpenUpload: () => void;
  onSignIn: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  isOwner,
  isSignedIn,
  userName,
  authBusy,
  onSelectCategory,
  onNavigateSection,
  onSelectGame,
  onBrowseAllWithQuery,
  onOpenCommandPalette,
  onOpenUpload,
  onSignIn,
}) => {
  const { selectedAvatar, uiAudioEnabled, setUiAudio } = usePreferences();
  const {
    backlogMap,
    setBacklogDrawerOpen,
    compareIds,
    setCompareDrawerOpen,
  } = useGamerTools();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const savedCount = Object.keys(backlogMap).length;

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const handleNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string,
    category?: ReleaseCategory | 'all'
  ) => {
    if (onNavigateSection) {
      e.preventDefault();
      onNavigateSection(sectionId, category);
    } else if (category) {
      onSelectCategory(category);
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/[0.11] bg-white/82 dark:bg-[#100F18]/78 backdrop-blur-2xl shadow-[inset_0_-1px_0_rgba(255,255,255,0.06),0_10px_30px_-14px_rgba(0,0,0,0.45)] transition-colors duration-200">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-3 sm:px-6 py-2.5 sm:py-3">
          {/* Zone 1: Brand Wordmark + Logo */}
          <a
            href="#top"
            onClick={(e) => handleNav(e, 'top', 'all')}
            className="inline-flex items-center gap-2 sm:gap-2.5 font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A855F7]"
          >
            <GPLogoMark size="sm" />
            <span>GAMER&apos;s PARADISE</span>
          </a>

          {/* Zone 2: Clean Unboxed Primary Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-6 xl:gap-8 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#discovery-lab"
              onClick={(e) => handleNav(e, 'discovery-lab')}
              className="hover:text-[#6D28D9] dark:hover:text-purple-300 transition-colors whitespace-nowrap shrink-0"
            >
              Discovery Lab
            </a>
            <a
              href="#goty-hall-of-fame"
              onClick={(e) => handleNav(e, 'goty-hall-of-fame')}
              className="gp-gold-text font-semibold hover:brightness-125 transition-all whitespace-nowrap shrink-0"
            >
              GOTY
            </a>
            <a
              href="#studios"
              onClick={(e) => handleNav(e, 'studios')}
              className="hover:text-[#6D28D9] dark:hover:text-purple-300 transition-colors whitespace-nowrap shrink-0"
            >
              Games
            </a>
            <a
              href="#deals-news"
              onClick={(e) => handleNav(e, 'deals-news')}
              className="hover:text-[#6D28D9] dark:hover:text-purple-300 transition-colors whitespace-nowrap shrink-0"
            >
              Deals &amp; News
            </a>
            <a
              href="#catalog"
              onClick={(e) => handleNav(e, 'catalog', 'apps')}
              className="hover:text-[#6D28D9] dark:hover:text-purple-300 transition-colors whitespace-nowrap shrink-0"
            >
              Apps &amp; Builds
            </a>
          </nav>

          {/* Zone 3: Balanced Utility Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search games"
              aria-expanded={searchOpen}
              title="Search PC Games (Press / or Ctrl+K for Command Palette)"
              className={`inline-flex items-center gap-2 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                searchOpen
                  ? 'border-[#7C3AED] bg-[#7C3AED]/15 text-[#6D28D9] dark:text-[#E9D5FF]'
                  : 'border-slate-200 dark:border-purple-300/20 bg-slate-100/80 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/[0.1] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {searchOpen ? (
                <X className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Search className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">Search</span>
              {!searchOpen && (
                <kbd className="hidden xl:inline font-mono text-[10px] text-slate-400 dark:text-slate-400">
                  Ctrl+K
                </kbd>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCompareDrawerOpen(true)}
              aria-label={`Compare up to 4 games (${compareIds.length} of 4 selected)`}
              title="Compare 2–4 Games Side-by-Side (Shortcut: C)"
              className={`inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                compareIds.length > 0
                  ? 'bg-[#7C3AED]/15 text-[#6D28D9] dark:text-[#E9D5FF]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GitCompareArrows className="w-4 h-4 shrink-0" />
              {compareIds.length > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-bold">
                  {compareIds.length}/4
                </span>
              )}
            </button>

            <button
              type="button"
              data-gp-wishlist-target="true"
              onClick={() => setBacklogDrawerOpen(true)}
              aria-label={`Wishlist and backlog (${savedCount} saved)`}
              title="Wishlist & Backlog Dashboard (Shortcut: W)"
              className={`inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                savedCount > 0
                  ? 'text-[#6D28D9] dark:text-[#E9D5FF] hover:bg-purple-500/15'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Bookmark
                className={`w-4 h-4 shrink-0 ${
                  savedCount > 0 ? 'text-[#7C3AED] dark:text-[#C084FC] fill-current' : ''
                }`}
              />
              {savedCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] font-bold">
                  {savedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !uiAudioEnabled;
                setUiAudioEnabled(next);
                setUiAudio(next);
                if (next) playClickSnap();
              }}
              aria-pressed={uiAudioEnabled}
              aria-label={uiAudioEnabled ? 'Mute UI sound effects' : 'Enable UI sound effects'}
              title={uiAudioEnabled ? 'UI Sound Effects: On (Click to mute)' : 'UI Sound Effects: Muted (Click to enable subtle hover & wheel ticks)'}
              className={`inline-flex items-center justify-center rounded-xl p-1.5 text-xs transition-colors shrink-0 ${
                uiAudioEnabled
                  ? 'bg-[#7C3AED]/15 text-[#6D28D9] dark:text-[#E9D5FF]'
                  : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {uiAudioEnabled ? (
                <Volume2 className="w-4 h-4 shrink-0" />
              ) : (
                <VolumeX className="w-4 h-4 shrink-0" />
              )}
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={onOpenUpload}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                Upload
              </button>
            )}

            {isSignedIn ? (
              <button
                type="button"
                onClick={() => setSettingsOpen((prev) => !prev)}
                aria-expanded={settingsOpen}
                aria-label="Open profile and settings menu"
                className="inline-flex items-center gap-1.5 rounded-full sm:rounded-xl border border-slate-200 dark:border-purple-300/20 bg-slate-100/90 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/[0.12] pl-1 pr-2 sm:pl-1.5 sm:pr-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
              >
                <img
                  src={selectedAvatar.portraitUrl}
                  alt={selectedAvatar.characterName}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover object-top bg-gradient-to-b from-[#2A1F47] to-[#110E1A] border border-[#7C3AED]/50 dark:border-[#C084FC]/60 shrink-0"
                />
                <span className="hidden md:inline max-w-[140px] truncate">
                  {userName || selectedAvatar.characterName.split(' ')[0]}
                </span>
                <Settings className="w-3.5 h-3.5 text-slate-600 dark:text-[#C084FC] shrink-0" />
                <ChevronDown className="w-3 h-3 opacity-60 shrink-0 hidden sm:inline" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setSettingsOpen((prev) => !prev)}
                  aria-expanded={settingsOpen}
                  aria-label="Open settings menu"
                  title="Settings (Scale, Dark Mode & PC Specs)"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 dark:border-purple-300/20 bg-slate-100/90 dark:bg-white/[0.06] hover:bg-slate-200/80 dark:hover:bg-white/[0.12] p-1.5 sm:p-2 text-slate-700 dark:text-slate-200 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authBusy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  {authBusy ? 'Signing In...' : 'Sign In'}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Clean Expandable Search Bar (Never Squished or Overlapping) */}
        {searchOpen && (
          <div className="animate-panel-pop border-t border-slate-200/80 dark:border-purple-300/10 px-3 sm:px-6 py-2.5 bg-white/95 dark:bg-[#14121D]/95">
            <div className="mx-auto max-w-3xl flex items-center gap-2.5">
              <div className="flex-1 min-w-0">
                <GlobalGameSearchBar
                  autoFocus
                  onSelectGame={(game, studio) => {
                    setSearchOpen(false);
                    onSelectGame(game, studio);
                  }}
                  onBrowseAllWithQuery={(q) => {
                    setSearchOpen(false);
                    onBrowseAllWithQuery?.(q);
                  }}
                />
              </div>
              {onOpenCommandPalette && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    onOpenCommandPalette();
                  }}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-purple-300/20 bg-slate-100 dark:bg-white/[0.06] hover:bg-[#7C3AED] hover:text-white hover:border-[#7C3AED] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Command className="w-3.5 h-3.5" />
                  Quick Jump
                  <span className="font-mono text-[10px] opacity-75">Ctrl+K</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search bar"
                className="rounded-xl p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </header>

      <SettingsMenu
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenUpload={onOpenUpload}
      />
    </>
  );
};
