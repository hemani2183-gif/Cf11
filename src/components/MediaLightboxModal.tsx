import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { GotyBadge } from './GotyBadge';

interface MediaLightboxModalProps {
  open: boolean;
  items: string[];
  initialIndex: number;
  title: string;
  isGoty?: boolean;
  gotyYear?: number;
  gotyAward?: string;
  onClose: () => void;
}

export const MediaLightboxModal: React.FC<MediaLightboxModalProps> = ({
  open,
  items,
  initialIndex,
  title,
  isGoty = false,
  gotyYear,
  gotyAward,
  onClose,
}) => {
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(
      Math.max(0, Math.min(initialIndex, Math.max(0, items.length - 1)))
    );
    setZoomed(false);
  }, [open, initialIndex, items.length]);

  useEffect(() => {
    if (!open || items.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setZoomed(false);
        setActiveIndex((prev) => (prev + 1) % items.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setZoomed(false);
        setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items.length, onClose]);

  if (!open || items.length === 0) return null;

  const currentUrl = items[activeIndex] || items[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${title} media gallery`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col justify-between bg-black/92 backdrop-blur-md p-3 sm:p-6"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="mx-auto w-full max-w-6xl flex items-center justify-between gap-3 text-white"
      >
        <div className="min-w-0">
          <div className={`text-xs font-mono tabular-nums ${isGoty ? 'text-amber-300' : 'text-purple-300'}`}>
            Screenshot {activeIndex + 1} / {items.length}
          </div>
          <div className="flex items-center gap-2.5 min-w-0">
            <h3 className={`text-sm sm:text-base font-bold truncate ${isGoty ? 'gp-gold-text' : ''}`}>{title}</h3>
            {isGoty && <GotyBadge year={gotyYear} award={gotyAward} compact />}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            aria-label={zoomed ? 'Reset zoom' : 'Zoom in'}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.08] hover:bg-white/[0.18] px-3 py-1.5 text-xs font-medium text-white transition-colors"
          >
            {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            <span className="hidden sm:inline">{zoomed ? 'Fit' : 'Zoom'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lightbox"
            className="rounded-xl border border-white/20 bg-white/[0.08] hover:bg-[#7C3AED] p-2 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Image Stage */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative mx-auto w-full max-w-6xl flex-1 my-3 flex items-center justify-center overflow-hidden"
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoomed(false);
              setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
            }}
            aria-label="Previous screenshot"
            className="absolute left-2 sm:left-4 z-20 rounded-full border border-white/20 bg-black/70 hover:bg-[#7C3AED] p-2.5 text-white transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div className="w-full h-full flex items-center justify-center overflow-auto p-2">
          <img
            src={currentUrl}
            alt={`${title} screenshot ${activeIndex + 1}`}
            referrerPolicy="no-referrer"
            onClick={() => setZoomed((z) => !z)}
            className={`max-h-[72vh] rounded-xl object-contain select-none transition-transform duration-300 cursor-zoom-in ${
              isGoty
                ? 'border-2 border-[#FFD700]/75 shadow-[0_0_32px_rgba(245,158,11,0.42),0_0_72px_rgba(255,215,0,0.22)]'
                : ''
            } ${
              zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
            }`}
          />
        </div>

        {items.length > 1 && (
          <button
            type="button"
            onClick={() => {
              setZoomed(false);
              setActiveIndex((prev) => (prev + 1) % items.length);
            }}
            aria-label="Next screenshot"
            className="absolute right-2 sm:right-4 z-20 rounded-full border border-white/20 bg-black/70 hover:bg-[#7C3AED] p-2.5 text-white transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      {items.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="gp-no-scrollbar mx-auto w-full max-w-4xl flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-1"
        >
          {items.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => {
                setZoomed(false);
                setActiveIndex(idx);
              }}
              aria-label={`View screenshot ${idx + 1}`}
              className={`relative shrink-0 w-20 sm:w-24 aspect-[16/9] rounded-lg overflow-hidden border transition-all ${
                idx === activeIndex
                  ? isGoty
                    ? 'border-[#FFD700] ring-2 ring-amber-400/70 opacity-100 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                    : 'border-[#C084FC] ring-2 ring-[#C084FC]/60 opacity-100'
                  : 'border-white/20 opacity-60 hover:opacity-100'
              }`}
            >
              <img
                src={url}
                alt={`${title} thumb ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
