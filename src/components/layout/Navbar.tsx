import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X, User, LogOut, Search, Globe, Monitor, Moon, Sun } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage, type LanguageCode } from "../../contexts/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";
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
  const { language, setLanguage, t } = useLanguage();
  const { mode, resolvedTheme, cycleMode } = useTheme();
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
      className={`fi-navbar fixed inset-x-0 z-40 border-b border-white/[0.08] transition-[top,background-color,border-color] duration-150 ${
        scrolled ? "top-0 bg-[#05070B]/95 backdrop-blur-md" : "top-8 bg-[#05070B]/95 backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 xl:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex shrink-0 items-center">
          <span className="text-lg font-semibold tracking-[-0.02em] text-[#F8FAFC]">
            IFX<span className="text-[#D4AF37]">Trades</span>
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
                className={`rounded-lg border px-2.5 xl:px-3 py-1.5 text-[13px] xl:text-sm font-medium whitespace-nowrap transition-colors duration-150 ${
                  active
                    ? "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C25A]"
                    : "border-transparent text-[#D1D5DB] hover:bg-white/[0.05] hover:text-[#F8FAFC]"
                }`}
              >
                {displayLabel}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex shrink-0 items-center gap-2">
          <div className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B101B] px-2.5 text-xs font-medium text-[#F8FAFC]">
            <Globe className="h-4 w-4 text-[#9CA3AF]" strokeWidth={1.5} />
            <select
              aria-label="Select language"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              className="bg-transparent text-xs font-medium text-[#F8FAFC] focus:outline-none cursor-pointer"
            >
              <option value="en" className="bg-[#0B101B] text-[#F8FAFC]">EN</option>
              <option value="ar" className="bg-[#0B101B] text-[#F8FAFC]">AR</option>
              <option value="zh-hans" className="bg-[#0B101B] text-[#F8FAFC]">中文</option>
              <option value="de" className="bg-[#0B101B] text-[#F8FAFC]">DE</option>
              <option value="fr" className="bg-[#0B101B] text-[#F8FAFC]">FR</option>
              <option value="es" className="bg-[#0B101B] text-[#F8FAFC]">ES</option>
              <option value="hi" className="bg-[#0B101B] text-[#F8FAFC]">HI</option>
            </select>
          </div>

          <button
            type="button"
            onClick={cycleMode}
            title={`Theme: ${mode === "system" ? `Auto (${resolvedTheme === "obsidian" ? "Dark" : "Light"})` : mode === "obsidian" ? "Dark Mode" : "Light Mode"} — click to switch`}
            aria-label={`Theme mode: ${mode}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B101B] px-2.5 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] cursor-pointer"
          >
            {mode === "system" ? (
              <Monitor className="h-3.5 w-3.5 text-[#D4AF37]" strokeWidth={1.5} />
            ) : mode === "obsidian" ? (
              <Moon className="h-3.5 w-3.5 text-[#D4AF37]" strokeWidth={1.5} />
            ) : (
              <Sun className="h-3.5 w-3.5 text-[#D4AF37]" strokeWidth={1.5} />
            )}
            <span className="hidden xl:inline">
              {mode === "system" ? "Auto" : mode === "obsidian" ? "Dark" : "Light"}
            </span>
          </button>

          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-9 w-9 xl:w-auto items-center justify-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B101B] xl:px-3 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC]"
          >
            <Search className="h-4 w-4 text-[#9CA3AF]" strokeWidth={1.5} />
            <span className="hidden xl:inline">Search</span>
          </Link>

          {user ? (
            <>
              {isProMember ? (
                <Link
                  to="/journal"
                  className="inline-flex h-9 items-center rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981] transition-colors duration-150 hover:bg-[#10B981]/15"
                >
                  Pro Desk
                </Link>
              ) : (
                <Link
                  to="/journal?upgrade=pro"
                  className="fi-btn-gold inline-flex h-9 items-center rounded-lg bg-[#D4AF37] px-3.5 text-xs font-medium text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A]"
                >
                  Unlock Pro $10
                </Link>
              )}
              <Link
                to="/journal"
                className="flex h-9 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05]"
              >
                <User className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} />
                <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] hover:text-[#F8FAFC] cursor-pointer"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="px-2.5 py-2 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:text-[#F8FAFC] cursor-pointer whitespace-nowrap"
              >
                Sign in
              </button>
              <Link
                to="/journal?upgrade=pro"
                className="fi-btn-gold inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 text-xs font-medium text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A] whitespace-nowrap"
              >
                Unlock Pro $10
              </Link>
            </>
          )}
        </div>

        {/* Mobile Header Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          {!user && (
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="h-9 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer"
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
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer"
          >
            {isOpen ? <X className="h-5 w-5" strokeWidth={1.5} /> : <Menu className="h-5 w-5" strokeWidth={1.5} />}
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
            className="fi-mobile-drawer absolute inset-x-0 top-full max-h-[calc(100svh-7rem)] overflow-y-auto border-b border-white/[0.08] bg-[#05070B] px-4 py-4 shadow-xl lg:hidden"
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
                    className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                      active
                        ? "border-[#D4AF37]/40 bg-[#D4AF37]/12 text-[#E6C25A]"
                        : "border-transparent text-[#F8FAFC] hover:bg-white/[0.05] hover:text-[#F8FAFC]"
                    }`}
                  >
                    <span>{displayLabel}</span>
                    <ArrowUpRight className={`h-4 w-4 ${active ? "text-[#E6C25A]" : "text-[#9CA3AF]"}`} strokeWidth={1.5} />
                  </Link>
                );
              })}

              <div className="mt-2 grid grid-cols-2 gap-2">
                <div className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 py-2.5">
                  <span className="flex items-center gap-2 text-xs font-medium text-[#D1D5DB]">
                    <Globe className="h-4 w-4 text-[#9CA3AF]" strokeWidth={1.5} /> Lang
                  </span>
                  <select
                    aria-label="Mobile select language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                    className="bg-transparent text-xs font-medium text-[#F8FAFC] focus:outline-none cursor-pointer"
                  >
                    <option value="en" className="bg-[#0B101B] text-[#F8FAFC]">EN</option>
                    <option value="ar" className="bg-[#0B101B] text-[#F8FAFC]">AR</option>
                    <option value="zh-hans" className="bg-[#0B101B] text-[#F8FAFC]">中文</option>
                    <option value="de" className="bg-[#0B101B] text-[#F8FAFC]">DE</option>
                    <option value="fr" className="bg-[#0B101B] text-[#F8FAFC]">FR</option>
                    <option value="es" className="bg-[#0B101B] text-[#F8FAFC]">ES</option>
                    <option value="hi" className="bg-[#0B101B] text-[#F8FAFC]">HI</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={cycleMode}
                  className="flex items-center justify-between rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 py-2.5 text-xs font-medium text-[#F8FAFC] cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-[#D1D5DB]">
                    {mode === "system" ? (
                      <Monitor className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} />
                    ) : mode === "obsidian" ? (
                      <Moon className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} />
                    ) : (
                      <Sun className="h-4 w-4 text-[#D4AF37]" strokeWidth={1.5} />
                    )}
                    Theme
                  </span>
                  <span className="font-semibold text-[#D4AF37]">
                    {mode === "system" ? "Auto" : mode === "obsidian" ? "Dark" : "Light"}
                  </span>
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/[0.08] pt-4">
                {isProMember ? (
                  <Link
                    to="/journal"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 text-xs font-medium text-[#10B981] transition-colors duration-150 hover:bg-[#10B981]/15"
                  >
                    Pro Desk Active
                  </Link>
                ) : (
                  <Link
                    to="/journal?upgrade=pro"
                    onClick={() => setIsOpen(false)}
                    className="fi-btn-gold inline-flex h-10 items-center justify-center rounded-lg bg-[#D4AF37] px-3 text-xs font-medium text-[#05070B] tabular-nums transition-colors duration-150 hover:bg-[#E6C25A]"
                  >
                    Unlock Pro $10
                  </Link>
                )}

                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      void logout();
                    }}
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer"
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
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:bg-white/[0.05] cursor-pointer"
                  >
                    Create account
                  </button>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
