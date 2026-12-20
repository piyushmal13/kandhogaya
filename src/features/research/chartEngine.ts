import type { BacktestTrade, Candle } from "../../lib/research/backtest";

export type ResearchChartStyle = "candles" | "line" | "area";

export interface ResearchOverlayConfig {
  sma: boolean;
  ema: boolean;
  bollinger: boolean;
  vwap: boolean;
}

/**
 * Common IFXTrades chart-engine contract implemented by both
 * Lightweight Charts (default) and the feature-gated Vela adapter.
 */
export interface CommonChartEngineProps {
  candles: readonly Candle[];
  trades?: readonly BacktestTrade[];
  style?: ResearchChartStyle;
  overlays?: ResearchOverlayConfig;
  smaPeriod?: number;
  emaPeriod?: number;
  height?: number;
  title?: string;
  timeframe?: string;
  syncTime?: number | null;
  onCrosshairTimeChange?: (time: number | null) => void;
}
