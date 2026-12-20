import React from 'react';
import {
  AlertTriangle,
  Clock,
  Cpu,
  Layers,
  ShieldCheck,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  recommendedUpscalerHint,
  isPcRigComplete,
  type LivePerformanceTag,
  type PcRigProfile,
} from '../utils/pcCompatibility';
import { PORT_HEALTH_META, type PortHealthInfo } from '../data/portHealth';
import {
  formatUsdInCurrency,
  type CurrencyCode,
  type PriceHistoryAnalysis,
  type RedFlagWarning,
  type SubscriptionMatch,
} from '../data/gameIntelligence';

interface BeforeYouBuyCardProps {
  gameTitle: string;
  pcRig: PcRigProfile;
  perfTag: LivePerformanceTag | null;
  portHealth: PortHealthInfo;
  hoursLabel: string;
  redFlags: RedFlagWarning[];
  subs: SubscriptionMatch[];
  priceHistory: PriceHistoryAnalysis;
  currency: CurrencyCode;
  isSimulatingRig: boolean;
  onOpenRigModal: () => void;
}

export const BeforeYouBuyCard: React.FC<BeforeYouBuyCardProps> = ({
  gameTitle,
  pcRig,
  perfTag,
  portHealth,
  hoursLabel,
  redFlags,
  subs,
  priceHistory,
  currency,
  isSimulatingRig,
  onOpenRigModal,
}) => {
  const portMeta = PORT_HEALTH_META[portHealth.status];
  const rigReady = isPcRigComplete(pcRig);
  const upscalerAdvice = rigReady ? recommendedUpscalerHint(pcRig.gpuText) : 'DLSS / FSR / XeSS';
  const highFlags = redFlags.filter((f) => f.severity === 'high');

  const buyVerdictLabel =
    subs.length > 0
      ? `Play via ${subs[0].service}`
      : priceHistory.verdict === 'free'
        ? 'Free to Play'
        : priceHistory.verdict === 'buy_now'
          ? 'Buy Now (Strong Price)'
          : 'Wait for Sale / Wishlist';

  const buyVerdictColor =
    subs.length > 0
      ? 'text-[#6D28D9] dark:text-[#C084FC]'
      : priceHistory.verdict === 'buy_now' || priceHistory.verdict === 'free'
        ? 'text-emerald-700 dark:text-emerald-300'
        : 'text-amber-700 dark:text-amber-300';

  return (
    <section
      aria-label="60-Second Before You Buy Summary"
      className="fluent-acrylic purple-glow-panel rounded-2xl p-5 space-y-4 border border-purple-400/25"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-white/[0.08]">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#7C3AED] dark:text-[#C084FC]" />
          <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            60-Second &ldquo;Before You Buy&rdquo; Brief
          </h2>
        </div>
        <span className={`text-xs font-bold ${buyVerdictColor}`}>
          {buyVerdictLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {/* 1. Your PC Verdict */}
        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] p-3 space-y-1">
          <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Cpu className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
              {isSimulatingRig ? 'Simulated Rig' : 'Your PC Fit'}
            </span>
            <button
              type="button"
              onClick={onOpenRigModal}
              className="text-[10px] font-semibold text-[#6D28D9] dark:text-[#C084FC] hover:underline"
            >
              {rigReady ? 'Change' : 'Set'}
            </button>
          </div>
          {perfTag ? (
            <>
              <div className="font-mono font-bold text-slate-900 dark:text-white leading-snug">
                {perfTag.label}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300">
                Best upscaler: <span className="font-semibold">{upscalerAdvice}</span>
              </div>
            </>
          ) : (
            <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
              Set your PC or Test-Drive a build to see exact FPS &amp; upscaler advice.
            </div>
          )}
        </div>

        {/* 2. PC Port Health */}
        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] p-3 space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <ShieldCheck className={`w-3.5 h-3.5 ${portMeta.colorClass}`} />
            PC Port Health
          </div>
          <div className={`font-bold leading-snug ${portMeta.colorClass}`}>
            {portMeta.badgeLabel}
          </div>
          <div className="text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
            {portHealth.label}
          </div>
        </div>

        {/* 3. Time & Heads-Up */}
        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] p-3 space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Clock className="w-3.5 h-3.5 text-sky-500" />
            Time &amp; Gotchas
          </div>
          <div className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
            {hoursLabel}
          </div>
          <div className="text-[10px] text-slate-600 dark:text-slate-300 leading-snug flex items-start gap-1">
            {highFlags.length > 0 ? (
              <>
                <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                <span className="line-clamp-2">{highFlags[0].label}</span>
              </>
            ) : redFlags.length > 0 ? (
              <span className="line-clamp-2">{redFlags.length} note(s): {redFlags[0].label}</span>
            ) : (
              <span className="text-emerald-700 dark:text-emerald-300">Clean PC launch profile</span>
            )}
          </div>
        </div>

        {/* 4. Deal & Sub Guidance */}
        <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/75 dark:bg-white/[0.03] p-3 space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {subs.length > 0 ? (
              <Layers className="w-3.5 h-3.5 text-[#7C3AED] dark:text-[#C084FC]" />
            ) : (
              <Tag className="w-3.5 h-3.5 text-emerald-500" />
            )}
            Value Check
          </div>
          <div className="font-bold text-slate-900 dark:text-white leading-snug">
            {subs.length > 0 ? subs[0].service : priceHistory.headline}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-300 leading-snug">
            {priceHistory.verdict === 'free'
              ? `Play ${gameTitle} free right now`
              : `Est. low: ${formatUsdInCurrency(priceHistory.lowestUsd, currency)}`}
          </div>
        </div>
      </div>
    </section>
  );
};
