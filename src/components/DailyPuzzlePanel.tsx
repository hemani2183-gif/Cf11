import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Flame,
  HelpCircle,
  Lock,
  Search,
  SkipForward,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import { copyTextReliable } from '../utils/clipboard';
import { playClickSnap, playSuccessChime } from '../utils/uiAudio';
import {
  DAILY_MAX_ATTEMPTS,
  DAILY_ZOOM_STEPS,
  buildDailyShareText,
  getDailyPuzzleClues,
  getProxiedSteamHeaderUrl,
  getProxiedSteamScreenshotUrl,
  getTodayDateKey,
  pickDailyPuzzleGame,
  readDailyPuzzleState,
  writeDailyPuzzleState,
  type DailyGuessEntry,
  type DailyPuzzleState,
} from '../utils/progression';

interface DailyPuzzlePanelProps {
  onOpenGame: (gameId: string, studioId: string) => void;
}

export const DailyPuzzlePanel: React.FC<DailyPuzzlePanelProps> = ({ onOpenGame }) => {
  const { allEntries } = useCatalog();
  const { dailyStreak, dailySolvedCount, recordDailyPuzzleWin, reducedMotion } = usePreferences();

  const todayKey = useMemo(() => getTodayDateKey(), []);
  const puzzle = useMemo(
    () => pickDailyPuzzleGame(allEntries, todayKey),
    [allEntries, todayKey]
  );

  const [state, setState] = useState<DailyPuzzleState>(() => readDailyPuzzleState(todayKey));
  const [queryText, setQueryText] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [useFallbackArt, setUseFallbackArt] = useState(false);
  const [copiedResult, setCopiedResult] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const inputWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setState(readDailyPuzzleState(todayKey));
    setUseFallbackArt(false);
  }, [todayKey]);

  useEffect(() => {
    writeDailyPuzzleState(state);
  }, [state]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (inputWrapRef.current && !inputWrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const clues = useMemo(
    () => (puzzle ? getDailyPuzzleClues(puzzle.game, puzzle.studio) : []),
    [puzzle]
  );

  const suggestions = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return [];
    const guessedIds = new Set(state.guesses.map((g) => g.gameId).filter(Boolean));
    return allEntries
      .filter((e) => !guessedIds.has(e.game.id) && e.game.title.toLowerCase().includes(q))
      .slice(0, 7);
  }, [allEntries, queryText, state.guesses]);

  if (!puzzle) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/10 p-6 text-center text-sm text-slate-600 dark:text-slate-400">
        Loading today&apos;s mystery screenshot...
      </div>
    );
  }

  const finished = state.status !== 'playing';
  const zoomIndex = Math.min(state.guesses.length, DAILY_ZOOM_STEPS.length - 1);
  const activeScale = finished ? 1.0 : DAILY_ZOOM_STEPS[zoomIndex];
  const unlockedClueCount = finished ? clues.length : Math.min(state.guesses.length, clues.length);
  const attemptsLeft = Math.max(0, DAILY_MAX_ATTEMPTS - state.guesses.length);

  const appId = puzzle.game.steamAppId || '';
  const imageUrl = appId
    ? useFallbackArt
      ? getProxiedSteamHeaderUrl(appId)
      : getProxiedSteamScreenshotUrl(appId)
    : puzzle.game.coverImage || puzzle.game.fallbackImages[0] || '';

  const handleSubmitGuess = (guessedGameId: string, guessedTitle: string) => {
    if (finished) return;
    const isCorrect = guessedGameId === puzzle.game.id;
    const entry: DailyGuessEntry = {
      kind: 'guess',
      label: guessedTitle,
      gameId: guessedGameId,
      correct: isCorrect,
    };
    const nextGuesses = [...state.guesses, entry];
    const nextStatus: DailyPuzzleState['status'] = isCorrect
      ? 'won'
      : nextGuesses.length >= DAILY_MAX_ATTEMPTS
        ? 'lost'
        : 'playing';

    setState({
      dateKey: todayKey,
      guesses: nextGuesses,
      status: nextStatus,
    });
    setQueryText('');
    setDropdownOpen(false);
    setNotice(null);

    if (nextStatus === 'won') {
      recordDailyPuzzleWin(todayKey);
      playSuccessChime();
    } else {
      playClickSnap();
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (finished) return;
    const q = queryText.trim().toLowerCase();
    if (!q) {
      setNotice('Type a game title or select a match from the list.');
      return;
    }
    const exact = allEntries.find((en) => en.game.title.toLowerCase() === q);
    const chosen = exact || suggestions[0];
    if (!chosen) {
      setNotice('No matching catalog title found. Try another name or reveal the next clue.');
      return;
    }
    handleSubmitGuess(chosen.game.id, chosen.game.title);
  };

  const handleSkipClue = () => {
    if (finished) return;
    const entry: DailyGuessEntry = {
      kind: 'skip',
      label: 'Skipped · Clue Revealed',
      correct: false,
    };
    const nextGuesses = [...state.guesses, entry];
    const nextStatus: DailyPuzzleState['status'] =
      nextGuesses.length >= DAILY_MAX_ATTEMPTS ? 'lost' : 'playing';
    setState({
      dateKey: todayKey,
      guesses: nextGuesses,
      status: nextStatus,
    });
    setNotice(null);
    playClickSnap();
  };

  const handleCopyShare = async () => {
    const shareText = buildDailyShareText(state, dailyStreak);
    const ok = await copyTextReliable(shareText);
    if (ok) {
      setCopiedResult(true);
      window.setTimeout(() => setCopiedResult(false), 2200);
    }
  };

  return (
    <div className="animate-panel-pop space-y-5">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Daily Screenshot Challenge · #{todayKey}</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Identify today&apos;s PC game from the zoomed artwork. Every wrong guess zooms out and unlocks a new clue.
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-300 font-bold">
            <Flame className="w-4 h-4 fill-current" />
            Streak: {dailyStreak}
          </span>
          <span className="text-slate-400" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-semibold">
            <Trophy className="w-3.5 h-3.5 text-emerald-500" />
            Solved: {dailySolvedCount}
          </span>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Zoomable Mystery Frame */}
        <div className="lg:col-span-7 space-y-3">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-slate-300/80 dark:border-purple-300/20 bg-[#0D0A16] shadow-xl">
            <img
              src={imageUrl}
              alt={finished ? `${puzzle.game.title} official artwork` : 'Daily mystery game screenshot'}
              referrerPolicy="no-referrer"
              onError={() => {
                if (!useFallbackArt) setUseFallbackArt(true);
              }}
              style={{
                transformOrigin: puzzle.focalOrigin,
                transform: `scale(${activeScale})`,
                transition: reducedMotion
                  ? 'none'
                  : 'transform 650ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              className="w-full h-full object-cover select-none pointer-events-none"
              draggable={false}
            />

            {/* Minimal Bottom-Left Zoom Readout (no spoilers) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-4 py-3 flex items-center justify-between text-xs font-mono tabular-nums text-white">
              <span>
                {finished
                  ? state.status === 'won'
                    ? 'SOLVED · FULL REVEAL'
                    : 'REVEALED · TRY TOMORROW'
                  : `ZOOM ${activeScale.toFixed(1)}×`}
              </span>
              <span>
                {finished
                  ? `${state.guesses.length}/${DAILY_MAX_ATTEMPTS} ATTEMPTS`
                  : `${attemptsLeft} LEFT`}
              </span>
            </div>
          </div>

          {/* 5-Attempt Progress Dots */}
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: DAILY_MAX_ATTEMPTS }).map((_, idx) => {
              const entry = state.guesses[idx];
              let cls = 'bg-slate-200 dark:bg-white/[0.08] border-slate-300/70 dark:border-white/10';
              if (entry) {
                if (entry.correct) {
                  cls = 'bg-emerald-500 border-emerald-400 text-white';
                } else if (entry.kind === 'skip') {
                  cls = 'bg-amber-500/80 border-amber-400 text-white';
                } else {
                  cls = 'bg-rose-500/85 border-rose-400 text-white';
                }
              }
              return (
                <div
                  key={idx}
                  className={`h-2.5 rounded-full border transition-all ${cls}`}
                  aria-label={
                    entry
                      ? `Attempt ${idx + 1}: ${entry.correct ? 'Correct' : entry.kind === 'skip' ? 'Skipped' : 'Incorrect'}`
                      : `Attempt ${idx + 1}: Remaining`
                  }
                />
              );
            })}
          </div>

          {/* Win / Loss Reveal Banner */}
          {finished && (
            <div
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                state.status === 'won'
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-rose-500/35 bg-rose-500/10'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  {state.status === 'won' ? (
                    <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                  )}
                  <span className="truncate">
                    {state.status === 'won'
                      ? `You nailed it in ${state.guesses.length}/${DAILY_MAX_ATTEMPTS}! (+20 XP)`
                      : 'Better luck tomorrow! Today’s game was:'}
                  </span>
                </div>
                <div className="text-base font-display font-extrabold text-slate-900 dark:text-white truncate">
                  {puzzle.game.title}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">
                  {puzzle.studio.name} · {puzzle.game.year} · {puzzle.game.category}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/20 bg-white dark:bg-white/[0.08] hover:bg-slate-100 dark:hover:bg-white/[0.15] px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white transition-colors"
                >
                  {copiedResult ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      Copied Grid!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Result
                    </>
                  )}
                </button>
                <a
                  href={`#game=${encodeURIComponent(puzzle.game.id)}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenGame(puzzle.game.id, puzzle.studio.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-3.5 py-2 text-xs font-semibold text-white transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Game
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Right: Guess Box, Clues & Guess Log */}
        <div className="lg:col-span-5 space-y-4">
          {/* Guess Autocomplete Input */}
          {!finished && (
            <div ref={inputWrapRef} className="relative space-y-2.5">
              <form onSubmit={handleFormSubmit} className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    value={queryText}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      setQueryText(e.target.value);
                      setDropdownOpen(true);
                      if (notice) setNotice(null);
                    }}
                    placeholder="Guess a PC game title..."
                    aria-label="Guess today's mystery game"
                    autoComplete="off"
                    className="w-full rounded-xl border border-slate-300 dark:border-purple-300/25 bg-white dark:bg-[#191528] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition-colors shrink-0"
                >
                  Guess
                </button>
              </form>

              {dropdownOpen && suggestions.length > 0 && (
                <ul
                  role="listbox"
                  className="absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-purple-300/25 bg-white dark:bg-[#1A1629] shadow-2xl divide-y divide-slate-100 dark:divide-white/[0.06]"
                >
                  {suggestions.map((item) => (
                    <li key={item.game.id}>
                      <button
                        type="button"
                        onClick={() => handleSubmitGuess(item.game.id, item.game.title)}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-purple-500/10 flex items-center justify-between gap-2 text-xs sm:text-sm transition-colors"
                      >
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {item.game.title}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          {item.game.year}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleSkipClue}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 bg-slate-100/80 dark:bg-white/[0.04] hover:bg-slate-200/80 dark:hover:bg-white/[0.09] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Skip / Reveal Next Clue
                </button>
                {notice && (
                  <span className="text-[11px] text-amber-600 dark:text-amber-300 truncate">
                    {notice}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Progressive Clues List */}
          <div className="rounded-xl border border-slate-200 dark:border-purple-300/15 bg-slate-50/90 dark:bg-[#12101C]/85 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
              <span className="inline-flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                Progressive Clues
              </span>
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                {unlockedClueCount}/{clues.length} Unlocked
              </span>
            </div>

            <div className="space-y-2">
              {clues.map((clue) => {
                const unlocked = clue.step <= unlockedClueCount;
                return (
                  <div
                    key={clue.step}
                    className={`rounded-lg border px-3 py-2 text-xs transition-colors ${
                      unlocked
                        ? 'border-purple-400/35 bg-purple-500/10 text-slate-900 dark:text-white'
                        : 'border-slate-200/80 dark:border-white/[0.07] bg-white/60 dark:bg-white/[0.02] text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider font-semibold">
                        Clue {clue.step} · {clue.label}
                      </span>
                      {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                    </div>
                    <div className="mt-0.5 font-medium">
                      {unlocked ? clue.value : `Unlocks after Guess ${clue.step}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Guess History */}
          {state.guesses.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your Attempts
              </div>
              <div className="space-y-1.5">
                {state.guesses.map((g, i) => (
                  <div
                    key={`${i}-${g.label}`}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                      g.correct
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                        : g.kind === 'skip'
                          ? 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    <span className="truncate font-medium">
                      {i + 1}. {g.label}
                    </span>
                    <span className="font-mono text-[10px] font-bold shrink-0">
                      {g.correct ? 'MATCH' : g.kind === 'skip' ? 'SKIP' : 'MISS'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
