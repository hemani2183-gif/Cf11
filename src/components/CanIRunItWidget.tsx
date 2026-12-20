import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  FlaskConical,
  Gauge,
  HardDrive,
  Loader2,
  MemoryStick,
  Monitor,
  Play,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
  Youtube,
  Zap,
} from 'lucide-react';
import { useGamerTools } from '../context/GamerToolsContext';
import { useCatalog } from '../context/CatalogContext';
import type { PcSpecRow } from '../data/studioGames';
import {
  CPU_SUGGESTIONS,
  DEFAULT_PC_RIG,
  GPU_SUGGESTIONS,
  HANDHELD_PRESETS,
  RAM_SUGGESTIONS,
  calculateUpgradeImpact,
  estimateBottleneckAndPsu,
  estimateGamePerformanceTag,
  evaluatePcCompatibility,
  getEffectiveRigHardware,
  isPcRigComplete,
  parseRamInputGb,
} from '../utils/pcCompatibility';

interface CanIRunItWidgetProps {
  gameTitle: string;
  minSpecs: PcSpecRow[];
  recSpecs: PcSpecRow[];
  loading?: boolean;
  compactEmbed?: boolean;
}

interface BenchmarkVideoResult {
  videoId: string;
  title: string;
  channel: string;
  durationText: string;
  viewCountText: string;
  embedUrl: string;
}

export const CanIRunItWidget: React.FC<CanIRunItWidgetProps> = ({
  gameTitle,
  minSpecs,
  recSpecs,
  loading = false,
  compactEmbed = false,
}) => {
  const { pcRig, setPcRig, setRigModalOpen } = useGamerTools();
  const { allEntries } = useCatalog();

  const [gpuInput, setGpuInput] = useState(pcRig.gpuText);
  const [cpuInput, setCpuInput] = useState(pcRig.cpuText);
  const [ramInput, setRamInput] = useState(pcRig.ramGb);
  const [formError, setFormError] = useState<string | null>(null);
  const [resultModalOpen, setResultModalOpen] = useState(false);

  const [benchmarkModalOpen, setBenchmarkModalOpen] = useState(false);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [benchmarkData, setBenchmarkData] = useState<{
    query: string;
    searchUrl: string;
    results: BenchmarkVideoResult[];
  } | null>(null);
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);

  // Sync local inputs if user edits specs from Settings or another drawer
  useEffect(() => {
    setGpuInput(pcRig.gpuText);
    setCpuInput(pcRig.cpuText);
    setRamInput(pcRig.ramGb);
  }, [pcRig.gpuText, pcRig.cpuText, pcRig.ramGb]);

  useEffect(() => {
    if (!resultModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setResultModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [resultModalOpen]);

  const draftRig = useMemo(
    () => ({
      gpuText: gpuInput.trim(),
      cpuText: cpuInput.trim(),
      ramGb: ramInput.trim(),
      resolution: pcRig.resolution || '1080p',
      handheld: pcRig.handheld || 'desktop',
    }),
    [gpuInput, cpuInput, ramInput, pcRig.resolution, pcRig.handheld]
  );

  const report = useMemo(
    () => evaluatePcCompatibility(draftRig, minSpecs, recSpecs),
    [draftRig, minSpecs, recSpecs]
  );

  const liveTag = useMemo(
    () => estimateGamePerformanceTag(draftRig, { title: gameTitle }, minSpecs, recSpecs),
    [draftRig, gameTitle, minSpecs, recSpecs]
  );

  const rigHealth = useMemo(() => estimateBottleneckAndPsu(draftRig), [draftRig]);
  const upgradeImpact = useMemo(() => {
    if (compactEmbed || !isPcRigComplete(draftRig)) return null;
    if (report.verdict === 'recommended') return null;
    const sample = allEntries.slice(0, 120).map((e) => ({
      title: e.game.title,
      year: e.game.year,
      category: e.game.category,
      tags: e.game.tags,
      minSpecs: e.game.fallbackMinSpecs,
      recSpecs: e.game.fallbackRecSpecs,
    }));
    return calculateUpgradeImpact(draftRig, sample);
  }, [compactEmbed, draftRig, report.verdict, allEntries]);

  const handleOpenRigBenchmarks = () => {
    const eff = getEffectiveRigHardware(draftRig);
    const qParts = [
      gameTitle,
      eff.gpuText || 'GTX 1650',
      eff.cpuText || '',
      eff.resolution || '1080p',
      'benchmark',
    ].filter(Boolean);
    const queryStr = qParts.join(' ');
    setBenchmarkModalOpen(true);
    setBenchmarkLoading(true);
    setSelectedVideoIdx(0);
    fetch(`/api/youtube-benchmarks?q=${encodeURIComponent(queryStr)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload) {
          setBenchmarkData(payload);
        } else {
          setBenchmarkData({
            query: queryStr,
            searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(queryStr)}`,
            results: [],
          });
        }
      })
      .catch(() => {
        setBenchmarkData({
          query: queryStr,
          searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(queryStr)}`,
          results: [],
        });
      })
      .finally(() => setBenchmarkLoading(false));
  };

  const handleCheckSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedRam = parseRamInputGb(ramInput);
    if (gpuInput.trim().length < 2) {
      setFormError('Please enter your graphics card (GPU), e.g. RTX 3060 or GTX 1650.');
      return;
    }
    if (cpuInput.trim().length < 2) {
      setFormError('Please enter your processor (CPU), e.g. Core i5-12400 or Ryzen 5 5600.');
      return;
    }
    if (parsedRam === null || parsedRam < 1 || parsedRam > 512) {
      setFormError('Please enter your system RAM in GB (for example: 8, 16, or 32).');
      return;
    }

    setFormError(null);
    setPcRig({
      gpuText: gpuInput.trim(),
      cpuText: cpuInput.trim(),
      ramGb: String(parsedRam),
      resolution: pcRig.resolution || '1080p',
      handheld: pcRig.handheld || 'desktop',
    });
    setResultModalOpen(true);
  };

  const handleClearSpecs = () => {
    setGpuInput('');
    setCpuInput('');
    setRamInput('');
    setFormError(null);
    setResultModalOpen(false);
    setPcRig(DEFAULT_PC_RIG);
  };

  const VerdictIcon =
    report.verdict === 'recommended'
      ? CheckCircle2
      : report.verdict === 'minimum'
        ? AlertTriangle
        : report.verdict === 'upgrade'
          ? XCircle
          : Cpu;

  const modalAccent =
    report.verdict === 'recommended'
      ? {
          box: 'border-emerald-500/40 bg-emerald-500/10',
          icon: 'text-emerald-600 dark:text-emerald-400',
          title: 'text-emerald-800 dark:text-emerald-200',
        }
      : report.verdict === 'minimum'
        ? {
            box: 'border-amber-500/40 bg-amber-500/10',
            icon: 'text-amber-600 dark:text-amber-400',
            title: 'text-amber-800 dark:text-amber-200',
          }
        : report.verdict === 'upgrade'
          ? {
              box: 'border-rose-500/40 bg-rose-500/10',
              icon: 'text-rose-600 dark:text-rose-400',
              title: 'text-rose-800 dark:text-rose-200',
            }
          : {
              box: 'border-slate-300 dark:border-white/15 bg-slate-100/80 dark:bg-white/[0.04]',
              icon: 'text-slate-500 dark:text-slate-400',
              title: 'text-slate-800 dark:text-slate-200',
            };

  return (
    <>
      <form
        onSubmit={handleCheckSubmit}
        className="fluent-acrylic purple-glow-panel rounded-2xl p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC]">
              <Gauge className="w-3.5 h-3.5" />
              Can My PC Run {gameTitle}?
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Enter Your PC Specs to Check Compatibility
            </h3>
          </div>

          {(gpuInput || cpuInput || ramInput) && (
            <button
              type="button"
              onClick={handleClearSpecs}
              className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-lg border border-slate-300 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Clear Inputs
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* GPU Input */}
          <div className="space-y-1">
            <label
              htmlFor="canirunit-gpu"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Monitor className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Your GPU (Graphics Card)
            </label>
            <input
              id="canirunit-gpu"
              type="text"
              list="gp-gpu-suggestions"
              value={gpuInput}
              onChange={(e) => {
                setGpuInput(e.target.value);
                setFormError(null);
              }}
              placeholder="e.g. RTX 3060 or GTX 1650"
              className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
            />
            <datalist id="gp-gpu-suggestions">
              {GPU_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          {/* CPU Input */}
          <div className="space-y-1">
            <label
              htmlFor="canirunit-cpu"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Cpu className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Your CPU (Processor)
            </label>
            <input
              id="canirunit-cpu"
              type="text"
              list="gp-cpu-suggestions"
              value={cpuInput}
              onChange={(e) => {
                setCpuInput(e.target.value);
                setFormError(null);
              }}
              placeholder="e.g. Core i5-12400 or Ryzen 5 5600"
              className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
            />
            <datalist id="gp-cpu-suggestions">
              {CPU_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          {/* RAM Input */}
          <div className="space-y-1">
            <label
              htmlFor="canirunit-ram"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <MemoryStick className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              Your RAM (GB)
            </label>
            <input
              id="canirunit-ram"
              type="number"
              min={1}
              max={512}
              list="gp-ram-suggestions"
              value={ramInput}
              onChange={(e) => {
                setRamInput(e.target.value);
                setFormError(null);
              }}
              placeholder="e.g. 16"
              className="w-full rounded-xl border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#13111C] px-3 py-2 text-xs sm:text-sm font-mono tabular-nums text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
            />
            <datalist id="gp-ram-suggestions">
              {RAM_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
        </div>

        {formError && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {formError}
          </p>
        )}

        {isPcRigComplete(draftRig) && (
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/75 dark:bg-white/[0.03] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Zap className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                {rigHealth.bottleneckLabel}
              </span>
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline truncate">
                — {rigHealth.bottleneckDetail}
              </span>
            </div>
            <span className="font-mono tabular-nums text-[11px] font-bold text-[#6D28D9] dark:text-[#C084FC] shrink-0">
              ~{rigHealth.estimatedWattage}W ·{' '}
              {rigHealth.isHandheld
                ? `${rigHealth.recommendedPsuW}W USB-C PD`
                : `${rigHealth.recommendedPsuW}W+ PSU`}
            </span>
          </div>
        )}

        {upgradeImpact && upgradeImpact.unlockedTitlesCount > 0 && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-100">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <span>
              <strong>Upgrade Impact Preview:</strong> Upgrading to an{' '}
              <strong>{upgradeImpact.suggestedGpuLabel}</strong> unlocks{' '}
              <strong className="font-mono tabular-nums">
                {upgradeImpact.unlockedTitlesCount} more AAA titles
              </strong>{' '}
              in this library at 1080p 60 FPS (total {upgradeImpact.upgradedPlayableCount} playable smoothly).
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2">
            <span>
              Mode:{' '}
              <strong className="font-mono text-slate-700 dark:text-slate-200">
                {pcRig.handheld && pcRig.handheld !== 'desktop'
                  ? HANDHELD_PRESETS[pcRig.handheld].shortLabel
                  : `Desktop ${(pcRig.resolution || '1080p').toUpperCase()}`}
              </strong>
            </span>
            {liveTag && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                  {liveTag.label}
                </span>
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!compactEmbed && (
              <>
                <button
                  type="button"
                  onClick={() => setRigModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-600 hover:text-white px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 transition-colors whitespace-nowrap"
                >
                  <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                  Test-Drive a PC Build
                </button>
                <button
                  type="button"
                  onClick={handleOpenRigBenchmarks}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-600 hover:text-white px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200 transition-colors whitespace-nowrap"
                >
                  <Youtube className="w-3.5 h-3.5 shrink-0" />
                  Watch Gameplay on My Rig
                </button>
              </>
            )}
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <Gauge className="w-4 h-4 shrink-0" />
              {loading ? 'Loading Game Specs...' : 'Check Whether It Will Run'}
            </button>
          </div>
        </div>
      </form>

      {/* Compact Result Popup Window ("little box") */}
      {resultModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setResultModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Compatibility result for ${gameTitle}`}
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-lg rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100"
          >
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-[#6D28D9] dark:text-[#C084FC]">
                  PC Compatibility Check
                </div>
                <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {gameTitle}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setResultModalOpen(false)}
                aria-label="Close compatibility result"
                className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              {/* Verdict Banner */}
              <div className={`rounded-xl border p-4 flex items-start gap-3 ${modalAccent.box}`}>
                <VerdictIcon className={`w-6 h-6 shrink-0 mt-0.5 ${modalAccent.icon}`} />
                <div className="space-y-1">
                  <div className={`text-sm sm:text-base font-bold ${modalAccent.title}`}>
                    {report.headline}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                    {report.subtext}
                  </p>
                </div>
              </div>

              {/* Component-by-Component Check */}
              {report.checks.length > 0 && (
                <div className="space-y-2">
                  {report.checks.map((item) => {
                    const pill =
                      item.status === 'pass'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                        : item.status === 'borderline'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30';
                    const tagText =
                      item.status === 'pass'
                        ? 'Recommended Ready'
                        : item.status === 'borderline'
                          ? 'Meets Minimum'
                          : 'Upgrade Needed';

                    return (
                      <div
                        key={item.component}
                        className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-[#13111C]/85 p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {item.component}: {item.userValue}
                          </span>
                          <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${pill}`}>
                            {tagText}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Min: {item.requiredMin}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Rec: {item.requiredRec}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Related Tips: Expected Performance + Storage / DirectX / OS */}
              <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-50/90 dark:bg-white/[0.03] p-3.5 space-y-2 text-xs">
                <div className="flex items-start gap-2 text-slate-700 dark:text-slate-200">
                  <Sparkles className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC] shrink-0 mt-0.5" />
                  <span>{report.performanceNote}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 border-t border-slate-200 dark:border-white/[0.07] text-[11px] text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <HardDrive className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                    Storage: <strong className="text-slate-800 dark:text-slate-200">{report.storageRequired}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{report.directXRequired}</span>
                  <span aria-hidden="true">·</span>
                  <span>{report.osRequired}</span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResultModalOpen(false)}
                  className="rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-5 py-2 text-xs font-semibold text-white transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rig-Matched YouTube Benchmark Modal */}
      {benchmarkModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
          onClick={() => setBenchmarkModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Rig-matched gameplay benchmarks for ${gameTitle}`}
            onClick={(e) => e.stopPropagation()}
            className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-2xl rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100"
          >
            <div className="px-5 py-3.5 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5">
                  <Youtube className="w-3.5 h-3.5" />
                  Rig-Matched Gameplay Benchmark Player
                </div>
                <h4 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                  {benchmarkData?.query || `${gameTitle} Benchmark`}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setBenchmarkModalOpen(false)}
                aria-label="Close benchmark player"
                className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 max-h-[82vh] overflow-y-auto">
              {benchmarkLoading ? (
                <div className="aspect-[16/9] rounded-xl bg-[#0D0B14] flex flex-col items-center justify-center gap-2 text-xs text-slate-300">
                  <Loader2 className="w-6 h-6 animate-spin text-[#C084FC]" />
                  <span>Finding real FPS test videos matching your GPU &amp; CPU...</span>
                </div>
              ) : benchmarkData?.results && benchmarkData.results.length > 0 ? (
                <>
                  <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-black border border-purple-300/20">
                    <iframe
                      title={benchmarkData.results[selectedVideoIdx]?.title || gameTitle}
                      src={`${benchmarkData.results[selectedVideoIdx]?.embedUrl}?rel=0`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {benchmarkData.results.map((vid, vIdx) => (
                      <button
                        key={vid.videoId}
                        type="button"
                        onClick={() => setSelectedVideoIdx(vIdx)}
                        className={`rounded-xl border p-2.5 text-left transition-colors ${
                          selectedVideoIdx === vIdx
                            ? 'border-[#7C3AED] bg-purple-500/15'
                            : 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.03] hover:border-purple-400/50'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                          <Play className="w-3 h-3 text-rose-500 shrink-0" />
                          <span className="truncate">{vid.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {vid.channel}
                          {vid.durationText ? ` · ${vid.durationText}` : ''}
                          {vid.viewCountText ? ` · ${vid.viewCountText}` : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-white/10 p-6 text-center space-y-2 text-xs text-slate-600 dark:text-slate-300">
                  <p>No direct embeddable benchmark video returned for this exact combo.</p>
                </div>
              )}

              {benchmarkData?.searchUrl && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/[0.08]">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Matched automatically using your saved rig profile
                  </span>
                  <a
                    href={benchmarkData.searchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                  >
                    Open Full YouTube Results
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
