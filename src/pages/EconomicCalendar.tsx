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

      <div className="min-h-screen bg-[#080B10] text-[#CBD5E1] pt-8 sm:pt-10 pb-16 sm:pb-20 selection:bg-[#D4AF37]/30 selection:text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          {/* Header Hero Section */}
          <div className="space-y-4 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
              <Flame className="w-3.5 h-3.5 text-[#D4AF37]" />
              Economic events and market context
            </div>
            <h1 className="text-3xl sm:text-5xl font-semibold text-[#F8FAFC] tracking-tight">
              Economic <br />
              <span className="text-[#D6B46A]">calendar &amp; releases.</span>
            </h1>
            <p className="text-sm sm:text-base text-white/60 leading-relaxed font-normal">
              Review scheduled economic releases across major currencies. Event details and consensus readings appear when provided by the connected calendar feed; always check the source and release time before acting.
            </p>
          </div>

          {/* Main Live Calendar Widget */}
          <CalendarWidget />

          <div className="flex flex-col gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-400">Use the journal to record how scheduled releases relate to your own trades.</p>
            <Link to="/journal" className="inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] hover:text-white">
              Open trading journal <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

        </div>
      </div>
    </>
  );
};

export default EconomicCalendar;
