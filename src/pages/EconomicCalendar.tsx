import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { CalendarWidget } from "../components/calendar/CalendarWidget";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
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

      <div className="min-h-screen bg-transparent text-[#CBD5E1] pb-16 selection:bg-[#D4AF37]/30 selection:text-white">
        <PageHero
          eyebrow="Macro Economic Desk"
          title={activeCurrency ? `${activeCurrency} Economic` : "Economic"}
          accentTitle="calendar & releases"
          description="Review scheduled economic releases across major currencies. Event details and consensus readings appear live when provided by the market wire feed."
          bottomSlot={
            <div className="flex flex-wrap gap-2">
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
                  className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold transition ${
                    (activeCurrency || "ALL") === item.code
                      ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                      : "border-white/[0.14] bg-[#0E1628] text-[#CBD5E1] hover:border-[#D4AF37]/40 hover:text-white"
                  }`}
                >
                  {item.code} Releases
                </Link>
              ))}
            </div>
          }
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6 sm:space-y-8">

          {/* Main Live Calendar Widget */}
          <CalendarWidget initialCurrency={activeCurrency} />

          {/* Sponsored Calendar Placement */}
          <BrokerSponsorSlot placement="calendar_banner" />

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
              to="/journal"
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
