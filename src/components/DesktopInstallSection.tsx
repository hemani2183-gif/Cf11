import React, { useEffect, useState } from 'react';
import { Layers, Link2, MessageSquare } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { CornerGamingSticker } from './GamingStickers';

const DESKTOP_SECTION_CHARACTERS = [
  { id: 'wukong-desktop', src: '/assets/avatars/wukong.png' },
  { id: 'geralt-desktop', src: '/assets/avatars/geralt.png' },
  { id: 'master-chief-desktop', src: '/assets/avatars/master_chief.png' },
  { id: 'spider-man-desktop', src: '/assets/avatars/spider_man.png' },
  { id: 'aloy-desktop', src: '/assets/avatars/aloy.png' },
];

export const DesktopInstallSection: React.FC = () => {
  const [charIdx, setCharIdx] = useState(0);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      setCharIdx((prev) => (prev + 1) % DESKTOP_SECTION_CHARACTERS.length);
    }, 11000);
    return () => window.clearInterval(timer);
  }, []);

  const currentChar =
    DESKTOP_SECTION_CHARACTERS[charIdx % DESKTOP_SECTION_CHARACTERS.length];

  return (
    <section id="desktop-app" className="mx-auto max-w-[1280px] px-3 sm:px-6 py-8 sm:py-10">
      <div className="fluent-acrylic rounded-2xl p-5 sm:p-8 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative overflow-hidden">
        <img
          key={currentChar.id}
          src={currentChar.src}
          alt=""
          loading="lazy"
          aria-hidden="true"
          draggable={false}
          style={{
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.95) 55%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.95) 55%, rgba(0,0,0,0) 100%)',
          }}
          className="animate-soft-reveal pointer-events-none select-none hidden sm:block absolute right-2 bottom-0 h-[92%] w-auto object-contain object-right-bottom opacity-30 dark:opacity-70 drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 w-[76%] bg-gradient-to-r from-white/85 via-white/65 to-transparent dark:from-[#161224]/92 dark:via-[#161224]/75 dark:to-transparent z-0"
        />
        <div className="lg:col-span-7 space-y-3 relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="text-xs font-medium text-[#6D28D9] dark:text-[#C084FC]">
              Windows 10 / 11 Desktop Experience
            </div>
            <CornerGamingSticker defaultStickerId="wasd" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
            Run GAMER&apos;s PARADISE as a standalone Windows app
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            Install directly from Microsoft Edge or Google Chrome to launch in a clean, borderless Windows desktop window pinnable to your Start Menu and Taskbar.
          </p>
          <div className="pt-2">
            <PWAInstallButton variant="primary" />
          </div>
        </div>

        {/* Modular Expansion Roadmap inside the Template */}
        <div className="lg:col-span-5 relative z-10 lg:pr-24 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-white/[0.08] pt-6 lg:pt-0 lg:pl-8 space-y-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Ready for your next additions
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-3">
              <Link2 className="w-4 h-4 text-[#6D28D9] dark:text-[#C084FC] mt-0.5 shrink-0" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Custom Mirror &amp; GCS Links</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Attach multiple download mirrors per release</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MessageSquare className="w-4 h-4 text-[#6D28D9] dark:text-[#C084FC] mt-0.5 shrink-0" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Community Comments</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Signed-in user discussion threads on every release</div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Layers className="w-4 h-4 text-[#6D28D9] dark:text-[#C084FC] mt-0.5 shrink-0" />
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">Custom Sections</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Additional guides, changelogs, and user collections</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
