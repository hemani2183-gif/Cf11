import React, { useEffect, useState } from 'react';
import { Cpu, FlaskConical, Gamepad2, MemoryStick, Monitor, RotateCcw, Wifi, X, Zap } from 'lucide-react';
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
  type HandheldProfile,
  type PcRigProfile,
  type TargetResolution,
} from '../utils/pcCompatibility';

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

export const PcRigModal: React.FC = () => {
  const {
    savedPcRig,
    setPcRig,
    isSimulatingRig,
    simulatedBuildId,
    startRigSimulation,
    exitRigSimulation,
    rigModalOpen,
    setRigModalOpen,
  } = useGamerTools();
  const { internetMbps, setInternetMbps } = usePreferences();
  const [draft, setDraft] = useState<PcRigProfile>({
    ...DEFAULT_PC_RIG,
    ...savedPcRig,
  });
  const [draftMbps, setDraftMbps] = useState<string>(String(internetMbps));

  useEffect(() => {
    if (rigModalOpen) {
      setDraft({
        ...DEFAULT_PC_RIG,
        ...savedPcRig,
      });
      setDraftMbps(String(internetMbps));
    }
  }, [rigModalOpen, savedPcRig, internetMbps]);

  useEffect(() => {
    if (!rigModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRigModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [rigModalOpen, setRigModalOpen]);

  if (!rigModalOpen) return null;

  const activeHandheld: HandheldProfile = draft.handheld || 'desktop';
  const activeResolution: TargetResolution = draft.resolution || '1080p';
  const rigHealth = estimateBottleneckAndPsu(draft);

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
    setRigModalOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4"
      onClick={() => setRigModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Save Persistent PC Hardware Profile"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-lg rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100"
      >
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              My PC &amp; Handheld Rig Profile
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Save once to unlock live FPS performance tags on every game card.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRigModalOpen(false)}
            aria-label="Close PC hardware editor"
            className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Test-Drive a PC Build Simulator (non-destructive) */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-200">
                <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                Test-Drive a PC Build
              </span>
              {isSimulatingRig ? (
                <button
                  type="button"
                  onClick={exitRigSimulation}
                  className="text-[10px] font-semibold text-amber-800 dark:text-amber-200 underline hover:opacity-80"
                >
                  Restore My Rig
                </button>
              ) : (
                <span className="text-[10px] text-amber-800/80 dark:text-amber-200/80">
                  Won&apos;t overwrite saved specs
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {TEST_DRIVE_BUILD_PRESETS.map((preset) => {
                const active = simulatedBuildId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      startRigSimulation(preset.id);
                      setRigModalOpen(false);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-amber-500/25 bg-white/80 dark:bg-black/25 hover:bg-amber-500/20 text-slate-900 dark:text-amber-50'
                    }`}
                  >
                    <div className="text-[11px] font-bold leading-tight truncate">{preset.name}</div>
                    <div className={`text-[9px] truncate mt-0.5 ${active ? 'text-amber-100' : 'text-slate-600 dark:text-amber-200/75'}`}>
                      {preset.specSummary}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Device Form Factor: Desktop PC vs Handheld Mode */}
          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Gamepad2 className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Device Mode &amp; Handheld Toggle
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-100/80 dark:bg-[#12101C]/85 p-1">
              {HANDHELD_OPTIONS.map((opt) => {
                const selected = activeHandheld === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectHandheld(opt.id)}
                    aria-pressed={selected}
                    className={`rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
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
            {activeHandheld !== 'desktop' && (
              <p className="text-[11px] text-[#6D28D9] dark:text-[#C084FC]">
                {HANDHELD_PRESETS[activeHandheld].label} · {HANDHELD_PRESETS[activeHandheld].osNote}
              </p>
            )}
          </div>

          {/* Target Resolution */}
          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Monitor className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Target Gaming Resolution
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
                    className={`rounded-lg px-2.5 py-2 text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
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

          <div className="space-y-1.5">
            <label
              htmlFor="pc-rig-gpu"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Monitor className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Graphics Card (GPU)
            </label>
            <input
              id="pc-rig-gpu"
              type="text"
              list="modal-gpu-suggestions"
              value={draft.gpuText}
              onChange={(e) => setDraft((prev) => ({ ...prev, gpuText: e.target.value }))}
              placeholder="e.g. RTX 3060, GTX 1650, or RX 6600"
              className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
            />
            <datalist id="modal-gpu-suggestions">
              {GPU_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="pc-rig-cpu"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Cpu className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Processor (CPU)
            </label>
            <input
              id="pc-rig-cpu"
              type="text"
              list="modal-cpu-suggestions"
              value={draft.cpuText}
              onChange={(e) => setDraft((prev) => ({ ...prev, cpuText: e.target.value }))}
              placeholder="e.g. Core i5-12400F or Ryzen 5 5600"
              className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
            />
            <datalist id="modal-cpu-suggestions">
              {CPU_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="pc-rig-ram"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <MemoryStick className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                System Memory (RAM in GB)
              </label>
              <input
                id="pc-rig-ram"
                type="number"
                min={1}
                max={512}
                list="modal-ram-suggestions"
                value={draft.ramGb}
                onChange={(e) => setDraft((prev) => ({ ...prev, ramGb: e.target.value }))}
                placeholder="e.g. 16"
                className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2.5 text-xs sm:text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
              />
              <datalist id="modal-ram-suggestions">
                {RAM_SUGGESTIONS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pc-rig-mbps"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <Wifi className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400" />
                Internet Speed (Mbps)
              </label>
              <input
                id="pc-rig-mbps"
                type="number"
                min={1}
                max={10000}
                value={draftMbps}
                onChange={(e) => setDraftMbps(e.target.value)}
                placeholder="e.g. 100"
                className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2.5 text-xs sm:text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
              />
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Shows download ETA on every game card.
              </p>
            </div>
          </div>

          {/* Bottleneck & PSU Wattage Estimator */}
          <div
            className={`rounded-xl border p-3.5 space-y-1.5 ${
              rigHealth.bottleneckSeverity === 'heavy'
                ? 'border-amber-500/40 bg-amber-500/10'
                : rigHealth.bottleneckSeverity === 'mild'
                  ? 'border-sky-500/35 bg-sky-500/10'
                  : 'border-emerald-500/35 bg-emerald-500/10'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                {rigHealth.bottleneckLabel}
              </span>
              <span className="font-mono tabular-nums text-[11px] font-bold text-slate-800 dark:text-slate-100">
                ~{rigHealth.estimatedWattage}W Load ·{' '}
                {rigHealth.isHandheld
                  ? `${rigHealth.recommendedPsuW}W USB-C PD`
                  : `${rigHealth.recommendedPsuW}W+ PSU`}
              </span>
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug">
              {rigHealth.bottleneckDetail}
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                setDraft(DEFAULT_PC_RIG);
                setDraftMbps('100');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Rig
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRigModalOpen(false)}
                className="rounded-lg px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors"
              >
                Save Rig Profile
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
