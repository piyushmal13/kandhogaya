import React from "react";
import { Composition } from "remotion";
import { BlogExplainerVideo, type BlogExplainerProps } from "./BlogExplainerVideo";
import { MarketPulseReel, type MarketPulseReelProps } from "./MarketPulseReel";
import { TradebookForensicsReel } from "./TradebookForensicsReel";

const defaultExplainerProps: BlogExplainerProps = {
  category: "Macro Research",
  title: "FOMC Rate Path & XAUUSD Intraday Liquidity Mechanics",
  subtitle: "How Central Bank Policy Windows Distort Order Book Depth in Spot Gold",
  insights: [
    "Top-of-book XAUUSD depth contracts up to 68% in the final 90s prior to rate publication.",
    "Secondary sweeps cluster during the Q&A press conference window.",
    "Normalized ATR stop scaling prevents premature stop-out in spread expansion.",
  ],
  metrics: [
    { label: "Spread Expansion", value: "2.8x", delta: "90s Pre-Release" },
    { label: "Window Risk", value: "High", delta: "T-15m to T+45m" },
    { label: "Base Discipline", value: "0.45%", delta: "Max Equity Risk" },
  ],
  sourceDomain: "ifxtrades.com",
};

const defaultReelProps: MarketPulseReelProps = {
  symbol: "XAUUSD",
  session: "London-NY Overlap",
  headline: "Gold Tests Structural Highs Ahead of US CPI Print",
  biasLabel: "VOLATILITY REGIME ACTIVE",
  keyLevels: [
    { label: "Liquidity Magnet", price: "2,695.00" },
    { label: "Intraday Pivot", price: "2,664.50" },
    { label: "Invalidation Zone", price: "2,642.00" },
  ],
  riskRule: "Halve base size 30 mins prior to CPI print.",
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="BlogExplainerVideo"
        component={BlogExplainerVideo}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={defaultExplainerProps}
      />
      <Composition
        id="MarketPulseReel"
        component={MarketPulseReel}
        durationInFrames={450}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={defaultReelProps}
      />
      <Composition
        id="TradebookForensicsReel"
        component={TradebookForensicsReel}
        durationInFrames={360}
        fps={30}
        width={1080}
        height={1920}
        defaultProps={{
          traderAlias: "Prop Account #88",
          challengeSize: "$100K Eval",
          unprotectedDdPct: "-6.4% Breached",
          guardedNetPct: "+4.9% Passed",
          keyLessons: [
            "Hard cooldown triggered after 2 consecutive XAUUSD stops.",
            "Blocked Wednesday NFP impulse entry automatically.",
            "Clean execution edge preserved without lot escalation.",
          ],
        }}
      />
    </>
  );
};
