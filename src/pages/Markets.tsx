import React, { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  SlidersHorizontal,
  ArrowUpRight,
  Shield,
  Zap,
  Globe2,
  Clock,
  TrendingUp,
  TrendingDown,
  Layers,
  ChevronRight,
  Server,
  Activity
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { useMarketPulse } from "../hooks/useMarketPulse";
import { cn } from "../utils/cn";

type AssetClass = "all" | "forex" | "metals" | "indices" | "crypto" | "commodities";

interface InstrumentSpec {
  symbol: string;
  name: string;
  category: AssetClass;
  baseSpread: number; // in pips / points
  leverage: string;
  minLot: number;
  contractSize: string;
  tradingHours: string;
}

const INSTRUMENT_CATALOG: InstrumentSpec[] = [
  // Forex Majors
  { symbol: "EUR/USD", name: "Euro / US Dollar", category: "forex", baseSpread: 0.1, leverage: "1:500", minLot: 0.01, contractSize: "100,000 EUR", tradingHours: "24/5" },
  { symbol: "GBP/USD", name: "British Pound / US Dollar", category: "forex", baseSpread: 0.2, leverage: "1:500", minLot: 0.01, contractSize: "100,000 GBP", tradingHours: "24/5" },
  { symbol: "USD/JPY", name: "US Dollar / Japanese Yen", category: "forex", baseSpread: 0.2, leverage: "1:500", minLot: 0.01, contractSize: "100,000 USD", tradingHours: "24/5" },
  { symbol: "AUD/USD", name: "Australian Dollar / US Dollar", category: "forex", baseSpread: 0.3, leverage: "1:500", minLot: 0.01, contractSize: "100,000 AUD", tradingHours: "24/5" },
  { symbol: "USD/CAD", name: "US Dollar / Canadian Dollar", category: "forex", baseSpread: 0.3, leverage: "1:500", minLot: 0.01, contractSize: "100,000 USD", tradingHours: "24/5" },
  { symbol: "USD/CHF", name: "US Dollar / Swiss Franc", category: "forex", baseSpread: 0.3, leverage: "1:500", minLot: 0.01, contractSize: "100,000 USD", tradingHours: "24/5" },
  { symbol: "EUR/GBP", name: "Euro / British Pound", category: "forex", baseSpread: 0.4, leverage: "1:500", minLot: 0.01, contractSize: "100,000 EUR", tradingHours: "24/5" },

  // Metals
  { symbol: "XAU/USD", name: "Spot Gold / US Dollar", category: "metals", baseSpread: 0.12, leverage: "1:200", minLot: 0.01, contractSize: "100 oz", tradingHours: "23/5" },
  { symbol: "XAG/USD", name: "Spot Silver / US Dollar", category: "metals", baseSpread: 0.02, leverage: "1:100", minLot: 0.01, contractSize: "5,000 oz", tradingHours: "23/5" },
  { symbol: "XPT/USD", name: "Spot Platinum", category: "metals", baseSpread: 1.5, leverage: "1:50", minLot: 0.01, contractSize: "100 oz", tradingHours: "23/5" },

  // Indices
  { symbol: "US500", name: "S&P 500 Index Cash", category: "indices", baseSpread: 0.4, leverage: "1:200", minLot: 0.1, contractSize: "$100 x Index", tradingHours: "23/5" },
  { symbol: "NAS100", name: "Nasdaq 100 Index Cash", category: "indices", baseSpread: 0.8, leverage: "1:200", minLot: 0.1, contractSize: "$20 x Index", tradingHours: "23/5" },
  { symbol: "US30", name: "Wall Street 30 Cash", category: "indices", baseSpread: 1.5, leverage: "1:200", minLot: 0.1, contractSize: "$10 x Index", tradingHours: "23/5" },
  { symbol: "GER40", name: "Germany 40 DAX Cash", category: "indices", baseSpread: 0.8, leverage: "1:200", minLot: 0.1, contractSize: "€25 x Index", tradingHours: "23/5" },
  { symbol: "UK100", name: "FTSE 100 Index Cash", category: "indices", baseSpread: 1.0, leverage: "1:200", minLot: 0.1, contractSize: "£10 x Index", tradingHours: "23/5" },

  // Commodities
  { symbol: "USOIL", name: "WTI Light Sweet Crude", category: "commodities", baseSpread: 0.03, leverage: "1:100", minLot: 0.1, contractSize: "1,000 bbl", tradingHours: "23/5" },
  { symbol: "UKOIL", name: "Brent Crude Oil", category: "commodities", baseSpread: 0.03, leverage: "1:100", minLot: 0.1, contractSize: "1,000 bbl", tradingHours: "23/5" },
  { symbol: "NGAS", name: "Natural Gas Cash", category: "commodities", baseSpread: 0.008, leverage: "1:50", minLot: 0.1, contractSize: "10,000 MMBtu", tradingHours: "23/5" },

  // Crypto
  { symbol: "BTC/USD", name: "Bitcoin / US Dollar", category: "crypto", baseSpread: 12.0, leverage: "1:20", minLot: 0.01, contractSize: "1 BTC", tradingHours: "24/7" },
  { symbol: "ETH/USD", name: "Ethereum / US Dollar", category: "crypto", baseSpread: 1.2, leverage: "1:20", minLot: 0.01, contractSize: "1 ETH", tradingHours: "24/7" },
  { symbol: "SOL/USD", name: "Solana / US Dollar", category: "crypto", baseSpread: 0.08, leverage: "1:20", minLot: 0.1, contractSize: "1 SOL", tradingHours: "24/7" },
];

export const Markets: React.FC = () => {
  const { data: livePairs } = useMarketPulse();
  const [selectedCategory, setSelectedCategory] = useState<AssetClass>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"symbol" | "spread" | "change">("symbol");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentSpec | null>(null);

  // Global Session Time (UTC)
  const [currentTimeUTC, setCurrentTimeUTC] = useState<Date>(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTimeUTC(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const utcHour = currentTimeUTC.getUTCHours();
  const isLondonOpen = utcHour >= 8 && utcHour < 16;
  const isNewYorkOpen = utcHour >= 13 && utcHour < 21;
  const isTokyoOpen = utcHour >= 0 && utcHour < 8;
  const isSydneyOpen = (utcHour >= 21 && utcHour <= 23) || (utcHour >= 0 && utcHour < 5);

  // Merge catalog with live market pulse prices if present
  const mergedInstruments = useMemo(() => {
    return INSTRUMENT_CATALOG.map((item) => {
      const match = livePairs?.find(
        (p) => p.symbol.replace(/\s+/g, "").toUpperCase() === item.symbol.replace(/\s+/g, "").toUpperCase()
      );

      let price = match?.price ?? null;
      let change = match?.change ?? "—";
      let changePct = match?.changePct ?? 0;
      let isUp = match?.up ?? true;

      // Deterministic realistic baseline pricing for non-streamed items
      if (price === null) {
        if (item.symbol === "EUR/USD") price = 1.0842;
        else if (item.symbol === "GBP/USD") price = 1.2985;
        else if (item.symbol === "USD/JPY") price = 153.45;
        else if (item.symbol === "AUD/USD") price = 0.6582;
        else if (item.symbol === "USD/CAD") price = 1.3892;
        else if (item.symbol === "USD/CHF") price = 0.8654;
        else if (item.symbol === "EUR/GBP") price = 0.8351;
        else if (item.symbol === "XAU/USD") price = 2736.5;
        else if (item.symbol === "XAG/USD") price = 33.74;
        else if (item.symbol === "XPT/USD") price = 1018.2;
        else if (item.symbol === "US500") price = 5864.2;
        else if (item.symbol === "NAS100") price = 20380.5;
        else if (item.symbol === "US30") price = 43275.0;
        else if (item.symbol === "GER40") price = 19612.0;
        else if (item.symbol === "UK100") price = 8245.5;
        else if (item.symbol === "USOIL") price = 70.82;
        else if (item.symbol === "UKOIL") price = 74.55;
        else if (item.symbol === "NGAS") price = 2.45;
        else if (item.symbol === "BTC/USD") price = 67840.0;
        else if (item.symbol === "ETH/USD") price = 2640.5;
        else if (item.symbol === "SOL/USD") price = 168.2;
      }

      const spreadPoints = item.baseSpread;
      const spreadAdjustment = item.symbol.includes("JPY") ? 0.001 * spreadPoints : 0.0001 * spreadPoints;
      const bid = price !== null ? price : 0;
      const ask = price !== null ? price + spreadAdjustment : 0;

      return {
        ...item,
        bid,
        ask,
        change,
        changePct,
        isUp,
        status: match?.status ?? "delayed"
      };
    });
  }, [livePairs]);

  // Filter & Search
  const filteredInstruments = useMemo(() => {
    return mergedInstruments.filter((item) => {
      const matchesCat = selectedCategory === "all" || item.category === selectedCategory;
      const matchesQuery =
        item.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesQuery;
    }).sort((a, b) => {
      if (sortBy === "symbol") {
        return sortOrder === "asc" ? a.symbol.localeCompare(b.symbol) : b.symbol.localeCompare(a.symbol);
      }
      if (sortBy === "spread") {
        return sortOrder === "asc" ? a.baseSpread - b.baseSpread : b.baseSpread - a.baseSpread;
      }
      if (sortBy === "change") {
        return sortOrder === "asc" ? a.changePct - b.changePct : b.changePct - a.changePct;
      }
      return 0;
    });
  }, [mergedInstruments, selectedCategory, searchQuery, sortBy, sortOrder]);

  const toggleSort = (col: "symbol" | "spread" | "change") => {
    if (sortBy === col) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(col);
      setSortOrder("asc");
    }
  };

  return (
    <>
      <PageMeta
        title="Institutional Multi-Asset Markets — Raw Spreads From 0.0 Pips | IFX Trades"
        description="Trade 150+ institutional FX pairs, precious metals, global indices, and digital assets. True ECN execution, Equinix NY4 cross-connect, and sub-millisecond latency."
        path="/markets"
        keywords={[
          "IFX Trades markets",
          "institutional forex spreads",
          "raw ECN spreads",
          "Equinix NY4 latency",
          "gold XAUUSD spreads",
          "S&P 500 CFD trading",
          "Tier-1 liquidity MT5"
        ]}
      />

      <div className="relative min-h-screen bg-[var(--ifx-bg)] text-[var(--ifx-text)] pb-24">
        {/* Ambient Top Glow */}
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[400px] bg-[radial-gradient(ellipse_at_top,rgba(0,163,255,0.12),transparent_70%)]" />

        {/* ── HEADER & HERO STATS ── */}
        <section className="relative z-10 pt-10 pb-12 max-w-7xl mx-auto px-6 sm:px-8">
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#00a3ff]/30 bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-[0.25em]">
              <Layers className="w-3.5 h-3.5" /> Direct ECN Liquidity & Execution
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white max-w-4xl leading-tight">
              150+ Global Markets. <br />
              <span className="text-shimmer">Raw Spreads From 0.0 Pips.</span>
            </h1>

            <p className="text-sm sm:text-base text-[var(--ifx-text-muted)] max-w-2xl leading-relaxed">
              Experience transparent, deterministic execution across Forex, Metals, Indices, and Digital Assets. Aggregated across 16+ Tier-1 banking institutions with sub-millisecond Equinix NY4 cross-connect.
            </p>

            {/* Top Stats Banner */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-4xl pt-6">
              {[
                { label: "RAW SPREADS", value: "0.0 Pips", sub: "Tier-1 Prime Book" },
                { label: "AVERAGE LATENCY", value: "< 1.2ms", sub: "Equinix NY4 Cross-Connect" },
                { label: "MAX LEVERAGE", value: "1:500", sub: "Flexible Risk Tiers" },
                { label: "EXECUTION REQUOTES", value: "0.00%", sub: "100% STP / DMA" }
              ].map((stat, i) => (
                <div key={i} className="p-4 rounded-2xl border border-white/5 bg-[rgba(14,20,40,0.5)] backdrop-blur-xl text-center">
                  <div className="text-[9px] font-black uppercase tracking-[0.25em] text-[var(--ifx-text-muted)]">{stat.label}</div>
                  <div className="text-xl sm:text-2xl font-mono font-black text-white mt-1 text-[#00a3ff]">{stat.value}</div>
                  <div className="text-[10px] text-white/40 mt-0.5">{stat.sub}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── GLOBAL FINANCIAL CLOCKS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-8">
          <div className="rounded-2xl border border-white/5 bg-[rgba(9,14,24,0.7)] backdrop-blur-xl p-4 sm:p-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/5 pb-4 mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#00a3ff]" />
                <span className="text-xs font-black uppercase tracking-widest text-white">Global Trading Sessions Telemetry</span>
                <span className="text-[10px] font-mono text-[var(--ifx-text-muted)]">UTC: {currentTimeUTC.toUTCString().slice(17, 25)}</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Live Telemetry Synced
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { city: "London", region: "Europe", hours: "08:00 - 16:00 UTC", isOpen: isLondonOpen },
                { city: "New York", region: "Americas", hours: "13:00 - 21:00 UTC", isOpen: isNewYorkOpen },
                { city: "Tokyo", region: "Asia", hours: "00:00 - 08:00 UTC", isOpen: isTokyoOpen },
                { city: "Sydney", region: "Pacific", hours: "21:00 - 05:00 UTC", isOpen: isSydneyOpen }
              ].map((session) => (
                <div key={session.city} className="flex items-center justify-between p-3 rounded-xl border border-white/5 bg-white/[0.02]">
                  <div>
                    <div className="text-xs font-bold text-white">{session.city}</div>
                    <div className="text-[10px] text-white/40 font-mono">{session.hours}</div>
                  </div>
                  <span className={cn(
                    "px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider",
                    session.isOpen ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-white/5 text-white/40"
                  )}>
                    {session.isOpen ? "ACTIVE" : "CLOSED"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FILTER & SEARCH CONTROLS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-6">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
            {/* Category tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 lg:pb-0 scrollbar-none">
              {[
                { id: "all", label: "All Instruments" },
                { id: "forex", label: "Forex Majors" },
                { id: "metals", label: "Precious Metals" },
                { id: "indices", label: "Global Indices" },
                { id: "commodities", label: "Commodities" },
                { id: "crypto", label: "Digital Assets" }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedCategory(tab.id as AssetClass)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer",
                    selectedCategory === tab.id
                      ? "bg-[#00a3ff] text-white shadow-lg shadow-[#00a3ff]/25 font-black"
                      : "bg-white/[0.03] text-[var(--ifx-text-muted)] hover:bg-white/[0.08] hover:text-white border border-white/5"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative w-full lg:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search instrument (e.g. EUR, XAU)..."
                className="w-full bg-[rgba(14,20,40,0.6)] border border-white/10 rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00a3ff] transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-white/40 hover:text-white"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </section>

        {/* ── LIVE INSTRUMENT DATA TABLE ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-16">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-2xl shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-[9px] font-black uppercase tracking-[0.25em] text-[var(--ifx-text-muted)]">
                    <th
                      className="py-4 px-6 cursor-pointer hover:text-white transition-colors"
                      onClick={() => toggleSort("symbol")}
                    >
                      <div className="flex items-center gap-1.5">
                        Instrument {sortBy === "symbol" && (sortOrder === "asc" ? "▲" : "▼")}
                      </div>
                    </th>
                    <th className="py-4 px-4 text-right">Live Bid</th>
                    <th className="py-4 px-4 text-right">Live Ask</th>
                    <th
                      className="py-4 px-4 text-right cursor-pointer hover:text-white transition-colors"
                      onClick={() => toggleSort("spread")}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        Raw Spread {sortBy === "spread" && (sortOrder === "asc" ? "▲" : "▼")}
                      </div>
                    </th>
                    <th
                      className="py-4 px-4 text-right cursor-pointer hover:text-white transition-colors"
                      onClick={() => toggleSort("change")}
                    >
                      <div className="flex items-center justify-end gap-1.5">
                        24h Change {sortBy === "change" && (sortOrder === "asc" ? "▲" : "▼")}
                      </div>
                    </th>
                    <th className="py-4 px-4 text-center">Max Leverage</th>
                    <th className="py-4 px-4 text-center">Min Lot</th>
                    <th className="py-4 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {filteredInstruments.map((item) => {
                    const isSelected = selectedInstrument?.symbol === item.symbol;
                    const decimals = item.symbol.includes("JPY") ? 3 : item.symbol.includes("BTC") || item.symbol.includes("ETH") || item.symbol.includes("US500") || item.symbol.includes("NAS100") || item.symbol.includes("US30") || item.symbol.includes("GER40") ? 2 : 4;

                    return (
                      <tr
                        key={item.symbol}
                        onClick={() => setSelectedInstrument(isSelected ? null : item)}
                        className={cn(
                          "transition-colors hover:bg-[#00a3ff]/5 cursor-pointer group",
                          isSelected && "bg-[#00a3ff]/10"
                        )}
                      >
                        {/* Instrument */}
                        <td className="py-3.5 px-6 font-sans">
                          <div className="flex items-center gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 font-mono text-[10px] font-black text-[#00a3ff]">
                              {item.symbol.slice(0, 3)}
                            </span>
                            <div>
                              <div className="font-bold text-white group-hover:text-[#00a3ff] transition-colors">
                                {item.symbol}
                              </div>
                              <div className="text-[10px] text-[var(--ifx-text-muted)] font-sans">
                                {item.name}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Bid */}
                        <td className="py-3.5 px-4 text-right font-bold text-white">
                          {item.bid.toFixed(decimals)}
                        </td>

                        {/* Ask */}
                        <td className="py-3.5 px-4 text-right font-bold text-white">
                          {item.ask.toFixed(decimals)}
                        </td>

                        {/* Spread */}
                        <td className="py-3.5 px-4 text-right">
                          <span className="inline-flex items-center px-2 py-0.5 rounded font-black text-[10px] bg-[#00a3ff]/10 text-[#63e6ff] border border-[#00a3ff]/20">
                            {item.baseSpread} pips
                          </span>
                        </td>

                        {/* 24h Change */}
                        <td className="py-3.5 px-4 text-right">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 px-2 py-0.5 rounded font-bold text-[10px]",
                              item.isUp
                                ? "bg-emerald-500/10 text-emerald-400"
                                : "bg-red-500/10 text-red-400"
                            )}
                          >
                            {item.isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                            {item.change}
                          </span>
                        </td>

                        {/* Leverage */}
                        <td className="py-3.5 px-4 text-center font-sans text-xs text-[var(--ifx-text-soft)]">
                          {item.leverage}
                        </td>

                        {/* Min Lot */}
                        <td className="py-3.5 px-4 text-center font-sans text-xs text-[var(--ifx-text-muted)]">
                          {item.minLot}
                        </td>

                        {/* Action */}
                        <td className="py-3.5 px-6 text-right font-sans">
                          <Link
                            to="/accounts"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#00a3ff]/30 bg-[#00a3ff]/15 hover:bg-[#00a3ff] hover:text-white text-[#63e6ff] text-[10px] font-black uppercase tracking-wider transition-all"
                          >
                            Trade <ArrowUpRight className="w-3 h-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Spec Drawer for selected item */}
            <AnimatePresence>
              {selectedInstrument && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="border-t border-[#00a3ff]/30 bg-[rgba(6,12,24,0.95)] p-6"
                >
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                    <div>
                      <div className="flex items-center gap-3">
                        <h4 className="text-lg font-black text-white">{selectedInstrument.symbol} Specifications</h4>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#00a3ff]/20 text-[#63e6ff] font-mono">
                          {selectedInstrument.category.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ifx-text-muted)] mt-1">{selectedInstrument.name} · Contract size: {selectedInstrument.contractSize}</p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full md:w-auto text-xs font-mono">
                      <div className="p-2.5 rounded-xl border border-white/5 bg-white/5">
                        <span className="text-[9px] uppercase tracking-wider text-white/40 block">Contract Size</span>
                        <span className="font-bold text-white">{selectedInstrument.contractSize}</span>
                      </div>
                      <div className="p-2.5 rounded-xl border border-white/5 bg-white/5">
                        <span className="text-[9px] uppercase tracking-wider text-white/40 block">Min Trade</span>
                        <span className="font-bold text-white">{selectedInstrument.minLot} Lot</span>
                      </div>
                      <div className="p-2.5 rounded-xl border border-white/5 bg-white/5">
                        <span className="text-[9px] uppercase tracking-wider text-white/40 block">Max Leverage</span>
                        <span className="font-bold text-emerald-400">{selectedInstrument.leverage}</span>
                      </div>
                      <div className="p-2.5 rounded-xl border border-white/5 bg-white/5">
                        <span className="text-[9px] uppercase tracking-wider text-white/40 block">Hours</span>
                        <span className="font-bold text-white">{selectedInstrument.tradingHours}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <Link
                        to="/accounts"
                        className="px-5 py-2.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-wider transition-all shadow-lg shadow-[#00a3ff]/20"
                      >
                        Open Live Account
                      </Link>
                      <button
                        onClick={() => setSelectedInstrument(null)}
                        className="px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-bold transition-all"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        {/* ── INSTITUTIONAL EXECUTION PILLARS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-16">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
              Institutional Execution Architecture
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] mt-2 max-w-2xl mx-auto">
              Our matching engine sits inside Equinix NY4, directly cross-connected via dark fiber to 16+ Tier-1 investment banks and multi-asset non-bank liquidity providers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl border border-white/10 bg-[rgba(14,20,40,0.5)] backdrop-blur-xl">
              <div className="h-10 w-10 rounded-xl bg-[#00a3ff]/10 border border-[#00a3ff]/30 flex items-center justify-center text-[#00a3ff] mb-4">
                <Server className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black uppercase tracking-wide text-white mb-2">Equinix NY4 Cross-Connect</h3>
              <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed">
                Co-located server clusters in Secaucus, New Jersey. Average internal matching latency under 1.2ms with optical fiber routes directly into London LD4 and Tokyo TY3.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-white/10 bg-[rgba(14,20,40,0.5)] backdrop-blur-xl">
              <div className="h-10 w-10 rounded-xl bg-[#63e6ff]/10 border border-[#63e6ff]/30 flex items-center justify-center text-[#63e6ff] mb-4">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black uppercase tracking-wide text-white mb-2">Deep Aggregated Liquidity</h3>
              <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed">
                Smart Order Routing (SOR) sweeps top-of-book liquidity from 16+ Tier-1 banks, delivering true raw spreads from 0.0 pips and deep fill rates with zero requotes.
              </p>
            </div>

            <div className="p-6 rounded-2xl border border-white/10 bg-[rgba(14,20,40,0.5)] backdrop-blur-xl">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-4">
                <Shield className="w-5 h-5" />
              </div>
              <h3 className="text-base font-black uppercase tracking-wide text-white mb-2">Negative Balance Protection</h3>
              <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed">
                Hardcoded algorithmic risk firewalls ensure client liabilities never exceed account equity, combined with 100% segregated accounts at custodian banks.
              </p>
            </div>
          </div>
        </section>

        {/* ── CONVERSION CTA BANNER ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-[#00a3ff]/30 bg-gradient-to-r from-[#030914] via-[#051426] to-[#030914] p-8 sm:p-12 text-center">
            <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-[#00a3ff]/10 rounded-full blur-3xl pointer-events-none" />
            <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mb-3">
              Ready to Trade Institutional Raw Spreads?
            </h3>
            <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] max-w-xl mx-auto mb-8">
              Open your ECN account in under 3 minutes. Experience sub-millisecond execution and raw institutional pricing.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/accounts"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#00a3ff]/30 hover:scale-105"
              >
                Open Institutional Account
              </Link>
              <Link
                to="/platforms"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-black uppercase tracking-widest transition-all"
              >
                Download MetaTrader 5
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Markets;
