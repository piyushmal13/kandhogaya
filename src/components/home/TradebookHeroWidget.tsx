import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BellRing, CheckCircle2, Layers, ShieldCheck, Smartphone } from "lucide-react";
import { useProStatus } from "../../hooks/useProStatus";

const SAMPLE_PAIRS = [
  { symbol: "XAU/USD", bid: "2,664.40", ask: "2,664.62", slPips: 35, riskPct: "0.75%" },
  { symbol: "BTC/USD", bid: "92,480", ask: "92,515", slPips: 120, riskPct: "1.00%" },
  { symbol: "ETH/USD", bid: "3,284.50", ask: "3,286.10", slPips: 25, riskPct: "0.80%" },
  { symbol: "SOL/USD", bid: "218.40", ask: "218.65", slPips: 18, riskPct: "0.75%" },
  { symbol: "EUR/USD", bid: "1.08420", ask: "1.08422", slPips: 18, riskPct: "0.50%" },
] as const;

export const TradebookHeroWidget: React.FC = () => {
  const isProMember = useProStatus();
  const [selectedSymbol, setSelectedSymbol] = useState(0);
  const [lots, setLots] = useState(0.1);
  const [lastSimSide, setLastSimSide] = useState<"BUY" | "SELL" | null>(null);

  const pair = SAMPLE_PAIRS[selectedSymbol];
  const stepLots = (delta: number) => {
    setLots((prev) => Math.max(0.01, Math.min(20, Number((prev + delta).toFixed(2)))));
  };

  const handleQuickLogPreview = (side: "BUY" | "SELL") => {
    setLastSimSide(side);
    try {
      const key = "ifx_tradebook_local_trades_v1";
      const existing = JSON.parse(window.localStorage.getItem(key) || "[]");
      const list = Array.isArray(existing) ? existing : [];
      const cleanSym = pair.symbol.replace("/", "");
      const basePrice = Number(pair.bid.replace(/,/g, "")) || 100;
      const delta = cleanSym === "XAUUSD" ? 4.5 : cleanSym === "BTCUSD" ? 450 : 0.0025;
      const closePrice = side === "BUY" ? basePrice + delta : Math.max(0.0001, basePrice - delta);
      const nowIso = new Date().toISOString();
      const openIso = new Date(Date.now() - 5 * 60_000).toISOString();
      const entry = {
        id: `local-${Date.now()}`,
        account_id: "local-acct",
        user_id: "local-user",
        ticket_number: null,
        symbol: cleanSym,
        direction: side,
        lots,
        openTime: openIso,
        closeTime: nowIso,
        open_time: openIso,
        close_time: nowIso,
        openPrice: basePrice,
        closePrice,
        open_price: basePrice,
        close_price: closePrice,
        pnl: Number((lots * 250).toFixed(2)),
        commission: 0,
        swap: 0,
        account_currency: "USD",
        tag: "Tradebook Quick Log",
      };
      window.localStorage.setItem(key, JSON.stringify([...list, entry]));
    } catch {
      // ignore storage quota errors
    }
  };

  return (
    <div className="rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-5 sm:p-6 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-[#9A6F0C]/30">
      {/* Top Product Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5 [[data-theme=pearl]_&]:border-slate-200">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#D4AF37]" />
          <span className="text-xs font-semibold tracking-tight text-[#F8FAFC]">
            IFX Tradebook Pro · Execution Journal
          </span>
        </div>
        <span className="rounded-md border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#F4DF9B] tabular-nums [[data-theme=pearl]_&]:border-[#9A6F0C]/35 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#785304]">
          {isProMember ? "PRO ACTIVE" : "2-Ticket Starter · $10 / 30d"}
        </span>
      </div>

      {/* Pair Selector Chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {SAMPLE_PAIRS.map((p, idx) => (
          <button
            key={p.symbol}
            type="button"
            onClick={() => setSelectedSymbol(idx)}
            className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-semibold transition cursor-pointer ${
              selectedSymbol === idx
                ? "fi-btn-gold bg-[#D4AF37] text-[#05070B] hover:bg-[#E6C25A]"
                : "border border-white/[0.14] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300"
            }`}
          >
            {p.symbol}
          </button>
        ))}
      </div>

      {/* Authentic MT5 1-Click Execution Bar */}
      <div className="mt-3.5 grid grid-cols-[1fr_auto_1fr] items-stretch overflow-hidden rounded-xl border border-white/15 bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-300">
        <button
          type="button"
          onClick={() => handleQuickLogPreview("SELL")}
          className="flex flex-col items-center justify-center bg-rose-600 py-2.5 px-2 text-[#FFFFFF] transition hover:bg-rose-500 cursor-pointer"
        >
          <span className="font-mono text-[9px] font-bold uppercase tracking-widest">SELL MARKET</span>
          <span className="font-mono text-sm font-bold tabular-nums">{pair.bid}</span>
        </button>

        <div className="flex items-center gap-1 border-x border-white/15 bg-[#0B101B] px-2.5 [[data-theme=pearl]_&]:border-slate-300">
          <button
            type="button"
            aria-label="Decrease lot size"
            onClick={() => stepLots(-0.05)}
            className="h-7 w-7 rounded border border-white/[0.14] bg-[#05070B] font-mono text-sm font-bold text-[#F8FAFC] hover:border-[#D4AF37]/50 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-200"
          > - </button>
          <div className="px-1.5 text-center">
            <div className="font-mono text-[9px] uppercase text-[#9CA3AF]">Lots</div>
            <div className="font-mono text-xs font-bold tabular-nums text-[#D4AF37]">{lots.toFixed(2)}</div>
          </div>
          <button
            type="button"
            aria-label="Increase lot size"
            onClick={() => stepLots(0.05)}
            className="h-7 w-7 rounded border border-white/[0.14] bg-[#05070B] font-mono text-sm font-bold text-[#F8FAFC] hover:border-[#D4AF37]/50 cursor-pointer [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-200"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleQuickLogPreview("BUY")}
          className="flex flex-col items-center justify-center bg-emerald-600 py-2.5 px-2 text-[#FFFFFF] transition hover:bg-emerald-500 cursor-pointer"
        >
          <span className="font-mono text-[9px] font-bold uppercase tracking-widest">BUY MARKET</span>
          <span className="font-mono text-sm font-bold tabular-nums">{pair.ask}</span>
        </button>
      </div>

      {/* Real-Time Guardrail Readout */}
      <div className="mt-3 rounded-xl border border-white/[0.08] bg-[#05070B] p-3.5 space-y-1.5 [[data-theme=pearl]_&]:border-slate-200">
        {lastSimSide ? (
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {lastSimSide} {lots.toFixed(2)} {pair.symbol} | SL Required
            </span>
            <span className="font-mono text-[10px] text-[#38BDF8]">Risk {pair.riskPct}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-[#D1D5DB]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              No-SL &amp; Revenge-Trade Guardrail Active
            </span>
            <span className="font-mono text-[10px] font-semibold text-[#10B981]">PROP SAFE</span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1">
            <BellRing className="h-3 w-3 text-[#D4AF37]" /> 15m Pre-CPI WhatsApp Alerts
          </span>
          <span className="inline-flex items-center gap-1">
            <Smartphone className="h-3 w-3 text-[#38BDF8]" /> Installable App Shortcut
          </span>
        </div>
      </div>

      {/* Conversion CTAs */}
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {isProMember ? (
          <Link
            to="/journal"
            className="sm:col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:border-emerald-300"
          >
            Open Pro Execution Journal <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <>
            <Link
              to="/journal?upgrade=pro"
              className="fi-btn-gold inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 text-xs font-semibold text-[#05070B] transition hover:bg-[#E6C25A]"
            >
              <span className="text-[#05070B]">Unlock Pro · $10/30d</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#05070B]" />
            </Link>
            <Link
              to="/journal"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#05070B] px-4 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#D4AF37]/55 hover:bg-[#131C2E] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:hover:bg-slate-200"
            >
              Open 2-Ticket Sandbox
            </Link>
          </>
        )}
      </div>
    </div>
  );
};
