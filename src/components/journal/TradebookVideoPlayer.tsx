import React, { useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";

export interface TradebookVideoPlayerProps {
  compact?: boolean;
  className?: string;
}

/**
 * Direct embedded Tradebook Pro walkthrough player with studio voiceover & ambient audio.
 * Starts silently in-viewport per browser autoplay policy and toggles full audio on 1 tap.
 */
export const TradebookVideoPlayer: React.FC<TradebookVideoPlayerProps> = ({
  className = "",
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);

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

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    const nextMuted = !v.muted;
    v.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && v.paused) {
      void v.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  return (
    <div className={className}>
      <div className="group relative aspect-video w-full overflow-hidden rounded-xl border border-white/[0.12] bg-[#05070B] shadow-lg [[data-theme=pearl]_&]:border-slate-300">
        <video
          ref={videoRef}
          src="/videos/tradebook-explainer.mp4"
          poster="/videos/tradebook-explainer-poster.webp"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onClick={toggleMute}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onVolumeChange={() => {
            if (videoRef.current) setIsMuted(videoRef.current.muted);
          }}
          aria-label="IFXTrades Tradebook Pro walkthrough with voiceover"
          className="h-full w-full cursor-pointer object-cover"
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/75 via-black/25 to-transparent px-3 pb-2.5 pt-8">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? "Unmute walkthrough voiceover and music" : "Mute walkthrough audio"}
            className="pointer-events-auto inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border border-[#D4AF37]/55 bg-black/80 px-3 py-1 font-mono text-[11px] font-medium text-[#E6C25A] backdrop-blur-sm transition-colors hover:border-[#D4AF37] hover:bg-black"
          >
            {isMuted ? (
              <>
                <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Unmute audio</span>
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Audio on</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={togglePlayback}
            aria-label={isPlaying ? "Pause Tradebook walkthrough" : "Play Tradebook walkthrough"}
            title={isPlaying ? "Pause" : "Play"}
            className="pointer-events-auto inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#D4AF37]/60 bg-[#D4AF37] text-[#05070B] transition-colors hover:bg-[#E6C25A]"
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
