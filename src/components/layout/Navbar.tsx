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
          ? "top-0 bg-[#06080D]/95 border-white/12 shadow-[0_8px_30px_rgba(0,0,0,.45)] backdrop-blur-xl"
          : "top-8 bg-[#06080D]/85 border-white/[0.08] backdrop-blur-lg"
      }`}
    >
      <div className="mx-auto flex h-[64px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex shrink-0 items-center gap-2">
          <span className="text-lg font-bold tracking-[-0.04em] text-[#F8FAFC]">
            IFX<span className="text-[#D4AF37]">Trades</span>
          </span>
          <span className="hidden sm:inline-block rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#D4AF37]">
            DESK OS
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
                className={`rounded-md px-2.5 py-1.5 text-[12.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30"
                    : "text-[#E2E8F0] hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-2">
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#0E1628] text-[#E2E8F0] hover:border-[#D4AF37]/50 hover:text-[#D4AF37] transition"
          >
            <Search className="h-4 w-4" />
          </Link>
          {user ? (
            <>
              <Link
                to="/journal?upgrade=pro"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] transition"
              >
                Pro Pass ($10/mo)
              </Link>
              <Link
                to="/journal"
                className="flex items-center gap-2 rounded-md border border-white/12 bg-[#0D121D] px-3 py-2 text-xs text-slate-200 hover:border-[#D4AF37]/50"
              >
                <User className="h-3.5 w-3.5 text-[#D4AF37]" />
                <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Sign out"
                className="rounded-md border border-white/12 p-2 text-slate-400 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                Sign in
              </button>
              <Link
                to="/journal?upgrade=pro"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/15 px-3 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] transition"
              >
                Unlock Pro $10
              </Link>
              <Link
                to="/journal"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.06] px-3.5 text-xs font-semibold text-[#F8FAFC] backdrop-blur-md transition hover:border-[#D4AF37] hover:text-[#D4AF37]"
              >
                Open Tradebook <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Link
            to="/search"
            aria-label="Search IFXTrades"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/15 bg-[#0E1628] text-[#F8FAFC]"
          >
            <Search className="h-4 w-4" />
          </Link>
          {!user && (
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="rounded-md border border-white/20 bg-[#0E1628] px-3 py-1.5 text-xs font-semibold text-[#F8FAFC]"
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
            className="rounded-md border border-white/20 bg-[#0E1628] p-2 text-white"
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
