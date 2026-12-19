import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Monitor, Pause, Play, RefreshCw } from 'lucide-react';
import { usePreferences } from '../../context/PreferencesContext';

interface MonitorLabProps {
  isSectionVisible: boolean;
}

const DEAD_PIXEL_COLORS = [
  { hex: '#000000', name: 'Black (Dead Subpixels)' },
  { hex: '#FFFFFF', name: 'White (Dark Pixels / Tint)' },
  { hex: '#FF0000', name: 'Pure Red' },
  { hex: '#00FF00', name: 'Pure Green' },
  { hex: '#0000FF', name: 'Pure Blue' },
  { hex: '#808080', name: '50% Uniform Gray (Banding)' },
] as const;

const CLARITY_SPEEDS = [480, 960, 1440] as const;

function computeMedian(values: number[]): number {
  if (values.length === 0) return 16.667;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export const MonitorLab: React.FC<MonitorLabProps> = ({ isSectionVisible }) => {
  const { reducedMotion: prefReducedMotion } = usePreferences();

  const osReducedMotion =
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const isReducedMotion = prefReducedMotion || osReducedMotion;

  // 1. 120-frame Refresh Rate Sampler
  const [hzRunNonce, setHzRunNonce] = useState(0);
  const [hzSampling, setHzSampling] = useState(true);
  const [sampleProgress, setSampleProgress] = useState(0);
  const [detectedHz, setDetectedHz] = useState<number | null>(null);
  const [frameTimeMs, setFrameTimeMs] = useState<number | null>(null);

  useEffect(() => {
    if (!isSectionVisible || typeof window === 'undefined') return;
    if (typeof document !== 'undefined' && document.hidden) return;

    let rafId = 0;
    let cancelled = false;
    let lastTs: number | null = null;
    const deltas: number[] = [];
    const TARGET_SAMPLES = 120;

    setHzSampling(true);
    setSampleProgress(0);

    const step = (ts: number) => {
      if (cancelled) return;
      if (lastTs !== null) {
        const dt = ts - lastTs;
        // Ignore tab-switch spikes or duplicate callbacks
        if (dt >= 1 && dt <= 200) {
          deltas.push(dt);
          if (deltas.length % 6 === 0 || deltas.length >= TARGET_SAMPLES) {
            setSampleProgress(deltas.length);
            const med = computeMedian(deltas);
            setFrameTimeMs(med);
            setDetectedHz(1000 / med);
          }
        }
      }
      lastTs = ts;

      if (deltas.length >= TARGET_SAMPLES) {
        const med = computeMedian(deltas);
        setFrameTimeMs(med);
        setDetectedHz(1000 / med);
        setSampleProgress(TARGET_SAMPLES);
        setHzSampling(false);
        return;
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isSectionVisible, hzRunNonce]);

  // 2. Fullscreen Dead-Pixel Sweep
  const fullscreenStageRef = useRef<HTMLDivElement | null>(null);
  const [sweepActive, setSweepActive] = useState(false);
  const [colorIdx, setColorIdx] = useState(0);
  const [hintVisible, setHintVisible] = useState(true);
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const resetHintIdleTimer = useCallback(() => {
    setHintVisible(true);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      setHintVisible(false);
      idleTimerRef.current = null;
    }, 2500);
  }, []);

  const stopSweep = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    }
    setSweepActive(false);
  }, []);

  const launchDeadPixelSweep = async () => {
    setFullscreenError(null);
    setColorIdx(0);
    setSweepActive(true);
    resetHintIdleTimer();

    const el = fullscreenStageRef.current;
    if (!el || typeof el.requestFullscreen !== 'function' || document.fullscreenEnabled === false) {
      setFullscreenError(
        'Native Fullscreen API is restricted by your browser; opened full-viewport dead-pixel overlay instead.'
      );
      return;
    }
    try {
      await el.requestFullscreen();
    } catch {
      setFullscreenError(
        'Fullscreen request was blocked; showing full-viewport color sweep instead. Press Esc to close.'
      );
    }
  };

  useEffect(() => {
    if (!sweepActive) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setColorIdx((prev) => (prev + 1) % DEAD_PIXEL_COLORS.length);
        resetHintIdleTimer();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setColorIdx((prev) => (prev - 1 + DEAD_PIXEL_COLORS.length) % DEAD_PIXEL_COLORS.length);
        resetHintIdleTimer();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        stopSweep();
      }
    };

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setSweepActive(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [sweepActive, resetHintIdleTimer, stopSweep]);

  useEffect(() => {
    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
      }
      if (
        typeof document !== 'undefined' &&
        document.fullscreenElement &&
        document.fullscreenElement === fullscreenStageRef.current
      ) {
        void document.exitFullscreen().catch(() => undefined);
      }
    };
  }, []);

  // 3. Motion Clarity / Ghosting Strip
  const [stripSpeed, setStripSpeed] = useState<(typeof CLARITY_SPEEDS)[number]>(960);
  const [stripPaused, setStripPaused] = useState<boolean>(() => isReducedMotion);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const markerRef = useRef<HTMLDivElement | null>(null);
  const markerXRef = useRef(0);

  useEffect(() => {
    if (isReducedMotion) {
      setStripPaused(true);
    }
  }, [isReducedMotion]);

  useEffect(() => {
    if (stripPaused || !isSectionVisible || typeof window === 'undefined') return;
    if (typeof document !== 'undefined' && document.hidden) return;

    let rafId = 0;
    let cancelled = false;
    let prevTs: number | null = null;

    const animateMarker = (ts: number) => {
      if (cancelled) return;
      if (prevTs !== null) {
        const dtSec = Math.min(0.05, (ts - prevTs) / 1000);
        const trackWidth = trackRef.current?.clientWidth || 720;
        const markerWidth = markerRef.current?.offsetWidth || 64;
        const span = trackWidth + markerWidth;
        markerXRef.current = (markerXRef.current + stripSpeed * dtSec) % span;
        if (markerRef.current) {
          markerRef.current.style.transform = `translate3d(${(markerXRef.current - markerWidth).toFixed(2)}px, 0, 0)`;
        }
      }
      prevTs = ts;
      rafId = window.requestAnimationFrame(animateMarker);
    };

    rafId = window.requestAnimationFrame(animateMarker);

    const onVis = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !cancelled && rafId === 0) {
        prevTs = null;
        rafId = window.requestAnimationFrame(animateMarker);
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [stripPaused, stripSpeed, isSectionVisible]);

  const roundedHz = detectedHz !== null ? Math.round(detectedHz) : null;
  const showLowHzTip = !hzSampling && roundedHz !== null && roundedHz <= 62;
  const activeColor = DEAD_PIXEL_COLORS[colorIdx];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Refresh Rate Detector */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                <Monitor className="w-3.5 h-3.5" />
                Live Refresh Rate Sampler
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                120-Frame Median Monitor Hz Detector
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setHzRunNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-500/15 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${hzSampling ? 'animate-spin' : ''}`} />
              Re-Test
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 py-2">
            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.03] p-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Detected Refresh Rate
              </div>
              <div className="mt-1 font-mono tabular-nums text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                {roundedHz !== null ? `${roundedHz} Hz` : '-- Hz'}
              </div>
              <div className="mt-1 font-mono tabular-nums text-[11px] text-[#6D28D9] dark:text-[#C084FC]">
                {hzSampling ? `Sampling ${sampleProgress}/120 frames` : '120-frame median locked'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.03] p-4">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Median Frame Time
              </div>
              <div className="mt-1 font-mono tabular-nums text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white">
                {frameTimeMs !== null ? `${frameTimeMs.toFixed(2)} ms` : '-- ms'}
              </div>
              <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                {detectedHz !== null ? `Exact: ${detectedHz.toFixed(1)} Hz` : 'Measuring rAF cadence'}
              </div>
            </div>
          </div>

          {showLowHzTip && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-300 leading-relaxed">
              Using a 120Hz+ monitor? Check Windows Settings → Display → Advanced display to ensure high refresh rate is enabled.
            </p>
          )}
        </div>

        {/* Fullscreen Dead-Pixel Sweep */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
              Fullscreen Uniformity &amp; Stuck-Pixel Sweep
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Solid-Color Dead-Pixel Check
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Fills your entire monitor with pure Black, White, Red, Green, Blue, and 50% Gray to expose stuck subpixels, backlight bleed, or OLED banding. Click or press Arrow keys to cycle.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {DEAD_PIXEL_COLORS.map((swatch, idx) => (
              <span
                key={swatch.hex}
                title={swatch.name}
                className={`w-6 h-6 rounded-md border ${
                  idx === colorIdx
                    ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/40'
                    : 'border-slate-300 dark:border-white/25'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
            <span className="ml-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
              6 test plates
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-white/[0.07]">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Controls auto-hide after 2.5s · Esc exits
            </span>
            <button
              type="button"
              onClick={() => void launchDeadPixelSweep()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              Launch Dead-Pixel Check
            </button>
          </div>

          {fullscreenError && !sweepActive && (
            <p className="text-xs text-amber-700 dark:text-amber-300">{fullscreenError}</p>
          )}
        </div>
      </div>

      {/* Motion Clarity / Ghosting Strip */}
      <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Motion Clarity &amp; Pixel Response Ghosting Strip
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Track the vertical white bars with your eyes across the dark lane to check overdrive inverse ghosting and sample-and-hold blur.
              {isReducedMotion ? ' Auto-paused because reduced motion is enabled.' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-white/12 bg-slate-100/80 dark:bg-white/[0.04] p-0.5">
              {CLARITY_SPEEDS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setStripSpeed(spd)}
                  className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums font-medium transition-colors whitespace-nowrap shrink-0 ${
                    stripSpeed === spd
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {spd} px/s
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setStripPaused((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.05] hover:bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {stripPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {stripPaused ? 'Resume' : 'Pause'}
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          className="relative h-24 w-full overflow-hidden rounded-xl border border-slate-800 bg-[#090A0F] select-none"
        >
          {/* Calibration vertical grid ticks */}
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'repeating-linear-gradient(to right, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 48px)',
            }}
          />
          <div
            ref={markerRef}
            className="absolute top-1/2 -mt-7 left-0 w-20 h-14 flex items-center justify-between px-2 rounded-lg border-2 border-white bg-[#151826] shadow-[0_0_18px_rgba(255,255,255,0.2)] will-change-transform"
            style={{ transform: 'translate3d(24px, 0, 0)' }}
          >
            <div className="w-1 h-9 bg-white" />
            <div className="flex flex-col items-center gap-1">
              <div className="w-5 h-5 rounded-full border-2 border-cyan-400 flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              </div>
              <div className="w-7 h-0.5 bg-emerald-400" />
            </div>
            <div className="w-1 h-9 bg-white" />
          </div>
        </div>
      </div>

      {/* Fullscreen Dead-Pixel Stage (rendered only when active; requestFullscreen targets it) */}
      <div
        ref={fullscreenStageRef}
        onClick={() => {
          setColorIdx((prev) => (prev + 1) % DEAD_PIXEL_COLORS.length);
          resetHintIdleTimer();
        }}
        onMouseMove={resetHintIdleTimer}
        className={
          sweepActive
            ? 'fixed inset-0 z-[100] cursor-pointer select-none flex items-end justify-center p-6'
            : 'hidden'
        }
        style={{ backgroundColor: activeColor.hex }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className={`rounded-xl border border-white/25 bg-black/80 px-4 py-2.5 text-xs text-white backdrop-blur-md shadow-2xl flex flex-wrap items-center gap-3 transition-opacity duration-300 ${
            hintVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <span className="font-semibold">{activeColor.name}</span>
          <span aria-hidden="true" className="text-white/40">·</span>
          <span className="font-mono tabular-nums text-white/80">
            {colorIdx + 1}/{DEAD_PIXEL_COLORS.length}
          </span>
          <span aria-hidden="true" className="text-white/40">·</span>
          <span className="text-white/80">Click or Arrow Left/Right to switch · Esc to exit</span>
          <button
            type="button"
            onClick={stopSweep}
            className="ml-1 rounded-md border border-white/25 bg-white/10 hover:bg-white/20 px-2.5 py-1 text-xs font-semibold text-white"
          >
            Exit
          </button>
        </div>
      </div>
    </div>
  );
};
