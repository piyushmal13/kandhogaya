import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Activity, ArrowRight, Clock, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { CalendarWidget } from "../components/calendar/CalendarWidget";
import { IphoneShowcase3D } from "../components/home/IphoneShowcase3D";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { breadcrumbSchema } from "../utils/structuredData";

function formatUtcClock(): string {
  const now = new Date();
  return `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")} UTC`;
}

function getActiveDeskSession(): { label: string; isOverlap: boolean } {
  const hour = new Date().getUTCHours();
  if (hour >= 12 && hour < 16) return { label: "London / New York Overlap", isOverlap: true };
  if (hour >= 7 && hour < 16) return { label: "London Session Active", isOverlap: false };
  if (hour >= 13 && hour < 21) return { label: "New York Session Active", isOverlap: false };
  if (hour >= 0 && hour < 9) return { label: "Tokyo / APAC Session", isOverlap: false };
  return { label: "Rollover Liquidity Window", isOverlap: false };
}

const CURRENCY_FILTERS = [
  { code: "ALL", label: "All Currencies", to: "/calendar" },
  { code: "USD", label: "USD Releases", to: "/calendar/usd" },
  { code: "EUR", label: "EUR Releases", to: "/calendar/eur" },
  { code: "GBP", label: "GBP Releases", to: "/calendar/gbp" },
  { code: "JPY", label: "JPY Releases", to: "/calendar/jpy" },
  { code: "XAU", label: "XAU Gold", to: "/calendar/xau" },
] as const;

export const EconomicCalendar: React.FC = () => {
  const { currency } = useParams<{ currency?: string }>();
  const activeCurrency = currency ? currency.replace(/[^a-zA-Z]/g, "").toUpperCase() : undefined;
  const seoPath = activeCurrency ? `/calendar/${activeCurrency.toLowerCase()}` : "/calendar";
  const seoTitle = activeCurrency
    ? `${activeCurrency} Economic Calendar & Central Bank Releases | IFXTrades`
    : "Economic Calendar & Market Events | IFXTrades";

  const [utcTime, setUtcTime] = useState<string>(() => formatUtcClock());
  const sessionInfo = getActiveDeskSession();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setUtcTime(formatUtcClock());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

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
          "CPI volatility calendar",
        ]}
        structuredData={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Economic Calendar", path: "/calendar" },
          ...(activeCurrency ? [{ name: `${activeCurrency} Schedule`, path: seoPath }] : []),
        ])}
      />

      <div className="min-h-screen bg-[#05070B] pb-20 text-[#D1D5DB] selection:bg-[#D4AF37]/30 selection:text-[#F8FAFC]">
        <PageHero
          eyebrow="Macro Economic Desk"
          title={activeCurrency ? `${activeCurrency} Economic` : "Economic"}
          accentTitle="Calendar & Releases"
          description="Track scheduled G10 macroeconomic releases, central bank policy decisions, consensus expectations, and volatility windows in real time."
          badge={
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                sessionInfo.isOverlap
                  ? "border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50"
                  : "border-white/[0.12] bg-[#0B101B] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-300"
              }`}
            >
              <Clock className="h-3 w-3 text-[#D4AF37]" aria-hidden="true" />
              <span>{utcTime}</span>
              <span className="text-[#9CA3AF]">·</span>
              <span>{sessionInfo.label}</span>
            </span>
          }
          actions={
            <Link
              to="/intelligence"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-white/[0.12] bg-[#0B101B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#D4AF37]/50 hover:text-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300"
            >
              Macro News Wire <ArrowRight className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
            </Link>
          }
          bottomSlot={
            <nav aria-label="Currency release filters" className="flex flex-wrap items-center gap-2">
              {CURRENCY_FILTERS.map((item) => {
                const isSelected = (activeCurrency || "ALL") === item.code;
                return (
                  <Link
                    key={item.code}
                    to={item.to}
                    aria-current={isSelected ? "page" : undefined}
                    className={`inline-flex min-h-[36px] items-center rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[#D4AF37] ${
                      isSelected
                        ? "fi-btn-gold border-[#D4AF37] bg-[#D4AF37] font-bold text-[#05070B] hover:bg-[#E6C25A]"
                        : "border-white/[0.10] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          }
        />

        <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
          {/* Main Live Calendar + Interactive 3D iPhone Live News Showcase */}
          <div className="grid grid-cols-1 gap-8 items-start lg:grid-cols-12">
            <div className="lg:col-span-8">
              <CalendarWidget initialCurrency={activeCurrency} />
            </div>
            <aside aria-label="Live Macro News Mobile Showcase" className="lg:col-span-4 rounded-3xl border border-white/[0.08] bg-[#0B101B]/60 p-4 sm:p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              <div className="mb-2 text-center">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7A5404]">
                  Live Wire Companion · Pocket Feed
                </span>
                <h2 className="mt-1 text-sm font-bold text-[#F8FAFC]">
                  Breaking Macro News &amp; Releases
                </h2>
              </div>
              <IphoneShowcase3D initialTab="news" compact />
            </aside>
          </div>

          {/* Institutional Release Protocol Strip */}
          <section
            aria-label="Macro Release Risk Protocol"
            className="grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 space-y-2 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37]">
                <Activity className="h-4 w-4" aria-hidden="true" />
                <span>Spread &amp; Depth Windows</span>
              </div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Pre-Release Liquidity Protocol</h2>
              <p className="text-xs leading-relaxed text-[#D1D5DB]">
                Tier-1 venues commonly widen spreads ahead of high-impact FOMC, CPI, and NFP prints. Adjust stop buffers mathematically using the ATR Volatility Sizer before event timestamps.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 space-y-2 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#38BDF8]">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                <span>Consensus Deviation</span>
              </div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Actual vs. Forecast Variance</h2>
              <p className="text-xs leading-relaxed text-[#D1D5DB]">
                Sustained directional trend shifts occur when actual prints diverge materially from prior revisions and market consensus—not solely from headline direction alone.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 space-y-2 shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-slate-200">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#10B981]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Drawdown Protection</span>
              </div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Daily Exposure Guardrails</h2>
              <p className="text-xs leading-relaxed text-[#D1D5DB]">
                Review your historical win rate on event days inside Tradebook Diagnostics before committing full standard lot sizing ahead of scheduled central bank statements.
              </p>
            </div>
          </section>

          {/* Sponsored Calendar Placement */}
          <BrokerSponsorSlot placement="calendar_banner" />

          {/* Bottom Context Banner: Connect Calendar to Trading Journal */}
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-6 sm:p-8 md:flex-row md:items-center shadow-[var(--shadow-card)] [[data-theme=pearl]_&]:border-[#9A6F0C]/30">
            <div className="space-y-2 text-left">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Execution &amp; Audit Integration
              </div>
              <h3 className="text-lg font-bold text-[#F8FAFC] sm:text-xl">
                Log Your Trades Around Macro News Releases
              </h3>
              <p className="max-w-xl text-sm leading-relaxed text-[#D1D5DB]">
                Tag trades against scheduled releases, audit slippage variance, and review execution discipline inside the IFXTrades Tradebook.
              </p>
            </div>
            <div className="flex w-full flex-wrap items-center gap-3 md:w-auto">
              <Link
                to="/calculators/atr"
                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/[0.12] bg-[#05070B] px-5 py-3 text-xs font-bold uppercase tracking-wider text-[#F8FAFC] transition hover:border-[#D4AF37]/45 hover:text-[#E6C25A] md:flex-initial [[data-theme=pearl]_&]:border-slate-300"
              >
                ATR Stop Sizer
              </Link>
              <Link
                to="/journal"
                className="fi-btn-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-3 text-xs font-bold uppercase tracking-wider text-[#05070B] transition hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-[#D4AF37] md:flex-initial"
              >
                <span className="text-[#05070B]">Open Tradebook</span>
                <ArrowRight className="h-4 w-4 text-[#05070B]" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Permanent Compliance Notice */}
          <footer className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 text-center text-xs leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200">
            IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
          </footer>
        </div>
      </div>
    </>
  );
};

export default EconomicCalendar;
