import type { PcSpecRow } from '../data/studioGames';

export type TargetResolution = '1080p' | '1440p' | '4k';
export type HandheldProfile = 'desktop' | 'rog-ally' | 'legion-go' | 'steam-deck';

export interface PcRigProfile {
  gpuText: string;
  cpuText: string;
  ramGb: string;
  resolution?: TargetResolution;
  handheld?: HandheldProfile;
}

export const HANDHELD_PRESETS: Record<
  Exclude<HandheldProfile, 'desktop'>,
  {
    id: Exclude<HandheldProfile, 'desktop'>;
    label: string;
    shortLabel: string;
    gpuText: string;
    cpuText: string;
    ramGb: string;
    resolution: TargetResolution;
    gpuTier: number;
    cpuTier: number;
    osNote: string;
  }
> = {
  'rog-ally': {
    id: 'rog-ally',
    label: 'ASUS ROG Ally / Ally X (Z1 Extreme)',
    shortLabel: 'ROG Ally',
    gpuText: 'AMD Radeon 780M (Z1 Extreme RDNA 3)',
    cpuText: 'AMD Ryzen Z1 Extreme (8-Core)',
    ramGb: '16',
    resolution: '1080p',
    gpuTier: 3,
    cpuTier: 4,
    osNote: 'Windows 11 Handheld · 1080p / 900p VRR',
  },
  'legion-go': {
    id: 'legion-go',
    label: 'Lenovo Legion Go (Z1 Extreme)',
    shortLabel: 'Legion Go',
    gpuText: 'AMD Radeon 780M (Z1 Extreme RDNA 3)',
    cpuText: 'AMD Ryzen Z1 Extreme (8-Core)',
    ramGb: '16',
    resolution: '1080p',
    gpuTier: 3,
    cpuTier: 4,
    osNote: 'Windows 11 Handheld · 1200p / 800p Integer',
  },
  'steam-deck': {
    id: 'steam-deck',
    label: 'Steam Deck / Deck OLED',
    shortLabel: 'Steam Deck',
    gpuText: 'AMD Custom RDNA 2 APU (8 CU)',
    cpuText: 'AMD Zen 2 APU (4-Core / 8-Thread)',
    ramGb: '16',
    resolution: '1080p',
    gpuTier: 2,
    cpuTier: 3,
    osNote: 'SteamOS Proton · 800p Native',
  },
};

export const GPU_SUGGESTIONS = [
  'Integrated Graphics (Intel UHD / Iris Xe)',
  'AMD Radeon 780M (Z1 Extreme RDNA 3)',
  'NVIDIA GTX 1050 Ti (4 GB)',
  'NVIDIA GTX 1650 (4 GB)',
  'NVIDIA GTX 1060 (6 GB)',
  'AMD Radeon RX 580 (8 GB)',
  'NVIDIA GTX 1660 Super (6 GB)',
  'NVIDIA RTX 2060 (6 GB)',
  'NVIDIA RTX 3050 (8 GB)',
  'NVIDIA RTX 3060 (12 GB)',
  'AMD Radeon RX 6600 (8 GB)',
  'NVIDIA RTX 4060 (8 GB)',
  'NVIDIA RTX 3070 (8 GB)',
  'NVIDIA RTX 4070 Super (12 GB)',
  'AMD Radeon RX 7800 XT (16 GB)',
  'NVIDIA RTX 4080 Super (16 GB)',
  'NVIDIA RTX 4090 (24 GB)',
];

export const CPU_SUGGESTIONS = [
  'Intel Core i3-10100',
  'Intel Core i5-8400',
  'AMD Ryzen 5 2600',
  'AMD Ryzen Z1 Extreme (8-Core)',
  'Intel Core i5-10400F',
  'AMD Ryzen 5 3600',
  'Intel Core i5-12400F',
  'AMD Ryzen 5 5600',
  'Intel Core i7-12700K',
  'AMD Ryzen 7 5800X3D',
  'Intel Core i5-13600K',
  'Intel Core i7-14700K',
  'AMD Ryzen 7 7800X3D',
  'Intel Core i9-14900K',
  'AMD Ryzen 9 9950X',
];

export const RAM_SUGGESTIONS = ['8', '16', '32', '64'];

export const DEFAULT_PC_RIG: PcRigProfile = {
  gpuText: '',
  cpuText: '',
  ramGb: '',
  resolution: '1080p',
  handheld: 'desktop',
};

export type ComponentCheckStatus = 'pass' | 'borderline' | 'fail' | 'unknown';

export interface ComponentCheck {
  component: 'GPU' | 'CPU' | 'RAM';
  userValue: string;
  requiredMin: string;
  requiredRec: string;
  status: ComponentCheckStatus;
  meetsRecommended: boolean;
}

export type OverallRunVerdict =
  | 'recommended'
  | 'minimum'
  | 'upgrade'
  | 'incomplete'
  | 'unknown';

export interface CompatibilityReport {
  verdict: OverallRunVerdict;
  canRun: boolean | null;
  headline: string;
  subtext: string;
  performanceNote: string;
  storageRequired: string;
  directXRequired: string;
  osRequired: string;
  checks: ComponentCheck[];
}

export function isPcRigComplete(rig: PcRigProfile): boolean {
  if (rig.handheld && rig.handheld !== 'desktop') {
    return true;
  }
  const ram = parseRamInputGb(rig.ramGb);
  return rig.gpuText.trim().length >= 2 && rig.cpuText.trim().length >= 2 && ram !== null && ram > 0;
}

function findSpecRow(rows: PcSpecRow[], pattern: RegExp): string {
  const match = rows.find((r) => pattern.test(`${r.label} ${r.value}`));
  return match?.value || '';
}

export function parseRamInputGb(raw: string | number): number | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  const match = s.match(/([0-9]{1,3})/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

function parseRamRequirement(raw: string): number | null {
  if (!raw) return null;
  const match = raw.match(/([0-9]{1,3})\s*(?:gb|gigabytes)/i);
  return match ? Number(match[1]) : null;
}

export function supportsDlss(gpuText: string): boolean {
  const s = (gpuText || '').toLowerCase();
  // Explicitly reject non-RTX brands/architectures first
  if (/\b(gtx|radeon|rx\s*\d|arc\s*[ab]\d|iris\s*xe|uhd|steam\s*deck|z1\s*extreme|780m|890m|vega|rdna)\b/i.test(s)) {
    return false;
  }
  // Hardware DLSS requires NVIDIA RTX 20/30/40/50-series (or RTX Ada/Blackwell/Titan RTX)
  return /\brtx\s*(20[56789]0|30[56789]0|40[56789]0|50[56789]0|a\d{4}|ada|blackwell)\b/i.test(s) || /\btitan\s*rtx\b/i.test(s);
}

export function isIntelArcGpu(gpuText: string): boolean {
  return /\bintel\s*arc\b|\barc\s*[ab]\d{3}\b/i.test(gpuText || '');
}

export function isAmdGpu(gpuText: string): boolean {
  return /\b(amd|radeon|rx\s*\d|vega|rdna|780m|890m|z1\s*extreme|steam\s*deck)\b/i.test(gpuText || '');
}

export function recommendedUpscalerHint(gpuText: string): string {
  if (supportsDlss(gpuText)) return 'DLSS';
  if (isIntelArcGpu(gpuText)) return 'XeSS / FSR';
  if (isAmdGpu(gpuText)) return 'FSR / XeSS';
  return 'FSR / XeSS / Lossless Scaling';
}

export function recommendedUpscalerShort(gpuText: string): string {
  if (supportsDlss(gpuText)) return 'DLSS';
  if (isIntelArcGpu(gpuText)) return 'XeSS / FSR';
  return 'FSR / XeSS';
}

/**
 * Explicit normalized GPU benchmark score table (roughly proportional to 1080p/1440p raster + modern API capability).
 * Ordered most-specific / highest-priority match first so variants like `GTX 1050 Ti` never collapse onto `GTX 1050`
 * and `RTX 4060 Ti` never collapses onto `RTX 4060`.
 */
const GPU_BENCHMARK_TABLE: Array<{ pattern: RegExp; score: number; label: string }> = [
  // Flagship & Enthusiast (RTX 50/40/30, RX 9000/7000)
  { pattern: /rtx\s*5090/, score: 1080, label: 'RTX 5090' },
  { pattern: /rtx\s*4090/, score: 975, label: 'RTX 4090' },
  { pattern: /rtx\s*5080/, score: 945, label: 'RTX 5080' },
  { pattern: /rtx\s*4080\s*super/, score: 890, label: 'RTX 4080 Super' },
  { pattern: /rtx\s*5070\s*ti/, score: 885, label: 'RTX 5070 Ti' },
  { pattern: /rtx\s*4080/, score: 865, label: 'RTX 4080' },
  { pattern: /rx\s*7900\s*xtx/, score: 865, label: 'RX 7900 XTX' },
  { pattern: /rx\s*9070\s*xt/, score: 840, label: 'RX 9070 XT' },
  { pattern: /rtx\s*5070/, score: 810, label: 'RTX 5070' },
  { pattern: /rx\s*7900\s*xt/, score: 795, label: 'RX 7900 XT' },
  { pattern: /rtx\s*4070\s*ti\s*super/, score: 790, label: 'RTX 4070 Ti Super' },
  { pattern: /rx\s*9070/, score: 770, label: 'RX 9070' },
  { pattern: /rtx\s*4070\s*ti/, score: 745, label: 'RTX 4070 Ti' },
  { pattern: /rtx\s*3090\s*ti/, score: 745, label: 'RTX 3090 Ti' },
  { pattern: /rtx\s*4070\s*super/, score: 725, label: 'RTX 4070 Super' },
  { pattern: /rtx\s*3090/, score: 715, label: 'RTX 3090' },
  { pattern: /rx\s*6950\s*xt/, score: 705, label: 'RX 6950 XT' },
  { pattern: /rx\s*7800\s*xt/, score: 695, label: 'RX 7800 XT' },
  { pattern: /rx\s*6900\s*xt/, score: 685, label: 'RX 6900 XT' },
  { pattern: /rtx\s*4070/, score: 675, label: 'RTX 4070' },
  { pattern: /rx\s*6800\s*xt/, score: 655, label: 'RX 6800 XT' },
  { pattern: /rtx\s*3080\s*ti/, score: 685, label: 'RTX 3080 Ti' },
  { pattern: /rtx\s*3080/, score: 650, label: 'RTX 3080' },
  { pattern: /rx\s*7700\s*xt/, score: 620, label: 'RX 7700 XT' },
  { pattern: /rx\s*6800/, score: 605, label: 'RX 6800' },
  { pattern: /rtx\s*3070\s*ti/, score: 590, label: 'RTX 3070 Ti' },
  { pattern: /rtx\s*2080\s*ti/, score: 575, label: 'RTX 2080 Ti' },
  { pattern: /rtx\s*4060\s*ti/, score: 565, label: 'RTX 4060 Ti' },
  { pattern: /rtx\s*3070/, score: 560, label: 'RTX 3070' },
  { pattern: /rx\s*6750\s*xt/, score: 570, label: 'RX 6750 XT' },
  { pattern: /rx\s*6700\s*xt/, score: 555, label: 'RX 6700 XT' },
  { pattern: /arc\s*b580/, score: 545, label: 'Intel Arc B580' },
  { pattern: /rtx\s*2080\s*super/, score: 530, label: 'RTX 2080 Super' },
  { pattern: /rtx\s*3060\s*ti/, score: 525, label: 'RTX 3060 Ti' },
  { pattern: /rtx\s*4060/, score: 510, label: 'RTX 4060' },
  { pattern: /rx\s*6700/, score: 505, label: 'RX 6700' },
  { pattern: /rtx\s*2080/, score: 495, label: 'RTX 2080' },
  { pattern: /rtx\s*2070\s*super/, score: 485, label: 'RTX 2070 Super' },
  { pattern: /rx\s*7600\s*xt/, score: 490, label: 'RX 7600 XT' },
  { pattern: /rx\s*7600/, score: 475, label: 'RX 7600' },
  { pattern: /rx\s*6650\s*xt/, score: 475, label: 'RX 6650 XT' },
  { pattern: /rx\s*6600\s*xt/, score: 465, label: 'RX 6600 XT' },
  { pattern: /arc\s*a770/, score: 465, label: 'Intel Arc A770' },
  { pattern: /rx\s*5700\s*xt/, score: 455, label: 'RX 5700 XT' },
  { pattern: /rtx\s*3060/, score: 450, label: 'RTX 3060' },
  { pattern: /rtx\s*2070/, score: 430, label: 'RTX 2070' },
  { pattern: /arc\s*a750/, score: 425, label: 'Intel Arc A750' },
  { pattern: /rx\s*5700/, score: 420, label: 'RX 5700' },
  { pattern: /rx\s*6600/, score: 415, label: 'RX 6600' },
  { pattern: /rtx\s*2060\s*super/, score: 410, label: 'RTX 2060 Super' },
  { pattern: /gtx\s*1080\s*ti/, score: 470, label: 'GTX 1080 Ti' },
  { pattern: /gtx\s*1080/, score: 390, label: 'GTX 1080' },
  { pattern: /rtx\s*2060/, score: 370, label: 'RTX 2060' },
  { pattern: /gtx\s*1070\s*ti/, score: 370, label: 'GTX 1070 Ti' },
  { pattern: /rx\s*5600\s*xt/, score: 360, label: 'RX 5600 XT' },
  { pattern: /gtx\s*1660\s*ti/, score: 350, label: 'GTX 1660 Ti' },
  { pattern: /gtx\s*1660\s*super/, score: 345, label: 'GTX 1660 Super' },
  { pattern: /gtx\s*1070/, score: 345, label: 'GTX 1070' },
  { pattern: /rtx\s*3050/, score: 325, label: 'RTX 3050' },
  { pattern: /gtx\s*1660/, score: 320, label: 'GTX 1660' },
  { pattern: /gtx\s*980\s*ti/, score: 345, label: 'GTX 980 Ti' },
  { pattern: /gtx\s*980/, score: 310, label: 'GTX 980' },
  { pattern: /rx\s*590/, score: 295, label: 'RX 590' },
  { pattern: /gtx\s*1650\s*super/, score: 285, label: 'GTX 1650 Super' },
  { pattern: /rx\s*5500\s*xt/, score: 285, label: 'RX 5500 XT' },
  { pattern: /gtx\s*1060/, score: 280, label: 'GTX 1060' },
  { pattern: /rx\s*580/, score: 270, label: 'RX 580' },
  { pattern: /gtx\s*970/, score: 260, label: 'GTX 970' },
  { pattern: /rx\s*480/, score: 255, label: 'RX 480' },
  { pattern: /rx\s*6500\s*xt/, score: 245, label: 'RX 6500 XT' },
  { pattern: /gtx\s*1650/, score: 235, label: 'GTX 1650' },
  { pattern: /rx\s*570/, score: 230, label: 'RX 570' },
  { pattern: /arc\s*a380/, score: 220, label: 'Intel Arc A380' },
  { pattern: /rx\s*470/, score: 215, label: 'RX 470' },
  { pattern: /r9\s*390/, score: 210, label: 'R9 390' },
  { pattern: /gtx\s*780\s*ti/, score: 210, label: 'GTX 780 Ti' },
  { pattern: /gtx\s*780/, score: 195, label: 'GTX 780' },
  // GTX 1050 Ti (4GB) deliberately outranks older GTX 770 (2GB) & GTX 960 (2GB)
  { pattern: /gtx\s*1050\s*ti/, score: 195, label: 'GTX 1050 Ti' },
  { pattern: /radeon\s*890m/, score: 190, label: 'Radeon 890M' },
  { pattern: /gtx\s*1630/, score: 180, label: 'GTX 1630' },
  { pattern: /rx\s*6400/, score: 190, label: 'RX 6400' },
  { pattern: /r9\s*290/, score: 185, label: 'R9 290' },
  { pattern: /gtx\s*770/, score: 175, label: 'GTX 770' },
  { pattern: /gtx\s*960/, score: 170, label: 'GTX 960' },
  { pattern: /gtx\s*1050/, score: 165, label: 'GTX 1050' },
  { pattern: /radeon\s*780m|z1\s*extreme|rog\s*ally|legion\s*go/, score: 160, label: 'Radeon 780M / Z1E' },
  { pattern: /gtx\s*760/, score: 155, label: 'GTX 760' },
  { pattern: /gtx\s*680/, score: 150, label: 'GTX 680' },
  { pattern: /gtx\s*950/, score: 140, label: 'GTX 950' },
  { pattern: /r9\s*280|hd\s*79[57]0/, score: 138, label: 'R9 280 / HD 7970' },
  { pattern: /rx\s*560|rx\s*460/, score: 130, label: 'RX 560' },
  { pattern: /gtx\s*670|gtx\s*660/, score: 120, label: 'GTX 660' },
  { pattern: /steam\s*deck|custom\s*rdna\s*2/, score: 115, label: 'Steam Deck APU' },
  { pattern: /gtx\s*750\s*ti/, score: 110, label: 'GTX 750 Ti' },
  { pattern: /gtx\s*750/, score: 98, label: 'GTX 750' },
  { pattern: /iris\s*xe/, score: 95, label: 'Intel Iris Xe' },
  { pattern: /r7\s*370|hd\s*78[57]0/, score: 95, label: 'HD 7870 / R7 370' },
  { pattern: /mx\s*[45]50/, score: 92, label: 'GeForce MX450/550' },
  { pattern: /vega\s*8/, score: 85, label: 'Radeon Vega 8' },
  { pattern: /gt\s*1030/, score: 80, label: 'GT 1030' },
  { pattern: /uhd|hd\s*graphics|integrated|vega\s*[367]|gt\s*7[13]0|gtx\s*650|gtx\s*[45][56]0|r7\s*2[45]0|hd\s*[456]\d{3}|radeon\s*graphics/, score: 50, label: 'Entry / Integrated' },
];

export function estimateGpuScoreFromText(raw: string): number {
  const s = (raw || '').toLowerCase().trim();
  if (!s) return 0;

  // Handle dual-GPU spec strings (e.g. "NVIDIA GTX 770 / AMD R9 280") by taking the lowest valid requirement
  if (/\s+(?:\/|\bor\b)\s+/.test(s)) {
    const parts = s.split(/\s+(?:\/|\bor\b)\s+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      const scores = parts
        .map((part) => {
          for (const row of GPU_BENCHMARK_TABLE) {
            if (row.pattern.test(part)) return row.score;
          }
          return 0;
        })
        .filter((sc) => sc > 0);
      if (scores.length > 0) return Math.min(...scores);
    }
  }

  for (const row of GPU_BENCHMARK_TABLE) {
    if (row.pattern.test(s)) return row.score;
  }

  if (/\brtx\b/.test(s)) return 440;
  if (/\bgtx\b/.test(s)) return 190;
  if (/\brx\b/.test(s)) return 240;
  if (/\barc\b/.test(s)) return 320;
  if (/\bhd\s*[4-7]\d{3}\b|\br[57]\s*\d{3}\b|\bgt\s*\d{3}\b/.test(s)) return 95;
  if (/[12]\s*gb\s*vram|directx\s*10|shader\s*model/.test(s)) return 110;
  if (/[34]\s*gb\s*vram/.test(s)) return 185;
  if (/6\s*gb\s*vram/.test(s)) return 280;
  if (/8\s*gb\s*vram/.test(s)) return 390;
  if (/gb\s*vram|directx|shader/.test(s)) return 155;
  return 170;
}

function gpuScoreToTier(score: number): number {
  if (score <= 0) return 0;
  if (score >= 930) return 9;
  if (score >= 780) return 8;
  if (score >= 640) return 7;
  if (score >= 510) return 6;
  if (score >= 410) return 5;
  if (score >= 310) return 4.2;
  if (score >= 230) return 3.5;
  if (score >= 170) return 3;
  if (score >= 120) return 2.4;
  if (score >= 80) return 1.8;
  return 1;
}

export function estimateGpuTierFromText(raw: string): number {
  return gpuScoreToTier(estimateGpuScoreFromText(raw));
}

export function estimateCpuTierFromText(raw: string): number {
  const s = raw.toLowerCase().trim();
  if (!s) return 0;
  if (/i9[-\s]?1[234]|ultra\s*9|ryzen\s*9\s*[579]/.test(s)) return 6;
  if (/i7[-\s]?1[234]|ultra\s*7|ryzen\s*7\s*[579]|x3d/.test(s)) return 5;
  if (/i5[-\s]?1[234]|ultra\s*5|i7[-\s]?1[01]|i9[-\s]?(9|10|11)|ryzen\s*5\s*[579]|ryzen\s*7\s*[34]|z1\s*extreme/.test(s)) return 4;
  if (/i5[-\s]?(8|9|10|11)|i7[-\s]?[6789]|i3[-\s]?1[234]|ryzen\s*5\s*[234]|ryzen\s*7\s*[12]/.test(s)) return 3;
  if (/i5[-\s]?[234567]|i3[-\s]?(8|9|10|11)|ryzen\s*3|ryzen\s*5\s*1|fx[-\s]?[68]/.test(s)) return 2;
  if (/pentium|celeron|athlon|dual[-\s]?core|core\s*2|i3/.test(s)) return 1;
  if (/ryzen\s*9|core\s*i9|\bi9\b/.test(s)) return 5;
  if (/ryzen\s*7|core\s*i7|\bi7\b/.test(s)) return 4;
  if (/ryzen\s*5|core\s*i5|\bi5\b/.test(s)) return 3;
  return 2;
}

export function getEffectiveRigHardware(rig: PcRigProfile): {
  gpuText: string;
  cpuText: string;
  ramGb: string;
  resolution: TargetResolution;
  handheld: HandheldProfile;
} {
  const handheld: HandheldProfile =
    rig.handheld && rig.handheld !== 'desktop' ? rig.handheld : 'desktop';
  if (handheld !== 'desktop') {
    const preset = HANDHELD_PRESETS[handheld];
    return {
      gpuText: rig.gpuText.trim() || preset.gpuText,
      cpuText: rig.cpuText.trim() || preset.cpuText,
      ramGb: rig.ramGb.trim() || preset.ramGb,
      resolution: rig.resolution || preset.resolution,
      handheld,
    };
  }
  return {
    gpuText: rig.gpuText.trim(),
    cpuText: rig.cpuText.trim(),
    ramGb: rig.ramGb.trim(),
    resolution: rig.resolution || '1080p',
    handheld: 'desktop',
  };
}

export interface RigHealthEstimate {
  estimatedWattage: number;
  recommendedPsuW: number;
  isHandheld: boolean;
  bottleneckLabel: string;
  bottleneckSeverity: 'balanced' | 'mild' | 'heavy';
  bottleneckDetail: string;
}

export function estimateBottleneckAndPsu(rig: PcRigProfile): RigHealthEstimate {
  const eff = getEffectiveRigHardware(rig);
  if (eff.handheld !== 'desktop') {
    return {
      estimatedWattage: 35,
      recommendedPsuW: 65,
      isHandheld: true,
      bottleneckLabel: 'Balanced APU SoC',
      bottleneckSeverity: 'balanced',
      bottleneckDetail: 'Shared APU silicon is factory-tuned; plug into 65W–100W USB-C PD for Turbo TDP.',
    };
  }

  const gpuTier = estimateGpuTierFromText(eff.gpuText) || 3;
  const cpuTier = estimateCpuTierFromText(eff.cpuText) || 3;

  const gpuWattsMap: Record<number, number> = {
    1: 35,
    1.8: 60,
    2.4: 90,
    3: 85,
    3.5: 135,
    4.2: 165,
    5: 185,
    6: 210,
    7: 275,
    8: 330,
    9: 450,
  };
  const gpuWatts = gpuWattsMap[gpuTier] ?? Math.round(70 + gpuTier * 36);
  const cpuWatts = cpuTier >= 6 ? 190 : cpuTier >= 5 ? 140 : cpuTier >= 4 ? 105 : 65;
  const platformWatts = 90;
  const estimatedWattage = gpuWatts + cpuWatts + platformWatts;

  const psuSteps = [450, 550, 650, 750, 850, 1000, 1200];
  const recommendedPsuW =
    psuSteps.find((w) => w >= estimatedWattage * 1.32) || 1200;

  const expectedGpuForCpu = cpuTier * 1.45;
  const diff = gpuTier - expectedGpuForCpu;

  if (diff >= 2.2) {
    return {
      estimatedWattage,
      recommendedPsuW,
      isHandheld: false,
      bottleneckLabel: 'CPU Bottleneck Warning',
      bottleneckSeverity: 'heavy',
      bottleneckDetail: `Your CPU (${eff.cpuText || 'Entry CPU'}) may hold back ${eff.gpuText || 'this GPU'} in CPU-heavy open worlds & esports at 1080p.`,
    };
  }
  if (diff <= -2.2) {
    return {
      estimatedWattage,
      recommendedPsuW,
      isHandheld: false,
      bottleneckLabel: 'GPU-Bound Setup',
      bottleneckSeverity: 'mild',
      bottleneckDetail: `Your processor has plenty of headroom, while ${eff.gpuText || 'your GPU'} sets the framerate ceiling in modern AAA games.`,
    };
  }
  return {
    estimatedWattage,
    recommendedPsuW,
    isHandheld: false,
    bottleneckLabel: 'Well-Balanced CPU/GPU Pair',
    bottleneckSeverity: 'balanced',
    bottleneckDetail: 'CPU and GPU sit in a healthy tier pairing for smooth frame pacing.',
  };
}

export function evaluatePcCompatibility(
  rig: PcRigProfile,
  minimumSpecs: PcSpecRow[],
  recommendedSpecs: PcSpecRow[]
): CompatibilityReport {
  const eff = getEffectiveRigHardware(rig);
  const storageRequired =
    findSpecRow(recommendedSpecs, /storage|hard drive|disk/i) ||
    findSpecRow(minimumSpecs, /storage|hard drive|disk/i) ||
    'Not specified';
  const directXRequired =
    findSpecRow(recommendedSpecs, /directx/i) ||
    findSpecRow(minimumSpecs, /directx/i) ||
    'DirectX 11 / 12';
  const osRequired =
    findSpecRow(minimumSpecs, /^os$|operating system/i) ||
    'Windows 10 / 11 64-bit';

  const ramGb = parseRamInputGb(eff.ramGb);
  if (!eff.gpuText || !eff.cpuText || ramGb === null) {
    return {
      verdict: 'incomplete',
      canRun: null,
      headline: 'Enter Your PC Specs First',
      subtext: 'Enter your GPU, CPU, and RAM above, then click Check Whether It Will Run.',
      performanceNote: 'Your PC hardware fields start blank so you can test any setup.',
      storageRequired,
      directXRequired,
      osRequired,
      checks: [],
    };
  }

  if (minimumSpecs.length === 0 && recommendedSpecs.length === 0) {
    return {
      verdict: 'unknown',
      canRun: null,
      headline: 'Official PC Requirements Not Listed Yet',
      subtext: 'Official Steam hardware rows were not listed yet for this title.',
      performanceNote: `Your active setup (${eff.gpuText}, ${eff.cpuText}, ${ramGb} GB RAM · ${eff.resolution.toUpperCase()}) is active across all titles.`,
      storageRequired,
      directXRequired,
      osRequired,
      checks: [],
    };
  }

  const minGpuRaw = findSpecRow(minimumSpecs, /graphics|video|gpu/i);
  const recGpuRaw = findSpecRow(recommendedSpecs, /graphics|video|gpu/i) || minGpuRaw;
  const minCpuRaw = findSpecRow(minimumSpecs, /processor|cpu/i);
  const recCpuRaw = findSpecRow(recommendedSpecs, /processor|cpu/i) || minCpuRaw;
  const minRamRaw = findSpecRow(minimumSpecs, /memory|ram/i);
  const recRamRaw = findSpecRow(recommendedSpecs, /memory|ram/i) || minRamRaw;

  const userGpuScore = estimateGpuScoreFromText(eff.gpuText);
  const minGpuScore = Math.max(50, estimateGpuScoreFromText(minGpuRaw) || 140);
  const recGpuScore = Math.max(minGpuScore, estimateGpuScoreFromText(recGpuRaw) || minGpuScore);

  const gpuStatus: ComponentCheckStatus =
    userGpuScore >= recGpuScore
      ? 'pass'
      : userGpuScore >= minGpuScore
        ? 'borderline'
        : 'fail';

  const userCpuTier = estimateCpuTierFromText(eff.cpuText);
  const minCpuTier = Math.max(1, estimateCpuTierFromText(minCpuRaw) || 2);
  const recCpuTier = Math.max(minCpuTier, estimateCpuTierFromText(recCpuRaw) || minCpuTier);

  const cpuStatus: ComponentCheckStatus =
    userCpuTier >= recCpuTier
      ? 'pass'
      : userCpuTier >= minCpuTier
        ? 'borderline'
        : 'fail';

  const minRamGb = parseRamRequirement(minRamRaw) ?? 8;
  const recRamGb = Math.max(minRamGb, parseRamRequirement(recRamRaw) ?? minRamGb);
  const ramStatus: ComponentCheckStatus =
    ramGb >= recRamGb
      ? 'pass'
      : ramGb >= minRamGb
        ? 'borderline'
        : 'fail';

  const checks: ComponentCheck[] = [
    {
      component: 'GPU',
      userValue: eff.gpuText,
      requiredMin: minGpuRaw || 'Listed in Steam Min',
      requiredRec: recGpuRaw || 'Listed in Steam Rec',
      status: gpuStatus,
      meetsRecommended: userGpuScore >= recGpuScore,
    },
    {
      component: 'CPU',
      userValue: eff.cpuText,
      requiredMin: minCpuRaw || 'Listed in Steam Min',
      requiredRec: recCpuRaw || 'Listed in Steam Rec',
      status: cpuStatus,
      meetsRecommended: userCpuTier >= recCpuTier,
    },
    {
      component: 'RAM',
      userValue: `${ramGb} GB RAM`,
      requiredMin: `${minRamGb} GB RAM`,
      requiredRec: `${recRamGb} GB RAM`,
      status: ramStatus,
      meetsRecommended: ramGb >= recRamGb,
    },
  ];

  const failedChecks = checks.filter((c) => c.status === 'fail');
  const allRec = checks.every((c) => c.meetsRecommended);
  const upscalerHint = recommendedUpscalerHint(eff.gpuText);

  if (failedChecks.length > 0) {
    const failedNames = failedChecks.map((c) => c.component).join(' & ');
    return {
      verdict: 'upgrade',
      canRun: false,
      headline: `No — Upgrade Needed (${failedNames})`,
      subtext: `Your ${failedNames} is below the official minimum requirement for this game.`,
      performanceNote: `Expect low framerates or launch issues unless you upgrade or enable ${upscalerHint} at 720p/900p Low.`,
      storageRequired,
      directXRequired,
      osRequired,
      checks,
    };
  }

  if (allRec) {
    return {
      verdict: 'recommended',
      canRun: true,
      headline: 'Yes — Runs Smoothly (Meets Recommended)',
      subtext: 'Your GPU, CPU, and RAM meet or exceed the official recommended requirements.',
      performanceNote:
        'Expected experience: 1080p–1440p High/Ultra settings at 60+ FPS with smooth frame pacing.',
      storageRequired,
      directXRequired,
      osRequired,
      checks,
    };
  }

  const borderlineNames = checks
    .filter((c) => c.status === 'borderline')
    .map((c) => c.component)
    .join(' & ');

  return {
    verdict: 'minimum',
    canRun: true,
    headline: 'Yes — Playable (Meets Minimum Specs)',
    subtext: `Your PC meets the minimum requirements (${borderlineNames} sits between Minimum and Recommended).`,
    performanceNote: `Expected experience: 1080p Low/Medium settings at 35–60 FPS (enable ${upscalerHint} if supported).`,
    storageRequired,
    directXRequired,
    osRequired,
    checks,
  };
}

export interface LivePerformanceTag {
  label: string;
  tone: 'great' | 'good' | 'upscale' | 'warn';
  detail: string;
}

function estimateTitleGpuDemandScore(
  gameMeta: { title: string; year?: string; category?: string; tags?: string[]; platformBadge?: string },
  minSpecs: PcSpecRow[] = [],
  recSpecs: PcSpecRow[] = []
): { minScore: number; recScore: number; minRam: number } {
  const minGpuRaw = findSpecRow(minSpecs, /graphics|video|gpu/i);
  const recGpuRaw = findSpecRow(recSpecs, /graphics|video|gpu/i) || minGpuRaw;
  const minRamRaw = findSpecRow(minSpecs, /memory|ram/i);

  if (minGpuRaw) {
    const minScore = Math.max(50, estimateGpuScoreFromText(minGpuRaw) || 140);
    const recScore = Math.max(minScore, estimateGpuScoreFromText(recGpuRaw) || minScore + 95);
    const minRam = parseRamRequirement(minRamRaw) ?? 8;
    return { minScore, recScore, minRam };
  }

  const text = `${gameMeta.title} ${gameMeta.category || ''} ${(gameMeta.tags || []).join(' ')}`.toLowerCase();
  const yearMatch = String(gameMeta.year || '2024').match(/(19[89][0-9]|20[0-3][0-9])/);
  const year = yearMatch ? Number(yearMatch[1]) : 2024;

  if (
    year <= 2015 ||
    /\blego\b|portal|left 4 dead|half-life|counter-strike|dota|valorant|hollow knight|hades|stardew|terraria|cuphead|celeste/.test(text)
  ) {
    return { minScore: 80, recScore: 165, minRam: 4 };
  }
  if (/cyberpunk|wukong|wilds|alan wake|flight simulator|stalker|starfield|dragon'?s dogma|oblivion remastered|silent hill 2|gta vi|grand theft auto vi/.test(text) || year >= 2025) {
    return { minScore: 310, recScore: 540, minRam: 16 };
  }
  if (year <= 2020) {
    return { minScore: 155, recScore: 270, minRam: 8 };
  }
  return { minScore: 225, recScore: 410, minRam: 16 };
}

export function estimateGamePerformanceTag(
  rig: PcRigProfile,
  gameMeta: { title: string; year?: string; category?: string; tags?: string[]; platformBadge?: string },
  minSpecs: PcSpecRow[] = [],
  recSpecs: PcSpecRow[] = []
): LivePerformanceTag | null {
  if (!isPcRigComplete(rig)) return null;
  if (gameMeta.platformBadge && /ps5|xbox|console/i.test(gameMeta.platformBadge) && !/pc/i.test(gameMeta.platformBadge)) {
    return {
      label: 'Console Release Only',
      tone: 'warn',
      detail: gameMeta.platformBadge,
    };
  }

  const eff = getEffectiveRigHardware(rig);
  const { minScore, recScore, minRam } = estimateTitleGpuDemandScore(gameMeta, minSpecs, recSpecs);
  const ramGb = parseRamInputGb(eff.ramGb) ?? 16;
  const upscalerShort = recommendedUpscalerShort(eff.gpuText);
  const legacyUpscaler = recommendedUpscalerHint(eff.gpuText);

  if (eff.handheld !== 'desktop') {
    const preset = HANDHELD_PRESETS[eff.handheld];
    const apuScore = estimateGpuScoreFromText(eff.gpuText) || (eff.handheld === 'steam-deck' ? 115 : 160);
    const ratio = apuScore / Math.max(1, minScore);
    const isOnlineAntiCheatBlocked =
      eff.handheld === 'steam-deck' &&
      /ea sports fc|battlefield 2042|rainbow six|valorant|gta online|fortnite/i.test(gameMeta.title);

    if (isOnlineAntiCheatBlocked) {
      return {
        label: 'SteamOS Anti-Cheat Issue',
        tone: 'warn',
        detail: 'Requires Windows or dual-boot due to kernel anti-cheat.',
      };
    }
    if (ramGb < minRam || ratio < 0.65) {
      return {
        label: `${preset.shortLabel} 30 FPS · FSR Ultra Perf`,
        tone: 'upscale',
        detail: `${preset.osNote} — heavy title; drop shadows & enable FSR.`,
      };
    }
    if (ratio >= 1.45) {
      return {
        label: `${preset.shortLabel} 60 FPS · High`,
        tone: 'great',
        detail: `${preset.osNote} — smooth handheld performance.`,
      };
    }
    if (ratio >= 0.95) {
      return {
        label: `${preset.shortLabel} 45 FPS · Balanced`,
        tone: 'good',
        detail: `${preset.osNote} — great at Medium + FSR Quality.`,
      };
    }
    return {
      label: `${preset.shortLabel} 30–40 FPS · Needs FSR`,
      tone: 'upscale',
      detail: `${preset.osNote} — enable FSR/XeSS Balanced.`,
    };
  }

  const userGpuScore = estimateGpuScoreFromText(eff.gpuText);
  const userCpuTier = estimateCpuTierFromText(eff.cpuText);
  const resMult = eff.resolution === '4k' ? 1.85 : eff.resolution === '1440p' ? 1.32 : 1.0;
  const resLabel = eff.resolution.toUpperCase();

  if (ramGb < minRam || userGpuScore < minScore) {
    return {
      label: `${resLabel} · Below Min / ${legacyUpscaler}`,
      tone: 'warn',
      detail: `GPU or RAM sits under minimum spec — lower settings or use ${legacyUpscaler}.`,
    };
  }

  const cpuBonus = userCpuTier >= 4 ? 1.06 : 1.0;
  const effectiveRatio = (userGpuScore * cpuBonus) / Math.max(1, recScore * resMult);

  if (effectiveRatio >= 1.32) {
    const fps = eff.resolution === '4k' ? 75 : eff.resolution === '1440p' ? 110 : 140;
    return {
      label: `${resLabel} Ultra · ~${fps} FPS`,
      tone: 'great',
      detail: `Your ${eff.gpuText} comfortably exceeds ${resLabel} target requirements.`,
    };
  }
  if (effectiveRatio >= 0.98) {
    const fps = eff.resolution === '4k' ? 60 : eff.resolution === '1440p' ? 75 : 90;
    return {
      label: `${resLabel} High · ~${fps} FPS`,
      tone: 'great',
      detail: `High/Optimized settings at ${resLabel} with steady frametimes.`,
    };
  }
  if (effectiveRatio >= 0.72) {
    const fps = eff.resolution === '4k' ? 50 : eff.resolution === '1440p' ? 60 : 65;
    return {
      label: `${resLabel} Med · ~${fps} FPS`,
      tone: 'good',
      detail: `Playable at ${resLabel} Medium–High; toggle ${upscalerShort} Quality for locked 60+.`,
    };
  }

  return {
    label: `${resLabel} · Needs ${legacyUpscaler}`,
    tone: 'upscale',
    detail: `Native ${resLabel} is demanding on ${eff.gpuText} — use ${legacyUpscaler} for ~60 FPS.`,
  };
}

export interface UpgradeImpactSummary {
  currentPlayableCount: number;
  upgradedPlayableCount: number;
  unlockedTitlesCount: number;
  suggestedGpuLabel: string;
}

export function calculateUpgradeImpact(
  rig: PcRigProfile,
  games: Array<{ title: string; year?: string; category?: string; tags?: string[]; minSpecs?: PcSpecRow[]; recSpecs?: PcSpecRow[] }>
): UpgradeImpactSummary | null {
  if (!isPcRigComplete(rig) || games.length === 0) return null;
  const eff = getEffectiveRigHardware(rig);
  const currentScore = estimateGpuScoreFromText(eff.gpuText);
  const suggestedGpu =
    currentScore < 490
      ? 'RX 6600 / RTX 4060'
      : 'RTX 4070 Super / RX 7800 XT';
  const targetTierRig: PcRigProfile = {
    ...rig,
    handheld: 'desktop',
    resolution: '1080p',
    gpuText: currentScore < 490 ? 'NVIDIA RTX 4060 (8 GB)' : 'NVIDIA RTX 4070 Super (12 GB)',
    ramGb: String(Math.max(16, parseRamInputGb(eff.ramGb) ?? 16)),
  };

  let currentOk = 0;
  let upgradedOk = 0;
  for (const g of games) {
    const curTag = estimateGamePerformanceTag(rig, g, g.minSpecs, g.recSpecs);
    const upTag = estimateGamePerformanceTag(targetTierRig, g, g.minSpecs, g.recSpecs);
    if (curTag && (curTag.tone === 'great' || curTag.tone === 'good')) {
      currentOk += 1;
    }
    if (upTag && (upTag.tone === 'great' || upTag.tone === 'good')) {
      upgradedOk += 1;
    }
  }
  const unlocked = Math.max(0, upgradedOk - currentOk);
  if (unlocked <= 0) return null;
  return {
    currentPlayableCount: currentOk,
    upgradedPlayableCount: upgradedOk,
    unlockedTitlesCount: unlocked,
    suggestedGpuLabel: suggestedGpu,
  };
}

export interface TestDriveBuildPreset {
  id: string;
  name: string;
  priceTag: string;
  subtitle: string;
  specSummary: string;
  rig: PcRigProfile;
}

export const TEST_DRIVE_BUILD_PRESETS: TestDriveBuildPreset[] = [
  {
    id: 'starter-50k',
    name: '₹50K 1080p Starter',
    priceTag: '₹50K',
    subtitle: 'Smart entry 1080p build',
    specSummary: 'Ryzen 5 5600 · RX 6600 8GB · 16 GB RAM · 1080p',
    rig: {
      gpuText: 'AMD Radeon RX 6600 (8 GB)',
      cpuText: 'AMD Ryzen 5 5600',
      ramGb: '16',
      resolution: '1080p',
      handheld: 'desktop',
    },
  },
  {
    id: 'sweet-85k',
    name: '₹85K 1440p Sweet Spot',
    priceTag: '₹85K',
    subtitle: 'High-FPS 1440p all-rounder',
    specSummary: 'Ryzen 5 7600 · RTX 4060 Ti / RX 7700 XT · 32 GB RAM · 1440p',
    rig: {
      gpuText: 'NVIDIA RTX 4060 Ti (12 GB)',
      cpuText: 'AMD Ryzen 5 7600',
      ramGb: '32',
      resolution: '1440p',
      handheld: 'desktop',
    },
  },
  {
    id: 'beast-4k',
    name: '₹1.5L+ 4K Beast',
    priceTag: '₹1.5L+',
    subtitle: 'Maxed 4K ray-tracing rig',
    specSummary: 'Ryzen 7 7800X3D · RTX 4080 Super / 5080 · 32 GB RAM · 4K',
    rig: {
      gpuText: 'NVIDIA RTX 4080 Super (16 GB)',
      cpuText: 'AMD Ryzen 7 7800X3D',
      ramGb: '32',
      resolution: '4k',
      handheld: 'desktop',
    },
  },
  {
    id: 'handheld-mode',
    name: 'Handheld Mode',
    priceTag: 'Portable',
    subtitle: 'ROG Ally Z1 Extreme / Steam Deck OLED',
    specSummary: 'Z1 Extreme APU · 16 GB RAM · 720p/800p VRR',
    rig: {
      gpuText: 'AMD Radeon 780M (Z1 Extreme RDNA 3)',
      cpuText: 'AMD Ryzen Z1 Extreme (8-Core)',
      ramGb: '16',
      resolution: '1080p',
      handheld: 'rog-ally',
    },
  },
];

export function calculateRigDeltaPlayableCount(
  baseRig: PcRigProfile,
  simRig: PcRigProfile,
  games: Array<{ title: string; year?: string; category?: string; tags?: string[]; platformBadge?: string; minSpecs?: PcSpecRow[]; recSpecs?: PcSpecRow[] }>
): { basePlayable: number; simPlayable: number; delta: number } {
  const baseComplete = isPcRigComplete(baseRig);
  let basePlayable = 0;
  let simPlayable = 0;

  for (const g of games) {
    if (baseComplete) {
      const bTag = estimateGamePerformanceTag(baseRig, g, g.minSpecs, g.recSpecs);
      if (bTag && (bTag.tone === 'great' || bTag.tone === 'good')) basePlayable += 1;
    }
    const sTag = estimateGamePerformanceTag(simRig, g, g.minSpecs, g.recSpecs);
    if (sTag && (sTag.tone === 'great' || sTag.tone === 'good')) simPlayable += 1;
  }

  return {
    basePlayable,
    simPlayable,
    delta: simPlayable - basePlayable,
  };
}


