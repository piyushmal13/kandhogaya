import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { CalendarWidget } from "../components/calendar/CalendarWidget";
import { breadcrumbSchema } from "../utils/structuredData";

export const EconomicCalendar: React.FC = () => {
  const { currency } = useParams<{ currency?: string }>();
  const activeCurrency = currency ? currency.replace(/[^a-zA-Z]/g, "").toUpperCase() : undefined;
  const seoPath = activeCurrency ? `/calendar/${activeCurrency.toLowerCase()}` : "/calendar";
  const seoTitle = activeCurrency
    ? `${activeCurrency} Economic Calendar & Central Bank Releases | IFXTrades`
    : "Economic Calendar & Market Events | IFXTrades";

  return (
    <>
      <PageMeta
        title={seoTitle}
        description={
          activeCurrency
            ? `Track high-impact ${activeCurrency} macroeconomic releases, rate decisions, and consensus forecasts in real time.`
            : "Follow scheduled macroeconomic releases and review event times, impact, actuals, forecasts and prior readings when supplied by the connected data feed."
        }
        path={seoPath}
        keywords={[
          activeCurrency ? `${activeCurrency} economic calendar` : "forex economic calendar",
          "high impact news calendar",
          "central bank rate decisions",
          "NFP release schedule",
          "CPI volatility calendar"
        ]}
        structuredData={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Economic Calendar", path: "/calendar" },
          ...(activeCurrency ? [{ name: `${activeCurrency} Schedule`, path: seoPath }] : []),
        ])}
      />

      <div className="min-h-screen bg-[#06080D] text-[#CBD5E1] pt-6 pb-14 sm:pt-8 sm:pb-16 selection:bg-[#D4AF37]/30 selection:text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
          
          {/* Header Hero Section */}
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">Economic calendar</p>
            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-[#F8FAFC] sm:text-4xl">
              {activeCurrency ? `${activeCurrency} Economic` : "Economic"}{" "}
              <span className="text-[#D4AF37]">calendar &amp; releases</span>
            </h1>
            <p className="text-sm sm:text-base text-white/60 leading-relaxed font-normal">
              Review scheduled economic releases across major currencies. Event details and consensus readings appear when provided by the connected calendar feed; always check the source and release time before acting.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { code: "ALL", to: "/calendar" },
                { code: "USD", to: "/calendar/usd" },
                { code: "EUR", to: "/calendar/eur" },
                { code: "GBP", to: "/calendar/gbp" },
                { code: "JPY", to: "/calendar/jpy" },
                { code: "XAU", to: "/calendar/xau" },
              ].map((item) => (
                <Link
                  key={item.code}
                  to={item.to}
                  className={`rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                    (activeCurrency || "ALL") === item.code
                      ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                      : "border-white/10 bg-[#0D121D] text-slate-400 hover:text-white"
                  }`}
                >
                  {item.code} Releases
                </Link>
              ))}
            </div>
          </div>

          {/* Main Live Calendar Widget */}
          <CalendarWidget initialCurrency={activeCurrency} />

          {/* Bottom Context Banner: Connect Calendar to Trading Journal */}
          <div className="p-8 rounded-2xl bg-gradient-to-r from-[#0D121D] to-[#06080D] border border-[#D4AF37]/30 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-left">
              <h3 className="text-lg font-bold text-white">
                Log Your Trades Around Macro News Releases
              </h3>
              <p className="text-xs text-white/60 max-w-xl">
                Record your trades around scheduled releases and review your own execution notes in the IFXTrades journal.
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
