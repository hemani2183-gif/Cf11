import type { StudioGame } from './studioGames';

export type CurrencyCode = 'INR' | 'USD' | 'EUR';

export const CURRENCY_META: Record<
  CurrencyCode,
  { code: CurrencyCode; symbol: string; label: string; steamCc: 'in' | 'us' | 'de'; usdRate: number }
> = {
  INR: { code: 'INR', symbol: '₹', label: 'INR (₹)', steamCc: 'in', usdRate: 85 },
  USD: { code: 'USD', symbol: '$', label: 'USD ($)', steamCc: 'us', usdRate: 1 },
  EUR: { code: 'EUR', symbol: '€', label: 'EUR (€)', steamCc: 'de', usdRate: 0.92 },
};

export function formatUsdInCurrency(usdAmount: number, currency: CurrencyCode): string {
  if (!Number.isFinite(usdAmount)) return '';
  if (usdAmount <= 0.01) return 'Free';
  const meta = CURRENCY_META[currency];
  const converted = usdAmount * meta.usdRate;
  if (currency === 'INR') {
    return `₹${Math.round(converted).toLocaleString('en-IN')}`;
  }
  return `${meta.symbol}${converted.toFixed(2)}`;
}

export function formatFallbackStorePrice(rawPrice: string, currency: CurrencyCode): string {
  const trimmed = String(rawPrice || '').trim();
  if (!trimmed || currency === 'INR') return trimmed;
  if (/^free/i.test(trimmed) || /tba|ps & xbox|store/i.test(trimmed)) return trimmed;
  const rupeeMatch = trimmed.match(/₹\s*([0-9,]+(?:\.[0-9]+)?)/);
  if (!rupeeMatch) return trimmed;
  const inrVal = Number(rupeeMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(inrVal) || inrVal <= 0) return trimmed;
  const usdApprox = inrVal / 85;
  if (currency === 'USD') {
    return `~$${Math.max(1.99, Math.round(usdApprox * 100) / 100).toFixed(2)}`;
  }
  const eurApprox = usdApprox * 0.92;
  return `~€${Math.max(1.99, Math.round(eurApprox * 100) / 100).toFixed(2)}`;
}

export type SubscriptionService =
  | 'PC Game Pass'
  | 'EA Play'
  | 'Prime Gaming'
  | 'Ubisoft+'
  | 'Epic Free Now';

export interface SubscriptionMatch {
  service: SubscriptionService;
  note: string;
}

const GAME_PASS_PATTERNS: RegExp[] = [
  /forza horizon [56]/i,
  /starfield/i,
  /halo/i,
  /sea of thieves/i,
  /doom eternal|doom: the dark ages|doom \(2016\)/i,
  /s\.t\.a\.l\.k\.e\.r\. 2|stalker 2/i,
  /indiana jones and the great circle/i,
  /oblivion remastered/i,
  /clair obscur|expedition 33/i,
  /flight simulator/i,
  /age of empires/i,
  /flight sim/i,
  /persona 3 reload/i,
  /lies of p/i,
  /hellblade/i,
  /call of duty.*black ops 6|modern warfare iii/i,
  /fallout 4|skyrim/i,
  /avowed/i,
  /ninja gaiden 2 black/i,
];

const EA_PLAY_PATTERNS: RegExp[] = [
  /jedi:\s*(survivor|fallen order)/i,
  /it takes two/i,
  /mass effect legendary/i,
  /titanfall 2/i,
  /battlefield (2042|v|1)/i,
  /dead space/i,
  /need for speed/i,
  /ea sports fc 2[456]/i,
  /f1 24/i,
];

const UBISOFT_PLUS_PATTERNS: RegExp[] = [
  /assassin'?s creed (shadows|mirage|valhalla|odyssey|origins)/i,
  /watch dogs/i,
  /the crew motorfest/i,
  /rainbow six siege/i,
  /far cry [56]/i,
  /star wars outlaws/i,
];

const PRIME_GAMING_PATTERNS: RegExp[] = [
  /mafia:\s*definitive/i,
  /bioshock infinite/i,
  /tomb raider|shadow of the tomb raider/i,
  /dishonored/i,
  /mad max/i,
  /middle-earth:\s*shadow of/i,
];

export function getGameSubscriptions(
  game: Pick<StudioGame, 'title' | 'steamAppId'>,
  liveEpicFreeTitles: string[] = []
): SubscriptionMatch[] {
  const title = game.title || '';
  const matches: SubscriptionMatch[] = [];

  if (
    liveEpicFreeTitles.some((freeTitle) => {
      const a = freeTitle.toLowerCase().trim();
      const b = title.toLowerCase().trim();
      return a.length >= 4 && (b.includes(a) || a.includes(b));
    })
  ) {
    matches.push({
      service: 'Epic Free Now',
      note: 'Currently free to claim on Epic Games Store',
    });
  }

  if (GAME_PASS_PATTERNS.some((rx) => rx.test(title))) {
    matches.push({
      service: 'PC Game Pass',
      note: 'Included in PC Game Pass catalog',
    });
  }

  if (EA_PLAY_PATTERNS.some((rx) => rx.test(title))) {
    matches.push({
      service: 'EA Play',
      note: 'Included with EA Play & PC Game Pass Ultimate',
    });
  }

  if (UBISOFT_PLUS_PATTERNS.some((rx) => rx.test(title))) {
    matches.push({
      service: 'Ubisoft+',
      note: 'Included in Ubisoft+ Premium',
    });
  }

  if (PRIME_GAMING_PATTERNS.some((rx) => rx.test(title))) {
    matches.push({
      service: 'Prime Gaming',
      note: 'Frequently claimable via Amazon Prime Gaming',
    });
  }

  return matches.slice(0, 2);
}

export interface RedFlagWarning {
  id: string;
  label: string;
  detail: string;
  severity: 'high' | 'medium';
}

export function getGameRedFlags(
  game: Pick<StudioGame, 'title' | 'category' | 'tags' | 'summary'>,
  studioId?: string,
  extraCategories: string[] = []
): RedFlagWarning[] {
  const haystack = `${game.title} ${game.category} ${game.tags.join(' ')} ${game.summary} ${extraCategories.join(' ')}`.toLowerCase();
  const flags: RedFlagWarning[] = [];

  // Mandatory third-party launchers
  if (
    studioId === 'rockstar' ||
    /grand theft auto|red dead redemption|max payne 3|l\.a\. noire|bully/i.test(game.title)
  ) {
    flags.push({
      id: 'rockstar-launcher',
      label: 'Rockstar Launcher Required',
      detail: 'Even when bought on Steam or Epic, requires installing & signing into Rockstar Games Launcher.',
      severity: 'medium',
    });
  } else if (
    studioId === 'ea' ||
    /ea sports|jedi:|battlefield|titanfall|it takes two|split fiction|need for speed|mass effect/i.test(game.title)
  ) {
    flags.push({
      id: 'ea-app',
      label: 'EA App Launcher Required',
      detail: 'Steam launch chains through the background EA App client & EA account link.',
      severity: 'medium',
    });
  } else if (
    studioId === 'ubisoft' ||
    /assassin'?s creed|watch dogs|far cry|rainbow six|for honor|the crew/i.test(game.title)
  ) {
    flags.push({
      id: 'ubisoft-connect',
      label: 'Ubisoft Connect Required',
      detail: 'Requires Ubisoft Connect account linking and background overlay client.',
      severity: 'medium',
    });
  }

  // Always-online DRM / live service requirement
  if (
    /counter-strike|dota 2|rainbow six|battlefield 2042|helldivers|sea of thieves|for honor|diablo iv|path of exile|destiny 2|warframe|valorant|the crew motorfest|ea sports fc/i.test(
      game.title
    ) ||
    (/multiplayer|live service|online co-op only/i.test(haystack) && !/single-player/i.test(haystack))
  ) {
    flags.push({
      id: 'always-online',
      label: 'Always-Online Connection',
      detail: 'Active internet connection & live servers required even for solo sessions.',
      severity: 'high',
    });
  }

  // Kernel-level anti-cheat
  if (/ea sports fc|battlefield 2042|rainbow six|helldivers 2|gta online|grand theft auto v enhanced|elden ring|fortnite|valorant/i.test(haystack)) {
    flags.push({
      id: 'kernel-anticheat',
      label: 'Kernel Anti-Cheat (Multiplayer)',
      detail: 'Multiplayer modes install BattlEye, EAC, Vanguard, or EA Javelin anti-cheat driver.',
      severity: 'medium',
    });
  }

  // Denuvo Anti-Tamper on known heavy PC releases
  if (
    /monster hunter wilds|black myth:\s*wukong|hogwarts legacy|persona 3 reload|jedi:\s*survivor|street fighter 6|ea sports fc|dragon'?s dogma 2|sonic/i.test(
      game.title
    )
  ) {
    flags.push({
      id: 'denuvo',
      label: 'Denuvo Anti-Tamper DRM',
      detail: 'Requires periodic online activation checks and adds slight CPU/load-time overhead.',
      severity: 'medium',
    });
  }

  // Shader compilation stutter warning (UE4/UE5 heavy PC ports)
  if (
    /jedi:\s*survivor|hogwarts legacy|silent hill 2|s\.t\.a\.l\.k\.e\.r\. 2|black myth:\s*wukong|final fantasy vii rebirth|oblivion remastered|tekken 8|elden ring|star wars outlaws/i.test(
      game.title
    )
  ) {
    flags.push({
      id: 'shader-stutter',
      label: 'Shader Pre-Compilation Wait / Stutter Risk',
      detail: 'Wait for initial shader compilation on first boot and install on an NVMe SSD to minimize traversal stutter.',
      severity: 'high',
    });
  }

  return flags.slice(0, 4);
}

export type TimeToBeatBucket = 'all' | 'under-10h' | 'endless-coop' | 'podcast-friendly' | 'epic-40h';

export interface GameTimeMoodProfile {
  hoursLabel: string;
  buckets: Exclude<TimeToBeatBucket, 'all'>[];
}

export function getGameTimeAndMood(game: Pick<StudioGame, 'title' | 'category' | 'tags' | 'summary'>): GameTimeMoodProfile {
  const text = `${game.title} ${game.category} ${game.tags.join(' ')} ${game.summary}`.toLowerCase();
  const buckets: Exclude<TimeToBeatBucket, 'all'>[] = [];
  let hoursLabel = '18–30 hrs';

  const isShort =
    /portal|left 4 dead|resident evil [23478]|village|max payne|titanfall 2|metal gear solid|mafia:\s*definitive|doom|hellblade|silent hill|uncharted|miles morales|mirror'?s edge|little nightmares|it takes two|split fiction|inside|stray/.test(
      text
    );
  const isEndlessCoop =
    /co-op|coop|multiplayer|online|helldivers|sea of thieves|monster hunter|counter-strike|dota|left 4 dead|borderlands|gta online|battlefield|rainbow six|payday|deep rock|path of exile|warhammer/.test(
      text
    );
  const isPodcastFriendly =
    /forza|horizon|fc 2[4567]|fifa|f1|racing|simulation|builder|lego|euro truck|flight simulator|civilization|cities|vampire survivors|hades|roguelike|powerwash|mad max|grind|sports/.test(
      text
    );
  const isEpic =
    /elden ring|witcher 3|red dead redemption 2|cyberpunk 2077|baldur'?s gate|skyrim|starfield|persona|final fantasy|assassin'?s creed|hogwarts|kingdom come|dragon'?s dogma|wukong|ghost of tsushima/.test(
      text
    );

  if (isShort) {
    buckets.push('under-10h');
    hoursLabel = '6–12 hrs';
  }
  if (isEndlessCoop) {
    buckets.push('endless-coop');
    if (!isShort) hoursLabel = 'Endless Co-op';
  }
  if (isPodcastFriendly) {
    buckets.push('podcast-friendly');
    if (hoursLabel === '18–30 hrs') hoursLabel = 'Drop-in / Podcast';
  }
  if (isEpic) {
    buckets.push('epic-40h');
    hoursLabel = '45–100+ hrs';
  }

  return { hoursLabel, buckets };
}

export interface FpsSettingRow {
  setting: string;
  recommended: string;
  fpsGain: string;
  visualCost: string;
}

export interface OptimizedSettingsSheet {
  summary: string;
  rows: FpsSettingRow[];
}

export function getBestFpsSettingsCheatsheet(
  game: Pick<StudioGame, 'id' | 'title' | 'category' | 'tags'>
): OptimizedSettingsSheet {
  const title = game.title.toLowerCase();

  if (/gta\s*v|grand theft auto v/.test(title)) {
    return {
      summary: 'Los Santos Ray-Traced Optimized Profile — +35% FPS with near-Ultra fidelity.',
      rows: [
        { setting: 'Grass Quality', recommended: 'High (Drop from Ultra)', fpsGain: '+22% FPS', visualCost: 'Minimal in city' },
        { setting: 'Extended Distance Scaling', recommended: '30%–50% Max', fpsGain: '+15% FPS', visualCost: 'Negligible' },
        { setting: 'RT Reflections / MSAA', recommended: 'High RT + DLSS/FSR Quality', fpsGain: '+28% FPS', visualCost: 'Cleaner edges' },
      ],
    };
  }

  if (/red dead redemption 2|rdr2/.test(title)) {
    return {
      summary: 'Hardware Unboxed Frontier Preset — huge GPU boost without hurting lighting.',
      rows: [
        { setting: 'Volumetrics Quality (Near/Far)', recommended: 'Medium', fpsGain: '+24% FPS', visualCost: 'Barely noticeable' },
        { setting: 'Water Physics Quality', recommended: '2 / 4 Bars (Medium)', fpsGain: '+16% FPS', visualCost: 'Zero near rivers' },
        { setting: 'Tree Tessellation', recommended: 'Off', fpsGain: '+12% FPS', visualCost: 'Very minor bark depth' },
      ],
    };
  }

  if (/cyberpunk/.test(title)) {
    return {
      summary: 'Night City Optimized Preset — smooth 1440p/1080p frame times.',
      rows: [
        { setting: 'Volumetric Fog Resolution', recommended: 'Medium (from Ultra)', fpsGain: '+18% FPS', visualCost: 'Nearly identical' },
        { setting: 'Screen Space Reflections', recommended: 'High (skip Psycho)', fpsGain: '+22% FPS', visualCost: 'Minor puddle shimmer' },
        { setting: 'Cascaded Shadows Resolution', recommended: 'Medium', fpsGain: '+10% FPS', visualCost: 'Hard to spot' },
      ],
    };
  }

  if (/black myth|wukong/.test(title)) {
    return {
      summary: 'UE5 Mythic Optimization — cut Lumen & Shadow costs dramatically.',
      rows: [
        { setting: 'Shadow Quality & Global Illum', recommended: 'Medium / High (not Cinematic)', fpsGain: '+28% FPS', visualCost: 'Minimal contrast diff' },
        { setting: 'Hair & Foliage Quality', recommended: 'High', fpsGain: '+14% FPS', visualCost: 'Imperceptible in combat' },
        { setting: 'Super Resolution + Frame Gen', recommended: 'DLSS/FSR 65% + FG', fpsGain: '+45% FPS', visualCost: 'Crisp image' },
      ],
    };
  }

  if (/forza horizon/.test(title)) {
    return {
      summary: 'High-Speed Horizon Preset — lock steady frametimes at 100+ FPS.',
      rows: [
        { setting: 'MSAA & Reflection Quality', recommended: '2x MSAA / High Reflections', fpsGain: '+20% FPS', visualCost: 'Zero at 180 mph' },
        { setting: 'Environment Geometry & SSAA', recommended: 'High (avoid Extreme)', fpsGain: '+16% FPS', visualCost: 'Negligible' },
        { setting: 'Deformable Terrain Quality', recommended: 'High', fpsGain: '+8% FPS', visualCost: 'Minimal' },
      ],
    };
  }

  if (/elden ring/.test(title)) {
    return {
      summary: 'Lands Between Frame-Pacing Tweaks — eliminate heavy open-world dips.',
      rows: [
        { setting: 'Ray Tracing', recommended: 'Off (PC)', fpsGain: '+35% FPS', visualCost: 'Much steadier 60 FPS' },
        { setting: 'Volumetric & Shadow Quality', recommended: 'High (from Maximum)', fpsGain: '+14% FPS', visualCost: 'Almost identical' },
        { setting: 'Grass & Effects Quality', recommended: 'High', fpsGain: '+10% FPS', visualCost: 'Minor boss particle diff' },
      ],
    };
  }

  if (/fc 27|fc 26|fc 25|ea sports fc/.test(title)) {
    return {
      summary: 'Competitive Pitch Lock — stop replay & corner-kick framerate stutters.',
      rows: [
        { setting: 'Strand-Based Hair', recommended: 'Off', fpsGain: '+18% FPS', visualCost: 'Only visible in close-ups' },
        { setting: 'Crowd & Grass Detail', recommended: 'Medium / High', fpsGain: '+14% FPS', visualCost: 'Clean pitch clarity' },
        { setting: 'Dynamic Resolution Scaling', recommended: 'Off + Locked Refresh', fpsGain: '+25% Pacing', visualCost: 'Sharpest ball tracking' },
      ],
    };
  }

  if (/monster hunter wilds|ghost of tsushima|god of war|hogwarts|resident evil|007/.test(title)) {
    return {
      summary: 'AAA Frame-Rate Sweet Spot — reclaim ~30% FPS with Optimized High settings.',
      rows: [
        { setting: 'Volumetric Lighting / Fog', recommended: 'Medium', fpsGain: '+18% FPS', visualCost: 'Nearly invisible' },
        { setting: 'Ray-Traced Shadows / Hair', recommended: 'Off or Low', fpsGain: '+24% FPS', visualCost: 'Smoother camera pans' },
        { setting: 'Upscaling (DLSS / FSR / XeSS)', recommended: 'Quality Mode', fpsGain: '+30% FPS', visualCost: 'Matches native sharp' },
      ],
    };
  }

  // Smart fallback cheatsheet for any PC title
  return {
    summary: 'Universal PC High-FPS Preset — drop the 3 heaviest GPU settings first.',
    rows: [
      { setting: 'Volumetric Fog & Clouds', recommended: 'Medium (from Ultra)', fpsGain: '+16–22% FPS', visualCost: 'Minimal atmosphere loss' },
      { setting: 'Shadow Quality & Contact Shadows', recommended: 'High / Medium', fpsGain: '+12–18% FPS', visualCost: 'Soft natural edges' },
      { setting: 'SSAO / Reflections + Upscaler', recommended: 'High + DLSS/FSR Quality', fpsGain: '+25–35% FPS', visualCost: 'Near-native clarity' },
    ],
  };
}

export interface WingetAppUtility {
  id: string;
  wingetId: string;
  name: string;
  category: 'Performance' | 'Launchers' | 'Streaming & Capture' | 'System Essentials';
  description: string;
  defaultChecked: boolean;
}

export const WINGET_ESSENTIALS: WingetAppUtility[] = [
  {
    id: 'afterburner',
    wingetId: 'Guru3D.Afterburner',
    name: 'MSI Afterburner + RTSS',
    category: 'Performance',
    description: 'Live FPS/frametime OSD, GPU undervolting & custom fan curves.',
    defaultChecked: true,
  },
  {
    id: 'fancontrol',
    wingetId: 'Rem0o.FanControl',
    name: 'FanControl',
    category: 'Performance',
    description: 'Lightweight temperature-mixed quiet PC fan curves.',
    defaultChecked: true,
  },
  {
    id: 'playnite',
    wingetId: 'Playnite.Playnite',
    name: 'Playnite Unified Launcher',
    category: 'Launchers',
    description: 'Combines Steam, Epic, GOG, Game Pass & emulators in one library.',
    defaultChecked: true,
  },
  {
    id: 'obs',
    wingetId: 'OBSProject.OBSStudio',
    name: 'OBS Studio',
    category: 'Streaming & Capture',
    description: 'Zero-bloat NVENC/AV1 gameplay recording, replay buffer & streaming.',
    defaultChecked: true,
  },
  {
    id: 'discord',
    wingetId: 'Discord.Discord',
    name: 'Discord',
    category: 'Streaming & Capture',
    description: 'Voice comms, screen share & co-op party overlay.',
    defaultChecked: true,
  },
  {
    id: '7zip',
    wingetId: '7zip.7zip',
    name: '7-Zip',
    category: 'System Essentials',
    description: 'Fast mod & archive extractor (.zip, .7z, .rar) with zero ads.',
    defaultChecked: true,
  },
  {
    id: 'hwinfo',
    wingetId: 'REALiX.HWiNFO',
    name: 'HWiNFO64',
    category: 'Performance',
    description: 'Accurate CPU/GPU hotspot temps, VRAM & wattage telemetry.',
    defaultChecked: false,
  },
  {
    id: 'steam',
    wingetId: 'Valve.Steam',
    name: 'Steam Client',
    category: 'Launchers',
    description: 'Official Valve PC gaming client.',
    defaultChecked: false,
  },
  {
    id: 'epic',
    wingetId: 'EpicGames.EpicGamesLauncher',
    name: 'Epic Games Launcher',
    category: 'Launchers',
    description: 'Weekly free games & Unreal Engine library client.',
    defaultChecked: false,
  },
  {
    id: 'sharex',
    wingetId: 'ShareX.ShareX',
    name: 'ShareX',
    category: 'Streaming & Capture',
    description: 'Instant borderless screenshots & GIF clip capture.',
    defaultChecked: false,
  },
];

export type AccentColorId = 'violet' | 'emerald' | 'rose' | 'amber' | 'cyan';

export const ACCENT_THEMES: Record<
  AccentColorId,
  { id: AccentColorId; label: string; primary: string; secondary: string; glow: string; dotHex: string }
> = {
  violet: {
    id: 'violet',
    label: 'Royal Violet',
    primary: '#7c3aed',
    secondary: '#0ea5e9',
    glow: 'rgba(124, 58, 237, 0.30)',
    dotHex: '#8b5cf6',
  },
  emerald: {
    id: 'emerald',
    label: 'Razer Emerald',
    primary: '#10b981',
    secondary: '#06b6d4',
    glow: 'rgba(16, 185, 129, 0.28)',
    dotHex: '#10b981',
  },
  rose: {
    id: 'rose',
    label: 'Crimson Pulse',
    primary: '#f43f5e',
    secondary: '#fb923c',
    glow: 'rgba(244, 63, 94, 0.28)',
    dotHex: '#f43f5e',
  },
  amber: {
    id: 'amber',
    label: 'Rockstar Amber',
    primary: '#f59e0b',
    secondary: '#ef4444',
    glow: 'rgba(245, 158, 11, 0.28)',
    dotHex: '#f59e0b',
  },
  cyan: {
    id: 'cyan',
    label: 'Cyber Cyan',
    primary: '#06b6d4',
    secondary: '#6366f1',
    glow: 'rgba(6, 182, 212, 0.28)',
    dotHex: '#06b6d4',
  },
};

export function estimateGameSizeGb(
  game: Pick<StudioGame, 'title' | 'year' | 'category' | 'tags'>,
  minSpecs?: Array<{ label: string; value: string }>,
  recSpecs?: Array<{ label: string; value: string }>
): number {
  const rows = [...(recSpecs || []), ...(minSpecs || [])];
  for (const r of rows) {
    if (/storage|hard drive|disk/i.test(`${r.label} ${r.value}`)) {
      const m = r.value.match(/([0-9]{1,3})\s*(gb|gigabytes)/i);
      if (m) return Number(m[1]);
    }
  }
  const t = game.title.toLowerCase();
  if (/red dead redemption 2|rdr2/.test(t)) return 150;
  if (/final fantasy vii rebirth/.test(t)) return 155;
  if (/call of duty/.test(t)) return 145;
  if (/black myth|wukong|starfield|flight simulator/.test(t)) return 130;
  if (/gta v|grand theft auto v|forza horizon 5|forza horizon 6|forza/.test(t)) return 115;
  if (/monster hunter wilds|god of war ragnarok|ghost of tsushima/.test(t)) return 95;
  if (/cyberpunk 2077|elden ring|hogwarts legacy|spider-man|star wars jedi: survivor/.test(t)) return 85;
  if (/the last of us|resident evil 4|silent hill 2|space marine 2/.test(t)) return 70;
  if (/witcher 3|fc 2[4567]|ea sports fc|tekken 8|street fighter 6/.test(t)) return 60;
  if (/doom eternal|counter-strike 2|dota 2/.test(t)) return 55;
  if (/sekiro|max payne 3|metal gear solid v|resident evil [237]|village|it takes two|split fiction/.test(t)) return 32;
  if (/resident evil biohazard|l\.a\. noire|\blego\b|mafia: definitive/.test(t)) return 22;
  if (/left 4 dead 2|bully|portal 2|hollow knight|hades|valorant|stardew|terraria|cuphead|celeste/.test(t)) return 14;
  if (/half-life 2|portal|gta iv|san andreas|vice city/.test(t)) return 12;

  const yMatch = String(game.year || '2022').match(/(19[89][0-9]|20[0-3][0-9])/);
  const y = yMatch ? Number(yMatch[1]) : 2022;
  if (y <= 2012) return 15;
  if (y <= 2016) return 24;
  if (y <= 2020) return 52;
  return 75;
}

export function formatDownloadTime(sizeGb: number, mbps: number): string {
  const safeMbps = Math.max(2, Number(mbps) || 100);
  const totalMinutes = Math.max(1, Math.round((sizeGb * 8192) / safeMbps / 60));
  if (totalMinutes < 60) {
    return `~${totalMinutes}m`;
  }
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins === 0 ? `~${hrs}h` : `~${hrs}h ${mins}m`;
}

export interface UpscalerSupportBadge {
  name: 'DLSS' | 'FSR' | 'XeSS' | 'Frame Gen' | 'Lossless Scaling';
  detail: string;
}

export function getUpscalerSupportTags(
  game: Pick<StudioGame, 'title' | 'year' | 'category' | 'tags'>
): UpscalerSupportBadge[] {
  const t = game.title.toLowerCase();
  const yMatch = String(game.year || '2023').match(/(19[89][0-9]|20[0-3][0-9])/);
  const y = yMatch ? Number(yMatch[1]) : 2023;
  const tags: UpscalerSupportBadge[] = [];

  if (/cyberpunk|wukong|spider-man|ghost of tsushima|god of war ragnarok|forza horizon|witcher 3|gta v enhanced|monster hunter wilds|silent hill 2|starfield|resident evil|fc 2[567]|hogwarts|007|last of us|alan wake|jedi: survivor|final fantasy vii|doom eternal|tekken 8/.test(t) || y >= 2022) {
    tags.push({ name: 'DLSS', detail: 'Native NVIDIA DLSS Super Resolution' });
    tags.push({ name: 'FSR', detail: 'Native AMD FSR 2/3 for GTX, Radeon & Handhelds' });
  } else if (y >= 2019) {
    tags.push({ name: 'FSR', detail: 'AMD FSR 2/3 or Driver RSR Upscaling' });
  }

  if (/cyberpunk|spider-man|ghost of tsushima|god of war ragnarok|wukong|monster hunter wilds|starfield|007|forza horizon|jedi: survivor|hogwarts/.test(t) || y >= 2023) {
    tags.push({ name: 'XeSS', detail: 'Intel XeSS AI Spatial/Temporal Scaling' });
    tags.push({ name: 'Frame Gen', detail: 'DLSS 3 / FSR 3 Frame Generation Supported' });
  }

  tags.push({ name: 'Lossless Scaling', detail: 'Works great with LSFG 2x/3x in Borderless Window' });
  return tags;
}

export interface PriceHistoryAnalysis {
  points: Array<{ month: string; priceUsd: number }>;
  lowestUsd: number;
  currentUsd: number;
  normalUsd: number;
  verdict: 'buy_now' | 'wait_for_sale' | 'free';
  headline: string;
  cadenceNote: string;
}

export function parseCurrencyPriceToUsd(raw: string | undefined): number | null {
  const s = String(raw || '').trim();
  if (!s || /^free/i.test(s) || /tba|ps & xbox|store/i.test(s)) return null;
  const numMatch = s.match(/([0-9][0-9,]*(?:\.[0-9]+)?)/);
  if (!numMatch) return null;
  const n = Number(numMatch[1].replace(/,/g, ''));
  if (!Number.isFinite(n) || n <= 0) return null;
  if (s.includes('₹')) return Math.round((n / 85) * 100) / 100;
  if (s.includes('€')) return Math.round((n / 0.92) * 100) / 100;
  return n;
}

export function getPriceHistoryAndVerdict(
  title: string,
  liveSaleUsd?: number | null,
  liveNormalUsd?: number | null,
  historicalLowUsd?: number | null,
  discountPercent = 0,
  fallbackPriceText?: string
): PriceHistoryAnalysis {
  const fallbackUsd = parseCurrencyPriceToUsd(fallbackPriceText);
  if (/free/i.test(String(fallbackPriceText || '')) || liveSaleUsd === 0) {
    return {
      points: ['Apr', 'Jun', 'Aug', 'Oct', 'Dec', 'Feb', 'Now'].map((month) => ({ month, priceUsd: 0 })),
      lowestUsd: 0,
      currentUsd: 0,
      normalUsd: 0,
      verdict: 'free',
      headline: 'Free to Play / Claim',
      cadenceNote: 'Base game is permanently free on PC storefronts.',
    };
  }

  const baseCurrent = liveSaleUsd && liveSaleUsd > 0 ? liveSaleUsd : fallbackUsd || 39.99;
  const baseNormal = liveNormalUsd && liveNormalUsd > baseCurrent
    ? liveNormalUsd
    : discountPercent > 0 && discountPercent < 95
      ? Math.round((baseCurrent / (1 - discountPercent / 100)) * 100) / 100
      : Math.round(baseCurrent * 1.45 * 100) / 100;

  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) % 10000;
  }

  const estLow = historicalLowUsd && historicalLowUsd > 0
    ? historicalLowUsd
    : Math.max(3.99, Math.round(baseNormal * (0.28 + (hash % 18) / 100) * 100) / 100);

  const low = Math.min(baseCurrent, estLow);
  const mid = Math.round(((baseNormal + low) / 2) * 100) / 100;
  const labels = ['May', 'Jul', 'Sep', 'Oct', 'Nov', 'Jan', 'Mar', 'Now'];
  const curveMultipliers = [1, 0.72, 1, 0.58, 0.42, 0.85, 0.65];

  const points = labels.map((month, idx) => {
    if (idx === labels.length - 1) {
      return { month, priceUsd: Math.round(baseCurrent * 100) / 100 };
    }
    const wave = curveMultipliers[(idx + hash) % curveMultipliers.length];
    const p = idx === 4 ? low : Math.max(low, Math.round(baseNormal * wave * 100) / 100);
    return { month, priceUsd: idx === 2 ? mid : p };
  });

  const isNearLow = discountPercent >= 45 || baseCurrent <= low * 1.15;
  const verdict: 'buy_now' | 'wait_for_sale' = isNearLow ? 'buy_now' : 'wait_for_sale';
  const cadenceWeeks = (hash % 4) + 5;

  return {
    points,
    lowestUsd: Math.round(low * 100) / 100,
    currentUsd: Math.round(baseCurrent * 100) / 100,
    normalUsd: Math.round(baseNormal * 100) / 100,
    verdict,
    headline:
      verdict === 'buy_now'
        ? discountPercent > 0
          ? `Buy Now (${discountPercent}% Off · Near Historical Low)`
          : 'Buy Now — Competitive Storefront Price'
        : 'Wait for Sale (Full Price Window)',
    cadenceNote:
      verdict === 'buy_now'
        ? `Matches typical seasonal low window (~every ${cadenceWeeks}–${cadenceWeeks + 2} weeks).`
        : `Usually drops near historical low every ${cadenceWeeks}–${cadenceWeeks + 3} weeks during Steam Seasonal Sales.`,
  };
}

export interface ModsAndFixesGuide {
  nexusModsUrl: string;
  pcGamingWikiUrl: string;
  steamDbUrl: string;
  savePath: string;
  configPath: string;
  qolFixes: Array<{ title: string; detail: string }>;
}

export function getGameModsAndFixes(
  game: Pick<StudioGame, 'id' | 'title' | 'steamAppId'>,
  studioId?: string
): ModsAndFixesGuide {
  const encodedTitle = encodeURIComponent(game.title);
  const nexusModsUrl = `https://www.nexusmods.com/search/?RH_ModList=nav:true,home:false,type:Game,game_id:0,search_filename:${encodedTitle}`;
  const pcGamingWikiUrl = `https://www.pcgamingwiki.com/w/index.php?search=${encodedTitle}`;
  const steamDbUrl = game.steamAppId
    ? `https://steamdb.info/app/${game.steamAppId}/charts/`
    : `https://steamdb.info/search/?a=app&q=${encodedTitle}`;

  const cleanFolder = game.title.replace(/[™®©:']/g, '').replace(/\s+/g, ' ').trim();
  let savePath = `%USERPROFILE%\\Saved Games\\${cleanFolder}`;
  let configPath = `%LOCALAPPDATA%\\${cleanFolder}\\Saved\\Config\\WindowsNoEditor`;

  if (studioId === 'rockstar' || /grand theft auto|red dead/.test(game.title.toLowerCase())) {
    savePath = `%USERPROFILE%\\Documents\\Rockstar Games\\${cleanFolder}\\Profiles`;
    configPath = `%USERPROFILE%\\Documents\\Rockstar Games\\${cleanFolder}\\Settings\\system.xml`;
  } else if (/cyberpunk|witcher/.test(game.title.toLowerCase())) {
    savePath = `%USERPROFILE%\\Saved Games\\CD Projekt Red\\${cleanFolder}`;
    configPath = `%LOCALAPPDATA%\\CD Projekt Red\\${cleanFolder}\\UserSettings.json`;
  } else if (/elden ring|sekiro|dark souls|armored core/.test(game.title.toLowerCase())) {
    savePath = `%APPDATA%\\${cleanFolder}\\<SteamID64>`;
    configPath = `%APPDATA%\\${cleanFolder}\\GraphicsConfig.xml`;
  } else if (/resident evil|monster hunter/.test(game.title.toLowerCase()) && game.steamAppId) {
    savePath = `%ProgramFiles(x86)%\\Steam\\userdata\\<SteamID3>\\${game.steamAppId}\\remote\\win64_save`;
    configPath = `<GameRoot>\\re_chunk_000.pak / config.ini`;
  }

  return {
    nexusModsUrl,
    pcGamingWikiUrl,
    steamDbUrl,
    savePath,
    configPath,
    qolFixes: [
      {
        title: 'Skip Intro Logos',
        detail: 'Check PCGamingWiki / launch options (-novid or renaming intro .bk2/.webm) for instant boot.',
      },
      {
        title: '21:9 Ultrawide & Custom FOV Fix',
        detail: 'Use Flawless Widescreen or Lyall/Rose HUD-centered hex patches to prevent pillarboxed cutscenes.',
      },
      {
        title: 'Shader Stutter & Async Compute Tweak',
        detail: 'Enable Nvidia Shader Cache Size = 10 GB / Unlimited and install cleanly on an NVMe SSD.',
      },
      {
        title: 'Raw Mouse Input & Borderless VRR',
        detail: 'Toggle Fullscreen Optimizations / DX12 Flip Model for lowest click-to-photon latency.',
      },
    ],
  };
}

export interface TechFeatureItem {
  key: string;
  label: string;
  supported: boolean;
  detail: string;
}

export function getGameTechMatrix(
  game: Pick<StudioGame, 'title' | 'category' | 'tags'>,
  studioId?: string
): TechFeatureItem[] {
  const t = `${game.title} ${game.category} ${game.tags.join(' ')}`.toLowerCase();
  const isPlayStationPort = studioId === 'playstation' || /spider-man|god of war|ghost of tsushima|last of us|returnal|helldivers|ratchet/.test(t);
  const isOlderOrLocked = /elden ring|sekiro|dark souls|bully|l\.a\. noire/.test(t);
  const isAlwaysOnline = /counter-strike|dota 2|helldivers|sea of thieves|battlefield 2042|rainbow six|valorant|fc 2[4567]/.test(t);
  const isSteamDeckOk = !isAlwaysOnline && !/gta online|battlefield|rainbow six|ea sports fc/.test(t);

  return [
    {
      key: 'controller',
      label: isPlayStationPort ? 'Native DualSense + Xbox' : 'Xbox / Steam Input',
      supported: true,
      detail: isPlayStationPort
        ? 'Full USB DualSense haptics & adaptive triggers + Xbox prompts.'
        : 'Native Xbox controller prompts & Steam Input remapping.',
    },
    {
      key: 'ultrawide',
      label: '21:9 Ultrawide',
      supported: !/elden ring|l\.a\. noire|persona/.test(t),
      detail: /elden ring/.test(t) ? 'Requires community patch or Flawless Widescreen.' : 'Native 21:9 gameplay support.',
    },
    {
      key: 'hdr',
      label: 'HDR10',
      supported: !/portal|left 4 dead|half-life|bully|gta iv/.test(t),
      detail: 'Windows 11 AutoHDR or native HDR10 output.',
    },
    {
      key: 'fps',
      label: isOlderOrLocked ? '60 FPS Cap (Moddable)' : 'Uncapped FPS',
      supported: !isOlderOrLocked,
      detail: isOlderOrLocked ? 'Default 60 FPS lock; unlockable via Nexus mod.' : 'Supports 120–240Hz+ monitors.',
    },
    {
      key: 'cloud',
      label: 'Steam Cloud Saves',
      supported: !/bully|gta iv/.test(t),
      detail: 'Automatic cross-PC save synchronization.',
    },
    {
      key: 'offline',
      label: isAlwaysOnline ? 'Online Required' : 'Full Offline Play',
      supported: !isAlwaysOnline,
      detail: isAlwaysOnline ? 'Active internet required.' : 'Play solo offline anytime.',
    },
    {
      key: 'handheld',
      label: isSteamDeckOk ? 'Handheld Verified' : 'Tweak for Handhelds',
      supported: isSteamDeckOk,
      detail: isSteamDeckOk ? 'Runs smoothly on ROG Ally / Legion Go / Steam Deck.' : 'Anti-cheat or launcher limits SteamOS.',
    },
  ];
}

export interface GameEditionTier {
  name: 'Standard Edition' | 'Deluxe / Gold Edition' | 'Ultimate / Complete';
  priceMultiplier: number;
  includesStoryDlc: boolean;
  verdict: string;
  extras: string[];
}

export function getGameEditionsComparison(
  game: Pick<StudioGame, 'title'>
): GameEditionTier[] {
  const t = game.title.toLowerCase();
  const hasBigStoryDlc = /cyberpunk|witcher 3|elden ring|red dead|resident evil|monster hunter|assassin|spider-man|starfield|borderlands|hogwarts/.test(t);

  return [
    {
      name: 'Standard Edition',
      priceMultiplier: 1,
      includesStoryDlc: false,
      verdict: 'Best Value Base Buy',
      extras: ['Complete base PC campaign & modes', 'All free post-launch optimization patches'],
    },
    {
      name: 'Deluxe / Gold Edition',
      priceMultiplier: 1.32,
      includesStoryDlc: hasBigStoryDlc,
      verdict: hasBigStoryDlc ? 'Worth It on Sale' : 'Skip Unless Cheap',
      extras: hasBigStoryDlc
        ? ['Includes Season Pass / Story Expansion', 'Digital artbook & bonus gear pack']
        : ['Cosmetic outfits & early-unlock skins only', 'Soundtrack & digital mini-artbook (No Story DLC)'],
    },
    {
      name: 'Ultimate / Complete',
      priceMultiplier: 1.55,
      includesStoryDlc: hasBigStoryDlc,
      verdict: hasBigStoryDlc ? 'All-In Collection' : 'Collectors / Cosmetics Only',
      extras: hasBigStoryDlc
        ? ['Base game + Major Story DLC(s)', 'All deluxe weapon skins & soundtrack']
        : ['All cosmetic bundles & virtual currency packs', 'Zero extra story missions vs Standard'],
    },
  ];
}

export interface MultiplayerCrossplayInfo {
  isMultiplayer: boolean;
  badges: Array<'Online Co-op' | 'PC + PS5' | 'PC + Xbox' | 'LAN / Split-Screen' | 'Solo Focused'>;
  maxPlayers: string;
}

export function getMultiplayerCrossplayInfo(
  game: Pick<StudioGame, 'title' | 'category' | 'tags' | 'summary'>
): MultiplayerCrossplayInfo {
  const text = `${game.title} ${game.category} ${game.tags.join(' ')} ${game.summary}`.toLowerCase();
  const isCoop = /co-op|coop|multiplayer|online|helldivers|sea of thieves|monster hunter|it takes two|split fiction|left 4 dead|borderlands|gta v|red dead|fc 2[4567]|forza horizon|elden ring|tekken 8|street fighter 6|warhammer/.test(
    text
  );
  if (!isCoop) {
    return { isMultiplayer: false, badges: ['Solo Focused'], maxPlayers: 'Single-Player' };
  }

  const badges: MultiplayerCrossplayInfo['badges'] = ['Online Co-op'];
  if (/helldivers|monster hunter|street fighter|tekken|forza|fc 2[4567]|sea of thieves|it takes two|split fiction|battlefield|space marine/.test(text)) {
    badges.push('PC + PS5', 'PC + Xbox');
  } else if (/forza|halo|sea of thieves|starfield/.test(text)) {
    badges.push('PC + Xbox');
  }
  if (/it takes two|split fiction|tekken|street fighter|lego|left 4 dead|borderlands/.test(text)) {
    badges.push('LAN / Split-Screen');
  }
  const maxPlayers = /it takes two|split fiction/.test(text)
    ? '2-Player Co-op'
    : /helldivers|left 4 dead|monster hunter/.test(text)
      ? '4-Player Squad'
      : 'Squad / Lobby';
  return { isMultiplayer: true, badges, maxPlayers };
}

export interface SafeWindowsTweak {
  id: string;
  label: string;
  benefit: string;
  risk: 'Zero Risk' | 'Reversible';
  applyCmd: string;
  revertCmd: string;
}

export const SAFE_WINDOWS_TWEAKS: SafeWindowsTweak[] = [
  {
    id: 'mouse-accel',
    label: 'Disable Mouse Acceleration (1:1 Raw Aim)',
    benefit: 'Turns off Windows "Enhance pointer precision" for crisp muscle-memory FPS aim.',
    risk: 'Zero Risk',
    applyCmd: `Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name "MouseSpeed" -Value "0"; Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name "MouseThreshold1" -Value "0"; Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name "MouseThreshold2" -Value "0"`,
    revertCmd: `Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name "MouseSpeed" -Value "1"; Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name "MouseThreshold1" -Value "6"; Set-ItemProperty -Path "HKCU:\\Control Panel\\Mouse" -Name "MouseThreshold2" -Value "10"`,
  },
  {
    id: 'game-mode',
    label: 'Enable Windows Game Mode',
    benefit: 'Pauses background Windows Update restarts & prioritizes GPU threads while playing.',
    risk: 'Zero Risk',
    applyCmd: `New-Item -Path "HKCU:\\Software\\Microsoft\\GameBar" -Force | Out-Null; Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name "AllowAutoGameMode" -Value 1 -Type DWord`,
    revertCmd: `Set-ItemProperty -Path "HKCU:\\Software\\Microsoft\\GameBar" -Name "AllowAutoGameMode" -Value 0 -Type DWord`,
  },
  {
    id: 'power-plan',
    label: 'Activate High Performance Power Plan',
    benefit: 'Stops aggressive CPU C-state downclocking during open-world traversal.',
    risk: 'Reversible',
    applyCmd: `powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c`,
    revertCmd: `powercfg /setactive 381b4222-f694-41f0-9685-ff5bb260df2e`,
  },
  {
    id: 'gamebar-dvr',
    label: 'Disable Background Game DVR Capture',
    benefit: 'Saves 3–6% VRAM & CPU overhead when using OBS / ShadowPlay instead of Xbox DVR.',
    risk: 'Zero Risk',
    applyCmd: `New-Item -Path "HKCU:\\System\\GameConfigStore" -Force | Out-Null; Set-ItemProperty -Path "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -Value 0 -Type DWord`,
    revertCmd: `Set-ItemProperty -Path "HKCU:\\System\\GameConfigStore" -Name "GameDVR_Enabled" -Value 1 -Type DWord`,
  },
  {
    id: 'hw-gpu-sched',
    label: 'Enable Hardware-Accelerated GPU Scheduling (HAGS)',
    benefit: 'Required on Windows 11 for DLSS 3 / FSR 3 Frame Generation & lower render queue latency.',
    risk: 'Reversible',
    applyCmd: `Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" -Name "HwSchMode" -Value 2 -Type DWord`,
    revertCmd: `Set-ItemProperty -Path "HKLM:\\SYSTEM\\CurrentControlSet\\Control\\GraphicsDrivers" -Name "HwSchMode" -Value 1 -Type DWord`,
  },
];

export interface SensitivityGameDef {
  id: string;
  name: string;
  yawPerCount: number;
}

export const SENSITIVITY_GAMES: SensitivityGameDef[] = [
  { id: 'cs2', name: 'Counter-Strike 2', yawPerCount: 0.022 },
  { id: 'valorant', name: 'Valorant', yawPerCount: 0.07 },
  { id: 'apex', name: 'Apex Legends', yawPerCount: 0.022 },
  { id: 'warzone', name: 'Call of Duty: Warzone', yawPerCount: 0.0066 },
  { id: 'overwatch2', name: 'Overwatch 2', yawPerCount: 0.0066 },
];

export interface ModVisualPreset {
  id: string;
  name: string;
  category: 'Frame Gen' | 'Visual Clarity' | 'Mod Manager';
  tagline: string;
  recommendedSettings: string[];
  officialUrl: string;
}

export const MOD_VISUAL_PRESETS: ModVisualPreset[] = [
  {
    id: 'lossless-scaling',
    name: 'Lossless Scaling (LSFG 3.0)',
    category: 'Frame Gen',
    tagline: 'Adds smooth 2x–3x Frame Generation & LS1 sharpening to any 60-FPS locked PC game.',
    recommendedSettings: [
      'Lock game at half monitor refresh (e.g., 60 FPS for 120Hz)',
      'Type: LSFG 3.0 · Mode: X2 Fixed · Flow Scale: 75% (1080p) / 65% (1440p)',
      'Sync Mode: Default · Max Frame Latency: 3',
    ],
    officialUrl: 'https://store.steampowered.com/app/993090/Lossless_Scaling/',
  },
  {
    id: 'reshade-cas',
    name: 'ReShade Filmic CAS + FakeHDR',
    category: 'Visual Clarity',
    tagline: 'Fixes blurry TAA & washed-out black levels in Unreal Engine 4/5 games with <2% GPU cost.',
    recommendedSettings: [
      'AMD FidelityX Contrast Adaptive Sharpening (CAS) · 0.45 Intensity',
      'Levels.fx (Black Point 6 / White Point 248) for deeper contrast',
      'Deband.fx Low to clean dark sky banding',
    ],
    officialUrl: 'https://reshade.me/',
  },
  {
    id: 'mod-organizer-2',
    name: 'Mod Organizer 2 Clean Virtual Root',
    category: 'Mod Manager',
    tagline: 'Keeps Skyrim, Fallout, Cyberpunk & Witcher base directories 100% untouched.',
    recommendedSettings: [
      'Create Portable Instance per game on your fastest NVMe drive',
      'Enable Archive Invalidation & LOOT Auto-Sort before launch',
      'Back up modlist.txt directly alongside save files',
    ],
    officialUrl: 'https://www.modorganizer.org/',
  },
];
