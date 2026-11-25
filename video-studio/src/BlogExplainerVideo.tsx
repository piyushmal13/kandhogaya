import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface BlogExplainerProps {
  category: string;
  title: string;
  subtitle: string;
  insights: string[];
  metrics: { label: string; value: string; delta: string }[];
  sourceDomain: string;
  audioSrc?: string;
}

export const BlogExplainerVideo: React.FC<BlogExplainerProps> = ({
  category,
  title,
  subtitle,
  insights,
  metrics,
  sourceDomain,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  const introProgress = spring({ frame, fps, config: { damping: 18, stiffness: 90 } });
  const progressPct = (frame / durationInFrames) * 100;

  const titleOpacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const activeInsightIdx = Math.min(
    Math.max(0, Math.floor((frame - 180) / 180)),
    Math.max(0, insights.length - 1)
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#06080D",
        color: "#F8FAFC",
        fontFamily: "Inter, system-ui, sans-serif",
        padding: 72,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundImage:
          "linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)",
        backgroundSize: "64px 64px",
      }}
    >
      {/* Top Institutional Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.12)", paddingBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <span
            style={{
              backgroundColor: "#0E1A2B",
              border: "1px solid #38BDF8",
              color: "#38BDF8",
              padding: "8px 18px",
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: 3,
              textTransform: "uppercase",
            }}
          >
            {category}
          </span>
          <span style={{ color: "#94A3B8", fontSize: 20, fontFamily: "monospace" }}>
            DESK RESEARCH BRIEFING
          </span>
        </div>
        <div style={{ color: "#D4AF37", fontSize: 26, fontWeight: 700, letterSpacing: 4, fontFamily: "monospace" }}>
          {sourceDomain.toUpperCase()}
        </div>
      </div>

      {/* Main Content Stage */}
      <div style={{ display: "flex", flexDirection: "column", gap: 36, opacity: titleOpacity, transform: `translateY(${(1 - introProgress) * 28}px)` }}>
        <div style={{ width: 96, height: 5, backgroundColor: "#D4AF37" }} />
        <h1 style={{ fontSize: 66, fontWeight: 700, lineHeight: 1.08, margin: 0, letterSpacing: -2 }}>
          {title}
        </h1>
        <p style={{ fontSize: 30, color: "#CBD5E1", lineHeight: 1.4, margin: 0, maxWidth: "85%" }}>
          {subtitle}
        </p>

        {/* Active Kinetic Key Insight Card */}
        {frame >= 150 && insights.length > 0 && (
          <div
            style={{
              backgroundColor: "#0D121D",
              border: "1px solid rgba(212, 175, 55, 0.45)",
              padding: "32px 40px",
              borderRadius: 12,
              marginTop: 12,
            }}
          >
            <div style={{ color: "#D4AF37", fontFamily: "monospace", fontSize: 20, fontWeight: 700, marginBottom: 12 }}>
              KEY TAKEAWAY {activeInsightIdx + 1} / {insights.length}
            </div>
            <div style={{ fontSize: 34, lineHeight: 1.35, color: "#F8FAFC", fontWeight: 500 }}>
              {insights[activeInsightIdx]}
            </div>
          </div>
        )}

        {/* Quantitative Strip */}
        <div style={{ display: "flex", gap: 24, marginTop: 8 }}>
          {metrics.map((m) => (
            <div
              key={m.label}
              style={{
                flex: 1,
                backgroundColor: "#0D121D",
                border: "1px solid rgba(255,255,255,0.1)",
                padding: "24px 28px",
                borderRadius: 10,
              }}
            >
              <div style={{ color: "#94A3B8", fontSize: 18, textTransform: "uppercase", letterSpacing: 2, fontFamily: "monospace" }}>
                {m.label}
              </div>
              <div style={{ color: "#D4AF37", fontSize: 44, fontWeight: 700, marginTop: 8, fontFamily: "monospace" }}>
                {m.value}
              </div>
              <div style={{ color: "#38BDF8", fontSize: 18, marginTop: 6, fontFamily: "monospace" }}>
                {m.delta}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Chapter Progress Bar */}
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: "#94A3B8", fontFamily: "monospace", marginBottom: 12 }}>
          <span>INFORMATIONAL RESEARCH ONLY — NOT INVESTMENT ADVICE</span>
          <span>{Math.round(progressPct)}%</span>
        </div>
        <div style={{ width: "100%", height: 6, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 4, overflow: "hidden" }}>
          <div style={{ width: `${progressPct}%`, height: "100%", backgroundColor: "#D4AF37" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
