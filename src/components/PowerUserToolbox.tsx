import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Crosshair,
  Download,
  ExternalLink,
  HardDrive,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  estimateGameSizeGb,
  formatDownloadTime,
  MOD_VISUAL_PRESETS,
  SAFE_WINDOWS_TWEAKS,
  SENSITIVITY_GAMES,
} from '../data/gameIntelligence';
import { copyTextReliable } from '../utils/clipboard';

type ToolboxTab = 'tweaks' | 'sensitivity' | 'storage' | 'mods';

export const PowerUserToolbox: React.FC = () => {
  const { allEntries } = useCatalog();
  const { internetMbps } = usePreferences();

  const [activeTab, setActiveTab] = useState<ToolboxTab>('tweaks');

  // 1. Safe Windows Tweaks
  const [selectedTweakIds, setSelectedTweakIds] = useState<string[]>([
    'mouse-accel',
    'game-mode',
    'gamebar-dvr',
  ]);
  const [scriptMode, setScriptMode] = useState<'apply' | 'revert'>('apply');
  const [copiedTweakScript, setCopiedTweakScript] = useState(false);

  const toggleTweakId = (id: string) => {
    setSelectedTweakIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
    setCopiedTweakScript(false);
  };

  const tweakScriptText = useMemo(() => {
    const picked = SAFE_WINDOWS_TWEAKS.filter((t) => selectedTweakIds.includes(t.id));
    if (picked.length === 0) return '';
    const header =
      scriptMode === 'apply'
        ? "# GAMER's PARADISE — Safe Windows Gaming Tweaks (Apply)\n# Run in PowerShell as Administrator when HAGS or Power Plan is included.\n"
        : "# GAMER's PARADISE — Safe Windows Gaming Tweaks (Revert to Windows Defaults)\n";
    return (
      header +
      picked
        .map((t) => `# ${t.label}\n${scriptMode === 'apply' ? t.applyCmd : t.revertCmd}`)
        .join('\n\n')
    );
  }, [selectedTweakIds, scriptMode]);

  const handleCopyTweakScript = async () => {
    if (!tweakScriptText) return;
    const ok = await copyTextReliable(tweakScriptText);
    if (ok) {
      setCopiedTweakScript(true);
      window.setTimeout(() => setCopiedTweakScript(false), 2200);
    }
  };

  const handleDownloadPs1 = () => {
    if (!tweakScriptText) return;
    const blob = new Blob([tweakScriptText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      scriptMode === 'apply'
        ? 'gamers-paradise-tweaks-apply.ps1'
        : 'gamers-paradise-tweaks-revert.ps1';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // 2. FPS Sensitivity & eDPI Converter
  const [mouseDpi, setMouseDpi] = useState<number>(800);
  const [sourceGameId, setSourceGameId] = useState<string>(SENSITIVITY_GAMES[0].id);
  const [sourceSens, setSourceSens] = useState<string>('1.15');
  const [copiedSensId, setCopiedSensId] = useState<string | null>(null);

  const sensAnalysis = useMemo(() => {
    const safeDpi = Math.max(100, Math.min(25600, Number(mouseDpi) || 800));
    const safeSens = Math.max(0.01, Math.min(100, Number(sourceSens) || 1));
    const srcGame =
      SENSITIVITY_GAMES.find((g) => g.id === sourceGameId) || SENSITIVITY_GAMES[0];
    const degPerCount = safeSens * srcGame.yawPerCount;
    const cm360 = (360 / (degPerCount * safeDpi)) * 2.54;
    const in360 = cm360 / 2.54;
    const edpi = safeDpi * safeSens;

    const conversions = SENSITIVITY_GAMES.map((g) => {
      const convertedSens = degPerCount / g.yawPerCount;
      return {
        ...g,
        convertedSens,
        targetEdpi: convertedSens * safeDpi,
      };
    });

    return { safeDpi, safeSens, srcGame, cm360, in360, edpi, conversions };
  }, [mouseDpi, sourceGameId, sourceSens]);

  // 3. SSD Storage Planner (15% SSD health buffer)
  const [ssdFreeGb, setSsdFreeGb] = useState<number>(500);
  const [plannerGameIds, setPlannerGameIds] = useState<string[]>(() =>
    allEntries.slice(0, 3).map((e) => e.game.id)
  );
  const [pickerGameId, setPickerGameId] = useState<string>('');

  const plannerEntries = useMemo(() => {
    return plannerGameIds
      .map((id) => allEntries.find((e) => e.game.id === id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e))
      .map((e) => ({
        entry: e,
        sizeGb: estimateGameSizeGb(e.game, e.game.fallbackMinSpecs, e.game.fallbackRecSpecs),
      }));
  }, [plannerGameIds, allEntries]);

  const storageMetrics = useMemo(() => {
    const totalFree = Math.max(50, Math.min(16000, Number(ssdFreeGb) || 500));
    const healthBufferGb = Math.round(totalFree * 0.15 * 10) / 10;
    const usableGb = Math.round(totalFree * 0.85 * 10) / 10;
    const plannedGb = plannerEntries.reduce((acc, row) => acc + row.sizeGb, 0);
    const usedPct = Math.round((plannedGb / totalFree) * 100);
    const remainingSafeGb = Math.round((usableGb - plannedGb) * 10) / 10;
    return {
      totalFree,
      healthBufferGb,
      usableGb,
      plannedGb,
      usedPct,
      remainingSafeGb,
      exceedsSafeBuffer: plannedGb > usableGb,
      exceedsDrive: plannedGb > totalFree,
    };
  }, [ssdFreeGb, plannerEntries]);

  // 4. Bookmarklet (set href via DOM ref to avoid React's javascript: URL block warning)
  const bookmarkletRef = useRef<HTMLAnchorElement | null>(null);
  const [copiedBookmarklet, setCopiedBookmarklet] = useState(false);

  const bookmarkletCode = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://gamersparadise.app';
    return `javascript:(function(){var u=location.href,t=document.title.replace(/on Steam|Store|Download and Play for Free|Epic Games Store|-/gi,'').trim();var m=u.match(/store\\.steampowered\\.com\\/app\\/(\\d+)/);if(m){location.href='${origin}/?appId='+encodeURIComponent(m[1])+'&q='+encodeURIComponent(t)+'&tab=fps';return;}location.href='${origin}/?q='+encodeURIComponent(t)+'&tab=fps';})();`;
  }, []);

  useEffect(() => {
    if (bookmarkletRef.current) {
      bookmarkletRef.current.setAttribute('href', bookmarkletCode);
    }
  }, [bookmarkletCode, activeTab]);

  const handleCopyBookmarklet = async () => {
    const ok = await copyTextReliable(bookmarkletCode);
    if (ok) {
      setCopiedBookmarklet(true);
      window.setTimeout(() => setCopiedBookmarklet(false), 2200);
    }
  };

  return (
    <div
      id="power-toolbox"
      className="fluent-acrylic purple-glow-panel rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
            <Sliders className="w-3.5 h-3.5" />
            Power-User PC Gamer Toolbox
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Windows Tweaks, Aim Converter, SSD Planner &amp; Store Bookmarklet
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Reversible Windows optimizations, 1:1 mouse sensitivity conversion, NVMe buffer planning, and instant Steam/Epic lookup.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Power-User Toolbox modules"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.03] p-1"
        >
          {[
            { id: 'tweaks' as ToolboxTab, label: 'Windows Tweaks', icon: ShieldCheck },
            { id: 'sensitivity' as ToolboxTab, label: 'FPS Sens & cm/360°', icon: Crosshair },
            { id: 'storage' as ToolboxTab, label: 'SSD Planner', icon: HardDrive },
            { id: 'mods' as ToolboxTab, label: 'Presets & Bookmarklet', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Safe Windows Gaming Tweak Script Generator */}
      {activeTab === 'tweaks' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setScriptMode('apply');
                  setCopiedTweakScript(false);
                }}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  scriptMode === 'apply'
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Apply Tweaks Script
              </button>
              <button
                type="button"
                onClick={() => {
                  setScriptMode('revert');
                  setCopiedTweakScript(false);
                }}
                className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                  scriptMode === 'revert'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                Revert to Defaults
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSelectedTweakIds(SAFE_WINDOWS_TWEAKS.map((t) => t.id))}
                className="rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-500/15 px-2.5 py-1 font-medium text-slate-700 dark:text-slate-200"
              >
                Select All
              </button>
              <button
                type="button"
                onClick={() => setSelectedTweakIds([])}
                className="rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-rose-500/15 px-2.5 py-1 font-medium text-slate-600 dark:text-slate-300"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {SAFE_WINDOWS_TWEAKS.map((tweak) => {
              const checked = selectedTweakIds.includes(tweak.id);
              return (
                <button
                  key={tweak.id}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleTweakId(tweak.id)}
                  className={`rounded-xl border p-3 text-left transition-all flex flex-col justify-between gap-2 ${
                    checked
                      ? 'border-[#7C3AED] bg-[#7C3AED]/10 dark:bg-[#7C3AED]/20'
                      : 'border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] hover:border-purple-400/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                      {tweak.label}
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
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tweak.benefit}
                  </p>
                  <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                    {tweak.risk} · Revert script included
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-slate-300 dark:border-purple-300/20 bg-slate-950 text-slate-100 p-3.5 space-y-3">
            <pre className="font-mono text-[11px] overflow-x-auto text-emerald-300 whitespace-pre-wrap break-all max-h-40 overflow-y-auto select-all">
              {tweakScriptText || '# Select one or more safe tweaks above to generate PowerShell commands'}
            </pre>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                disabled={!tweakScriptText}
                onClick={handleDownloadPs1}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.06] hover:bg-white/[0.12] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                Download .ps1
              </button>
              <button
                type="button"
                disabled={!tweakScriptText}
                onClick={() => void handleCopyTweakScript()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                {copiedTweakScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedTweakScript ? 'Copied PowerShell' : 'Copy Script'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FPS Sensitivity & eDPI Converter */}
      {activeTab === 'sensitivity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  Mouse DPI
                </span>
                <input
                  type="number"
                  min={100}
                  max={25600}
                  step={50}
                  value={mouseDpi}
                  onChange={(e) => setMouseDpi(Number(e.target.value) || 800)}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  In-Game Sensitivity
                </span>
                <input
                  type="number"
                  min={0.01}
                  max={50}
                  step={0.01}
                  value={sourceSens}
                  onChange={(e) => setSourceSens(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Source Game
              </span>
              <select
                value={sourceGameId}
                onChange={(e) => setSourceGameId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
              >
                {SENSITIVITY_GAMES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
              <div className="rounded-lg bg-slate-100 dark:bg-white/[0.05] p-2.5 text-center">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">True cm/360°</div>
                <div className="text-sm font-bold font-mono tabular-nums text-[#6D28D9] dark:text-[#C084FC]">
                  {sensAnalysis.cm360.toFixed(1)} cm
                </div>
              </div>
              <div className="rounded-lg bg-slate-100 dark:bg-white/[0.05] p-2.5 text-center">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">in / 360°</div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                  {sensAnalysis.in360.toFixed(1)} in
                </div>
              </div>
              <div className="rounded-lg bg-slate-100 dark:bg-white/[0.05] p-2.5 text-center">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">Source eDPI</div>
                <div className="text-sm font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-300">
                  {Math.round(sensAnalysis.edpi)}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>Converted Equivalent Sensitivity (Exact 1:1 360° Distance)</span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                @ {sensAnalysis.safeDpi} DPI
              </span>
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-white/[0.06]">
              {sensAnalysis.conversions.map((row) => {
                const isSrc = row.id === sourceGameId;
                const valStr = row.convertedSens.toFixed(3);
                return (
                  <div
                    key={row.id}
                    className={`px-4 py-2.5 flex items-center justify-between gap-3 text-xs ${
                      isSrc ? 'bg-[#7C3AED]/10 dark:bg-[#7C3AED]/15' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {row.name}
                      </span>
                      {isSrc && (
                        <span className="ml-2 text-[10px] font-medium text-[#6D28D9] dark:text-[#C084FC]">
                          Source
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 text-[11px]">
                        eDPI {Math.round(row.targetEdpi)}
                      </span>
                      <span className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white w-16 text-right">
                        {valStr}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void copyTextReliable(valStr).then((ok) => {
                            if (ok) {
                              setCopiedSensId(row.id);
                              window.setTimeout(() => setCopiedSensId(null), 1600);
                            }
                          });
                        }}
                        aria-label={`Copy ${row.name} sensitivity`}
                        className="rounded-md border border-slate-200 dark:border-white/15 px-2 py-1 text-[11px] hover:bg-purple-500/15"
                      >
                        {copiedSensId === row.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SSD Storage Planner (15% Health Buffer) */}
      {activeTab === 'storage' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <label className="md:col-span-3 block space-y-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Free Drive Space (GB)
              </span>
              <input
                type="number"
                min={50}
                max={16000}
                step={25}
                value={ssdFreeGb}
                onChange={(e) => setSsdFreeGb(Number(e.target.value) || 500)}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
              />
            </label>

            <label className="md:col-span-6 block space-y-1">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Add Game to Install Queue
              </span>
              <select
                value={pickerGameId}
                onChange={(e) => {
                  const id = e.target.value;
                  setPickerGameId('');
                  if (id && !plannerGameIds.includes(id)) {
                    setPlannerGameIds((prev) => [...prev, id]);
                  }
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
              >
                <option value="">Choose from {allEntries.length} PC games...</option>
                {allEntries
                  .filter((e) => !plannerGameIds.includes(e.game.id))
                  .slice(0, 120)
                  .map((e) => (
                    <option key={e.game.id} value={e.game.id}>
                      {e.game.title} (~{estimateGameSizeGb(e.game, e.game.fallbackMinSpecs, e.game.fallbackRecSpecs)} GB)
                    </option>
                  ))}
              </select>
            </label>

            <div className="md:col-span-3 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlannerGameIds([])}
                className="rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-rose-500/15 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Clear Queue
              </button>
            </div>
          </div>

          {/* Drive Health Bar */}
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                Queued: {storageMetrics.plannedGb} GB / {storageMetrics.usableGb} GB Safe Limit
                <span className="text-slate-500 dark:text-slate-400 font-normal">
                  {' '}
                  (15% NVMe health buffer: {storageMetrics.healthBufferGb} GB reserved)
                </span>
              </span>
              <span
                className={`font-mono tabular-nums font-bold ${
                  storageMetrics.exceedsDrive
                    ? 'text-rose-500'
                    : storageMetrics.exceedsSafeBuffer
                      ? 'text-amber-500'
                      : 'text-emerald-600 dark:text-emerald-300'
                }`}
              >
                {storageMetrics.usedPct}% Used · {formatDownloadTime(storageMetrics.plannedGb, internetMbps)} @ {internetMbps} Mbps
              </span>
            </div>

            <div className="relative h-3 w-full rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  storageMetrics.exceedsDrive
                    ? 'bg-rose-500'
                    : storageMetrics.exceedsSafeBuffer
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(100, storageMetrics.usedPct)}%` }}
              />
              {/* 85% Safe Limit Marker */}
              <div
                title="85% SSD Safe Fill Threshold (15% Health Buffer)"
                className="absolute top-0 bottom-0 left-[85%] w-0.5 bg-slate-900 dark:bg-white/80"
              />
            </div>

            {storageMetrics.exceedsSafeBuffer && (
              <p className="text-xs font-medium text-amber-600 dark:text-amber-300">
                Warning: Exceeds the recommended 85% NVMe fill limit by{' '}
                <span className="font-mono tabular-nums">
                  {Math.abs(storageMetrics.remainingSafeGb).toFixed(1)} GB
                </span>
                . Filling an SSD past 85% slows write speeds and increases shader stutter.
              </p>
            )}
          </div>

          {plannerEntries.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {plannerEntries.map(({ entry, sizeGb }) => (
                <div
                  key={entry.game.id}
                  className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.04] px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 dark:text-white truncate">
                      {entry.game.title}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      ~{sizeGb} GB · {formatDownloadTime(sizeGb, internetMbps)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPlannerGameIds((prev) => prev.filter((id) => id !== entry.game.id))
                    }
                    aria-label={`Remove ${entry.game.title} from SSD plan`}
                    className="rounded-md p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Mod & Visual Preset Hub + Steam/Epic Bookmarklet */}
      {activeTab === 'mods' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
            {MOD_VISUAL_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03] p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                    {preset.category}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    {preset.name}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {preset.tagline}
                  </p>
                  <ul className="space-y-1 pt-1 text-[11px] text-slate-700 dark:text-slate-300">
                    {preset.recommendedSettings.map((line) => (
                      <li key={line} className="flex items-start gap-1.5">
                        <span className="text-emerald-500 font-bold">·</span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href={preset.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-between rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] hover:bg-purple-500/15 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors"
                >
                  Official Download / Page
                  <ExternalLink className="w-3.5 h-3.5 text-[#6D28D9] dark:text-[#C084FC]" />
                </a>
              </div>
            ))}
          </div>

          {/* Steam / Epic Store Bookmarklet */}
          <div className="rounded-xl border border-purple-400/25 bg-[#7C3AED]/[0.08] dark:bg-[#7C3AED]/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#6D28D9] dark:text-[#C084FC]">
                <Bookmark className="w-3.5 h-3.5" />
                Steam &amp; Epic Store Jump Bookmarklet
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                Drag this button onto your browser&apos;s Bookmarks Bar. Whenever you&apos;re viewing any Steam or Epic Games Store page, click it to jump straight to that game&apos;s FPS Cheatsheet, PC compatibility &amp; historical low here.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                ref={bookmarkletRef}
                onClick={(e) => e.preventDefault()}
                title="Drag this button to your browser bookmarks bar"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white cursor-grab active:cursor-grabbing shadow-md"
              >
                <Bookmark className="w-3.5 h-3.5" />
                GP: Check FPS &amp; Low
              </a>
              <button
                type="button"
                onClick={() => void handleCopyBookmarklet()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/[0.06] hover:bg-purple-500/15 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {copiedBookmarklet ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedBookmarklet ? 'Copied Code' : 'Copy Code'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
