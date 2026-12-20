import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Copy,
  ExternalLink,
  FlaskConical,
  FolderOpen,
  ImagePlus,
  LogOut,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Terminal,
  Upload,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatBytes,
  formatReleaseDate,
  type ReleaseCategory,
  type ReleaseItem,
} from '../types/release';
import { WINGET_ESSENTIALS } from '../data/gameIntelligence';
import { ReleaseCoverImage } from './ReleaseCoverImage';
import { HardwareLabPanel } from './HardwareLabPanel';
import { PowerUserToolbox } from './PowerUserToolbox';
import { copyTextReliable } from '../utils/clipboard';
import { useGamerTools } from '../context/GamerToolsContext';
import { TEST_DRIVE_BUILD_PRESETS } from '../utils/pcCompatibility';

export type SortOrder = 'newest' | 'name' | 'largest';

interface CatalogSectionProps {
  releases: ReleaseItem[];
  loading: boolean;
  activeCategory: ReleaseCategory | 'all';
  onSelectCategory: (cat: ReleaseCategory | 'all') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  sortOrder: SortOrder;
  onSortChange: (sort: SortOrder) => void;
  onSelectRelease: (release: ReleaseItem) => void;
  onChangeImageRelease?: (release: ReleaseItem) => void;
  isOwner: boolean;
  ownerEmail: string | null;
  seeding: boolean;
  onSeedStarter: () => void;
  onOpenUpload: () => void;
  onSignOut: () => void;
}

const FILTER_OPTIONS: { value: ReleaseCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All Releases' },
  { value: 'apps', label: 'Apps' },
  { value: 'tools', label: 'Tools & Utilities' },
  { value: 'builds', label: 'Game Builds' },
];

const ReleaseCard: React.FC<{
  release: ReleaseItem;
  isOwner: boolean;
  onSelect: (release: ReleaseItem) => void;
  onChangeImage?: (release: ReleaseItem) => void;
}> = ({ release, isOwner, onSelect, onChangeImage }) => {
  return (
    <article
      onClick={() => onSelect(release)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(release);
        }
      }}
      className="group fluent-acrylic rounded-xl overflow-hidden flex flex-col cursor-pointer transition-transform duration-150 ease-out hover:-translate-y-0.5 hover:border-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C084FC]"
    >
      {/* 4:3 Media Header */}
      <div className="relative aspect-[4/3] w-full bg-[#101216] overflow-hidden border-b border-white/[0.07]">
        <ReleaseCoverImage
          coverImageUrl={release.coverImageUrl}
          title={release.title}
          category={release.category}
          downloadUrl={release.downloadUrl}
          alt={release.title}
          fallbackLabel={release.fileName || CATEGORY_LABELS[release.category]}
          className="w-full h-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.02]"
        />
        {isOwner && onChangeImage && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeImage(release);
            }}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg border border-purple-300/35 bg-[#121118]/90 hover:bg-[#7C3AED] px-2.5 py-1.5 text-[11px] font-medium text-white shadow-lg transition-colors"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            Change Image
          </button>
        )}
      </div>

      {/* Card Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {/* Unboxed Inline Metadata */}
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium truncate">
              {CATEGORY_LABELS[release.category]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums shrink-0">{release.version}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums shrink-0">
              {formatBytes(release.fileSizeBytes)}
            </span>
          </div>

          <h3 className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-[#C084FC] transition-colors line-clamp-1">
            {release.title}
          </h3>

          <p className="text-sm text-slate-600 dark:text-slate-300/90 leading-relaxed line-clamp-2">
            {release.summary}
          </p>
        </div>

        {/* Footer Action Line */}
        <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate">{release.targetOs}</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200 group-hover:text-[#6D28D9] dark:group-hover:text-[#C084FC] transition-colors shrink-0">
            {release.deliveryType === 'upload' ? (
              <>
                <ArrowDownToLine className="w-3.5 h-3.5" />
                Download
              </>
            ) : (
              <>
                <ExternalLink className="w-3.5 h-3.5" />
                Open Link
              </>
            )}
          </span>
        </div>
      </div>
    </article>
  );
};

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  releases,
  loading,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  sortOrder,
  onSortChange,
  onSelectRelease,
  onChangeImageRelease,
  isOwner,
  ownerEmail,
  seeding,
  onSeedStarter,
  onOpenUpload,
  onSignOut,
}) => {
  const { isSimulatingRig, simulatedBuildId, startRigSimulation, exitRigSimulation } = useGamerTools();
  const [selectedWingetIds, setSelectedWingetIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('winget');
      if (param) {
        const validSet = new Set(WINGET_ESSENTIALS.map((w) => w.id));
        const parsed = param
          .split(',')
          .map((s) => s.trim())
          .filter((s) => validSet.has(s));
        if (parsed.length > 0) return Array.from(new Set(parsed));
      }
    }
    return WINGET_ESSENTIALS.filter((w) => w.defaultChecked).map((w) => w.id);
  });
  const [copiedWinget, setCopiedWinget] = useState(false);
  const [copiedWingetShare, setCopiedWingetShare] = useState(false);

  const toggleWingetId = (id: string) => {
    setSelectedWingetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setCopiedWinget(false);
  };

  const wingetCommand = useMemo(() => {
    const selected = WINGET_ESSENTIALS.filter((w) => selectedWingetIds.includes(w.id));
    if (selected.length === 0) return '';
    return selected
      .map(
        (w) =>
          `winget install -e --id ${w.wingetId} --accept-package-agreements --accept-source-agreements`
      )
      .join(' && ');
  }, [selectedWingetIds]);

  const handleCopyWinget = async () => {
    if (!wingetCommand) return;
    const ok = await copyTextReliable(wingetCommand);
    if (ok) {
      setCopiedWinget(true);
      window.setTimeout(() => setCopiedWinget(false), 2400);
    }
  };

  const handleCopyWingetShare = async () => {
    if (selectedWingetIds.length === 0 || typeof window === 'undefined') return;
    const url = `${window.location.origin}/?winget=${encodeURIComponent(selectedWingetIds.join(','))}`;
    const ok = await copyTextReliable(url);
    if (ok) {
      setCopiedWingetShare(true);
      window.setTimeout(() => setCopiedWingetShare(false), 2400);
    }
  };

  return (
    <section id="catalog" className="mx-auto max-w-[1280px] px-3 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#6D28D9] dark:text-[#C084FC]">
            Windows 64-Bit Vault
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Apps, Tools &amp; Builds
          </h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md">
          Download curated apps like LuaTools and Project Lightning alongside Windows 64-bit utilities.
        </p>
      </div>

      {/* Owner Workspace Strip */}
      {isOwner && (
        <div className="fluent-acrylic rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 text-sm">
            <span className="font-medium text-slate-900 dark:text-white">Owner Workspace</span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
            <span className="text-slate-600 dark:text-slate-400 font-mono text-xs">{ownerEmail}</span>
            <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {releases.length} {releases.length === 1 ? 'release' : 'releases'} published
            </span>
          </div>
          <div className="flex items-center gap-3">
            {releases.length === 0 && (
              <button
                type="button"
                onClick={onSeedStarter}
                disabled={seeding}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C084FC]" />
                {seeding ? 'Loading Starter Pack...' : 'Load Starter Showcase'}
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Segmented Category Tabs */}
        <div
          role="tablist"
          aria-label="Filter releases by category"
          className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-1"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = activeCategory === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(option.value)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative min-w-0 w-full sm:min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search title, version, filename..."
              aria-label="Search releases"
              className="w-full rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white/90 dark:bg-white/[0.04] pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
            />
          </div>

          <select
            value={sortOrder}
            onChange={(e) => onSortChange(e.target.value as SortOrder)}
            aria-label="Sort releases"
            className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#1C2027] px-3 py-2 text-sm text-slate-800 dark:text-slate-200 focus:border-[#7C3AED] dark:focus:border-[#C084FC] focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="name">Name (A–Z)</option>
            <option value="largest">Largest File First</option>
          </select>
        </div>
      </div>

      {/* Grid / Loading / Empty States */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="fluent-acrylic rounded-xl overflow-hidden"
            >
              <div className="aspect-[4/3] gp-shimmer" />
              <div className="p-5 space-y-3">
                <div className="h-3 w-36 rounded gp-shimmer" />
                <div className="h-5 w-3/4 rounded gp-shimmer" />
                <div className="h-4 w-full rounded gp-shimmer" />
              </div>
            </div>
          ))}
        </div>
      ) : releases.length === 0 ? (
        <div className="fluent-acrylic rounded-2xl p-10 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-xl bg-purple-100 dark:bg-white/[0.05] border border-purple-200 dark:border-white/[0.08] flex items-center justify-center">
            <FolderOpen className="w-5 h-5 text-[#6D28D9] dark:text-[#C084FC]" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {searchQuery || activeCategory !== 'all'
                ? 'No matching releases found'
                : 'No releases published yet'}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {searchQuery || activeCategory !== 'all'
                ? 'Try clearing your search filter or switching back to All Releases.'
                : isOwner
                  ? 'Upload your first Windows 64-bit file, paste a Google Cloud Storage link, or load the starter showcase.'
                  : 'Check back soon—the hub owner has not published any Windows 64-bit files yet.'}
            </p>
          </div>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {(searchQuery || activeCategory !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onSelectCategory('all');
                }}
                className="rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors"
              >
                Reset Filters
              </button>
            )}
            {isOwner && !searchQuery && activeCategory === 'all' && (
              <>
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-sm font-medium text-white transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Upload First Release
                </button>
                <button
                  type="button"
                  onClick={onSeedStarter}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-white/12 bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4 text-[#6D28D9] dark:text-[#C084FC]" />
                  {seeding ? 'Loading...' : 'Load Starter Showcase'}
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {releases.map((item) => (
            <ReleaseCard
              key={item.id}
              release={item}
              isOwner={isOwner}
              onSelect={onSelectRelease}
              onChangeImage={onChangeImageRelease}
            />
          ))}
        </div>
      )}

      {/* Quiet count line */}
      {!loading && releases.length > 0 && (
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span className="tabular-nums">
            Showing {releases.length} {releases.length === 1 ? 'item' : 'items'}
          </span>
          <span>Updated {formatReleaseDate(releases[0]?.updatedAt)}</span>
        </div>
      )}

      {/* One-Click Windows winget Setup Generator */}
      <div id="winget-kit" className="fluent-acrylic purple-glow-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
              <Terminal className="w-3.5 h-3.5" />
              Fresh Windows 64-Bit Utility Kit
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              One-Click <code className="font-mono text-[#7C3AED] dark:text-[#C084FC]">winget</code> Setup Generator
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Select trusted Windows gaming tools below and copy one clean command or shareable kit URL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={selectedWingetIds.length === 0}
              onClick={() => void handleCopyWingetShare()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-[#7C3AED]/10 hover:bg-[#7C3AED]/20 px-3 py-1.5 text-xs font-medium text-[#6D28D9] dark:text-[#C084FC] transition-colors disabled:opacity-40"
            >
              {copiedWingetShare ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
              {copiedWingetShare ? 'Link Copied' : 'Share Kit URL'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedWingetIds(
                  WINGET_ESSENTIALS.filter((w) => w.defaultChecked).map((w) => w.id)
                );
                setCopiedWinget(false);
              }}
              className="rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
            >
              Recommended Pack
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedWingetIds(WINGET_ESSENTIALS.map((w) => w.id));
                setCopiedWinget(false);
              }}
              className="rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedWingetIds([]);
                setCopiedWinget(false);
              }}
              className="rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {WINGET_ESSENTIALS.map((tool) => {
            const checked = selectedWingetIds.includes(tool.id);
            return (
              <button
                key={tool.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => toggleWingetId(tool.id)}
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--gp-mx', `${(e.clientX - rect.left).toFixed(1)}px`);
                  e.currentTarget.style.setProperty('--gp-my', `${(e.clientY - rect.top).toFixed(1)}px`);
                  e.currentTarget.style.setProperty('--gp-spot-opacity', '1');
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.setProperty('--gp-spot-opacity', '0');
                }}
                className={`gp-spotlight-card rounded-xl border p-3 text-left transition-all flex flex-col justify-between gap-2 ${
                  checked
                    ? 'border-[#7C3AED] bg-[#7C3AED]/12 dark:bg-[#7C3AED]/20 shadow-[0_0_16px_rgba(124,58,237,0.2)]'
                    : 'border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] hover:border-purple-400/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {tool.name}
                  </span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                      checked
                        ? 'border-[#7C3AED] bg-[#7C3AED] text-white'
                        : 'border-slate-300 dark:border-white/25'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2">
                  {tool.description}
                </p>
                <div className="font-mono text-[10px] text-[#6D28D9] dark:text-[#C084FC] truncate">
                  {tool.wingetId}
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-300 dark:border-purple-300/20 bg-slate-950 text-slate-100 p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="font-mono text-xs overflow-x-auto whitespace-nowrap py-1 text-emerald-300 select-all">
            {wingetCommand || '# Select at least one Windows utility above to generate a winget command'}
          </div>
          <button
            type="button"
            disabled={!wingetCommand}
            onClick={() => void handleCopyWinget()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white transition-colors shrink-0 disabled:opacity-40"
          >
            {copiedWinget ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Copied Command
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy Command ({selectedWingetIds.length})
              </>
            )}
          </button>
        </div>
      </div>

      {/* Test-Drive a PC Build Simulator */}
      <div id="build-simulator" className="fluent-acrylic rounded-2xl p-5 sm:p-6 space-y-4 border border-amber-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <FlaskConical className="w-3.5 h-3.5" />
              Non-Destructive Upgrade Simulator
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Test-Drive a PC Build
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Preview FPS estimates and playability across the entire catalog without overwriting your saved PC rig.
            </p>
          </div>
          {isSimulatingRig && (
            <button
              type="button"
              onClick={exitRigSimulation}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-600 hover:text-white px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 transition-colors shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Exit Simulation (Restore My Rig)
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TEST_DRIVE_BUILD_PRESETS.map((preset) => {
            const active = simulatedBuildId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => (active ? exitRigSimulation() : startRigSimulation(preset.id))}
                className={`rounded-xl border p-4 text-left transition-all flex flex-col justify-between gap-2 ${
                  active
                    ? 'border-amber-500 bg-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.18)]'
                    : 'border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] hover:border-amber-400/60'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
                      {preset.priceTag}
                    </span>
                    {active && (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {preset.name}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {preset.subtitle}
                  </p>
                </div>
                <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-white/[0.06] pt-2">
                  {preset.specSummary}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Zero-Install Browser Hardware Lab */}
      <HardwareLabPanel />

      {/* Power-User PC Gamer Toolbox */}
      <PowerUserToolbox />
    </section>
  );
};
