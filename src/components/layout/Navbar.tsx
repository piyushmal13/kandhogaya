import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X, User, LogOut, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BRANDING } from "../../constants/branding";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { useProStatus } from "../../hooks/useProStatus";

const NAV_LINKS = [
  { name: "Markets", tKey: "nav_market", path: "/intelligence" },
  { name: "Calendar", tKey: "nav_calendar", path: "/calendar" },
  { name: "Tradebook", tKey: "nav_tradebook", path: "/journal" },
  { name: "Calculators", tKey: "nav_calculators", path: "/calculators" },
  { name: "Algos", tKey: "nav_algos", path: "/algorithms" },
  { name: "Courses", tKey: "nav_academy", path: "/academy" },
  { name: "Webinars", tKey: "nav_webinars", path: "/webinars" },
  { name: "Pricing", tKey: "nav_pricing", path: "/pricing" },
] as const;

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const isProMember = useProStatus();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => setIsOpen(false), [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const openAuth = (mode: "signin" | "signup") => {
    globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
  };

  const isLinkActive = (path: string) =>
    location.pathname === path ||
    (path === "/intelligence" && location.pathname.startsWith("/intelligence")) ||
    (path === "/journal" && location.pathname.startsWith("/journal")) ||
    (path === "/webinars" && location.pathname.startsWith("/webinars")) ||
    (path === "/academy" &&
      (location.pathname.startsWith("/academy") ||
        location.pathname.startsWith("/blog") ||
        location.pathname === "/research")) ||
    (path === "/calculators" && location.pathname.startsWith("/calculators"));

  const getNavLabel = (item: (typeof NAV_LINKS)[number]) => {
    const translated = t(item.tKey);
    return translated && translated !== item.tKey ? translated : item.name;
  };

  return (
    <header
      className={`fi-navbar fixed inset-x-0 top-0 z-40 border-b bg-[#05070B]/95 backdrop-blur-md transition-colors duration-150 [[data-theme=pearl]_&]:bg-white/95 ${
        scrolled
          ? "border-white/[0.14] shadow-[0_6px_24px_rgba(0,0,0,0.32)] [[data-theme=pearl]_&]:border-slate-900/15 [[data-theme=pearl]_&]:shadow-[0_6px_24px_rgba(15,23,42,0.08)]"
          : "border-white/[0.08] [[data-theme=pearl]_&]:border-slate-900/10"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 sm:gap-4 px-4 sm:px-6 lg:px-8 xl:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex min-h-10 shrink-0 items-center gap-2 py-1">
          <img
            src={BRANDING.logoUrl}
            alt="IFX"
            width={32}
            height={32}
            decoding="async"
            className="h-8 w-8 shrink-0 rounded-lg object-contain"
          />
          <span className="flex flex-col">
            <span className="text-[19px] font-semibold leading-none tracking-[-0.02em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
              Trades
            </span>
            <span
              title="IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer."
              className="mt-0.5 text-[10px] font-medium leading-none tracking-[0.01em] text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]"
            >
              Non-broker FinTech<span className="hidden xl:inline"> · Est. 2018</span>
            </span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const active = isLinkActive(item.path);
            const displayLabel = getNavLabel(item);
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? "page" : undefined}
                className={`inline-flex h-10 items-center rounded-lg border px-2.5 xl:px-3 text-[13px] xl:text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/40 [[data-theme=pearl]_&]:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-[#7C5806]"
                    : "border-transparent text-[#D1D5DB] hover:bg-white/[0.05] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:bg-slate-900/[0.05] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                }`}
              >
                {displayLabel}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex shrink-0 items-center gap-2">
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-10 w-10 xl:w-auto items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B101B] xl:px-3 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:border-[#9A6F0C]/45 [[data-theme=pearl]_&]:hover:text-[#0F172A]"
          >
            <Search className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]" strokeWidth={1.5} />
            <span className="hidden xl:inline">Search</span>
          </Link>

          {user ? (
            <>
              {isProMember ? (
                <Link
                  to="/journal"
                  className="inline-flex h-10 items-center rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981] transition-colors duration-150 hover:bg-[#10B981]/15 whitespace-nowrap [[data-theme=pearl]_&]:border-[#047857]/35 [[data-theme=pearl]_&]:text-[#047857]"
                >
                  Pro Desk
                </Link>
              ) : (
                <Link
                  to="/journal?upgrade=pro"
                  className="fi-btn-gold inline-flex h-10 items-center rounded-lg bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A] whitespace-nowrap"
                >
                  Pro Pass ($10)
                </Link>
              )}
              <Link
                to="/journal"
                className="flex h-10 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
              >
                <User className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" strokeWidth={1.5} />
                <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="inline-flex h-10 items-center rounded-lg px-3 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:text-[#F8FAFC] cursor-pointer whitespace-nowrap [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
              >
                Sign in
              </button>
              <Link
                to="/journal?upgrade=pro"
                className="fi-btn-gold inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 text-xs font-semibold text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A] whitespace-nowrap"
              >
                Pro Pass ($10)
              </Link>
            </>
          )}
        </div>

        {/* Mobile Header Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
          >
            <Search className="h-4 w-4" strokeWidth={1.5} />
          </Link>
          {user ? (
            <Link
              to="/journal"
              aria-label="Account Tradebook"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B101B] px-2.5 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
            >
                <User className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" strokeWidth={1.5} />
                <span className="max-w-[58px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer whitespace-nowrap [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
              >
                Sign in
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsOpen((value) => !value)}
              aria-label={isOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={isOpen}
              aria-controls="ifx-mobile-navigation"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
            >
              {isOpen ? <X className="h-4 w-4" strokeWidth={1.5} /> : <Menu className="h-4 w-4" strokeWidth={1.5} />}
            </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.nav
            id="ifx-mobile-navigation"
            aria-label="Mobile navigation"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="fi-mobile-drawer absolute inset-x-0 top-full max-h-[calc(100svh-8rem)] overflow-y-auto border-b border-white/[0.08] bg-[#05070B] px-4 py-4 shadow-[var(--shadow-float)] lg:hidden [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-white"
          >
            <div className="mx-auto flex max-w-2xl flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const active = isLinkActive(item.path);
                const displayLabel = getNavLabel(item);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setIsOpen(false)}
                    className={`flex min-h-[44px] items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                      active
                        ? "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/40 [[data-theme=pearl]_&]:bg-[#D4AF37]/15 [[data-theme=pearl]_&]:text-[#7C5806]"
                        : "border-transparent text-[#F8FAFC] hover:bg-white/[0.05] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:hover:bg-slate-900/[0.05]"
                    }`}
                  >
                    <span>{displayLabel}</span>
                    <ArrowUpRight className={`h-4 w-4 ${active ? "text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]" : "text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]"}`} strokeWidth={1.5} />
                  </Link>
                );
              })}

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-4 [[data-theme=pearl]_&]:border-slate-900/10">
                {isProMember ? (
                  <Link
                    to="/journal"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981] transition-colors duration-150 hover:bg-[#10B981]/15 [[data-theme=pearl]_&]:border-[#047857]/35 [[data-theme=pearl]_&]:text-[#047857]"
                  >
                    Pro Desk
                  </Link>
                ) : (
                  <Link
                    to="/journal?upgrade=pro"
                    onClick={() => setIsOpen(false)}
                    className="fi-btn-gold inline-flex h-11 items-center justify-center rounded-lg bg-[#D4AF37] px-3 text-xs font-semibold text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A]"
                  >
                    Pro Pass ($10)
                  </Link>
                )}

                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      void logout();
                    }}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
                  >
                    Sign out
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      openAuth("signup");
                    }}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
                  >
                    Create account
                  </button>
                )}
              </div>

              <p className="mt-3 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 py-2.5 text-[11px] leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#475569]">
                IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
              </p>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
