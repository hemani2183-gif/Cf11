import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Cpu,
  FlaskConical,
  Gamepad2,
  MemoryStick,
  Monitor,
  RotateCcw,
  Save,
  Trophy,
  Wifi,
  Zap,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { useGamerTools } from '../context/GamerToolsContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  CPU_SUGGESTIONS,
  DEFAULT_PC_RIG,
  GPU_SUGGESTIONS,
  HANDHELD_PRESETS,
  RAM_SUGGESTIONS,
  TEST_DRIVE_BUILD_PRESETS,
  estimateBottleneckAndPsu,
  evaluatePcCompatibility,
  isPcRigComplete,
  type HandheldProfile,
  type PcRigProfile,
  type TargetResolution,
} from '../utils/pcCompatibility';
import { HardwareLabPanel } from './HardwareLabPanel';
import { PowerUserToolbox } from './PowerUserToolbox';
import { RollingNumber } from './KineticPrimitives';
import type { HubPageId } from '../types/navigation';

interface PcSpecsAndHardwarePageProps {
  onNavigatePage: (page: HubPageId) => void;
}

const HANDHELD_OPTIONS: { id: HandheldProfile; label: string }[] = [
  { id: 'desktop', label: 'Desktop PC' },
  { id: 'rog-ally', label: 'ROG Ally' },
  { id: 'legion-go', label: 'Legion Go' },
  { id: 'steam-deck', label: 'Steam Deck' },
];

const RESOLUTION_OPTIONS: { id: TargetResolution; label: string }[] = [
  { id: '1080p', label: '1080p FHD' },
  { id: '1440p', label: '1440p QHD' },
  { id: '4k', label: '4K UHD' },
];

export const PcSpecsAndHardwarePage: React.FC<PcSpecsAndHardwarePageProps> = ({
  onNavigatePage,
}) => {
  const { allEntries } = useCatalog();
  const {
    pcRig,
    savedPcRig,
    setPcRig,
    isSimulatingRig,
    simulatedBuildId,
    startRigSimulation,
    exitRigSimulation,
  } = useGamerTools();
  const { internetMbps, setInternetMbps } = usePreferences();

  const [draft, setDraft] = useState<PcRigProfile>({
    ...DEFAULT_PC_RIG,
    ...savedPcRig,
  });
  const [draftMbps, setDraftMbps] = useState<string>(String(internetMbps));
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft({
      ...DEFAULT_PC_RIG,
      ...savedPcRig,
    });
  }, [savedPcRig]);

  useEffect(() => {
    setDraftMbps(String(internetMbps));
  }, [internetMbps]);

  const activeHandheld: HandheldProfile = draft.handheld || 'desktop';
  const activeResolution: TargetResolution = draft.resolution || '1080p';
  const draftHealth = useMemo(() => estimateBottleneckAndPsu(draft), [draft]);

  const activeRigReady = isPcRigComplete(pcRig);
  const catalogStats = useMemo(() => {
    if (!activeRigReady) {
      return { recommended: 0, minimum: 0, upgrade: 0, total: allEntries.length };
    }
    let recommended = 0;
    let minimum = 0;
    let upgrade = 0;
    for (const { game } of allEntries) {
      const report = evaluatePcCompatibility(
        pcRig,
        game.fallbackMinSpecs || [],
        game.fallbackRecSpecs || []
      );
      if (report.verdict === 'recommended') recommended += 1;
      else if (report.verdict === 'minimum') minimum += 1;
      else if (report.verdict === 'upgrade') upgrade += 1;
    }
    return { recommended, minimum, upgrade, total: allEntries.length };
  }, [allEntries, pcRig, activeRigReady]);

  const handleSelectHandheld = (hh: HandheldProfile) => {
    if (hh === 'desktop') {
      setDraft((prev) => ({
        ...prev,
        handheld: 'desktop',
      }));
      return;
    }
    const preset = HANDHELD_PRESETS[hh];
    setDraft({
      handheld: hh,
      gpuText: preset.gpuText,
      cpuText: preset.cpuText,
      ramGb: preset.ramGb,
      resolution: preset.resolution,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setPcRig({
      gpuText: draft.gpuText.trim(),
      cpuText: draft.cpuText.trim(),
      ramGb: draft.ramGb.trim(),
      resolution: activeResolution,
      handheld: activeHandheld,
    });
    const parsedMbps = Number(draftMbps);
    if (Number.isFinite(parsedMbps) && parsedMbps >= 1) {
      setInternetMbps(parsedMbps);
    }
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2400);
  };

  return (
    <section
      id="pc-hardware"
      className="mx-auto max-w-[1280px] px-3 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
            <Cpu className="w-3.5 h-3.5" />
            PC Rig Profiler · Upgrade Simulator · Browser Hardware Lab
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            PC Specs &amp; Hardware Lab
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            Configure your PC or handheld hardware for live catalog FPS checks, test-drive upgrade builds, calibrate peripherals in your browser, and tune Windows gaming settings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigatePage('games')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/35 bg-purple-100/80 dark:bg-purple-500/15 hover:bg-[#7C3AED] px-3.5 py-2 text-xs font-semibold text-[#6D28D9] dark:text-purple-100 hover:text-white transition-colors"
          >
            Browse Games on My Rig
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNavigatePage('goty')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-[#FFD700] transition-colors"
          >
            <Trophy className="w-3.5 h-3.5" />
            GOTY Compatibility
          </button>
        </div>
      </div>

      {/* Panel 1: Inline My PC & Handheld Rig Profile + Catalog Compatibility Readout */}
      <div
        id="pc-specs"
        className="fluent-acrylic purple-glow-panel rounded-2xl p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6"
      >
        <form onSubmit={handleSave} className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/80 dark:border-white/[0.08]">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                My PC &amp; Handheld Specs Profile
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Powers FPS badges, upscaler recommendations, and download ETAs across every game card.
              </p>
            </div>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                <Check className="w-3.5 h-3.5" />
                Saved to Profile
              </span>
            )}
          </div>

          {/* Device Mode & Resolution Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Gamepad2 className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Device Form Factor
              </span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-1">
                {HANDHELD_OPTIONS.map((opt) => {
                  const selected = activeHandheld === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSelectHandheld(opt.id)}
                      aria-pressed={selected}
                      className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#7C3AED] text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Monitor className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Target Resolution
              </span>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-1">
                {RESOLUTION_OPTIONS.map((resOpt) => {
                  const selected = activeResolution === resOpt.id;
                  return (
                    <button
                      key={resOpt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, resolution: resOpt.id }))}
                      aria-pressed={selected}
                      className={`rounded-lg px-2 py-1.5 text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[#7C3AED] text-white shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {resOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Hardware Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="page-rig-gpu"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Monitor className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Graphics Card (GPU)
              </label>
              <input
                id="page-rig-gpu"
                type="text"
                list="page-gpu-suggestions"
                value={draft.gpuText}
                onChange={(e) => setDraft((prev) => ({ ...prev, gpuText: e.target.value }))}
                placeholder="e.g. RTX 3060, GTX 1050 Ti, RX 6600"
                className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
              />
              <datalist id="page-gpu-suggestions">
                {GPU_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="page-rig-cpu"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Cpu className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Processor (CPU)
              </label>
              <input
                id="page-rig-cpu"
                type="text"
                list="page-cpu-suggestions"
                value={draft.cpuText}
                onChange={(e) => setDraft((prev) => ({ ...prev, cpuText: e.target.value }))}
                placeholder="e.g. Core i5-12400F or Ryzen 5 5600"
                className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
              />
              <datalist id="page-cpu-suggestions">
                {CPU_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="page-rig-ram"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <MemoryStick className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                System Memory (RAM in GB)
              </label>
              <input
                id="page-rig-ram"
                type="number"
                min={1}
                max={512}
                list="page-ram-suggestions"
                value={draft.ramGb}
                onChange={(e) => setDraft((prev) => ({ ...prev, ramGb: e.target.value }))}
                placeholder="e.g. 16"
                className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
              />
              <datalist id="page-ram-suggestions">
                {RAM_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="page-rig-mbps"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Wifi className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                Internet Speed (Mbps)
              </label>
              <input
                id="page-rig-mbps"
                type="number"
                min={1}
                max={10000}
                value={draftMbps}
                onChange={(e) => setDraftMbps(e.target.value)}
                placeholder="e.g. 100"
                className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setDraft(DEFAULT_PC_RIG);
                setDraftMbps('100');
                setPcRig(DEFAULT_PC_RIG);
                setInternetMbps(100);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Rig
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors shadow-[0_6px_18px_rgba(124,58,237,0.35)]"
            >
              <Save className="w-3.5 h-3.5" />
              Save PC Specs
            </button>
          </div>
        </form>

        {/* Right Column: Bottleneck, PSU & Catalog Compatibility Summary */}
        <div className="lg:col-span-4 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] pt-5 lg:pt-0 lg:pl-6">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
              Live Hardware &amp; Catalog Telemetry
            </div>

            {/* Bottleneck & PSU Readout */}
            <div
              className={`rounded-xl border p-3.5 space-y-1.5 ${
                draftHealth.bottleneckSeverity === 'heavy'
                  ? 'border-amber-500/40 bg-amber-500/10'
                  : draftHealth.bottleneckSeverity === 'mild'
                    ? 'border-sky-500/35 bg-sky-500/10'
                    : 'border-emerald-500/35 bg-emerald-500/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                  <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  {draftHealth.bottleneckLabel}
                </span>
                <span className="font-mono tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">
                  ~{draftHealth.estimatedWattage}W ·{' '}
                  {draftHealth.isHandheld
                    ? `${draftHealth.recommendedPsuW}W PD`
                    : `${draftHealth.recommendedPsuW}W+ PSU`}
                </span>
              </div>
              <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
                {draftHealth.bottleneckDetail}
              </p>
            </div>

            {/* Catalog Playability Breakdown */}
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">
                  Catalog Readiness
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                  {isSimulatingRig ? 'Simulated Rig' : 'Saved Rig'} · {pcRig.resolution || '1080p'}
                </span>
              </div>

              {activeRigReady ? (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2">
                    <div className="font-mono tabular-nums text-lg font-bold text-emerald-700 dark:text-emerald-300">
                      <RollingNumber value={catalogStats.recommended} />
                    </div>
                    <div className="text-[10px] font-medium text-emerald-800 dark:text-emerald-200/80">
                      60+ FPS Rec
                    </div>
                  </div>
                  <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-2">
                    <div className="font-mono tabular-nums text-lg font-bold text-sky-700 dark:text-sky-300">
                      <RollingNumber value={catalogStats.minimum} />
                    </div>
                    <div className="text-[10px] font-medium text-sky-800 dark:text-sky-200/80">
                      Playable Min
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2">
                    <div className="font-mono tabular-nums text-lg font-bold text-amber-700 dark:text-amber-300">
                      <RollingNumber value={catalogStats.upgrade} />
                    </div>
                    <div className="text-[10px] font-medium text-amber-800 dark:text-amber-200/80">
                      Needs Upgrade
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Enter your GPU, CPU, and RAM on the left and click <strong>Save PC Specs</strong> to score all {catalogStats.total} PC games.
                </p>
              )}
            </div>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
            Active GPU: <span className="text-slate-800 dark:text-slate-200">{pcRig.gpuText || 'Not set'}</span>
          </div>
        </div>
      </div>

      {/* Panel 2: Test-Drive a PC Build Simulator */}
      <div
        id="build-simulator"
        className="fluent-acrylic rounded-2xl p-5 sm:p-6 space-y-4 border border-amber-500/25"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <FlaskConical className="w-3.5 h-3.5" />
              Non-Destructive Upgrade Simulator
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
              Test-Drive a PC Build
            </h2>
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

      {/* Panel 3: Zero-Install Browser Hardware Lab */}
      <HardwareLabPanel />

      {/* Panel 4: Power-User PC Gamer Toolbox */}
      <PowerUserToolbox />
    </section>
  );
};
