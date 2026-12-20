import React, { useMemo } from 'react';
import { FlaskConical, RotateCcw, Sparkles } from 'lucide-react';
import { useGamerTools } from '../context/GamerToolsContext';
import { useCatalog } from '../context/CatalogContext';
import {
  TEST_DRIVE_BUILD_PRESETS,
  calculateRigDeltaPlayableCount,
  isPcRigComplete,
} from '../utils/pcCompatibility';

export const RigSimulationBanner: React.FC = () => {
  const {
    isSimulatingRig,
    simulatedBuildId,
    simulatedBuildLabel,
    pcRig,
    savedPcRig,
    startRigSimulation,
    exitRigSimulation,
  } = useGamerTools();
  const { allEntries } = useCatalog();

  const deltaStats = useMemo(() => {
    if (!isSimulatingRig || allEntries.length === 0) return null;
    return calculateRigDeltaPlayableCount(
      savedPcRig,
      pcRig,
      allEntries.map((e) => ({
        title: e.game.title,
        year: e.game.year,
        category: e.game.category,
        tags: e.game.tags,
        platformBadge: e.game.platformBadge,
        minSpecs: e.game.fallbackMinSpecs,
        recSpecs: e.game.fallbackRecSpecs,
      }))
    );
  }, [isSimulatingRig, savedPcRig, pcRig, allEntries]);

  if (!isSimulatingRig) return null;

  const hasSavedRig = isPcRigComplete(savedPcRig);

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-[64px] z-30 border-b border-amber-500/35 bg-amber-50/95 dark:bg-[#1E1710]/95 backdrop-blur-md text-slate-900 dark:text-amber-50 shadow-sm"
    >
      <div className="mx-auto max-w-[1280px] px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <span className="inline-flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300 shrink-0">
            <FlaskConical className="w-3.5 h-3.5 shrink-0" />
            Simulating: {simulatedBuildLabel}
          </span>
          {deltaStats && (
            <>
              <span aria-hidden="true" className="text-amber-600/60 dark:text-amber-400/50">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">
                <Sparkles className="w-3 h-3 shrink-0" />
                {hasSavedRig
                  ? deltaStats.delta > 0
                    ? `+${deltaStats.delta} newly playable games vs. your rig`
                    : deltaStats.delta < 0
                      ? `${deltaStats.delta} playable vs. your rig (${deltaStats.simPlayable} total)`
                      : `Same playable count as your rig (${deltaStats.simPlayable} total)`
                  : `${deltaStats.simPlayable} AAA titles smoothly playable`}
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-1 mr-1">
            {TEST_DRIVE_BUILD_PRESETS.map((preset) => {
              const active = simulatedBuildId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => startRigSimulation(preset.id)}
                  className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-600 text-white'
                      : 'text-amber-900 dark:text-amber-200 hover:bg-amber-500/20'
                  }`}
                >
                  {preset.priceTag}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={exitRigSimulation}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-600/40 bg-white dark:bg-amber-500/20 hover:bg-amber-600 hover:text-white dark:hover:bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-amber-900 dark:text-amber-100 transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            Exit Simulation (Restore My Rig)
          </button>
        </div>
      </div>
    </div>
  );
};
