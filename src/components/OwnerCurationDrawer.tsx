import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Megaphone,
  MessageSquareQuote,
  Search,
  ShieldCheck,
  Star,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, OperationType, reportFirestoreError } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useCuration, type BannerAccent } from '../context/CurationContext';
import { steamHeaderUrl } from '../data/officialCharacters';

interface OwnerCurationDrawerProps {
  open: boolean;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

type DrawerTab = 'spotlight' | 'banner' | 'picks' | 'versus';

interface LivePollSummary {
  id: string;
  title: string;
  optionALabel: string;
  optionASubtitle: string;
  optionAImage: string;
  optionBLabel: string;
  optionBSubtitle: string;
  optionBImage: string;
  active: boolean;
  closesAtMs: number;
}

export const OwnerCurationDrawer: React.FC<OwnerCurationDrawerProps> = ({
  open,
  onClose,
  onToast,
}) => {
  const { isOwner } = useAuth();
  const { allEntries, findGameEntry } = useCatalog();
  const {
    curation,
    editorPicksList,
    saveCuration,
    saveEditorPick,
    removeEditorPick,
  } = useCuration();

  const [tab, setTab] = useState<DrawerTab>('spotlight');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Tab 1: Pinned Game of the Week
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinGameId, setPinGameId] = useState('');
  const [pinHeadline, setPinHeadline] = useState('');
  const [pinSearch, setPinSearch] = useState('');

  // Tab 2: Announcement Banner
  const [bannerEnabled, setBannerEnabled] = useState(false);
  const [bannerMessage, setBannerMessage] = useState('');
  const [bannerAccent, setBannerAccent] = useState<BannerAccent>('violet');
  const [bannerGameId, setBannerGameId] = useState('');
  const [bannerTargetUrl, setBannerTargetUrl] = useState('');
  const [bannerGameSearch, setBannerGameSearch] = useState('');

  // Tab 3: Editor's Picks
  const [pickGameId, setPickGameId] = useState('');
  const [pickNote, setPickNote] = useState('');
  const [pickSearch, setPickSearch] = useState('');

  // Tab 4: Weekly Versus Poll
  const [livePolls, setLivePolls] = useState<LivePollSummary[]>([]);
  const [pollTitle, setPollTitle] = useState('');
  const [pollGameASearch, setPollGameASearch] = useState('');
  const [pollGameBSearch, setPollGameBSearch] = useState('');
  const [pollALabel, setPollALabel] = useState('');
  const [pollASubtitle, setPollASubtitle] = useState('');
  const [pollAImage, setPollAImage] = useState('');
  const [pollBLabel, setPollBLabel] = useState('');
  const [pollBSubtitle, setPollBSubtitle] = useState('');
  const [pollBImage, setPollBImage] = useState('');
  const [pollDays, setPollDays] = useState(7);

  // Hydrate form state when drawer opens
  useEffect(() => {
    if (!open || !isOwner) return;
    setErrorMsg(null);
    setSavedMsg(null);
    setPinEnabled(curation.pinnedEnabled);
    setPinGameId(curation.pinnedGameId);
    setPinHeadline(curation.pinnedHeadline);
    setBannerEnabled(curation.bannerEnabled);
    setBannerMessage(curation.bannerMessage);
    setBannerAccent(curation.bannerAccent);
    setBannerGameId(curation.bannerGameId);
    setBannerTargetUrl(curation.bannerTargetUrl);
  }, [open, isOwner, curation]);

  useEffect(() => {
    if (!open || !isOwner) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isOwner, onClose]);

  // Listen to active live polls when Versus tab is open
  useEffect(() => {
    if (!open || !isOwner) return;
    const unsub = onSnapshot(
      query(collection(db, 'communityPolls'), where('active', '==', true), limit(15)),
      (snap) => {
        const list: LivePollSummary[] = snap.docs.map((d) => {
          const data = d.data();
          const optA = data.optionA || {};
          const optB = data.optionB || {};
          return {
            id: d.id,
            title: String(data.title || ''),
            optionALabel: String(optA.label || ''),
            optionASubtitle: String(optA.subtitle || ''),
            optionAImage: String(optA.imageUrl || ''),
            optionBLabel: String(optB.label || ''),
            optionBSubtitle: String(optB.subtitle || ''),
            optionBImage: String(optB.imageUrl || ''),
            active: Boolean(data.active),
            closesAtMs: data.closesAt?.toMillis?.() || Date.now(),
          };
        });
        setLivePolls(list);
      },
      (err) => {
        reportFirestoreError(err, OperationType.LIST, 'communityPolls');
      }
    );
    return unsub;
  }, [open, isOwner]);

  const filterCatalog = (qStr: string) => {
    const q = qStr.trim().toLowerCase();
    if (!q) return allEntries.slice(0, 6);
    return allEntries
      .filter(
        (e) =>
          e.game.title.toLowerCase().includes(q) ||
          e.studio.name.toLowerCase().includes(q) ||
          e.game.id.toLowerCase().includes(q)
      )
      .slice(0, 8);
  };

  const pinMatches = useMemo(() => filterCatalog(pinSearch), [pinSearch, allEntries]);
  const bannerMatches = useMemo(() => filterCatalog(bannerGameSearch), [bannerGameSearch, allEntries]);
  const pickMatches = useMemo(() => filterCatalog(pickSearch), [pickSearch, allEntries]);
  const pollAMatches = useMemo(() => filterCatalog(pollGameASearch), [pollGameASearch, allEntries]);
  const pollBMatches = useMemo(() => filterCatalog(pollGameBSearch), [pollGameBSearch, allEntries]);

  if (!open || !isOwner) return null;

  const showFeedback = (msg: string) => {
    setErrorMsg(null);
    setSavedMsg(msg);
    onToast?.(msg);
  };

  const handleSaveSpotlight = async () => {
    setBusy(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      await saveCuration({
        pinnedEnabled: pinEnabled,
        pinnedGameId: pinGameId,
        pinnedHeadline: pinHeadline,
      });
      showFeedback(
        pinEnabled ? 'Game of the Week pinned live!' : 'Pinned Game of the Week cleared.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save spotlight pin.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBanner = async () => {
    setBusy(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      await saveCuration({
        bannerEnabled,
        bannerMessage,
        bannerAccent,
        bannerGameId,
        bannerTargetUrl,
      });
      showFeedback(bannerEnabled ? 'Announcement banner published live!' : 'Announcement banner hidden.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save announcement banner.');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePick = async () => {
    setBusy(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      await saveEditorPick(pickGameId, pickNote);
      setPickNote('');
      showFeedback("Editor's Pick saved live!");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save Editor's Pick.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePoll = async () => {
    const cleanTitle = pollTitle.trim().slice(0, 120);
    const labelA = pollALabel.trim().slice(0, 60);
    const labelB = pollBLabel.trim().slice(0, 60);
    if (cleanTitle.length < 3 || !labelA || !labelB) {
      setErrorMsg('Enter a poll title and both contender labels.');
      return;
    }

    const safeImg = (url: string) => {
      const t = url.trim().slice(0, 500);
      if (!t) return '';
      if (t.startsWith('https://') || t.startsWith('/api/thumb?url=https%3A%2F%2F')) return t;
      return '';
    };

    const pollId = `versus_${Date.now()}`;
    setBusy(true);
    setErrorMsg(null);
    setSavedMsg(null);
    try {
      const closesAt = Timestamp.fromMillis(
        Date.now() + Math.max(1, Math.min(30, pollDays)) * 86400 * 1000
      );
      await setDoc(doc(db, 'communityPolls', pollId), {
        title: cleanTitle,
        optionA: {
          label: labelA,
          subtitle: pollASubtitle.trim().slice(0, 100),
          imageUrl: safeImg(pollAImage),
        },
        optionB: {
          label: labelB,
          subtitle: pollBSubtitle.trim().slice(0, 100),
          imageUrl: safeImg(pollBImage),
        },
        active: true,
        closesAt,
        updatedAt: serverTimestamp(),
      });
      setPollTitle('');
      setPollALabel('');
      setPollASubtitle('');
      setPollAImage('');
      setPollBLabel('');
      setPollBSubtitle('');
      setPollBImage('');
      showFeedback('Live Weekly Versus poll published!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish poll.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeactivatePoll = async (poll: LivePollSummary) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await updateDoc(doc(db, 'communityPolls', poll.id), {
        title: poll.title,
        optionA: {
          label: poll.optionALabel,
          subtitle: poll.optionASubtitle,
          imageUrl: poll.optionAImage,
        },
        optionB: {
          label: poll.optionBLabel,
          subtitle: poll.optionBSubtitle,
          imageUrl: poll.optionBImage,
        },
        active: false,
        closesAt: Timestamp.fromMillis(poll.closesAtMs),
        updatedAt: serverTimestamp(),
      });
      showFeedback('Poll deactivated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to deactivate poll.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePoll = async (pollId: string) => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await deleteDoc(doc(db, 'communityPolls', pollId));
      showFeedback('Poll deleted.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete poll.');
    } finally {
      setBusy(false);
    }
  };

  const selectedPinGame = pinGameId ? findGameEntry(pinGameId) : null;
  const selectedBannerGame = bannerGameId ? findGameEntry(bannerGameId) : null;
  const selectedPickGame = pickGameId ? findGameEntry(pickGameId) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center sm:justify-end bg-black/60 backdrop-blur-sm p-2 sm:p-0"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Owner Curation Studio"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated purple-glow-panel w-full max-w-[520px] h-[90vh] sm:h-full rounded-2xl sm:rounded-none sm:rounded-l-2xl flex flex-col overflow-hidden text-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-purple-300/[0.14] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC] shrink-0" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
                Owner Curation Studio
              </h2>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Changes sync live for all visitors without redeploying
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Owner Curation Studio"
            className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-purple-300/[0.12] flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              { id: 'spotlight', label: 'Game of Week', icon: Star },
              { id: 'banner', label: 'Banner', icon: Megaphone },
              { id: 'picks', label: "Editor's Picks", icon: MessageSquareQuote },
              { id: 'versus', label: 'Versus Poll', icon: Swords },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setErrorMsg(null);
                  setSavedMsg(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-200">
              {errorMsg}
            </div>
          )}
          {savedMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              {savedMsg}
            </div>
          )}

          {tab === 'spotlight' && (
            <div className="space-y-4">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] p-3.5">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Pin Editor&apos;s Game of the Week
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Features selected title first in the Hero Spotlight
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={pinEnabled}
                  onChange={(e) => setPinEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
              </label>

              {selectedPinGame && (
                <div className="rounded-xl border border-[#7C3AED]/40 bg-[#7C3AED]/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {selectedPinGame.game.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                      {selectedPinGame.studio.name} · <span className="font-mono">{selectedPinGame.game.id}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPinGameId('')}
                    className="rounded px-2 py-1 text-[11px] font-semibold hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    Clear
                  </button>
                </div>
              )}

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Pick Game from Catalog
                </span>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={pinSearch}
                    onChange={(e) => setPinSearch(e.target.value)}
                    placeholder="Search title or studio..."
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] pl-8 pr-3 py-2 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto">
                  {pinMatches.map((entry) => (
                    <button
                      key={entry.game.id}
                      type="button"
                      onClick={() => setPinGameId(entry.game.id)}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 text-left text-xs transition-colors ${
                        pinGameId === entry.game.id
                          ? 'border-[#7C3AED] bg-[#7C3AED]/15 font-semibold'
                          : 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.03] hover:border-purple-400/50'
                      }`}
                    >
                      <span className="truncate text-slate-900 dark:text-white">
                        {entry.game.title}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                        {entry.studio.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Custom Spotlight Headline (Optional)
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">{pinHeadline.length}/140</span>
                </div>
                <input
                  type="text"
                  maxLength={140}
                  value={pinHeadline}
                  onChange={(e) => setPinHeadline(e.target.value)}
                  placeholder="e.g., Must-play action RPG pick of the week"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveSpotlight()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-50"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Game of the Week
              </button>
            </div>
          )}

          {tab === 'banner' && (
            <div className="space-y-4">
              <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.04] p-3.5">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Show Announcement Banner
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Slim dismissible bar below the top navigation
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={bannerEnabled}
                  onChange={(e) => setBannerEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Message
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">{bannerMessage.length}/200</span>
                </div>
                <textarea
                  rows={2}
                  maxLength={200}
                  value={bannerMessage}
                  onChange={(e) => setBannerMessage(e.target.value)}
                  placeholder="e.g., Free AAA giveaway live this weekend on Epic Games Store!"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Accent Style
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['emerald', 'amber', 'violet'] as BannerAccent[]).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      onClick={() => setBannerAccent(tone)}
                      className={`rounded-lg border py-1.5 text-xs font-semibold capitalize transition-colors ${
                        bannerAccent === tone
                          ? tone === 'emerald'
                            ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                            : tone === 'amber'
                              ? 'border-amber-500 bg-amber-500/20 text-amber-900 dark:text-amber-200'
                              : 'border-[#7C3AED] bg-[#7C3AED]/20 text-purple-900 dark:text-purple-100'
                          : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Optional Target Game Link
                </span>
                {selectedBannerGame && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-purple-400/40 bg-purple-500/10 px-3 py-1.5 text-xs">
                    <span className="truncate font-semibold">{selectedBannerGame.game.title}</span>
                    <button
                      type="button"
                      onClick={() => setBannerGameId('')}
                      className="text-[11px] underline"
                    >
                      Clear
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  value={bannerGameSearch}
                  onChange={(e) => setBannerGameSearch(e.target.value)}
                  placeholder="Search game to link..."
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                {bannerGameSearch.trim() && (
                  <div className="grid grid-cols-1 gap-1 max-h-32 overflow-y-auto">
                    {bannerMatches.map((entry) => (
                      <button
                        key={entry.game.id}
                        type="button"
                        onClick={() => {
                          setBannerGameId(entry.game.id);
                          setBannerGameSearch('');
                        }}
                        className="rounded-lg border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.03] px-2.5 py-1 text-left text-xs hover:border-purple-400/50 truncate"
                      >
                        {entry.game.title} ({entry.studio.name})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Or External HTTPS / #Hash URL (Optional)
                </span>
                <input
                  type="text"
                  maxLength={500}
                  value={bannerTargetUrl}
                  onChange={(e) => setBannerTargetUrl(e.target.value)}
                  placeholder="https://store.epicgames.com/... or #deals-news"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-3 py-2 text-xs text-slate-900 dark:text-white font-mono"
                />
              </label>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveBanner()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2.5 text-xs font-semibold text-white transition-colors disabled:opacity-50"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Announcement Banner
              </button>
            </div>
          )}

          {tab === 'picks' && (
            <div className="space-y-4">
              <div className="space-y-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.03] p-3.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Add / Edit Editor&apos;s Pick Blurb
                </div>
                {selectedPickGame && (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-purple-400/40 bg-purple-500/10 px-2.5 py-1.5 text-xs">
                    <span className="truncate font-semibold">{selectedPickGame.game.title}</span>
                    <button type="button" onClick={() => setPickGameId('')} className="text-[11px] underline">
                      Change
                    </button>
                  </div>
                )}
                <input
                  type="text"
                  value={pickSearch}
                  onChange={(e) => setPickSearch(e.target.value)}
                  placeholder="Search catalog game..."
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />
                <div className="grid grid-cols-1 gap-1 max-h-32 overflow-y-auto">
                  {pickMatches.map((entry) => (
                    <button
                      key={entry.game.id}
                      type="button"
                      onClick={() => setPickGameId(entry.game.id)}
                      className={`rounded-lg border px-2.5 py-1 text-left text-xs truncate ${
                        pickGameId === entry.game.id
                          ? 'border-[#7C3AED] bg-[#7C3AED]/15 font-semibold'
                          : 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/[0.02]'
                      }`}
                    >
                      {entry.game.title} · {entry.studio.name}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Verified Owner Note</span>
                  <span className="font-mono text-[10px] text-slate-500">{pickNote.length}/240</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={240}
                  value={pickNote}
                  onChange={(e) => setPickNote(e.target.value)}
                  placeholder="Short recommendation shown on the game's detail page..."
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-3 py-2 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="button"
                  disabled={busy || !pickGameId || !pickNote.trim()}
                  onClick={() => void handleSavePick()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Editor&apos;s Pick
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Active Editor&apos;s Picks ({editorPicksList.length})
                </div>
                {editorPicksList.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No active Editor&apos;s Picks yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {editorPicksList.map((pick) => {
                      const entry = findGameEntry(pick.gameId);
                      return (
                        <div
                          key={pick.gameId}
                          className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] p-3 flex items-start justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {entry?.game.title || pick.gameId}
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                              {pick.note}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void removeEditorPick(pick.gameId)}
                            aria-label={`Remove Editor's Pick for ${entry?.game.title || pick.gameId}`}
                            className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'versus' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/80 dark:bg-white/[0.03] p-3.5 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Publish Live Weekly Versus Poll
                </div>
                <input
                  type="text"
                  maxLength={120}
                  value={pollTitle}
                  onChange={(e) => setPollTitle(e.target.value)}
                  placeholder="Poll title (e.g., Best Open World RPG?)"
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                />

                {/* Contender A */}
                <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.08] p-2.5 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#6D28D9] dark:text-[#C084FC]">Contender A</div>
                  <input
                    type="text"
                    value={pollGameASearch}
                    onChange={(e) => setPollGameASearch(e.target.value)}
                    placeholder="Quick-fill from catalog..."
                    className="w-full rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2.5 py-1 text-[11px] text-slate-900 dark:text-white"
                  />
                  {pollGameASearch.trim() && (
                    <div className="max-h-24 overflow-y-auto space-y-1">
                      {pollAMatches.map((e) => (
                        <button
                          key={e.game.id}
                          type="button"
                          onClick={() => {
                            setPollALabel(e.game.title.slice(0, 60));
                            setPollASubtitle(e.studio.name.slice(0, 100));
                            setPollAImage(e.game.steamAppId ? steamHeaderUrl(e.game.steamAppId) : e.game.coverImage || '');
                            setPollGameASearch('');
                          }}
                          className="w-full text-left text-[11px] px-2 py-0.5 rounded hover:bg-purple-500/15 truncate"
                        >
                          {e.game.title}
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    maxLength={60}
                    value={pollALabel}
                    onChange={(e) => setPollALabel(e.target.value)}
                    placeholder="Label A"
                    className="w-full rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    maxLength={100}
                    value={pollASubtitle}
                    onChange={(e) => setPollASubtitle(e.target.value)}
                    placeholder="Subtitle A (optional)"
                    className="w-full rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2.5 py-1 text-[11px] text-slate-900 dark:text-white"
                  />
                </div>

                {/* Contender B */}
                <div className="rounded-lg border border-slate-200/80 dark:border-white/[0.08] p-2.5 space-y-1.5">
                  <div className="text-[11px] font-bold text-amber-600 dark:text-amber-300">Contender B</div>
                  <input
                    type="text"
                    value={pollGameBSearch}
                    onChange={(e) => setPollGameBSearch(e.target.value)}
                    placeholder="Quick-fill from catalog..."
                    className="w-full rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2.5 py-1 text-[11px] text-slate-900 dark:text-white"
                  />
                  {pollGameBSearch.trim() && (
                    <div className="max-h-24 overflow-y-auto space-y-1">
                      {pollBMatches.map((e) => (
                        <button
                          key={e.game.id}
                          type="button"
                          onClick={() => {
                            setPollBLabel(e.game.title.slice(0, 60));
                            setPollBSubtitle(e.studio.name.slice(0, 100));
                            setPollBImage(e.game.steamAppId ? steamHeaderUrl(e.game.steamAppId) : e.game.coverImage || '');
                            setPollGameBSearch('');
                          }}
                          className="w-full text-left text-[11px] px-2 py-0.5 rounded hover:bg-amber-500/15 truncate"
                        >
                          {e.game.title}
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    maxLength={60}
                    value={pollBLabel}
                    onChange={(e) => setPollBLabel(e.target.value)}
                    placeholder="Label B"
                    className="w-full rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2.5 py-1 text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    maxLength={100}
                    value={pollBSubtitle}
                    onChange={(e) => setPollBSubtitle(e.target.value)}
                    placeholder="Subtitle B (optional)"
                    className="w-full rounded border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2.5 py-1 text-[11px] text-slate-900 dark:text-white"
                  />
                </div>

                <label className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Duration (days)</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={pollDays}
                    onChange={(e) => setPollDays(Number(e.target.value) || 7)}
                    className="w-20 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#13111C] px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 dark:text-white"
                  />
                </label>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCreatePoll()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-2 text-xs font-semibold text-white transition-colors disabled:opacity-50"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Publish Live Poll
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Active Live Polls ({livePolls.length})
                </div>
                {livePolls.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No active Firestore polls. Discovery Lab uses seeded matchups until you publish one.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {livePolls.map((poll) => (
                      <div
                        key={poll.id}
                        className="rounded-xl border border-slate-200 dark:border-white/10 bg-white/75 dark:bg-white/[0.04] p-3 space-y-1.5"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {poll.title}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300">
                          {poll.optionALabel} <span className="text-slate-400">vs</span> {poll.optionBLabel}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeactivatePoll(poll)}
                            className="rounded-lg border border-slate-300 dark:border-white/15 px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-200/70 dark:hover:bg-white/10"
                          >
                            Deactivate
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeletePoll(poll.id)}
                            className="rounded-lg px-2.5 py-1 text-[11px] font-semibold text-red-500 hover:bg-red-500/10"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
