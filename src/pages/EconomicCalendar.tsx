import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CalendarDays, Clock3, Globe2 } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { CalendarWidget } from "../components/calendar/CalendarWidget";

export const EconomicCalendar: React.FC = () => (
  <>
    <PageMeta
      title="Economic Calendar | IFXTrades"
      description="Browse scheduled macroeconomic releases with source-provided actual, forecast and previous values. Filter by currency, country, impact and timezone."
      path="/calendar"
      keywords={["economic calendar", "forex calendar", "macro releases", "CPI", "NFP", "central bank decisions"]}
    />

    <main className="ifx-editorial ifx-calendar-page min-h-screen pb-20">
      <section className="ifx-calendar-intro">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="ifx-calendar-kicker">
            <CalendarDays size={14} strokeWidth={1.7} />
            TRADER TOOLS / ECONOMIC CALENDAR
          </div>
          <div className="mt-7 grid gap-10 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h1 className="ifx-display max-w-4xl text-5xl leading-[.98] sm:text-6xl lg:text-7xl">
                See the events that can move your market.
              </h1>
              <p className="mt-6 max-w-2xl text-sm leading-7 text-[#697076] sm:text-base">
                Plan around scheduled economic releases. Review event timing, impact, and source-provided actual, forecast and previous values before making your own trading decisions.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#calendar-workspace" className="ifx-calendar-button-primary">
                  View the calendar <ArrowRight size={15} />
                </a>
                <Link to="/journal" className="ifx-calendar-button-secondary">
                  Open trading journal <ArrowUpRight size={15} />
                </Link>
              </div>
            </div>
            <aside className="ifx-calendar-intro-note lg:col-span-5">
              <p className="ifx-calendar-note-label">Built around the trader's workflow</p>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div className="flex items-start gap-3">
                  <Clock3 size={18} className="mt-0.5 text-[#895638]" />
                  <div>
                    <p className="text-sm font-semibold text-[#171a1d]">Your timezone</p>
                    <p className="mt-1 text-xs leading-5 text-[#697076]">Choose a display timezone and review event times consistently.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Globe2 size={18} className="mt-0.5 text-[#895638]" />
                  <div>
                    <p className="text-sm font-semibold text-[#171a1d]">Relevant releases</p>
                    <p className="mt-1 text-xs leading-5 text-[#697076]">Narrow the schedule by country, currency, date and impact.</p>
                  </div>
                </div>
              </div>
              <div className="ifx-calendar-value-labels">
                <span>ACTUAL</span><span>FORECAST</span><span>PREVIOUS</span>
              </div>
              <p className="mt-3 text-[11px] leading-5 text-[#697076]">
                Values appear only when returned by the connected calendar source.
              </p>
            </aside>
          </div>
        </div>
      </section>

      <section id="calendar-workspace" className="mx-auto max-w-7xl px-4 pt-12 sm:px-8 sm:pt-16">
        <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="ifx-calendar-kicker">THE MARKET SCHEDULE</p>
            <h2 className="ifx-display mt-2 text-3xl sm:text-4xl">Upcoming economic releases</h2>
          </div>
          <p className="max-w-md text-xs leading-6 text-[#697076]">
            Feed availability and event coverage depend on the connected provider. IFXTrades does not replace missing releases with sample data.
          </p>
        </div>
        <div className="ifx-calendar-terminal">
          <CalendarWidget />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pt-12 sm:px-8 sm:pt-16">
        <div className="ifx-calendar-journal-cta">
          <div>
            <p className="ifx-calendar-note-label !text-[#d7aa88]">AFTER THE RELEASE</p>
            <h2 className="ifx-display mt-3 text-3xl text-white sm:text-4xl">Turn market observations into a better record.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-white/60">
              Keep your trade rationale, execution notes and post-trade review together in your journal.
            </p>
          </div>
          <Link to="/journal" className="ifx-calendar-button-light">
            Open trading journal <ArrowUpRight size={15} />
          </Link>
        </div>
      </section>
    </main>
  </>
);

export default EconomicCalendar;
