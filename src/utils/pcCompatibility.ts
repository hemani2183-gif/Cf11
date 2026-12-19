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
  return /\brtx\b/i.test(gpuText || '');
}

export function recommendedUpscalerHint(gpuText: string): string {
  return supportsDlss(gpuText) ? 'DLSS' : 'FSR / XeSS / Lossless Scaling';
}

export function estimateGpuTierFromText(raw: string): number {
  const s = raw.toLowerCase().trim();
  if (!s) return 0;
  if (/rtx\s*50[89]0|rtx\s*4090/.test(s)) return 9;
  if (/rtx\s*5070|rtx\s*4080|7900\s*xtx|rx\s*9070/.test(s)) return 8;
  if (/rtx\s*4070|rtx\s*3090|rtx\s*3080|rx\s*7800|rx\s*6900|rx\s*6800|7900\s*xt/.test(s)) return 7;
  if (/rtx\s*4060|rtx\s*3070|rtx\s*2080|rx\s*7700|rx\s*67[05]0|arc\s*b580|arc\s*a770/.test(s)) return 6;
  if (/rtx\s*3060|rtx\s*3050|rtx\s*2070|rtx\s*2060\s*super|rx\s*7600|rx\s*66[05]0|rx\s*5700|arc\s*a750/.test(s)) return 5;
  if (/rtx\s*2060|gtx\s*1660|gtx\s*1080|gtx\s*1070|rx\s*5600|rx\s*5500|vega\s*(56|64)|radeon\s*890m/.test(s)) return 4.2;
  if (/gtx\s*1650\s*super|gtx\s*1060|gtx\s*980|gtx\s*970|rx\s*590|rx\s*580|rx\s*480|rx\s*6500/.test(s)) return 3.5;
  if (/gtx\s*1050\s*ti|gtx\s*1650|gtx\s*1630|rx\s*570|rx\s*470|rx\s*6400|radeon\s*780m|z1\s*extreme|arc\s*a380/.test(s)) return 3;
  if (/gtx\s*1050|gtx\s*960|gtx\s*780|r9\s*[23]90|rx\s*560|rx\s*460|mx\s*[45]50/.test(s)) return 2.5;
  if (/gtx\s*950|gtx\s*770|gtx\s*760|gtx\s*750|gtx\s*6[678]0|hd\s*79[57]0|hd\s*78[57]0|r9\s*2[78]0|r7\s*370|steam\s*deck|custom\s*rdna\s*2|iris\s*xe|vega\s*8/.test(s)) return 2;
  if (/uhd|hd\s*graphics|integrated|vega\s*[367]|gt\s*1030|gt\s*7[13]0|gtx\s*650|gtx\s*[45][56]0|r7\s*2[45]0|hd\s*[456]\d{3}|radeon\s*graphics/.test(s)) return 1;
  if (/\brtx\b/.test(s)) return 5;
  if (/\bgtx\b/.test(s)) return 2.5;
  if (/\brx\b/.test(s)) return 3;
  if (/\bhd\s*[4-7]\d{3}\b|\br[57]\s*\d{3}\b|\bgt\s*\d{3}\b/.test(s)) return 1.5;
  if (/[12]\s*gb\s*vram|directx\s*10|shader\s*model/.test(s)) return 1.5;
  if (/gb\s*vram|directx|shader/.test(s)) return 2;
  return 2;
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
    1.5: 55,
    2: 110,
    2.5: 90,
    3: 85,
    3.5: 135,
    4.2: 165,
    5: 185,
    6: 210,
    7: 275,
    8: 330,
    9: 450,
  };
  const gpuWatts =
    gpuWattsMap[gpuTier] ?? Math.round(70 + gpuTier * 36);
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
      performanceNote: `Your saved setup (${eff.gpuText}, ${eff.cpuText}, ${ramGb} GB RAM · ${eff.resolution.toUpperCase()}) is active across all titles.`,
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

  const userGpuTier = estimateGpuTierFromText(eff.gpuText);
  const minGpuTier = Math.max(1, estimateGpuTierFromText(minGpuRaw) || 2);
  const recGpuTier = Math.max(minGpuTier, estimateGpuTierFromText(recGpuRaw) || minGpuTier);

  const gpuStatus: ComponentCheckStatus =
    userGpuTier >= recGpuTier
      ? 'pass'
      : userGpuTier >= minGpuTier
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
      meetsRecommended: userGpuTier >= recGpuTier,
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

function estimateTitleGpuDemandTier(
  gameMeta: { title: string; year?: string; category?: string; tags?: string[]; platformBadge?: string },
  minSpecs: PcSpecRow[] = [],
  recSpecs: PcSpecRow[] = []
): { minTier: number; recTier: number; minRam: number } {
  const minGpuRaw = findSpecRow(minSpecs, /graphics|video|gpu/i);
  const recGpuRaw = findSpecRow(recSpecs, /graphics|video|gpu/i) || minGpuRaw;
  const minRamRaw = findSpecRow(minSpecs, /memory|ram/i);

  if (minGpuRaw) {
    const minTier = Math.max(1, estimateGpuTierFromText(minGpuRaw) || 2);
    const recTier = Math.max(minTier, estimateGpuTierFromText(recGpuRaw) || minTier + 1);
    const minRam = parseRamRequirement(minRamRaw) ?? 8;
    return { minTier, recTier, minRam };
  }

  const text = `${gameMeta.title} ${gameMeta.category || ''} ${(gameMeta.tags || []).join(' ')}`.toLowerCase();
  const yearMatch = String(gameMeta.year || '2024').match(/(19[89][0-9]|20[0-3][0-9])/);
  const year = yearMatch ? Number(yearMatch[1]) : 2024;

  if (
    year <= 2015 ||
    /\blego\b|portal|left 4 dead|half-life|counter-strike|dota|valorant|hollow knight|hades|stardew|terraria|cuphead|celeste/.test(text)
  ) {
    return { minTier: 1, recTier: 2, minRam: 4 };
  }
  if (/cyberpunk|wukong|wilds|alan wake|flight simulator|stalker|starfield|dragon'?s dogma|oblivion remastered|silent hill 2|gta vi|grand theft auto vi/.test(text) || year >= 2025) {
    return { minTier: 4, recTier: 6, minRam: 16 };
  }
  if (year <= 2020) {
    return { minTier: 2, recTier: 3.5, minRam: 8 };
  }
  return { minTier: 3, recTier: 5, minRam: 16 };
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
  const { minTier, recTier, minRam } = estimateTitleGpuDemandTier(gameMeta, minSpecs, recSpecs);
  const ramGb = parseRamInputGb(eff.ramGb) ?? 16;
  const upscalerShort = supportsDlss(eff.gpuText) ? 'DLSS' : 'FSR / XeSS';
  const legacyUpscaler = supportsDlss(eff.gpuText) ? 'DLSS' : 'FSR / Lossless Scaling';

  if (eff.handheld !== 'desktop') {
    const preset = HANDHELD_PRESETS[eff.handheld];
    const delta = preset.gpuTier - minTier;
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
    if (ramGb < minRam || delta < -1) {
      return {
        label: `${preset.shortLabel} 30 FPS · FSR Ultra Perf`,
        tone: 'upscale',
        detail: `${preset.osNote} — heavy title; drop shadows & enable FSR.`,
      };
    }
    if (delta >= 1) {
      return {
        label: `${preset.shortLabel} 60 FPS · High`,
        tone: 'great',
        detail: `${preset.osNote} — smooth handheld performance.`,
      };
    }
    if (delta === 0) {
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

  const userGpuTier = estimateGpuTierFromText(eff.gpuText);
  const userCpuTier = estimateCpuTierFromText(eff.cpuText);
  const resCost = eff.resolution === '4k' ? 2.4 : eff.resolution === '1440p' ? 1.1 : 0;
  const resLabel = eff.resolution.toUpperCase();

  if (ramGb < minRam || userGpuTier < minTier) {
    return {
      label: `${resLabel} · Below Min / ${legacyUpscaler}`,
      tone: 'warn',
      detail: `GPU or RAM sits under minimum spec — lower settings or use ${legacyUpscaler}.`,
    };
  }

  const effectiveHeadroom = userGpuTier - recTier - resCost + (userCpuTier >= 4 ? 0.25 : 0);

  if (effectiveHeadroom >= 1.5) {
    const fps = eff.resolution === '4k' ? 75 : eff.resolution === '1440p' ? 110 : 140;
    return {
      label: `${resLabel} Ultra · ~${fps} FPS`,
      tone: 'great',
      detail: `Your ${eff.gpuText} comfortably exceeds ${resLabel} target requirements.`,
    };
  }
  if (effectiveHeadroom >= 0) {
    const fps = eff.resolution === '4k' ? 60 : eff.resolution === '1440p' ? 75 : 90;
    return {
      label: `${resLabel} High · ~${fps} FPS`,
      tone: 'great',
      detail: `High/Optimized settings at ${resLabel} with steady frametimes.`,
    };
  }
  if (effectiveHeadroom >= -1.2) {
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
  const currentTier = estimateGpuTierFromText(eff.gpuText);
  const suggestedGpu =
    currentTier < 5.5
      ? 'RX 6600 / RTX 4060'
      : 'RTX 4070 Super / RX 7800 XT';
  const targetTierRig: PcRigProfile = {
    ...rig,
    handheld: 'desktop',
    resolution: '1080p',
    gpuText: currentTier < 5.5 ? 'NVIDIA RTX 4060 (8 GB)' : 'NVIDIA RTX 4070 Super (12 GB)',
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

