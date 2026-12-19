import React, { useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Mouse, RotateCcw } from 'lucide-react';

type MouseButtonKey = 'left' | 'middle' | 'right';

interface ButtonFaultStats {
  clicks: number;
  fastestMs: number | null;
  lastDeltaMs: number | null;
  faults: number;
}

const INITIAL_BUTTON_STATS: Record<MouseButtonKey, ButtonFaultStats> = {
  left: { clicks: 0, fastestMs: null, lastDeltaMs: null, faults: 0 },
  middle: { clicks: 0, fastestMs: null, lastDeltaMs: null, faults: 0 },
  right: { clicks: 0, fastestMs: null, lastDeltaMs: null, faults: 0 },
};

function getPollingTierLabel(hz: number): string {
  if (hz <= 0) return 'Swirl mouse inside pad to measure';
  if (hz < 220) return '125 Hz Office';
  if (hz < 720) return '500 Hz';
  if (hz < 1600) return '1000 Hz Gaming';
  return '2000–8000 Hz Esports';
}

export const MouseTester: React.FC = () => {
  // Polling Rate Meter state
  const supportsCoalesced =
    typeof window !== 'undefined' &&
    typeof PointerEvent !== 'undefined' &&
    typeof PointerEvent.prototype.getCoalescedEvents === 'function';

  const [liveHz, setLiveHz] = useState(0);
  const [peakHz, setPeakHz] = useState(0);
  const [avg1sHz, setAvg1sHz] = useState(0);
  const [sampleCount, setSampleCount] = useState(0);
  const [lastPointerType, setLastPointerType] = useState<string>('mouse');

  const timestampsRef = useRef<number[]>([]);
  const lastSampleTsRef = useRef<number | null>(null);
  const burstIntervalsRef = useRef<number[]>([]);
  const peakHzRef = useRef(0);
  const totalSamplesRef = useRef(0);

  // Double-Click Switch Fault Detector state
  const [buttonStats, setButtonStats] =
    useState<Record<MouseButtonKey, ButtonFaultStats>>(INITIAL_BUTTON_STATS);
  const lastClickTimeRef = useRef<Record<MouseButtonKey, number | null>>({
    left: null,
    middle: null,
    right: null,
  });
  const [latestFaultAlert, setLatestFaultAlert] = useState<{
    button: string;
    deltaMs: number;
  } | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    setLastPointerType(e.pointerType || 'mouse');
    const nativeEvt = e.nativeEvent;
    const coalesced =
      typeof nativeEvt.getCoalescedEvents === 'function'
        ? nativeEvt.getCoalescedEvents()
        : [nativeEvt];
    const events = coalesced.length > 0 ? coalesced : [nativeEvt];

    const nowWall = events[events.length - 1]?.timeStamp || performance.now();

    for (const evt of events) {
      const ts = evt.timeStamp || performance.now();
      const prev = lastSampleTsRef.current;
      if (prev !== null) {
        const dt = ts - prev;
        // Filter out 0ms synthetic duplicates and > 150ms idle pauses between mouse swipes
        if (dt > 0.05 && dt < 150) {
          const instHz = Math.min(8000, 1000 / dt);
          burstIntervalsRef.current.push(instHz);
          if (burstIntervalsRef.current.length > 24) {
            burstIntervalsRef.current.shift();
          }
          timestampsRef.current.push(ts);
          totalSamplesRef.current += 1;
        }
      }
      lastSampleTsRef.current = ts;
    }

    // Prune timestamps older than 1000ms for 1-second rolling average
    const cutoff = nowWall - 1000;
    timestampsRef.current = timestampsRef.current.filter((t) => t >= cutoff);

    if (burstIntervalsRef.current.length > 0) {
      const sorted = [...burstIntervalsRef.current].sort((a, b) => a - b);
      const medianHz = Math.round(sorted[Math.floor(sorted.length / 2)]);
      const rollingHz = timestampsRef.current.length;

      setLiveHz(medianHz);
      setAvg1sHz(rollingHz);
      setSampleCount(totalSamplesRef.current);

      const candidatePeak = Math.max(medianHz, rollingHz);
      if (candidatePeak > peakHzRef.current && burstIntervalsRef.current.length >= 6) {
        peakHzRef.current = candidatePeak;
        setPeakHz(candidatePeak);
      }
    }
  };

  const resetPollingStats = () => {
    timestampsRef.current = [];
    lastSampleTsRef.current = null;
    burstIntervalsRef.current = [];
    peakHzRef.current = 0;
    totalSamplesRef.current = 0;
    setLiveHz(0);
    setPeakHz(0);
    setAvg1sHz(0);
    setSampleCount(0);
  };

  const handleClickPadMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button === 1) {
      // Prevent browser middle-click auto-scroll circle inside test pad
      e.preventDefault();
    }
    const key: MouseButtonKey | null =
      e.button === 0 ? 'left' : e.button === 1 ? 'middle' : e.button === 2 ? 'right' : null;
    if (!key) return;

    const now = performance.now();
    const prev = lastClickTimeRef.current[key];
    lastClickTimeRef.current[key] = now;
    const delta = prev !== null ? now - prev : null;
    const isFault = delta !== null && delta < 80;

    if (isFault && delta !== null) {
      const label = key === 'left' ? 'Left Click' : key === 'right' ? 'Right Click' : 'Middle Click';
      setLatestFaultAlert({ button: label, deltaMs: delta });
    }

    setButtonStats((prevStats) => {
      const cur = prevStats[key];
      const nextFastest =
        delta === null
          ? cur.fastestMs
          : cur.fastestMs === null
            ? delta
            : Math.min(cur.fastestMs, delta);
      return {
        ...prevStats,
        [key]: {
          clicks: cur.clicks + 1,
          fastestMs: nextFastest,
          lastDeltaMs: delta,
          faults: cur.faults + (isFault ? 1 : 0),
        },
      };
    });
  };

  const resetClickStats = () => {
    lastClickTimeRef.current = { left: null, middle: null, right: null };
    setButtonStats(INITIAL_BUTTON_STATS);
    setLatestFaultAlert(null);
  };

  const tierReferenceHz = Math.max(avg1sHz, liveHz);
  const tierLabel = useMemo(() => getPollingTierLabel(tierReferenceHz), [tierReferenceHz]);
  const totalFaults =
    buttonStats.left.faults + buttonStats.middle.faults + buttonStats.right.faults;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left: Mouse Polling Rate Meter */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
              <Mouse className="w-3.5 h-3.5" />
              USB / Wireless Polling Rate Meter
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Move Mouse Rapidly in Circles Inside Pad
            </h4>
          </div>
          <button
            type="button"
            onClick={resetPollingStats}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Stats
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.03] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Live Hz</div>
            <div className="mt-0.5 font-mono tabular-nums text-xl sm:text-2xl font-extrabold text-[#6D28D9] dark:text-[#C084FC]">
              {liveHz}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.03] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">1s Rolling Avg</div>
            <div className="mt-0.5 font-mono tabular-nums text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              {avg1sHz}
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.03] p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Peak Hz</div>
            <div className="mt-0.5 font-mono tabular-nums text-xl sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-300">
              {peakHz}
            </div>
          </div>
        </div>

        <div
          onPointerMove={handlePointerMove}
          className="h-44 rounded-xl border-2 border-dashed border-purple-400/40 bg-slate-100/75 dark:bg-[#0D0C14]/85 flex flex-col items-center justify-center gap-1.5 text-center px-4 select-none cursor-crosshair touch-none hover:border-[#7C3AED] transition-colors"
        >
          <div className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
            {tierLabel}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {sampleCount} coalesced samples · Input: {lastPointerType}
          </div>
          {!supportsCoalesced && (
            <div className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
              Browser lacks getCoalescedEvents(); falling back to standard pointermove timing.
            </div>
          )}
        </div>
      </div>

      {/* Right: Double-Click Switch Fault Detector */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
              <Mouse className="w-3.5 h-3.5" />
              Microswitch Chatter &amp; Double-Click Fault Detector
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Click Pad (Flags Sub-80ms Unintended Repeat Clicks)
            </h4>
          </div>
          <button
            type="button"
            onClick={resetClickStats}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Clicks
          </button>
        </div>

        <div
          role="button"
          tabIndex={0}
          onMouseDown={handleClickPadMouseDown}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Mouse switch double-click test pad. Press Left, Right, or Middle mouse button repeatedly."
          className={`h-32 rounded-xl border-2 flex flex-col items-center justify-center gap-1.5 text-center px-4 select-none cursor-pointer transition-colors ${
            totalFaults > 0
              ? 'border-rose-500/70 bg-rose-500/10'
              : 'border-slate-300 dark:border-white/15 bg-slate-100/80 dark:bg-[#0D0C14]/85 hover:border-[#7C3AED]'
          }`}
        >
          {latestFaultAlert ? (
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Potential Switch Double-Click Fault on {latestFaultAlert.button} ({latestFaultAlert.deltaMs.toFixed(1)} ms)
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              Click Slowly or Rapidly with Left, Right, or Middle Button
            </div>
          )}
          <div className="text-[11px] text-slate-600 dark:text-slate-400">
            Context menu is disabled inside this pad so Right-Click faults can be tested cleanly.
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-white/[0.08] rounded-xl border border-slate-200 dark:border-white/[0.08] overflow-hidden text-xs">
          {(
            [
              { key: 'left', label: 'Left Switch' },
              { key: 'right', label: 'Right Switch' },
              { key: 'middle', label: 'Middle Wheel' },
            ] as const
          ).map(({ key, label }) => {
            const st = buttonStats[key];
            return (
              <div
                key={key}
                className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white/60 dark:bg-white/[0.015]"
              >
                <span className="font-semibold text-slate-900 dark:text-white">{label}</span>
                <div className="flex items-center gap-4 font-mono tabular-nums text-right">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 mr-1">Clicks:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{st.clicks}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 mr-1">Fastest:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {st.fastestMs !== null ? `${st.fastestMs.toFixed(1)} ms` : '--'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 mr-1">Faults:</span>
                    <span
                      className={`font-bold ${
                        st.faults > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-300'
                      }`}
                    >
                      {st.faults}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
