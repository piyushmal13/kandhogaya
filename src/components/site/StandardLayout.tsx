import React from "react";
import { useLocation } from "react-router-dom";
import { Navbar } from "../layout/Navbar";
import { Footer } from "../layout/Footer";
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
  const location = useLocation();
  const isEditorialHome = location.pathname === "/";
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const shouldLoadSpeedInsights =
    host === "ifxtrades.com" || host === "www.ifxtrades.com" || host.endsWith(".vercel.app");

  return (
    <>
      <ScrollToTop />
      <ReferralHandler />
      <div className={`site-shell relative min-h-screen overflow-x-hidden bg-[#06080D] text-[#F8FAFC] ${isEditorialHome ? "ifx-home-shell" : ""}`}>
        <a className="ifx-skip-link" href="#main-content">Skip to content</a>
        <div className="noise-overlay" />
        <SiteBackdrop />

        {/*
          Market ticker intentionally suppressed until the source-verification repair is
          integrated into main. The current legacy widget seeds hard-coded prices while
          labelling them LIVE; never display unverified financial data as a live feed.
        */}

        {/* Global Navigation Header */}
        <Navbar />

        {/* Shared content container below the 64px navigation header */}
        <main id="main-content" className="relative z-10 pt-20 md:pt-24">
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
