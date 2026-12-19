import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Gamepad2, RotateCcw, Vibrate } from 'lucide-react';

interface GamepadTesterProps {
  isSectionVisible: boolean;
}

type HapticGamepad = Omit<Gamepad, 'vibrationActuator'> & {
  vibrationActuator?: {
    type?: string;
    playEffect?: (
      type: 'dual-rumble',
      params: {
        duration: number;
        startDelay?: number;
        strongMagnitude: number;
        weakMagnitude: number;
      }
    ) => Promise<unknown>;
  };
};

interface StickSnapshot {
  rawX: number;
  rawY: number;
  x: number;
  y: number;
  magnitude: number;
  peakOffCenterPct: number;
  driftStatus: 'healthy' | 'mild' | 'severe';
  driftElapsedMs: number;
}

interface GamepadLiveState {
  index: number;
  id: string;
  mapping: string;
  leftStick: StickSnapshot;
  rightStick: StickSnapshot;
  l2: number;
  r2: number;
  buttons: { pressed: boolean; value: number }[];
  hasRumble: boolean;
}

interface DriftTracker {
  anchorX: number;
  anchorY: number;
  sustainedSince: number | null;
  peakMagnitude: number;
  detectedSeverity: 'healthy' | 'mild' | 'severe';
}

const STANDARD_BUTTON_LABELS: Record<number, string> = {
  0: 'A / Cross',
  1: 'B / Circle',
  2: 'X / Square',
  3: 'Y / Triangle',
  4: 'L1 / LB',
  5: 'R1 / RB',
  6: 'L2',
  7: 'R2',
  8: 'Back / Share',
  9: 'Start / Menu',
  10: 'L3',
  11: 'R3',
  12: 'D-Pad Up',
  13: 'D-Pad Down',
  14: 'D-Pad Left',
  15: 'D-Pad Right',
  16: 'Home / Guide',
};

const EMPTY_STICK: StickSnapshot = {
  rawX: 0,
  rawY: 0,
  x: 0,
  y: 0,
  magnitude: 0,
  peakOffCenterPct: 0,
  driftStatus: 'healthy',
  driftElapsedMs: 0,
};

function createDriftTracker(): DriftTracker {
  return {
    anchorX: 0,
    anchorY: 0,
    sustainedSince: null,
    peakMagnitude: 0,
    detectedSeverity: 'healthy',
  };
}

function clampUnit(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(-1, Math.min(1, val));
}

function applyDeadzone(x: number, y: number, deadzone: number): { x: number; y: number; mag: number } {
  const rawMag = Math.min(1, Math.hypot(x, y));
  if (rawMag <= deadzone) {
    return { x: 0, y: 0, mag: rawMag };
  }
  const scale = (rawMag - deadzone) / Math.max(0.001, 1 - deadzone);
  const ratio = scale / rawMag;
  return {
    x: clampUnit(x * ratio),
    y: clampUnit(y * ratio),
    mag: rawMag,
  };
}

function evaluateStick(
  rawX: number,
  rawY: number,
  deadzone: number,
  tracker: DriftTracker,
  now: number
): StickSnapshot {
  const cx = clampUnit(rawX);
  const cy = clampUnit(rawY);
  const mag = Math.min(1, Math.hypot(cx, cy));
  const { x, y } = applyDeadzone(cx, cy, deadzone);

  // Track resting off-center peak when near neutral/drift zone (< 0.75) or record active resting drift
  const moveDelta = Math.hypot(cx - tracker.anchorX, cy - tracker.anchorY);
  const isRestingRange = mag > 0.05 && mag < 0.75;

  if (isRestingRange) {
    if (tracker.sustainedSince === null) {
      tracker.sustainedSince = now;
      tracker.anchorX = cx;
      tracker.anchorY = cy;
    } else if (moveDelta > 0.14) {
      // User actively moved the stick; reset resting timer to avoid false positives while gaming
      tracker.sustainedSince = now;
      tracker.anchorX = cx;
      tracker.anchorY = cy;
    }

    if (mag > tracker.peakMagnitude && moveDelta <= 0.14) {
      tracker.peakMagnitude = mag;
    }

    const elapsed = now - tracker.sustainedSince;
    if (elapsed >= 1500) {
      tracker.detectedSeverity = tracker.peakMagnitude > 0.18 ? 'severe' : 'mild';
    }
  } else {
    tracker.sustainedSince = null;
    tracker.anchorX = cx;
    tracker.anchorY = cy;
  }

  const elapsedMs = tracker.sustainedSince !== null ? now - tracker.sustainedSince : 0;

  return {
    rawX: cx,
    rawY: cy,
    x,
    y,
    magnitude: mag,
    peakOffCenterPct: Math.round(tracker.peakMagnitude * 1000) / 10,
    driftStatus: tracker.detectedSeverity,
    driftElapsedMs: elapsedMs,
  };
}

interface StickRadarProps {
  label: string;
  axesLabel: string;
  stick: StickSnapshot;
  deadzone: number;
}

const StickRadar: React.FC<StickRadarProps> = ({ label, axesLabel, stick, deadzone }) => {
  const size = 188;
  const center = size / 2;
  const radius = 74;
  const deadzoneR = Math.max(2, Math.min(radius, deadzone * radius));
  const dotX = center + stick.rawX * radius;
  const dotY = center + stick.rawY * radius;

  const driftBadge =
    stick.driftStatus === 'severe'
      ? {
          text: 'Severe Drift Detected',
          cls: 'text-rose-700 dark:text-rose-300',
        }
      : stick.driftStatus === 'mild'
        ? {
            text: 'Mild Drift Detected',
            cls: 'text-amber-700 dark:text-amber-300',
          }
        : {
            text: 'Centered · Healthy',
            cls: 'text-emerald-700 dark:text-emerald-300',
          };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] p-4 flex flex-col items-center gap-3">
      <div className="w-full flex items-center justify-between gap-2 text-xs">
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{label}</div>
          <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {axesLabel}
          </div>
        </div>
        <span className={`font-semibold text-[11px] text-right ${driftBadge.cls}`}>
          {driftBadge.text}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-44 h-44 select-none overflow-visible"
        role="img"
        aria-label={`${label} XY position radar`}
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-slate-300 dark:text-white/20"
        />
        <circle
          cx={center}
          cy={center}
          r={radius * 0.5}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          className="text-slate-200 dark:text-white/10"
        />
        <line
          x1={center - radius}
          y1={center}
          x2={center + radius}
          y2={center}
          stroke="currentColor"
          strokeWidth="1"
          className="text-slate-200 dark:text-white/10"
        />
        <line
          x1={center}
          y1={center - radius}
          x2={center}
          y2={center + radius}
          stroke="currentColor"
          strokeWidth="1"
          className="text-slate-200 dark:text-white/10"
        />
        {/* Active deadzone threshold ring */}
        <circle
          cx={center}
          cy={center}
          r={deadzoneR}
          fill="rgba(124, 58, 237, 0.1)"
          stroke="#8B5CF6"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        {/* Stick vector line */}
        <line
          x1={center}
          y1={center}
          x2={dotX}
          y2={dotY}
          stroke="#7C3AED"
          strokeWidth="1.75"
          strokeOpacity="0.65"
        />
        {/* Crosshair reticle */}
        <circle
          cx={dotX}
          cy={dotY}
          r="6.5"
          fill={
            stick.driftStatus === 'severe'
              ? '#EF4444'
              : stick.driftStatus === 'mild'
                ? '#F59E0B'
                : stick.magnitude > deadzone
                  ? '#7C3AED'
                  : '#10B981'
          }
          stroke="#FFFFFF"
          strokeWidth="2"
        />
      </svg>

      <div className="w-full grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-white/[0.07] text-center font-mono tabular-nums">
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">Raw X / Y</div>
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            {stick.rawX.toFixed(2)}, {stick.rawY.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">Filtered</div>
          <div className="text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
            {stick.x.toFixed(2)}, {stick.y.toFixed(2)}
          </div>
        </div>
        <div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400">Peak Drift</div>
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            {stick.peakOffCenterPct.toFixed(1)}%
          </div>
        </div>
      </div>
    </div>
  );
};

export const GamepadTester: React.FC<GamepadTesterProps> = ({ isSectionVisible }) => {
  const apiSupported =
    typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';

  const [deadzone, setDeadzone] = useState<number>(0.08);
  const [connectedPads, setConnectedPads] = useState<{ index: number; id: string }[]>([]);
  const [activePadIndex, setActivePadIndex] = useState<number | null>(null);
  const [padState, setPadState] = useState<GamepadLiveState | null>(null);
  const [rumbleStatus, setRumbleStatus] = useState<string | null>(null);

  const leftDriftRef = useRef<DriftTracker>(createDriftTracker());
  const rightDriftRef = useRef<DriftTracker>(createDriftTracker());
  const deadzoneRef = useRef(deadzone);
  deadzoneRef.current = deadzone;
  const activePadIndexRef = useRef(activePadIndex);
  activePadIndexRef.current = activePadIndex;

  const refreshConnectedList = useCallback(() => {
    if (!apiSupported) return [] as { index: number; id: string }[];
    const pads = Array.from(navigator.getGamepads() || []).filter(
      (gp): gp is Gamepad => Boolean(gp && gp.connected)
    );
    const summary = pads.map((p) => ({ index: p.index, id: p.id }));
    setConnectedPads(summary);

    if (summary.length === 0) {
      setActivePadIndex(null);
      setPadState(null);
    } else if (
      activePadIndexRef.current === null ||
      !summary.some((p) => p.index === activePadIndexRef.current)
    ) {
      setActivePadIndex(summary[0].index);
    }
    return summary;
  }, [apiSupported]);

  const resetDriftTrackers = useCallback(() => {
    leftDriftRef.current = createDriftTracker();
    rightDriftRef.current = createDriftTracker();
    setRumbleStatus(null);
  }, []);

  useEffect(() => {
    if (!apiSupported) return;
    refreshConnectedList();

    const onConnect = () => {
      resetDriftTrackers();
      refreshConnectedList();
    };
    const onDisconnect = () => {
      resetDriftTrackers();
      refreshConnectedList();
    };

    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onDisconnect);
    return () => {
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onDisconnect);
    };
  }, [apiSupported, refreshConnectedList, resetDriftTrackers]);

  // Poll Gamepad API inside rAF ONLY while connected, tab visible, and section visible
  useEffect(() => {
    if (!apiSupported || activePadIndex === null || !isSectionVisible) return;
    if (typeof document !== 'undefined' && document.hidden) return;

    let rafId = 0;
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      const pads = navigator.getGamepads();
      const rawPad = (pads?.[activePadIndex] || null) as HapticGamepad | null;

      if (rawPad && rawPad.connected) {
        const dz = deadzoneRef.current;
        const leftStick = evaluateStick(
          rawPad.axes[0] ?? 0,
          rawPad.axes[1] ?? 0,
          dz,
          leftDriftRef.current,
          now
        );
        const rightStick = evaluateStick(
          rawPad.axes[2] ?? 0,
          rawPad.axes[3] ?? 0,
          dz,
          rightDriftRef.current,
          now
        );

        const l2 = clampUnit(rawPad.buttons[6]?.value ?? 0);
        const r2 = clampUnit(rawPad.buttons[7]?.value ?? 0);
        const buttons = rawPad.buttons.slice(0, 17).map((b) => ({
          pressed: Boolean(b.pressed),
          value: b.value ?? 0,
        }));
        const hasRumble = Boolean(rawPad.vibrationActuator?.playEffect);

        setPadState({
          index: rawPad.index,
          id: rawPad.id,
          mapping: rawPad.mapping || 'standard',
          leftStick,
          rightStick,
          l2,
          r2,
          buttons,
          hasRumble,
        });
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    const onVisibility = () => {
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !cancelled && rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [apiSupported, activePadIndex, isSectionVisible]);

  const handleRumbleTest = async () => {
    if (!apiSupported || activePadIndex === null) return;
    const rawPad = (navigator.getGamepads()?.[activePadIndex] || null) as HapticGamepad | null;
    const actuator = rawPad?.vibrationActuator;
    if (!actuator?.playEffect) {
      setRumbleStatus('Dual-rumble vibration is not supported by this browser or controller driver.');
      return;
    }
    try {
      setRumbleStatus('Sending 400ms dual-rumble pulse...');
      await actuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration: 400,
        strongMagnitude: 0.7,
        weakMagnitude: 0.4,
      });
      setRumbleStatus('Rumble pulse completed.');
    } catch {
      setRumbleStatus('Controller declined dual-rumble effect (try USB or standard XInput mode).');
    }
  };

  if (!apiSupported) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-800 dark:text-amber-200">
        Your current browser does not expose <code className="font-mono">navigator.getGamepads()</code>. Try Microsoft Edge, Chrome, or Firefox on desktop to test USB and Bluetooth controllers.
      </div>
    );
  }

  if (connectedPads.length === 0 || !padState) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] px-6 py-10 text-center space-y-4">
        <div className="mx-auto w-12 h-12 rounded-2xl border border-purple-400/25 bg-[#7C3AED]/12 flex items-center justify-center">
          <Gamepad2 className="w-6 h-6 text-[#6D28D9] dark:text-[#C084FC]" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h4 className="text-base font-bold text-slate-900 dark:text-white">
            Connect an Xbox, PlayStation, or PC controller and press any button
          </h4>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Plug in via USB-C or pair over Bluetooth, then tap any face button or trigger to wake the Web Gamepad API. Zero idle CPU is used while waiting.
          </p>
        </div>
        <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => refreshConnectedList()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Gamepad2 className="w-4 h-4" />
            Scan Connected Controllers
          </button>
        </div>
      </div>
    );
  }

  const leftStick = padState.leftStick ?? EMPTY_STICK;
  const rightStick = padState.rightStick ?? EMPTY_STICK;

  return (
    <div className="space-y-5">
      {/* Connected Controller Bar + Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-white/[0.08]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">
              Controller Connected
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Mapping: {padState.mapping}</span>
            <span aria-hidden="true">·</span>
            <span>Keep sticks untouched 1.5s for drift audit</span>
          </div>
          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
            {padState.id}
          </div>
          {connectedPads.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {connectedPads.map((p) => (
                <button
                  key={p.index}
                  type="button"
                  onClick={() => {
                    resetDriftTrackers();
                    setActivePadIndex(p.index);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    p.index === activePadIndex
                      ? 'bg-[#7C3AED] text-white'
                      : 'border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Slot {p.index + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 dark:border-white/12 bg-white/80 dark:bg-white/[0.03] px-3 py-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
              Deadzone
            </span>
            <input
              type="range"
              min={0.02}
              max={0.25}
              step={0.01}
              value={deadzone}
              onChange={(e) => setDeadzone(Number(e.target.value))}
              aria-label="Analog stick deadzone threshold"
              className="w-24 accent-[#7C3AED]"
            />
            <span className="font-mono tabular-nums text-xs font-bold text-[#6D28D9] dark:text-[#C084FC] w-10 text-right">
              {deadzone.toFixed(2)}
            </span>
          </label>

          <button
            type="button"
            onClick={resetDriftTrackers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white/80 dark:bg-white/[0.04] hover:bg-purple-500/15 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Drift Peak
          </button>

          <button
            type="button"
            onClick={() => void handleRumbleTest()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Vibrate className="w-3.5 h-3.5" />
            Test Vibration
          </button>
        </div>
      </div>

      {rumbleStatus && (
        <div
          role="status"
          className="text-xs font-medium text-slate-700 dark:text-slate-300"
        >
          {rumbleStatus}
        </div>
      )}

      {/* Dual Analog Stick Radars + Triggers */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4">
          <StickRadar
            label="Left Analog Stick"
            axesLabel="axes[0] · axes[1]"
            stick={leftStick}
            deadzone={deadzone}
          />
        </div>
        <div className="lg:col-span-4">
          <StickRadar
            label="Right Analog Stick"
            axesLabel="axes[2] · axes[3]"
            stick={rightStick}
            deadzone={deadzone}
          />
        </div>

        {/* Triggers & Diagnostics */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.025] p-4 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Analog Triggers (L2 / R2)
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-300">L2 · buttons[6]</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {Math.round(padState.l2 * 100)}%
                </span>
              </div>
              <div className="h-3 w-full rounded-md bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#7C3AED] transition-transform duration-75 origin-left"
                  style={{ transform: `scaleX(${padState.l2})` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                <span className="text-slate-600 dark:text-slate-300">R2 · buttons[7]</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {Math.round(padState.r2 * 100)}%
                </span>
              </div>
              <div className="h-3 w-full rounded-md bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-sky-500 transition-transform duration-75 origin-left"
                  style={{ transform: `scaleX(${padState.r2})` }}
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-white/[0.07] text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
            <div>
              Rumble Actuator:{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {padState.hasRumble ? 'Dual-Rumble Ready' : 'Not Exposed by Browser'}
              </span>
            </div>
            <div>
              Tip: Raise Deadzone to{' '}
              <span className="font-mono tabular-nums text-[#6D28D9] dark:text-[#C084FC]">
                {(Math.max(leftStick.peakOffCenterPct, rightStick.peakOffCenterPct) / 100 + 0.02).toFixed(2)}
              </span>{' '}
              in games to mask minor drift.
            </div>
          </div>
        </div>
      </div>

      {/* Live Button Matrix */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900 dark:text-white">
            Live Button Input Matrix
          </span>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
            {padState.buttons.filter((b) => b.pressed).length} active now
          </span>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-9 gap-2">
          {padState.buttons.map((btn, idx) => {
            const label = STANDARD_BUTTON_LABELS[idx] || `Btn ${idx}`;
            return (
              <div
                key={idx}
                className={`rounded-lg border px-2.5 py-2 text-center transition-colors ${
                  btn.pressed
                    ? 'border-[#7C3AED] bg-[#7C3AED] text-white shadow-sm'
                    : 'border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="text-[11px] font-semibold truncate">{label}</div>
                <div
                  className={`font-mono tabular-nums text-[10px] ${
                    btn.pressed ? 'text-purple-100' : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  #{idx} · {btn.value.toFixed(2)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
