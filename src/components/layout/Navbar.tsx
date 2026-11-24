import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X, User, LogOut } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../contexts/AuthContext";
import { BRANDING } from "../../constants/branding";

const NAV_LINKS = [
  { name: "Markets", path: "/#market-desk" },
  { name: "Research", path: "/research" },
  { name: "Intelligence", path: "/intelligence" },
  { name: "Trader tools", path: "/journal" },
  { name: "For brokers", path: "/brokers" },
  { name: "Company", path: "/about" },
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

  useEffect(() => setIsOpen(false), [location.pathname, location.hash]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const openAuth = (mode: "signin" | "signup") => {
    globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
  };

  const isActive = (path: string) => {
    if (path === "/#market-desk") return location.pathname === "/" && location.hash === "#market-desk";
    return location.pathname === path || (path === "/journal" && location.pathname.startsWith("/journal"));
  };

  const navClass = (active: boolean) => `rounded-lg px-3 py-2 text-[12px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D6B46A] ${active ? "bg-white/[0.08] text-[#E6CA8B]" : "text-slate-300 hover:bg-white/[0.05] hover:text-white"}`;

  return (
    <header className={`fixed inset-x-0 top-8 z-40 border-b transition-colors duration-200 ${scrolled ? "border-white/10 bg-[#080B10]/95 shadow-[0_8px_28px_rgba(0,0,0,.24)]" : "border-white/[0.07] bg-[#080B10]/90"}`}>
      <div className="mx-auto flex h-[68px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        <Link to="/" aria-label="IFXTrades home" className="flex min-w-0 shrink-0 items-center gap-2.5">
          <img src={BRANDING.logoUrl} alt="" className="h-8 w-auto max-w-[124px] object-contain" onError={(event) => { event.currentTarget.style.display = "none"; }} />
          <span className="text-base font-semibold tracking-[-0.045em] text-white sm:text-lg">IFX<span className="text-[#D6B46A]">Trades</span></span>
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main navigation">
          {NAV_LINKS.map((item) => <Link key={item.path} to={item.path} aria-current={isActive(item.path) ? "page" : undefined} className={navClass(isActive(item.path))}>{item.name}</Link>)}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          {user ? (
            <>
              <Link to="/journal" className="inline-flex max-w-[150px] items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-200 transition hover:border-[#D6B46A]/40">
                <User className="h-4 w-4 shrink-0 text-[#D6B46A]" /><span className="truncate">{user.email?.split("@")[0] || "Account"}</span>
              </Link>
              <button type="button" onClick={() => void logout()} aria-label="Sign out" className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:text-white"><LogOut className="h-4 w-4" /></button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => openAuth("signin")} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:text-white">Sign in</button>
              <button type="button" onClick={() => openAuth("signup")} className="inline-flex items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2.5 text-xs font-semibold text-[#10151D] transition hover:bg-[#E6CA8B]">Get started <ArrowUpRight className="h-4 w-4" /></button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {!user && <button type="button" onClick={() => openAuth("signin")} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-slate-200">Sign in</button>}
          <button type="button" onClick={() => setIsOpen((value) => !value)} aria-label={isOpen ? "Close navigation" : "Open navigation"} aria-expanded={isOpen} aria-controls="ifx-mobile-navigation" className="rounded-lg border border-white/15 p-2.5 text-white transition hover:border-white/30">
            {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.nav id="ifx-mobile-navigation" aria-label="Mobile navigation" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }} className="absolute inset-x-0 top-full max-h-[calc(100svh-7rem)] overflow-y-auto border-b border-white/10 bg-[#0B1018] px-4 py-4 shadow-2xl lg:hidden">
            <div className="mx-auto flex max-w-2xl flex-col gap-1">
              {NAV_LINKS.map((item) => <Link key={item.path} to={item.path} onClick={() => setIsOpen(false)} aria-current={isActive(item.path) ? "page" : undefined} className={`flex items-center justify-between rounded-lg px-3 py-3 text-sm font-medium transition ${isActive(item.path) ? "bg-white/[0.07] text-[#E6CA8B]" : "text-slate-200 hover:bg-white/[0.05]"}`}>{item.name}<ArrowUpRight className="h-4 w-4 text-slate-500" /></Link>)}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-4">
                <Link to="/solutions" onClick={() => setIsOpen(false)} className="rounded-lg border border-white/15 px-3 py-3 text-center text-sm text-slate-200">Business services</Link>
                {user ? <button type="button" onClick={() => { setIsOpen(false); void logout(); }} className="rounded-lg bg-white/[0.08] px-3 py-3 text-sm text-white">Sign out</button> : <button type="button" onClick={() => { setIsOpen(false); openAuth("signup"); }} className="rounded-lg bg-[#D6B46A] px-3 py-3 text-sm font-semibold text-[#10151D]">Create account</button>}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
};
