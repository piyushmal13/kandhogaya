import React, { useRef, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles } from "lucide-react";

const CHAPTERS: ReadonlyArray<{
  id: string;
  label: string;
  timeSec: number;
  summary: string;
}> = [
  {
    id: "leaks",
    label: "01 Risk Leaks",
    timeSec: 0.2,
    summary: "Flags No-SL trades & oversized revenge sizing before drawdown breaches.",
  },
  {
    id: "sync",
    label: "02 MT4/MT5 Sync",
    timeSec: 3.6,
    summary: "Pairs 90–365d entry & exit deals via Read-Only Bridge, EA, or CSV/PDF.",
  },
  {
    id: "forensics",
    label: "03 Edge Math",
    timeSec: 7.2,
    summary: "Audits fill-derived equity, MAE/MFE stops, and London/NY killzones.",
  },
  {
    id: "guard",
    label: "04 Prop Guard",
    timeSec: 10.6,
    summary: "Pre-trade position sizing + 30 AI execution debriefs for $10 / 30d.",
  },
];

export interface TradebookVideoPlayerProps {
  compact?: boolean;
  className?: string;
}

export const TradebookVideoPlayer: React.FC<TradebookVideoPlayerProps> = ({
  compact = false,
  className = "",
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const t = v.currentTime || 0;
    let next = 0;
    if (t >= 10.5) next = 3;
    else if (t >= 7.0) next = 2;
    else if (t >= 3.5) next = 1;
    setActiveIdx((prev) => (prev === next ? prev : next));
  };

  const seekChapter = (idx: number) => {
    const ch = CHAPTERS[idx];
    const v = videoRef.current;
    if (!ch || !v) return;
    v.currentTime = ch.timeSec;
    setActiveIdx(idx);
    if (v.paused) {
      void v.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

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

  const restartVideo = () => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = 0;
    setActiveIdx(0);
    void v.play().then(() => setIsPlaying(true)).catch(() => {});
  };

  return (
    <div className={`space-y-2.5 ${className}`}>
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
          onTimeUpdate={handleTimeUpdate}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          aria-label="IFXTrades Tradebook Pro 14-second walkthrough video"
          className="h-full w-full object-cover"
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 pb-2.5 pt-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-black/75 px-2.5 py-1 font-mono text-[10px] font-medium text-[#E6C25A] backdrop-blur-sm">
            <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{CHAPTERS[activeIdx]?.label}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={restartVideo}
              aria-label="Restart walkthrough video"
              title="Restart"
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/70 hover:text-[#D4AF37]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={togglePlayback}
              aria-label={isPlaying ? "Pause walkthrough video" : "Play walkthrough video"}
              title={isPlaying ? "Pause" : "Play"}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[#D4AF37]/60 bg-[#D4AF37] text-[#05070B] transition-colors hover:bg-[#E6C25A]"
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

      {/* Chapter Seek Strip */}
      <div
        role="tablist"
        aria-label="Video chapters"
        className={`grid gap-1.5 ${compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-4"}`}
      >
        {CHAPTERS.map((ch, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => seekChapter(idx)}
              className={`min-h-[34px] cursor-pointer truncate rounded-lg border px-2.5 py-1 text-left font-mono text-[10px] font-medium transition-colors duration-150 ${
                active
                  ? "border-[#D4AF37]/70 bg-[#D4AF37]/15 text-[#F8FAFC] [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-slate-900"
                  : "border-white/[0.08] bg-[#05070B] text-[#9CA3AF] hover:border-white/25 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-600"
              }`}
            >
              {ch.label}
            </button>
          );
        })}
      </div>
      {!compact && (
        <p className="text-[11px] leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
          {CHAPTERS[activeIdx]?.summary}
        </p>
      )}
    </div>
  );
};
