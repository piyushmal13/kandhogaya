import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Menu,
  X,
  ArrowRight,
  User,
  LogOut
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAuth } from "../../contexts/AuthContext";
import { BRANDING } from "../../constants/branding";

interface NavItem {
  name: string;
  path: string;
  badge?: string;
}

const NAV_LINKS: NavItem[] = [
  { name: "Markets", path: "/intelligence" },
  { name: "Trading tools", path: "/journal" },
  { name: "Platforms", path: "/platforms" },
  { name: "Research", path: "/research" },
  { name: "Education", path: "/academy" },
  { name: "Business solutions", path: "/b2b/liquidity" },
  { name: "About", path: "/about" },
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const isActivePath = (path: string) => location.pathname === path || location.pathname.startsWith(`${path}/`);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen]);

  const openAuth = (mode: "signin" | "signup") => {
    globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
  };

  return (
    <>
      <header
        className={`fixed top-8 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-[#06080D]/95 border-b border-[#A66B45]/20 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl"
            : "bg-[#06080D]/80 border-b border-white/[0.05] backdrop-blur-md"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Left: Pure Brand Identity */}
          <Link to="/" className="ifx-brand-lockup" aria-label="IFXTrades home">
            <span className="ifx-brand-mark" aria-hidden="true">
              <img src={BRANDING.logoUrl} alt="" />
            </span>
            <span className="ifx-brand-word">Trades</span>
          </Link>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-1.5" aria-label="Main Navigation">
            {NAV_LINKS.map((link) => {
              const active = isActivePath(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  aria-current={active ? "page" : undefined}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 ${
                    active
                      ? "text-[#A66B45] bg-[#A66B45]/10 border border-[#A66B45]/30 shadow-sm"
                      : "text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-white/[0.04]"
                  }`}
                >
                  <span>{link.name}</span>
                  {link.badge && (
                    <span className="px-1.5 py-0.2 rounded-full text-[7.5px] font-mono font-black tracking-normal bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30">
                      {link.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: Auth Controls + Primary CTA */}
          <div className="hidden sm:flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/tradebook"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#A66B45]/50 text-xs font-mono font-bold text-white transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#A66B45]" />
                  <span className="max-w-[120px] truncate">{user.email?.split("@")[0] || "Trader Desk"}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Sign Out"
                  className="p-2 rounded-xl border border-white/10 bg-white/[0.02] text-slate-400 hover:text-rose-400 hover:border-rose-500/30 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuth("signin")}
                  className="ifx-nav-login px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="ifx-nav-cta px-4 py-2.5 rounded-xl bg-[#A66B45] hover:bg-[#C99A77] text-[#06080D] font-black uppercase tracking-wider text-xs flex items-center gap-1.5 shadow-md shadow-[#A66B45]/20 transition-all cursor-pointer"
                >
                  <span>Get started</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex xl:hidden items-center gap-2">
            {!user ? (
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="ifx-nav-login px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#A66B45]/50 text-[#A66B45] font-bold uppercase tracking-wider text-[9px] sm:text-[10px]"
              >
                Sign In
              </button>
            ) : (
              <Link
                to="/tradebook"
                className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-white font-mono text-[9px] sm:text-[10px]"
              >
                Desk
              </Link>
            )}
            <button
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              className="ifx-nav-toggle p-2.5 rounded-xl border border-white/10 bg-[#0D121D] text-white/70 hover:text-white cursor-pointer"
              aria-label={isOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={isOpen}
              aria-controls="ifx-mobile-navigation"
            >
              {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

        </div>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            id="ifx-mobile-navigation"
            role="navigation"
            aria-label="Mobile navigation"
            className="fixed inset-x-0 top-24 z-40 max-h-[calc(100svh-6rem)] overflow-y-auto bg-[#06080D]/98 border-b border-[#A66B45]/30 shadow-2xl backdrop-blur-2xl px-4 sm:px-6 py-6 sm:py-8 xl:hidden flex flex-col gap-3"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setIsOpen(false)}
                aria-current={isActivePath(link.path) ? "page" : undefined}
                className="flex items-center justify-between p-3.5 rounded-xl border border-white/[0.06] bg-[#0D121D] text-sm font-bold text-[#F8FAFC] uppercase tracking-wider hover:border-[#A66B45]/50"
              >
                <span>{link.name}</span>
                {link.badge ? (
                  <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30">
                    {link.badge}
                  </span>
                ) : (
                  <ArrowRight className="w-4 h-4 text-white/30" />
                )}
              </Link>
            ))}

            {/* Mobile Auth Actions */}
            <div className="pt-4 border-t border-white/[0.08] flex flex-col gap-2.5">
              {!user ? (
                <>
                  <button
                    type="button"
                    onClick={() => { setIsOpen(false); openAuth("signup"); }}
                    className="ifx-nav-mobile-cta w-full py-3.5 rounded-xl bg-[#A66B45] text-[#06080D] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-xl shadow-[#A66B45]/25 cursor-pointer"
                  >
                    <span>Create your account</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsOpen(false); openAuth("signin"); }}
                    className="ifx-nav-mobile-secondary w-full py-3 rounded-xl border border-white/10 bg-white/[0.02] text-white font-bold uppercase tracking-wider text-xs text-center cursor-pointer hover:bg-white/[0.06]"
                  >
                    Sign In to Existing Account
                  </button>
                </>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#0D121D] border border-white/10">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                    <User className="w-4 h-4 text-[#A66B45]" />
                    <span className="truncate max-w-[180px]">{user.email}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setIsOpen(false); void logout(); }}
                    className="text-xs font-mono text-rose-400 hover:underline cursor-pointer"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
