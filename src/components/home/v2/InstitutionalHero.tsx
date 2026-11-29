import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck, Lock, Globe2, Activity } from "lucide-react";
import { marketService, MarketTickerItem } from "../../../services/marketService";

const price = (symbol: string, value: number | null) => {
  if (value === null) return "Unavailable";
  const digits = symbol.includes("JPY") ? 3 : symbol.includes("XAU") || symbol.includes("XAG") || symbol.includes("BTC") || symbol.includes("ETH") ? 2 : 5;
  return value.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

export const InstitutionalHero: React.FC = () => {
  const [quotes, setQuotes] = useState<MarketTickerItem[]>([]);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const result = await marketService.getMarketPairs();
      if (!active) return;
      setQuotes(result);
      setCheckedAt(new Date().toISOString());
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const selected = ["EUR/USD", "GBP/USD", "USD/JPY", "XAU/USD"];
  const displayed = selected.map((symbol) => quotes.find((quote) => quote.symbol === symbol)).filter(Boolean) as MarketTickerItem[];

  return (
    <section className="relative bg-[#080a0d] text-[#f4f2ec] pt-16 pb-20 md:pt-24 md:pb-28">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-end">
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3 text-[11px] font-semibold tracking-[0.18em] uppercase text-[#c6ad70] mb-7">
              <span className="w-8 h-px bg-[#c6ad70]" />
              Independent market research • Established 2018
            </div>
            <h1 className="max-w-4xl text-[clamp(2.8rem,6.5vw,6.2rem)] leading-[0.98] font-semibold tracking-[-0.055em] text-[#f4f2ec]">
              Clarity for the markets.
              <span className="block text-[#c6ad70]">Discipline for every trade.</span>
            </h1>
            <p className="mt-8 max-w-2xl text-base md:text-lg leading-8 text-[#a9a9a4]">
              IFXTrades brings together market research, practical trading tools, risk education and systematic technology in one considered workspace.
            </p>
            <div className="mt-9 flex flex-col sm:flex-row gap-3">
              <Link to="/intelligence" className="inline-flex items-center justify-center gap-3 bg-[#c6ad70] text-[#101114] px-7 py-4 text-xs font-bold tracking-[0.14em] uppercase hover:bg-[#d8c38e] transition-colors">
                Explore market research <ArrowRight className="w-4 h-4" />
              </Link>
              <Link to="/academy" className="inline-flex items-center justify-center border border-white/20 px-7 py-4 text-xs font-bold tracking-[0.14em] uppercase text-white hover:border-[#c6ad70] hover:text-[#c6ad70] transition-colors">
                Learn with IFXTrades
              </Link>
            </div>
            <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 border-y border-white/10">
              <div className="py-5 sm:pr-5">
                <Globe2 className="w-4 h-4 text-[#c6ad70] mb-3" />
                <div className="text-sm font-semibold text-white">Global perspective</div>
                <div className="text-xs text-[#92938f] mt-1">Macro context across major markets</div>
              </div>
              <div className="py-5 sm:px-5 sm:border-l border-white/10">
                <ShieldCheck className="w-4 h-4 text-[#c6ad70] mb-3" />
                <div className="text-sm font-semibold text-white">Risk first</div>
                <div className="text-xs text-[#92938f] mt-1">Tools built around informed decisions</div>
              </div>
              <div className="py-5 sm:pl-5 sm:border-l border-white/10">
                <Lock className="w-4 h-4 text-[#c6ad70] mb-3" />
                <div className="text-sm font-semibold text-white">User control</div>
                <div className="text-xs text-[#92938f] mt-1">Clear boundaries and transparent workflows</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 border border-white/12 bg-[#0e1115]">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-[0.18em] text-[#c6ad70] font-bold">Market monitor</div>
                <div className="text-xs text-[#8f918f] mt-1">Provider-sourced indicative quotes</div>
              </div>
              <Activity className="w-4 h-4 text-[#c6ad70]" />
            </div>
            <div className="divide-y divide-white/10">
              {displayed.length ? displayed.map((quote) => (
                <div key={quote.symbol} className="px-5 py-4 grid grid-cols-[1fr_auto] gap-4 items-center">
                  <div>
                    <div className="text-sm font-semibold tracking-wide text-white">{quote.symbol}</div>
                    <div className="text-[10px] uppercase tracking-wider text-[#858782] mt-1">{quote.status.replace("_", " ")}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm tabular-nums text-white">{price(quote.symbol, quote.rawPrice)}</div>
                    <div className="text-[10px] text-[#92938f] mt-1">{quote.changePct === null ? "Change  - " : `${quote.changePct >= 0 ? "+" : ""}${quote.changePct.toFixed(2)}%`}</div>
                  </div>
                </div>
              )) : selected.map((symbol) => (
                <div key={symbol} className="px-5 py-5 flex justify-between">
                  <span className="text-sm text-white">{symbol}</span>
                  <span className="text-xs text-[#92938f]">Loading quote...</span>
                </div>
              ))}
            </div>
            <div className="px-5 py-4 bg-[#0a0c0f] border-t border-white/10">
              <div className="text-[10px] leading-5 text-[#8f918f]">
                Quotes are indicative, not executable. Availability and freshness depend on the configured data provider. Unavailable prices are never estimated.
              </div>
              <div className="mt-3 flex justify-between items-center text-[9px] uppercase tracking-wider text-[#6f726f]">
                <span>{checkedAt ? `Checked ${new Date(checkedAt).toLocaleTimeString()}` : "Awaiting first sync"}</span>
                <Link to="/intelligence" className="text-[#c6ad70] hover:text-white">Full intelligence ↗</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
