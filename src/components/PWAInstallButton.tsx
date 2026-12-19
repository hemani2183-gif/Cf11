import React, { useState } from 'react';
import { MonitorDown, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC<{ variant?: 'primary' | 'subtle' }> = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const buttonClassName =
    'inline-flex items-center justify-center gap-2.5 rounded-xl border border-red-300/35 bg-gradient-to-r from-[#EF4444] via-[#DC2626] to-[#E11D48] hover:from-[#F87171] hover:via-[#EF4444] hover:to-[#F43F5E] px-7 py-4 text-base font-bold text-white shadow-[0_0_28px_rgba(239,68,68,0.5)] hover:shadow-[0_0_40px_rgba(239,68,68,0.75)] transition-all duration-150 hover:-translate-y-0.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F87171]';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={buttonClassName}
      >
        <MonitorDown className="w-5 h-5 shrink-0" />
        Download GP now.
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={buttonClassName}
      >
        <MonitorDown className="w-5 h-5 shrink-0" />
        Download GP now.
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="fluent-acrylic-elevated w-full max-w-md rounded-xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              {isIOS ? 'Install on iPhone or iPad' : 'Install on Windows 10 / 11'}
            </h3>
            {isIOS ? (
              <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-decimal list-inside">
                <li>Tap the Share button in the Safari toolbar.</li>
                <li>Scroll down and choose Add to Home Screen.</li>
              </ol>
            ) : (
              <ol className="space-y-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed list-decimal list-inside">
                <li>Open GAMER&apos;s PARADISE in Microsoft Edge or Google Chrome.</li>
                <li>Click the App Install icon in the right side of the address bar.</li>
                <li>Confirm Install to pin GAMER&apos;s PARADISE to your Windows Taskbar or Start Menu.</li>
              </ol>
            )}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-4 py-2 text-sm font-medium text-white transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-400/30 bg-[#1F232B]/95 backdrop-blur-md px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span>Offline Mode — Showing cached shell</span>
    </div>
  );
};
