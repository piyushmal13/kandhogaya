import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { educationalOrganizationSchema, websiteSchema } from "../utils/structuredData";

// Institutional Components (Eager - Above Fold)
import { FortressHero } from "../components/home/FortressHero";
import { BrandAuthority } from "../components/home/BrandAuthority";

// Institutional Components (Lazy - Below Fold)
const OperationalPillars = React.lazy(() => import("../components/home/OperationalPillars").then(m => ({ default: m.OperationalPillars })));
const PerformanceHistory = React.lazy(() => import("../components/home/PerformanceHistory").then(m => ({ default: m.PerformanceHistory })));
const JourneySection = React.lazy(() => import("../components/home/JourneySection").then(m => ({ default: m.JourneySection })));
const ConsultationSection = React.lazy(() => import("../components/home/ConsultationSection").then(m => ({ default: m.ConsultationSection })));
const TerminalShowcase = React.lazy(() => import("../components/home/TerminalShowcase").then(m => ({ default: m.TerminalShowcase })));
const EliteSocialProof = React.lazy(() => import("../components/institutional/EliteSocialProof").then(m => ({ default: m.EliteSocialProof })));
const PaymentGateways = React.lazy(() => import("../components/home/PaymentGateways").then(m => ({ default: m.PaymentGateways })));

// Minimal Skeleton Fallback for lazy boundaries
const SectionSkeleton = () => (
  <div className="w-full h-96 flex items-center justify-center bg-transparent">
    <div className="w-8 h-8 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
  </div>
);

const Home = () => {
  const navigate = useNavigate();
  const [isBookingOpen, setBookingOpen] = useState(false);
  const [defaultObjective, setDefaultObjective] = useState("");

  const triggerSessionRequest = () => {
    navigate("/contact");
  };

  const triggerBespokeBuildRequest = () => {
    navigate("/solutions/custom");
  };

  return (
    <>
      <PageMeta
        title="Institutional Quantitative Trading Desk"
        description="Elite B2B institutional quantitative analysis and strategy deployment desk. Access verified market telemetry and deploy robust execution models."
        path="/"
        keywords={[
          "IFX Trades",
          "institutional forex strategies",
          "quantitative analysis Dubai",
          "MT5 execution models India",
          "low latency infrastructure",
          "quantitative software desk",
          "forex insights Dubai",
          "best algorithmic trading course Dubai",
          "quantitative systematic desk UAE",
          "institutional VPS co-location Singapore"
        ]}
        structuredData={[educationalOrganizationSchema(), websiteSchema()]}
      />

      <main>
        {/* L1: Elite Execution Hero */}
        <FortressHero 
          onRequestSession={triggerSessionRequest}
          onRequestBuild={triggerBespokeBuildRequest}
        />

        {/* L2: Partner Matrix & Authority (Dynamic integrations) */}
        <BrandAuthority />

        <React.Suspense fallback={<SectionSkeleton />}>
          {/* L2.2: Global Network Social Proof & WhatsApp Telemetry */}
          <EliteSocialProof />

          {/* L2.5: Interactive Workstation Proof & WhatsApp Telemetry */}
          <TerminalShowcase />

          {/* L3: Operational Scope Pillars (What we actually do clearly explained) */}
          <OperationalPillars 
            onRequestBuild={triggerBespokeBuildRequest}
          />

          {/* L3.5: Secure Payment & Settlement Ingress */}
          <PaymentGateways />

          {/* L4: Institutional Performance Registry (Dynamic product cards loaded from Supabase) */}
          <PerformanceHistory />

          {/* L4.5: Our Story (Journey Timeline for Trust & Authority) */}
          <JourneySection />

          {/* L6: Capital Inquiry / Onboarding Intake Form */}
          <ConsultationSection />
        </React.Suspense>
      </main>
    </>
  );
};

export default Home;
