import React, { useEffect, useRef, useState } from 'react';
import { Cpu, Gamepad2, Monitor, Mouse } from 'lucide-react';
import { GamepadTester } from './hardwareLab/GamepadTester';
import { MonitorLab } from './hardwareLab/MonitorLab';
import { MouseTester } from './hardwareLab/MouseTester';

type HardwareLabTab = 'gamepad' | 'monitor' | 'mouse';

const LAB_TABS: {
  id: HardwareLabTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'gamepad', label: 'Gamepad & Drift Tester', icon: Gamepad2 },
  { id: 'monitor', label: 'Monitor Hz & Display Lab', icon: Monitor },
  { id: 'mouse', label: 'Mouse Polling & Click Tester', icon: Mouse },
];

export const HardwareLabPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<HardwareLabTab>('gamepad');
  const [isVisible, setIsVisible] = useState(true);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Cancel background rAF loops immediately when user scrolls this section out of view
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsVisible(entry.isIntersecting);
        }
      },
      { rootMargin: '80px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      id="hardware-lab"
      ref={containerRef}
      className="fluent-acrylic purple-glow-panel rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] dark:text-[#C084FC]">
            <Cpu className="w-3.5 h-3.5" />
            Browser Hardware Lab · Zero-Install Diagnostics
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            PC Hardware Lab
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Test controller stick drift and rumble, measure true monitor refresh rate and dead pixels, and audit mouse polling Hz or switch chatter locally in your browser.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="PC Hardware Lab tools"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-100/80 dark:bg-white/[0.03] p-1"
        >
          {LAB_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#7C3AED] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'gamepad' && <GamepadTester isSectionVisible={isVisible} />}
      {activeTab === 'monitor' && <MonitorLab isSectionVisible={isVisible} />}
      {activeTab === 'mouse' && <MouseTester />}
    </div>
  );
};
