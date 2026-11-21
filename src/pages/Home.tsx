import React from "react";
import { useNavigate } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { educationalOrganizationSchema, websiteSchema } from "../utils/structuredData";
import { useIfxFlags } from "../hooks/useIfxFlags";
import { useHomepageIntelligence } from "../hooks/useHomepageIntelligence";

// Institutional Components (Eager - Above Fold)
import { FortressHero } from "../components/home/FortressHero";
import { BrandAuthority } from "../components/home/BrandAuthority";

// Phase 7 Reconstructed Institutional Intelligence Components (Lazy)
const TopMacroDriver = React.lazy(() => import("../components/intelligence/TopMacroDriver").then(m => ({ default: m.TopMacroDriver })));
const IntelligencePulse = React.lazy(() => import("../components/intelligence/IntelligencePulse").then(m => ({ default: m.IntelligencePulse })));
const EconomicCalendarWidget = React.lazy(() => import("../components/intelligence/EconomicCalendarWidget").then(m => ({ default: m.EconomicCalendarWidget })));
const MacroStrategyMatrix = React.lazy(() => import("../components/intelligence/MacroStrategyMatrix").then(m => ({ default: m.MacroStrategyMatrix })));
const InstitutionalMethodology = React.lazy(() => import("../components/intelligence/InstitutionalMethodology").then(m => ({ default: m.InstitutionalMethodology })));

// Preserved Core Components
const OperationalPillars = React.lazy(() => import("../components/home/OperationalPillars").then(m => ({ default: m.OperationalPillars })));
const TradersManualSection = React.lazy(() => import("../components/home/TradersManualSection").then(m => ({ default: m.TradersManualSection })));
const PaymentGateways = React.lazy(() => import("../components/home/PaymentGateways").then(m => ({ default: m.PaymentGateways })));
const JourneySection = React.lazy(() => import("../components/home/JourneySection").then(m => ({ default: m.JourneySection })));
const ConsultationSection = React.lazy(() => import("../components/home/ConsultationSection").then(m => ({ default: m.ConsultationSection })));

// Legacy Fallback Components (Quarantined for Instant Rollback via Flag)
const PerformanceHistory = React.lazy(() => import("../components/home/PerformanceHistory").then(m => ({ default: m.PerformanceHistory })));
const TerminalShowcase = React.lazy(() => import("../components/home/TerminalShowcase").then(m => ({ default: m.TerminalShowcase })));
const EliteSocialProof = React.lazy(() => import("../components/institutional/EliteSocialProof").then(m => ({ default: m.EliteSocialProof })));

// Minimal Skeleton Fallback for lazy boundaries
const SectionSkeleton = () => (
  <div className="w-full h-80 flex items-center justify-center bg-transparent">
    <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
  </div>
);

const Home = () => {
  const navigate = useNavigate();
  const { isWebsiteEnabled, isHomeIntelligenceEnabled } = useIfxFlags();
  const { data: intelData, isLoading: isIntelLoading } = useHomepageIntelligence();

  const triggerSessionRequest = () => {
    navigate("/contact");
  };

  const triggerBespokeBuildRequest = () => {
    navigate("/solutions/custom");
  };

  return (
    <>
      <PageMeta
        title="Institutional FX Research, Algorithmic Technology & Broker Growth"
        description="Established in 2018. IFXTrades delivers quantitative macroeconomic research, MQL5 execution architecture, and B2B broker client acquisition solutions. We do not hold client funds or act as a broker-dealer."
        path="/"
        keywords={[
          "IFX Trades",
          "institutional forex research",
          "quantitative macro intelligence",
          "MQL5 algorithmic trading",
          "broker growth agency",
          "IB acquisition network",
          "liquidity bridge technology",
          "macro research desk",
          "institutional quantitative technology"
        ]}
        structuredData={[educationalOrganizationSchema(), websiteSchema()]}
      />

      <main>
        {/* L1: Elite Execution Hero (Connected to Truthful Market Ticker) */}
        <FortressHero 
          onRequestSession={triggerSessionRequest}
          onRequestBuild={triggerBespokeBuildRequest}
        />

        {/* L2: Integration Partners & Verified Data Sources */}
        <BrandAuthority />

        <React.Suspense fallback={<SectionSkeleton />}>
          {isWebsiteEnabled ? (
            /* ── PHASE 7 RECONSTRUCTED INSTITUTIONAL EXPERIENCE ── */
            <>
              {/* L3: Primary Volatility Driver & Conditional Scenario Matrix */}
              {isHomeIntelligenceEnabled && (
                <TopMacroDriver
                  driver={intelData?.top_driver ?? null}
                  isLoading={isIntelLoading}
                />
              )}

              {/* L4: Live Intelligence Pulse & Canonical Economic Calendar */}
              {isHomeIntelligenceEnabled && (
                <section className="py-16 bg-[#020306] relative border-t border-white/5">
                  <div className="max-w-[1440px] mx-auto px-6 sm:px-12 space-y-12">
                    <IntelligencePulse
                      events={intelData?.live_pulse ?? []}
                      isLoading={isIntelLoading}
                    />

                    <EconomicCalendarWidget
                      releases={intelData?.upcoming_releases ?? []}
                      isLoading={isIntelLoading}
                    />
                  </div>
                </section>
              )}

              {/* L5: Operational Scope Pillars (What We Actually Do) */}
              <OperationalPillars 
                onRequestBuild={triggerBespokeBuildRequest}
              />

              {/* L6: Quantitative Strategy Frameworks (Replaces fake win-rate badges) */}
              <MacroStrategyMatrix />

              {/* L7: Provenance Graph & Research Methodology (Replaces fake reviews) */}
              <InstitutionalMethodology />

              {/* L8: The IFX Traders Manual (Vol. 1) Lead Capture */}
              <TradersManualSection />

              {/* L9: Secure Payment Rails & Transparent Settlement */}
              <PaymentGateways />

              {/* L10: Desk History & Timeline */}
              <JourneySection />

              {/* L11: Institutional Lead Intake & Consultation */}
              <ConsultationSection />
            </>
          ) : (
            /* ── LEGACY ROLLBACK PATH (Quarantined) ── */
            <>
              <EliteSocialProof />
              <TerminalShowcase />
              <OperationalPillars onRequestBuild={triggerBespokeBuildRequest} />
              <PaymentGateways />
              <PerformanceHistory />
              <JourneySection />
              <ConsultationSection />
            </>
          )}
        </React.Suspense>
      </main>
    </>
  );
};

export default Home;
