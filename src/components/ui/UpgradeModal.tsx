import React from "react";
import { X, ShieldCheck, Zap, Award, LayoutGrid, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiredPlan?: 'pro' | 'elite';
  title?: string;
  description?: string;
}

/**
 * Institutional Upgrade Modal (Phase 3)
 * 
 * Conversion engine for elite surfaces (AlgoTerminal, Premium Webinars).
 * Provides a highly structural breakdown of platform entitlements.
 */

export const UpgradeModal = ({ isOpen, onClose, requiredPlan = 'pro', title, description }: UpgradeModalProps) => {
  if (!isOpen) return null;

  const features = [
    { icon: Zap, text: "Institutional Desk Briefings", sub: "Structured session plans and risk zones across Gold, FX, and indices." },
    { icon: LayoutGrid, text: "Custom Algo Engineering", sub: "Explore bespoke white-box MQL5, Python, and PineScript execution systems." },
    { icon: ShieldCheck, text: "Drawdown & Spread Guardrails", sub: "Non-Gaussian position sizing and hard daily stop limits." },
    { icon: Award, text: "Sunday Live Market Briefings", sub: "Live macro sessions and walk-forwards with the research desk." },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          onClick={onClose}
        />

        <motion.div
          role="dialog"
          aria-modal="true"
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="relative w-full max-w-xl bg-[#0D121D] border border-[#D4AF37]/30 rounded-[2.5rem] overflow-hidden shadow-[0_50px_100px_rgba(0,0,0,0.5)]"
        >
          {/* Top Banner */}
          <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#D4AF37] via-[#38BDF8] to-[#D4AF37]" />

          {/* Close Button */}
          <button 
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-6 right-6 w-10 h-10 rounded-full border border-white/15 flex items-center justify-center hover:bg-white/10 text-slate-300 transition-colors z-20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="p-10 md:p-14 text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] text-[10px] uppercase font-mono tracking-widest mb-6">
              Platform Entitlements
            </div>
            
            <h2 className="text-3xl md:text-5xl font-bold text-[#F8FAFC] mb-4 tracking-[-0.03em]">
              {title || `Unlock ${requiredPlan.toUpperCase()} Access`}
            </h2>
            <p className="text-base text-slate-300 mb-10 max-w-sm mx-auto">
              {description || "Upgrade your IFXTrades Tradebook and quantitative research workspace."}
            </p>

            <div className="grid gap-6 text-left mb-12">
              {features.map((f) => (
                <div key={f.text} className="flex gap-4 p-4 rounded-3xl hover:bg-white/5 transition-colors border border-white/10">
                  <div className="w-12 h-12 rounded-2xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] shrink-0">
                    <f.icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="text-[#F8FAFC] font-bold text-sm md:text-base mb-1">{f.text}</h4>
                    <p className="text-xs md:text-sm text-slate-300 leading-tight">{f.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            <Link 
              to="/pricing" 
              className="w-full py-4 bg-[#D4AF37] hover:bg-[#e5c452] text-[#06080D] font-bold rounded-full transition-all duration-300 flex items-center justify-center gap-2 shadow-[0_12px_30px_rgba(212,175,55,0.28)] text-base md:text-lg mb-4"
            >
              <span>Compare Plans &amp; Unlock</span>
              <ArrowRight className="w-5 h-5" />
            </Link>
            
            <p className="text-[10px] text-slate-400 font-mono tracking-widest uppercase">
              Transparent Monthly Terms · Non-Custodial Software
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
