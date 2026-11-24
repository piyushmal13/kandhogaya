import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, BarChart3, Database, Globe, Lock, ShieldCheck, Zap } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { TheMarketDesk } from "../components/home/TheMarketDesk";
import { TraderToolsBento } from "../components/home/TraderToolsBento";
import { BusinessServicesPillars } from "../components/home/BusinessServicesPillars";
import { ImportantInformationMatrix } from "../components/home/ImportantInformationMatrix";
import { BusinessEnquiriesBanner } from "../components/home/BusinessEnquiriesBanner";
import { GlobalOperationsMatrix } from "../components/home/GlobalOperationsMatrix";

export const Home: React.FC = () => {
  return (
    <>
      <PageMeta
        title="Institutional Forex Research & Trading Tools | IFXTrades"
        description="IFXTrades (Est. 2018) provides institutional quantitative forex research, economic calendar context, sovereign trading journal forensics, and B2B broker infrastructure."
        path="/"
        keywords={[
          "IFXTrades",
          "forex research",
          "trading tools",
          "economic calendar",
          "trading journal",
          "risk auditor",
          "broker technology",
          "quantitative execution",
        ]}
      />

      <main className="min-h-screen bg-[#06080D] text-white selection:bg-[#D4AF37] selection:text-[#06080D]">
        {/* =========================================================================
            SECTION 1: HERO (01 / FOREX & FINANCIAL MARKETS)
            Faithful to Figma layout with max quiet luxury obsidian & gold styling
           ========================================================================= */}
        <section className="relative isolate overflow-hidden border-b border-white/[0.08] bg-[#06080D] pt-24 pb-20 md:pt-32 md:pb-28">
          {/* Subtle Ambient Radial Lighting */}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_30%_20%,rgba(212,175,55,0.08),transparent_50%),radial-gradient(ellipse_at_80%_80%,rgba(56,189,248,0.04),transparent_50%)]" />

          {/* Micro-grid overlay */}
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:4rem_4rem]" />

          <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
            {/* Top Monospace Tag */}
            <div className="flex items-center gap-2.5 font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <span className="flex h-2 w-2 items-center justify-center">
                <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />
              </span>
              01 / FOREX & FINANCIAL MARKETS
            </div>

            {/* Split Grid: Left Headline, Right Paragraph & CTAs */}
            <div className="mt-8 grid gap-10 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
              <div>
                <h1 className="text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#F8FAFC] sm:text-6xl lg:text-[76px]">
                  Forex research.
                  <span className="mt-2 block bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#C5A030] bg-clip-text text-transparent">
                    Trading tools.
                  </span>
                </h1>
              </div>

              <div className="lg:pl-6">
                <p className="text-base leading-8 text-[#CBD5E1] sm:text-lg">
                  Economic releases, market research, a trading journal and risk reviews. Choose the part of your process you want to work on.
                </p>

                {/* Dual CTAs matching Figma */}
                <div className="mt-8 flex flex-col gap-3.5 sm:flex-row">
                  <a
                    href="#trader-tools"
                    className="inline-flex items-center justify-center gap-3 rounded-xl bg-[#D4AF37] px-7 py-4 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] shadow-lg shadow-[#D4AF37]/15 transition-all duration-300 hover:bg-[#E8CC91] hover:shadow-xl hover:shadow-[#D4AF37]/25"
                  >
                    <span>View trader tools</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>

                  <a
                    href="#business-services"
                    className="inline-flex items-center justify-center gap-3 rounded-xl border border-white/20 bg-[#0D121D] px-7 py-4 font-mono text-xs font-bold uppercase tracking-wider text-white transition-all duration-300 hover:border-[#D4AF37]/50 hover:bg-[#121824]"
                  >
                    <span>Business services</span>
                    <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" />
                  </a>
                </div>
              </div>
            </div>

            {/* Institutional Proof Points Row */}
            <div className="mt-16 grid grid-cols-1 gap-4 border-t border-white/10 pt-8 sm:grid-cols-3">
              <div className="flex items-start gap-3">
                <Lock className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <div>
                  <div className="font-mono text-xs font-bold text-white uppercase tracking-wider">Zero-Custody Architecture</div>
                  <div className="mt-1 text-xs text-slate-400">Client funds never held. 100% self-managed execution.</div>
                </div>
              </div>
              <div className="flex items-start gap-3 sm:border-l sm:border-white/10 sm:pl-6">
                <Database className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                <div>
                  <div className="font-mono text-xs font-bold text-white uppercase tracking-wider">25+ Canonical Feeds</div>
                  <div className="mt-1 text-xs text-slate-400">Independent central bank & macro intelligence wire.</div>
                </div>
              </div>
              <div className="flex items-start gap-3 sm:border-l sm:border-white/10 sm:pl-6">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#10B981]" />
                <div>
                  <div className="font-mono text-xs font-bold text-white uppercase tracking-wider">Quantitative Risk Bounds</div>
                  <div className="mt-1 text-xs text-slate-400">Tick-level MAE/MFE forensics and tilt circuit breaker.</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =========================================================================
            SECTION 2: THE MARKET DESK
            Interactive Candlestick Terminal, Live Quotes & Research Quick-Links
           ========================================================================= */}
        <TheMarketDesk />

        {/* =========================================================================
            SECTION 3: 01 / TRADER TOOLS
            Calendar, Market Intelligence, Trading Journal, Risk Auditor
           ========================================================================= */}
        <TraderToolsBento />

        {/* =========================================================================
            SECTION 4: 02 / BUSINESS SERVICES
            For Brokers and Financial Businesses
           ========================================================================= */}
        <BusinessServicesPillars />

        {/* =========================================================================
            SECTION 5: 03 / IMPORTANT INFORMATION
            Regulatory & Compliance Transparency Matrix
           ========================================================================= */}
        <ImportantInformationMatrix />

        {/* =========================================================================
            SECTION 6: BUSINESS ENQUIRIES
            Champagne Gold Institutional Conversion Banner
           ========================================================================= */}
        <BusinessEnquiriesBanner />

        {/* =========================================================================
            SECTION 7: GLOBAL OPERATIONS MATRIX
            Dubai, London, Bangkok, Singapore | Est. 2018 | Zero-Custody Protocol
           ========================================================================= */}
        <GlobalOperationsMatrix />
      </main>
    </>
  );
};

export default Home;
