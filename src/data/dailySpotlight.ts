import type { CatalogGameEntry } from '../context/CatalogContext';
import { HERO_SPOTLIGHT_STAGES, steamHeaderUrl, steamHeroUrl, steamLogoUrl, steamPortraitUrl } from './officialCharacters';

export interface DailyHubTrendingItem {
  steamAppId: string;
  title: string;
  heroUrl: string;
  portraitUrl: string;
  headerUrl: string;
  logoUrl: string;
  priceLabel: string;
  discountPercent: number;
  peakPlayers: number;
  genres: string[];
  shortDescription: string;
}

export interface DailyDiscountRadarItem {
  steamAppId: string;
  title: string;
  salePrice: string;
  originalPrice: string;
  discountPercent: number;
  headerUrl: string;
  storeUrl: string;
  genres: string[];
  source: 'steam-specials' | 'catalog-radar';
}

export interface DailyHubSyncMeta {
  lastUpdatedAt: string;
  nextScheduledAt: string;
  syncDateKey: string;
  autoDailyEnabled: boolean;
}

export interface DailyHubPayload {
  spotlightTrending: DailyHubTrendingItem[];
  discountRadar: DailyDiscountRadarItem[];
  syncMeta: DailyHubSyncMeta;
}

export interface GameAdaptivePalette {
  primary: string;
  secondary: string;
  glow: string;
  label: string;
}

export interface DailySpotlightSlot {
  id: string;
  steamAppId: string;
  gameId: string;
  studioId: string;
  gameTitle: string;
  subtitleTag: string;
  heroUrl: string;
  portraitUrl: string;
  headerUrl: string;
  logoUrl: string;
  hasOfficialLogo: boolean;
  palette: GameAdaptivePalette;
  sourceLabel: string;
  priceLabel?: string;
  discountPercent?: number;
  peakPlayers?: number;
}

export function getGameAdaptivePalette(title: string, hintText = ''): GameAdaptivePalette {
  const s = `${title} ${hintText}`.toLowerCase();

  if (/forza|horizon|f1|need for speed|wrc|crew/.test(s)) {
    return {
      primary: '#F43F5E',
      secondary: '#8B5CF6',
      glow: 'rgba(244, 63, 94, 0.36)',
      label: 'Horizon Sakura Glow',
    };
  }
  if (/fc\s?2|fifa|football|madden|nba|sports/.test(s)) {
    return {
      primary: '#10B981',
      secondary: '#0EA5E9',
      glow: 'rgba(16, 185, 129, 0.34)',
      label: 'Stadium Pitch Glow',
    };
  }
  if (/cyberpunk|2077|deus ex|ghostrunner|quantum/.test(s)) {
    return {
      primary: '#EAB308',
      secondary: '#A855F7',
      glow: 'rgba(234, 179, 8, 0.32)',
      label: 'Night City Voltage',
    };
  }
  if (/red dead|gta|grand theft|mad max|mafia/.test(s)) {
    return {
      primary: '#F59E0B',
      secondary: '#EF4444',
      glow: 'rgba(245, 158, 11, 0.34)',
      label: 'Frontier Amber Dusk',
    };
  }
  if (/007|james bond|hitman|metal gear|counter-strike|call of duty|battlefield|space marine/.test(s)) {
    return {
      primary: '#3B82F6',
      secondary: '#E11D48',
      glow: 'rgba(59, 130, 246, 0.34)',
      label: 'Tactical Spectre Steel',
    };
  }
  if (/resident evil|silent hill|doom|outlast|dying light|dead space/.test(s)) {
    return {
      primary: '#DC2626',
      secondary: '#9333EA',
      glow: 'rgba(220, 38, 38, 0.36)',
      label: 'Biohazard Crimson',
    };
  }
  if (/god of war|ghost of tsushima|spider-man|last of us|uncharted|playstation/.test(s)) {
    return {
      primary: '#0EA5E9',
      secondary: '#6366F1',
      glow: 'rgba(14, 165, 233, 0.35)',
      label: 'Frost & Cobalt',
    };
  }
  if (/elden ring|black myth|wukong|witcher|hogwarts|final fantasy|monster hunter|sekiro|lego/.test(s)) {
    return {
      primary: '#D97706',
      secondary: '#7C3AED',
      glow: 'rgba(217, 119, 6, 0.34)',
      label: 'Mythic Gold & Violet',
    };
  }

  return {
    primary: '#7C3AED',
    secondary: '#0EA5E9',
    glow: 'rgba(124, 58, 237, 0.34)',
    label: 'Obsidian Violet',
  };
}

const DAILY_ROTATING_FLAGSHIPS = [
  { gameId: 'gta5', studioId: 'rockstar', subtitle: 'Los Santos Ray-Traced Edition' },
  { gameId: 'ea-fc-27', studioId: 'ea', subtitle: 'FC 27 Official Cover Release', hasOfficialLogo: false },
  { gameId: 'forza-horizon-6', studioId: 'xbox', subtitle: 'Horizon Japan Open World', hasOfficialLogo: false },
  { gameId: '007-first-light', studioId: 'ioi-action', subtitle: 'IO Interactive James Bond Origin' },
  { gameId: 'black-myth-wukong', studioId: 'ioi-action', subtitle: 'Mythic Action RPG Phenomenon' },
  { gameId: 'rdr2', studioId: 'rockstar', subtitle: 'Arthur Morgan · Frontier Epic' },
  { gameId: 'cp2077', studioId: 'cdpr', subtitle: 'Night City Path-Traced Showcase' },
  { gameId: 'gow-ragnarok', studioId: 'playstation', subtitle: 'Norse Saga Complete on PC' },
  { gameId: 're4-remake', studioId: 'capcom', subtitle: 'Leon S. Kennedy · RE Engine' },
  { gameId: 'ghost-tsushima', studioId: 'playstation', subtitle: 'Jin Sakai · Director’s Cut' },
  { gameId: 'elden-ring', studioId: 'bandai-namco', subtitle: 'Game of the Year Open-World RPG' },
  { gameId: 'hogwarts-legacy', studioId: 'warner-lego', subtitle: '1800s Wizarding World RPG' },
  { gameId: 'mad-max', studioId: 'warner-lego', subtitle: 'Wasteland Vehicular Combat' },
  { gameId: 'lego-star-wars-the-skywalker-saga', studioId: 'warner-lego', subtitle: 'All 9 Skywalker Films in LEGO' },
  { gameId: 'mh-wilds', studioId: 'capcom', subtitle: 'Forbidden Lands Co-op Hunt' },
  { gameId: 'ff7-rebirth', studioId: 'square-enix', subtitle: 'Cloud & Party · PC Edition' },
];

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function buildDailySpotlightSlots(
  allEntries: CatalogGameEntry[],
  trending: DailyHubTrendingItem[],
  syncDateKey: string
): DailySpotlightSlot[] {
  const entryByAppId = new Map<string, CatalogGameEntry>();
  const entryByGameId = new Map<string, CatalogGameEntry>();
  for (const entry of allEntries) {
    entryByGameId.set(entry.game.id, entry);
    if (entry.game.steamAppId) {
      entryByAppId.set(entry.game.steamAppId, entry);
    }
  }

  const slots: DailySpotlightSlot[] = [];
  const usedAppIds = new Set<string>();

  // 1. Always preserve flagship headline arrivals rotated smartly by day
  const seed = hashDateKey(syncDateKey || new Date().toISOString().slice(0, 10));
  const rotatedFlagships = [...DAILY_ROTATING_FLAGSHIPS];
  const shift = seed % rotatedFlagships.length;
  const orderedFlagships = [
    ...rotatedFlagships.slice(shift),
    ...rotatedFlagships.slice(0, shift),
  ];

  // Keep up to 4 live Steam Top Sellers / Trending AAA games first, rotated daily so the spotlight changes every day
  const orderedTrending =
    trending.length > 1
      ? (() => {
          const trendShift = seed % trending.length;
          return [...trending.slice(trendShift), ...trending.slice(0, trendShift)];
        })()
      : trending;

  for (const item of orderedTrending) {
    if (slots.length >= 4) break;
    if (!item.steamAppId || usedAppIds.has(item.steamAppId)) continue;
    usedAppIds.add(item.steamAppId);

    const matched = entryByAppId.get(item.steamAppId);
    const palette = getGameAdaptivePalette(item.title, item.genres.join(' '));
    const isSpecial = item.discountPercent > 0;

    slots.push({
      id: `live-${item.steamAppId}`,
      steamAppId: item.steamAppId,
      gameId: matched?.game.id || `steam-${item.steamAppId}`,
      studioId: matched?.studio.id || 'community-verified',
      gameTitle: matched?.game.title || item.title,
      subtitleTag: isSpecial
        ? `Trending Today · -${item.discountPercent}% Steam Deal`
        : item.peakPlayers > 0
          ? `${item.peakPlayers.toLocaleString()} Peak Players Today`
          : 'Live Steam Popular AAA',
      heroUrl: item.heroUrl,
      portraitUrl: item.portraitUrl,
      headerUrl: item.headerUrl,
      logoUrl: item.logoUrl,
      hasOfficialLogo: true,
      palette,
      sourceLabel: isSpecial ? 'Steam Daily Deal' : 'Live Steam Chart',
      priceLabel: item.priceLabel,
      discountPercent: item.discountPercent,
      peakPlayers: item.peakPlayers,
    });
  }

  // 2. Fill remaining slots up to 8 with today's deterministic AAA rotation
  for (const flag of orderedFlagships) {
    if (slots.length >= 8) break;
    const entry = entryByGameId.get(flag.gameId);
    if (!entry || !entry.game.steamAppId) continue;
    const appId = entry.game.steamAppId;
    if (usedAppIds.has(appId)) continue;
    usedAppIds.add(appId);

    // Preserve special verified hero URLs for FC 27 & Forza Horizon 6
    const fallbackHeroStage = HERO_SPOTLIGHT_STAGES.find((h) => h.steamAppId === appId);
    const palette = getGameAdaptivePalette(entry.game.title, `${entry.game.category} ${entry.game.tags.join(' ')}`);

    slots.push({
      id: `daily-${entry.game.id}`,
      steamAppId: appId,
      gameId: entry.game.id,
      studioId: entry.studio.id,
      gameTitle: entry.game.title,
      subtitleTag: flag.subtitle,
      heroUrl: fallbackHeroStage?.heroUrl || steamHeroUrl(appId),
      portraitUrl: fallbackHeroStage?.portraitUrl || steamPortraitUrl(appId),
      headerUrl: fallbackHeroStage?.headerUrl || entry.game.coverImage || steamHeaderUrl(appId),
      logoUrl: fallbackHeroStage?.logoUrl || steamLogoUrl(appId),
      hasOfficialLogo: flag.hasOfficialLogo ?? true,
      palette,
      sourceLabel: 'Daily AAA Rotation',
      priceLabel: entry.game.links[0]?.price,
    });
  }

  // Fallback safeguard if catalog hasn't finished hydrating
  if (slots.length < 8) {
    for (const h of HERO_SPOTLIGHT_STAGES) {
      if (slots.length >= 8) break;
      if (usedAppIds.has(h.steamAppId)) continue;
      usedAppIds.add(h.steamAppId);
      slots.push({
        id: h.id,
        steamAppId: h.steamAppId,
        gameId: h.gameId,
        studioId: h.studioId,
        gameTitle: h.gameTitle,
        subtitleTag: `Featuring ${h.characterName}`,
        heroUrl: h.heroUrl,
        portraitUrl: h.portraitUrl,
        headerUrl: h.headerUrl || steamHeaderUrl(h.steamAppId),
        logoUrl: h.logoUrl,
        hasOfficialLogo: h.hasOfficialLogo ?? true,
        palette: getGameAdaptivePalette(h.gameTitle, h.characterName),
        sourceLabel: 'Featured AAA',
      });
    }
  }

  return slots.slice(0, 8);
}

export interface UpcomingAaaCountdown {
  id: string;
  title: string;
  studioId: string;
  gameId: string;
  targetIsoDate: string;
  windowLabel: string;
  platformNote: string;
  summary: string;
  coverUrl: string;
  accentHex: string;
}

export const UPCOMING_AAA_COUNTDOWNS: UpcomingAaaCountdown[] = [
  {
    id: 'cd-lego-batman-legacy',
    title: 'LEGO Batman: Legacy of the Dark Knight',
    studioId: 'warner-lego',
    gameId: 'lego-batman-legacy-of-the-dark-knight',
    targetIsoDate: '2026-12-28T17:00:00Z',
    windowLabel: 'Dec 28, 2026 · Winter Drop',
    platformNote: 'PC (Steam x64) · Consoles',
    summary: 'TT Games & Warner Bros.’ next-generation LEGO Dark Knight action adventure across Gotham.',
    coverUrl: steamHeaderUrl('2215200'),
    accentHex: '#F59E0B',
  },
  {
    id: 'cd-007-first-light',
    title: '007 First Light — PC Master Edition',
    studioId: 'ioi-action',
    gameId: '007-first-light',
    targetIsoDate: '2027-03-18T16:00:00Z',
    windowLabel: 'Mar 18, 2027 · Spring Update',
    platformNote: 'PC · Steam · PlayStation · Xbox',
    summary: 'IO Interactive’s espionage origin thriller featuring new MI6 dossiers, ray-traced missions, and sandbox targets.',
    coverUrl: steamHeaderUrl('3768760'),
    accentHex: '#3B82F6',
  },
  {
    id: 'cd-fh6-japan',
    title: 'Forza Horizon 6 — Tokyo Midnight Pack',
    studioId: 'xbox',
    gameId: 'forza-horizon-6',
    targetIsoDate: '2027-05-14T15:00:00Z',
    windowLabel: 'May 14, 2027 · Horizon Japan',
    platformNote: 'PC (Steam) · Xbox · Game Pass',
    summary: 'Expanded touge mountain passes, Wangan midnight expressways, and JDM flagship showcase cars.',
    coverUrl: `/api/thumb?url=${encodeURIComponent(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2483190/4b9a052f98890bffe6af6ae6b60eab8e382a49b5/header_alt_assets_7.jpg?t=1796963323'
    )}`,
    accentHex: '#EC4899',
  },
  {
    id: 'cd-fc27-season',
    title: 'EA SPORTS FC 27 — World Finals Showcase',
    studioId: 'ea',
    gameId: 'ea-fc-27',
    targetIsoDate: '2027-07-09T14:00:00Z',
    windowLabel: 'Jul 9, 2027 · Championship Drop',
    platformNote: 'PC (Steam & EA App) · Consoles',
    summary: 'Mid-season HyperMotion football expansion with The Grounds tournaments and full Ultimate Team legends.',
    coverUrl: `/api/thumb?url=${encodeURIComponent(
      'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/4080220/ff6a3779f1ca83aae8ad3878454f6c11008ea24d/header.jpg?t=1796407205'
    )}`,
    accentHex: '#10B981',
  },
  {
    id: 'cd-gta6',
    title: 'Grand Theft Auto VI — PC Enhanced Window',
    studioId: 'rockstar',
    gameId: 'gta6',
    targetIsoDate: '2027-11-19T00:00:00Z',
    windowLabel: 'Nov 19, 2027 · PC Window Est.',
    platformNote: 'PC x64 Anticipated · PS5 & Xbox Live',
    summary: 'Return to Leonida and Vice City with unlocked PC framerates, path tracing, and Rockstar’s massive open world.',
    coverUrl: '/assets/aistudio/image_94092f6f.png',
    accentHex: '#F43F5E',
  },
];

