import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Minus, Plus, Search } from "lucide-react";

const KNOWN_SYMBOLS = [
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

const SYMBOL_DEFAULTS: Record<string, { open: number; step: number }> = {
  XAUUSD: { open: 2650.0, step: 5.0 },
  XAGUSD: { open: 31.2, step: 0.35 },
  EURUSD: { open: 1.085, step: 0.0025 },
  GBPUSD: { open: 1.268, step: 0.003 },
  USDJPY: { open: 154.2, step: 0.45 },
  GBPJPY: { open: 195.4, step: 0.65 },
  AUDUSD: { open: 0.652, step: 0.0025 },
  USDCAD: { open: 1.392, step: 0.003 },
  BTCUSDT: { open: 92500, step: 850 },
  ETHUSDT: { open: 3280, step: 55 },
  SOLUSDT: { open: 218, step: 4.5 },
  XRPUSDT: { open: 2.35, step: 0.08 },
  BTCUSD: { open: 92500, step: 850 },
  ETHUSD: { open: 3280, step: 55 },
  SOLUSD: { open: 218, step: 4.5 },
  NVDA: { open: 138.5, step: 2.5 },
  AAPL: { open: 234.0, step: 2.0 },
  MSFT: { open: 428.0, step: 4.0 },
  TSLA: { open: 332.0, step: 5.0 },
  AMZN: { open: 212.0, step: 3.0 },
  META: { open: 590.0, step: 7.0 },
  GOOGL: { open: 182.0, step: 2.5 },
  SPY: { open: 598.0, step: 3.0 },
  QQQ: { open: 510.0, step: 3.5 },
  "RELIANCE.NS": { open: 1295.0, step: 14.0 },
  "TCS.NS": { open: 4180.0, step: 35.0 },
  "HDFCBANK.NS": { open: 1740.0, step: 18.0 },
  NAS100: { open: 20850, step: 75 },
  SPX500: { open: 5980, step: 20 },
  US30: { open: 43800, step: 140 },
  GER40: { open: 19450, step: 65 },
  NIFTY50: { open: 24250, step: 95 },
  USOIL: { open: 70.5, step: 0.85 },
};

function estimateAssetPnl(symbol: string, size: number, directionalDiff: number): number {
  const s = symbol.toUpperCase();
  if (/XAU/.test(s)) return directionalDiff * size * 100;
  if (/XAG/.test(s)) return directionalDiff * size * 5000;
  if (/(JPY)$/.test(s) && s.length === 6) return directionalDiff * size * 1000;
  if (/^(EUR|GBP|AUD|NZD|USD|CAD|CHF){2}$/.test(s)) return directionalDiff * size * 100000;
  if (/(BTC|ETH|SOL|XRP|BNB|DOGE|AVAX|USDT|US30|NAS100|SPX500|GER40|UK100|NIFTY|BANKNIFTY|JP225|USOIL|UKOIL|XTIUSD|NATGAS)/.test(s)) {
    return directionalDiff * size;
  }
  // Global Equities / Stocks (shares * price change)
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
}

export const Mt5QuickTicket: React.FC<Mt5QuickTicketProps> = ({
  onQuickLog,
  disabled = false,
  freeLimitReached = false,
  onUpgradeClick,
}) => {
  const [symbolInput, setSymbolInput] = useState("XAUUSD");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [lots, setLots] = useState("0.10");
  const [openPrice, setOpenPrice] = useState("2650.00");
  const [closePrice, setClosePrice] = useState("2655.00");
  const [pnl, setPnl] = useState("50.00");
  const [stopLoss, setStopLoss] = useState("");
  const [pnlTouched, setPnlTouched] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [submittingSide, setSubmittingSide] = useState<"BUY" | "SELL" | null>(null);

  const normalizedQuery = symbolInput.trim().toUpperCase();

  const suggestions = useMemo(() => {
    if (!normalizedQuery) return KNOWN_SYMBOLS.slice(0, 8);
    return KNOWN_SYMBOLS.filter((s) => s.includes(normalizedQuery)).slice(0, 8);
  }, [normalizedQuery]);

  const fallbackRandomPicks = useMemo(() => {
    if (suggestions.length > 0) return [];
    return ["XAUUSD", "BTCUSD", "NVDA"];
  }, [suggestions.length]);

  const applySymbolPreset = (sym: string) => {
    const clean = sym.trim().toUpperCase();
    setSymbolInput(clean);
    setShowSuggestions(false);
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
    if (freeLimitReached) {
      onUpgradeClick?.();
      return;
    }
    const cleanSymbol = symbolInput.trim().toUpperCase();
    const parsedLots = Number(lots);
    const parsedOpen = Number(openPrice) || 100;
    let parsedClose = Number(closePrice) || parsedOpen;
    if (!pnlTouched && direction === "SELL" && parsedClose > parsedOpen) {
      // Automatically mirror the target move downward for a SELL execution if user hasn't set custom exit/PnL
      parsedClose = Math.max(0.0001, Number((parsedOpen - Math.abs(parsedClose - parsedOpen)).toFixed(4)));
      setClosePrice(String(parsedClose));
    }
    const directionalDiff = direction === "BUY" ? parsedClose - parsedOpen : parsedOpen - parsedClose;
    const rawEst = estimateAssetPnl(cleanSymbol, parsedLots, directionalDiff);
    const parsedPnl = pnlTouched ? (Number(pnl) || 0) : Number((Number.isFinite(rawEst) && rawEst !== 0 ? rawEst : 50).toFixed(2));
    const parsedSl = stopLoss.trim() ? Number(stopLoss) : undefined;
    if (!cleanSymbol || !Number.isFinite(parsedLots) || parsedLots <= 0) return;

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
    <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#0D121D] p-4 sm:p-5 space-y-3.5 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-[#9A6F0C]/30">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">
              Quick Trade Recorder
            </span>
            <span className="rounded-full border border-[#38BDF8]/30 bg-[#38BDF8]/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50">
              Analytics Journal Only · Non-Custodial
            </span>
          </div>
          <p className="mt-0.5 text-[11px] sm:text-xs text-[#CBD5E1]">
            Log a completed execution in 3 seconds: pick pair, set size &amp; P&amp;L/SL, then tap Short (SELL) or Long (BUY).
          </p>
        </div>
        {freeLimitReached && (
          <button
            type="button"
            onClick={onUpgradeClick}
            className="fi-btn-gold rounded-full bg-[#D4AF37] px-3.5 py-1.5 font-mono text-[10px] font-bold text-[#05070B] transition hover:bg-[#E6C25A] cursor-pointer"
          >
            <span className="text-[#05070B]">5-Ticket Free Sandbox · Unlock Pro ($10/mo)</span>
          </button>
        )}
      </div>

      {/* Quick Asset Presets (FX + Gold + Crypto) + Outcome Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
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
              className={`rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold transition cursor-pointer ${
                symbolInput === preset.sym
                  ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A]"
                  : "border border-white/15 bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <span className="text-[#9CA3AF]">Outcome:</span>
          <button
            type="button"
            onClick={() => {
              setPnl("125.00");
              setPnlTouched(true);
            }}
            className="cursor-pointer rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-2.5 py-1 font-bold text-[#10B981] hover:bg-[#10B981]/20 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
          >
            Target Hit (+$125)
          </button>
          <button
            type="button"
            onClick={() => {
              setPnl("-50.00");
              setPnlTouched(true);
            }}
            className="cursor-pointer rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 font-bold text-rose-400 hover:bg-rose-500/20 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700"
          >
            Stopped Out (-$50)
          </button>
          <button
            type="button"
            onClick={() => {
              setShowDetails(true);
              setPnlTouched(true);
            }}
            className="cursor-pointer rounded-lg border border-white/15 bg-[#05070B] px-2.5 py-1 font-bold text-[#D1D5DB] hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300"
          >
            Custom $
          </button>
        </div>
      </div>

      {/* Mobile-First Pair Search + MT5 [ SELL | Lot Size +/- | BUY ] Bar */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[230px_1fr]">
        <div className="relative">
          <label className="block font-mono text-[10px] uppercase text-[#9CA3AF] mb-1">
            Instrument Pair
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]" />
            <input
              type="text"
              value={symbolInput}
              onFocus={() => setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
              onChange={(e) => {
                setSymbolInput(e.target.value.toUpperCase());
                setShowSuggestions(true);
              }}
              placeholder="XAU, EUR, NVDA, AAPL..."
              className="h-12 w-full rounded-xl border border-slate-700 bg-[#111827] pl-9 pr-3 font-mono text-base sm:text-sm font-bold uppercase text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
          {showSuggestions && (normalizedQuery.length > 0 || suggestions.length > 0) && (
            <div className="absolute left-0 right-0 z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-white/20 bg-[#0B101B] p-1 shadow-2xl [[data-theme=pearl]_&]:border-slate-300">
              {normalizedQuery.length >= 2 && !KNOWN_SYMBOLS.includes(normalizedQuery) && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySymbolPreset(normalizedQuery);
                  }}
                  className="flex w-full items-center justify-between rounded-lg bg-[#D4AF37]/10 px-3 py-2.5 text-left font-mono text-xs text-[#D4AF37] hover:bg-[#D4AF37]/20 cursor-pointer [[data-theme=pearl]_&]:bg-amber-50"
                >
                  <span className="font-bold">Use custom: {normalizedQuery}</span>
                  <span className="text-[10px]">Stock / Custom</span>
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
                  className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left font-mono text-xs text-[#F8FAFC] hover:bg-[#D4AF37]/15 hover:text-[#D4AF37] cursor-pointer [[data-theme=pearl]_&]:hover:bg-amber-50"
                >
                  <span className="font-bold">{sym}</span>
                  <span className="text-[10px] text-[#9CA3AF]">Tap to pick</span>
                </button>
              ))}
              {fallbackRandomPicks.length > 0 && (
                <div className="border-t border-white/10 mt-1 pt-1 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="px-3 py-1 font-mono text-[10px] uppercase text-[#9CA3AF]">Quick picks</div>
                  {fallbackRandomPicks.map((sym) => (
                    <button
                      key={sym}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applySymbolPreset(sym);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left font-mono text-xs text-[#D1D5DB] hover:bg-white/[0.06] cursor-pointer [[data-theme=pearl]_&]:hover:bg-slate-100"
                    >
                      <span className="font-bold">{sym}</span>
                      <span className="text-[10px] text-[#9CA3AF]">Popular</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* MT5 SELL | Lots +/- | BUY */}
        <div>
          <span className="block font-mono text-[10px] uppercase text-[#9CA3AF] mb-1">
            One-Click Execution Bar
          </span>
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch overflow-hidden rounded-xl border border-white/20 bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-300">
            <button
              type="button"
              disabled={disabled || submittingSide !== null}
              onClick={() => void handleTrigger("SELL")}
              className="flex h-12 items-center justify-center bg-rose-600 px-2 font-mono text-sm font-black uppercase tracking-wider text-[#FFFFFF] transition hover:bg-rose-500 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              {submittingSide === "SELL" ? "Logging..." : "SELL"}
            </button>

            <div className="flex items-center border-x border-white/15 bg-[#0B101B] px-1 [[data-theme=pearl]_&]:border-slate-300">
              <button
                type="button"
                aria-label="Decrease lot size"
                onClick={() => adjustLots(-0.01)}
                className="flex h-10 w-8 items-center justify-center rounded text-[#F8FAFC] hover:bg-white/10 cursor-pointer [[data-theme=pearl]_&]:hover:bg-slate-200"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="number"
                aria-label="Lot size"
                min="0.01"
                step="0.01"
                value={lots}
                onChange={(e) => setLots(e.target.value)}
                className="w-14 sm:w-16 rounded bg-transparent text-center font-mono text-sm font-bold text-[#D4AF37] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase lot size"
                onClick={() => adjustLots(0.01)}
                className="flex h-10 w-8 items-center justify-center rounded text-[#F8FAFC] hover:bg-white/10 cursor-pointer [[data-theme=pearl]_&]:hover:bg-slate-200"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              disabled={disabled || submittingSide !== null}
              onClick={() => void handleTrigger("BUY")}
              className="flex h-12 items-center justify-center bg-emerald-600 px-2 font-mono text-sm font-black uppercase tracking-wider text-[#FFFFFF] transition hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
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
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-[#D4AF37]"
        >
          {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          {showDetails ? "Hide Entry / Exit / SL / P&L" : "Set Entry, Exit, Stop Loss & P&L"}
        </button>
      </div>

      <div className={`${showDetails ? "grid" : "hidden sm:grid"} grid-cols-2 gap-2.5 sm:grid-cols-4`}>
        <label className="font-mono text-[10px] font-semibold uppercase text-[#CBD5E1]">
          Entry
          <input
            type="number"
            step="any"
            value={openPrice}
            onChange={(e) => setOpenPrice(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-2.5 text-xs font-semibold text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
          />
        </label>
        <label className="font-mono text-[10px] font-semibold uppercase text-[#CBD5E1]">
          Exit
          <input
            type="number"
            step="any"
            value={closePrice}
            onChange={(e) => setClosePrice(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-2.5 text-xs font-semibold text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
          />
        </label>
        <label className="font-mono text-[10px] font-semibold uppercase text-[#CBD5E1]">
          Realized P&amp;L ($)
          <input
            type="number"
            step="any"
            value={pnl}
            onChange={(e) => {
              setPnl(e.target.value);
              setPnlTouched(true);
            }}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-2.5 text-base sm:text-xs font-semibold text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
          />
        </label>
        <label className="font-mono text-[10px] font-semibold uppercase text-[#CBD5E1]">
          Stop Loss (SL)
          <input
            type="number"
            step="any"
            placeholder="Optional"
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
            className="mt-1 h-9 w-full rounded-lg border border-slate-700 bg-[#111827] px-2.5 text-xs font-semibold text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none"
          />
        </label>
      </div>
    </div>
  );
};
