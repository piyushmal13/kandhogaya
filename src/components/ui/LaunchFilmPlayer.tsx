import React, { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";

export interface LaunchFilmPlayerProps {
  src: string;
  poster: string;
  ariaLabel: string;
  badgeLabel: string;
  className?: string;
}

/**
 * Borderless click-to-play launch film player:
 * - Starts paused on crisp poster frame (no autoplay, no volume/mute clutter).
 * - Clicking Play starts immediately with full voiceover & soundtrack enabled.
 * - Automatically pauses via IntersectionObserver when scrolled out of view.
 */
export const LaunchFilmPlayer: React.FC<LaunchFilmPlayerProps> = ({
  src,
  poster,
  ariaLabel,
  badgeLabel,
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    const v = videoRef.current;
    if (!el || !v || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting && !v.paused) {
            v.pause();
            setIsPlaying(false);
          }
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleTogglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.muted = false;
      v.volume = 1;
      void v
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  return (
    <div ref={containerRef} className={className}>
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#05070B]">
        <video
          ref={videoRef}
          src={src}
          poster={poster}
          playsInline
          preload="metadata"
          onClick={handleTogglePlay}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          aria-label={ariaLabel}
          className="h-full w-full cursor-pointer object-cover"
        />

        {!isPlaying && (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={`Play ${badgeLabel}`}
            className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/20 transition-colors hover:bg-black/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
          >
            <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-[#D4AF37] text-[#05070B] shadow-2xl transition-transform duration-150 hover:scale-105">
              <Play className="h-7 w-7 translate-x-[1.5px] fill-current" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
