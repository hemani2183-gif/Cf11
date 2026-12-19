import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { STUDIO_LIBRARY } from '../data/studioGames';
import type { ReleaseCategory } from '../types/release';

const coverMemoryCache = new Map<string, string>();
const coverInFlight = new Map<string, Promise<string | null>>();
const liveOfficialCache = new Map<string, string | null>();
const liveOfficialInFlight = new Map<string, Promise<string | null>>();

export function getCategoryLocalCover(category: ReleaseCategory): string {
  if (category === 'tools') return '/src/assets/images/cover_perf_utility_1796805025615.jpg';
  if (category === 'builds') return '/src/assets/images/cover_indie_build_1796805026172.jpg';
  return '/src/assets/images/cover_mod_pack_1796805023736.jpg';
}

function normalizeLookupText(input: string): string {
  return (input || '')
    .toLowerCase()
    .replace(/[—–-].*$/, '')
    .replace(/\b(win64|x64|64-bit|setup|installer|portable|repack|pc|app|build|v\d+(\.\d+)*)\b/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isGenericPlaceholderCoverUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  return trimmed.startsWith('/src/assets/images/cover_');
}

export function resolveStaticOfficialAppCover(title: string): string | null {
  const lower = (title || '').toLowerCase();
  const norm = normalizeLookupText(title);

  // Exact official Windows PC apps & classics
  if (lower.includes('project lightning') || norm === 'lightning') {
    return '/assets/releases/project_lightning_logo.png';
  }
  if (lower.includes('luatools') || lower.includes('lua tools') || /\blua\b/.test(norm)) {
    return '/assets/releases/luatools_official.png';
  }
  if (/\bfifa\s*11\b/.test(lower) || /\bfifa\s*soccer\s*11\b/.test(lower)) {
    return '/assets/releases/fifa_11_official.jpg';
  }

  // Match against our 160+ curated AAA PC games library (e.g. GTA V, FC 26, FIFA 16, RDR2, etc.)
  if (norm.length >= 3) {
    for (const studio of STUDIO_LIBRARY) {
      for (const game of studio.games) {
        const gNorm = game.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        if (gNorm === norm || (norm.length >= 5 && (gNorm.includes(norm) || norm.includes(gNorm)))) {
          if (game.coverImage) return game.coverImage;
        }
      }
    }
  }

  return null;
}

export function resolveReleaseFallbackImage(title: string, category: ReleaseCategory): string {
  return resolveStaticOfficialAppCover(title) || getCategoryLocalCover(category);
}

export async function fetchLiveOfficialCover(
  title: string,
  downloadUrl?: string
): Promise<string | null> {
  const staticMatch = resolveStaticOfficialAppCover(title);
  if (staticMatch) return staticMatch;

  const key = `${normalizeLookupText(title)}||${(downloadUrl || '').trim().toLowerCase()}`;
  if (!key || key === '||') return null;

  if (liveOfficialCache.has(key)) {
    return liveOfficialCache.get(key) ?? null;
  }

  const inflight = liveOfficialInFlight.get(key);
  if (inflight) return inflight;

  const task = (async () => {
    try {
      const params = new URLSearchParams();
      if (title.trim()) params.set('title', title.trim());
      if (downloadUrl?.trim()) params.set('downloadUrl', downloadUrl.trim());
      const res = await fetch(`/api/resolve-app-cover?${params.toString()}`);
      if (!res.ok) {
        liveOfficialCache.set(key, null);
        return null;
      }
      const data = (await res.json()) as { coverUrl?: string | null };
      const url = typeof data.coverUrl === 'string' && data.coverUrl.trim() ? data.coverUrl.trim() : null;
      liveOfficialCache.set(key, url);
      return url;
    } catch {
      return null;
    } finally {
      liveOfficialInFlight.delete(key);
    }
  })();

  liveOfficialInFlight.set(key, task);
  return task;
}

export async function getReleaseCoverDataUrl(coverId: string): Promise<string | null> {
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(coverId)) return null;

  const cached = coverMemoryCache.get(coverId);
  if (cached) return cached;

  const existingPromise = coverInFlight.get(coverId);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const snap = await getDoc(doc(db, 'releaseCovers', coverId));
      if (!snap.exists()) return null;
      const dataUrl = String(snap.data()?.dataUrl || '');
      if (dataUrl.startsWith('data:image/')) {
        coverMemoryCache.set(coverId, dataUrl);
        return dataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      coverInFlight.delete(coverId);
    }
  })();

  coverInFlight.set(coverId, task);
  return task;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode selected image file.'));
    };
    img.src = objectUrl;
  });
}

function encodeCanvasUnderLimit(
  img: HTMLImageElement,
  maxBytesLength: number
): { dataUrl: string; mimeType: 'image/webp' | 'image/jpeg'; width: number; height: number } {
  const naturalW = Math.max(1, img.naturalWidth || 720);
  const naturalH = Math.max(1, img.naturalHeight || 405);

  const dimensionSteps = [720, 600, 480, 360];
  const qualitySteps = [0.84, 0.74, 0.62, 0.5];

  for (const maxWidth of dimensionSteps) {
    const scale = Math.min(1, maxWidth / naturalW, (maxWidth * 0.75) / naturalH);
    const width = Math.max(1, Math.min(1920, Math.round(naturalW * scale)));
    const height = Math.max(1, Math.min(1080, Math.round(naturalH * scale)));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable to optimize image.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    for (const mimeType of ['image/webp', 'image/jpeg'] as const) {
      for (const quality of qualitySteps) {
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const actualMime = dataUrl.startsWith('data:image/webp;')
          ? 'image/webp'
          : dataUrl.startsWith('data:image/jpeg;')
            ? 'image/jpeg'
            : null;
        if (actualMime && dataUrl.length <= maxBytesLength) {
          return { dataUrl, mimeType: actualMime, width, height };
        }
      }
    }
  }

  throw new Error('Image is too complex to fit within cover storage size limits. Try a smaller image.');
}

export async function compressAndUploadCoverToFirestore(
  file: File,
  authorUid: string
): Promise<string> {
  const img = await loadImageElement(file);
  const encoded = encodeCanvasUnderLimit(img, 155000);
  const coverId = `cov_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  try {
    await setDoc(doc(db, 'releaseCovers', coverId), {
      coverId,
      dataUrl: encoded.dataUrl,
      mimeType: encoded.mimeType,
      width: encoded.width,
      height: encoded.height,
      authorUid,
      createdAt: serverTimestamp(),
    });
    coverMemoryCache.set(coverId, encoded.dataUrl);
    return `/gp-cover/${coverId}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `releaseCovers/${coverId}`);
  }
}
