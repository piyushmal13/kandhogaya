import React, { useEffect, useState, useCallback } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Radar,
  Settings,
  Terminal,
  X,
  FileText,
  ShoppingBag,
  Monitor,
  ShieldCheck,
  BookOpen
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { BRANDING } from "../../constants/branding";
import { useAuth } from "../../contexts/AuthContext";
import { cn } from "../../utils/cn";
import { useLanguage, LanguageCode } from "../../contexts/LanguageContext";
import { useCart } from "../../contexts/CartContext";
import { AuthModal } from "../auth/AuthModal";

export const Navbar = () => {
  const { t, language, setLanguage } = useLanguage();
  const { user, userProfile, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [lastY, setLastY] = useState(0);
  const [hidden, setHidden] = useState(false);
  const location = useLocation();
  const { items, setIsCartOpen } = useCart();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<"signin" | "signup">("signin");

  useEffect(() => {
    const handleOpenAuth = (e: any) => {
      if (e.detail?.mode) setAuthModalMode(e.detail.mode);
      setAuthModalOpen(true);
    };
    globalThis.addEventListener("ifx:open-auth", handleOpenAuth);
    return () => globalThis.removeEventListener("ifx:open-auth", handleOpenAuth);
  }, []);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "unset";
    return () => { document.body.style.overflow = "unset"; };
  }, [isOpen]);

  const handleScroll = useCallback(() => {
    const y = window.scrollY;
    setScrolled(y > 20);
    if (y > 100) {
      setHidden(y > lastY + 8);
    } else {
      setHidden(false);
    }
    setLastY(y);
  }, [lastY]);

  useEffect(() => {
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [handleScroll]);

  const navGroups = [
    {
      label: "Intelligence",
      links: [
        { name: "Research Desk", path: "/research", icon: FileText },
        { name: "Live Macro Wire", path: "/blog", icon: Radar },
        { name: "The Traders Manual", path: "/#manual", icon: BookOpen },
      ],
    },
    {
      label: "Technology",
      links: [
        { name: "Platform Suite", path: "/platforms", icon: Monitor },
        { name: "QuantX Models", path: "/quantx", icon: BarChart3 },
        { name: "Liquidity Bridge", path: "/solutions/bridge", icon: Terminal },
      ],
    },
    {
      label: "Broker Solutions",
      links: [
        { name: "Broker Growth Agency", path: "/solutions", icon: BriefcaseBusiness },
        { name: "Liquidity Integration", path: "/b2b/liquidity", icon: Terminal },
        { name: "White Label Systems", path: "/b2b/white-label", icon: ShieldCheck },
      ],
    },
    {
      label: "Execution Partners",
      links: [
        { name: "Vetted Brokers", path: "/marketplace", icon: ShoppingBag },
        { name: "IB Rebate Desk", path: "/affiliate", icon: Home },
        { name: "Software Licensing", path: "/pricing", icon: BriefcaseBusiness },
      ],
    },
    {
      label: "Academy",
      links: [
        { name: "Institutional Courses", path: "/courses", icon: BookOpen },
        { name: "Desk Masterclasses", path: "/webinars", icon: Radar },
        { name: "Verified Track Records", path: "/results", icon: BarChart3 },
      ],
    },
  ];

  const allNavLinks = navGroups.flatMap((group) => group.links);
  const isAdmin = userProfile?.role === "admin";

  return (
    <>
      <motion.nav
        className="fixed inset-x-0 top-0 z-50 flex justify-center"
        animate={{ y: hidden ? -96 : 0 }}
        transition={{ duration: 0.3, ease: [0.32, 0.72, 0, 1] }}
      >
        <div
          className={cn(
            "mx-auto mt-4 flex w-[95%] max-w-7xl items-center justify-between rounded-full border px-4 transition-all duration-500 will-change-transform md:w-[88%] sm:px-5",
            scrolled
              ? "h-14 border-[var(--ifx-border)] bg-[rgba(5,11,18,0.82)] shadow-[var(--ifx-shadow-card)] backdrop-blur-2xl sm:h-16"
              : "h-16 border-[var(--ifx-border)] bg-[rgba(9,14,20,0.52)] shadow-[0_10px_30px_rgba(2,8,18,0.18)] backdrop-blur-xl sm:h-20"
          )}
        >
          <Link
            to="/"
            className="group shrink-0"
            aria-label="IFX Trades — Institutional Master Terminal"
          >
            <div
              className={cn(
                "flex h-11 w-auto max-w-[148px] shrink-0 items-center justify-center overflow-visible bg-transparent transition-all duration-300 sm:max-w-[168px]",
                scrolled ? "sm:h-11" : "h-12 sm:h-14"
              )}
            >
              <img
                src={BRANDING.logoUrl}
                alt="IFX Trades logo"
                fetchPriority="high"
                loading="eager"
                className="block h-full w-auto max-h-full max-w-full rounded-none border-0 p-0 object-contain object-center"
              />
            </div>
          </Link>

          <nav
            className="hidden items-center gap-1 md:flex"
            aria-label="Main Navigation"
            itemScope
            itemType="https://schema.org/SiteNavigationElement"
          >
            {navGroups.map((group) => {
              const matchingPath = group.links[0]?.path;
              const isActive = group.links.some((link) => location.pathname === link.path || (link.path === "/" && location.pathname === ""));

              return (
                <div key={group.label} className="group relative">
                  <button
                    type="button"
                    className={cn(
                      "relative flex items-center gap-2 rounded-full border px-3 py-2 text-[9px] font-black uppercase tracking-[0.2em] transition-all duration-300",
                      isActive
                        ? "border-[var(--ifx-border-strong)] bg-[rgba(0,163,255,0.08)] text-[var(--ifx-brand-strong)]"
                        : "border-transparent text-[var(--ifx-text-muted)] hover:border-[var(--ifx-border)] hover:bg-white/[0.02] hover:text-[var(--ifx-text-soft)]"
                    )}
                  >
                    <span>{group.label}</span>
                  </button>

                  <div className="pointer-events-none absolute left-1/2 top-full z-50 mt-3 w-[520px] -translate-x-1/2 rounded-[1.5rem] border border-[var(--ifx-border)] bg-[rgba(6,12,18,0.96)] p-4 opacity-0 shadow-[var(--ifx-shadow-card)] backdrop-blur-2xl transition-all duration-300 group-hover:pointer-events-auto group-hover:opacity-100">
                    <div className="grid gap-2 sm:grid-cols-3">
                      {group.links.map((link) => {
                        const active = location.pathname === link.path;
                        return (
                          <Link
                            key={`${group.label}-${link.path}`}
                            to={link.path}
                            itemProp="url"
                            className={cn(
                              "rounded-2xl border p-3 transition-all duration-200",
                              active
                                ? "border-[var(--ifx-border-strong)] bg-[rgba(0,163,255,0.08)] text-[var(--ifx-brand-strong)]"
                                : "border-[var(--ifx-border)] bg-[rgba(255,255,255,0.015)] text-[var(--ifx-text-soft)] hover:border-[var(--ifx-border-strong)] hover:bg-white/[0.03]"
                            )}
                          >
                            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--ifx-border)] bg-[rgba(0,163,255,0.04)] text-[var(--ifx-brand-strong)]">
                              <link.icon className="h-4 w-4" />
                            </div>
                            <div className="text-xs font-black uppercase tracking-[0.18em]">{link.name}</div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Desktop Auth + Open Account CTA */}
          <div className="hidden md:flex items-center gap-3">
            {/* Language Dropdown Selector */}
            <div className="relative group/lang">
              <button 
                type="button"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.02] border border-white/[0.05] text-[9px] font-black uppercase tracking-widest text-white/50 hover:text-white hover:bg-white/[0.04] transition-all cursor-pointer"
              >
                <span>{language.toUpperCase()}</span>
              </button>
              <div className="absolute right-0 top-full mt-2 w-36 bg-[#040608]/95 border border-white/10 rounded-2xl overflow-hidden shadow-2xl opacity-0 translate-y-2 group-hover/lang:opacity-100 group-hover/lang:translate-y-0 pointer-events-none group-hover/lang:pointer-events-auto transition-all duration-300 z-50">
                {(["en", "hi", "ar", "es", "de", "fr"] as LanguageCode[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={cn(
                      "w-full text-left px-4 py-2.5 text-[9px] font-black uppercase tracking-widest transition-all cursor-pointer",
                      language === lang ? "bg-blue-500/10 text-blue-400" : "text-white/40 hover:text-white hover:bg-white/5"
                    )}
                  >
                    {lang === "en" && "English"}
                    {lang === "hi" && "हिंदी 🇮🇳"}
                    {lang === "ar" && "العربية 🇦🇪"}
                    {lang === "es" && "Español 🇪🇸"}
                    {lang === "de" && "Deutsch 🇩🇪"}
                    {lang === "fr" && "Français 🇫🇷"}
                  </button>
                ))}
              </div>
            </div>

            {/* Cart Icon */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 text-white/50 hover:text-white transition-all bg-white/[0.02] border border-white/[0.05] rounded-full hover:bg-white/[0.04]"
              aria-label="View Cart"
            >
              <ShoppingBag className="h-4 w-4" />
              {items.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[8px] font-bold text-black border border-black">
                  {items.length}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2 bg-white/[0.02] p-1.5 rounded-full border border-white/[0.05]">
                <Link
                  to="/dashboard"
                  className="text-white/50 hover:text-white transition-all p-2 hover:bg-white/[0.04] rounded-full"
                  aria-label="Dashboard"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="text-blue-400 p-2 bg-blue-500/10 border border-blue-500/20 rounded-full hover:bg-blue-500/20 transition-all"
                    aria-label="Admin"
                  >
                    <Settings className="h-3.5 w-3.5" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={logout}
                  className="text-white/30 hover:text-red-400 p-2 rounded-full hover:bg-red-500/10 transition-all"
                  aria-label="Logout"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setAuthModalMode("signin"); setAuthModalOpen(true); }}
                  className="px-3.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-white/70 hover:text-white transition-colors cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthModalMode("signup"); setAuthModalOpen(true); }}
                  className="group relative inline-flex items-center gap-1.5 rounded-full bg-[#D4AF37] px-4 py-2 text-[10px] font-black text-[#06080D] uppercase tracking-wider shadow-lg shadow-[#D4AF37]/20 hover:bg-[#e6c86e] transition-all cursor-pointer"
                >
                  <span>Free Pass</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}

            {/* Persistent "Partner as a Broker" CTA */}
            <Link
              to="/solutions#inquire"
              id="nav-partner-cta"
              onClick={() => {
                setTimeout(() => {
                  const el = document.getElementById('inquire');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }, 100);
              }}
              className="group relative inline-flex items-center gap-2 rounded-full border border-[#C6A85A]/50 bg-[#C6A85A]/15 hover:bg-[#C6A85A]/25 text-[#F5F2EB] px-5 py-2.5 text-[9px] font-black uppercase tracking-[0.2em] overflow-hidden shadow-[0_0_20px_rgba(198,168,90,0.25)] hover:shadow-[0_0_30px_rgba(198,168,90,0.45)] transition-all duration-300 hover:scale-[1.03] active:scale-[0.97]"
              aria-label="Partner as an institutional broker"
            >
              <span className="relative z-10 flex items-center gap-2">
                Partner as a Broker
                <ArrowRight className="h-3 w-3 text-[#C6A85A] group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          </div>

          {/* Mobile controls */}
          <div className="md:hidden flex items-center gap-2">
            {!user && (
              <button
                type="button"
                onClick={() => { setAuthModalMode("signin"); setAuthModalOpen(true); }}
                className="rounded-xl bg-white/10 border border-white/10 px-3.5 py-2 text-[10px] font-black text-white uppercase tracking-widest hover:bg-white/20 transition-all cursor-pointer"
              >
                Sign In
              </button>
            )}
            {/* Mobile Cart Icon */}
            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 text-white/50 hover:text-white transition-all bg-white/[0.04] border border-white/10 rounded-xl hover:bg-white/[0.08]"
              aria-label="View Cart"
            >
              <ShoppingBag className="h-5 w-5" />
              {items.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-[8px] font-bold text-black border border-[#040608]">
                  {items.length}
                </span>
              )}
            </button>
            {user && (
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Link to="/admin" className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400 active:scale-90 transition-transform shrink-0">
                    <Settings className="h-4.5 w-4.5" />
                  </Link>
                )}
                <Link to="/dashboard" className="p-2.5 bg-white/5 border border-white/10 rounded-xl text-white active:scale-90 transition-transform shrink-0">
                  <LayoutDashboard className="h-4.5 w-4.5" />
                </Link>
              </div>
            )}
            <button
              type="button"
              onClick={() => setIsOpen((o) => !o)}
              className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-white/50 hover:text-white hover:bg-white/[0.08] transition-all active:scale-90 shrink-0"
              aria-label="Toggle menu"
              aria-expanded={isOpen}
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </motion.nav>

      {/* Trust Badge Strip — visible below nav pill on scroll, always readable */}
      <div
        className={cn(
          "fixed inset-x-0 z-40 flex justify-center transition-all duration-500",
          scrolled ? "top-[3.75rem]" : "top-[4.25rem]"
        )}
        aria-label="Trust indicators"
      >
        <div
          className={cn(
            "mx-auto flex w-auto items-center gap-4 rounded-full border px-4 py-1 transition-all duration-500",
            scrolled
              ? "border-[var(--ifx-border)] bg-[rgba(5,11,18,0.7)] backdrop-blur-xl opacity-100"
              : "border-transparent bg-transparent opacity-0 pointer-events-none"
          )}
        >
          {[
            "Est. 2018",
            "Non-Custodial",
            "\u003c1.2ms Bridge",
            "Equinix NY4",
          ].map((badge, i) => (
            <span key={badge} className="flex items-center gap-1.5 text-[7px] font-black uppercase tracking-[0.2em] text-white/40">
              {i > 0 && <span className="h-2.5 w-px bg-white/10" />}
              <span className="h-1 w-1 rounded-full bg-emerald-500/60" />
              {badge}
            </span>
          ))}
        </div>
      </div>

      {/* Mobile fullscreen menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            animate={{ opacity: 1, clipPath: "inset(0 0 0% 0)" }}
            exit={{ opacity: 0, clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[60] flex flex-col bg-[#03050C]/98 backdrop-blur-3xl md:hidden overflow-y-auto pt-28 px-6 pb-12"
          >
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="absolute top-6 right-6 w-12 h-12 flex items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-white/50 hover:text-white active:scale-90 transition-all"
              aria-label="Close menu"
            >
              <X className="h-6 w-6" />
            </button>

            <div className="flex flex-col gap-10 flex-1 mt-6">
              <div>
                <div className="mb-5 text-[10px] font-black uppercase tracking-[0.4em] text-[var(--ifx-brand-strong)]">Navigation</div>
                <div className="flex flex-col gap-5">
                  {navGroups.map((group, groupIndex) => (
                    <div key={group.label} className="space-y-2">
                      <div className="px-1 text-[9px] font-black uppercase tracking-[0.28em] text-[var(--ifx-text-muted)]">{group.label}</div>
                      <div className="space-y-2">
                        {group.links.map((link, index) => (
                          <motion.div
                            key={`${group.label}-${link.path}`}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: (groupIndex + index) * 0.04, duration: 0.35 }}
                          >
                            <Link
                              to={link.path}
                              onClick={() => setIsOpen(false)}
                              className={cn(
                                "flex items-center gap-4 rounded-[1.125rem] border px-4 py-3.5 transition-all duration-300",
                                location.pathname === link.path
                                  ? "border-[var(--ifx-border-strong)] bg-[rgba(0,163,255,0.08)] text-[var(--ifx-brand-strong)]"
                                  : "border-[var(--ifx-border)] bg-[rgba(255,255,255,0.02)] text-[var(--ifx-text-soft)] hover:border-[var(--ifx-border-strong)] hover:text-white"
                              )}
                            >
                              <link.icon className="h-4 w-4 shrink-0" aria-hidden />
                              <span className="text-sm font-bold tracking-tight">{link.name}</span>
                            </Link>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 mb-5">Account</div>
                {user ? (
                  <div className="flex flex-col gap-3">
                    <Link
                      to="/dashboard"
                      onClick={() => setIsOpen(false)}
                      className="flex items-center gap-4 rounded-[1.25rem] border border-white/[0.05] bg-white/[0.02] px-5 py-3.5 text-white/60 hover:text-white"
                    >
                      <LayoutDashboard className="h-5 w-5" />
                      <span className="text-base font-bold">Dashboard</span>
                    </Link>
                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setIsOpen(false)}
                        className="flex items-center gap-4 rounded-[1.25rem] border border-blue-500/20 bg-blue-500/10 px-5 py-3.5 text-blue-400"
                      >
                        <Settings className="h-5 w-5" />
                        <span className="text-base font-bold">Admin Terminal</span>
                      </Link>
                    )}
                    <button
                      onClick={() => { logout(); setIsOpen(false); }}
                      className="flex items-center gap-4 rounded-[1.25rem] border border-red-500/10 bg-red-500/5 px-5 py-3.5 text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <LogOut className="h-5 w-5" />
                      <span className="text-base font-bold">Sign Out</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={() => { setAuthModalMode("signin"); setAuthModalOpen(true); setIsOpen(false); }}
                      className="flex items-center justify-center gap-3 rounded-[1.25rem] border border-white/20 bg-white/[0.04] px-5 py-4 text-xs font-black uppercase tracking-[0.2em] text-white cursor-pointer"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAuthModalMode("signup"); setAuthModalOpen(true); setIsOpen(false); }}
                      className="flex items-center justify-center gap-3 rounded-[1.25rem] bg-[#D4AF37] px-5 py-4 text-xs font-black uppercase tracking-[0.2em] text-[#06080D] shadow-[0_15px_40px_rgba(212,175,55,0.3)] cursor-pointer"
                    >
                      Create Free Account <ArrowRight className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

          </motion.div>
        )}
      </AnimatePresence>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultMode={authModalMode}
      />
    </>
  );
};
