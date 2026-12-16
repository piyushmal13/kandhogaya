import React, { useRef, useState } from "react";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";

export interface LaunchFilmPlayerProps {
  src: string;
  poster: string;
  ariaLabel: string;
  badgeLabel: string;
  className?: string;
}

/**
 * Shared 16:9 launch film player for flagship product & academy explainers.
 * Autoplays silently in-viewport per browser autoplay rules, and on first sound
 * activation rewinds early playback cleanly so the listener catches the opening hook.
 */
export const LaunchFilmPlayer: React.FC<LaunchFilmPlayerProps> = ({
  src,
  poster,
  ariaLabel,
  badgeLabel,
  className = "",
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [progressPct, setProgressPct] = useState(0);

  const togglePlayback = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const toggleSound = () => {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    if (!nextMuted) {
      v.volume = 1;
      if (v.currentTime > 2.5) {
        v.currentTime = 0;
      }
      if (v.paused) {
        void v.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    }
    setIsMuted(nextMuted);
  };

  const restartWithSound = () => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    v.muted = false;
    v.volume = 1;
    setIsMuted(false);
    void v.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  return (
    <div className={className}>
      <div className="group relative aspect-video w-full overflow-hidden rounded-xl border border-white/[0.12] bg-[#05070B] shadow-lg [[data-theme=pearl]_&]:border-slate-300">
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onClick={toggleSound}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onTimeUpdate={() => {
            const v = videoRef.current;
            if (v && Number.isFinite(v.duration) && v.duration > 0) {
              setProgressPct((v.currentTime / v.duration) * 100);
            }
          }}
          onVolumeChange={() => {
            if (videoRef.current) setIsMuted(videoRef.current.muted);
          }}
          aria-label={ariaLabel}
          className="h-full w-full cursor-pointer object-cover"
        />

        {/* Subtle progress hairline along bottom edge */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/15">
          <div
            className="h-full bg-[#D4AF37] transition-[width] duration-150"
            style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
          />
        </div>

        {/* Interactive control overlay */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/85 via-black/35 to-transparent px-3 pb-3 pt-10">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={isMuted ? `Play ${badgeLabel} with voiceover audio` : `Mute ${badgeLabel} audio`}
              className={`pointer-events-auto inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold backdrop-blur-sm transition-colors ${
                isMuted
                  ? "border-[#D4AF37] bg-[#D4AF37] text-[#05070B] shadow-md shadow-[#D4AF37]/25 hover:bg-[#E6C25A]"
                  : "border-[#D4AF37]/55 bg-black/80 text-[#E6C25A] hover:border-[#D4AF37] hover:bg-black"
              }`}
            >
              {isMuted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Tap for Voiceover</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Voiceover On</span>
                </>
              )}
            </button>

            {!isMuted && (
              <button
                type="button"
                onClick={restartWithSound}
                aria-label="Restart film with audio"
                title="Restart from 0:00"
                className="pointer-events-auto inline-flex h-[34px] w-[34px] cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-[#E2E8F0] backdrop-blur-sm transition-colors hover:border-[#D4AF37]/60 hover:text-[#E6C25A]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={togglePlayback}
            aria-label={isPlaying ? `Pause ${badgeLabel}` : `Play ${badgeLabel}`}
            title={isPlaying ? "Pause" : "Play"}
            className="pointer-events-auto inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/80 text-[#F8FAFC] backdrop-blur-sm transition-colors hover:border-[#D4AF37] hover:text-[#E6C25A]"
          >
            {isPlaying ? (
              <Pause className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 translate-x-[0.5px]" strokeWidth={2} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
