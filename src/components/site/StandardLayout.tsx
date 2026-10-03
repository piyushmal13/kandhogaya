import React from "react";
import { Navbar } from "../ui/Navbar";
import { Footer } from "../ui/Footer";
import { WhatsAppButton } from "../ui/WhatsAppButton";
import { CorporateIntakeWidget } from "../ui/CorporateIntakeWidget";
import { SiteBackdrop } from "./SiteBackdrop";
import { TickerBar } from "./TickerBar";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { ScrollToTop } from "../ScrollToTop";
import { useReferral } from "../../hooks/useReferral";

const ReferralHandler = () => {
  useReferral();
  return null;
};

export const StandardLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <>
      <ScrollToTop />
      <ReferralHandler />
      <div className="site-shell relative min-h-screen overflow-x-hidden bg-[var(--ifx-bg)] text-[var(--ifx-text)]">
        <div className="noise-overlay" />
        <SiteBackdrop />

        {/* A1: Phase A — Persistent live market ticker above Navbar on every page */}
        <TickerBar />

        <Navbar />

        {/* Extra pt accounts for TickerBar (30px) + Navbar (~56-80px) */}
        <main id="main-content" className="relative z-10 pt-28 md:pt-32">
          {children}
        </main>

        <Footer />

        <WhatsAppButton />
        <CorporateIntakeWidget />

        <div
          id="regulatory-notice"
          className="relative z-50 w-full border-t border-[var(--ifx-border)] bg-[var(--ifx-bg-strong)] px-4 py-3 text-center text-[8px] font-black uppercase tracking-[0.2em] text-[var(--ifx-text-muted)]"
        >
          <div className="mx-auto max-w-7xl leading-relaxed">
            <span className="italic opacity-60">Legal Notice:</span> IFX Trades is strictly an education & research platform. We license algorithmic modules, deliver quantitative courses, and provide macro analysis. <strong className="text-[var(--ifx-text-soft)]">WE ARE NOT A BROKER.</strong> We do not accept deposits, execute trades, or handle client funds.
          </div>
        </div>
        <SpeedInsights />
      </div>
    </>
  );
};
