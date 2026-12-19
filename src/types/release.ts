import type { Timestamp } from 'firebase/firestore';

export type ReleaseCategory = 'apps' | 'tools' | 'builds';
export type DeliveryType = 'upload' | 'url';

export interface ReleaseItem {
  id: string;
  title: string;
  category: ReleaseCategory;
  summary: string;
  version: string;
  targetOs: string;
  coverImageUrl: string;
  deliveryType: DeliveryType;
  downloadUrl: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
  featured: boolean;
  authorUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReleaseFormValues {
  title: string;
  category: ReleaseCategory;
  summary: string;
  version: string;
  targetOs: string;
  coverImageUrl: string;
  deliveryType: DeliveryType;
  downloadUrl: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
  featured: boolean;
}

// Validation constants synchronized verbatim with firebase-blueprint.json and firestore.rules
export const BLUEPRINT_LIMITS = {
  TITLE_MIN: 2,
  TITLE_MAX: 100,
  SUMMARY_MIN: 10,
  SUMMARY_MAX: 1200,
  VERSION_MIN: 1,
  VERSION_MAX: 32,
  VERSION_REGEX: /^[a-zA-Z0-9._\-+]+$/,
  TARGET_OS_MIN: 3,
  TARGET_OS_MAX: 60,
  COVER_URL_MAX: 500,
  DOWNLOAD_URL_MIN: 1,
  DOWNLOAD_URL_MAX: 1000,
  FILE_NAME_MAX: 160,
  MAX_SIZE_BYTES: 107374182400,
  SHA256_REGEX: /^([a-fA-F0-9]{64})?$/,
  CATEGORIES: ['apps', 'tools', 'builds'] as const,
} as const;

export const CATEGORY_LABELS: Record<ReleaseCategory, string> = {
  apps: 'Apps',
  tools: 'Tools & Utilities',
  builds: 'Game Builds',
};

export interface CoverPreset {
  id: string;
  label: string;
  url: string;
}

export const LOGO_IMAGE = '/src/assets/images/logo_gamers_paradise_1796807589535.jpg';
export const HERO_BANNER_IMAGE =
  '/api/thumb?url=' +
  encodeURIComponent(
    'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/3240220/library_hero.jpg'
  );

export const FLUENT_COVER_PRESETS: CoverPreset[] = [
  {
    id: 'project_lightning',
    label: 'Project Lightning Official',
    url: '/assets/releases/project_lightning_logo.png',
  },
  {
    id: 'luatools',
    label: 'LuaTools Official',
    url: '/assets/releases/luatools_official.png',
  },
  {
    id: 'fifa_11',
    label: 'FIFA 11 Official Cover',
    url: '/assets/releases/fifa_11_official.jpg',
  },
  {
    id: 'frontier_art',
    label: 'RDR2 Official Key Art',
    url: 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg',
  },
];

export const STARTER_SHOWCASE_RELEASES: Omit<ReleaseItem, 'id' | 'authorUid' | 'createdAt' | 'updatedAt'>[] = [
  {
    title: 'LuaTools — Steam & PC Scripting Suite',
    category: 'apps',
    summary:
      'Essential Windows 64-bit desktop app for managing Lua game manifests, script hooks, and clean library extensions with fast one-click verification.',
    version: 'v3.2.0',
    targetOs: 'Windows 10 / 11 (64-bit)',
    coverImageUrl: '/assets/releases/luatools_official.png',
    deliveryType: 'url',
    downloadUrl: 'https://github.com/madoiscool/LuaTools',
    fileName: 'LuaTools-Win64-Setup.zip',
    fileSizeBytes: 24641536,
    sha256: '',
    featured: true,
  },
  {
    title: 'Project Lightning — PC Game Launcher & Helper',
    category: 'apps',
    summary:
      'Lightweight x64 Windows companion app designed for quick game config switching, launch parameter presets, and instant library shortcuts.',
    version: 'v1.5.4',
    targetOs: 'Windows 10 / 11 (64-bit)',
    coverImageUrl: '/assets/releases/project_lightning_logo.png',
    deliveryType: 'url',
    downloadUrl: 'https://github.com/LightnigFast/Project-Lightning',
    fileName: 'ProjectLightning-x64.zip',
    fileSizeBytes: 38797312,
    sha256: '',
    featured: false,
  },
  {
    title: 'DirectX 12 Frame Pacing & Latency Toolkit',
    category: 'tools',
    summary:
      'Lightweight Windows 10/11 64-bit utility for capping frame delivery, tuning shader cache directories, and diagnosing frame-time spikes across DirectX 12 and Vulkan titles.',
    version: 'v2.4.0',
    targetOs: 'Windows 10 / 11 (64-bit)',
    coverImageUrl: '/src/assets/images/cover_perf_utility_1796805025615.jpg',
    deliveryType: 'url',
    downloadUrl: 'https://github.com',
    fileName: 'DX12-FramePacer-x64.zip',
    fileSizeBytes: 18454937,
    sha256: '',
    featured: false,
  },
  {
    title: 'Orbital Hangar — Tech Demo Build',
    category: 'builds',
    summary:
      'Playable 64-bit Windows exploration prototype showcasing volumetric skylight rendering, DLSS/FSR upscaling toggles, and raw mouse input.',
    version: 'b0.8.4',
    targetOs: 'Windows 11 (64-bit)',
    coverImageUrl: '/src/assets/images/cover_indie_build_1796805026172.jpg',
    deliveryType: 'url',
    downloadUrl: 'https://github.com',
    fileName: 'OrbitalHangar-Win64-b084.zip',
    fileSizeBytes: 428867584,
    sha256: '',
    featured: false,
  },
];

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'External Link';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value >= 10 || unitIndex === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[unitIndex]}`;
}

export function formatReleaseDate(ts?: Timestamp | null): string {
  if (!ts) return 'Just now';
  try {
    return ts.toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export function validateReleaseForm(values: ReleaseFormValues): string | null {
  const title = values.title.trim();
  if (title.length < BLUEPRINT_LIMITS.TITLE_MIN || title.length > BLUEPRINT_LIMITS.TITLE_MAX) {
    return `Title must be between ${BLUEPRINT_LIMITS.TITLE_MIN} and ${BLUEPRINT_LIMITS.TITLE_MAX} characters.`;
  }

  const summary = values.summary.trim();
  if (summary.length < BLUEPRINT_LIMITS.SUMMARY_MIN || summary.length > BLUEPRINT_LIMITS.SUMMARY_MAX) {
    return `Description must be between ${BLUEPRINT_LIMITS.SUMMARY_MIN} and ${BLUEPRINT_LIMITS.SUMMARY_MAX} characters.`;
  }

  const version = values.version.trim();
  if (
    version.length < BLUEPRINT_LIMITS.VERSION_MIN ||
    version.length > BLUEPRINT_LIMITS.VERSION_MAX ||
    !BLUEPRINT_LIMITS.VERSION_REGEX.test(version)
  ) {
    return 'Version must use letters, numbers, dots, hyphens, underscores, or + (max 32 chars).';
  }

  const targetOs = values.targetOs.trim();
  if (targetOs.length < BLUEPRINT_LIMITS.TARGET_OS_MIN || targetOs.length > BLUEPRINT_LIMITS.TARGET_OS_MAX) {
    return `Target OS must be between ${BLUEPRINT_LIMITS.TARGET_OS_MIN} and ${BLUEPRINT_LIMITS.TARGET_OS_MAX} characters.`;
  }

  const downloadUrl = values.downloadUrl.trim();
  if (
    downloadUrl.length < BLUEPRINT_LIMITS.DOWNLOAD_URL_MIN ||
    downloadUrl.length > BLUEPRINT_LIMITS.DOWNLOAD_URL_MAX
  ) {
    return 'Provide a valid uploaded file or HTTPS download URL.';
  }

  const isLocalApiFile = /^\/api\/files\/[a-zA-Z0-9_-]+$/.test(downloadUrl);
  const isHttpsUrl = downloadUrl.startsWith('https://');
  if (!isLocalApiFile && !isHttpsUrl) {
    return 'External download links must begin with https:// (or upload a file directly).';
  }

  const sha = values.sha256.trim();
  if (sha && !BLUEPRINT_LIMITS.SHA256_REGEX.test(sha)) {
    return 'SHA-256 checksum must be exactly 64 hexadecimal characters (or left blank).';
  }

  const cover = values.coverImageUrl.trim();
  const isFirestoreCover = /^\/gp-cover\/[a-zA-Z0-9_-]+$/.test(cover);
  const isUploadedCover = /^\/api\/media\/[a-zA-Z0-9_-]+$/.test(cover);
  const isProxiedThumb = cover.startsWith('/api/thumb?url=https%3A%2F%2F');
  const isPresetAsset =
    cover.startsWith('/src/assets/images/') || cover.startsWith('/assets/');
  if (
    cover &&
    (cover.length > BLUEPRINT_LIMITS.COVER_URL_MAX ||
      (!cover.startsWith('https://') &&
        !isFirestoreCover &&
        !isUploadedCover &&
        !isProxiedThumb &&
        !isPresetAsset))
  ) {
    return 'Cover image must be uploaded from your PC, use an https:// URL, or pick a built-in preset.';
  }

  return null;
}
