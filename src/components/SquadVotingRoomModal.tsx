import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Link2,
  Loader2,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { usePreferences } from '../context/PreferencesContext';
import { formatFallbackStorePrice, getMultiplayerCrossplayInfo } from '../data/gameIntelligence';
import type { StudioEntry, StudioGame } from '../data/studioGames';
import { copyTextReliable } from '../utils/clipboard';

export interface SquadVoteRecord {
  voterName: string;
  yesGameIds: string[];
  noGameIds: string[];
  updatedAtMs: number;
}

export interface SquadVotingRoomData {
  roomId: string;
  title: string;
  creatorName: string;
  gameIds: string[];
  createdAtMs: number;
  votes: Record<string, SquadVoteRecord>;
}

interface SquadVotingRoomModalProps {
  roomId: string | null;
  onClose: () => void;
  onOpenGame: (game: StudioGame, studio: StudioEntry) => void;
}

const VOTER_KEY_STORAGE = 'gp_squad_voter_key_v1';
const VOTER_NAME_STORAGE = 'gp_squad_voter_name_v1';

function getOrCreateVoterKey(uid?: string): string {
  if (uid) return `uid_${uid}`;
  if (typeof window === 'undefined') return 'guest';
  try {
    const existing = window.localStorage.getItem(VOTER_KEY_STORAGE);
    if (existing) return existing;
    const generated = `guest_${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VOTER_KEY_STORAGE, generated);
    return generated;
  } catch {
    return `guest_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const SquadVotingRoomModal: React.FC<SquadVotingRoomModalProps> = ({
  roomId,
  onClose,
  onOpenGame,
}) => {
  const { user } = useAuth();
  const { findGameEntry } = useCatalog();
  const { currency } = usePreferences();

  const [roomData, setRoomData] = useState<SquadVotingRoomData | null>(null);
  const [firestoreVotes, setFirestoreVotes] = useState<Record<string, SquadVoteRecord>>({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [voterName, setVoterName] = useState(() => {
    if (typeof window === 'undefined') return 'Player';
    return window.localStorage.getItem(VOTER_NAME_STORAGE) || 'Player';
  });
  const [yesIds, setYesIds] = useState<string[]>([]);
  const [noIds, setNoIds] = useState<string[]>([]);
  const [savingVote, setSavingVote] = useState(false);
  const [voteSavedNotice, setVoteSavedNotice] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const voterKey = useMemo(() => getOrCreateVoterKey(user?.uid), [user?.uid]);

  useEffect(() => {
    if (user?.displayName && voterName === 'Player') {
      setVoterName(user.displayName.split(' ')[0]);
    }
  }, [user?.displayName, voterName]);

  useEffect(() => {
    if (!roomId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [roomId, onClose]);

  useEffect(() => {
    if (!roomId) {
      setRoomData(null);
      setFirestoreVotes({});
      setErrorMsg(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const fetchRoom = () => {
      fetch(`/api/squad-rooms/${encodeURIComponent(roomId)}`)
        .then(async (res) => {
          if (!res.ok) {
            throw new Error(res.status === 404 ? 'Voting room not found or expired.' : 'Could not load voting room.');
          }
          return (await res.json()) as SquadVotingRoomData;
        })
        .then((payload) => {
          if (cancelled) return;
          setRoomData(payload);
          setLoading(false);
          const mine = payload.votes?.[voterKey];
          if (mine) {
            setYesIds((prev) => (prev.length === 0 ? mine.yesGameIds || [] : prev));
            setNoIds((prev) => (prev.length === 0 ? mine.noGameIds || [] : prev));
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setLoading(false);
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load squad room.');
        });
    };

    fetchRoom();
    const timer = window.setInterval(fetchRoom, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [roomId, voterKey]);

  // Real-time Firestore listener when signed in and room exists in Firestore
  useEffect(() => {
    if (!roomId || !user?.emailVerified) return;
    const unsubRoom = onSnapshot(
      doc(db, 'squadVoteRooms', roomId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        setRoomData((prev) => ({
          roomId,
          title: typeof d.title === 'string' ? d.title : prev?.title || 'Squad Co-op Vote',
          creatorName: typeof d.creatorName === 'string' ? d.creatorName : prev?.creatorName || 'Host',
          gameIds: Array.isArray(d.gameIds) ? d.gameIds : prev?.gameIds || [],
          createdAtMs: prev?.createdAtMs || Date.now(),
          votes: prev?.votes || {},
        }));
      },
      () => undefined
    );

    const unsubVotes = onSnapshot(
      query(
        collection(db, 'squadVoteRooms', roomId, 'votes'),
        where('roomId', '==', roomId)
      ),
      (snap) => {
        const mapped: Record<string, SquadVoteRecord> = {};
        snap.docs.forEach((docSnap) => {
          const d = docSnap.data();
          mapped[`uid_${docSnap.id}`] = {
            voterName: typeof d.voterName === 'string' ? d.voterName : 'Player',
            yesGameIds: Array.isArray(d.yesGameIds) ? d.yesGameIds : [],
            noGameIds: Array.isArray(d.noGameIds) ? d.noGameIds : [],
            updatedAtMs: Date.now(),
          };
        });
        setFirestoreVotes(mapped);
      },
      () => undefined
    );

    return () => {
      unsubRoom();
      unsubVotes();
    };
  }, [roomId, user?.emailVerified]);

  const mergedVotes = useMemo(() => {
    return {
      ...(roomData?.votes || {}),
      ...firestoreVotes,
    };
  }, [roomData?.votes, firestoreVotes]);

  const gameTallies = useMemo(() => {
    if (!roomData) return [];
    const voterList = Object.entries(mergedVotes);
    return roomData.gameIds
      .map((id) => {
        const entry = findGameEntry(id);
        let yesCount = 0;
        let noCount = 0;
        const yesVoters: string[] = [];
        for (const [, v] of voterList) {
          if (v.yesGameIds?.includes(id)) {
            yesCount += 1;
            yesVoters.push(v.voterName);
          } else if (v.noGameIds?.includes(id)) {
            noCount += 1;
          }
        }
        return {
          gameId: id,
          entry,
          yesCount,
          noCount,
          score: yesCount - noCount * 0.5,
          yesVoters,
        };
      })
      .sort((a, b) => b.score - a.score || b.yesCount - a.yesCount);
  }, [roomData, mergedVotes, findGameEntry]);

  if (!roomId) return null;

  const toggleVote = (gameId: string, choice: 'yes' | 'no') => {
    setVoteSavedNotice(false);
    if (choice === 'yes') {
      setYesIds((prev) => (prev.includes(gameId) ? prev.filter((x) => x !== gameId) : [...prev, gameId]));
      setNoIds((prev) => prev.filter((x) => x !== gameId));
    } else {
      setNoIds((prev) => (prev.includes(gameId) ? prev.filter((x) => x !== gameId) : [...prev, gameId]));
      setYesIds((prev) => prev.filter((x) => x !== gameId));
    }
  };

  const handleSubmitVotes = async () => {
    if (!roomId || savingVote) return;
    const cleanName = voterName.trim().slice(0, 40) || 'Player';
    try {
      window.localStorage.setItem(VOTER_NAME_STORAGE, cleanName);
    } catch {
      // Ignore storage quota
    }
    setSavingVote(true);
    try {
      const res = await fetch(`/api/squad-rooms/${encodeURIComponent(roomId)}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          voterKey,
          voterName: cleanName,
          yesGameIds: yesIds,
          noGameIds: noIds,
        }),
      });
      if (res.ok) {
        const updated = (await res.json()) as SquadVotingRoomData;
        setRoomData(updated);
      }

      if (user?.emailVerified) {
        await setDoc(doc(db, 'squadVoteRooms', roomId, 'votes', user.uid), {
          roomId,
          voterUid: user.uid,
          voterName: cleanName,
          yesGameIds: yesIds.slice(0, 5),
          noGameIds: noIds.slice(0, 5),
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      }
      setVoteSavedNotice(true);
    } finally {
      setSavingVote(false);
    }
  };

  const handleCopyInvite = async () => {
    const shareUrl = `${window.location.origin}/#vote=${encodeURIComponent(roomId)}`;
    const ok = await copyTextReliable(shareUrl);
    if (ok) {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const topScore = gameTallies[0]?.yesCount || 0;
  const totalVoters = Object.keys(mergedVotes).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Squad Voting Room"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-2xl rounded-2xl overflow-hidden text-slate-900 dark:text-slate-100 my-auto"
      >
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6D28D9] dark:text-[#C084FC]">
              <Users className="w-3.5 h-3.5" />
              Live Squad Voting Room · {totalVoters} {totalVoters === 1 ? 'voter' : 'voters'}
            </div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              {roomData?.title || `Squad Room #${roomId}`}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyInvite()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/35 bg-purple-500/10 hover:bg-[#7C3AED] hover:text-white px-3 py-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC] transition-colors"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Invite Copied' : 'Copy Invite Link'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close voting room"
              className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {loading && !roomData ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-[#7C3AED]" />
              <span>Loading squad ballot...</span>
            </div>
          ) : errorMsg && !roomData ? (
            <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-5 text-center space-y-2 text-xs text-rose-700 dark:text-rose-200">
              <p className="font-semibold">{errorMsg}</p>
              <p className="opacity-80">
                Create a new voting room in Discovery Lab under Squad Co-op Finder.
              </p>
            </div>
          ) : (
            <>
              {/* Voter Name Input */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/75 dark:bg-white/[0.03] px-3.5 py-2.5">
                <label
                  htmlFor="squad-voter-name"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  Your Squad Tag
                </label>
                <div className="flex items-center gap-2 flex-1 max-w-xs">
                  <input
                    id="squad-voter-name"
                    type="text"
                    maxLength={40}
                    value={voterName}
                    onChange={(e) => setVoterName(e.target.value)}
                    placeholder="Enter nickname"
                    className="w-full rounded-lg border border-slate-300 dark:border-purple-300/20 bg-white dark:bg-[#191528] px-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSubmitVotes()}
                    disabled={savingVote}
                    className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
                  >
                    {savingVote ? 'Saving...' : voteSavedNotice ? 'Votes Saved' : 'Submit Vote'}
                  </button>
                </div>
              </div>

              {/* Game Ballot Cards */}
              <div className="space-y-2.5">
                {gameTallies.map((item, idx) => {
                  const game = item.entry?.game;
                  const studio = item.entry?.studio;
                  const title = game?.title || item.gameId;
                  const isYes = yesIds.includes(item.gameId);
                  const isNo = noIds.includes(item.gameId);
                  const isLeader = idx === 0 && topScore > 0 && item.yesCount === topScore;
                  const crossplay = game ? getMultiplayerCrossplayInfo(game) : null;
                  const priceLabel = game
                    ? formatFallbackStorePrice(game.links[0]?.price || '', currency)
                    : '';

                  return (
                    <div
                      key={item.gameId}
                      className={`rounded-xl border p-3.5 transition-colors space-y-2 ${
                        isLeader
                          ? 'border-amber-400/60 bg-amber-500/10'
                          : 'border-slate-200 dark:border-white/[0.08] bg-white/80 dark:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {game?.coverImage && (
                            <img
                              src={game.coverImage || game.fallbackImages[0]}
                              alt={title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                const img = e.currentTarget;
                                if (img.dataset.fbApplied) return;
                                img.dataset.fbApplied = '1';
                                const fb = game.fallbackImages[0];
                                if (fb) img.src = fb;
                              }}
                              className="w-20 aspect-[16/9] rounded-lg object-cover bg-[#0E0D13] shrink-0"
                            />
                          )}
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              {isLeader && (
                                <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              )}
                              <button
                                type="button"
                                disabled={!game || !studio}
                                onClick={() => {
                                  if (game && studio) {
                                    onClose();
                                    onOpenGame(game, studio);
                                  }
                                }}
                                className="text-sm font-bold text-slate-900 dark:text-white hover:text-[#7C3AED] dark:hover:text-[#C084FC] truncate text-left"
                              >
                                {title}
                              </button>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                              {crossplay && <span>{crossplay.badges.slice(0, 3).join(' · ')}</span>}
                              {priceLabel && (
                                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-300">
                                  · {priceLabel}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleVote(item.gameId, 'yes')}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                              isYes
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-emerald-500/15'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            Yes ({item.yesCount})
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleVote(item.gameId, 'no')}
                            className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                              isNo
                                ? 'border-rose-500 bg-rose-600 text-white'
                                : 'border-slate-300 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-rose-500/15'
                            }`}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            No ({item.noCount})
                          </button>
                        </div>
                      </div>

                      {item.yesVoters.length > 0 && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Down to play: <span className="text-slate-800 dark:text-slate-200 font-medium">{item.yesVoters.join(', ')}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-white/[0.08] text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
                  Updates automatically every 5s (plus live Firestore sync when signed in)
                </span>
                <span>Hosted by {roomData?.creatorName || 'Squad Host'}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
