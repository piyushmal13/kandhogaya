import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface TradebookForensicsReelProps {
  traderAlias: string;
  challengeSize: string;
  unprotectedDdPct: string;
  guardedNetPct: string;
  keyLessons: string[];
}

export const TradebookForensicsReel: React.FC<TradebookForensicsReelProps> = ({
  traderAlias,
  challengeSize,
  unprotectedDdPct,
  guardedNetPct,
  keyLessons,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerOpacity = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: "clamp" });
  const barProgress = spring({ frame: frame - 15, fps, config: { damping: 14 } });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#06080D",
        color: "#F8FAFC",
        padding: 64,
        fontFamily: "Inter, sans-serif",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      {/* Header */}
      <div style={{ opacity: headerOpacity }}>
        <div
          style={{
            display: "inline-block",
            padding: "10px 20px",
            borderRadius: 999,
            border: "1px solid rgba(212,175,55,0.45)",
            background: "rgba(212,175,55,0.12)",
            color: "#D4AF37",
            fontSize: 24,
            fontWeight: 800,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
          }}
        >
          IFX TRADEBOOK FORENSICS · {challengeSize}
        </div>
        <h1 style={{ fontSize: 64, fontWeight: 900, marginTop: 28, lineHeight: 1.08 }}>
          Why Discipline Saves Prop Challenges ({traderAlias})
        </h1>
      </div>

      {/* Comparison Split Bars */}
      <div
        style={{
          background: "#0D121D",
          borderRadius: 28,
          border: "1px solid rgba(212,175,55,0.28)",
          padding: 44,
          display: "flex",
          flexDirection: "column",
          gap: 32,
        }}
      >
        <div>
          <div style={{ fontSize: 26, color: "#FCA5A5", fontWeight: 700, marginBottom: 12 }}>
            Without Circuit Breaker (Revenge Lot Spike) — {unprotectedDdPct}
          </div>
          <div style={{ height: 34, borderRadius: 12, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
            <div style={{ width: `${Math.round(88 * barProgress)}%`, height: "100%", background: "#F43F5E" }} />
          </div>
        </div>

        <div>
          <div style={{ fontSize: 26, color: "#6EE7B7", fontWeight: 700, marginBottom: 12 }}>
            With IFX Lockout + Bad-Day Pre-Warning — {guardedNetPct}
          </div>
          <div style={{ height: 34, borderRadius: 12, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
            <div style={{ width: `${Math.round(74 * barProgress)}%`, height: "100%", background: "#10B981" }} />
          </div>
        </div>
      </div>

      {/* Key Rules Footer */}
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {keyLessons.slice(0, 3).map((item, idx) => (
          <div
            key={idx}
            style={{
              background: "#0D121D",
              borderLeft: "5px solid #D4AF37",
              padding: "20px 26px",
              borderRadius: 14,
              fontSize: 28,
              color: "#CBD5E1",
            }}
          >
            {item}
          </div>
        ))}
        <div style={{ marginTop: 12, fontSize: 22, color: "#64748B", fontWeight: 600 }}>
          ifxtrades.com/journal · Non-Custodial Execution Diary ($10 Pass)
        </div>
      </div>
    </AbsoluteFill>
  );
};
