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
        title="Institutional Forex Economic Calendar & High-Impact Catalyst Wire | IFXTrades"
        description="Real-time macroeconomic catalysts, central bank rate decisions, and high-impact employment & inflation releases with volatility forecasts and event timers."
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
              Macro Volatility &amp; Catalyst Engine
            </div>
            <h1 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] tracking-tight uppercase">
              Forex Economic <br />
              <span className="italic font-serif text-[#D4AF37]">Calendar &amp; News Wire.</span>
            </h1>
            <p className="text-sm sm:text-base text-white/60 leading-relaxed font-normal">
              Real-time macroeconomic catalysts, central bank rate decisions, and high-impact employment &amp; inflation data. Filtered specifically for G8 currency volatility and systematic risk management.
            </p>
          </div>

          {/* Quick Highlights Telemetry Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06] flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-white/40 font-mono uppercase">Volatility Protection</div>
                <div className="text-sm font-bold text-white">Automated Event Kill-Switch</div>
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
                <div className="text-xs text-white/40 font-mono uppercase">Consensus &amp; Actuals</div>
                <div className="text-sm font-bold text-white">Live Real-Time Variance Sourcing</div>
              </div>
            </div>
          </div>

          {/* Main Live Calendar Widget */}
          <CalendarWidget />

          {/* Bottom Context Banner: Connect Calendar to Trading Journal */}
          <div className="p-8 rounded-2xl bg-gradient-to-r from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <h3 className="text-lg font-bold text-white">
                Log Your Trades Around Macro News Releases
              </h3>
              <p className="text-xs text-white/60 max-w-xl">
                Trading during NFP or CPI? Log your execution slippage and manage your risk exposure using the IFXTrades Tradebook.
              </p>
            </div>
            <Link
              to="/tradebook"
              className="px-6 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-bold text-xs uppercase tracking-widest transition-all shadow-lg shadow-[#D4AF37]/20 flex items-center gap-2 cursor-pointer shrink-0"
            >
              Open Tradebook
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

        </div>
      </div>
    </>
  );
};

export default EconomicCalendar;
