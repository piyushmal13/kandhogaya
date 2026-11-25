/**
 * Institutional UI Primitives (Magic-UI mechanics re-engineered for Bloomberg / Vantage / WikiFX visual authority)
 * - Sharp 1px hairlines, subtle metallic #D4AF37 border beams, tabular-nums counters, clean continuous tape.
 * - ZERO neon AI blurs, ZERO cartoonish gradients, ZERO rounded glow slop.
 */

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";

export const BorderBeam: React.FC<{
  className?: string;
  durationSec?: number;
}> = ({ className = "", durationSec = 7 }) => {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden ${className}`}
    >
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: durationSec, ease: "linear" }}
        style={{
          position: "absolute",
          inset: "-100%",
          background:
            "conic-gradient(from 0deg, transparent 0deg 315deg, rgba(212, 175, 55, 0.55) 335deg, rgba(56, 189, 248, 0.35) 350deg, transparent 360deg)",
        }}
      />
      <div className="absolute inset-[1px] rounded-[inherit] bg-[#0D121D]" />
    </div>
  );
};

export const NumberTicker: React.FC<{
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}> = ({ value, decimals = 0, prefix = "", suffix = "", className = "" }) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (!inView) return;
    const duration = 650;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, inView]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString(undefined, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}
      {suffix}
    </span>
  );
};

export const TerminalMarquee: React.FC<{
  items: React.ReactNode[];
  speedSec?: number;
  className?: string;
}> = ({ items, speedSec = 36, className = "" }) => {
  if (!items.length) return null;
  return (
    <div className={`relative flex overflow-hidden select-none ${className}`}>
      <motion.div
        className="flex shrink-0 items-center gap-6 pr-6"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ repeat: Infinity, duration: speedSec, ease: "linear" }}
      >
        {[...items, ...items].map((node, idx) => (
          <div key={idx} className="shrink-0">
            {node}
          </div>
        ))}
      </motion.div>
    </div>
  );
};

export const InstitutionalPanel: React.FC<{
  children: React.ReactNode;
  className?: string;
  withBeam?: boolean;
}> = ({ children, className = "", withBeam = false }) => {
  return (
    <div
      className={`relative rounded-xl border border-white/[0.08] bg-[#0D121D] ${
        withBeam ? "p-[1px]" : ""
      } ${className}`}
    >
      {withBeam && <BorderBeam />}
      <div className="relative z-10 h-full w-full">{children}</div>
    </div>
  );
};
