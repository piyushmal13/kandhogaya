import React from "react";
import { PageMeta } from "../components/site/PageMeta";
import { educationalOrganizationSchema, websiteSchema } from "../utils/structuredData";

// v2 Institutional Core Sections
import { InstitutionalHero } from "../components/home/v2/InstitutionalHero";
import { FivePillarsGrid } from "../components/home/v2/FivePillarsGrid";
import { CompetitiveMatrix } from "../components/home/v2/CompetitiveMatrix";
import { ExecutionPartnersTable } from "../components/home/v2/ExecutionPartnersTable";
import { ConversionSplitBanner } from "../components/home/v2/ConversionSplitBanner";
import { ConsultationSection } from "../components/home/ConsultationSection";

const Home: React.FC = () => {
  return (
    <>
      <PageMeta
        title="Institutional Forex Intelligence & Algorithmic Infrastructure"
        description="Established in 2018. IFXTrades delivers quantitative macroeconomic research, MQL5 execution architecture, and B2B broker client acquisition solutions. We do not hold client funds or act as a broker-dealer."
        path="/"
        keywords={[
          "IFXTrades",
          "institutional forex research",
          "quantitative macro intelligence",
          "Algo Engineering",
          "MQL5 algorithmic trading",
          "IFXTradesGateway mq5",
          "broker growth agency",
          "IB acquisition network",
          "liquidity bridge technology"
        ]}
        structuredData={[educationalOrganizationSchema(), websiteSchema()]}
      />

      <main className="bg-[#06080D] text-[#F8FAFC] min-h-screen">
        {/* Stage 4 Hero: Split Authority Hero with Live Telemetry & Founder Card */}
        <InstitutionalHero />

        {/* Stage 4 Five Pillars Architecture */}
        <FivePillarsGrid />

        {/* Stage 4 Competitive Moat: Why Elite Traders Leave $500/mo SaaS Bots */}
        <CompetitiveMatrix />

        {/* Stage 4 Execution Partners: Raw spreads & sub-12ms execution */}
        <ExecutionPartnersTable />

        {/* Stage 4 Conversion Split: Sunday Live Webinar + $10 Survival Manual & App Pass */}
        <ConversionSplitBanner />

        {/* Institutional Desk Consultation Inquiry */}
        <ConsultationSection />
      </main>
    </>
  );
};

export default Home;
