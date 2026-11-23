import React from "react";
import { Navbar } from "../layout/Navbar";
import { Footer } from "../layout/Footer";
import { LiveMacroTicker } from "../layout/LiveMacroTicker";
import { PromoBanner } from "../promotions/PromoBanner";
import { WhatsAppButton } from "../ui/WhatsAppButton";
import { CorporateIntakeWidget } from "../ui/CorporateIntakeWidget";
import { SiteBackdrop } from "./SiteBackdrop";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { ScrollToTop } from "../ScrollToTop";
import { useReferral } from "../../hooks/useReferral";
import { GlobalAuthModal } from "../auth/GlobalAuthModal";

const ReferralHandler = () => {
  useReferral();
  return null;
};

export const StandardLayout = ({ children }: { children: React.ReactNode }) => {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const shouldLoadSpeedInsights =
    host === "ifxtrades.com" || host === "www.ifxtrades.com" || host.endsWith(".vercel.app");

  return (
    <>
      <ScrollToTop />
      <ReferralHandler />
      <div className="site-shell relative min-h-screen overflow-x-hidden bg-[#06080D] text-[#F8FAFC]">
        <div className="noise-overlay" />
        <SiteBackdrop />

        {/* Broker Sponsorship & Institutional Promotion Banner */}
        <PromoBanner placement="top_bar" />

        {/* Live Macro Ticker & Event Shield above Navbar */}
        <LiveMacroTicker />

        <Navbar />

        {/* Content container adjusted for ticker + navbar */}
        <main id="main-content" className="relative z-10 pt-24 md:pt-28">
          {children}
        </main>

        <Footer />

        <WhatsAppButton />
        <CorporateIntakeWidget />
        <GlobalAuthModal />
        {shouldLoadSpeedInsights && <SpeedInsights />}
      </div>
    </>
  );
};
