import React, { useEffect, useRef, useState } from 'react';
import {
  Headphones,
  Pause,
  Play,
  Volume1,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import { playClickSnap, setUiAudioEnabled } from '../utils/uiAudio';
import {
  AMBIENT_SOUNDSCAPES,
  getAmbientAudioState,
  setAmbientSoundscape,
  setAmbientVolume,
  subscribeAmbientAudio,
  toggleAmbientPlaying,
  type AmbientAudioState,
} from '../utils/ambientAudioEngine';

export const AmbientAudioDock: React.FC = () => {
  const { uiAudioEnabled, setUiAudio } = usePreferences();
  const [open, setOpen] = useState(false);
  const [ambient, setAmbient] = useState<AmbientAudioState>(() => getAmbientAudioState());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribeAmbientAudio(setAmbient);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const isActive = ambient.isPlaying || uiAudioEnabled;
  const volPercent = Math.round(ambient.volume * 100);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Open Ambient Audio & UI Sound Dock"
        title={
          ambient.isPlaying
            ? ambient.duckedByTrailer
              ? 'Ambient OST paused for trailer — click to adjust'
              : `Ambient Audio Playing (${volPercent}%)`
            : 'Ambient Gaming Audio & UI Sounds (Muted)'
        }
        className={`relative inline-flex items-center justify-center rounded-xl p-1.5 text-xs transition-colors shrink-0 ${
          open || ambient.isPlaying
            ? 'bg-[#7C3AED]/15 text-[#6D28D9] dark:text-[#E9D5FF]'
            : uiAudioEnabled
              ? 'bg-[#7C3AED]/10 text-[#6D28D9] dark:text-[#D8B4FE]'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        {ambient.isPlaying && !ambient.duckedByTrailer ? (
          <Volume2 className="w-4 h-4 shrink-0" />
        ) : ambient.isPlaying && ambient.duckedByTrailer ? (
          <Volume1 className="w-4 h-4 shrink-0 opacity-75" />
        ) : isActive ? (
          <Headphones className="w-4 h-4 shrink-0" />
        ) : (
          <VolumeX className="w-4 h-4 shrink-0" />
        )}
        {ambient.isPlaying && !ambient.duckedByTrailer && (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500"
          />
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Ambient Gaming Audio Dock"
          className="animate-panel-pop fixed sm:absolute right-3 sm:right-0 top-14 sm:top-full sm:mt-2 z-50 w-[min(320px,calc(100vw-24px))] fluent-acrylic-elevated purple-glow-panel rounded-2xl p-4 space-y-3.5 text-slate-900 dark:text-slate-100"
        >
          {/* Header + Play/Pause */}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                <Waves className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
                <span>Ambient OST Dock</span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {ambient.duckedByTrailer
                  ? 'Paused while trailer plays'
                  : ambient.isPlaying
                    ? 'Procedural synth active'
                    : 'Muted by default'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleAmbientPlaying}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                ambient.isPlaying
                  ? 'bg-[#7C3AED] hover:bg-[#8B5CF6] text-white'
                  : 'border border-slate-300 dark:border-purple-300/25 bg-slate-100 dark:bg-white/[0.06] hover:bg-[#7C3AED] hover:text-white hover:border-[#7C3AED] text-slate-800 dark:text-slate-100'
              }`}
            >
              {ambient.isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Play
                </>
              )}
            </button>
          </div>

          {/* 3-Soundscape Selector */}
          <div className="space-y-1.5">
            {AMBIENT_SOUNDSCAPES.map((scene) => {
              const selected = ambient.soundscape === scene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  onClick={() => setAmbientSoundscape(scene.id)}
                  aria-pressed={selected}
                  className={`w-full rounded-xl border px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'border-[#7C3AED] dark:border-[#C084FC] bg-[#7C3AED]/10 dark:bg-[#7C3AED]/20'
                      : 'border-slate-200 dark:border-white/[0.08] bg-white/60 dark:bg-white/[0.03] hover:bg-slate-100 dark:hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {scene.label}
                    </span>
                    {selected && ambient.isPlaying && (
                      <span className="font-mono text-[10px] font-bold text-[#6D28D9] dark:text-[#C084FC]">
                        ON
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {scene.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Volume Slider */}
          <div className="space-y-1.5 pt-1 border-t border-slate-200/80 dark:border-white/[0.08]">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Ambient Volume
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#6D28D9] dark:text-[#C084FC]">
                {volPercent}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={volPercent}
              onChange={(e) => setAmbientVolume(Number(e.target.value) / 100)}
              aria-label="Ambient audio volume"
              className="w-full accent-[#7C3AED] cursor-pointer"
            />
          </div>

          {/* Console UI Sound Effects Toggle */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Console UI Sounds
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={uiAudioEnabled}
              aria-label="Toggle Console UI Sounds"
              onClick={() => {
                const next = !uiAudioEnabled;
                setUiAudioEnabled(next);
                setUiAudio(next);
                if (next) playClickSnap();
              }}
              className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                uiAudioEnabled ? 'bg-[#7C3AED]' : 'bg-slate-300 dark:bg-white/20'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  uiAudioEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
