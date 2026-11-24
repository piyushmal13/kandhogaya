import React from "react";
import { Link } from "react-router-dom";
import { 
  Flame, 
  ShieldAlert, 
  ArrowRight, 
  Globe2, 
  CheckCircle2 
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { CalendarWidget } from "../components/calendar/CalendarWidget";

export const EconomicCalendar: React.FC = () => {
  return (
    <>
      <PageMeta
        title="Economic Calendar & Market Events | IFXTrades"
        description="Follow scheduled macroeconomic releases and review event times, impact, actuals, forecasts and prior readings when supplied by the connected data feed."
        path="/calendar"
        keywords={[
          "forex economic calendar",
          "high impact news calendar",
          "central bank rate decisions",
          "NFP release schedule",
          "CPI volatility calendar"
        ]}
      />

      <div className="min-h-screen bg-[#06080D] text-[#CBD5E1] pt-28 pb-20 selection:bg-[#D4AF37]/30 selection:text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          {/* Header Hero Section */}
          <div className="space-y-4 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
              <Flame className="w-3.5 h-3.5 text-[#D4AF37]" />
              Economic events and market context
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] tracking-tight uppercase">
              Economic <br />
              <span className="italic font-serif text-[#D4AF37]">calendar &amp; releases.</span>
            </h1>
            <p className="text-sm sm:text-base text-white/60 leading-relaxed font-normal">
              Review scheduled economic releases across major currencies. Event details and consensus readings appear when provided by the connected calendar feed; always check the source and release time before acting.
            </p>
          </div>

          {/* Quick Highlights Telemetry Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06] flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-white/40 font-mono uppercase">Risk awareness</div>
                <div className="text-sm font-bold text-white">Plan around scheduled events</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06] flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-[#D4AF37]/10 border border-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
                <Globe2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-white/40 font-mono uppercase">Global Coverage</div>
                <div className="text-sm font-bold text-white">USD, EUR, GBP, JPY, AUD, CAD, CHF</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06] flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-white/40 font-mono uppercase">Feed data</div>
                <div className="text-sm font-bold text-white">Actuals and forecasts when supplied</div>
              </div>
            </div>
          </div>

          {/* Main Live Calendar Widget */}
          <CalendarWidget />

          {/* Bottom Context Banner: Connect Calendar to Trading Journal */}
          <div className="p-8 rounded-2xl bg-gradient-to-r from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
            <div className="space-y-2 text-center md:text-left">
              <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] font-mono text-[10px] font-bold uppercase tracking-widest">
                Macro Execution Forensics
              </div>
              <h3 className="text-lg font-bold text-white">
                Log &amp; Audit Your Trades Around Scheduled Macro Releases
              </h3>
              <p className="text-xs text-white/60 max-w-xl">
                Import your MetaTrader or cTrader statement into your private Sovereign Quant Journal to inspect tick-level MAE/MFE and news event slippage.
              </p>
            </div>
            <Link
              to="/journal?source=calendar&action=import"
              className="px-6 py-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-mono font-bold text-xs uppercase tracking-widest transition-all shadow-lg shadow-[#D4AF37]/20 flex items-center gap-2 cursor-pointer shrink-0"
            >
              <span>Import to Private Journal</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </div>
    </>
  );
};

export default EconomicCalendar;
