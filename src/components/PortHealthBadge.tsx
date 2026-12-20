import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Wrench,
  ShieldAlert,
} from 'lucide-react';
import { PORT_HEALTH_META, type PortHealthInfo } from '../data/portHealth';

interface PortHealthBadgeProps {
  info: PortHealthInfo;
  compact?: boolean;
}

export const PortHealthBadge: React.FC<PortHealthBadgeProps> = ({ info, compact = false }) => {
  const [expanded, setExpanded] = useState(false);
  const meta = PORT_HEALTH_META[info.status];

  const StatusIcon =
    info.status === 'flawless'
      ? CheckCircle2
      : info.status === 'patched'
        ? CheckCircle2
        : info.status === 'needs-mod'
          ? Wrench
          : ShieldAlert;

  if (compact) {
    return (
      <div className={`rounded-xl border ${meta.borderClass} ${meta.bgClass} px-3 py-2 space-y-1`}>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className={`inline-flex items-center gap-1.5 font-bold ${meta.colorClass}`}>
            <StatusIcon className="w-3.5 h-3.5 shrink-0" />
            Port Health: {meta.badgeLabel}
          </span>
          <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
            {info.lastVerified}
          </span>
        </div>
        <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug line-clamp-2">
          {info.summary}
        </p>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border ${meta.borderClass} ${meta.bgClass} p-4 sm:p-5 space-y-2.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StatusIcon className={`w-4 h-4 shrink-0 ${meta.colorClass}`} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                Is the PC Port Fixed Yet?
              </span>
              <span aria-hidden="true" className="text-slate-400 dark:text-slate-500">·</span>
              <span className={`text-xs font-bold ${meta.colorClass}`}>
                {meta.badgeLabel}
              </span>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
              {info.label}
            </div>
          </div>
        </div>

        <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
          Verified {info.lastVerified}
        </span>
      </div>

      <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
        {info.summary}
      </p>

      {info.patchHistory && info.patchHistory.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:underline"
          >
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {expanded ? 'Hide Patch History' : `Patch History (${info.patchHistory.length})`}
          </button>

          {expanded && (
            <ul className="mt-2 space-y-1.5 border-t border-slate-300/40 dark:border-white/[0.1] pt-2">
              {info.patchHistory.map((item, idx) => (
                <li key={`${item.date}-${idx}`} className="flex items-start gap-2 text-[11px]">
                  <span className="font-mono font-semibold text-slate-900 dark:text-white shrink-0">
                    {item.date}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">·</span>
                  <span className="text-slate-700 dark:text-slate-300 leading-snug">{item.note}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {info.status === 'rough' && (
        <div className="flex items-center gap-1.5 text-[10px] font-medium text-rose-700 dark:text-rose-200 pt-0.5">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          Consider testing within Steam&apos;s 2-hour refund window on your specific hardware.
        </div>
      )}
    </div>
  );
};
