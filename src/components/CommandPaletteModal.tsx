import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Compass,
  Cpu,
  Dices,
  Eye,
  GitCompareArrows,
  Globe,
  Layers,
  Loader2,
  Palette,
  Search,
  Sparkles,
  Tag,
  Terminal,
  Trophy,
  X,
} from 'lucide-react';
import { useCatalog, type DiscoverGameResponse } from '../context/CatalogContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { usePreferences } from '../context/PreferencesContext';
import { ACCENT_THEMES, type AccentColorId } from '../data/gameIntelligence';
import { getGotyMeta, type StudioEntry, type StudioGame } from '../data/studioGames';
import { GotyBadge } from './GotyBadge';

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  onSelectGame: (game: StudioGame, studio: StudioEntry) => void;
  onQuickViewGame: (game: StudioGame, studio: StudioEntry) => void;
  onSelectStudio: (studioId: string | 'all-games') => void;
  onNavigateSection: (sectionId: string) => void;
}

type PaletteEntry =
  | {
      kind: 'game';
      key: string;
      game: StudioGame;
      studio: StudioEntry;
    }
  | {
      kind: 'studio';
      key: string;
      studio: StudioEntry;
    }
  | {
      kind: 'action';
      key: string;
      title: string;
      subtitle: string;
      icon: 'lab' | 'rig' | 'wishlist' | 'compare' | 'all' | 'theme' | 'wheel' | 'winget' | 'deals' | 'goty';
      run: () => void;
    };

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  open,
  onClose,
  onSelectGame,
  onQuickViewGame,
  onSelectStudio,
  onNavigateSection,
}) => {
  const { allEntries, studios, discoverWorldGame, discovering } = useCatalog();
  const { setRigModalOpen, setBacklogDrawerOpen, setCompareDrawerOpen } = useGamerTools();
  const {
    currency,
    setCurrency,
    layoutMode,
    setLayoutMode,
    showSideCharacters,
    setShowSideCharacters,
    accentColor,
    setAccentColor,
    themeMode,
    toggleThemeMode,
  } = usePreferences();

  const [queryText, setQueryText] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [discoverStatus, setDiscoverStatus] = useState<DiscoverGameResponse | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQueryText('');
    setActiveIdx(0);
    setDiscoverStatus(null);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  const trimmed = queryText.trim();
  const isCommandMode = trimmed.startsWith('>');
  const commandNeedle = isCommandMode ? trimmed.slice(1).trim().toLowerCase() : '';
  const lower = trimmed.toLowerCase();

  const items: PaletteEntry[] = useMemo(() => {
    const actions: PaletteEntry[] = [
      {
        kind: 'action',
        key: 'act-rig',
        title: '> Edit PC / Handheld Specs (GPU, CPU, RAM, Mbps)',
        subtitle: 'Configure your persistent hardware profile for live FPS badges',
        icon: 'rig',
        run: () => setRigModalOpen(true),
      },
      {
        kind: 'action',
        key: 'act-wheel',
        title: '> Spin Game Wheel (Discovery Lab)',
        subtitle: 'Jump to the interactive AAA wheel, squad finder & launch tracker',
        icon: 'wheel',
        run: () => onNavigateSection('discovery-lab'),
      },
      {
        kind: 'action',
        key: 'act-compare',
        title: '> Open 4-Game Comparison Matrix',
        subtitle: 'Compare prices, historical lows, install size, red flags & FPS',
        icon: 'compare',
        run: () => setCompareDrawerOpen(true),
      },
      {
        kind: 'action',
        key: 'act-wishlist',
        title: '> Open Backlog Dashboard & Gamer Card PNG',
        subtitle: 'Manage Up Next (3/3), Playing, Played, Smart Auto-Lists & exports',
        icon: 'wishlist',
        run: () => setBacklogDrawerOpen(true),
      },
      {
        kind: 'action',
        key: 'act-goty',
        title: '> Open GOTY Hall of Fame',
        subtitle: 'View official Game of the Year winners in gilded cards',
        icon: 'goty',
        run: () => onNavigateSection('goty-hall-of-fame'),
      },
      {
        kind: 'action',
        key: 'act-games-library',
        title: '> Open Games & Developer Library',
        subtitle: 'Browse curated storefront shelves & studio showcases',
        icon: 'all',
        run: () => onNavigateSection('studios'),
      },
      {
        kind: 'action',
        key: 'act-winget',
        title: '> Open Apps, Builds & Winget Setup Kit',
        subtitle: 'Download Windows 64-bit apps & generate one-click winget commands',
        icon: 'winget',
        run: () => onNavigateSection('winget-kit'),
      },
      {
        kind: 'action',
        key: 'act-hardware-lab',
        title: '> Open PC Specs & Hardware Lab (Rig, Gamepad, Monitor Hz, Mouse)',
        subtitle: 'Configure PC specs, test-drive builds, and audit controller/display/mouse',
        icon: 'rig',
        run: () => onNavigateSection('pc-hardware'),
      },
      {
        kind: 'action',
        key: 'act-deals',
        title: '> Open Deal Alerts, Freebies & Giveaways',
        subtitle: 'Subscribe to Discord webhooks, email alerts & browse historical lows',
        icon: 'deals',
        run: () => onNavigateSection('deals-news'),
      },
      {
        kind: 'action',
        key: 'act-all',
        title: `> Browse Full Catalog (${allEntries.length} PC Games)`,
        subtitle: 'Open full searchable & sortable storefront view',
        icon: 'all',
        run: () => onSelectStudio('all-games'),
      },
      ...(['INR', 'USD', 'EUR'] as const).map((code) => ({
        kind: 'action' as const,
        key: `act-currency-${code}`,
        title: `> Switch currency to ${code}${currency === code ? ' (Active)' : ''}`,
        subtitle: `Convert live Steam prices, deal alerts & backlog value to ${code}`,
        icon: 'deals' as const,
        run: () => setCurrency(code),
      })),
      {
        kind: 'action',
        key: 'act-layout',
        title: `> Switch to ${layoutMode === 'grid' ? 'Compact List' : 'Card Grid'} Layout`,
        subtitle: 'Toggle catalog & studio shelves between dense rows and cards',
        icon: 'theme',
        run: () => setLayoutMode(layoutMode === 'grid' ? 'compact' : 'grid'),
      },
      {
        kind: 'action',
        key: 'act-chars',
        title: `> ${showSideCharacters ? 'Hide' : 'Show'} Decorative Side Character Renders`,
        subtitle: 'Toggle Arthur, Kratos, Jin & ambient side renders for clean reading',
        icon: 'theme',
        run: () => setShowSideCharacters(!showSideCharacters),
      },
      {
        kind: 'action',
        key: 'act-darklight',
        title: `> Switch to ${themeMode === 'dark' ? 'Light' : 'Dark'} Mode`,
        subtitle: 'Toggle Fluent dark obsidian or crisp light surface theme',
        icon: 'theme',
        run: () => toggleThemeMode(),
      },
      ...(Object.keys(ACCENT_THEMES) as AccentColorId[]).map((accentId) => ({
        kind: 'action' as const,
        key: `act-accent-${accentId}`,
        title: `> Accent Theme: ${ACCENT_THEMES[accentId].label}${accentColor === accentId ? ' (Active)' : ''}`,
        subtitle: 'Apply custom storefront accent glow & highlights immediately',
        icon: 'theme' as const,
        run: () => setAccentColor(accentId),
      })),
    ];

    if (isCommandMode) {
      const actionEntries = actions.filter(
        (entry): entry is Extract<PaletteEntry, { kind: 'action' }> => entry.kind === 'action'
      );
      if (!commandNeedle) return actionEntries;
      return actionEntries.filter(
        (a) =>
          a.title.toLowerCase().includes(commandNeedle) ||
          a.subtitle.toLowerCase().includes(commandNeedle)
      );
    }

    if (!lower) {
      const topGames: PaletteEntry[] = allEntries.slice(0, 6).map(({ game, studio }) => ({
        kind: 'game',
        key: `game-${game.id}`,
        game,
        studio,
      }));
      return [...actions.slice(0, 6), ...topGames];
    }

    const matchedGames = allEntries
      .filter(
        ({ game, studio }) =>
          game.title.toLowerCase().includes(lower) ||
          studio.name.toLowerCase().includes(lower) ||
          game.category.toLowerCase().includes(lower) ||
          (game.steamAppId && game.steamAppId === trimmed) ||
          game.tags.some((t) => t.toLowerCase().includes(lower))
      )
      .slice(0, 10)
      .map<PaletteEntry>(({ game, studio }) => ({
        kind: 'game',
        key: `game-${game.id}`,
        game,
        studio,
      }));

    const matchedStudios = studios
      .filter(
        (s) =>
          s.name.toLowerCase().includes(lower) ||
          s.tagline.toLowerCase().includes(lower)
      )
      .slice(0, 4)
      .map<PaletteEntry>((studio) => ({
        kind: 'studio',
        key: `studio-${studio.id}`,
        studio,
      }));

    const matchedActions = actions.filter(
      (a) =>
        a.kind === 'action' &&
        (a.title.toLowerCase().includes(lower) || a.subtitle.toLowerCase().includes(lower))
    );

    return [...matchedGames, ...matchedStudios, ...matchedActions];
  }, [
    allEntries,
    studios,
    lower,
    trimmed,
    isCommandMode,
    commandNeedle,
    currency,
    layoutMode,
    showSideCharacters,
    accentColor,
    themeMode,
    onSelectStudio,
    onNavigateSection,
    setRigModalOpen,
    setBacklogDrawerOpen,
    setCompareDrawerOpen,
    setCurrency,
    setLayoutMode,
    setShowSideCharacters,
    setAccentColor,
    toggleThemeMode,
  ]);

  useEffect(() => {
    setActiveIdx(0);
  }, [lower]);

  const executeItem = useCallback(
    (entry: PaletteEntry) => {
      onClose();
      if (entry.kind === 'game') {
        onSelectGame(entry.game, entry.studio);
      } else if (entry.kind === 'studio') {
        onSelectStudio(entry.studio.id);
      } else {
        entry.run();
      }
    },
    [onClose, onSelectGame, onSelectStudio]
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((prev) =>
          items.length > 0 ? (prev - 1 + items.length) % items.length : 0
        );
      } else if (e.key === 'Enter' && items[activeIdx]) {
        e.preventDefault();
        executeItem(items[activeIdx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIdx, executeItem, onClose]);

  const handleWorldDiscover = async () => {
    if (trimmed.length < 2 || discovering || isCommandMode) return;
    const res = await discoverWorldGame(trimmed);
    setDiscoverStatus(res);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Storefront Command Palette"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-sm pt-12 sm:pt-20 px-3 sm:px-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated w-full max-w-2xl rounded-2xl overflow-hidden shadow-[0_24px_75px_rgba(0,0,0,0.8)]"
      >
        {/* Search & Command Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-white/[0.1] bg-white/80 dark:bg-[#14111F]">
          {isCommandMode ? (
            <Terminal className="w-4 h-4 text-emerald-500 shrink-0" />
          ) : (
            <Search className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
              setDiscoverStatus(null);
            }}
            placeholder="Search any PC game, studio, or type > for instant commands..."
            aria-label="Command palette search"
            className="flex-1 bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {!isCommandMode && (
            <button
              type="button"
              onClick={() => setQueryText('> ')}
              className="hidden sm:inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-white/15 px-2 py-0.5 font-mono text-[11px] text-[#6D28D9] dark:text-[#C084FC] hover:bg-purple-500/15"
            >
              &gt; Actions
            </button>
          )}
          {queryText && (
            <button
              type="button"
              onClick={() => setQueryText('')}
              aria-label="Clear search"
              className="rounded-lg p-1 text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 dark:border-white/15 px-2 py-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            Esc
          </button>
        </div>

        {/* Results List */}
        <div className="max-h-[62vh] overflow-y-auto divide-y divide-slate-200/70 dark:divide-white/[0.06]">
          {items.length > 0 ? (
            items.map((entry, idx) => {
              const selected = idx === activeIdx;
              if (entry.kind === 'game') {
                const gotyMeta = getGotyMeta(entry.game);
                return (
                  <div
                    key={entry.key}
                    onMouseEnter={() => setActiveIdx(idx)}
                    className={`flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                      gotyMeta
                        ? selected
                          ? 'border-l-[3px] border-amber-400 bg-amber-500/18 dark:bg-amber-500/18'
                          : 'border-l-[3px] border-amber-400/75 bg-amber-500/[0.06] dark:bg-amber-500/[0.07] hover:bg-amber-500/15'
                        : selected
                          ? 'bg-purple-500/15 dark:bg-purple-500/20'
                          : 'hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => executeItem(entry)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left"
                    >
                      <img
                        src={entry.game.coverImage || entry.game.fallbackImages[0]}
                        alt={entry.game.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (img.dataset.fbApplied) return;
                          img.dataset.fbApplied = '1';
                          const fb = entry.game.fallbackImages[0];
                          if (fb) img.src = fb;
                        }}
                        className={`w-16 h-9 rounded-md object-cover bg-[#0E0D13] shrink-0 border ${
                          gotyMeta ? 'border-amber-400/75 shadow-[0_0_12px_rgba(245,158,11,0.35)]' : 'border-white/10'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`text-sm font-semibold truncate ${
                              gotyMeta ? 'gp-gold-text' : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {entry.game.title}
                          </span>
                          {gotyMeta && <GotyBadge year={gotyMeta.year} award={gotyMeta.award} compact />}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {entry.studio.name} · {entry.game.category} ·{' '}
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {entry.game.links[0]?.price || 'Store Price'}
                          </span>
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onQuickViewGame(entry.game, entry.studio);
                        }}
                        title="Open Quick View"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-purple-300/25 bg-white/80 dark:bg-white/[0.06] hover:bg-[#7C3AED] hover:text-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        <Eye className="w-3 h-3" />
                        Quick View
                      </button>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                  </div>
                );
              }

              if (entry.kind === 'studio') {
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => executeItem(entry)}
                    className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                      selected
                        ? 'bg-purple-500/15 dark:bg-purple-500/20'
                        : 'hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Layers className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {entry.studio.name} Studio Catalog
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {entry.studio.games.length} titles · {entry.studio.tagline}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                );
              }

              const ActionIcon =
                entry.icon === 'lab'
                  ? Compass
                  : entry.icon === 'rig'
                    ? Cpu
                    : entry.icon === 'wishlist'
                      ? Bookmark
                      : entry.icon === 'compare'
                        ? GitCompareArrows
                        : entry.icon === 'theme'
                          ? Palette
                          : entry.icon === 'wheel'
                            ? Dices
                            : entry.icon === 'winget'
                              ? Terminal
                              : entry.icon === 'deals'
                                ? Tag
                                : entry.icon === 'goty'
                                  ? Trophy
                                  : Sparkles;

              return (
                <button
                  key={entry.key}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => executeItem(entry)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                    selected
                      ? 'bg-purple-500/15 dark:bg-purple-500/20'
                      : 'hover:bg-slate-100/70 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ActionIcon className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {entry.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {entry.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              );
            })
          ) : (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No instant match for &ldquo;{trimmed}&rdquo;.
              </p>
              {!isCommandMode && trimmed.length >= 2 && (
                <button
                  type="button"
                  onClick={() => void handleWorldDiscover()}
                  disabled={discovering}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {discovering ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  Search &amp; Auto-Add Real Steam Game
                </button>
              )}
              {discoverStatus && (
                <div className="text-xs text-purple-700 dark:text-purple-200 space-y-2">
                  <p>{discoverStatus.message}</p>
                  {(discoverStatus.status === 'added' ||
                    discoverStatus.status === 'already_discovered') && (
                    <button
                      type="button"
                      onClick={() => {
                        const match = allEntries.find(
                          (e) => e.game.steamAppId === discoverStatus.game.steamAppId
                        );
                        if (match) {
                          onClose();
                          onSelectGame(match.game, match.studio);
                        }
                      }}
                      className="inline-flex items-center gap-1 font-semibold underline"
                    >
                      Open {discoverStatus.game.title}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-slate-200 dark:border-white/[0.08] bg-slate-100/70 dark:bg-[#100D1A] text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3 font-mono">
            <span>↑↓ Navigate</span>
            <span>Enter Run</span>
            <span>&gt; Commands</span>
          </div>
          <span>/ Search · W Wishlist · C Compare · Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
