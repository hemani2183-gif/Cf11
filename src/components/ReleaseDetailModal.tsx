import React, { useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  ImagePlus,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatBytes,
  formatReleaseDate,
  type ReleaseItem,
} from '../types/release';
import { ReleaseCoverImage } from './ReleaseCoverImage';
import { copyTextReliable } from '../utils/clipboard';

interface ReleaseDetailModalProps {
  release: ReleaseItem | null;
  isOwner: boolean;
  deleting: boolean;
  onClose: () => void;
  onEdit: (release: ReleaseItem) => void;
  onChangeImage?: (release: ReleaseItem) => void;
  onDelete: (release: ReleaseItem) => void;
}

function getSafeHref(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (/^\/api\/files\/[a-zA-Z0-9_-]+$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

export const ReleaseDetailModal: React.FC<ReleaseDetailModalProps> = ({
  release,
  isOwner,
  deleting,
  onClose,
  onEdit,
  onChangeImage,
  onDelete,
}) => {
  const [copiedHash, setCopiedHash] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!release) return null;

  const safeHref = getSafeHref(release.downloadUrl);

  const handleCopySha = async () => {
    if (!release.sha256) return;
    const ok = await copyTextReliable(release.sha256);
    if (ok) {
      setCopiedHash(true);
      window.setTimeout(() => setCopiedHash(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="release-detail-title"
        className="fluent-acrylic-elevated w-full max-w-2xl rounded-2xl overflow-hidden my-auto animate-panel-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Cover */}
        <div className="relative h-52 sm:h-60 bg-[#101216] border-b border-slate-200 dark:border-white/[0.08]">
          <ReleaseCoverImage
            coverImageUrl={release.coverImageUrl}
            title={release.title}
            category={release.category}
            downloadUrl={release.downloadUrl}
            alt={release.title}
            className="w-full h-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 dark:from-[#191C22] via-transparent to-black/25" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close release details"
            className="absolute top-4 right-4 rounded-lg bg-black/55 hover:bg-black/75 border border-white/15 p-2 text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="text-[#6D28D9] dark:text-[#C084FC] font-medium">
                {CATEGORY_LABELS[release.category]}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{release.version}</span>
              <span aria-hidden="true">·</span>
              <span>{release.targetOs}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatReleaseDate(release.updatedAt)}</span>
            </div>

            <h2
              id="release-detail-title"
              className="text-2xl font-bold text-slate-900 dark:text-white leading-tight"
            >
              {release.title}
            </h2>
          </div>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {release.summary}
          </p>

          {/* Package Specs */}
          <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-slate-50/90 dark:bg-white/[0.03] p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Package Name</div>
                <div className="mt-1 font-mono text-slate-900 dark:text-slate-100 truncate">
                  {release.fileName || 'External Release'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">File Size</div>
                <div className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {formatBytes(release.fileSizeBytes)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Delivery Source</div>
                <div className="mt-1 text-slate-900 dark:text-slate-100">
                  {release.deliveryType === 'upload'
                    ? 'Direct Hosted File'
                    : 'External / Cloud Link'}
                </div>
              </div>
            </div>

            {release.sha256 && (
              <div className="pt-3 border-t border-slate-200 dark:border-white/[0.06] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">SHA-256 Checksum</div>
                  <div className="mt-0.5 font-mono text-xs text-slate-700 dark:text-slate-200 truncate">
                    {release.sha256}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopySha}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.05] hover:bg-slate-100 dark:hover:bg-white/[0.1] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors shrink-0"
                >
                  {copiedHash ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Hash
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-3">
              {safeHref ? (
                release.deliveryType === 'upload' ? (
                  <a
                    href={safeHref}
                    download={release.fileName || true}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <ArrowDownToLine className="w-4 h-4" />
                    Download File
                  </a>
                ) : (
                  <a
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#7C3AED] hover:bg-[#8B5CF6] px-5 py-2.5 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open Download Link
                  </a>
                )
              ) : (
                <span className="text-xs text-amber-600 dark:text-amber-300">
                  Download URL unavailable
                </span>
              )}
            </div>

            {isOwner && (
              <div className="flex flex-wrap items-center gap-2">
                {onChangeImage && (
                  <button
                    type="button"
                    onClick={() => onChangeImage(release)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-purple-400/40 dark:border-purple-300/30 bg-purple-500/10 dark:bg-purple-500/15 hover:bg-purple-500/20 dark:hover:bg-purple-500/30 px-3.5 py-2 text-xs font-medium text-purple-700 dark:text-purple-100 transition-colors"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    Change Image
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(release)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/12 bg-slate-100 dark:bg-white/[0.05] hover:bg-slate-200 dark:hover:bg-white/[0.1] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/35 dark:border-red-400/25 bg-red-500/10 hover:bg-red-500/20 px-3.5 py-2 text-xs font-medium text-red-700 dark:text-red-200 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => onDelete(release)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3.5 py-2 text-xs font-medium text-white transition-colors disabled:opacity-50"
                  >
                    {deleting ? 'Deleting...' : 'Confirm Delete'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
