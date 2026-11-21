import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  Zap,
  TrendingUp,
  Lock,
  Cpu,
  Globe2,
  Calendar,
  Sparkles,
  Award
} from "lucide-react";
import { motion } from "motion/react";

export const InstitutionalHero: React.FC = () => {
  const [imageLoaded, setImageLoaded] = useState(false);

  return (
    <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden bg-[#06080D] pt-8 pb-20 md:py-24">
      {/* Background Subtle Luxury Radial Lighting */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.06),transparent_70%)]" />
        <div className="absolute bottom-10 right-1/4 w-[600px] h-[450px] bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.04),transparent_70%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          
          {/* Left Column: Bold Authority & Dual Conversion Engine */}
          <div className="lg:col-span-7 space-y-8 text-center lg:text-left">
            
            {/* Eyebrow Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-pulse" />
              INSTITUTIONAL INFRASTRUCTURE • EST. 2018
            </div>

            {/* Headline */}
            <h1 className="text-3xl sm:text-5xl lg:text-[3.75rem] font-black text-[#F8FAFC] tracking-tight leading-[1.08] uppercase">
              The Global Institutional <br />
              <span className="italic font-serif text-[#D4AF37] lowercase text-3xl sm:text-5xl lg:text-[3.5rem] block mt-1">
                powerhouse for algorithmic forex networks.
              </span>
            </h1>

            {/* Subtitle / Value Prop */}
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
              Deploy battle-tested algorithmic execution with zero master-password risk, access real-time macro volatility telemetry, and scale high-volume broker corridors across 40+ countries. Non-custodial, prop-firm safe, and fully audited.
            </p>

            {/* Dual CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <Link
                to="/academy"
                id="hero-webinar-cta"
                className="w-full sm:w-auto px-7 py-4 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2.5 shadow-[0_0_25px_rgba(212,175,55,0.35)] hover:shadow-[0_0_35px_rgba(212,175,55,0.55)] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <span>Reserve Sunday Live Webinar (Free)</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                to="/academy#pass"
                id="hero-pass-cta"
                className="w-full sm:w-auto px-7 py-4 rounded-xl border border-white/15 bg-[#0D121D] hover:bg-white/[0.06] text-[#F8FAFC] font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <span>Get $10 Survival Manual &amp; App</span>
              </Link>
            </div>

            {/* Global Authority Trust Bar */}
            <div className="pt-8 border-t border-white/[0.08] flex flex-wrap items-center justify-center lg:justify-start gap-6 text-[10px] font-mono text-white/50 uppercase tracking-widest">
              <div className="flex items-center gap-2 text-[#CBD5E1]">
                <Globe2 className="w-4 h-4 text-[#D4AF37]" />
                <span>iFX EXPO Dubai &amp; Bangkok IB Summit</span>
              </div>
              <div className="hidden sm:inline text-white/20">•</div>
              <div className="flex items-center gap-2 text-[#CBD5E1]">
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <span>40+ Global Countries</span>
              </div>
              <div className="hidden sm:inline text-white/20">•</div>
              <div className="flex items-center gap-2 text-[#CBD5E1]">
                <Lock className="w-4 h-4 text-[#38BDF8]" />
                <span>Zero Password Custody</span>
              </div>
            </div>

          </div>

          {/* Right Column: Founder & Expo Authority Card + CHIMERA Telemetry Widget */}
          <div className="lg:col-span-5 relative">
            
            {/* Ambient Backlight */}
            <div className="absolute inset-0 bg-[#D4AF37]/10 blur-[80px] rounded-full pointer-events-none" />

            {/* Main Founder & Expo Authority Card */}
            <div className="relative rounded-3xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 shadow-2xl overflow-hidden group">
              
              {/* Photo Frame Container (Ready for real /images/founder-expo.jpg) */}
              <div className="relative w-full h-80 sm:h-96 rounded-2xl overflow-hidden bg-[#06080D] border border-white/10 flex items-center justify-center">
                <img
                  src="/images/founder-expo.jpg"
                  alt="IFXTrades Founder at iFX EXPO Dubai & Bangkok Summit"
                  className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  onLoad={() => setImageLoaded(true)}
                  onError={(e) => {
                    // Graceful fallback to sleek graphic badge when custom photo hasn't been dropped in yet
                    (e.target as HTMLElement).style.display = "none";
                  }}
                />

                {/* Sleek Visual Fallback Frame (Active until user drops real photo) */}
                <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0D121D] via-[#06080D] to-[#0D121D]">
                  <div className="w-16 h-16 rounded-2xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center mb-4 text-[#D4AF37] shadow-xl">
                    <Award className="w-8 h-8" />
                  </div>
                  <div className="text-[10px] font-mono font-bold tracking-[0.25em] text-[#D4AF37] uppercase mb-1">
                    Keynote &amp; IB Summit Delegate
                  </div>
                  <div className="text-xl font-black text-[#F8FAFC] uppercase tracking-wide">
                    iFX EXPO DUBAI &amp; BANGKOK
                  </div>
                  <p className="text-xs text-white/50 max-w-xs mt-2 leading-relaxed">
                    Bridging Tier-1 liquidity, quantitative algorithmic models, and master IB distribution corridors worldwide.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[9px] font-mono text-white/30 uppercase tracking-widest">
                    <Sparkles className="w-3 h-3 text-[#D4AF37]" />
                    Drop /images/founder-expo.jpg to replace
                  </span>
                </div>

                {/* Top Badge Overlay */}
                <div className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#06080D]/85 border border-[#D4AF37]/40 text-[#D4AF37] font-mono text-[9px] font-black uppercase tracking-wider backdrop-blur-md">
                  Active Delegate • 2018–2026
                </div>
              </div>

              {/* Floating Overlay: Live CHIMERA EA v2.0 Telemetry Widget */}
              <div className="mt-4 p-4 rounded-2xl border border-white/10 bg-[#06080D]/95 backdrop-blur-xl shadow-2xl space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 font-mono text-[10px]">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                    <span className="font-bold text-[#F8FAFC] uppercase tracking-wider">CHIMERA EA v2.0 // PROP SAFE MODE</span>
                  </div>
                  <span className="text-[#38BDF8] font-bold">NY4 MATCHING</span>
                </div>

                {/* Telemetry Metrics Grid */}
                <div className="grid grid-cols-3 gap-2 text-center font-mono">
                  <div className="p-2 rounded-xl bg-[#0D121D] border border-white/5">
                    <div className="text-lg font-black text-[#10B981] leading-none">78.4%</div>
                    <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Win Rate</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0D121D] border border-white/5">
                    <div className="text-lg font-black text-[#D4AF37] leading-none">&lt;4.2%</div>
                    <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Max DD</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0D121D] border border-white/5">
                    <div className="text-lg font-black text-[#38BDF8] leading-none">0.84ms</div>
                    <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Latency</div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[9px] font-mono text-white/50 pt-1">
                  <span className="flex items-center gap-1 text-[#CBD5E1]">
                    <Lock className="w-3 h-3 text-[#10B981]" /> Token Bridge Active (No Master Password)
                  </span>
                  <Link to="/algorithms" className="text-[#D4AF37] hover:underline font-bold">
                    Inspect Architecture →
                  </Link>
                </div>
              </div>

            </div>

          </div>

        </div>
      </div>
    </section>
  );
};
