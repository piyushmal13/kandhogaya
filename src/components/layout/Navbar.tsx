import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X, User, LogOut, Search } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../contexts/AuthContext";

const NAV_LINKS = [
  { name: "Markets", path: "/intelligence" },
  { name: "Calendar", path: "/calendar" },
  { name: "Tradebook", path: "/journal" },
  { name: "Calculators", path: "/calculators" },
  { name: "Brokers", path: "/brokers" },
  { name: "Algos", path: "/algorithms" },
  { name: "Academy", path: "/academy" },
  { name: "Webinars", path: "/webinars" },
  { name: "Pricing", path: "/pricing" },
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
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
      className={`fixed inset-x-0 z-40 border-b transition-[top,background-color,border-color] duration-200 ${
        scrolled
          ? "top-0 bg-[#0B1221]/95 border-white/15 shadow-[0_12px_36px_rgba(2,6,23,0.55)] backdrop-blur-xl"
          : "top-8 bg-[#0B1221]/88 border-white/[0.12] backdrop-blur-lg"
      }`}
    >
      <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex shrink-0 items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.7)]" aria-hidden />
          <span className="text-lg font-extrabold tracking-[-0.03em] text-[#F8FAFC]">
            IFX<span className="text-[#E6C86E]">Trades</span>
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
                className={`rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#D4AF37]/15 text-[#F3D98B] border border-[#D4AF37]/35"
                    : "text-[#E2E8F0] hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2.5">
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.07] px-3.5 text-xs font-medium text-[#F8FAFC] hover:border-[#D4AF37]/60 hover:bg-white/[0.12] transition"
          >
            <Search className="h-3.5 w-3.5 text-[#E6C86E]" />
            <span>Search</span>
          </Link>
          {user ? (
            <>
              <Link
                to="/journal?upgrade=pro"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-4 text-xs font-bold tracking-wide text-[#070B14] shadow-[0_6px_18px_rgba(212,175,55,0.28)] hover:brightness-110 active:scale-[0.97] transition"
              >
                Pro Pass $10
              </Link>
              <Link
                to="/journal"
                className="flex h-9 items-center gap-2 rounded-full border border-white/20 bg-white/[0.07] px-3.5 text-xs font-medium text-[#F8FAFC] hover:border-[#D4AF37]/50"
              >
                <User className="h-3.5 w-3.5 text-[#E6C86E]" />
                <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-[#CBD5E1] hover:text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="px-3 py-2 text-xs font-semibold text-[#E2E8F0] hover:text-white cursor-pointer"
              >
                Sign in
              </button>
              <Link
                to="/journal?upgrade=pro"
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] px-4 text-xs font-bold tracking-wide text-[#070B14] shadow-[0_6px_18px_rgba(212,175,55,0.28)] hover:brightness-110 active:scale-[0.97] transition"
              >
                Unlock Pro $10
              </Link>
              <Link
                to="/journal"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-white/[0.08] px-4 text-xs font-semibold text-[#F8FAFC] backdrop-blur-md transition hover:border-[#D4AF37]/60 hover:bg-white/[0.14]"
              >
                Tradebook <ArrowUpRight className="h-3.5 w-3.5 text-[#E6C86E]" />
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/[0.08] text-[#F8FAFC]"
          >
            <Search className="h-4 w-4" />
          </Link>
          {!user && (
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="rounded-full border border-white/25 bg-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-[#F8FAFC]"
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
            className="rounded-full border border-white/25 bg-white/[0.08] p-2 text-white"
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
            className="absolute inset-x-0 top-full max-h-[calc(100svh-7rem)] overflow-y-auto border-b border-white/15 bg-[#090F1D]/98 px-4 py-5 shadow-2xl backdrop-blur-xl lg:hidden"
          >
            <div className="mx-auto flex max-w-2xl flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-between rounded-md px-3 py-3 text-sm font-medium text-slate-200 hover:bg-white/[0.06] hover:text-white"
                >
                  {item.name}
                  <ArrowUpRight className="h-4 w-4 text-slate-500" />
                </Link>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
                <Link
                  to="/journal?upgrade=pro"
                  onClick={() => setIsOpen(false)}
                  className="rounded-md border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 py-2.5 text-center font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37]"
                >
                  Unlock Pro $10
                </Link>
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      void logout();
                    }}
                    className="rounded-md bg-white/[0.08] px-3 py-2.5 text-xs font-medium text-white"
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
                    className="rounded-md bg-[#D4AF37] px-3 py-2.5 text-xs font-semibold text-[#06080D]"
                  >
                    Start Free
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
