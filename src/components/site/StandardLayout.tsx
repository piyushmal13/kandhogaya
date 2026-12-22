import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Home,
  Newspaper,
  BookOpenCheck,
  Calculator,
  ChartCandlestick,
  AlertTriangle,
  ArrowUpRight,
  X,
} from "lucide-react";
import { Navbar } from "../layout/Navbar";
import { Footer } from "../layout/Footer";
import { CorporateIntakeWidget } from "../ui/CorporateIntakeWidget";
import { SiteBackdrop } from "./SiteBackdrop";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { ScrollToTop } from "../ScrollToTop";
import { GlobalAuthModal } from "../auth/GlobalAuthModal";
import { tracker } from "../../core/tracker";
import { fetchPublicSiteConfigShared } from "../../lib/siteConfigCache";

export const TelemetryBeacon: React.FC = () => {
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
      if (target?.closest?.("[data-local-research]")) return;
      const actionable = target?.closest?.("[data-track], a, button");
      if (!actionable) return;

      const explicit = actionable.getAttribute("data-track");
      const href = actionable.getAttribute("href") || "";
      const text = (actionable.textContent || "").trim().replace(/\s+/g, " ").slice(0, 72);
      if (!explicit && !text && !href) return;

      const isOutbound =
        href.startsWith("/go/") || (href.startsWith("http") && !href.includes(window.location.host));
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
    {
      label: "Intel",
      to: "/intelligence",
      icon: Newspaper,
      match: (p: string) => p.startsWith("/intelligence") || p.startsWith("/calendar"),
    },
    {
      label: "Tradebook",
      to: "/journal",
      icon: BookOpenCheck,
      match: (p: string) => p.startsWith("/journal"),
    },
    {
      label: "Tools",
      to: "/calculators",
      icon: Calculator,
      match: (p: string) => p.startsWith("/calculators") || p.startsWith("/auditor"),
    },
    { label: "Studio", to: "/algorithms/studio", icon: ChartCandlestick, match: (p: string) => p.startsWith("/algorithms/studio") },
  ];

  return (
    <nav
      aria-label="Quick mobile dock"
      className="fi-mobile-dock fixed bottom-0 inset-x-0 z-40 flex h-14 items-center justify-around border-t border-white/[0.08] bg-[#05070B]/95 px-2 backdrop-blur-md md:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.match(pathname);
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? "page" : undefined}
            className={`flex min-w-14 flex-col items-center justify-center gap-1 rounded-lg py-1 transition-colors duration-150 ${
              active ? "text-[#E6C25A]" : "text-[#9CA3AF] hover:text-[#F8FAFC]"
            }`}
          >
            <Icon className="h-4 w-4" strokeWidth={1.5} />
            <span className="text-[11px] font-medium leading-none">{item.label}</span>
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
  const { pathname } = useLocation();
  const isStudio = pathname.startsWith("/algorithms/studio");
  const isJournal = /(?:^|\/)journal\/?$/i.test(pathname);
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const shouldLoadSpeedInsights = host.endsWith(".vercel.app");

  const [emergencyBanner, setEmergencyBanner] = useState<EmergencyBannerState | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    const loadSiteConfig = async () => {
      try {
        const data = await fetchPublicSiteConfigShared();
        if (!data) return;
        const banner = data.emergency_banner;
        if (!active || !banner || !banner.enabled || !String(banner.message || "").trim()) return;
        const dismissKey = `ifx_banner_dismiss_${String(banner.message).slice(0, 32)}`;
        try {
          if (window.sessionStorage.getItem(dismissKey) === "1") return;
        } catch {
          // ignore storage access issues
        }
        setEmergencyBanner({
          enabled: true,
          severity:
            banner.severity === "emergency" || banner.severity === "warning"
              ? banner.severity
              : "info",
          badge: String(banner.badge || "Desk notice"),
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
        window.sessionStorage.setItem(
          `ifx_banner_dismiss_${emergencyBanner.message.slice(0, 32)}`,
          "1"
        );
      } catch {
        // ignore storage errors
      }
    }
  };

  const bannerToneClass =
    emergencyBanner?.severity === "emergency"
      ? "border-rose-500/25 bg-[#160B0F] text-[#F8FAFC]"
      : emergencyBanner?.severity === "warning"
      ? "border-[#D4AF37]/30 bg-[#141008] text-[#F8FAFC]"
      : "border-[#38BDF8]/25 bg-[#0B101B] text-[#F8FAFC]";

  const badgeToneClass =
    emergencyBanner?.severity === "emergency"
      ? "border border-rose-500/35 bg-rose-500/15 text-rose-300"
      : emergencyBanner?.severity === "warning"
      ? "border border-[#D4AF37]/35 bg-[#D4AF37]/12 text-[#E6C25A]"
      : "border border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8]";

  return (
    <>
      <ScrollToTop />
      <div className="site-shell relative min-h-screen overflow-x-clip bg-transparent pb-16 text-[#F8FAFC] md:pb-0">
        <SiteBackdrop />

        {/* Global Navigation Header */}
        <Navbar />

        {/* Content container clears the fixed navigation header. */}
        <main id="main-content" className="relative z-10 pt-16">
          {emergencyBanner && emergencyBanner.enabled && !bannerDismissed && (
            <div
              className={`border-b px-4 py-3 sm:px-8 ${bannerToneClass}`}
              role="region"
              aria-label="Desk alert banner"
            >
              <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ${badgeToneClass}`}
                  >
                    <AlertTriangle className="h-4 w-4" strokeWidth={1.5} />
                    <span>{emergencyBanner.badge}</span>
                  </span>
                  <span className="leading-snug text-[#D1D5DB]">{emergencyBanner.message}</span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {emergencyBanner.cta_label &&
                    emergencyBanner.cta_url &&
                    (emergencyBanner.cta_url.startsWith("http") ? (
                      <a
                        href={emergencyBanner.cta_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.08]"
                      >
                        <span>{emergencyBanner.cta_label}</span>
                        <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                      </a>
                    ) : (
                      <Link
                        to={emergencyBanner.cta_url}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.08]"
                      >
                        <span>{emergencyBanner.cta_label}</span>
                        <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                      </Link>
                    ))}
                  <button
                    type="button"
                    onClick={dismissEmergencyBanner}
                    aria-label="Dismiss announcement"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors duration-150 hover:bg-white/[0.06] hover:text-[#F8FAFC] cursor-pointer"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          )}
          {children}
        </main>

        {/* Keep the support trigger in normal flow on Tradebook so it cannot cover trade inputs. */}
        {isJournal && (
          <div className="flex justify-end px-5 py-3 [&>.fi-concierge-pill]:static">
            <CorporateIntakeWidget />
          </div>
        )}
        <Footer />

        <MobileBottomDock />
        {!isStudio && !isJournal && <CorporateIntakeWidget />}
        <GlobalAuthModal />
        {shouldLoadSpeedInsights && <SpeedInsights />}
      </div>
    </>
  );
};
