import type { StudioEntry, StudioGame } from '../data/studioGames';

export type AvatarFrameId =
  | 'player-one'
  | 'rig-tinkerer'
  | 'backlog-slayer'
  | 'hardware-guru'
  | 'goty-hunter';

export const ALLOWED_FRAME_IDS: readonly AvatarFrameId[] = [
  'player-one',
  'rig-tinkerer',
  'backlog-slayer',
  'hardware-guru',
  'goty-hunter',
];

export function isValidAvatarFrameId(value: unknown): value is AvatarFrameId {
  return typeof value === 'string' && (ALLOWED_FRAME_IDS as readonly string[]).includes(value);
}

export interface RankFrameSpec {
  id: AvatarFrameId;
  rankTitle: string;
  frameLabel: string;
  minXp: number;
  description: string;
  swatchGradient: string;
  badgeColorClass: string;
  ringCssClass: string;
}

export const RANK_FRAMES: readonly RankFrameSpec[] = [
  {
    id: 'player-one',
    rankTitle: 'Player One',
    frameLabel: 'Crisp Glass',
    minXp: 0,
    description: 'Clean default frame for every new challenger.',
    swatchGradient: 'linear-gradient(135deg, #cbd5e1, #64748b)',
    badgeColorClass: 'text-slate-600 dark:text-slate-300',
    ringCssClass: 'gp-frame-player-one',
  },
  {
    id: 'rig-tinkerer',
    rankTitle: 'Rig Tinkerer',
    frameLabel: 'Cool Cyan Glass',
    minXp: 100,
    description: 'Precision cyan frame for frame-rate optimizers.',
    swatchGradient: 'linear-gradient(135deg, #67e8f9, #06b6d4, #0284c7)',
    badgeColorClass: 'text-cyan-700 dark:text-cyan-300',
    ringCssClass: 'gp-frame-rig-tinkerer',
  },
  {
    id: 'backlog-slayer',
    rankTitle: 'Backlog Slayer',
    frameLabel: 'Electric Violet',
    minXp: 250,
    description: 'Vibrant violet glow for disciplined game finishers.',
    swatchGradient: 'linear-gradient(135deg, #e879f9, #8b5cf6, #6d28d9)',
    badgeColorClass: 'text-violet-700 dark:text-violet-300',
    ringCssClass: 'gp-frame-backlog-slayer',
  },
  {
    id: 'hardware-guru',
    rankTitle: 'Hardware Guru',
    frameLabel: 'Emerald Telemetry',
    minXp: 500,
    description: 'Emerald telemetry ring for trusted community critics.',
    swatchGradient: 'linear-gradient(135deg, #6ee7b7, #10b981, #047857)',
    badgeColorClass: 'text-emerald-700 dark:text-emerald-300',
    ringCssClass: 'gp-frame-hardware-guru',
  },
  {
    id: 'goty-hunter',
    rankTitle: 'GOTY Hunter',
    frameLabel: 'Metallic Gold',
    minXp: 1000,
    description: 'Animated championship gold halo for elite curators.',
    swatchGradient: 'linear-gradient(135deg, #fff3b0, #ffd700, #f59e0b, #b45309)',
    badgeColorClass: 'gp-gold-text',
    ringCssClass: 'gp-frame-goty-hunter',
  },
];

export function getFrameSpec(frameId?: string | null): RankFrameSpec {
  return RANK_FRAMES.find((f) => f.id === frameId) || RANK_FRAMES[0];
}

export interface XpBreakdown {
  reviewsCount: number;
  helpfulVotesCount: number;
  dailySolvedCount: number;
  dailyStreak: number;
  playedGamesCount: number;
  reviewsXp: number;
  helpfulVotesXp: number;
  dailyXp: number;
  streakBonusXp: number;
  playedXp: number;
  totalXp: number;
  currentRank: RankFrameSpec;
  nextRank: RankFrameSpec | null;
  progressPercent: number;
}

export function calculateGamerXp(params: {
  reviewsCount: number;
  helpfulVotesCount: number;
  dailySolvedCount: number;
  dailyStreak: number;
  playedGamesCount: number;
}): XpBreakdown {
  const reviewsCount = Math.max(0, Math.floor(params.reviewsCount || 0));
  const helpfulVotesCount = Math.max(0, Math.floor(params.helpfulVotesCount || 0));
  const dailySolvedCount = Math.max(0, Math.floor(params.dailySolvedCount || 0));
  const dailyStreak = Math.max(0, Math.floor(params.dailyStreak || 0));
  const playedGamesCount = Math.max(0, Math.floor(params.playedGamesCount || 0));

  const reviewsXp = reviewsCount * 50;
  const helpfulVotesXp = helpfulVotesCount * 15;
  const dailyXp = dailySolvedCount * 20;
  // +10 XP bonus per 3-day streak milestone achieved
  const streakMilestones = Math.floor(dailyStreak / 3);
  const streakBonusXp = streakMilestones * 10;
  const playedXp = playedGamesCount * 10;
  const totalXp = reviewsXp + helpfulVotesXp + dailyXp + streakBonusXp + playedXp;

  let currentRank = RANK_FRAMES[0];
  let nextRank: RankFrameSpec | null = null;
  for (let i = 0; i < RANK_FRAMES.length; i += 1) {
    if (totalXp >= RANK_FRAMES[i].minXp) {
      currentRank = RANK_FRAMES[i];
      nextRank = RANK_FRAMES[i + 1] || null;
    }
  }

  let progressPercent = 100;
  if (nextRank) {
    const span = Math.max(1, nextRank.minXp - currentRank.minXp);
    progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((totalXp - currentRank.minXp) / span) * 100))
    );
  }

  return {
    reviewsCount,
    helpfulVotesCount,
    dailySolvedCount,
    dailyStreak,
    playedGamesCount,
    reviewsXp,
    helpfulVotesXp,
    dailyXp,
    streakBonusXp,
    playedXp,
    totalXp,
    currentRank,
    nextRank,
    progressPercent,
  };
}

export function isFrameUnlocked(frameId: AvatarFrameId, totalXp: number): boolean {
  const spec = getFrameSpec(frameId);
  return totalXp >= spec.minXp;
}

// --- Deterministic Daily "Guess the Game" Puzzle ---

export const DAILY_MAX_ATTEMPTS = 5;
export const DAILY_ZOOM_STEPS = [4.0, 2.8, 2.0, 1.4, 1.0] as const;

export function getDateKeyFromDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(): string {
  return getDateKeyFromDate(new Date());
}

export function getYesterdayDateKey(todayKey?: string): string {
  if (todayKey && /^\d{4}-\d{2}-\d{2}$/.test(todayKey)) {
    const [y, m, d] = todayKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - 1);
    return getDateKeyFromDate(dt);
  }
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  return getDateKeyFromDate(dt);
}

export function hashDateSeed(seedStr: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getDailyPuzzlePool(
  entries: Array<{ game: StudioGame; studio: StudioEntry }>
): Array<{ game: StudioGame; studio: StudioEntry }> {
  return entries
    .filter(
      (e) =>
        Boolean(e.game.steamAppId && /^\d+$/.test(e.game.steamAppId)) &&
        e.game.title.length >= 2
    )
    .sort((a, b) => a.game.id.localeCompare(b.game.id));
}

export function pickDailyPuzzleGame(
  entries: Array<{ game: StudioGame; studio: StudioEntry }>,
  dateKey: string = getTodayDateKey()
): { game: StudioGame; studio: StudioEntry; index: number; focalOrigin: string } | null {
  const pool = getDailyPuzzlePool(entries);
  if (pool.length === 0) return null;
  const h = hashDateSeed(`gp-daily-${dateKey}`);
  const idx = h % pool.length;
  const picked = pool[idx];

  // Deterministic interesting focal region inside the key art (avoiding extreme empty edges)
  const ox = 28 + ((h >>> 4) % 45); // 28%..72%
  const oy = 24 + ((h >>> 11) % 45); // 24%..68%
  return {
    game: picked.game,
    studio: picked.studio,
    index: idx,
    focalOrigin: `${ox}% ${oy}%`,
  };
}

export function getProxiedSteamScreenshotUrl(steamAppId: string): string {
  const raw = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamAppId}/library_hero.jpg`;
  return `/api/thumb?url=${encodeURIComponent(raw)}`;
}

export function getProxiedSteamHeaderUrl(steamAppId: string): string {
  const raw = `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${steamAppId}/header.jpg`;
  return `/api/thumb?url=${encodeURIComponent(raw)}`;
}

export interface DailyPuzzleClue {
  step: number;
  label: string;
  value: string;
}

export function getDailyPuzzleClues(
  game: StudioGame,
  studio: StudioEntry
): DailyPuzzleClue[] {
  const topTags = game.tags.slice(0, 2).join(', ') || game.category;
  const positiveText = game.reviewFallback || 'Positive on Steam';
  return [
    {
      step: 1,
      label: 'Genre & Category',
      value: game.category,
    },
    {
      step: 2,
      label: 'Release Year & Platform',
      value: `${game.year || game.releaseDateFallback} · PC (Windows / Steam)`,
    },
    {
      step: 3,
      label: 'Developer / Studio',
      value: studio.name,
    },
    {
      step: 4,
      label: 'Top Tags & Steam Sentiment',
      value: `${topTags} · ${positiveText}`,
    },
  ];
}

export interface DailyGuessEntry {
  kind: 'guess' | 'skip';
  label: string;
  gameId?: string;
  correct: boolean;
}

export interface DailyPuzzleState {
  dateKey: string;
  guesses: DailyGuessEntry[];
  status: 'playing' | 'won' | 'lost';
}

export interface DailyLocalStats {
  streak: number;
  solvedCount: number;
  lastDailyDate: string;
}

const DAILY_STATE_KEY = 'gp_daily_puzzle_state_v1';
const DAILY_STATS_KEY = 'gp_daily_puzzle_stats_v1';

export function readDailyPuzzleState(dateKey: string = getTodayDateKey()): DailyPuzzleState {
  if (typeof window === 'undefined') {
    return { dateKey, guesses: [], status: 'playing' };
  }
  try {
    const raw = window.localStorage.getItem(DAILY_STATE_KEY);
    if (!raw) return { dateKey, guesses: [], status: 'playing' };
    const parsed = JSON.parse(raw) as Partial<DailyPuzzleState>;
    if (parsed.dateKey !== dateKey || !Array.isArray(parsed.guesses)) {
      return { dateKey, guesses: [], status: 'playing' };
    }
    const status =
      parsed.status === 'won' || parsed.status === 'lost' ? parsed.status : 'playing';
    return {
      dateKey,
      guesses: parsed.guesses.slice(0, DAILY_MAX_ATTEMPTS),
      status,
    };
  } catch {
    return { dateKey, guesses: [], status: 'playing' };
  }
}

export function writeDailyPuzzleState(state: DailyPuzzleState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function readDailyLocalStats(): DailyLocalStats {
  if (typeof window === 'undefined') {
    return { streak: 0, solvedCount: 0, lastDailyDate: '' };
  }
  try {
    const raw = window.localStorage.getItem(DAILY_STATS_KEY);
    if (!raw) return { streak: 0, solvedCount: 0, lastDailyDate: '' };
    const parsed = JSON.parse(raw) as Partial<DailyLocalStats>;
    return {
      streak: typeof parsed.streak === 'number' && parsed.streak >= 0 ? Math.floor(parsed.streak) : 0,
      solvedCount:
        typeof parsed.solvedCount === 'number' && parsed.solvedCount >= 0
          ? Math.floor(parsed.solvedCount)
          : 0,
      lastDailyDate: typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : '',
    };
  } catch {
    return { streak: 0, solvedCount: 0, lastDailyDate: '' };
  }
}

export function writeDailyLocalStats(stats: DailyLocalStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DAILY_STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore quota issues
  }
}

export function buildDailyShareText(
  state: DailyPuzzleState,
  streak: number
): string {
  const squares: string[] = [];
  for (let i = 0; i < DAILY_MAX_ATTEMPTS; i += 1) {
    const g = state.guesses[i];
    if (!g) {
      squares.push('⬜');
    } else if (g.correct) {
      squares.push('🟩');
    } else if (g.kind === 'skip') {
      squares.push('🟨');
    } else {
      squares.push('🟥');
    }
  }
  const score = state.status === 'won' ? `${state.guesses.length}/${DAILY_MAX_ATTEMPTS}` : `X/${DAILY_MAX_ATTEMPTS}`;
  return `GAMER's PARADISE Daily #${state.dateKey} · ${score} · 🔥 Streak: ${streak}\n${squares.join('')}`;
}

// --- Seeded Fallback Weekly Versus Showdowns ---

export interface PollOption {
  label: string;
  subtitle: string;
  imageUrl: string;
}

export interface CommunityPollItem {
  id: string;
  title: string;
  optionA: PollOption;
  optionB: PollOption;
  active: boolean;
  closesAtMs: number;
  isSeededFallback?: boolean;
  seedVotesA?: number;
  seedVotesB?: number;
}

export const SEEDED_WEEKLY_POLLS: readonly CommunityPollItem[] = [
  {
    id: 'goty-clash-elden-vs-bg3',
    title: 'Greatest Modern RPG Masterpiece?',
    optionA: {
      label: 'Elden Ring',
      subtitle: 'FromSoftware · GOTY 2022',
      imageUrl: getProxiedSteamHeaderUrl('1245620'),
    },
    optionB: {
      label: "Baldur's Gate 3",
      subtitle: 'Larian Studios · GOTY 2023',
      imageUrl: getProxiedSteamHeaderUrl('1086940'),
    },
    active: true,
    closesAtMs: Date.now() + 5 * 86400 * 1000,
    isSeededFallback: true,
    seedVotesA: 142,
    seedVotesB: 158,
  },
  {
    id: 'open-world-rdr2-vs-witcher3',
    title: 'All-Time Open-World Story King?',
    optionA: {
      label: 'Red Dead Redemption 2',
      subtitle: 'Rockstar Games · 2018',
      imageUrl: getProxiedSteamHeaderUrl('1174180'),
    },
    optionB: {
      label: 'The Witcher 3: Wild Hunt',
      subtitle: 'CD PROJEKT RED · GOTY 2015',
      imageUrl: getProxiedSteamHeaderUrl('292030'),
    },
    active: true,
    closesAtMs: Date.now() + 7 * 86400 * 1000,
    isSeededFallback: true,
    seedVotesA: 186,
    seedVotesB: 164,
  },
];
