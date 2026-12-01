import React, { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Newspaper, BookOpenCheck, Calculator, Search } from "lucide-react";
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

const MobileBottomDock: React.FC = () => {
  const { pathname } = useLocation();
  const items = [
    { label: "Home", to: "/", icon: Home, match: (p: string) => p === "/" },
    { label: "Intel", to: "/intelligence", icon: Newspaper, match: (p: string) => p.startsWith("/intelligence") || p.startsWith("/calendar") },
    { label: "Tradebook", to: "/journal", icon: BookOpenCheck, match: (p: string) => p.startsWith("/journal") },
    { label: "Tools", to: "/calculators", icon: Calculator, match: (p: string) => p.startsWith("/calculators") || p.startsWith("/auditor") },
    { label: "Search", to: "/search", icon: Search, match: (p: string) => p.startsWith("/search") },
  ];

  return (
    <nav
      aria-label="Quick mobile dock"
      className="fixed bottom-0 inset-x-0 z-40 flex h-14 items-center justify-around border-t border-white/15 bg-[#090F1D]/95 px-2 backdrop-blur-xl md:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.match(pathname);
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={`flex min-w-[56px] flex-col items-center justify-center gap-0.5 rounded-lg py-1 transition-colors ${
              active ? "text-[#D4AF37]" : "text-[#CBD5E1] hover:text-white"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span className="font-mono text-[10px] font-semibold tracking-wide">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};

export const StandardLayout = ({ children }: { children: React.ReactNode }) => {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const shouldLoadSpeedInsights =
    host === "ifxtrades.com" || host === "www.ifxtrades.com" || host.endsWith(".vercel.app");

  return (
    <>
      <ScrollToTop />
      <TelemetryBeacon />
      <div className="site-shell relative min-h-screen overflow-x-hidden bg-[#05080F] pb-16 text-[#F8FAFC] md:pb-0">
        <div className="noise-overlay" />
        <SiteBackdrop />

        {/* Live Macro Ticker - Seamless Roaming Rates Line */}
        <LiveMacroTicker />

        {/* Global Navigation Header */}
        <Navbar />

        {/* Content container adjusted for 32px ticker + 64px navbar */}
        <main id="main-content" className="relative z-10 pt-[96px]">
          {children}
        </main>

        <Footer />

        <MobileBottomDock />
        <CorporateIntakeWidget />
        <GlobalAuthModal />
        {shouldLoadSpeedInsights && <SpeedInsights />}
      </div>
    </>
  );
};
