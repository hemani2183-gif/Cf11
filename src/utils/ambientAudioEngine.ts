// Procedural Web Audio API ambient soundscape engine.
// Zero external MP3/CDN assets. Strictly muted by default; AudioContext is only
// created on an explicit user click to satisfy browser autoplay rules.

export type AmbientSoundscapeId = 'cyber-obsidian' | 'midnight-lofi' | 'rainy-arcade';

export interface AmbientSoundscapeMeta {
  id: AmbientSoundscapeId;
  label: string;
  tagline: string;
}

export const AMBIENT_SOUNDSCAPES: AmbientSoundscapeMeta[] = [
  {
    id: 'cyber-obsidian',
    label: 'Cyber Obsidian',
    tagline: 'Warm low-pass dark ambient pad',
  },
  {
    id: 'midnight-lofi',
    label: 'Midnight Lo-Fi Synth',
    tagline: 'Soft slow-evolving retro chord drone',
  },
  {
    id: 'rainy-arcade',
    label: 'Rainy Arcade',
    tagline: 'Filtered pink-noise rain & sub warmth',
  },
];

export interface AmbientAudioState {
  isPlaying: boolean;
  soundscape: AmbientSoundscapeId;
  volume: number; // 0..1 (default 0.25)
  duckedByTrailer: boolean;
}

const PREFS_STORAGE_KEY = 'gp_ambient_audio_v1';

interface StoredAmbientPrefs {
  soundscape: AmbientSoundscapeId;
  volume: number;
}

function readStoredPrefs(): StoredAmbientPrefs {
  if (typeof window === 'undefined') {
    return { soundscape: 'cyber-obsidian', volume: 0.25 };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { soundscape: 'cyber-obsidian', volume: 0.25 };
    const parsed = JSON.parse(raw) as Partial<StoredAmbientPrefs>;
    const sc: AmbientSoundscapeId =
      parsed.soundscape === 'midnight-lofi' || parsed.soundscape === 'rainy-arcade'
        ? parsed.soundscape
        : 'cyber-obsidian';
    const vol =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.min(1, Math.max(0, parsed.volume))
        : 0.25;
    return { soundscape: sc, volume: vol };
  } catch {
    return { soundscape: 'cyber-obsidian', volume: 0.25 };
  }
}

function writeStoredPrefs(soundscape: AmbientSoundscapeId, volume: number): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      PREFS_STORAGE_KEY,
      JSON.stringify({ soundscape, volume: Number(volume.toFixed(2)) })
    );
  } catch {
    // Ignore storage issues
  }
}

const initialPrefs = readStoredPrefs();

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let activeCleanup: (() => void) | null = null;
let state: AmbientAudioState = {
  isPlaying: false, // Strictly muted / stopped on cold page load
  soundscape: initialPrefs.soundscape,
  volume: initialPrefs.volume,
  duckedByTrailer: false,
};

const duckSources = new Set<string>();
const listeners = new Set<(next: AmbientAudioState) => void>();

function emit(): void {
  const snapshot = { ...state };
  listeners.forEach((fn) => fn(snapshot));
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => undefined);
  }
  return audioCtx;
}

function effectiveTargetGain(): number {
  if (!state.isPlaying || state.duckedByTrailer) return 0.0001;
  return Math.max(0.0001, state.volume * 0.26);
}

function rampMasterGain(durationSec = 0.35): void {
  if (!audioCtx || !masterGain) return;
  const now = audioCtx.currentTime;
  const target = effectiveTargetGain();
  masterGain.gain.cancelScheduledValues(now);
  masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
  masterGain.gain.exponentialRampToValueAtTime(target, now + durationSec);
}

function teardownGraph(): void {
  if (activeCleanup) {
    try {
      activeCleanup();
    } catch {
      // Ignore Web Audio teardown issues
    }
    activeCleanup = null;
  }
}

function createPinkNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = sampleRate * seconds;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const output = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
    b6 = white * 0.115926;
  }
  return buffer;
}

function buildSoundscape(ctx: AudioContext, dest: GainNode, id: AmbientSoundscapeId): () => void {
  const oscs: OscillatorNode[] = [];
  const sources: AudioBufferSourceNode[] = [];
  const nodes: AudioNode[] = [];
  let intervalId: number | null = null;

  const sceneGain = ctx.createGain();
  sceneGain.gain.setValueAtTime(1, ctx.currentTime);
  sceneGain.connect(dest);
  nodes.push(sceneGain);

  if (id === 'cyber-obsidian') {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);
    filter.Q.setValueAtTime(1.4, ctx.currentTime);
    filter.connect(sceneGain);
    nodes.push(filter);

    const freqs = [55, 82.41, 110, 164.81]; // Warm A minor/5th obsidian drone
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, ctx.currentTime);
      osc.detune.setValueAtTime(idx % 2 === 0 ? -7 : 6, ctx.currentTime);

      const g = ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.22 : 0.11, ctx.currentTime);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      oscs.push(osc);
      nodes.push(g);
    });

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    lfoGain.gain.setValueAtTime(150, ctx.currentTime);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    oscs.push(lfo);
    nodes.push(lfoGain);
  } else if (id === 'midnight-lofi') {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, ctx.currentTime);
    filter.Q.setValueAtTime(0.9, ctx.currentTime);
    filter.connect(sceneGain);
    nodes.push(filter);

    const chords = [
      [130.81, 155.56, 196.0, 233.08], // Cm7
      [116.54, 146.83, 174.61, 220.0], // Bbmaj7
      [103.83, 130.81, 155.56, 196.0], // Abmaj7
      [98.0, 123.47, 146.83, 174.61], // G7
    ];
    let chordIdx = 0;
    const voiceOscs: OscillatorNode[] = [];

    chords[0].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.detune.setValueAtTime((idx - 1.5) * 4, ctx.currentTime);
      const g = ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.2 : 0.12, ctx.currentTime);
      osc.connect(g);
      g.connect(filter);
      osc.start();
      voiceOscs.push(osc);
      oscs.push(osc);
      nodes.push(g);
    });

    // Subtle wow/flutter pitch drift
    const wow = ctx.createOscillator();
    const wowGain = ctx.createGain();
    wow.type = 'sine';
    wow.frequency.setValueAtTime(0.28, ctx.currentTime);
    wowGain.gain.setValueAtTime(6, ctx.currentTime);
    wow.connect(wowGain);
    voiceOscs.forEach((v) => wowGain.connect(v.detune));
    wow.start();
    oscs.push(wow);
    nodes.push(wowGain);

    intervalId = window.setInterval(() => {
      if (!audioCtx || audioCtx.state !== 'running') return;
      chordIdx = (chordIdx + 1) % chords.length;
      const chord = chords[chordIdx];
      const now = audioCtx.currentTime;
      voiceOscs.forEach((osc, i) => {
        osc.frequency.cancelScheduledValues(now);
        osc.frequency.setTargetAtTime(chord[i], now, 1.35);
      });
    }, 6800);
  } else {
    // Rainy Arcade: filtered pink noise + warm sub-hum
    const noise = ctx.createBufferSource();
    noise.buffer = createPinkNoiseBuffer(ctx, 5);
    noise.loop = true;

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(980, ctx.currentTime);
    band.Q.setValueAtTime(0.55, ctx.currentTime);

    const highCut = ctx.createBiquadFilter();
    highCut.type = 'lowpass';
    highCut.frequency.setValueAtTime(2200, ctx.currentTime);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.62, ctx.currentTime);

    noise.connect(band);
    band.connect(highCut);
    highCut.connect(rainGain);
    rainGain.connect(sceneGain);
    noise.start();
    sources.push(noise);
    nodes.push(band, highCut, rainGain);

    // Subtle rain gust modulation
    const gust = ctx.createOscillator();
    const gustGain = ctx.createGain();
    gust.type = 'sine';
    gust.frequency.setValueAtTime(0.11, ctx.currentTime);
    gustGain.gain.setValueAtTime(260, ctx.currentTime);
    gust.connect(gustGain);
    gustGain.connect(band.frequency);
    gust.start();
    oscs.push(gust);
    nodes.push(gustGain);

    // Cozy distant arcade sub-warmth
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(65.41, ctx.currentTime);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.14, ctx.currentTime);
    sub.connect(subGain);
    subGain.connect(sceneGain);
    sub.start();
    oscs.push(sub);
    nodes.push(subGain);
  }

  return () => {
    if (intervalId !== null) window.clearInterval(intervalId);
    oscs.forEach((o) => {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // Ignore already-stopped oscillator
      }
    });
    sources.forEach((s) => {
      try {
        s.stop();
        s.disconnect();
      } catch {
        // Ignore
      }
    });
    nodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // Ignore
      }
    });
  };
}

export function getAmbientAudioState(): AmbientAudioState {
  return { ...state };
}

export function subscribeAmbientAudio(listener: (next: AmbientAudioState) => void): () => void {
  listeners.add(listener);
  listener({ ...state });
  return () => {
    listeners.delete(listener);
  };
}

export function setAmbientPlaying(play: boolean): void {
  if (play) {
    const ctx = ensureContext();
    if (!ctx || !masterGain) return;
    if (!activeCleanup) {
      activeCleanup = buildSoundscape(ctx, masterGain, state.soundscape);
    }
    state = { ...state, isPlaying: true };
    rampMasterGain(0.45);
    emit();
  } else {
    state = { ...state, isPlaying: false };
    rampMasterGain(0.28);
    emit();
  }
}

export function toggleAmbientPlaying(): void {
  setAmbientPlaying(!state.isPlaying);
}

export function setAmbientSoundscape(soundscape: AmbientSoundscapeId): void {
  if (state.soundscape === soundscape) return;
  writeStoredPrefs(soundscape, state.volume);
  state = { ...state, soundscape };
  if (state.isPlaying && audioCtx && masterGain) {
    teardownGraph();
    activeCleanup = buildSoundscape(audioCtx, masterGain, soundscape);
    rampMasterGain(0.35);
  } else {
    teardownGraph();
  }
  emit();
}

export function setAmbientVolume(volume: number): void {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(volume) ? volume : 0.25));
  writeStoredPrefs(state.soundscape, clamped);
  state = { ...state, volume: clamped };
  if (state.isPlaying) {
    rampMasterGain(0.12);
  }
  emit();
}

// Reference-counted ducking so overlapping trailers never prematurely restore audio.
export function setTrailerDucking(sourceId: string, active: boolean): void {
  if (active) {
    duckSources.add(sourceId);
  } else {
    duckSources.delete(sourceId);
  }
  const shouldDuck = duckSources.size > 0;
  if (shouldDuck === state.duckedByTrailer) return;
  state = { ...state, duckedByTrailer: shouldDuck };
  if (state.isPlaying) {
    rampMasterGain(shouldDuck ? 0.22 : 0.55);
  }
  emit();
}
