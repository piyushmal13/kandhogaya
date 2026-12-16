import React, { useRef, useState } from "react";
import { Pause, Play, RotateCcw, GraduationCap } from "lucide-react";

const ACADEMY_CHAPTERS: ReadonlyArray<{
  id: string;
  label: string;
  timeSec: number;
  summary: string;
}> = [
  {
    id: "structure",
    label: "01 Structure",
    timeSec: 0.2,
    summary: "Free Track 01 manual covering London/NY sweeps and spread widening rules.",
  },
  {
    id: "math",
    label: "02 Risk Math",
    timeSec: 3.1,
    summary: "Volatility-adjusted lot equations keeping drawdowns below 4.5%.",
  },
  {
    id: "labs",
    label: "03 Tradebook Labs",
    timeSec: 6.1,
    summary: "Interactive quizzes and live MT5 playbook execution reviews.",
  },
  {
    id: "prop",
    label: "04 Prop Ready",
    timeSec: 9.1,
    summary: "5 complete tracks built for funded desks across desktop and mobile.",
  },
];

export interface AcademyVideoPlayerProps {
  compact?: boolean;
  className?: string;
}

export const AcademyVideoPlayer: React.FC<AcademyVideoPlayerProps> = ({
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
    if (t >= 9.0) next = 3;
    else if (t >= 6.0) next = 2;
    else if (t >= 3.0) next = 1;
    setActiveIdx((prev) => (prev === next ? prev : next));
  };

  const seekChapter = (idx: number) => {
    const ch = ACADEMY_CHAPTERS[idx];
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
          src="/videos/academy-explainer.mp4"
          poster="/videos/academy-explainer-poster.webp"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onTimeUpdate={handleTimeUpdate}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          aria-label="IFXTrades Trading Academy 12-second interactive overview"
          className="h-full w-full object-cover"
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 pb-2.5 pt-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-black/75 px-2.5 py-1 font-mono text-[10px] font-medium text-[#E6C25A] backdrop-blur-sm">
            <GraduationCap className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">{ACADEMY_CHAPTERS[activeIdx]?.label}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={restartVideo}
              aria-label="Restart academy overview video"
              title="Restart"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/70 hover:text-[#D4AF37]"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={togglePlayback}
              aria-label={isPlaying ? "Pause academy video" : "Play academy video"}
              title={isPlaying ? "Pause" : "Play"}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#D4AF37]/60 bg-[#D4AF37] text-[#05070B] transition-colors hover:bg-[#E6C25A]"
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

      <div
        role="tablist"
        aria-label="Academy video chapters"
        className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
      >
        {ACADEMY_CHAPTERS.map((ch, idx) => {
          const active = idx === activeIdx;
          return (
            <button
              key={ch.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => seekChapter(idx)}
              className={`min-h-[36px] cursor-pointer truncate rounded-lg border px-2.5 py-1 text-left font-mono text-[11px] font-medium transition-colors duration-150 ${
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
        <p className="text-xs leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
          {ACADEMY_CHAPTERS[activeIdx]?.summary}
        </p>
      )}
    </div>
  );
};
