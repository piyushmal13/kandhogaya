import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Calculator,
  CheckCircle2,
  LineChart,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { softwareApplicationSchema } from "../utils/structuredData";
import { calculateLotSize } from "../lib/forexMath";
import {
  calculateCryptoPerpPosition,
  calculateInstrumentMargin,
  calculateKellyEdge,
  calculatePipsBetween,
  findInstrumentSpec,
  getInstrumentSpec,
  isValidLotSizingInput,
} from "../lib/calculatorSpecs";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { ViralShareBar } from "../components/ui/ViralShareBar";
import { marketService } from "../services/marketService";
import { tracker } from "../core/tracker";
import {
  CompoundingGrowthChart,
  CryptoLiquidationRuler,
  LotStressVisualizer,
  PropThresholdMeter,
  RiskRewardPayoffChart,
} from "../components/calculators/CalculatorVisuals";

type TabType =
  | "lot"
  | "crypto"
  | "pip"
  | "margin"
  | "prop"
  | "rr"
  | "compound"
  | "swap"
  | "atr"
  | "hedge"
  | "kelly";

const VALID_TABS: TabType[] = [
  "lot",
  "crypto",
  "pip",
  "margin",
  "prop",
  "rr",
  "compound",
  "swap",
  "atr",
  "hedge",
  "kelly",
];

const CALCULATOR_TABS: Array<{ id: TabType; label: string }> = [
  { id: "lot", label: "Position Size & Lots" },
  { id: "crypto", label: "Crypto Perps & Liquidation" },
  { id: "pip", label: "Pip Value" },
  { id: "margin", label: "Margin & Leverage" },
  { id: "prop", label: "Prop Firm Simulator" },
  { id: "rr", label: "Risk / Reward" },
  { id: "compound", label: "Compounding" },
  { id: "swap", label: "Overnight Swap" },
  { id: "atr", label: "ATR Volatility Stop" },
  { id: "hedge", label: "Correlation Hedge" },
  { id: "kelly", label: "Expectancy & Kelly" },
];

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3.5 py-2.5 font-mono text-sm text-[#F8FAFC] tabular-nums placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none";

const SELECT_CLASS =
  "min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3.5 py-2.5 font-mono text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none";

const OPTION_CLASS = "bg-[#0B101B] text-[#F8FAFC]";

function getDynamicUsdPerPipPerLot(
  symbol: string,
  liveQuotes: Record<string, number>
): number {
  const spec = findInstrumentSpec(symbol);
  if (!spec) return 0;
  const sym = spec.symbol.toUpperCase();
  if (sym === "USDJPY") {
    const rate = liveQuotes.USDJPY;
    return rate && Number.isFinite(rate) && rate > 0
      ? Number(((spec.pipSize * spec.contractSize) / rate).toFixed(2))
      : spec.usdPerPipPerLot;
  }
  if (sym === "EURJPY") {
    const rate =
      liveQuotes.USDJPY && liveQuotes.USDJPY > 0
        ? liveQuotes.USDJPY
        : liveQuotes.EURJPY && liveQuotes.EURUSD && liveQuotes.EURUSD > 0
        ? liveQuotes.EURJPY / liveQuotes.EURUSD
        : liveQuotes.EURJPY;
    return rate && Number.isFinite(rate) && rate > 0
      ? Number(((spec.pipSize * spec.contractSize) / rate).toFixed(2))
      : spec.usdPerPipPerLot;
  }
  if (sym === "USDCAD") {
    const rate = liveQuotes.USDCAD;
    return rate && Number.isFinite(rate) && rate > 0
      ? Number(((spec.pipSize * spec.contractSize) / rate).toFixed(2))
      : spec.usdPerPipPerLot;
  }
  return spec.usdPerPipPerLot;
}

export const CalculatorsHub: React.FC = () => {
  const navigate = useNavigate();
  const { tool, pair: pairParam } = useParams<{ tool?: string; pair?: string }>();
  const normalizedUrlPair = pairParam ? pairParam.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() : "";
  const [activeTab, setActiveTab] = useState<TabType>(() =>
    tool && VALID_TABS.includes(tool as TabType) ? (tool as TabType) : "lot"
  );
  const [applyLivePriceToMargin, setApplyLivePriceToMargin] = useState(false);

  useEffect(() => {
    if (tool && VALID_TABS.includes(tool as TabType)) {
      setActiveTab(tool as TabType);
    }
  }, [tool]);

  // Live Rates State
  const [liveQuotes, setLiveQuotes] = useState<Record<string, number>>({});
  const [loadingQuotes, setLoadingQuotes] = useState<boolean>(false);
  const [quotesError, setQuotesError] = useState<boolean>(false);

  // Lot Size State
  const [balance, setBalance] = useState<number>(10000);
  const [riskPercent, setRiskPercent] = useState<number>(1.0);
  const [stopLossPips, setStopLossPips] = useState<number>(20);
  const [pair, setPair] = useState<string>(() => normalizedUrlPair || "EURUSD");

  // Pip Converter State
  const [pipLots, setPipLots] = useState<number>(1.0);
  const [pipPair, setPipPair] = useState<string>(() => normalizedUrlPair || "EURUSD");

  useEffect(() => {
    if (normalizedUrlPair) {
      setPair(normalizedUrlPair);
      setPipPair(normalizedUrlPair);
    }
  }, [normalizedUrlPair]);

  // Margin State
  const [marginLots, setMarginLots] = useState<number>(1.0);
  const [leverage, setLeverage] = useState<number>(100);

  // Prop Firm Simulator State
  const [accountSize, setAccountSize] = useState<number>(100000);
  const [maxDailyDDPct, setMaxDailyDDPct] = useState<number>(5.0);
  const [maxOverallDDPct, setMaxOverallDDPct] = useState<number>(10.0);

  // Risk to Reward State
  const [rrEntryPrice, setRrEntryPrice] = useState<number>(1.085);
  const [rrStopLoss, setRrStopLoss] = useState<number>(1.081);
  const [rrTakeProfit, setRrTakeProfit] = useState<number>(1.095);
  const [rrLots, setRrLots] = useState<number>(1.0);

  // Compounding Simulator State
  const [compStartingBalance, setCompStartingBalance] = useState<number>(10000);
  const [compMonthlyGainPct, setCompMonthlyGainPct] = useState<number>(4.5);
  const [compMonths, setCompMonths] = useState<number>(12);
  const [compMonthlyAddition, setCompMonthlyAddition] = useState<number>(0);

  // Calculator 7: Overnight Swap Estimator
  const [swapLots, setSwapLots] = useState<number>(1.0);
  const [swapNights, setSwapNights] = useState<number>(5);
  const [swapSide, setSwapSide] = useState<"BUY" | "SELL">("BUY");

  // Calculator 8: Volatility ATR Stop Sizer
  const [atrValuePips, setAtrValuePips] = useState<number>(28);
  const [atrMultiplier, setAtrMultiplier] = useState<number>(1.5);

  // Calculator 9: Multi-Currency Hedge Ratio
  const [hedgeBaseLots, setHedgeBaseLots] = useState<number>(1.0);
  const [hedgeCorrelation, setHedgeCorrelation] = useState<number>(0.85);
  const [hedgeSecondaryAtr, setHedgeSecondaryAtr] = useState<number>(35);

  // Calculator 10: Expectancy & Kelly Edge
  const [kellyWinRate, setKellyWinRate] = useState<number>(52);
  const [kellyAvgWinR, setKellyAvgWinR] = useState<number>(2.1);
  const [kellyAvgLossR, setKellyAvgLossR] = useState<number>(1.0);

  // Calculator 11: Crypto Perpetuals, Leverage & Liquidation Suite
  const [cryptoSymbol, setCryptoSymbol] = useState<string>("BTCUSDT");
  const [cryptoSide, setCryptoSide] = useState<"LONG" | "SHORT">("LONG");
  const [cryptoBalance, setCryptoBalance] = useState<number>(10000);
  const [cryptoRiskPct, setCryptoRiskPct] = useState<number>(1.0);
  const [cryptoLeverage, setCryptoLeverage] = useState<number>(10);
  const [cryptoEntry, setCryptoEntry] = useState<number>(92500);
  const [cryptoStop, setCryptoStop] = useState<number>(90500);
  const [cryptoTarget, setCryptoTarget] = useState<number>(97800);
  const [cryptoFeeBps, setCryptoFeeBps] = useState<number>(5);
  const [cryptoFunding8h, setCryptoFunding8h] = useState<number>(0.01);
  const [cryptoHoldDays, setCryptoHoldDays] = useState<number>(2);

  const cryptoCalc = calculateCryptoPerpPosition({
    accountBalanceUsd: cryptoBalance,
    riskPct: cryptoRiskPct,
    leverage: cryptoLeverage,
    side: cryptoSide,
    entryPrice: cryptoEntry,
    stopLossPrice: cryptoStop,
    takeProfitPrice: cryptoTarget,
    feeBps: cryptoFeeBps,
    fundingRate8hPct: cryptoFunding8h,
    holdDays: cryptoHoldDays,
  });

  const applyCryptoPreset = (sym: string, entry: number, sl: number, tp: number) => {
    setCryptoSymbol(sym);
    setCryptoSide("LONG");
    setCryptoEntry(entry);
    setCryptoStop(sl);
    setCryptoTarget(tp);
  };

  const fetchRates = useCallback(async () => {
    setLoadingQuotes(true);
    setQuotesError(false);
    try {
      const pairs = await marketService.getMarketPairs();
      if (Array.isArray(pairs)) {
        const map: Record<string, number> = {};
        for (const p of pairs) {
          if (p.rawPrice !== null) {
            map[p.symbol.replace("/", "").toUpperCase()] = p.rawPrice;
          }
        }
        setLiveQuotes(map);
      }
    } catch {
      setQuotesError(true);
    } finally {
      setLoadingQuotes(false);
    }
  }, []);

  useEffect(() => {
    void fetchRates();
  }, [fetchRates]);

  const syncWithLivePrice = (selectedSymbol: string) => {
    const clean = selectedSymbol.replace("/", "").toUpperCase();
    const live = liveQuotes[clean];
    if (live) {
      setRrEntryPrice(live);
      if (clean === "XAUUSD") {
        setRrStopLoss(Number((live - 5.0).toFixed(2)));
        setRrTakeProfit(Number((live + 12.0).toFixed(2)));
      } else if (clean.includes("JPY")) {
        setRrStopLoss(Number((live - 0.25).toFixed(3)));
        setRrTakeProfit(Number((live + 0.6).toFixed(3)));
      } else {
        setRrStopLoss(Number((live - 0.002).toFixed(5)));
        setRrTakeProfit(Number((live + 0.005).toFixed(5)));
      }
    }
  };

  // Never infer a different instrument when the requested contract is unsupported.
  const instrumentSpec = findInstrumentSpec(pair);
  const activeSpec = instrumentSpec ?? getInstrumentSpec("EURUSD");
  const isSupportedInstrument = instrumentSpec !== null;
  const getPipValue = (symbol: string, lots: number = 1.0) =>
    getDynamicUsdPerPipPerLot(symbol, liveQuotes) * lots;

  const currentPipVal = getDynamicUsdPerPipPerLot(pair, liveQuotes);
  const validLotInputs =
    isSupportedInstrument && isValidLotSizingInput(balance, riskPercent, stopLossPips, currentPipVal);
  const rawLotSize = validLotInputs
    ? (balance * (riskPercent / 100)) / (stopLossPips * currentPipVal)
    : 0;
  const isMicroLotFloored = validLotInputs && rawLotSize > 0 && rawLotSize < 0.01;
  const lotResult = validLotInputs
    ? calculateLotSize(balance, riskPercent, stopLossPips, currentPipVal)
    : { lotSize: 0, riskAmount: 0 };
  const defaultSymbolPrice =
    activeSpec.symbol === "XAUUSD"
      ? 2660
      : activeSpec.symbol === "BTCUSD"
      ? 91000
      : activeSpec.symbol.includes("JPY")
      ? 154
      : 1.085;
  const liveSymbolPrice =
    applyLivePriceToMargin && liveQuotes[activeSpec.symbol]
      ? liveQuotes[activeSpec.symbol]
      : defaultSymbolPrice;
  const marginCalc = calculateInstrumentMargin({
    symbol: activeSpec.symbol,
    lots: marginLots,
    price: liveSymbolPrice,
    leverage,
  });
  const requiredMargin = marginCalc.requiredMarginUsd;

  // Instrument-aware RR calculations
  const riskDistance = calculatePipsBetween(activeSpec.symbol, rrEntryPrice, rrStopLoss);
  const rewardDistance = calculatePipsBetween(activeSpec.symbol, rrTakeProfit, rrEntryPrice);
  const rrRatio = riskDistance > 0 ? rewardDistance / riskDistance : 0;
  const dollarRisk = riskDistance * currentPipVal * rrLots;
  const dollarReward = rewardDistance * currentPipVal * rrLots;
  const breakevenWinRate = rrRatio > 0 ? (1 / (1 + rrRatio)) * 100 : null;

  // Extended Calculators 7-10 outputs
  const dailySwapRate = swapSide === "BUY" ? activeSpec.longSwapPerLot : activeSpec.shortSwapPerLot;
  const tripleDayBonus = swapNights >= 3 ? 2 : 0;
  const totalSwapCost = dailySwapRate * swapLots * (swapNights + tripleDayBonus);
  const atrStopPips = Math.max(1, Number((atrValuePips * atrMultiplier).toFixed(1)));
  const atrLotResult = calculateLotSize(balance, riskPercent, atrStopPips, currentPipVal);
  const hedgeSecondaryLots = Number(
    (
      hedgeBaseLots *
      Math.abs(hedgeCorrelation) *
      (atrValuePips > 0 && hedgeSecondaryAtr > 0 ? atrValuePips / hedgeSecondaryAtr : 1)
    ).toFixed(2)
  );
  const kellyResult = calculateKellyEdge({
    winRatePct: kellyWinRate,
    avgWinR: kellyAvgWinR,
    avgLossR: kellyAvgLossR,
  });

  // Compounding calculations
  const calculateCompoundTrajectory = () => {
    let current = compStartingBalance;
    const schedule: { month: number; start: number; gain: number; end: number }[] = [];
    for (let m = 1; m <= compMonths; m++) {
      const gain = current * (compMonthlyGainPct / 100);
      const end = current + gain + compMonthlyAddition;
      schedule.push({ month: m, start: current, gain, end });
      current = end;
    }
    const finalBalance = current;
    const totalDeposited = compStartingBalance + compMonthlyAddition * compMonths;
    const totalProfit = finalBalance - totalDeposited;
    const totalReturnPct = totalDeposited > 0 ? (totalProfit / totalDeposited) * 100 : 0;
    return { finalBalance, totalProfit, totalReturnPct, schedule };
  };

  const compoundResult = calculateCompoundTrajectory();

  const seoPath =
    normalizedUrlPair && tool
      ? `/calculators/${tool}/${normalizedUrlPair.toLowerCase()}`
      : tool
      ? `/calculators/${tool}`
      : "/calculators";
  const seoTitle = normalizedUrlPair
    ? `${normalizedUrlPair} Forex ${activeTab.toUpperCase()} & Position Size Calculator | IFXTrades`
    : "Forex Position Size, Pip Value & Compounding Calculators | IFXTrades";
  const seoDesc = !instrumentSpec
    ? `Position sizing for ${normalizedUrlPair} is unavailable because a verified contract specification is not configured.`
    : normalizedUrlPair
    ? `Calculate ${normalizedUrlPair} lot sizing, pip value and margin requirements from a supported contract specification.`
    : "Position sizing, pip conversion, margin, risk-to-reward and compounding calculators using explicitly selected inputs.";

  const hasLotInputWarning = !validLotInputs;
  const hasCryptoStopWarning = cryptoEntry <= 0 || cryptoStop <= 0 || cryptoEntry === cryptoStop;
  const hasRrWarning = rrEntryPrice <= 0 || riskDistance <= 0;

  return (
    <>
      <PageMeta
        title={seoTitle}
        description={seoDesc}
        path={seoPath}
        keywords={[
          normalizedUrlPair ? `${normalizedUrlPair} lot size calculator` : "forex lot size calculator",
          "pip value calculator",
          "margin requirement calculator",
          "prop firm drawdown calculator",
          "risk reward ratio calculator",
          "forex compounding calculator",
        ]}
        structuredData={softwareApplicationSchema({
          name: normalizedUrlPair
            ? `IFXTrades ${normalizedUrlPair} ${activeTab.toUpperCase()} Calculator`
            : "IFXTrades Institutional Forex Calculators",
          description: seoDesc,
          path: seoPath,
          price: 0,
        })}
      />

      <div className="min-h-screen bg-[#05070B] pb-20 text-[#D1D5DB] selection:bg-[#D4AF37]/30 selection:text-[#F8FAFC]">
        <PageHero
          eyebrow="Position Sizing & Risk Desk"
          title={normalizedUrlPair ? `${normalizedUrlPair} Position & Pip` : "Forex Calculators"}
          accentTitle="& Risk Tools"
          description={instrumentSpec
            ? "Lot sizes, pip values, margin, and prop-firm drawdown math."
            : "This instrument is not supported for calculation because its contract specification has not been verified."}
          badge={
            <button
              type="button"
              onClick={() => void fetchRates()}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider transition ${
                loadingQuotes
                  ? "border-[#D4AF37]/35 bg-[#D4AF37]/10 text-[#D4AF37]"
                  : Object.keys(liveQuotes).length > 0
                  ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981]"
                  : "border-white/[0.14] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45"
              }`}
              title="Click to refresh live reference spot quotes"
            >
              <RefreshCw className={`h-3 w-3 ${loadingQuotes ? "animate-spin" : ""}`} aria-hidden="true" />
              <span>
                {loadingQuotes
                  ? "Syncing Spot Rates..."
                  : Object.keys(liveQuotes).length > 0
                  ? "Live Quotes Ready"
                  : quotesError
                  ? "Reference Desk Rates (Retry)"
                  : "Desk Reference Rates"}
              </span>
            </button>
          }
          bottomSlot={
            <div className="space-y-4">
              <div className="flex overflow-x-auto no-scrollbar gap-2 pb-1 md:flex-wrap">
                {["XAUUSD", "EURUSD", "GBPUSD", "USDJPY", "BTCUSD", "ETHUSD", "SOLUSD"].map((sym) => {
                  const isActiveSym =
                    normalizedUrlPair === sym ||
                    (activeTab !== "crypto" && !normalizedUrlPair && pair === sym) ||
                    (activeTab === "crypto" && cryptoSymbol.startsWith(sym.replace("USD", "")));
                  return (
                    <Link
                      key={sym}
                      to={sym === "ETHUSD" || sym === "SOLUSD" ? "/calculators/crypto" : `/calculators/lot/${sym.toLowerCase()}`}
                      onClick={() => {
                        if (sym === "ETHUSD") applyCryptoPreset("ETHUSDT", 3280, 3160, 3620);
                        if (sym === "SOLUSD") applyCryptoPreset("SOLUSDT", 218, 206, 252);
                      }}
                      className={`inline-flex min-h-[34px] shrink-0 whitespace-nowrap items-center rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                        isActiveSym
                          ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                          : "border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                      }`}
                    >
                      {sym} {sym === "ETHUSD" || sym === "SOLUSD" || sym === "BTCUSD" ? "Perps / Lot" : "Lot Size"}
                    </Link>
                  );
                })}
              </div>

              <div className="md:hidden">
                <label htmlFor="mobile-calc-tool-select" className="sr-only">
                  Select calculator tool
                </label>
                <select
                  id="mobile-calc-tool-select"
                  value={activeTab}
                  onChange={(e) => {
                    const nextTab = e.target.value as TabType;
                    setActiveTab(nextTab);
                    void tracker.track("calculator_tab_switch", {
                      tab: nextTab,
                      label: CALCULATOR_TABS.find((t) => t.id === nextTab)?.label || nextTab,
                      path: window.location.pathname,
                    });
                    navigate(
                      nextTab === "lot" && normalizedUrlPair
                        ? `/calculators/lot/${normalizedUrlPair.toLowerCase()}`
                        : `/calculators/${nextTab}`
                    );
                  }}
                  className={SELECT_CLASS}
                >
                  {CALCULATOR_TABS.map((t) => (
                    <option key={t.id} value={t.id} className={OPTION_CLASS}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="hidden md:flex flex-wrap items-center gap-2 pb-1" role="tablist" aria-label="Calculator Tools">
                {CALCULATOR_TABS.map((t) => {
                  const isActive = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setActiveTab(t.id);
                        void tracker.track("calculator_tab_switch", {
                          tab: t.id,
                          label: t.label,
                          path: window.location.pathname,
                        });
                        navigate(
                          t.id === "lot" && normalizedUrlPair
                            ? `/calculators/lot/${normalizedUrlPair.toLowerCase()}`
                            : `/calculators/${t.id}`
                        );
                      }}
                      className={`inline-flex min-h-[38px] shrink-0 cursor-pointer items-center rounded-full px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                        isActive
                          ? "bg-[#D4AF37] font-bold text-[#05070B] shadow-sm shadow-[#D4AF37]/25"
                          : "border border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>
          }
        />

        <div className="mx-auto max-w-7xl space-y-6 px-4 pt-3 sm:space-y-8 sm:px-6 sm:pt-6 lg:px-8">
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-white/[0.08] bg-[#0B101B] p-3 text-xs sm:grid-cols-3 sm:gap-3 sm:p-3.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
            <div className="flex items-center gap-2 font-mono text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D4AF37]/15 text-[11px] font-bold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">1</span>
              <span>Balance × Risk % = Max Dollar Risk</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#38BDF8]/15 text-[11px] font-bold text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">2</span>
              <span>÷ (Stop Pips × Pip Value) = Exact Lots</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 text-[11px] font-bold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">3</span>
              <span>Check 4.5% Daily Survival Before Entry</span>
            </div>
          </div>

          {instrumentSpec ? (
            <>
          {/* Tab 1: Position Size & Lot Calculator */}
          {activeTab === "lot" && (
            <div className="grid grid-cols-1 items-start gap-5 sm:gap-8 lg:grid-cols-2">
              <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 shadow-2xl sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold uppercase tracking-wider text-[#F8FAFC]">
                    Position Parameters
                  </h2>
                  {liveQuotes[pair.replace("/", "").toUpperCase()] && (
                    <span className="flex items-center gap-1.5 font-mono text-xs text-[#10B981] tabular-nums">
                      <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Live: {liveQuotes[pair.replace("/", "").toUpperCase()].toFixed(pair.includes("JPY") ? 3 : 4)}
                      </span>
                    </span>
                  )}
                </div>

                {hasLotInputWarning && (
                  <div
                    role="alert"
                    className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Enter positive values for Account Balance, Risk %, and Stop Loss pips to compute lot sizing.</span>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label htmlFor="lot-balance" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                      Account Balance (USD)
                    </label>
                    <input
                      id="lot-balance"
                      type="number"
                      min={1}
                      value={balance}
                      onChange={(e) => setBalance(Math.max(0, Number(e.target.value) || 0))}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="lot-risk-pct" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                        Risk Percentage (%)
                      </label>
                      <input
                        id="lot-risk-pct"
                        type="number"
                        step="0.25"
                        min={0.05}
                        value={riskPercent}
                        onChange={(e) => setRiskPercent(Math.max(0, Number(e.target.value) || 0))}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="lot-sl-pips" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                        Stop Loss (Pips)
                      </label>
                      <input
                        id="lot-sl-pips"
                        type="number"
                        min={1}
                        value={stopLossPips}
                        onChange={(e) => setStopLossPips(Math.max(0, Number(e.target.value) || 0))}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lot-instrument" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                      Instrument
                    </label>
                    <select
                      id="lot-instrument"
                      value={pair}
                      onChange={(e) => {
                        const nextPair = e.target.value;
                        setPair(nextPair);
                        if (normalizedUrlPair) navigate("/calculators/" + activeTab + "/" + nextPair.toLowerCase());
                      }}
                      className={SELECT_CLASS}
                    >
                      <option className={OPTION_CLASS} value="EURUSD">EUR/USD (Standard 10.00 USD/pip)</option>
                      <option className={OPTION_CLASS} value="GBPUSD">GBP/USD (Standard 10.00 USD/pip)</option>
                      <option className={OPTION_CLASS} value="USDJPY">
                        USD/JPY ({liveQuotes.USDJPY ? "" : "~"}{getDynamicUsdPerPipPerLot("USDJPY", liveQuotes).toFixed(2)} USD/pip)
                      </option>
                      <option className={OPTION_CLASS} value="AUDUSD">AUD/USD (Standard 10.00 USD/pip)</option>
                      <option className={OPTION_CLASS} value="USDCAD">
                        USD/CAD ({liveQuotes.USDCAD ? "" : "~"}{getDynamicUsdPerPipPerLot("USDCAD", liveQuotes).toFixed(2)} USD/pip)
                      </option>
                      <option className={OPTION_CLASS} value="XAUUSD">XAU/USD Spot Gold ($10.00 / 0.10 point)</option>
                      <option className={OPTION_CLASS} value="BTCUSD">BTC/USD Bitcoin ($1.00 / $1 move)</option>
                      <option className={OPTION_CLASS} value="ETHUSD">ETH/USD Ethereum ($1.00 / $1 move)</option>
                      <option className={OPTION_CLASS} value="SOLUSD">SOL/USD Solana ($0.10 / $0.10 move)</option>
                      <option className={OPTION_CLASS} value="XRPUSD">XRP/USD Ripple (100 XRP / lot)</option>
                      <option className={OPTION_CLASS} value="BNBUSD">BNB/USD ($0.10 / $0.10 move)</option>
                      {!['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'XAUUSD', 'BTCUSD', 'ETHUSD', 'SOLUSD', 'XRPUSD', 'BNBUSD'].includes(pair) && (
                        <option className={OPTION_CLASS} value={pair} disabled={!instrumentSpec}>
                          {instrumentSpec ? instrumentSpec.label + " (" + pair + ")" : pair + " — unsupported contract"}
                        </option>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {validLotInputs ? (
                <div className="space-y-4">
                <div className="relative space-y-6 overflow-hidden rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-6 shadow-2xl sm:p-8">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
                      Recommended Execution
                    </span>
                    <Calculator className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                  </div>

                  <div>
                    <div className="font-mono text-xs uppercase text-[#9CA3AF]">Calculated Lot Size</div>
                    <div className="mt-1 font-mono text-4xl font-black tracking-tight text-[#F8FAFC] tabular-nums sm:text-5xl">
                      {lotResult.lotSize} <span className="text-lg text-[#D4AF37]">Lots</span>
                    </div>
                    <div className="mt-1.5 font-mono text-xs text-[#D1D5DB] tabular-nums">
                      Units: {(lotResult.lotSize * activeSpec.contractSize).toLocaleString()} {activeSpec.symbol}
                    </div>
                    {isMicroLotFloored && (
                      <div
                        role="status"
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-300 tabular-nums"
                      >
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Micro-lot floor (0.01 min) applied: raw {rawLotSize.toFixed(4)} lots, actual risk $
                          {(0.01 * stopLossPips * currentPipVal).toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 font-mono sm:grid-cols-2">
                    <div>
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Max Capital at Risk</div>
                      <div className="mt-0.5 text-xl font-bold text-rose-400 tabular-nums">
                        -${lotResult.riskAmount.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Pip Value @ {lotResult.lotSize}L</div>
                      <div className="mt-0.5 text-xl font-bold text-[#F8FAFC] tabular-nums">
                        ${(currentPipVal * lotResult.lotSize).toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-[#0B101B] p-4 ${
                    riskPercent <= 1
                      ? "border-[#10B981]/30"
                      : riskPercent <= 2
                      ? "border-amber-500/35"
                      : "border-rose-500/45"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ShieldCheck
                      aria-hidden="true"
                      className={`h-5 w-5 shrink-0 ${
                        riskPercent <= 1
                          ? "text-[#10B981]"
                          : riskPercent <= 2
                          ? "text-amber-400"
                          : "text-rose-400"
                      }`}
                    />
                    <span className="text-xs text-[#D1D5DB]">
                      {riskPercent <= 1
                        ? "Prop Firm Risk Compliance Guard Active"
                        : riskPercent <= 2
                        ? "Elevated Risk Per Trade — Monitor Daily Drawdown"
                        : "High Breach Risk — Exceeds Institutional 2.0% Cap"}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      riskPercent <= 1
                        ? "text-[#10B981]"
                        : riskPercent <= 2
                        ? "text-amber-400"
                        : "text-rose-400"
                    }`}
                  >
                    {riskPercent <= 1
                      ? `${riskPercent}% SAFE`
                      : riskPercent <= 2
                      ? `${riskPercent}% CAUTION`
                      : `${riskPercent}% BREACH RISK`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B101B] p-4">
                  <div className="text-xs text-[#D1D5DB] tabular-nums">
                    <span className="font-mono font-semibold text-[#D4AF37]">
                      {riskPercent > 0 ? Math.floor(4.5 / riskPercent) : 0} consecutive stops
                    </span>{" "}
                    before hitting a 4.5% prop daily cap
                  </div>
                  <Link
                    to={`/journal?symbol=${encodeURIComponent(pair)}&lots=${encodeURIComponent(String(lotResult.lotSize))}&sl=${encodeURIComponent(String(stopLossPips))}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-1.5 font-mono text-xs font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
                  >
                    <span>Open {pair} ({lotResult.lotSize}L) in Tradebook</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <LotStressVisualizer
                  balance={balance}
                  riskPercent={riskPercent}
                  riskAmount={lotResult.riskAmount}
                />
                </div>
              ) : (
                <div role="status" className="flex min-h-48 items-center rounded-2xl border border-amber-500/35 bg-amber-500/10 p-6 text-sm leading-relaxed text-amber-200">
                  Enter finite, positive account balance, risk, stop distance, and a supported instrument to view lot sizing. Results and safety labels stay hidden until all inputs are valid.
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Dedicated Crypto Perpetuals, Spot, Leverage & Liquidation Suite */}
          {activeTab === "crypto" && (
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 shadow-2xl sm:p-8 lg:col-span-6">
                <div>
                  <h2 className="text-base font-bold uppercase tracking-wider text-[#F8FAFC]">
                    Crypto Perps &amp; Spot Risk Engine
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#9CA3AF]">
                    Size BTC, ETH, SOL &amp; altcoins with isolated liquidation buffer, 8h funding bleed &amp; maker/taker fees.
                  </p>
                </div>

                {hasCryptoStopWarning && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Entry and Stop Loss must be positive and distinct to calculate liquidation buffer.</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { s: "BTCUSDT", e: 92500, sl: 90500, tp: 97800 },
                    { s: "ETHUSDT", e: 3280, sl: 3160, tp: 3620 },
                    { s: "SOLUSDT", e: 218, sl: 206, tp: 252 },
                    { s: "XRPUSDT", e: 2.35, sl: 2.21, tp: 2.75 },
                    { s: "BNBUSDT", e: 645, sl: 620, tp: 710 },
                  ].map((p) => (
                    <button
                      key={p.s}
                      type="button"
                      onClick={() => applyCryptoPreset(p.s, p.e, p.sl, p.tp)}
                      className={`min-h-[34px] cursor-pointer rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold transition ${
                        cryptoSymbol === p.s
                          ? "bg-[#D4AF37] text-[#05070B]"
                          : "border border-white/[0.12] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/50"
                      }`}
                    >
                      {p.s}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="crypto-symbol" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Custom Token
                    </label>
                    <input
                      id="crypto-symbol"
                      type="text"
                      value={cryptoSymbol}
                      onChange={(e) => setCryptoSymbol(e.target.value.toUpperCase())}
                      className={`${INPUT_CLASS} uppercase`}
                    />
                  </div>
                  <div>
                    <span className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">Side</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(["LONG", "SHORT"] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={cryptoSide === s}
                          onClick={() => setCryptoSide(s)}
                          className={`min-h-[44px] cursor-pointer rounded-xl font-mono text-xs font-bold transition ${
                            cryptoSide === s
                              ? s === "LONG"
                                ? "bg-emerald-700 text-[#F8FAFC]"
                                : "bg-rose-700 text-[#F8FAFC]"
                              : "border border-white/[0.12] bg-[#05070B] text-[#D1D5DB]"
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label htmlFor="crypto-leverage" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB] tabular-nums">
                      Leverage ({cryptoLeverage}x)
                    </label>
                    <input
                      id="crypto-leverage"
                      type="range"
                      min={1}
                      max={100}
                      value={cryptoLeverage}
                      onChange={(e) => setCryptoLeverage(Number(e.target.value) || 1)}
                      className="mt-3 w-full accent-[#D4AF37]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="crypto-balance" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Portfolio Equity ($)
                    </label>
                    <input
                      id="crypto-balance"
                      type="number"
                      value={cryptoBalance}
                      onChange={(e) => setCryptoBalance(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="crypto-risk" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Risk Per Setup (%)
                    </label>
                    <input
                      id="crypto-risk"
                      type="number"
                      step="0.25"
                      value={cryptoRiskPct}
                      onChange={(e) => setCryptoRiskPct(Number(e.target.value) || 0.25)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="crypto-entry" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Entry ($)
                    </label>
                    <input
                      id="crypto-entry"
                      type="number"
                      step="any"
                      value={cryptoEntry}
                      onChange={(e) => setCryptoEntry(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="crypto-stop" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Stop Loss ($)
                    </label>
                    <input
                      id="crypto-stop"
                      type="number"
                      step="any"
                      value={cryptoStop}
                      onChange={(e) => setCryptoStop(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="crypto-target" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Target ($)
                    </label>
                    <input
                      id="crypto-target"
                      type="number"
                      step="any"
                      value={cryptoTarget}
                      onChange={(e) => setCryptoTarget(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="crypto-fee" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Fee (bps / side)
                    </label>
                    <input
                      id="crypto-fee"
                      type="number"
                      step="0.5"
                      value={cryptoFeeBps}
                      onChange={(e) => setCryptoFeeBps(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="crypto-funding" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Funding / 8h (%)
                    </label>
                    <input
                      id="crypto-funding"
                      type="number"
                      step="0.005"
                      value={cryptoFunding8h}
                      onChange={(e) => setCryptoFunding8h(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="crypto-hold" className="mb-1 block font-mono text-[11px] uppercase text-[#D1D5DB]">
                      Hold (Days)
                    </label>
                    <input
                      id="crypto-hold"
                      type="number"
                      step="1"
                      min={0}
                      value={cryptoHoldDays}
                      onChange={(e) => setCryptoHoldDays(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <div className="space-y-5 rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-6 shadow-2xl sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold uppercase tracking-widest text-[#D4AF37] tabular-nums">
                      {cryptoSymbol} · {cryptoSide} · {cryptoLeverage}x Profile
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                        cryptoCalc.liquidationDistancePct > cryptoCalc.stopDistancePct
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : "bg-rose-500/20 text-rose-300"
                      }`}
                    >
                      {cryptoCalc.liquidationDistancePct > cryptoCalc.stopDistancePct
                        ? "SL Triggers Before Liquidation"
                        : "DANGER: Liq Closer Than SL"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="font-mono text-[11px] uppercase text-[#9CA3AF]">Position Size (Coins)</div>
                      <div className="mt-1 font-mono text-3xl font-black text-[#F8FAFC] tabular-nums">
                        {cryptoCalc.coinQuantity}{" "}
                        <span className="text-base text-[#D4AF37]">{cryptoSymbol.replace(/USDT?$/, "")}</span>
                      </div>
                      <div className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                        Notional: ${cryptoCalc.notionalUsd.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[11px] uppercase text-[#9CA3AF]">Est. Isolated Liquidation</div>
                      <div className="mt-1 font-mono text-3xl font-black text-rose-300 tabular-nums">
                        ${cryptoCalc.liquidationPrice.toLocaleString()}
                      </div>
                      <div className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                        Buffer: {cryptoCalc.liquidationDistancePct}% vs SL {cryptoCalc.stopDistancePct}%
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#05070B] p-3.5">
                    <div className="flex justify-between font-mono text-[11px] text-[#D1D5DB] tabular-nums">
                      <span>Stop Distance: {cryptoCalc.stopDistancePct}%</span>
                      <span>Liquidation Cushion: {cryptoCalc.liquidationDistancePct}%</span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#161F33]">
                      <div
                        className={`h-full rounded-full transition-all ${
                          cryptoCalc.liquidationDistancePct > cryptoCalc.stopDistancePct * 1.4
                            ? "bg-[#10B981]"
                            : "bg-amber-400"
                        }`}
                        style={{ width: `${Math.min(100, Math.round(cryptoCalc.liquidationDistancePct * 4.5))}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4 font-mono text-xs sm:grid-cols-4">
                    <div>
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Init Margin</div>
                      <div className="mt-0.5 font-bold text-[#F8FAFC] tabular-nums">
                        ${cryptoCalc.initialMarginUsd.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Fees + Funding</div>
                      <div className="mt-0.5 font-bold text-amber-300 tabular-nums">
                        -${(cryptoCalc.roundTripFeesUsd + cryptoCalc.fundingCostUsd).toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Net Profit Target</div>
                      <div className="mt-0.5 font-bold text-[#10B981] tabular-nums">
                        +${cryptoCalc.netRewardUsd.toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Net ROE / R:R</div>
                      <div className="mt-0.5 font-bold text-[#38BDF8] tabular-nums">
                        {cryptoCalc.netRoePct}% ({cryptoCalc.riskRewardRatio}R)
                      </div>
                    </div>
                  </div>
                </div>

                <CryptoLiquidationRuler
                  symbol={cryptoSymbol}
                  side={cryptoSide}
                  entry={cryptoEntry}
                  stopLoss={cryptoStop}
                  target={cryptoTarget}
                  liquidationPrice={cryptoCalc.liquidationPrice}
                  stopDistancePct={cryptoCalc.stopDistancePct}
                  liquidationDistancePct={cryptoCalc.liquidationDistancePct}
                />
              </div>
            </div>
          )}

          {/* Tab 3: Pip Value Converter */}
          {activeTab === "pip" && (
            <div className="max-w-3xl space-y-6 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 shadow-2xl sm:p-8">
              <h2 className="text-base font-bold uppercase tracking-wider text-[#F8FAFC]">
                Exact Value per Pip / Point
              </h2>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="pip-instrument" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                    Instrument
                  </label>
                  <select
                    id="pip-instrument"
                    value={pipPair}
                    onChange={(e) => setPipPair(e.target.value)}
                    className={SELECT_CLASS}
                  >
                    <option className={OPTION_CLASS} value="EURUSD">EUR/USD</option>
                    <option className={OPTION_CLASS} value="GBPUSD">GBP/USD</option>
                    <option className={OPTION_CLASS} value="USDJPY">USD/JPY</option>
                    <option className={OPTION_CLASS} value="AUDUSD">AUD/USD</option>
                    <option className={OPTION_CLASS} value="USDCAD">USD/CAD</option>
                    <option className={OPTION_CLASS} value="EURJPY">EUR/JPY</option>
                    <option className={OPTION_CLASS} value="XAUUSD">XAU/USD (Spot Gold)</option>
                    <option className={OPTION_CLASS} value="US30">US30 (Dow Jones)</option>
                    <option className={OPTION_CLASS} value="NAS100">NAS100 (Nasdaq)</option>
                    <option className={OPTION_CLASS} value="BTCUSD">BTC/USD (Bitcoin)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="pip-lots" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                    Lot Size
                  </label>
                  <input
                    id="pip-lots"
                    type="number"
                    step="0.01"
                    min={0.01}
                    value={pipLots}
                    onChange={(e) => setPipLots(Math.max(0, Number(e.target.value) || 0))}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 font-mono text-center sm:grid-cols-3">
                <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4">
                  <div className="text-[11px] uppercase text-[#9CA3AF]">Standard (1.0 Lot)</div>
                  <div className="mt-1 text-xl font-bold text-[#D4AF37] tabular-nums">
                    ${getPipValue(pipPair, 1.0).toFixed(2)} / pip
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4">
                  <div className="text-[11px] uppercase text-[#9CA3AF] tabular-nums">Custom ({pipLots} Lot)</div>
                  <div className="mt-1 text-xl font-bold text-[#F8FAFC] tabular-nums">
                    ${getPipValue(pipPair, pipLots).toFixed(2)} / pip
                  </div>
                </div>
                <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4">
                  <div className="text-[11px] uppercase text-[#9CA3AF]">Micro (0.01 Lot)</div>
                  <div className="mt-1 text-xl font-bold text-[#D1D5DB] tabular-nums">
                    ${getPipValue(pipPair, 0.01).toFixed(2)} / pip
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 4: Margin & Leverage Check */}
          {activeTab === "margin" && (
            <div className="max-w-2xl space-y-6 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 shadow-2xl sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold uppercase tracking-wider text-[#F8FAFC]">
                  Required Margin Calculation
                </h2>
                <button
                  type="button"
                  onClick={() => setApplyLivePriceToMargin((v) => !v)}
                  disabled={loadingQuotes || !liveQuotes[activeSpec.symbol]}
                  className={`inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold transition disabled:opacity-45 ${
                    applyLivePriceToMargin
                      ? "border-[#10B981]/45 bg-[#10B981]/15 text-[#10B981]"
                      : "border-[#D4AF37]/40 bg-[#05070B] text-[#D4AF37] hover:border-[#D4AF37]"
                  }`}
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>{applyLivePriceToMargin ? "Using Live Spot" : "Sync Live Spot"}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="margin-lots" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                    Lots (Standard)
                  </label>
                  <input
                    id="margin-lots"
                    type="number"
                    step="0.01"
                    min={0.01}
                    value={marginLots}
                    onChange={(e) => setMarginLots(Math.max(0, Number(e.target.value) || 0))}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="margin-leverage" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                    Broker Leverage (1:X)
                  </label>
                  <select
                    id="margin-leverage"
                    value={leverage}
                    onChange={(e) => setLeverage(Number(e.target.value))}
                    className={SELECT_CLASS}
                  >
                    <option className={OPTION_CLASS} value={30}>1:30 (FCA / CySEC Retail Cap)</option>
                    <option className={OPTION_CLASS} value={50}>1:50 (US Retail Cap)</option>
                    <option className={OPTION_CLASS} value={100}>1:100 (Standard ECN)</option>
                    <option className={OPTION_CLASS} value={200}>1:200 (Institutional Tier)</option>
                    <option className={OPTION_CLASS} value={500}>1:500 (Offshore / High Leverage)</option>
                  </select>
                </div>
              </div>

              <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-5">
                <div className="font-mono text-xs uppercase text-[#9CA3AF]">Required Margin Withheld</div>
                <div className="mt-1 font-mono text-3xl font-black text-[#D4AF37] tabular-nums">
                  ${requiredMargin.toFixed(2)} USD
                </div>
                <div className="mt-1.5 font-mono text-xs text-[#9CA3AF]">
                  Margin required to maintain position without margin call ({activeSpec.symbol})
                </div>
              </div>
            </div>
          )}

          {/* Tab 5: Prop Firm Challenge Simulator */}
          {activeTab === "prop" && (
            <div className="max-w-3xl space-y-6 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 shadow-2xl sm:p-8">
              <h2 className="text-base font-bold uppercase tracking-wider text-[#F8FAFC]">
                Prop Firm Challenge Capital Thresholds
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="prop-size" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                    Challenge Size ($)
                  </label>
                  <select
                    id="prop-size"
                    value={accountSize}
                    onChange={(e) => setAccountSize(Number(e.target.value))}
                    className={SELECT_CLASS}
                  >
                    <option className={OPTION_CLASS} value={25000}>$25,000</option>
                    <option className={OPTION_CLASS} value={50000}>$50,000</option>
                    <option className={OPTION_CLASS} value={100000}>$100,000</option>
                    <option className={OPTION_CLASS} value={200000}>$200,000</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="prop-daily-dd" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                    Daily DD Limit (%)
                  </label>
                  <input
                    id="prop-daily-dd"
                    type="number"
                    step="0.5"
                    min={0.5}
                    value={maxDailyDDPct}
                    onChange={(e) => setMaxDailyDDPct(Math.max(0, Number(e.target.value) || 0))}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="prop-max-dd" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                    Max DD Limit (%)
                  </label>
                  <input
                    id="prop-max-dd"
                    type="number"
                    step="0.5"
                    min={1}
                    value={maxOverallDDPct}
                    onChange={(e) => setMaxOverallDDPct(Math.max(0, Number(e.target.value) || 0))}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-rose-500/30 bg-[#05070B] p-5">
                  <div className="font-mono text-xs uppercase text-rose-400">Max Daily Loss Cutoff</div>
                  <div className="mt-1 font-mono text-2xl font-black text-rose-400 tabular-nums">
                    -${(accountSize * (maxDailyDDPct / 100)).toFixed(2)}
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-[#9CA3AF]">
                    Breaching this in a single day fails the evaluation
                  </div>
                </div>

                <div className="rounded-xl border border-rose-500/30 bg-[#05070B] p-5">
                  <div className="font-mono text-xs uppercase text-rose-400">Max Total Loss Ceiling</div>
                  <div className="mt-1 font-mono text-2xl font-black text-rose-400 tabular-nums">
                    -${(accountSize * (maxOverallDDPct / 100)).toFixed(2)}
                  </div>
                  <div className="mt-1.5 font-mono text-xs text-[#9CA3AF]">
                    Absolute maximum cumulative drawdown allowance
                  </div>
                </div>
              </div>

              <PropThresholdMeter
                accountSize={accountSize}
                maxDailyDDPct={maxDailyDDPct}
                maxOverallDDPct={maxOverallDDPct}
              />
            </div>
          )}

          {/* Tab 6: Risk to Reward & Breakeven Calculator */}
          {activeTab === "rr" && (
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-2">
              <div className="space-y-6 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 shadow-2xl sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold uppercase tracking-wider text-[#F8FAFC]">
                    Trade Parameters
                  </h2>
                  <button
                    type="button"
                    onClick={() => syncWithLivePrice(pair)}
                    className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-1.5 font-mono text-xs font-bold text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/20"
                  >
                    <RefreshCw className={`h-3 w-3 ${loadingQuotes ? "animate-spin" : ""}`} aria-hidden="true" />
                    <span>Sync Live Price</span>
                  </button>
                </div>

                {hasRrWarning && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-300"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Entry and Stop Loss prices must differ to calculate Risk/Reward distance.</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="rr-entry" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                      Entry Price
                    </label>
                    <input
                      id="rr-entry"
                      type="number"
                      step="any"
                      value={rrEntryPrice}
                      onChange={(e) => setRrEntryPrice(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="rr-sl" className="mb-2 block font-mono text-xs uppercase text-rose-400">
                      Stop Loss Price
                    </label>
                    <input
                      id="rr-sl"
                      type="number"
                      step="any"
                      value={rrStopLoss}
                      onChange={(e) => setRrStopLoss(Number(e.target.value) || 0)}
                      className="min-h-[44px] w-full rounded-xl border border-rose-500/35 bg-[#05070B] px-3.5 py-2.5 font-mono text-sm text-rose-300 tabular-nums focus:border-rose-400 focus:ring-2 focus:ring-rose-400/25 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="rr-tp" className="mb-2 block font-mono text-xs uppercase text-[#10B981]">
                      Take Profit Price
                    </label>
                    <input
                      id="rr-tp"
                      type="number"
                      step="any"
                      value={rrTakeProfit}
                      onChange={(e) => setRrTakeProfit(Number(e.target.value) || 0)}
                      className="min-h-[44px] w-full rounded-xl border border-[#10B981]/35 bg-[#05070B] px-3.5 py-2.5 font-mono text-sm text-[#10B981] tabular-nums focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/25 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="rr-lots" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                      Lots Traded
                    </label>
                    <input
                      id="rr-lots"
                      type="number"
                      step="0.01"
                      value={rrLots}
                      onChange={(e) => setRrLots(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="rr-pair" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                      Pair Model
                    </label>
                    <select
                      id="rr-pair"
                      value={pair}
                      onChange={(e) => {
                        setPair(e.target.value);
                        syncWithLivePrice(e.target.value);
                      }}
                      className={SELECT_CLASS}
                    >
                      <option className={OPTION_CLASS} value="EURUSD">EUR/USD</option>
                      <option className={OPTION_CLASS} value="GBPUSD">GBP/USD</option>
                      <option className={OPTION_CLASS} value="USDJPY">USD/JPY</option>
                      <option className={OPTION_CLASS} value="XAUUSD">XAU/USD Gold</option>
                      <option className={OPTION_CLASS} value="BTCUSD">BTC/USD Bitcoin</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* RR Results */}
              <div className="space-y-4">
                <div className="space-y-6 rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-6 shadow-2xl sm:p-8">
                  <div>
                    <div className="font-mono text-xs uppercase text-[#9CA3AF]">Risk-to-Reward Ratio</div>
                    <div className="mt-1 font-mono text-4xl font-black tracking-tight text-[#D4AF37] tabular-nums sm:text-5xl">
                      1 : {rrRatio.toFixed(2)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 border-t border-white/[0.08] pt-4 font-mono sm:grid-cols-2">
                    <div>
                      <div className="text-[11px] uppercase text-rose-400">Potential Loss</div>
                      <div className="mt-0.5 text-xl font-bold text-rose-400 tabular-nums">
                        -${dollarRisk.toFixed(2)} ({riskDistance.toFixed(1)} pips)
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] uppercase text-[#10B981]">Potential Profit</div>
                      <div className="mt-0.5 text-xl font-bold text-[#10B981] tabular-nums">
                        +${dollarReward.toFixed(2)} ({rewardDistance.toFixed(1)} pips)
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-white/[0.08] pt-4 font-mono">
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase text-[#D1D5DB]">Required Breakeven Win Rate:</span>
                      <span className="text-base font-bold text-[#F8FAFC] tabular-nums">
                        {breakevenWinRate !== null ? `${breakevenWinRate.toFixed(1)}%` : "--"}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs text-[#9CA3AF] tabular-nums">
                      {breakevenWinRate !== null
                        ? `At a 1:${rrRatio.toFixed(2)} RR, winning at least ${breakevenWinRate.toFixed(1)}% of your trades sustains positive expectancy.`
                        : "Enter distinct Entry, Stop Loss, and Take Profit prices to compute required breakeven win rate."}
                    </div>
                  </div>
                </div>

                <RiskRewardPayoffChart
                  rrRatio={rrRatio}
                  breakevenWinRate={breakevenWinRate}
                  dollarRisk={dollarRisk}
                  dollarReward={dollarReward}
                />
              </div>
            </div>
          )}

          {/* Tab 7: Account Compounding & Wealth Growth Simulator */}
          {activeTab === "compound" && (
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 shadow-2xl sm:p-8 lg:col-span-5">
                <h2 className="flex items-center gap-2 text-base font-bold uppercase tracking-wider text-[#F8FAFC]">
                  <LineChart className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                  <span>Growth Parameters</span>
                </h2>

                <div className="space-y-4">
                  <div>
                    <label htmlFor="comp-start" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                      Initial Starting Capital ($)
                    </label>
                    <input
                      id="comp-start"
                      type="number"
                      value={compStartingBalance}
                      onChange={(e) => setCompStartingBalance(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="comp-pct" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                        Monthly Target (%)
                      </label>
                      <input
                        id="comp-pct"
                        type="number"
                        step="0.5"
                        value={compMonthlyGainPct}
                        onChange={(e) => setCompMonthlyGainPct(Number(e.target.value) || 0)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="comp-months" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                        Horizon (Months)
                      </label>
                      <input
                        id="comp-months"
                        type="number"
                        value={compMonths}
                        onChange={(e) => setCompMonths(Math.min(60, Math.max(1, Number(e.target.value) || 1)))}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="comp-add" className="mb-2 block font-mono text-xs uppercase text-[#D1D5DB]">
                      Monthly Addition ($ optional)
                    </label>
                    <input
                      id="comp-add"
                      type="number"
                      value={compMonthlyAddition}
                      onChange={(e) => setCompMonthlyAddition(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-6 lg:col-span-7">
                <div className="space-y-6 rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-6 shadow-2xl sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-widest text-[#D4AF37]">
                      Compounding Trajectory
                    </span>
                    <span className="font-mono text-xs font-bold text-[#10B981] tabular-nums">
                      +{compoundResult.totalReturnPct.toFixed(1)}% Projected
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4 font-mono">
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Projected Balance</div>
                      <div className="mt-1 text-2xl font-black text-[#F8FAFC] tabular-nums">
                        ${compoundResult.finalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4 font-mono">
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Total Profit Earned</div>
                      <div className="mt-1 text-2xl font-black text-[#10B981] tabular-nums">
                        +${compoundResult.totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-4 font-mono">
                      <div className="text-[11px] uppercase text-[#9CA3AF]">Duration</div>
                      <div className="mt-1 text-2xl font-black text-[#D4AF37] tabular-nums">
                        {compMonths} Months
                      </div>
                    </div>
                  </div>

                  <CompoundingGrowthChart
                    startingBalance={compStartingBalance}
                    monthlyAddition={compMonthlyAddition}
                    schedule={compoundResult.schedule}
                  />

                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                      Month-by-Month Compounding Breakdown
                    </div>
                    <div className="max-h-60 overflow-y-auto rounded-xl border border-white/[0.08]">
                      <table className="w-full text-left font-mono text-xs">
                        <thead className="sticky top-0 border-b border-white/[0.08] bg-[#05070B] text-[10px] uppercase text-[#9CA3AF]">
                          <tr>
                            <th className="p-2.5">Month</th>
                            <th className="p-2.5">Starting ($)</th>
                            <th className="p-2.5">Monthly Gain ($)</th>
                            <th className="p-2.5">Ending Balance ($)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.06] tabular-nums">
                          {compoundResult.schedule.map((row) => (
                            <tr key={row.month} className="hover:bg-[#121A2B]/60">
                              <td className="p-2.5 text-[#9CA3AF]">Month {row.month}</td>
                              <td className="p-2.5 text-[#D1D5DB]">${row.start.toFixed(2)}</td>
                              <td className="p-2.5 font-bold text-[#10B981]">+${row.gain.toFixed(2)}</td>
                              <td className="p-2.5 font-bold text-[#F8FAFC]">${row.end.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 8: Swap Financing Calculator */}
          {activeTab === "swap" && (
            <div className="grid gap-8 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8 lg:grid-cols-2">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-[#F8FAFC]">
                  Overnight Financing &amp; Rollover Cost ({activeSpec.label})
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="swap-side" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Direction
                    </label>
                    <select
                      id="swap-side"
                      value={swapSide}
                      onChange={(e) => setSwapSide(e.target.value as "BUY" | "SELL")}
                      className={SELECT_CLASS}
                    >
                      <option className={OPTION_CLASS} value="BUY">Long (BUY)</option>
                      <option className={OPTION_CLASS} value="SELL">Short (SELL)</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="swap-lots" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Volume (Lots)
                    </label>
                    <input
                      id="swap-lots"
                      type="number"
                      step="0.01"
                      value={swapLots}
                      onChange={(e) => setSwapLots(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="swap-nights" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Nights Held
                    </label>
                    <input
                      id="swap-nights"
                      type="number"
                      min={1}
                      value={swapNights}
                      onChange={(e) => setSwapNights(Math.max(1, Number(e.target.value) || 1))}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-center rounded-xl border border-white/[0.08] bg-[#05070B] p-5 font-mono">
                <div className="text-[11px] uppercase text-[#9CA3AF]">
                  Estimated Total Overnight Swap (incl. Wednesday 3x rollover)
                </div>
                <div
                  className={`mt-2 text-3xl font-bold tabular-nums ${
                    totalSwapCost >= 0 ? "text-[#10B981]" : "text-rose-400"
                  }`}
                >
                  {totalSwapCost >= 0 ? "+" : "-"}${Math.abs(totalSwapCost).toFixed(2)}
                </div>
                <div className="mt-2 text-xs text-[#9CA3AF] tabular-nums">
                  Benchmark daily rate: ${dailySwapRate.toFixed(2)}/lot/night
                </div>
              </div>
            </div>
          )}

          {/* Tab 9: ATR Volatility Stop Sizer */}
          {activeTab === "atr" && (
            <div className="grid gap-8 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8 lg:grid-cols-2">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-[#F8FAFC]">
                  Volatility-Adjusted ATR Position Sizer
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="atr-pips" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Current 14-Period ATR (Pips)
                    </label>
                    <input
                      id="atr-pips"
                      type="number"
                      min={1}
                      value={atrValuePips}
                      onChange={(e) => setAtrValuePips(Math.max(1, Number(e.target.value) || 1))}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="atr-mult" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      ATR Stop Multiple
                    </label>
                    <input
                      id="atr-mult"
                      type="number"
                      step="0.1"
                      min={0.5}
                      value={atrMultiplier}
                      onChange={(e) => setAtrMultiplier(Math.max(0.5, Number(e.target.value) || 1))}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-white/[0.08] bg-[#05070B] p-5 font-mono sm:grid-cols-2">
                <div>
                  <div className="text-[11px] uppercase text-[#9CA3AF]">Volatility Stop Distance</div>
                  <div className="mt-1 text-2xl font-bold text-[#38BDF8] tabular-nums">{atrStopPips} pips</div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-[#9CA3AF]">Adjusted Safe Size</div>
                  <div className="mt-1 text-2xl font-bold text-[#D4AF37] tabular-nums">
                    {atrLotResult.lotSize.toFixed(2)} lots
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 10: Multi-Currency Correlation Hedge */}
          {activeTab === "hedge" && (
            <div className="grid gap-8 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8 lg:grid-cols-2">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-[#F8FAFC]">
                  Beta &amp; Correlation Hedge Ratio Sizer
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="hedge-lots" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Primary Lots
                    </label>
                    <input
                      id="hedge-lots"
                      type="number"
                      step="0.01"
                      value={hedgeBaseLots}
                      onChange={(e) => setHedgeBaseLots(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="hedge-corr" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Correlation (r)
                    </label>
                    <input
                      id="hedge-corr"
                      type="number"
                      step="0.05"
                      min={-1}
                      max={1}
                      value={hedgeCorrelation}
                      onChange={(e) => setHedgeCorrelation(Math.max(-1, Math.min(1, Number(e.target.value) || 0)))}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="hedge-atr" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Hedge Pair ATR (pips)
                    </label>
                    <input
                      id="hedge-atr"
                      type="number"
                      min={1}
                      value={hedgeSecondaryAtr}
                      onChange={(e) => setHedgeSecondaryAtr(Math.max(1, Number(e.target.value) || 1))}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-center rounded-xl border border-white/[0.08] bg-[#05070B] p-5 font-mono">
                <div className="text-[11px] uppercase text-[#9CA3AF]">Volatility-Adjusted Offset Volume</div>
                <div className="mt-2 text-3xl font-bold text-[#D4AF37] tabular-nums">{hedgeSecondaryLots} lots</div>
                <div className="mt-1.5 text-xs text-[#D1D5DB]">
                  Direction bias:{" "}
                  {hedgeCorrelation >= 0
                    ? "Opposite direction offset required"
                    : "Same direction offset required"}
                </div>
              </div>
            </div>
          )}

          {/* Tab 11: Expectancy & Kelly Criterion */}
          {activeTab === "kelly" && (
            <div className="grid gap-8 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 sm:p-8 lg:grid-cols-2">
              <div className="space-y-4">
                <h2 className="text-base font-bold uppercase text-[#F8FAFC]">
                  Strategy Expectancy &amp; Fractional Kelly Sizer
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="kelly-wr" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Win Rate (%)
                    </label>
                    <input
                      id="kelly-wr"
                      type="number"
                      min={1}
                      max={99}
                      value={kellyWinRate}
                      onChange={(e) => setKellyWinRate(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="kelly-winr" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Avg Winner (R)
                    </label>
                    <input
                      id="kelly-winr"
                      type="number"
                      step="0.1"
                      value={kellyAvgWinR}
                      onChange={(e) => setKellyAvgWinR(Number(e.target.value) || 0)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label htmlFor="kelly-lossr" className="mb-1.5 block text-xs text-[#D1D5DB]">
                      Avg Loser (R)
                    </label>
                    <input
                      id="kelly-lossr"
                      type="number"
                      step="0.1"
                      value={kellyAvgLossR}
                      onChange={(e) => setKellyAvgLossR(Number(e.target.value) || 1)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 items-center gap-4 rounded-xl border border-white/[0.08] bg-[#05070B] p-5 font-mono sm:grid-cols-3">
                <div>
                  <div className="text-[11px] uppercase text-[#9CA3AF]">Expectancy</div>
                  <div
                    className={`mt-1 text-xl font-bold tabular-nums ${
                      kellyResult.expectancyR >= 0 ? "text-[#10B981]" : "text-rose-400"
                    }`}
                  >
                    {kellyResult.expectancyR}R
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-[#9CA3AF]">Full Kelly</div>
                  <div className="mt-1 text-xl font-bold text-[#F8FAFC] tabular-nums">
                    {kellyResult.fullKellyPct}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase text-[#9CA3AF]">Desk Half-Kelly</div>
                  <div className="mt-1 text-xl font-bold text-[#D4AF37] tabular-nums">
                    {kellyResult.halfKellyPct}%
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Viral Share & Attribution Bar */}
          <ViralShareBar
            badgeLabel="Share Calculator"
            title={`${CALCULATOR_TABS.find((t) => t.id === activeTab)?.label || "Position Size"} Calculator (${pair}) | IFXTrades`}
            summary={
              activeTab === "lot" && validLotInputs
                ? `${pair} sizing: ${lotResult.lotSize} lots at ${riskPercent}% risk ($${lotResult.riskAmount.toFixed(2)}) with ${stopLossPips} pips SL.`
                : "Free contract-verified FX, Gold, and Crypto Perps position sizing, pip value, margin, and Kelly risk calculators."
            }
            path={
              activeTab === "lot" && normalizedUrlPair
                ? `/calculators/lot/${normalizedUrlPair.toLowerCase()}`
                : `/calculators/${activeTab}`
            }
          />

          {/* Native Disclosed Broker Sponsor Card */}
          <BrokerSponsorSlot placement="blog_inline_sponsor" />

          {/* Institutional Funnel Conversion Banner */}
          <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/30 bg-[#0B101B] p-6 shadow-2xl sm:p-8">
            <div className="relative z-10 flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div className="max-w-2xl space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Disciplined Execution Framework</span>
                </div>
                <h3 className="text-xl font-black uppercase tracking-tight text-[#F8FAFC] sm:text-2xl">
                  Convert Position Math Into Repeatable Risk Control.
                </h3>
                <p className="text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">
                  Log position sizes directly into the IFX Tradebook, audit prop-firm survival odds, or commission bespoke white-box MQL5 algorithms.
                </p>
              </div>
              <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
                <Link
                  to="/journal"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-[#05070B] px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#F8FAFC] transition hover:border-[#D4AF37]/45 hover:text-[#E6C25A] md:flex-initial"
                >
                  <span>Open Tradebook</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signup" } }));
                  }}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 font-mono text-xs font-black uppercase tracking-wider text-[#05070B] shadow-lg shadow-[#D4AF37]/20 transition hover:bg-[#E6C25A] md:flex-initial"
                >
                  <span>Free Trader Pass</span>
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Non-Broker Compliance Notice */}
          <footer className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 text-center text-xs leading-relaxed text-[#9CA3AF]">
            IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
          </footer>
            </>
          ) : (
            <section role="alert" className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 text-sm text-amber-200">
              <h2 className="font-bold text-amber-100">No verified contract specification for {pair}</h2>
              <p className="mt-2 max-w-2xl leading-relaxed">Position sizing is unavailable for this symbol. No alternate instrument has been substituted and no recommendation is being shown.</p>
              <Link to="/calculators/lot" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-amber-200 px-4 font-semibold text-[#05070B]">Open a supported calculator</Link>
            </section>
          )}
        </div>
      </div>
    </>
  );
};

export default CalculatorsHub;
