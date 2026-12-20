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
  X,
} from 'lucide-react';
import { type ReleaseCategory } from '../types/release';
import { HUB_NAV_ITEMS, type HubPageId } from '../types/navigation';
import type { StudioEntry, StudioGame } from '../data/studioGames';
import { GPLogoMark } from './GPLogoMark';
import { usePreferences } from '../context/PreferencesContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { SettingsMenu } from './SettingsMenu';
import { GlobalGameSearchBar } from './GlobalGameSearchBar';
import { AmbientAudioDock } from './AmbientAudioDock';
import { AvatarWithFrame } from './AvatarWithFrame';

interface TopBarProps {
  isOwner: boolean;
  isSignedIn: boolean;
  userName?: string | null;
  authBusy: boolean;
  activePage: HubPageId;
  hasSubViewOpen?: boolean;
  onSelectPage: (page: HubPageId) => void;
  onSelectCategory: (cat: ReleaseCategory | 'all') => void;
  onNavigateSection?: (sectionId: string, category?: ReleaseCategory | 'all') => void;
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onBrowseAllWithQuery?: (query: string) => void;
  onOpenCommandPalette?: () => void;
  onOpenUpload: () => void;
  onOpenCuration?: () => void;
  onSignIn: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  isOwner,
  isSignedIn,
  userName,
  authBusy,
  activePage,
  hasSubViewOpen = false,
  onSelectPage,
  onSelectCategory,
  onNavigateSection,
  onSelectGame,
  onBrowseAllWithQuery,
  onOpenCommandPalette,
  onOpenUpload,
  onOpenCuration,
  onSignIn,
}) => {
  const { selectedAvatar, selectedFrameId } = usePreferences();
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

  const handlePageClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    page: HubPageId
  ) => {
    e.preventDefault();
    if (page === 'apps-builds') {
      onSelectCategory('apps');
    } else if (page === 'home') {
      onSelectCategory('all');
    }
    onSelectPage(page);
  };

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-white/[0.11] bg-white/82 dark:bg-[#100F18]/78 backdrop-blur-2xl shadow-[inset_0_-1px_0_rgba(255,255,255,0.06),0_10px_30px_-14px_rgba(0,0,0,0.45)] transition-colors duration-200">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3 px-3 sm:px-6 py-2.5 sm:py-3">
          {/* Zone 1: Brand Wordmark + Logo */}
          <a
            href="#top"
            onClick={(e) => handlePageClick(e, 'home')}
            className="inline-flex items-center gap-2 sm:gap-2.5 font-display text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A855F7]"
          >
            <GPLogoMark size="sm" />
            <span>GAMER&apos;s PARADISE</span>
          </a>

          {/* Zone 2: Clean Unboxed Primary Navigation (Desktop xl+) */}
          <nav
            aria-label="Primary navigation"
            className="hidden xl:flex items-center gap-4 2xl:gap-6 text-[13px] font-medium text-slate-600 dark:text-slate-300"
          >
            {HUB_NAV_ITEMS.map((item) => {
              const isActive = !hasSubViewOpen && activePage === item.id;
              const isGoty = item.id === 'goty';
              return (
                <a
                  key={item.id}
                  href={item.hash}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => handlePageClick(e, item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-all ${
                    isGoty
                      ? `gp-gold-text font-semibold hover:brightness-125 ${
                          isActive
                            ? 'after:content-[""] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-gradient-to-r after:from-[#FFF3B0] after:via-[#FFD700] after:to-[#F59E0B]'
                            : ''
                        }`
                      : isActive
                        ? 'text-[#6D28D9] dark:text-white font-semibold after:content-[""] after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-[#7C3AED] dark:after:bg-[#C084FC]'
                        : 'hover:text-[#6D28D9] dark:hover:text-purple-300'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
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

            <AmbientAudioDock />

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
                <AvatarWithFrame
                  src={selectedAvatar.portraitUrl}
                  alt={selectedAvatar.characterName}
                  frameId={selectedFrameId}
                  size="xs"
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

        {/* Secondary Horizontal Menu Bar for Tablet, Laptop & Mobile (< xl) */}
        <nav
          aria-label="Section page navigation"
          className="xl:hidden border-t border-slate-200/70 dark:border-white/[0.07] bg-slate-50/75 dark:bg-[#0D0C14]/70"
        >
          <div className="mx-auto max-w-[1280px] flex items-center gap-4 sm:gap-5 px-3 sm:px-6 py-1.5 overflow-x-auto gp-no-scrollbar text-xs font-medium text-slate-600 dark:text-slate-300">
            {HUB_NAV_ITEMS.map((item) => {
              const isActive = !hasSubViewOpen && activePage === item.id;
              const isGoty = item.id === 'goty';
              return (
                <a
                  key={`mobile-${item.id}`}
                  href={item.hash}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => handlePageClick(e, item.id)}
                  className={`relative py-1 whitespace-nowrap shrink-0 transition-all ${
                    isGoty
                      ? `gp-gold-text font-semibold ${
                          isActive
                            ? 'after:content-[""] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-gradient-to-r after:from-[#FFF3B0] after:via-[#FFD700] after:to-[#F59E0B]'
                            : ''
                        }`
                      : isActive
                        ? 'text-[#6D28D9] dark:text-white font-semibold after:content-[""] after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[#7C3AED] dark:after:bg-[#C084FC]'
                        : 'hover:text-[#6D28D9] dark:hover:text-purple-300'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>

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
        onOpenCuration={onOpenCuration}
      />
    </>
  );
};
