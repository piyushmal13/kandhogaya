import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ShieldCheck,
  Lock,
  Globe2,
  Cpu,
  Activity,
  Zap,
  Radio
} from "lucide-react";
import { motion } from "motion/react";

// ─── Telemetry Ticker (live-feel counter animation) ───────────────────────────
function useTicker(base: number, variance: number, intervalMs: number) {
  const [val, setVal] = useState(base);
  useEffect(() => {
    const id = setInterval(() => {
      setVal(+(base + (Math.random() * variance - variance / 2)).toFixed(2));
    }, intervalMs);
    return () => clearInterval(id);
  }, [base, variance, intervalMs]);
  return val;
}

export const InstitutionalHero: React.FC = () => {
  const latency   = useTicker(11.4, 2.8, 1800);
  const winRate   = useTicker(78.4, 0.6, 3200);
  const drawdown  = useTicker(3.6, 0.3, 4100);

  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick(t => t + 1), 1000); return () => clearInterval(id); }, []);

  return (
    <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden bg-[#06080D] pt-8 pb-20 md:py-24">
      {/* Background Radial Grid */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.06),transparent_70%)]" />
        <div className="absolute bottom-10 right-1/4 w-[600px] h-[450px] bg-[radial-gradient(ellipse_at_center,rgba(56,189,248,0.04),transparent_70%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.015)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">

          {/* ── LEFT COLUMN ── */}
          <div className="lg:col-span-7 space-y-8 text-center lg:text-left">

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] animate-pulse" />
              INSTITUTIONAL INFRASTRUCTURE • EST. 2018
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.75rem] font-black text-[#F8FAFC] tracking-tight leading-[1.08] uppercase">
              The Global Institutional <br />
              <span className="italic font-serif text-[#D4AF37] lowercase text-3xl sm:text-5xl lg:text-[3.5rem] block mt-1">
                powerhouse for algorithmic forex networks.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
              Deploy battle-tested algorithmic execution with zero master-password risk, access real-time macro volatility telemetry, and scale high-volume broker corridors across 40+ countries. Non-custodial, prop-firm safe, and fully audited.
            </p>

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

            {/* Global Trust Bar */}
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

          {/* ── RIGHT COLUMN: INSTITUTIONAL OPERATIONS & TELEMETRY TERMINAL ── */}
          <div className="lg:col-span-5 relative">

            {/* Ambient Backlight */}
            <div className="absolute inset-0 bg-[#D4AF37]/10 blur-[80px] rounded-full pointer-events-none" />

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="relative rounded-3xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 shadow-2xl overflow-hidden"
            >
              {/* Terminal Header */}
              <div className="flex items-center justify-between mb-5 pb-3 border-b border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#10B981] animate-pulse" />
                  <span className="font-mono text-[10px] font-bold text-[#F8FAFC] uppercase tracking-widest">
                    IFX OPERATIONS MATRIX
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[9px] text-[#38BDF8] font-bold">
                  <Radio className="w-3 h-3" />
                  LIVE
                </div>
              </div>

              {/* Global Desk Footprint */}
              <div className="p-3 rounded-2xl bg-[#06080D] border border-[#D4AF37]/20 mb-3">
                <div className="flex items-center gap-2 mb-2">
                  <Globe2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span className="font-mono text-[9px] font-bold text-[#D4AF37] uppercase tracking-widest">
                    Global Desk Footprint
                  </span>
                </div>
                <div className="font-mono text-[11px] font-bold text-[#F8FAFC]">
                  Dubai • Bangkok • London • Singapore
                </div>
                <div className="font-mono text-[9px] text-white/40 mt-1">
                  IFXTrades Quantitative Systems | Est. 2018
                </div>
                <div className="mt-2 flex gap-1.5 flex-wrap">
                  {["iFX EXPO Dubai", "Bangkok IB Summit", "MENA Finance Forum", "SEA Capital Conf."].map(c => (
                    <span key={c} className="px-2 py-0.5 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/20 text-[#D4AF37] font-mono text-[8px] font-bold">
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              {/* Execution Engine Telemetry */}
              <div className="p-3 rounded-2xl bg-[#06080D] border border-[#10B981]/20 mb-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Activity className="w-3.5 h-3.5 text-[#10B981]" />
                    <span className="font-mono text-[9px] font-bold text-[#10B981] uppercase tracking-widest">
                      Automated Execution Engine · Prop-Safe Mode
                    </span>
                  </div>
                  <span className="font-mono text-[8px] text-white/40">NY4 MATCHING</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center font-mono">
                  <div className="p-2 rounded-xl bg-[#0D121D] border border-white/5">
                    <div className="text-base font-black text-[#10B981] leading-none tabular-nums">
                      {winRate.toFixed(1)}%
                    </div>
                    <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Win Rate</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0D121D] border border-white/5">
                    <div className="text-base font-black text-[#D4AF37] leading-none tabular-nums">
                      &lt;{drawdown.toFixed(1)}%
                    </div>
                    <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Max DD</div>
                  </div>
                  <div className="p-2 rounded-xl bg-[#0D121D] border border-white/5">
                    <div className="text-base font-black text-[#38BDF8] leading-none tabular-nums">
                      {latency.toFixed(1)}ms
                    </div>
                    <div className="text-[8px] uppercase tracking-wider text-white/40 mt-1">Latency</div>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2 text-[9px] font-mono text-[#D4AF37]">
                  <Zap className="w-3 h-3" />
                  <span>News Kill-Switch: <span className="text-[#10B981] font-bold">ARMED</span></span>
                </div>
              </div>

              {/* Zero-Custody Architecture */}
              <div className="p-3 rounded-2xl bg-[#06080D] border border-[#38BDF8]/20">
                <div className="flex items-center gap-2 mb-2">
                  <Lock className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span className="font-mono text-[9px] font-bold text-[#38BDF8] uppercase tracking-widest">
                    Zero-Custody Verification
                  </span>
                </div>
                <div className="font-mono text-[10px] text-[#F8FAFC] font-bold">
                  IFXTradesGateway.mq5
                </div>
                <div className="font-mono text-[8.5px] text-white/50 mt-0.5 leading-relaxed">
                  Local Named-Pipe IPC · Zero Master-Password Sharing<br/>
                  Encrypted token bridge — your MT5 credentials never leave your machine.
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <Cpu className="w-3 h-3 text-[#D4AF37]" />
                  <span className="font-mono text-[8.5px] text-white/40">Execution latency ≤12ms · Cross-connects Equinix NY4</span>
                </div>
              </div>

              {/* Footer CTA */}
              <div className="mt-4 flex items-center justify-between text-[9px] font-mono text-white/40">
                <span className="flex items-center gap-1 text-[#CBD5E1]">
                  <ShieldCheck className="w-3 h-3 text-[#10B981]" />
                  IFXTrades never holds client funds or broker passwords
                </span>
                <Link to="/algorithms" className="text-[#D4AF37] hover:underline font-bold">
                  Inspect →
                </Link>
              </div>
            </motion.div>
          </div>

        </div>
      </div>
    </section>
  );
};
