import React, { useEffect } from 'react';
import { AlertTriangle, Globe, Loader2, LogIn, Monitor, ShieldCheck, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';

export const RemoveGameConfirmModal: React.FC = () => {
  const { user, isOwner, authBusy, signInWithGoogle } = useAuth();
  const {
    pendingRemoveTarget,
    removingGame,
    removeError,
    cancelRemoveGame,
    confirmRemoveGame,
  } = useCatalog();

  useEffect(() => {
    if (!pendingRemoveTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !removingGame) {
        cancelRemoveGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingRemoveTarget, removingGame, cancelRemoveGame]);

  if (!pendingRemoveTarget) return null;

  const { game, studio, isDiscovered } = pendingRemoveTarget;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Remove ${game.title}`}
      onClick={() => {
        if (!removingGame) cancelRemoveGame();
      }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-pop fluent-acrylic-elevated w-full max-w-md rounded-2xl border border-red-400/35 dark:border-red-400/30 overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.8)]"
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3 bg-white/80 dark:bg-[#151221]/95">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-red-500/15 border border-red-400/35 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4 text-red-500 dark:text-red-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                Remove Game from Catalog
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {studio.name} · {game.year}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={removingGame}
            onClick={cancelRemoveGame}
            aria-label="Cancel removal"
            className="rounded-lg p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 bg-white/75 dark:bg-[#12101B]/95">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.03] p-3">
            <img
              src={
                game.coverImage ||
                (game.steamAppId
                  ? `/api/thumb?url=${encodeURIComponent(
                      `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${game.steamAppId}/header.jpg`
                    )}`
                  : game.fallbackImages[0])
              }
              alt={game.title}
              referrerPolicy="no-referrer"
              className="w-20 aspect-[16/9] rounded-lg object-cover shrink-0 bg-black"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {game.title}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
                {game.category}
              </div>
              {game.steamAppId && (
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                  Steam ID {game.steamAppId}
                </div>
              )}
            </div>
          </div>

          {isOwner ? (
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {isDiscovered
                ? 'Removing globally will delete this Steam-discovered title for all visitors (you can always re-add it via World Search). Or hide it only in your browser.'
                : 'Removing globally will hide this title across all visitors and devices. You can restore any removed game anytime in Settings → Removed Games.'}
            </p>
          ) : (
            <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
              <span>
                {user
                  ? 'You can hide this game from your browser view right away. Global catalog removal is restricted to the hub owner.'
                  : 'Remove this game from your browser right now, or sign in as the hub owner to remove it globally for all visitors.'}
              </span>
            </div>
          )}

          {removeError && (
            <div className="rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-200">
              {removeError}
            </div>
          )}

          <div className="space-y-2 pt-1">
            {isOwner ? (
              <>
                <button
                  type="button"
                  disabled={removingGame}
                  onClick={() => void confirmRemoveGame('global')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors disabled:opacity-60"
                >
                  {removingGame ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Globe className="w-4 h-4" />
                  )}
                  {removingGame ? 'Removing...' : 'Remove for All Visitors'}
                </button>
                <button
                  type="button"
                  disabled={removingGame}
                  onClick={() => void confirmRemoveGame('local')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-white/[0.14] bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-60"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  Hide on This Browser Only
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={removingGame}
                  onClick={() => void confirmRemoveGame('local')}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors disabled:opacity-60"
                >
                  {removingGame ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  Remove for Me (This Browser)
                </button>
                {!user && (
                  <button
                    type="button"
                    disabled={authBusy || removingGame}
                    onClick={() => void signInWithGoogle()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-purple-400/40 bg-purple-500/10 hover:bg-[#7C3AED] hover:text-white px-4 py-2 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC] transition-colors disabled:opacity-60"
                  >
                    {authBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogIn className="w-3.5 h-3.5" />
                    )}
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Sign in as Hub Owner to Remove Globally
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              disabled={removingGame}
              onClick={cancelRemoveGame}
              className="w-full rounded-xl py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
