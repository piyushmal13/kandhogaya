import React, { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { Navbar } from "../layout/Navbar";
import { Footer } from "../layout/Footer";
import { LiveMacroTicker } from "../layout/LiveMacroTicker";
import { CorporateIntakeWidget } from "../ui/CorporateIntakeWidget";
import { SiteBackdrop } from "./SiteBackdrop";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { ScrollToTop } from "../ScrollToTop";
import { GlobalAuthModal } from "../auth/GlobalAuthModal";
import { tracker } from "../../core/tracker";

const TelemetryBeacon: React.FC = () => {
  const location = useLocation();
  const enterAtRef = useRef<number>(Date.now());
  const prevPathRef = useRef<string>(location.pathname);

  useEffect(() => {
    const path = `${location.pathname}${location.search || ""}`;
    if (prevPathRef.current !== location.pathname) {
      const dwellMs = Date.now() - enterAtRef.current;
      if (dwellMs > 500) {
        void tracker.track("page_dwell", { path: prevPathRef.current, dwell_ms: dwellMs });
      }
    }
    prevPathRef.current = location.pathname;
    enterAtRef.current = Date.now();
    void tracker.track("page_view", { path });
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const actionable = target?.closest?.("[data-track], a, button");
      if (!actionable) return;

      const explicit = actionable.getAttribute("data-track");
      const href = actionable.getAttribute("href") || "";
      const text = (actionable.textContent || "").trim().replace(/\s+/g, " ").slice(0, 72);
      if (!explicit && !text && !href) return;

      const isOutbound = href.startsWith("/go/") || (href.startsWith("http") && !href.includes(window.location.host));
      void tracker.track(isOutbound ? "outbound_click" : "cta_click", {
        path: window.location.pathname,
        cta_label: explicit || text || href,
        href: href || undefined,
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        const dwellMs = Date.now() - enterAtRef.current;
        if (dwellMs > 500) {
          void tracker.track("page_dwell", { path: prevPathRef.current, dwell_ms: dwellMs });
        }
      }
    };

    document.addEventListener("click", onDocumentClick, true);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("click", onDocumentClick, true);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return null;
};

export const StandardLayout = ({ children }: { children: React.ReactNode }) => {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const shouldLoadSpeedInsights =
    host === "ifxtrades.com" || host === "www.ifxtrades.com" || host.endsWith(".vercel.app");

  return (
    <>
      <ScrollToTop />
      <TelemetryBeacon />
      <div className="site-shell relative min-h-screen overflow-x-hidden bg-[#06080D] pb-20 text-[#F8FAFC] md:pb-0">
        <div className="noise-overlay" />
        <SiteBackdrop />

        {/* Live Macro Ticker - Seamless Roaming Rates Line */}
        <LiveMacroTicker />

        {/* Global Navigation Header */}
        <Navbar />

        {/* Content container adjusted for 32px ticker + 68px navbar */}
        <main id="main-content" className="relative z-10 pt-[100px]">
          {children}
        </main>

        <Footer />

        <CorporateIntakeWidget />
        <GlobalAuthModal />
        {shouldLoadSpeedInsights && <SpeedInsights />}
      </div>
    </>
  );
};
