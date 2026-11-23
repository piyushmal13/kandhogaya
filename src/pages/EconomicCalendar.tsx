import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CalendarDays, ShieldCheck } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { CalendarWidget } from "../components/calendar/CalendarWidget";

export const EconomicCalendar: React.FC = () => (
  <div className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="Economic calendar and scheduled releases | IFXTrades"
      description="Browse scheduled economic releases when source-backed calendar records are available. Publisher, scheduled time and supplied actual or forecast fields are shown without invented values."
      path="/calendar"
      keywords={["economic calendar", "scheduled economic releases", "macro event calendar", "trading research"]}
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-14 border-b ifx-rule">
      <div className="max-w-7xl mx-auto">
        <p className="ifx-kicker flex items-center gap-2 mb-6"><CalendarDays size={15} /> Economic calendar</p>
        <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] max-w-6xl mb-8">Know what is scheduled. Check where it came from.</h1>
        <p className="max-w-3xl text-base sm:text-lg leading-relaxed" style={{ color: "var(--ifx-editorial-muted)" }}>
          Review economic release records, publication times and source-supplied values. The calendar does not manufacture future release dates, consensus forecasts, volatility estimates or trading instructions when a provider has not supplied them.
        </p>
      </div>
    </section>

    <section className="px-6 sm:px-10 py-12 md:py-16">
      <div className="max-w-7xl mx-auto">
        <CalendarWidget />
      </div>
    </section>

    <section className="px-6 sm:px-10">
      <div className="max-w-7xl mx-auto ifx-dark-panel p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <p className="ifx-kicker !text-[#d29a70] flex items-center gap-2 mb-3"><ShieldCheck size={15} /> Risk context</p>
          <h2 className="ifx-display text-2xl sm:text-3xl mb-3">A calendar is information, not a trading signal.</h2>
          <p className="text-sm leading-7 text-white/65 max-w-2xl">Market reactions vary. Actual releases may differ from forecasts, spreads and liquidity can change, and no calendar entry predicts a price move or removes trading risk.</p>
        </div>
        <Link to="/risk" className="ifx-button-secondary !w-auto !text-white !border-white/25 shrink-0">Read risk disclosure <ArrowUpRight size={14} /></Link>
      </div>
    </section>
  </div>
);

export default EconomicCalendar;
