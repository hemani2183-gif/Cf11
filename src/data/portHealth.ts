import type { StudioGame } from './studioGames';

export type PortHealthStatus = 'flawless' | 'patched' | 'needs-mod' | 'rough';

export interface PortHealthPatchNote {
  date: string;
  note: string;
}

export interface PortHealthInfo {
  status: PortHealthStatus;
  label: string;
  summary: string;
  lastVerified: string;
  patchHistory?: PortHealthPatchNote[];
}

export const PORT_HEALTH_META: Record<
  PortHealthStatus,
  {
    badgeLabel: string;
    shortLabel: string;
    colorClass: string;
    bgClass: string;
    borderClass: string;
  }
> = {
  flawless: {
    badgeLabel: 'Flawless Port',
    shortLabel: 'Flawless',
    colorClass: 'text-emerald-700 dark:text-emerald-300',
    bgClass: 'bg-emerald-500/12',
    borderClass: 'border-emerald-500/35',
  },
  patched: {
    badgeLabel: 'Patched & Smooth',
    shortLabel: 'Patched',
    colorClass: 'text-sky-700 dark:text-sky-300',
    bgClass: 'bg-sky-500/12',
    borderClass: 'border-sky-500/35',
  },
  'needs-mod': {
    badgeLabel: 'Needs Community Mod',
    shortLabel: 'Needs Mod',
    colorClass: 'text-amber-700 dark:text-amber-300',
    bgClass: 'bg-amber-500/12',
    borderClass: 'border-amber-500/35',
  },
  rough: {
    badgeLabel: 'Rough / Stutters',
    shortLabel: 'Rough',
    colorClass: 'text-rose-700 dark:text-rose-300',
    bgClass: 'bg-rose-500/12',
    borderClass: 'border-rose-500/35',
  },
};

const CURATED_PORT_HEALTH: Array<{ match: RegExp; info: PortHealthInfo }> = [
  {
    match: /the last of us part i\b(?!.*part ii)/i,
    info: {
      status: 'patched',
      label: 'Patched & Playable (After Rough Launch)',
      summary:
        'Major shader compilation stutter and VRAM crashes from launch are largely resolved. Expect 15–20 min first-launch shader build; 12GB+ VRAM recommended for Ultra textures.',
      lastVerified: 'Mar 2025',
      patchHistory: [
        { date: 'v1.1.3', note: 'Improved frame pacing, reduced RAM/VRAM footprint & CPU bottleneck.' },
        { date: 'v1.1.0', note: 'Added FSR 3 / DLSS frame-gen support and faster shader caching.' },
        { date: 'v1.0.5', note: 'Fixed texture streaming blur and mouse-camera jitter.' },
      ],
    },
  },
  {
    match: /the last of us part ii/i,
    info: {
      status: 'flawless',
      label: 'Strong Nixxes PC Port',
      summary:
        'Clean ultrawide support, DualSense haptics over USB, DLSS/FSR/XeSS support, and stable frame pacing across mid-range GPUs.',
      lastVerified: 'Apr 2025',
      patchHistory: [
        { date: 'v1.3', note: 'Polished HDR calibration and minor cutscene transition hitches.' },
      ],
    },
  },
  {
    match: /cyberpunk 2077/i,
    info: {
      status: 'patched',
      label: 'Completely Transformed & Smooth',
      summary:
        'After Update 2.0–2.2, PC performance is excellent on SSDs with class-leading upscaler support (DLSS, FSR, XeSS), ultrawide scaling, and built-in benchmark.',
      lastVerified: 'Jan 2025',
      patchHistory: [
        { date: 'v2.2', note: 'Stability polish and CPU scheduling tweaks on hybrid Intel/AMD chips.' },
        { date: 'v2.1', note: 'Refined path tracing denoising and audio/traversal fixes.' },
        { date: 'v2.0', note: 'Rebuilt streaming pipeline; SSD strictly required.' },
      ],
    },
  },
  {
    match: /star wars jedi:\s*survivor/i,
    info: {
      status: 'patched',
      label: 'Patched (Denuvo Removed, Mild UE4 Traversal Hitching)',
      summary:
        'Patch 9 removed Denuvo and improved CPU performance significantly, though occasional Unreal Engine 4 shader/traversal stutters still happen on Koboh.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'Patch 9', note: 'Removed Denuvo DRM, boosted CPU frame pacing & fixed RT crashes.' },
        { date: 'Patch 7', note: 'Added DLSS support and reduced VRAM pressure.' },
      ],
    },
  },
  {
    match: /elden ring/i,
    info: {
      status: 'patched',
      label: 'Playable (60 FPS Cap & Minor Shader Stutter)',
      summary:
        'Runs solidly for most rigs, though locked to 60 FPS and 16:9 natively without mods. Enable shader cache & disable Ray Tracing for smooth boss fights.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'v1.16', note: 'Balanced Shadow of the Erdtree areas and reduced GPU spikes.' },
        { date: 'v1.12', note: 'Resolved rare Windows 11 mouse-polling stutter.' },
      ],
    },
  },
  {
    match: /baldur'?s gate 3/i,
    info: {
      status: 'flawless',
      label: 'Excellent PC Native Build',
      summary:
        'Act 1–2 run super cleanly; Act 3 is CPU-heavy in crowded Lower City areas. Native Vulkan & DX11 renderers plus built-in mod manager.',
      lastVerified: 'Mar 2025',
      patchHistory: [
        { date: 'Patch 8', note: 'Final major polish, photo mode, and memory optimizations.' },
        { date: 'Patch 7', note: 'Added official mod toolkit and Act 3 CPU reductions.' },
      ],
    },
  },
  {
    match: /red dead redemption 2/i,
    info: {
      status: 'flawless',
      label: 'Mature & Great-Scaling PC Port',
      summary:
        'Use Vulkan API for the smoothest frame pacing. Hardware Unboxed optimized settings gain 30–40% FPS with near-identical visuals. Requires Rockstar Launcher.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'Build 1491', note: 'DLSS/FSR 2 stability updates and Vulkan memory leak fixes.' },
      ],
    },
  },
  {
    match: /grand theft auto iv|gta iv/i,
    info: {
      status: 'needs-mod',
      label: 'Needs DXVK + FusionFix Mod',
      summary:
        'The vanilla PC port suffers from CPU draw-call stutters and broken lighting/physics above 60 FPS. Installing FusionFix + DXVK transforms it into a rock-solid experience.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'Complete Ed.', note: 'Removed GFWL dependency; still needs DXVK/FusionFix for smoothness.' },
      ],
    },
  },
  {
    match: /nier:\s*automata/i,
    info: {
      status: 'needs-mod',
      label: 'Much Better with Special K / NAM Mod',
      summary:
        'Patched fullscreen resolution bug in 2021, but community Special K mod still unlocks higher frame rates, improved global illumination scaling, and cleaner anti-aliasing.',
      lastVerified: 'Jan 2025',
      patchHistory: [
        { date: '2021 Patch', note: 'Fixed borderless resolution, UI scaling, and added FidelityFX CAS.' },
      ],
    },
  },
  {
    match: /monster hunter wilds/i,
    info: {
      status: 'rough',
      label: 'Heavy VRAM & CPU Demands — Still Patching',
      summary:
        'High CPU overhead in hubs and aggressive texture streaming under 8GB VRAM. Use Balanced/Performance upscaling, cap textures to Medium on 8GB GPUs, and watch for title updates.',
      lastVerified: 'Apr 2025',
      patchHistory: [
        { date: 'TU1 Patch', note: 'Minor VRAM reduction and DirectStorage hitch mitigation.' },
      ],
    },
  },
  {
    match: /dragon'?s dogma 2/i,
    info: {
      status: 'patched',
      label: 'Improved Town CPU Perf, Still Demanding',
      summary:
        'Post-launch patches eased NPC simulation spikes in Vernworth significantly, though heavy towns still test mid-range CPUs at high frame rates.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'Sep 2024', note: 'Major CPU bottleneck optimizations in crowded cities.' },
      ],
    },
  },
  {
    match: /silent hill 2/i,
    info: {
      status: 'rough',
      label: 'UE5 Traversal Stutter Present',
      summary:
        'Gorgeous visuals but suffers typical Unreal Engine 5 traversal hitches and heavy Lumen cost. Locking to 60 FPS with upscaling gives the cleanest experience.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'v1.06', note: 'Fixed FSR 3 frame-gen artifacts and improved shader stability.' },
      ],
    },
  },
  {
    match: /stalker 2|s\.t\.a\.l\.k\.e\.r\. 2/i,
    info: {
      status: 'patched',
      label: 'Actively Patched — Much Better Since Launch',
      summary:
        'Massive Patch 1.1+ updates resolved hundreds of AI, memory-leak, and shader hitching bugs. Still heavy on CPU and RAM (16GB–32GB recommended).',
      lastVerified: 'Mar 2025',
      patchHistory: [
        { date: 'Patch 1.2', note: 'Further frame pacing, VRAM stability, and quest/A-Life fixes.' },
        { date: 'Patch 1.1', note: 'Over 1,800 fixes including shader compilation hitch reductions.' },
      ],
    },
  },
  {
    match: /alan wake 2|control\b/i,
    info: {
      status: 'flawless',
      label: 'Showcase PC Port (Demanding RT/Mesh Shaders)',
      summary:
        'Super clean frame pacing with zero shader stutter. Alan Wake 2 requires a Mesh-Shader GPU (RTX 20 / RX 6000+) for smooth performance.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'v1.2', note: 'Added optimization presets for GTX/entry GPUs and ultrawide polish.' },
      ],
    },
  },
  {
    match: /god of war|spider-man|horizon forbidden west|ghost of tsushima|ratchet & clank/i,
    info: {
      status: 'flawless',
      label: 'Flagship PlayStation PC Port',
      summary:
        'Ultrawide monitors, uncapped FPS, full controller/DualSense haptics, and modern upscalers work out of the box with minimal stutter.',
      lastVerified: 'Mar 2025',
      patchHistory: [
        { date: 'Latest', note: 'Stable driver support across NVIDIA, AMD, and Intel Arc.' },
      ],
    },
  },
  {
    match: /witcher 3/i,
    info: {
      status: 'patched',
      label: 'Next-Gen DX11 Runs Butter Smooth',
      summary:
        'The DX12 Ray Tracing mode can be CPU-heavy on older rigs. Switch to DX11 mode for a dramatic FPS jump with crisp visuals and instant mod support.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'v4.04', note: 'Improved DX12 RT frame pacing and Steam Deck stability.' },
      ],
    },
  },
  {
    match: /dead space/i,
    info: {
      status: 'rough',
      label: 'Occasional Traversal Stutter (Never Fully Patched)',
      summary:
        'Great visuals and audio, though brief door-transition traversal stutters remain on PC. Locking framerate slightly below max helps soften spikes.',
      lastVerified: 'Jan 2025',
    },
  },
  {
    match: /hogwarts legacy/i,
    info: {
      status: 'patched',
      label: 'Patched (VRAM Hungry Above 1080p)',
      summary:
        'Initial shader hitching improved substantially. Drop Texture Quality to Medium on 8GB VRAM GPUs to avoid stutters in Hogsmeade.',
      lastVerified: 'Feb 2025',
      patchHistory: [
        { date: 'Summer 2024', note: 'Improved memory management and Ray Tracing stability.' },
      ],
    },
  },
  {
    match: /clair obscur|expedition 33/i,
    info: {
      status: 'flawless',
      label: 'Clean Launch & Responsive Input',
      summary:
        'Strong PC scaling with solid parry responsiveness, ultrawide support, and smooth UE5 rendering. Use XeSS/FSR/DLSS Quality for high refresh rates.',
      lastVerified: 'May 2025',
    },
  },
  {
    match: /sekiro|dark souls|armored core/i,
    info: {
      status: 'needs-mod',
      label: 'Solid Port (60 FPS Cap / 16:9 Natively)',
      summary:
        'FromSoftware PC builds run smoothly at 60 FPS, but require simple community unlockers if you want 120+ FPS or native 21:9 ultrawide.',
      lastVerified: 'Feb 2025',
    },
  },
  {
    match: /batman:\s*arkham knight/i,
    info: {
      status: 'patched',
      label: 'Patched & Gorgeous Today',
      summary:
        'Infamous 2015 launch issues were fixed years ago; modern GPUs breeze through it at 90–144 FPS with NVIDIA GameWorks toggles optional.',
      lastVerified: 'Jan 2025',
    },
  },
  {
    match: /doom|resident evil|devil may cry|metal gear solid v|hades|portal|half-life|left 4 dead|counter-strike/i,
    info: {
      status: 'flawless',
      label: 'Gold-Standard PC Optimization',
      summary:
        'Scales smoothly across budget laptops, handhelds, and high-refresh desktop rigs with crisp frame pacing and instant load times.',
      lastVerified: 'Mar 2025',
    },
  },
];

export function getGamePortHealth(
  game: Pick<StudioGame, 'title' | 'year' | 'category' | 'platformBadge' | 'portHealth'>,
  _studioId?: string
): PortHealthInfo {
  if (game.portHealth) return game.portHealth;

  if (game.platformBadge && /ps5|xbox|console/i.test(game.platformBadge) && !/pc/i.test(game.platformBadge)) {
    return {
      status: 'rough',
      label: 'Console Release Only (No PC Port Yet)',
      summary: 'Official Windows PC version is not yet released. Check back for port announcement and day-one PC health tests.',
      lastVerified: 'Catalog Watch',
    };
  }

  const title = game.title || '';
  for (const entry of CURATED_PORT_HEALTH) {
    if (entry.match.test(title)) {
      return entry.info;
    }
  }

  const yearMatch = String(game.year || '2024').match(/(19[89][0-9]|20[0-3][0-9])/);
  const year = yearMatch ? Number(yearMatch[1]) : 2024;
  if (year <= 2012) {
    return {
      status: 'needs-mod',
      label: 'Legacy PC Title — Quick Fix Recommended',
      summary: 'Runs well on modern Windows 10/11 hardware; widescreen patch or DXVK wrapper may improve HDR, ultrawide, and high-FPS physics.',
      lastVerified: 'Baseline',
    };
  }
  if (year >= 2024) {
    return {
      status: 'patched',
      label: 'Modern PC Release — SSD & Upscaler Advised',
      summary: 'Generally smooth on recommended specs; keep GPU drivers current and install on an NVMe SSD for minimal asset-streaming hitches.',
      lastVerified: 'Baseline',
    };
  }
  return {
    status: 'flawless',
    label: 'Mature & Stable on Windows 10/11',
    summary: 'Post-launch patches and driver updates have settled — expects consistent frame pacing and reliable controller/mouse support.',
    lastVerified: 'Baseline',
  };
}
