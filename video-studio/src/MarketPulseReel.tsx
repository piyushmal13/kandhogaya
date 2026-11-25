import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface MarketPulseReelProps {
  symbol: string;
  session: string;
  headline: string;
  biasLabel: string;
  keyLevels: { label: string; price: string }[];
  riskRule: string;
}

export const MarketPulseReel: React.FC<MarketPulseReelProps> = ({
  symbol,
  session,
  headline,
  biasLabel,
  keyLevels,
  riskRule,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const slide = spring({ frame, fps, config: { damping: 20, stiffness: 100 } });
  const opacity = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: "clamp" });
  const progressPct = (frame / durationInFrames) * 100;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#06080D",
        color: "#F8FAFC",
        fontFamily: "Inter, system-ui, sans-serif",
        padding: "88px 56px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundImage:
          "radial-gradient(circle at 50% 18%, rgba(212, 175, 55, 0.14), transparent 55%)",
      }}
    >
      {/* Top Identifier */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.12)", paddingBottom: 24 }}>
        <div style={{ color: "#D4AF37", fontFamily: "monospace", fontSize: 28, fontWeight: 700, letterSpacing: 4 }}>
          IFXTRADES.COM
        </div>
        <div
          style={{
            padding: "8px 16px",
            border: "1px solid #38BDF8",
            backgroundColor: "#0E1A2B",
            color: "#38BDF8",
            fontFamily: "monospace",
            fontSize: 20,
            fontWeight: 700,
          }}
        >
          {session.toUpperCase()}
        </div>
      </div>

      {/* Main Vertical Framing */}
      <div style={{ opacity, transform: `translateY(${(1 - slide) * 40}px)`, display: "flex", flexDirection: "column", gap: 36 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <span style={{ fontSize: 84, fontWeight: 800, fontFamily: "monospace", letterSpacing: -3, color: "#D4AF37" }}>
            {symbol}
          </span>
          <span style={{ fontSize: 22, fontFamily: "monospace", color: "#10B981", letterSpacing: 2 }}>
            {biasLabel}
          </span>
        </div>

        <h1 style={{ fontSize: 56, fontWeight: 700, lineHeight: 1.15, margin: 0 }}>
          {headline}
        </h1>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {keyLevels.map((lvl) => (
            <div
              key={lvl.label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                backgroundColor: "#0D121D",
                border: "1px solid rgba(255,255,255,0.1)",
                padding: "28px 32px",
                borderRadius: 12,
              }}
            >
              <span style={{ fontSize: 24, color: "#CBD5E1", textTransform: "uppercase", fontFamily: "monospace" }}>
                {lvl.label}
              </span>
              <span style={{ fontSize: 38, fontWeight: 700, color: "#F8FAFC", fontFamily: "monospace" }}>
                {lvl.price}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            backgroundColor: "rgba(212, 175, 55, 0.1)",
            border: "1px solid rgba(212, 175, 55, 0.4)",
            padding: "28px 32px",
            borderRadius: 12,
          }}
        >
          <div style={{ fontSize: 20, fontFamily: "monospace", color: "#D4AF37", fontWeight: 700, marginBottom: 8 }}>
            RISK PROTOCOL
          </div>
          <div style={{ fontSize: 30, color: "#F8FAFC", lineHeight: 1.35 }}>
            {riskRule}
          </div>
        </div>
      </div>

      {/* Progress & Compliance */}
      <div>
        <div style={{ fontSize: 18, fontFamily: "monospace", color: "#64748B", marginBottom: 14, textAlign: "center" }}>
          RESEARCH DATA ONLY · NON-BROKER EXECUTION DESK
        </div>
        <div style={{ width: "100%", height: 6, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 3 }}>
          <div style={{ width: `${progressPct}%`, height: "100%", backgroundColor: "#D4AF37" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
