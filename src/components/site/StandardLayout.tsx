import React from "react";
import { Navbar } from "../layout/Navbar";
import { Footer } from "../layout/Footer";
import { LiveMacroTicker } from "../layout/LiveMacroTicker";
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
  const shouldLoadSpeedInsights = host === "ifxtrades.com" || host === "www.ifxtrades.com" || host.endsWith(".vercel.app");

  return (
    <>
      <ScrollToTop />
      <ReferralHandler />
      <div className="site-shell relative min-h-screen overflow-x-hidden bg-[#080B10] text-[#F8FAFC]">
        <SiteBackdrop />
        <LiveMacroTicker />
        <Navbar />
        <main id="main-content" className="relative z-10 min-w-0 pt-28 md:pt-[7.25rem]">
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
