import { useEffect, useState } from "react";

export interface ChartThemePalette {
  isPearl: boolean;
  surfaceBg: string;
  canvasBg: string;
  border: string;
  grid: string;
  axisText: string;
  headingText: string;
  mutedText: string;
  tooltipBg: string;
  tooltipBorder: string;
  tooltipText: string;
  gold: string;
  emerald: string;
  rose: string;
  sky: string;
}

const OBSIDIAN_PALETTE: ChartThemePalette = {
  isPearl: false,
  surfaceBg: "#0B101B",
  canvasBg: "#05070B",
  border: "rgba(255, 255, 255, 0.10)",
  grid: "rgba(255, 255, 255, 0.07)",
  axisText: "#9CA3AF",
  headingText: "#F8FAFC",
  mutedText: "#9CA3AF",
  tooltipBg: "#0B101B",
  tooltipBorder: "#D4AF37",
  tooltipText: "#F8FAFC",
  gold: "#D4AF37",
  emerald: "#10B981",
  rose: "#FB7185",
  sky: "#38BDF8",
};

const PEARL_PALETTE: ChartThemePalette = {
  isPearl: true,
  surfaceBg: "#FFFFFF",
  canvasBg: "#F8FAFC",
  border: "rgba(15, 23, 42, 0.12)",
  grid: "rgba(15, 23, 42, 0.08)",
  axisText: "#475569",
  headingText: "#0F172A",
  mutedText: "#475569",
  tooltipBg: "#FFFFFF",
  tooltipBorder: "#9A6F0C",
  tooltipText: "#0F172A",
  gold: "#9A6F0C",
  emerald: "#047857",
  rose: "#BE123C",
  sky: "#0369A1",
};

function readIsPearl(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.getAttribute("data-theme") === "pearl";
}

export function useChartTheme(): ChartThemePalette {
  const [isPearl, setIsPearl] = useState<boolean>(readIsPearl);

  useEffect(() => {
    if (typeof document === "undefined" || typeof MutationObserver === "undefined") return;
    setIsPearl(readIsPearl());
    const observer = new MutationObserver(() => {
      setIsPearl(readIsPearl());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return isPearl ? PEARL_PALETTE : OBSIDIAN_PALETTE;
}
