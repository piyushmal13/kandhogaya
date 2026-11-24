import React from "react";
import { ArrowUpRight, CalendarDays, Info } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { CalendarWidget } from "../components/calendar/CalendarWidget";

export const EconomicCalendar: React.FC = () => (
  <>
    <PageMeta
      title="Economic calendar"
      description="Review scheduled economic releases with time-zone, currency, country and impact filters. Event fields are shown only when supplied by the connected calendar source."
      path="/calendar"
      keywords={["economic calendar", "forex events", "central bank calendar", "inflation releases", "employment data"]}
    />

    <div className="ifx-page ifx-calendar-page">
      <header className="ifx-page-heading">
        <div>
          <p className="ifx-eyebrow"><CalendarDays size={14} /> Market events</p>
          <h1>Economic calendar</h1>
          <p className="ifx-page-lede">
            A practical view of scheduled macroeconomic releases. Filter by date, currency, country
            and impact, then review the event values returned by the connected source.
          </p>
        </div>
        <div className="ifx-page-side-note">
          <Info size={17} />
          <span>Event times are displayed in your selected timezone. Actual, forecast and prior values are shown only when supplied.</span>
        </div>
      </header>

      <section className="ifx-calendar-content" aria-label="Economic calendar events">
        <CalendarWidget />
      </section>

      <div className="ifx-page-bottom-link">
        <p>Use your journal to record how scheduled releases fit into your own trading plan.</p>
        <Link to="/journal">Open trading journal <ArrowUpRight size={14} /></Link>
      </div>
    </div>
  </>
);

export default EconomicCalendar;
