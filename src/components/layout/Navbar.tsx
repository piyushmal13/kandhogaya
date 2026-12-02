import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, Moon, Sun, X, User, LogOut, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../contexts/AuthContext";

const NAV_LINKS = [
  { name: "Markets", path: "/intelligence" },
  { name: "Calendar", path: "/calendar" },
  { name: "Tradebook", path: "/journal" },
  { name: "Calculators", path: "/calculators" },
  { name: "Algos", path: "/algorithms" },
  { name: "Academy", path: "/academy" },
  { name: "Webinars", path: "/webinars" },
  { name: "Pricing", path: "/pricing" },
];

export const Navbar: React.FC = () => {
  const { user, userProfile, logout } = useAuth();
  const isProMember = Boolean(user && userProfile?.isPro);
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState<"pearl" | "obsidian">(() => {
    try {
      return window.localStorage.getItem("ifx_theme_v1") === "obsidian" ? "obsidian" : "pearl";
    } catch {
      return "pearl";
    }
  });
  const location = useLocation();

  useEffect(() => setIsOpen(false), [location.pathname]);

  const toggleTheme = () => {
    const next = theme === "pearl" ? "obsidian" : "pearl";
    setTheme(next);
    try {
      window.localStorage.setItem("ifx_theme_v1", next);
      document.documentElement.setAttribute("data-theme", next);
    } catch {
      document.documentElement.setAttribute("data-theme", next);
    }
  };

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
          ? "top-0 bg-white/95 border-slate-200/90 shadow-[0_10px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl"
          : "top-8 bg-white/88 border-slate-200/75 backdrop-blur-lg"
      }`}
    >
      <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex shrink-0 items-center">
          <span className="text-lg font-extrabold tracking-[-0.03em] text-[#0F172A]">
            IFX<span className="text-[#B8860B]">Trades</span>
          </span>
        </Link>

        <nav className="hidden lg:flex items-center gap-0.5" aria-label="Main navigation">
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
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#D4AF37]/18 text-[#9E7312] border border-[#D4AF37]/45"
                    : "text-[#334155] hover:bg-slate-100 hover:text-[#0F172A]"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "pearl" ? "Switch to Obsidian Night theme" : "Switch to Pearl Platinum theme"}
            title={theme === "pearl" ? "Obsidian Desk Mode" : "Pearl Platinum Mode"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#334155] hover:border-[#D4AF37]/60 hover:text-[#0F172A] transition cursor-pointer"
          >
            {theme === "pearl" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-[#D4AF37]" />}
          </button>
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-[#0F172A] hover:border-[#D4AF37]/60 hover:bg-white transition"
          >
            <Search className="h-3.5 w-3.5 text-[#B8860B]" />
            <span>Search</span>
          </Link>
          {user ? (
            <>
              {isProMember ? (
                <Link
                  to="/journal"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-emerald-600/35 bg-emerald-50 px-3.5 font-mono text-[11px] font-bold tracking-wide text-emerald-700"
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
                className="flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-[#0F172A] hover:border-[#D4AF37]/50"
              >
                <User className="h-3.5 w-3.5 text-[#B8860B]" />
                <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#475569] hover:text-[#0F172A] cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="px-3 py-2 text-xs font-semibold text-[#334155] hover:text-[#0F172A] cursor-pointer"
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
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 text-xs font-semibold text-[#0F172A] shadow-sm transition hover:border-[#D4AF37] hover:bg-slate-50"
              >
                Tradebook <ArrowUpRight className="h-3.5 w-3.5 text-[#B8860B]" />
              </Link>
            </>
          )}
        </div>

        {/* Mobile Header Controls — Zero duplicate Search button (Search is cleanly docked at bottom) */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "pearl" ? "Switch to Obsidian Night theme" : "Switch to Pearl Platinum theme"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-[#334155]"
          >
            {theme === "pearl" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-[#D4AF37]" />}
          </button>
          {!user && (
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] shadow-sm"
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
            className="rounded-full border border-slate-200 bg-slate-50 p-2 text-[#0F172A]"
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
            className="fi-mobile-drawer absolute inset-x-0 top-full max-h-[calc(100svh-7rem)] overflow-y-auto border-b border-slate-200 bg-white/98 px-4 py-5 shadow-2xl backdrop-blur-xl lg:hidden"
          >
            <div className="mx-auto flex max-w-2xl flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-between rounded-xl px-3.5 py-3 text-sm font-semibold text-[#0F172A] hover:bg-slate-100"
                >
                  {item.name}
                  <ArrowUpRight className="h-4 w-4 text-[#64748B]" />
                </Link>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-200 pt-4">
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
