import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BellRing, CheckCircle2, Layers, ShieldCheck, Smartphone } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";

const SAMPLE_PAIRS = [
  { symbol: "XAU/USD", bid: "2,664.40", ask: "2,664.62", slPips: 35, riskPct: "0.75%" },
  { symbol: "BTC/USD", bid: "92,480", ask: "92,515", slPips: 120, riskPct: "1.00%" },
  { symbol: "ETH/USD", bid: "3,284.50", ask: "3,286.10", slPips: 25, riskPct: "0.80%" },
  { symbol: "SOL/USD", bid: "218.40", ask: "218.65", slPips: 18, riskPct: "0.75%" },
  { symbol: "EUR/USD", bid: "1.08420", ask: "1.08422", slPips: 18, riskPct: "0.50%" },
] as const;

export const TradebookHeroWidget: React.FC = () => {
  const { user, userProfile } = useAuth();
  const isProMember = Boolean(user && userProfile?.isPro);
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
    <div className="fi-terminal-card rounded-2xl border border-[#D4AF37]/30 bg-[#121D34]/95 p-5 sm:p-6 shadow-[0_14px_40px_rgba(3,8,20,0.55)]">
      {/* Top Product Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3.5">
        <div className="flex items-center gap-2">
          <Layers className="h-3.5 w-3.5 text-[#D4AF37]" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#F8FAFC]">
            IFX Tradebook Pro · Institutional Journal
          </span>
        </div>
        <span className="rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#F4DF9B]">
          {isProMember ? "PRO DESK ACTIVE" : "2 Demo Tickets · $10 / 30d"}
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
                ? "bg-[#D4AF37] text-[#06080D]"
                : "border border-white/10 bg-[#06080D] text-slate-300 hover:border-[#D4AF37]/40 hover:text-white"
            }`}
          >
            {p.symbol}
          </button>
        ))}
      </div>

      {/* Authentic MT5 1-Click Execution Bar */}
      <div className="mt-3.5 grid grid-cols-[1fr_auto_1fr] items-stretch overflow-hidden rounded-xl border border-white/15 bg-[#06080D]">
        <button
          type="button"
          onClick={() => handleQuickLogPreview("SELL")}
          className="flex flex-col items-center justify-center bg-rose-500/10 py-2.5 px-2 text-rose-300 transition hover:bg-rose-500/20 cursor-pointer"
        >
          <span className="font-mono text-[9px] font-bold uppercase tracking-widest opacity-80">SELL MARKET</span>
          <span className="font-mono text-sm font-bold tabular-nums text-white">{pair.bid}</span>
        </button>

        <div className="flex items-center gap-1 border-x border-white/15 px-2.5">
          <button
            type="button"
            aria-label="Decrease lot size"
            onClick={() => stepLots(-0.05)}
            className="h-7 w-7 rounded bg-white/[0.06] font-mono text-sm font-bold text-slate-200 hover:bg-white/[0.12] cursor-pointer"
          > - </button>
          <div className="px-1.5 text-center">
            <div className="font-mono text-[9px] uppercase text-slate-400">Lots</div>
            <div className="font-mono text-xs font-bold tabular-nums text-[#D4AF37]">{lots.toFixed(2)}</div>
          </div>
          <button
            type="button"
            aria-label="Increase lot size"
            onClick={() => stepLots(0.05)}
            className="h-7 w-7 rounded bg-white/[0.06] font-mono text-sm font-bold text-slate-200 hover:bg-white/[0.12] cursor-pointer"
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={() => handleQuickLogPreview("BUY")}
          className="flex flex-col items-center justify-center bg-emerald-500/10 py-2.5 px-2 text-emerald-300 transition hover:bg-emerald-500/20 cursor-pointer"
        >
          <span className="font-mono text-[9px] font-bold uppercase tracking-widest opacity-80">BUY MARKET</span>
          <span className="font-mono text-sm font-bold tabular-nums text-white">{pair.ask}</span>
        </button>
      </div>

      {/* Real-Time Guardrail Readout */}
      <div className="mt-3 rounded-xl border border-white/[0.08] bg-[#06080D]/90 p-3 space-y-1.5">
        {lastSimSide ? (
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {lastSimSide} {lots.toFixed(2)} {pair.symbol} | SL Required
            </span>
            <span className="font-mono text-[10px] text-[#38BDF8]">Risk {pair.riskPct}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              No-SL &amp; Revenge-Trade Guardrail Active
            </span>
            <span className="font-mono text-[10px] text-[#10B981]">PROP SAFE</span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <BellRing className="h-3 w-3 text-[#D4AF37]" /> 15m Pre-CPI WhatsApp Alerts
          </span>
          <span className="inline-flex items-center gap-1">
            <Smartphone className="h-3 w-3 text-[#38BDF8]" /> Installable App Shortcut
          </span>
        </div>
      </div>

      {/* Conversion CTAs */}
      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {isProMember ? (
          <Link
            to="/journal"
            className="sm:col-span-2 inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300 transition hover:bg-emerald-500/25"
          >
            Open Pro Execution Journal <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <>
            <Link
              to="/journal?upgrade=pro"
              className="fi-btn-gold inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#D4AF37] bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#B68D2C] px-4 font-mono text-[11px] font-bold uppercase tracking-wider text-[#090F1E] shadow-[0_6px_18px_rgba(212,175,55,0.28)] transition hover:brightness-110"
            >
              Unlock Pro $10/30d <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/journal"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/[0.06] px-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F8FAFC] transition hover:border-[#D4AF37]/60 hover:bg-[#192846]"
            >
              Try 2-Ticket Demo
            </Link>
          </>
        )}
      </div>
    </div>
  );
};
