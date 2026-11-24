import React from "react";
import { Navbar } from "../layout/Navbar";
import { Footer } from "../layout/Footer";
import { LiveMacroTicker } from "../layout/LiveMacroTicker";
import { WhatsAppButton } from "../ui/WhatsAppButton";
import { CorporateIntakeWidget } from "../ui/CorporateIntakeWidget";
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
      <div className="site-shell ifx-public-shell relative min-h-screen overflow-x-hidden">
        <a className="ifx-skip-link" href="#main-content">Skip to content</a>
        <LiveMacroTicker />
        <Navbar />
        <main id="main-content" className="ifx-public-main">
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

export default StandardLayout;
