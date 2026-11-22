import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Menu,
  X,
  ArrowRight,
  ShieldCheck,
  Cpu,
  Radar,
  Users,
  Building2,
  BookOpen,
  Zap
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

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
  { name: "Risk Auditor", path: "/auditor", badge: "Free" },
  { name: "Academy", path: "/academy" },
  { name: "Community", path: "/community" },
];

export const Navbar: React.FC = () => {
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

  return (
    <>
      <header
        className={`fixed top-9 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? "bg-[#06080D]/95 border-b border-[#D4AF37]/20 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl"
            : "bg-[#06080D]/80 border-b border-white/[0.05] backdrop-blur-md"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          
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
              <span className="text-[8px] font-mono tracking-[0.18em] uppercase text-white/40">
                Institutional Infrastructure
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

          {/* Right: Primary Gold CTA */}
          <div className="hidden sm:flex items-center gap-3">
            <Link
              to="/academy#pass"
              id="nav-get-pass-cta"
              className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase tracking-widest text-xs flex items-center gap-2 shadow-[0_0_20px_rgba(212,175,55,0.3)] hover:shadow-[0_0_30px_rgba(212,175,55,0.5)] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <span>Get $10 Pass</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex lg:hidden items-center gap-2">
            <Link
              to="/academy#pass"
              className="px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#06080D] font-black uppercase tracking-wider text-[9px] sm:text-[10px] whitespace-nowrap"
            >
              <span className="hidden min-[380px]:inline">$10 Pass</span>
              <span className="min-[380px]:hidden">Pass</span>
            </Link>
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="p-2.5 rounded-xl border border-white/10 bg-[#0D121D] text-white/70 hover:text-white"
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
            className="fixed inset-x-0 top-[6.75rem] z-40 max-h-[calc(100svh-7rem)] overflow-y-auto bg-[#06080D]/98 border-b border-[#D4AF37]/30 shadow-2xl backdrop-blur-2xl px-4 sm:px-6 py-6 sm:py-8 lg:hidden flex flex-col gap-3"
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

            <Link
              to="/academy#pass"
              onClick={() => setIsOpen(false)}
              className="mt-4 w-full py-3.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-xl shadow-[#D4AF37]/25"
            >
              <span>Get $10 Survival Playbook + App</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
