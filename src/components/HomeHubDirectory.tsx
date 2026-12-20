import React, { useMemo } from 'react';
import {
  ArrowRight,
  Compass,
  Cpu,
  Gamepad2,
  Package,
  Tag,
  Trophy,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { getGotyMeta } from '../data/studioGames';
import type { HubPageId } from '../types/navigation';
import { playClickSnap } from '../utils/uiAudio';

interface HomeHubDirectoryProps {
  onSelectPage: (page: HubPageId) => void;
}

export const HomeHubDirectory: React.FC<HomeHubDirectoryProps> = ({
  onSelectPage,
}) => {
  const { allEntries, studios } = useCatalog();

  const gotyCount = useMemo(
    () => allEntries.filter(({ game }) => Boolean(getGotyMeta(game))).length,
    [allEntries]
  );

  const cards: {
    id: HubPageId;
    title: string;
    kicker: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    isGoty?: boolean;
  }[] = [
    {
      id: 'goty',
      title: 'Game of the Year Hall of Fame',
      kicker: `${gotyCount} Golden PC Masterpieces`,
      description:
        'Browse official Game of the Year winners in gilded cards with live pricing, rig checks, and instant Quick View.',
      icon: Trophy,
      isGoty: true,
    },
    {
      id: 'games',
      title: 'Games & Developer Library',
      kicker: `${allEntries.length} PC Games · ${studios.length} Studios`,
      description:
        'Explore curated storefront shelves, filter by publisher, compare titles, and view live Steam deals.',
      icon: Gamepad2,
    },
    {
      id: 'pc-hardware',
      title: 'PC Specs & Hardware Lab',
      kicker: 'Rig Profiler · Simulator · Diagnostics',
      description:
        'Save your GPU/CPU specs for FPS badges, test-drive builds, audit controller drift, monitor Hz, and mouse polling.',
      icon: Cpu,
    },
    {
      id: 'discovery-lab',
      title: 'Discovery Lab',
      kicker: 'Daily Puzzle · Versus · Spin-the-Wheel',
      description:
        'Play today’s Guess the Game screenshot puzzle, vote in weekly showdowns, spin the AAA wheel, or host squad rooms.',
      icon: Compass,
    },
    {
      id: 'deals-news',
      title: 'Deals & News Radar',
      kicker: 'Steam Seasonal Sales · Free Weekends',
      description:
        'Track live Steam countdowns, historical lows, free giveaways, and set price-drop Discord/email alerts.',
      icon: Tag,
    },
    {
      id: 'apps-builds',
      title: 'Apps, Builds & Winget Kit',
      kicker: 'Windows 64-Bit Vault',
      description:
        'Download curated Windows gaming tools and generate one-click winget setup commands for fresh PCs.',
      icon: Package,
    },
  ];

  return (
    <section
      aria-labelledby="hub-directory-heading"
      className="mx-auto max-w-[1280px] px-3 sm:px-6 pt-2 pb-4 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
            Dedicated Hub Pages
          </div>
          <h2
            id="hub-directory-heading"
            className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white"
          >
            Jump Straight to Any Section
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          Every major tool and showcase lives on its own focused page—switch anytime from the menu bar above.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                playClickSnap();
                onSelectPage(card.id);
              }}
              className={`group text-left rounded-2xl p-4 sm:p-5 transition-all duration-200 hover:-translate-y-0.5 flex flex-col justify-between gap-3 ${
                card.isGoty
                  ? 'gp-goty-card gp-goty-sheen'
                  : 'fluent-acrylic border border-slate-200 dark:border-purple-300/15 hover:border-[#7C3AED]/60 dark:hover:border-[#C084FC]/50'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold ${
                      card.isGoty
                        ? 'text-amber-900 dark:text-[#FFD700]'
                        : 'text-[#6D28D9] dark:text-[#C084FC]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {card.kicker}
                  </span>
                  <ArrowRight
                    className={`w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 ${
                      card.isGoty
                        ? 'text-amber-800 dark:text-[#FFD700]'
                        : 'text-slate-400 group-hover:text-[#7C3AED] dark:group-hover:text-[#C084FC]'
                    }`}
                  />
                </div>
                <h3
                  className={`text-base font-bold ${
                    card.isGoty
                      ? 'text-amber-950 dark:text-[#FFF3B0]'
                      : 'text-slate-900 dark:text-white group-hover:text-[#6D28D9] dark:group-hover:text-[#E9D5FF]'
                  }`}
                >
                  {card.title}
                </h3>
                <p
                  className={`text-xs leading-relaxed ${
                    card.isGoty
                      ? 'text-amber-950/80 dark:text-amber-100/75'
                      : 'text-slate-600 dark:text-slate-300/90'
                  }`}
                >
                  {card.description}
                </p>
              </div>
              <div
                className={`text-xs font-semibold inline-flex items-center gap-1 pt-1 ${
                  card.isGoty
                    ? 'text-amber-900 dark:text-[#FFD700]'
                    : 'text-[#6D28D9] dark:text-[#C084FC]'
                }`}
              >
                Open Page
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
