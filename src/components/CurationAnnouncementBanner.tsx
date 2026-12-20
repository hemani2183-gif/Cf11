import React from 'react';
import { ArrowRight, ExternalLink, Megaphone, X } from 'lucide-react';
import { useCuration, type BannerAccent } from '../context/CurationContext';
import { useCatalog } from '../context/CatalogContext';

interface CurationAnnouncementBannerProps {
  onOpenGame: (gameId: string, studioId: string) => void;
}

const ACCENT_STYLES: Record<BannerAccent, string> = {
  emerald:
    'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 hover:bg-emerald-500/15',
  amber:
    'border-amber-500/45 bg-amber-500/12 text-amber-950 dark:text-amber-200 hover:bg-amber-500/18',
  violet:
    'border-purple-500/40 bg-purple-500/12 text-purple-950 dark:text-purple-100 hover:bg-purple-500/18',
};

const ICON_STYLES: Record<BannerAccent, string> = {
  emerald: 'text-emerald-600 dark:text-emerald-400',
  amber: 'text-amber-600 dark:text-amber-400',
  violet: 'text-[#7C3AED] dark:text-[#C084FC]',
};

export const CurationAnnouncementBanner: React.FC<CurationAnnouncementBannerProps> = ({
  onOpenGame,
}) => {
  const { curation, bannerDismissed, dismissBanner } = useCuration();
  const { findGameEntry } = useCatalog();

  if (!curation.bannerEnabled || !curation.bannerMessage.trim() || bannerDismissed) {
    return null;
  }

  const accent = curation.bannerAccent || 'violet';
  const matchedGame = curation.bannerGameId ? findGameEntry(curation.bannerGameId) : null;
  const safeExternalHref = /^https:\/\//i.test(curation.bannerTargetUrl)
    ? curation.bannerTargetUrl
    : null;
  const safeHashHref = /^#[a-zA-Z0-9_\-=&%]+$/.test(curation.bannerTargetUrl)
    ? curation.bannerTargetUrl
    : null;

  return (
    <div className="mx-auto max-w-[1280px] w-full px-3 sm:px-6 pt-3">
      <div
        role="region"
        aria-label="Live site announcement"
        className={`animate-panel-pop rounded-xl border px-3.5 py-2 flex items-center justify-between gap-3 text-xs sm:text-sm transition-colors ${ACCENT_STYLES[accent]}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Megaphone className={`w-4 h-4 shrink-0 ${ICON_STYLES[accent]}`} />
          <span className="font-medium truncate sm:whitespace-normal">
            {curation.bannerMessage}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {matchedGame ? (
            <button
              type="button"
              onClick={() => onOpenGame(matchedGame.game.id, matchedGame.studio.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900/10 dark:bg-white/15 hover:bg-slate-900/20 dark:hover:bg-white/25 px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <span>View Game</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          ) : safeExternalHref ? (
            <a
              href={safeExternalHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900/10 dark:bg-white/15 hover:bg-slate-900/20 dark:hover:bg-white/25 px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <span>Open</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : safeHashHref ? (
            <a
              href={safeHashHref}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900/10 dark:bg-white/15 hover:bg-slate-900/20 dark:hover:bg-white/25 px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors"
            >
              <span>Go</span>
              <ArrowRight className="w-3 h-3" />
            </a>
          ) : null}

          <button
            type="button"
            onClick={dismissBanner}
            aria-label="Dismiss announcement banner"
            className="rounded-lg p-1 hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
