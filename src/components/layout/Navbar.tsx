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

interface NavItem {
  name: string;
  path: string;
  badge?: string;
}

const NAV_LINKS: NavItem[] = [
  { name: "Calendar", path: "/calendar", badge: "Live" },
  { name: "Intelligence", path: "/intelligence" },
  { name: "Journal", path: "/journal" },
  { name: "Calculators", path: "/calculators", badge: "Math" },
  { name: "Strategy Auditor", path: "/auditor", badge: "Free" },
  { name: "Academy", path: "/academy" },
  { name: "Community", path: "/community" },
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();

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

  const openAuth = (mode: "signin" | "signup") => {
    globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
  };

  return (
    <>
      <header
        className={`fixed top-8 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-[#06080D]/95 border-b border-[#D4AF37]/20 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl"
            : "bg-[#06080D]/80 border-b border-white/[0.05] backdrop-blur-md"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          
          {/* Left: Brand Identity + Est 2018 Badge */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="relative h-10 w-10 shrink-0 overflow-visible bg-transparent transition-transform duration-300 group-hover:scale-[1.02] sm:h-11 sm:w-11">
              <img
                src="/logo.png"
                alt="IFX Trades original brand mark"
                width={1024}
                height={1024}
                fetchPriority="high"
                className="absolute inset-0 h-full w-full object-contain object-center"
              />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-base text-[#D4AF37] tracking-[0.2em] uppercase">
                  TRADES
                </span>
                <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                  EST. 2018
                </span>
              </div>
              <span className="text-[8px] font-mono tracking-[0.18em] uppercase text-[#D4AF37]/80 font-bold">
                Quant Trading &amp; Research
              </span>
            </div>
          </Link>

          {/* Center: Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1.5" aria-label="Main Navigation">
            {NAV_LINKS.map((link) => {
              const active = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  aria-current={active ? "page" : undefined}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-200 flex items-center gap-1.5 ${
                    active
                      ? "text-[#D4AF37] bg-[#D4AF37]/10 border border-[#D4AF37]/30 shadow-sm"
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
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#D4AF37]/50 text-xs font-mono font-bold text-white transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-[#D4AF37]" />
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
                  className="px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase tracking-wider text-xs flex items-center gap-1.5 shadow-md shadow-[#D4AF37]/20 transition-all cursor-pointer"
                >
                  <span>Free Pass</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex lg:hidden items-center gap-2">
            {!user ? (
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#D4AF37]/50 text-[#D4AF37] font-bold uppercase tracking-wider text-[9px] sm:text-[10px]"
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
              onClick={() => setIsOpen(!isOpen)}
              className="p-2.5 rounded-xl border border-white/10 bg-[#0D121D] text-white/70 hover:text-white cursor-pointer"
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
            aria-label="Mobile navigation"
            className="fixed inset-x-0 top-24 z-40 max-h-[calc(100svh-6rem)] overflow-y-auto bg-[#06080D]/98 border-b border-[#D4AF37]/30 shadow-2xl backdrop-blur-2xl px-4 sm:px-6 py-6 sm:py-8 lg:hidden flex flex-col gap-3"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setIsOpen(false)}
                aria-current={location.pathname === link.path ? "page" : undefined}
                className="flex items-center justify-between p-3.5 rounded-xl border border-white/[0.06] bg-[#0D121D] text-sm font-bold text-[#F8FAFC] uppercase tracking-wider hover:border-[#D4AF37]/50"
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
                    className="w-full py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/25 cursor-pointer"
                  >
                    <span>Create Free Trader Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsOpen(false); openAuth("signin"); }}
                    className="w-full py-3 rounded-xl border border-white/10 bg-white/[0.02] text-white font-bold uppercase tracking-wider text-xs text-center cursor-pointer hover:bg-white/[0.06]"
                  >
                    Sign In to Existing Account
                  </button>
                </>
              ) : (
                <div className="flex items-center justify-between p-3 rounded-xl bg-[#0D121D] border border-white/10">
                  <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                    <User className="w-4 h-4 text-[#D4AF37]" />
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
