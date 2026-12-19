import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { registerSW } from 'virtual:pwa-register';

export const AppUpdateBanner: React.FC = () => {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [reloading, setReloading] = useState(false);
  const swUpdateFnRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const initialBuildIdRef = useRef<string | null>(null);

  useEffect(() => {
    let registrationRef: ServiceWorkerRegistration | undefined;
    let swPollTimer: number | null = null;

    const triggerSwCheck = () => {
      registrationRef?.update().catch(() => undefined);
    };

    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        setUpdateAvailable(true);
        setDismissed(false);
      },
      onRegisteredSW(_swUrl, registration) {
        registrationRef = registration;
        if (!registration) return;

        if (swPollTimer !== null) {
          window.clearInterval(swPollTimer);
        }
        // Check for background updates every 5 minutes while web or installed app is open
        swPollTimer = window.setInterval(() => {
          registration.update().catch(() => undefined);
        }, 5 * 60 * 1000);
      },
    });
    swUpdateFnRef.current = updateSW;

    const checkServerVersion = async () => {
      try {
        const res = await fetch('/api/app-version', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        if (!data.buildId) return;
        if (!initialBuildIdRef.current) {
          initialBuildIdRef.current = data.buildId;
          return;
        }
        if (data.buildId !== initialBuildIdRef.current) {
          triggerSwCheck();
          setUpdateAvailable(true);
          setDismissed(false);
        }
      } catch {
        // Offline or transient network hiccup
      }
    };

    void checkServerVersion();
    const versionTimer = window.setInterval(checkServerVersion, 5 * 60 * 1000);

    const handleResumeCheck = () => {
      if (document.visibilityState === 'visible') {
        triggerSwCheck();
        void checkServerVersion();
      }
    };
    window.addEventListener('focus', handleResumeCheck);
    document.addEventListener('visibilitychange', handleResumeCheck);

    return () => {
      if (swPollTimer !== null) {
        window.clearInterval(swPollTimer);
      }
      window.clearInterval(versionTimer);
      window.removeEventListener('focus', handleResumeCheck);
      document.removeEventListener('visibilitychange', handleResumeCheck);
    };
  }, []);

  if (!updateAvailable || dismissed) {
    return null;
  }

  const handleReloadNow = async () => {
    setReloading(true);
    try {
      if (swUpdateFnRef.current) {
        await swUpdateFnRef.current(true);
      }
    } catch {
      // Fall through to browser reload
    }
    window.location.reload();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-panel-pop fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-4 sm:right-4 sm:max-w-sm z-50 fluent-acrylic-elevated rounded-xl border border-purple-500/40 dark:border-purple-400/50 px-3.5 sm:px-4 py-2.5 sm:py-3 shadow-[0_16px_40px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.65),0_0_24px_rgba(147,51,234,0.4)] flex items-center gap-2.5 sm:gap-3"
    >
      <RefreshCw className={`w-4 h-4 text-[#6D28D9] dark:text-[#C084FC] shrink-0 ${reloading ? 'animate-spin' : ''}`} />
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold text-slate-900 dark:text-white">
          New GAMER&apos;s PARADISE update ready
        </div>
        <div className="text-[11px] text-slate-600 dark:text-slate-300">
          Updated automatically in the background.
        </div>
      </div>
      <button
        type="button"
        onClick={handleReloadNow}
        disabled={reloading}
        className="rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-3 py-1.5 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
      >
        {reloading ? 'Updating...' : 'Reload'}
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notification"
        className="rounded-md p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-white/[0.08] transition-colors shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
