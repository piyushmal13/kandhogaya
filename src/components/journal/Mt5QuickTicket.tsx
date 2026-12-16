import React, { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Minus, Plus, Search } from "lucide-react";

export const RECENT_TRADE_SYMBOLS_KEY = "ifx_recent_trade_symbols_v1";
const MAX_RECENT_SYMBOLS = 8;

export const KNOWN_SYMBOLS = [
  "XAUUSD",
  "XAGUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "GBPJPY",
  "EURJPY",
  "EURGBP",
  "AUDUSD",
  "USDCAD",
  "USDCHF",
  "NZDUSD",
  "US30",
  "NAS100",
  "SPX500",
  "GER40",
  "UK100",
  "NIFTY50",
  "BANKNIFTY",
  "JP225",
  "USOIL",
  "UKOIL",
  "XTIUSD",
  "NATGAS",
  "BTCUSDT",
  "ETHUSDT",
  "SOLUSDT",
  "XRPUSDT",
  "BTCUSD",
  "ETHUSD",
  "SOLUSD",
  "XRPUSD",
  "AAPL",
  "NVDA",
  "MSFT",
  "TSLA",
  "AMZN",
  "META",
  "GOOGL",
  "AMD",
  "SPY",
  "QQQ",
  "TSM",
  "RELIANCE.NS",
  "TCS.NS",
  "HDFCBANK.NS",
  "INFY.NS",
  "ASML.AS",
  "SAP.DE",
];

export const SYMBOL_DEFAULTS: Record<string, { open: number; step: number }> = {
  XAUUSD: { open: 2650.0, step: 5.0 },
  XAGUSD: { open: 31.2, step: 0.35 },
  EURUSD: { open: 1.085, step: 0.0025 },
  GBPUSD: { open: 1.268, step: 0.003 },
  USDJPY: { open: 154.2, step: 0.45 },
  GBPJPY: { open: 195.4, step: 0.65 },
  EURJPY: { open: 165.4, step: 0.5 },
  AUDUSD: { open: 0.652, step: 0.0025 },
  USDCAD: { open: 1.392, step: 0.003 },
  USDCHF: { open: 0.882, step: 0.0025 },
  EURGBP: { open: 0.855, step: 0.002 },
  NZDUSD: { open: 0.594, step: 0.0025 },
  BTCUSDT: { open: 92500, step: 850 },
  ETHUSDT: { open: 3280, step: 55 },
  SOLUSDT: { open: 218, step: 4.5 },
  XRPUSDT: { open: 2.35, step: 0.08 },
  BTCUSD: { open: 92500, step: 850 },
  ETHUSD: { open: 3280, step: 55 },
  SOLUSD: { open: 218, step: 4.5 },
  XRPUSD: { open: 2.35, step: 0.08 },
  NVDA: { open: 138.5, step: 2.5 },
  AAPL: { open: 234.0, step: 2.0 },
  MSFT: { open: 428.0, step: 4.0 },
  TSLA: { open: 332.0, step: 5.0 },
  AMZN: { open: 212.0, step: 3.0 },
  META: { open: 590.0, step: 7.0 },
  GOOGL: { open: 182.0, step: 2.5 },
  AMD: { open: 145.0, step: 2.5 },
  SPY: { open: 598.0, step: 3.0 },
  QQQ: { open: 510.0, step: 3.5 },
  TSM: { open: 195.0, step: 3.0 },
  "RELIANCE.NS": { open: 1295.0, step: 14.0 },
  "TCS.NS": { open: 4180.0, step: 35.0 },
  "HDFCBANK.NS": { open: 1740.0, step: 18.0 },
  "INFY.NS": { open: 1860.0, step: 18.0 },
  "ASML.AS": { open: 685.0, step: 8.0 },
  "SAP.DE": { open: 224.0, step: 3.0 },
  NAS100: { open: 20850, step: 75 },
  SPX500: { open: 5980, step: 20 },
  US30: { open: 43800, step: 140 },
  GER40: { open: 19450, step: 65 },
  UK100: { open: 8250, step: 35 },
  NIFTY50: { open: 24250, step: 95 },
  BANKNIFTY: { open: 51400, step: 180 },
  JP225: { open: 38900, step: 160 },
  USOIL: { open: 70.5, step: 0.85 },
  UKOIL: { open: 74.2, step: 0.85 },
  XTIUSD: { open: 70.5, step: 0.85 },
  NATGAS: { open: 2.95, step: 0.08 },
};

export function readRecentTradeSymbols(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_TRADE_SYMBOLS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const clean = item.trim().toUpperCase();
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
        if (out.length >= MAX_RECENT_SYMBOLS) break;
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function saveRecentTradeSymbol(symbol: string): string[] {
  const clean = symbol.trim().toUpperCase();
  const current = readRecentTradeSymbols();
  if (!clean) return current;
  const next = [clean, ...current.filter((s) => s !== clean)].slice(0, MAX_RECENT_SYMBOLS);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(RECENT_TRADE_SYMBOLS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function estimateAssetPnl(
  symbol: string,
  size: number,
  directionalDiff: number,
  closeRef?: number
): number {
  const clean = symbol.trim().toUpperCase().replace(/[^A-Z0-9.]/g, "");
  if (!Number.isFinite(size) || size <= 0 || !Number.isFinite(directionalDiff)) return 0;
  if (/XAU|GOLD/.test(clean)) return directionalDiff * size * 100;
  if (/XAG/.test(clean)) return directionalDiff * size * 5000;
  if (/JPY$/.test(clean) && clean.length === 6 && !/BTC|ETH|SOL|XRP|BNB/.test(clean)) {
    const ref = Number.isFinite(closeRef) && (closeRef as number) > 0 ? (closeRef as number) : 150;
    return (directionalDiff * size * 100000) / Math.max(50, ref);
  }
  if (/^(EUR|GBP|AUD|NZD|USD|CAD|CHF){2}$/.test(clean)) return directionalDiff * size * 100000;
  return directionalDiff * size;
}

export interface QuickTicketSubmit {
  symbol: string;
  direction: "BUY" | "SELL";
  lots: number;
  openPrice: number;
  closePrice: number;
  pnl: number;
  stopLoss?: number;
}

interface Mt5QuickTicketProps {
  onQuickLog: (ticket: QuickTicketSubmit) => Promise<void> | void;
  disabled?: boolean;
  freeLimitReached?: boolean;
  onUpgradeClick?: () => void;
  requireSignIn?: boolean;
  onSignInClick?: () => void;
}

export const Mt5QuickTicket: React.FC<Mt5QuickTicketProps> = ({
  onQuickLog,
  disabled = false,
  freeLimitReached = false,
  onUpgradeClick,
  requireSignIn = false,
  onSignInClick,
}) => {
  const [symbolInput, setSymbolInput] = useState("XAUUSD");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [symbolFilterActive, setSymbolFilterActive] = useState(false);
  const [recentSymbols, setRecentSymbols] = useState<string[]>(() => readRecentTradeSymbols());
  const [lots, setLots] = useState("0.10");
  const [openPrice, setOpenPrice] = useState("2650.00");
  const [closePrice, setClosePrice] = useState("2655.00");
  const [pnl, setPnl] = useState("50.00");
  const [stopLoss, setStopLoss] = useState("");
  const [pnlTouched, setPnlTouched] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [submittingSide, setSubmittingSide] = useState<"BUY" | "SELL" | null>(null);

  const normalizedQuery = symbolInput.trim().toUpperCase();

  useEffect(() => {
    if (pnlTouched) return;
    const parsedOpen = Number(openPrice);
    const parsedClose = Number(closePrice);
    const parsedLots = Number(lots);
    if (
      !Number.isFinite(parsedOpen) ||
      parsedOpen <= 0 ||
      !Number.isFinite(parsedClose) ||
      parsedClose <= 0 ||
      !Number.isFinite(parsedLots) ||
      parsedLots <= 0
    ) {
      setPnl("0.00");
      return;
    }
    const est = estimateAssetPnl(symbolInput, parsedLots, parsedClose - parsedOpen, parsedClose);
    setPnl(Number.isFinite(est) ? est.toFixed(2) : "0.00");
  }, [symbolInput, openPrice, closePrice, lots, pnlTouched]);

  const matchingRecent = useMemo(() => {
    if (!symbolFilterActive || !normalizedQuery) return recentSymbols;
    return recentSymbols.filter((s) => s.includes(normalizedQuery));
  }, [recentSymbols, symbolFilterActive, normalizedQuery]);

  const suggestions = useMemo(() => {
    const recentSet = new Set(matchingRecent);
    const base = !symbolFilterActive || !normalizedQuery
      ? KNOWN_SYMBOLS
      : KNOWN_SYMBOLS.filter((s) => s.includes(normalizedQuery));
    return base.filter((s) => !recentSet.has(s)).slice(0, 8);
  }, [symbolFilterActive, normalizedQuery, matchingRecent]);

  const fallbackRandomPicks = useMemo(() => {
    if (suggestions.length > 0 || matchingRecent.length > 0) return [];
    return ["XAUUSD", "BTCUSD", "NVDA"];
  }, [suggestions.length, matchingRecent.length]);

  const applySymbolPreset = (sym: string) => {
    const clean = sym.trim().toUpperCase();
    setSymbolInput(clean);
    setShowSuggestions(false);
    setSymbolFilterActive(false);
    setRecentSymbols(saveRecentTradeSymbol(clean));
    const preset = SYMBOL_DEFAULTS[clean];
    if (preset) {
      setOpenPrice(String(preset.open));
      setClosePrice(String(Number((preset.open + preset.step).toFixed(4))));
    }
    setPnlTouched(false);
  };

  const adjustLots = (delta: number) => {
    const current = Number(lots) || 0.01;
    const next = Math.max(0.01, Number((current + delta).toFixed(2)));
    setLots(next.toFixed(2));
  };

  const handleTrigger = async (direction: "BUY" | "SELL") => {
    if (requireSignIn) {
      onSignInClick?.();
      return;
    }
    if (freeLimitReached) {
      onUpgradeClick?.();
      return;
    }
    const cleanSymbol = symbolInput.trim().toUpperCase();
    const parsedLots = Number(lots);
    const parsedOpen = Number(openPrice);
    const parsedClose = closePrice.trim() === "" ? parsedOpen : Number(closePrice);
    if (
      !cleanSymbol ||
      !Number.isFinite(parsedLots) ||
      parsedLots <= 0 ||
      !Number.isFinite(parsedOpen) ||
      parsedOpen <= 0 ||
      !Number.isFinite(parsedClose) ||
      parsedClose <= 0
    ) {
      return;
    }

    const directionalDiff = direction === "BUY" ? parsedClose - parsedOpen : parsedOpen - parsedClose;
    const rawEst = estimateAssetPnl(cleanSymbol, parsedLots, directionalDiff, parsedClose);
    const manualPnl = Number(pnl);
    const parsedPnl = pnlTouched
      ? Number.isFinite(manualPnl)
        ? Number(manualPnl.toFixed(2))
        : 0
      : Number.isFinite(rawEst)
      ? Number(rawEst.toFixed(2))
      : 0;
    const parsedSl = stopLoss.trim() ? Number(stopLoss) : undefined;

    setRecentSymbols(saveRecentTradeSymbol(cleanSymbol));
    setSubmittingSide(direction);
    try {
      await onQuickLog({
        symbol: cleanSymbol,
        direction,
        lots: parsedLots,
        openPrice: parsedOpen,
        closePrice: parsedClose,
        pnl: parsedPnl,
        stopLoss: parsedSl && Number.isFinite(parsedSl) ? parsedSl : undefined,
      });
    } finally {
      setSubmittingSide(null);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-[#D4AF37]/35 bg-[#0D121D] p-4 shadow-[var(--shadow-card)] sm:p-6 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
              Quick trade recorder
            </span>
            <span className="rounded-md border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-1 font-mono text-[11px] font-medium text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1]">
              Non-custodial ledger
            </span>
          </div>
          <p className="mt-1 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
            Pick an instrument, set size, entry, and exit, then tap SELL or BUY to log a completed execution.
          </p>
        </div>
        {freeLimitReached && !requireSignIn && (
          <button
            type="button"
            onClick={onUpgradeClick}
            className="fi-btn-gold cursor-pointer rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-semibold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
          >
            <span className="text-[#05070B]">5-trade limit reached · Upgrade to Pro ($10/30d)</span>
          </button>
        )}
      </div>

      {requireSignIn && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 py-2 text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-slate-900">
          <span>Sign in free to log &amp; sync your 5 starter trades</span>
          <button
            type="button"
            onClick={onSignInClick}
            className="cursor-pointer rounded-lg border border-[#38BDF8]/40 bg-[#05070B] px-3 py-1 font-mono text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#05070B] [[data-theme=pearl]_&]:border-sky-400 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0369A1] [[data-theme=pearl]_&]:hover:bg-sky-700 [[data-theme=pearl]_&]:hover:text-white"
          >
            Sign in
          </button>
        </div>
      )}

      {/* Quick Asset Presets + Outcome Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { sym: "XAUUSD", label: "XAU/USD" },
            { sym: "EURUSD", label: "EUR/USD" },
            { sym: "BTCUSDT", label: "BTC/USDT" },
            { sym: "NVDA", label: "NVDA" },
            { sym: "NAS100", label: "NAS 100" },
            { sym: "RELIANCE.NS", label: "RELIANCE.NS" },
          ].map((preset) => (
            <button
              key={preset.sym}
              type="button"
              onClick={() => applySymbolPreset(preset.sym)}
              className={`cursor-pointer rounded-lg px-3 py-1 font-mono text-[11px] font-semibold transition-colors ${
                symbolInput === preset.sym
                  ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A]"
                  : "border border-white/15 bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:bg-slate-100"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Outcome:</span>
          <button
            type="button"
            onClick={() => {
              setPnl("125.00");
              setPnlTouched(true);
            }}
            className="cursor-pointer rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-1 font-semibold text-[#10B981] transition-colors hover:bg-[#10B981]/20 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-[#047857]"
          >
            Target +$125
          </button>
          <button
            type="button"
            onClick={() => {
              setPnl("-50.00");
              setPnlTouched(true);
            }}
            className="cursor-pointer rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-1 font-semibold text-rose-400 transition-colors hover:bg-rose-500/20 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700"
          >
            Stop -$50
          </button>
          <button
            type="button"
            onClick={() => {
              setShowDetails(true);
              setPnlTouched(true);
            }}
            className="cursor-pointer rounded-lg border border-white/15 bg-[#05070B] px-3 py-1 font-semibold text-[#D1D5DB] transition-colors hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:bg-slate-100"
          >
            Custom $
          </button>
        </div>
      </div>

      {/* Pair Search + MT5 [ SELL | Lot Size +/- | BUY ] Bar */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[240px_1fr]">
        <div className="relative">
          <label
            htmlFor="quick-ticket-symbol"
            className="mb-1 block font-mono text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600"
          >
            Instrument pair
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
            <input
              id="quick-ticket-symbol"
              type="text"
              value={symbolInput}
              onFocus={() => {
                setRecentSymbols(readRecentTradeSymbols());
                setSymbolFilterActive(false);
                setShowSuggestions(true);
              }}
              onClick={() => {
                setRecentSymbols(readRecentTradeSymbols());
                setSymbolFilterActive(false);
                setShowSuggestions(true);
              }}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
              onChange={(e) => {
                setSymbolInput(e.target.value.toUpperCase());
                setSymbolFilterActive(true);
                setShowSuggestions(true);
              }}
              placeholder="XAU, EUR, NVDA, AAPL..."
              className="h-12 w-full rounded-xl border border-slate-700 bg-[#111827] pl-9 pr-3 font-mono text-base font-semibold uppercase text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none sm:text-sm [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
            />
          </div>
          {showSuggestions && (
            <div className="absolute left-0 right-0 z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-white/20 bg-[#0B101B] p-1 shadow-2xl [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              {matchingRecent.length > 0 && (
                <div className="mb-1 border-b border-white/10 pb-1 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="px-3 py-1 font-mono text-[11px] font-medium text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                    Recent
                  </div>
                  {matchingRecent.map((sym) => (
                    <button
                      key={`recent-${sym}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applySymbolPreset(sym);
                      }}
                      onClick={() => applySymbolPreset(sym)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left font-mono text-xs text-[#F8FAFC] transition-colors hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-amber-50 [[data-theme=pearl]_&]:hover:text-[#7C5806]"
                    >
                      <span className="font-semibold">{sym}</span>
                      <span className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">Select</span>
                    </button>
                  ))}
                </div>
              )}

              {symbolFilterActive && normalizedQuery.length >= 2 && !KNOWN_SYMBOLS.includes(normalizedQuery) && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySymbolPreset(normalizedQuery);
                  }}
                  onClick={() => applySymbolPreset(normalizedQuery)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg bg-[#D4AF37]/10 px-3 py-2 text-left font-mono text-xs text-[#D4AF37] transition-colors hover:bg-[#D4AF37]/20 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                >
                  <span className="font-semibold">Use custom: {normalizedQuery}</span>
                  <span className="text-[11px]">Custom</span>
                </button>
              )}

              {suggestions.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySymbolPreset(sym);
                  }}
                  onClick={() => applySymbolPreset(sym)}
                  className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left font-mono text-xs text-[#F8FAFC] transition-colors hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-amber-50 [[data-theme=pearl]_&]:hover:text-[#7C5806]"
                >
                  <span className="font-semibold">{sym}</span>
                  <span className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">Select</span>
                </button>
              ))}

              {fallbackRandomPicks.length > 0 && (
                <div className="mt-1 border-t border-white/10 pt-1 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="px-3 py-1 font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                    Quick picks
                  </div>
                  {fallbackRandomPicks.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applySymbolPreset(sym);
                      }}
                      onClick={() => applySymbolPreset(sym)}
                      className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left font-mono text-xs text-[#D1D5DB] transition-colors hover:bg-white/[0.06] [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-slate-100"
                    >
                      <span className="font-semibold">{sym}</span>
                      <span className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">Popular</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* MT5 SELL | Lots +/- | BUY */}
        <div>
          <span className="mb-1 block font-mono text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
            One-click execution
          </span>
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch overflow-hidden rounded-xl border border-white/20 bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50">
            <button
              type="button"
              disabled={disabled || submittingSide !== null}
              onClick={() => void handleTrigger("SELL")}
              className="flex h-12 cursor-pointer items-center justify-center bg-rose-600 px-3 font-mono text-sm font-bold tracking-wider text-white transition-colors hover:bg-rose-500 active:scale-[0.98] disabled:opacity-50"
            >
              {submittingSide === "SELL" ? "Logging..." : "SELL"}
            </button>

            <div className="flex items-center border-x border-white/15 bg-[#0B101B] px-1 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white">
              <button
                type="button"
                aria-label="Decrease lot size"
                onClick={() => adjustLots(-0.01)}
                className="flex h-10 w-8 cursor-pointer items-center justify-center rounded-lg text-[#F8FAFC] transition-colors hover:bg-white/10 [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:bg-slate-100"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                type="number"
                aria-label="Lot size"
                min="0.01"
                step="0.01"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
                className="w-16 rounded bg-transparent text-center font-mono text-sm font-semibold text-[#D4AF37] tabular-nums focus:outline-none [[data-theme=pearl]_&]:text-[#7C5806]"
              />
              <button
                type="button"
                aria-label="Increase lot size"
                onClick={() => adjustLots(0.01)}
                className="flex h-10 w-8 cursor-pointer items-center justify-center rounded-lg text-[#F8FAFC] transition-colors hover:bg-white/10 [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:bg-slate-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={disabled || submittingSide !== null}
              onClick={() => void handleTrigger("BUY")}
              className="flex h-12 cursor-pointer items-center justify-center bg-emerald-600 px-3 font-mono text-sm font-bold tracking-wider text-white transition-colors hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50"
            >
              {submittingSide === "BUY" ? "Logging..." : "BUY"}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Collapsible Prices / SL Strip (always open on sm+) */}
      <div className="sm:hidden">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-2 font-mono text-xs font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
        >
          {showDetails ? <ChevronUp className="h-4 w-4" aria-hidden="true" /> : <ChevronDown className="h-4 w-4" aria-hidden="true" />}
          {showDetails ? "Hide entry, exit, SL & P&L" : "Set entry, exit, SL & P&L"}
        </button>
      </div>

      <div className={`${showDetails ? "grid" : "hidden sm:grid"} grid-cols-2 gap-3 sm:grid-cols-4`}>
        <label className="font-mono text-[11px] font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
          Entry
          <input
            type="number"
            step="any"
            value={openPrice}
            onChange={(e) => setOpenPrice(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-3 text-xs font-semibold text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
          />
        </label>
        <label className="font-mono text-[11px] font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
          Exit
          <input
            type="number"
            step="any"
            value={closePrice}
            onChange={(e) => setClosePrice(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-3 text-xs font-semibold text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
          />
        </label>
        <label className="font-mono text-[11px] font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
          Realized P&amp;L ($)
          <input
            type="number"
            step="any"
            value={pnl}
            onChange={(e) => {
              setPnl(e.target.value);
              setPnlTouched(true);
            }}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-3 text-base font-semibold text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:outline-none sm:text-xs [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
          />
        </label>
        <label className="font-mono text-[11px] font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
          Stop loss (SL)
          <input
            type="number"
            step="any"
            placeholder="Optional"
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-3 text-xs font-semibold text-[#F8FAFC] tabular-nums placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C]"
          />
        </label>
      </div>
    </div>
  );
};
