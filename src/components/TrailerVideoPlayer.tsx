import React, { useEffect, useId, useRef, useState } from 'react';
import Hls from 'hls.js';
import type { SteamTrailerInfo } from '../data/studioGames';
import { setTrailerDucking } from '../utils/ambientAudioEngine';

interface TrailerVideoPlayerProps {
  trailer: SteamTrailerInfo;
  fallbackPoster: string;
  compactPreview?: boolean;
  autoPlayMuted?: boolean;
  mutedOverride?: boolean;
  hideControls?: boolean;
  className?: string;
}

export const TrailerVideoPlayer: React.FC<TrailerVideoPlayerProps> = ({
  trailer,
  fallbackPoster,
  compactPreview = false,
  autoPlayMuted = false,
  mutedOverride,
  hideControls = false,
  className = '',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const playerId = useId();
  const [playbackError, setPlaybackError] = useState(false);

  const syncDucking = () => {
    const video = videoRef.current;
    const isAudiblyPlaying = Boolean(video && !video.paused && !video.ended && !video.muted);
    setTrailerDucking(`trailer-${playerId}`, isAudiblyPlaying);
  };

  useEffect(() => {
    return () => {
      setTrailerDucking(`trailer-${playerId}`, false);
    };
  }, [playerId]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || mutedOverride === undefined) return;
    video.muted = mutedOverride;
    syncDucking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mutedOverride]);

  useEffect(() => {
    setPlaybackError(false);
    const video = videoRef.current;
    if (!video) return;

    let hlsInstance: Hls | null = null;
    const directFile = trailer.mp4Url || trailer.webmUrl;

    const tryAutoPlay = () => {
      if (autoPlayMuted) {
        video.muted = mutedOverride ?? true;
        const p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => undefined);
        }
      }
    };

    if (trailer.hlsUrl && Hls.isSupported()) {
      hlsInstance = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
      });
      hlsInstance.loadSource(trailer.hlsUrl);
      hlsInstance.attachMedia(video);
      hlsInstance.on(Hls.Events.MANIFEST_PARSED, tryAutoPlay);
      hlsInstance.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (directFile) {
            hlsInstance?.destroy();
            video.src = directFile;
            tryAutoPlay();
          } else {
            setPlaybackError(true);
          }
        }
      });
    } else if (trailer.hlsUrl && video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = trailer.hlsUrl;
      tryAutoPlay();
    } else if (directFile) {
      video.src = directFile;
      tryAutoPlay();
    } else {
      setPlaybackError(true);
    }

    return () => {
      if (hlsInstance) {
        hlsInstance.destroy();
      }
      setTrailerDucking(`trailer-${playerId}`, false);
      video.removeAttribute('src');
      video.load();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trailer, autoPlayMuted, playerId]);

  if (playbackError) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-2 bg-[#0E0D13] ${
          compactPreview ? 'p-3' : 'p-6'
        } text-center ${className}`}
      >
        <img
          src={trailer.thumbnail || fallbackPoster}
          alt={trailer.name}
          referrerPolicy="no-referrer"
          className={`${compactPreview ? 'max-h-28' : 'max-h-48'} rounded-lg object-cover opacity-80`}
        />
        <p className="text-[11px] text-slate-300">
          {compactPreview
            ? 'Trailer preview unavailable in this browser.'
            : 'Stream unavailable in this browser — select a screenshot below or open the official store link.'}
        </p>
      </div>
    );
  }

  return (
    <video
      ref={videoRef}
      controls={!hideControls}
      muted={mutedOverride ?? autoPlayMuted}
      autoPlay={autoPlayMuted}
      loop={compactPreview}
      playsInline
      preload={compactPreview ? 'auto' : 'metadata'}
      poster={trailer.thumbnail || fallbackPoster}
      className={`w-full h-full ${compactPreview ? 'object-cover' : 'object-contain'} bg-black ${className}`}
      onPlay={syncDucking}
      onPause={syncDucking}
      onEnded={syncDucking}
      onVolumeChange={syncDucking}
      onError={() => {
        setTrailerDucking(`trailer-${playerId}`, false);
        setPlaybackError(true);
      }}
    />
  );
};
