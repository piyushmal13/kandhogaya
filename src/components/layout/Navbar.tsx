import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X, User, LogOut, Search, Globe } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage, type LanguageCode } from "../../contexts/LanguageContext";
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
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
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

  return (
    <header
      className={`fi-navbar fixed inset-x-0 z-40 border-b transition-[top,background-color,border-color] duration-200 ${
        scrolled
          ? "top-0 bg-[#05070B]/95 border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.55)] backdrop-blur-xl"
          : "top-8 bg-[#05070B]/90 border-white/[0.07] backdrop-blur-lg"
      }`}
    >
      <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex shrink-0 items-center">
          <span className="text-lg font-extrabold tracking-[-0.03em] text-[#F8FAFC]">
            IFX<span className="text-[#D4AF37]">Trades</span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const active =
              location.pathname === item.path ||
              (item.path === "/intelligence" && location.pathname.startsWith("/intelligence")) ||
              (item.path === "/journal" && location.pathname.startsWith("/journal")) ||
              (item.path === "/webinars" && location.pathname.startsWith("/webinars")) ||
              (item.path === "/academy" &&
                (location.pathname.startsWith("/academy") ||
                  location.pathname.startsWith("/blog") ||
                  location.pathname === "/research")) ||
              (item.path === "/calculators" && location.pathname.startsWith("/calculators"));
            const translated = t(item.tKey);
            const displayLabel = translated !== item.tKey ? translated : item.name;
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#D4AF37]/15 text-[#F3DC8E] border border-[#D4AF37]/45"
                    : "text-[#D1D5DB] hover:bg-white/[0.06] hover:text-[#F8FAFC]"
                }`}
              >
                {displayLabel}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex shrink-0 items-center gap-2">
          <div className="inline-flex h-9 items-center gap-1 rounded-full border border-white/10 bg-[#0B101B] px-2.5 text-xs font-medium text-[#F8FAFC]">
            <Globe className="h-3.5 w-3.5 text-[#D4AF37]" />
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
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-9 w-9 xl:w-auto items-center justify-center gap-1.5 rounded-full border border-white/10 bg-[#0B101B] xl:px-3.5 text-xs font-medium text-[#F8FAFC] hover:border-[#D4AF37]/50 hover:bg-white/[0.06] transition"
          >
            <Search className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span className="hidden xl:inline">Search</span>
          </Link>
          {user ? (
            <>
              {isProMember ? (
                <Link
                  to="/journal"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 font-mono text-[11px] font-bold tracking-wide text-emerald-300"
                >
                  PRO DESK
                </Link>
              ) : (
                <Link
                  to="/journal?upgrade=pro"
                  className="fi-btn-gold inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-4 text-xs font-bold tracking-wide text-[#070B14] shadow-[0_6px_18px_rgba(212,175,55,0.28)] hover:brightness-105 active:scale-[0.97] transition"
                >
                  Unlock Pro $10
                </Link>
              )}
              <Link
                to="/journal"
                className="flex h-9 items-center gap-2 rounded-full border border-white/15 bg-[#0D121D] px-3.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#D4AF37]/50"
              >
                <User className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0D121D] text-[#CBD5E1] hover:text-[#F8FAFC] hover:border-[#D4AF37]/50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="px-3 py-2 text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] cursor-pointer"
              >
                Sign in
              </button>
              <Link
                to="/journal?upgrade=pro"
                className="fi-btn-gold inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-4 text-xs font-bold tracking-wide text-[#070B14] shadow-[0_6px_18px_rgba(212,175,55,0.28)] hover:brightness-105 active:scale-[0.97] transition"
              >
                Unlock Pro $10
              </Link>
              <Link
                to="/journal"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#0D121D] px-4 text-xs font-semibold text-[#F8FAFC] shadow-sm transition hover:border-[#D4AF37] hover:bg-white/10"
              >
                Tradebook <ArrowUpRight className="h-3.5 w-3.5 text-[#D4AF37]" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Header Controls — Zero duplicate Search button (Search is cleanly docked at bottom) */}
        <div className="flex items-center gap-2 lg:hidden">
          {!user && (
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="rounded-full border border-white/15 bg-[#0D121D] px-3.5 py-1.5 text-xs font-semibold text-[#F8FAFC] shadow-sm cursor-pointer"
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
            className="rounded-full border border-white/15 bg-[#0D121D] p-2 text-[#F8FAFC] cursor-pointer"
          >
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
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
            transition={{ duration: 0.16 }}
            className="fi-mobile-drawer absolute inset-x-0 top-full max-h-[calc(100svh-7rem)] overflow-y-auto border-b border-[#D4AF37]/25 bg-[#06080D]/98 px-4 py-5 shadow-2xl backdrop-blur-xl lg:hidden"
          >
            <div className="mx-auto flex max-w-2xl flex-col gap-1">
              {NAV_LINKS.map((item) => {
                const translated = t(item.tKey);
                const displayLabel = translated !== item.tKey ? translated : item.name;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsOpen(false)}
                    className="flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold text-[#F8FAFC] hover:bg-white/10"
                  >
                    {displayLabel}
                    <ArrowUpRight className="h-4 w-4 text-[#D4AF37]" />
                  </Link>
                );
              })}
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0D121D] px-3.5 py-2.5 mt-2">
                <span className="text-xs font-semibold text-[#CBD5E1] flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-[#D4AF37]" /> Language
                </span>
                <select
                  aria-label="Mobile select language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="bg-transparent text-xs font-semibold text-[#F8FAFC] focus:outline-none"
                >
                  <option value="en" className="bg-[#0D121D]">English</option>
                  <option value="ar" className="bg-[#0D121D]">العربية</option>
                  <option value="zh-hans" className="bg-[#0D121D]">简体中文</option>
                  <option value="de" className="bg-[#0D121D]">Deutsch</option>
                  <option value="fr" className="bg-[#0D121D]">Français</option>
                  <option value="es" className="bg-[#0D121D]">Español</option>
                  <option value="hi" className="bg-[#0D121D]">हिन्दी</option>
                </select>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
                {isProMember ? (
                  <Link
                    to="/journal"
                    onClick={() => setIsOpen(false)}
                    className="rounded-xl border border-emerald-600/35 bg-emerald-50 px-3 py-2.5 text-center font-mono text-xs font-bold uppercase tracking-wider text-emerald-700"
                  >
                    PRO DESK ACTIVE
                  </Link>
                ) : (
                  <Link
                    to="/journal?upgrade=pro"
                    onClick={() => setIsOpen(false)}
                    className="fi-btn-gold rounded-xl bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-3 py-2.5 text-center font-mono text-xs font-bold uppercase tracking-wider text-[#070B14]"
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
                    className="rounded-xl border border-slate-200 bg-slate-100 px-3 py-2.5 text-xs font-semibold text-[#0F172A]"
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
                    className="rounded-xl border border-slate-200 bg-slate-900 px-3 py-2.5 text-xs font-semibold text-white"
                  >
                    Create Account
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
