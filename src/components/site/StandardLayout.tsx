import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Home, Newspaper, BookOpenCheck, Calculator, Search, AlertTriangle, ArrowUpRight, X } from "lucide-react";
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
      className="fi-mobile-dock fixed bottom-0 inset-x-0 z-40 flex h-14 items-center justify-around border-t border-slate-200/90 bg-white/95 px-2 shadow-[0_-8px_24px_rgba(15,23,42,0.06)] backdrop-blur-xl md:hidden"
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
              active ? "text-[#B48216]" : "text-[#475569] hover:text-[#0F172A]"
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

interface EmergencyBannerState {
  enabled: boolean;
  severity: "info" | "warning" | "emergency";
  badge: string;
  message: string;
  cta_label: string;
  cta_url: string;
}

export const StandardLayout = ({ children }: { children: React.ReactNode }) => {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const shouldLoadSpeedInsights =
    host === "ifxtrades.com" || host === "www.ifxtrades.com" || host.endsWith(".vercel.app");

  const [emergencyBanner, setEmergencyBanner] = useState<EmergencyBannerState | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      document.documentElement.setAttribute("data-theme", "pearl");
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = (matches: boolean) => {
      document.documentElement.setAttribute("data-theme", matches ? "obsidian" : "pearl");
    };
    sync(mq.matches);
    const listener = (event: MediaQueryListEvent) => sync(event.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  useEffect(() => {
    let active = true;
    const loadSiteConfig = async () => {
      try {
        const res = await fetch("/api/public/site-config", {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return;
        const json = await res.json();
        const banner = json?.data?.emergency_banner;
        if (!active || !banner || !banner.enabled || !String(banner.message || "").trim()) return;
        const dismissKey = `ifx_banner_dismiss_${String(banner.message).slice(0, 32)}`;
        try {
          if (window.sessionStorage.getItem(dismissKey) === "1") return;
        } catch {
          // ignore storage access issues
        }
        setEmergencyBanner({
          enabled: true,
          severity: banner.severity === "emergency" || banner.severity === "warning" ? banner.severity : "info",
          badge: String(banner.badge || "DESK NOTICE"),
          message: String(banner.message),
          cta_label: String(banner.cta_label || ""),
          cta_url: String(banner.cta_url || "/calendar"),
        });
      } catch {
        // Silent deterministic fallback if config endpoint is temporarily unreachable
      }
    };
    void loadSiteConfig();
    return () => {
      active = false;
    };
  }, []);

  const dismissEmergencyBanner = () => {
    setBannerDismissed(true);
    if (emergencyBanner?.message) {
      try {
        window.sessionStorage.setItem(`ifx_banner_dismiss_${emergencyBanner.message.slice(0, 32)}`, "1");
      } catch {
        // ignore storage errors
      }
    }
  };

  const bannerToneClass =
    emergencyBanner?.severity === "emergency"
      ? "border-rose-200 bg-rose-50 text-rose-950"
      : emergencyBanner?.severity === "warning"
      ? "border-amber-200 bg-amber-50 text-amber-950"
      : "border-sky-200 bg-sky-50 text-slate-900";

  const badgeToneClass =
    emergencyBanner?.severity === "emergency"
      ? "bg-rose-600 text-white"
      : emergencyBanner?.severity === "warning"
      ? "bg-amber-600 text-white"
      : "bg-slate-900 text-white";

  return (
    <>
      <ScrollToTop />
      <TelemetryBeacon />
      <div className="site-shell relative min-h-screen overflow-x-hidden bg-transparent pb-16 text-[#0F172A] md:pb-0">
        <SiteBackdrop />

        {/* Pinned Stationary Reference Rates Strip */}
        <LiveMacroTicker />

        {/* Global Navigation Header */}
        <Navbar />

        {/* Content container adjusted for 32px ticker + 64px navbar */}
        <main id="main-content" className="relative z-10 pt-[96px]">
          {emergencyBanner && emergencyBanner.enabled && !bannerDismissed && (
            <div className={`border-b px-4 py-2.5 sm:px-8 ${bannerToneClass}`} role="region" aria-label="Desk alert banner">
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${badgeToneClass}`}>
                    <AlertTriangle className="h-3 w-3" />
                    {emergencyBanner.badge}
                  </span>
                  <span className="font-medium leading-snug">{emergencyBanner.message}</span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {emergencyBanner.cta_label && emergencyBanner.cta_url && (
                    emergencyBanner.cta_url.startsWith("http") ? (
                      <a
                        href={emergencyBanner.cta_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-current/25 bg-white/80 px-3 py-1 font-mono text-[11px] font-bold hover:bg-white transition"
                      >
                        {emergencyBanner.cta_label} <ArrowUpRight className="h-3 w-3" />
                      </a>
                    ) : (
                      <Link
                        to={emergencyBanner.cta_url}
                        className="inline-flex items-center gap-1 rounded-full border border-current/25 bg-white/80 px-3 py-1 font-mono text-[11px] font-bold hover:bg-white transition"
                      >
                        {emergencyBanner.cta_label} <ArrowUpRight className="h-3 w-3" />
                      </Link>
                    )
                  )}
                  <button
                    type="button"
                    onClick={dismissEmergencyBanner}
                    aria-label="Dismiss announcement"
                    className="inline-flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/10 transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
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
