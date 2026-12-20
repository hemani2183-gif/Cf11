import React, { useEffect, useMemo, useState } from 'react';
import { Check, Loader2, LogIn, Swords, Upload } from 'lucide-react';
import {
  Timestamp,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import {
  SEEDED_WEEKLY_POLLS,
  type CommunityPollItem,
} from '../utils/progression';

const LOCAL_VOTE_KEY = 'gp_weekly_poll_fallback_votes_v1';

function readFallbackVotes(): Record<string, 'A' | 'B'> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_VOTE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, 'A' | 'B'> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 'A' || v === 'B') clean[k] = v;
    }
    return clean;
  } catch {
    return {};
  }
}

export const WeeklyVersusCard: React.FC = () => {
  const { authReady, user, isOwner, signInWithGoogle } = useAuth();
  const [polls, setPolls] = useState<CommunityPollItem[]>([]);
  const [pollsLoaded, setPollsLoaded] = useState(false);
  const [activePollIdx, setActivePollIdx] = useState(0);
  const [votesA, setVotesA] = useState(0);
  const [votesB, setVotesB] = useState(0);
  const [myChoice, setMyChoice] = useState<'A' | 'B' | null>(null);
  const [fallbackVotes, setFallbackVotes] = useState<Record<string, 'A' | 'B'>>(() =>
    readFallbackVotes()
  );
  const [voting, setVoting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    const unsub = onSnapshot(
      query(collection(db, 'communityPolls'), where('active', '==', true), limit(10)),
      (snap) => {
        const list: CommunityPollItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            const optA = data.optionA || {};
            const optB = data.optionB || {};
            return {
              id: d.id,
              title: String(data.title || 'Weekly Showdown'),
              optionA: {
                label: String(optA.label || 'Option A'),
                subtitle: String(optA.subtitle || ''),
                imageUrl: String(optA.imageUrl || ''),
              },
              optionB: {
                label: String(optB.label || 'Option B'),
                subtitle: String(optB.subtitle || ''),
                imageUrl: String(optB.imageUrl || ''),
              },
              active: Boolean(data.active),
              closesAtMs: data.closesAt?.toMillis?.() || Date.now() + 5 * 86400 * 1000,
            };
          })
          .filter((p) => p.active);
        setPolls(list);
        setPollsLoaded(true);
      },
      (err) => {
        setPollsLoaded(true);
        reportFirestoreError(err, OperationType.LIST, 'communityPolls');
      }
    );
    return unsub;
  }, [authReady]);

  const effectivePolls = useMemo(
    () => (polls.length > 0 ? polls : SEEDED_WEEKLY_POLLS),
    [polls]
  );

  const currentPoll = effectivePolls[activePollIdx % effectivePolls.length] || effectivePolls[0];
  const isFallback = Boolean(currentPoll?.isSeededFallback);

  // Real-time bounded vote listener when viewing a live Firestore poll
  useEffect(() => {
    if (!authReady || !currentPoll || isFallback) {
      setVotesA(currentPoll?.seedVotesA || 0);
      setVotesB(currentPoll?.seedVotesB || 0);
      setMyChoice(currentPoll ? fallbackVotes[currentPoll.id] || null : null);
      return;
    }

    const q = query(
      collection(db, 'communityPollVotes'),
      where('pollId', '==', currentPoll.id),
      where('choice', 'in', ['A', 'B']),
      limit(500)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        let countA = 0;
        let countB = 0;
        let mine: 'A' | 'B' | null = null;
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.choice === 'A') countA += 1;
          if (data.choice === 'B') countB += 1;
          if (user?.uid && data.authorUid === user.uid && (data.choice === 'A' || data.choice === 'B')) {
            mine = data.choice;
          }
        });
        setVotesA(countA);
        setVotesB(countB);
        setMyChoice(mine);
      },
      (err) => {
        reportFirestoreError(err, OperationType.LIST, 'communityPollVotes');
      }
    );
    return unsub;
  }, [authReady, currentPoll?.id, isFallback, user?.uid, fallbackVotes]);

  if (!currentPoll) return null;

  const displayA = isFallback
    ? (currentPoll.seedVotesA || 0) + (fallbackVotes[currentPoll.id] === 'A' ? 1 : 0)
    : votesA;
  const displayB = isFallback
    ? (currentPoll.seedVotesB || 0) + (fallbackVotes[currentPoll.id] === 'B' ? 1 : 0)
    : votesB;
  const totalVotes = displayA + displayB;
  const pctA = totalVotes > 0 ? Math.round((displayA / totalVotes) * 100) : 50;
  const pctB = totalVotes > 0 ? 100 - pctA : 50;
  const activeChoice = isFallback ? fallbackVotes[currentPoll.id] || null : myChoice;

  const handleCastVote = async (choice: 'A' | 'B') => {
    if (!user || !user.emailVerified) {
      setStatusNote('Sign in with Google to cast your vote.');
      return;
    }
    setStatusNote(null);

    if (isFallback) {
      const next = { ...fallbackVotes, [currentPoll.id]: choice };
      setFallbackVotes(next);
      setMyChoice(choice);
      try {
        window.localStorage.setItem(LOCAL_VOTE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota
      }
      setStatusNote('Preview vote saved on this browser.');
      return;
    }

    if (choice === myChoice || voting) return;
    const prevChoice = myChoice;
    const prevA = votesA;
    const prevB = votesB;

    // Optimistic update
    setMyChoice(choice);
    if (prevChoice === 'A') setVotesA((v) => Math.max(0, v - 1));
    if (prevChoice === 'B') setVotesB((v) => Math.max(0, v - 1));
    if (choice === 'A') setVotesA((v) => v + 1);
    if (choice === 'B') setVotesB((v) => v + 1);

    setVoting(true);
    const voteId = `${currentPoll.id}_${user.uid}`;
    try {
      await setDoc(doc(db, 'communityPollVotes', voteId), {
        pollId: currentPoll.id,
        authorUid: user.uid,
        choice,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      // Roll back optimistic state on failure
      setMyChoice(prevChoice);
      setVotesA(prevA);
      setVotesB(prevB);
      setStatusNote('Could not record vote right now. Please try again.');
      reportFirestoreError(err, OperationType.WRITE, `communityPollVotes/${voteId}`);
    } finally {
      setVoting(false);
    }
  };

  const handlePublishSeededPolls = async () => {
    if (!isOwner || seeding) return;
    setSeeding(true);
    setStatusNote(null);
    try {
      for (const poll of SEEDED_WEEKLY_POLLS) {
        await setDoc(doc(db, 'communityPolls', poll.id), {
          title: poll.title,
          optionA: poll.optionA,
          optionB: poll.optionB,
          active: true,
          closesAt: Timestamp.fromMillis(Date.now() + 7 * 86400 * 1000),
          updatedAt: serverTimestamp(),
        });
      }
      setStatusNote('Live community polls published!');
    } catch (err) {
      setStatusNote('Unable to publish polls right now.');
      reportFirestoreError(err, OperationType.WRITE, 'communityPolls');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div
      id="weekly-versus"
      className="fluent-acrylic rounded-2xl p-4 sm:p-5 border border-purple-400/20 dark:border-purple-300/15 space-y-4"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#6D28D9] dark:text-[#C084FC]">
            <Swords className="w-3.5 h-3.5" />
            <span>Weekly Versus Showdown</span>
            {pollsLoaded && isFallback && (
              <span className="text-slate-500 dark:text-slate-400 font-normal normal-case tracking-normal">
                · Featured Preview
              </span>
            )}
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            {currentPoll.title}
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {effectivePolls.length > 1 && (
            <div className="inline-flex items-center gap-1">
              {effectivePolls.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActivePollIdx(idx);
                    setStatusNote(null);
                  }}
                  aria-label={`View showdown ${idx + 1}`}
                  className={`rounded-lg px-2 py-1 text-[11px] font-mono font-semibold transition-colors ${
                    idx === activePollIdx % effectivePolls.length
                      ? 'bg-[#7C3AED] text-white'
                      : 'bg-slate-200/70 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300 hover:bg-slate-300/70 dark:hover:bg-white/[0.12]'
                  }`}
                >
                  #{idx + 1}
                </button>
              ))}
            </div>
          )}

          {isOwner && isFallback && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handlePublishSeededPolls()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors disabled:opacity-50"
            >
              {seeding ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
              Publish Live
            </button>
          )}
        </div>
      </div>

      {/* Side-by-Side Versus Artwork Cards */}
      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* VS Emblem centered on md+ */}
        <div
          aria-hidden="true"
          className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full items-center justify-center bg-[#0F0C18] border-2 border-[#C084FC] text-white font-display font-black text-xs shadow-[0_0_24px_rgba(168,85,247,0.65)] pointer-events-none"
        >
          VS
        </div>

        {(['A', 'B'] as const).map((side) => {
          const opt = side === 'A' ? currentPoll.optionA : currentPoll.optionB;
          const pct = side === 'A' ? pctA : pctB;
          const count = side === 'A' ? displayA : displayB;
          const selected = activeChoice === side;
          const barColor =
            side === 'A'
              ? 'bg-gradient-to-r from-[#7C3AED] to-[#A855F7]'
              : 'bg-gradient-to-r from-[#0EA5E9] to-[#06B6D4]';

          return (
            <button
              key={side}
              type="button"
              disabled={voting}
              onClick={() => void handleCastVote(side)}
              aria-pressed={selected}
              className={`group relative overflow-hidden rounded-xl border text-left transition-all ${
                selected
                  ? side === 'A'
                    ? 'border-[#A855F7] ring-2 ring-[#A855F7]/45'
                    : 'border-cyan-400 ring-2 ring-cyan-400/45'
                  : 'border-slate-200 dark:border-white/12 hover:border-purple-400/60'
              }`}
            >
              <div className="relative aspect-[16/7] w-full overflow-hidden bg-[#0E0D15]">
                {opt.imageUrl && (
                  <img
                    src={opt.imageUrl}
                    alt={opt.label}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/45 to-black/15" />

                <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2 text-white">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm sm:text-base font-display font-bold truncate">
                      <span className="truncate">{opt.label}</span>
                      {selected && (
                        <Check className="w-4 h-4 text-emerald-400 shrink-0" aria-label="Your vote" />
                      )}
                    </div>
                    {opt.subtitle && (
                      <div className="text-[11px] text-slate-300 truncate">{opt.subtitle}</div>
                    )}
                  </div>
                  <div className="text-right shrink-0 font-mono tabular-nums">
                    <div className="text-lg font-extrabold leading-none">{pct}%</div>
                    <div className="text-[10px] text-slate-300 mt-0.5">{count} votes</div>
                  </div>
                </div>
              </div>

              {/* Animated Horizontal Bar */}
              <div className="h-2 w-full bg-slate-200 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ease-out ${barColor}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Footer: Vote Count & Auth Prompt */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          {totalVotes.toLocaleString()} total votes
          {activeChoice ? ` · You picked ${activeChoice === 'A' ? currentPoll.optionA.label : currentPoll.optionB.label}` : ''}
        </span>

        {!user ? (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign in with Google to Vote
          </button>
        ) : statusNote ? (
          <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium">{statusNote}</span>
        ) : (
          <span>Click a contender to cast or switch your vote</span>
        )}
      </div>
    </div>
  );
};
