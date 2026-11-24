import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X, User, LogOut } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../contexts/AuthContext";
import { BRANDING } from "../../constants/branding";

const NAV_LINKS = [
  { name: "Custom algorithms", path: "/algorithms" },
  { name: "Markets", path: "/calendar" },
  { name: "Research", path: "/intelligence" },
  { name: "Trader tools", path: "/journal" },
  { name: "Brokers", path: "/brokers" },
  { name: "Academy", path: "/academy" },
  { name: "Company", path: "/about" },
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => setIsOpen(false), [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const openAuth = (mode: "signin" | "signup") => {
    globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
  };

  return (
    <header className={`fixed top-8 inset-x-0 z-40 border-b transition-all duration-300 ${
      scrolled
        ? "bg-[#06080D]/95 border-white/10 shadow-[0_12px_40px_rgba(0,0,0,.35)] backdrop-blur-2xl"
        : "bg-[#06080D]/80 border-white/[0.07] backdrop-blur-xl"
    }`}>
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex shrink-0 items-center gap-3">
          <img
            src={BRANDING.logoUrl}
            alt=""
            className="h-9 w-auto max-w-[148px] object-contain"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
          <span className="text-lg font-semibold tracking-[-0.04em] text-white">
            IFX<span className="text-[#D4AF37]">Trades</span>
          </span>
        </Link>

        <nav className="hidden xl:flex items-center gap-1" aria-label="Main navigation">
          {NAV_LINKS.map((item) => {
            const active = location.pathname === item.path ||
              (item.path === "/journal" && location.pathname.startsWith("/journal"));
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-white/[0.08] text-[#E5C783]"
                    : "text-slate-300 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="hidden xl:flex items-center gap-3">
          {user ? (
            <>
              <Link to="/journal" className="flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200 hover:border-[#D4AF37]/50">
                <User className="h-4 w-4 text-[#D4AF37]" />
                <span className="max-w-[130px] truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button type="button" onClick={() => void logout()} aria-label="Sign out" className="rounded-lg border border-white/10 p-2 text-slate-400 hover:text-white">
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => openAuth("signin")} className="px-3 py-2 text-sm font-medium text-slate-300 hover:text-white">
                Sign in
              </button>
              <Link to="/solutions/custom" className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#06080D] transition hover:bg-[#E8CC91]">
                Request a project review <ArrowUpRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 xl:hidden">
          {!user && (
            <button type="button" onClick={() => openAuth("signin")} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-200">
              Sign in
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsOpen((value) => !value)}
            aria-label={isOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={isOpen}
            aria-controls="ifx-mobile-navigation"
            className="rounded-lg border border-white/15 bg-white/[0.04] p-2.5 text-white"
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
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-x-0 top-full max-h-[calc(100svh-7rem)] overflow-y-auto border-b border-white/10 bg-[#07101D]/[.98] px-4 py-5 shadow-2xl backdrop-blur-2xl xl:hidden"
          >
            <div className="mx-auto flex max-w-2xl flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link key={item.path} to={item.path} onClick={() => setIsOpen(false)} className="flex items-center justify-between rounded-lg px-3 py-3.5 text-sm font-medium text-slate-200 hover:bg-white/[0.06] hover:text-white">
                  {item.name}<ArrowUpRight className="h-4 w-4 text-slate-500" />
                </Link>
              ))}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
                <Link to="/solutions" onClick={() => setIsOpen(false)} className="rounded-lg border border-white/15 px-3 py-3 text-center text-sm text-slate-200">Business services</Link>
                {user ? (
                  <button type="button" onClick={() => { setIsOpen(false); void logout(); }} className="rounded-lg bg-white/[0.08] px-3 py-3 text-sm text-white">Sign out</button>
                ) : (
                  <button type="button" onClick={() => { setIsOpen(false); openAuth("signup"); }} className="rounded-lg bg-[#D6B46A] px-3 py-3 text-sm font-semibold text-[#111827]">Create account</button>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
