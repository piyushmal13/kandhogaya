import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { containerVariants, itemVariants } from "@/lib/motion";
import { supabase } from "@/lib/supabase";

// ── Animated counter hook ─────────────────────────────────────────────────────
function useAnimatedCounter(target: number, duration = 1800) {
  const [count, setCount] = useState(0);
  const frameRef = useRef<number>(0);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    startRef.current = null;
    const animate = (timestamp: number) => {
      if (!startRef.current) startRef.current = timestamp;
      const elapsed = timestamp - startRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setCount(Math.floor(eased * target));
      if (progress < 1) frameRef.current = requestAnimationFrame(animate);
      else setCount(target);
    };
    frameRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameRef.current);
  }, [target, duration]);

  return count;
}

// ── Trust stat types ──────────────────────────────────────────────────────────
interface TrustStat {
  prefix?: string;
  value: number;
  suffix: string;
  label: string;
}

const TRUST_STATS: TrustStat[] = [
  { value: 150, suffix: "+", label: "Macro Datasets" },
  { prefix: "<", value: 1, suffix: ".2ms", label: "Bridge Latency" },
  { value: 8, suffix: "+ Yrs", label: "Est. 2018 Desk" },
  { value: 100, suffix: "%", label: "Non-Custodial" },
];

const StatCounter: React.FC<{ stat: TrustStat; inView: boolean }> = ({ stat, inView }) => {
  const count = useAnimatedCounter(inView ? stat.value : 0, 1800);
  return (
    <div className="flex flex-col items-center gap-1 text-center px-6">
      <div className="font-mono text-2xl sm:text-3xl font-black text-[var(--ifx-brand)] tabular-nums tracking-tight leading-none">
        {stat.prefix ?? ""}{count}{stat.suffix}
      </div>
      <div className="mt-1 text-[8px] font-black uppercase tracking-[0.35em] text-[var(--ifx-text-muted)]">
        {stat.label}
      </div>
    </div>
  );
};

// ── Partner backup data ───────────────────────────────────────────────────────
const INTEGRATION_PARTNERS_BACKUP = [
  { name: "MetaTrader 5", logo_url: "/metatrader5.svg" },
  { name: "MetaTrader 4", logo_url: "/metatrader4.svg" },
  { name: "TradingView", logo_url: "/tradingview.svg" },
  { name: "cTrader", logo_url: "/ctrader.png" },
  { name: "Binance", logo_url: "/binance.svg" },
];

const DATA_SOURCES = [
  "Federal Reserve System",
  "European Central Bank",
  "U.S. Bureau of Labor Statistics",
  "ForexLive Realtime Feed",
  "Office for National Statistics",
  "Statistics Bureau of Japan",
];

export const BrandAuthority = () => {
  const [partners, setPartners] = useState<any[]>(INTEGRATION_PARTNERS_BACKUP);
  const [statsInView, setStatsInView] = useState(false);
  const statsRef = useRef<HTMLDivElement>(null);

  // Intersection Observer to trigger counter animation
  useEffect(() => {
    const el = statsRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setStatsInView(true); },
      { threshold: 0.3 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const fetchPartners = async () => {
      try {
        const { data, error } = await supabase
          .from("banners")
          .select("id, title, image_url, description")
          .eq("placement", "partner")
          .eq("is_active", true)
          .order("priority", { ascending: true });

        if (error) throw error;
        if (data && data.length > 0) {
          const mapped = data.map((item) => ({
            name: item.title,
            logo_url: item.image_url,
          }));
          setPartners(mapped);
        }
      } catch {
        // Silently fall back to backup data
      }
    };
    fetchPartners();
  }, []);

  return (
    <section className="py-16 md:py-24 bg-[#020305] relative overflow-hidden border-y border-white/[0.03]">
      {/* Premium Ambient Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.015)_0%,transparent_100%)] pointer-events-none" />

      <div className="container mx-auto px-6 relative z-10">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="flex flex-col gap-14 md:gap-20"
        >
          {/* ── A4: Trust Authority Stats Strip ─────────────────────────── */}
          <motion.div
            variants={itemVariants}
            ref={statsRef}
            className="flex flex-col items-center gap-8"
          >
            <div className="text-center space-y-1">
              <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.45em] text-[var(--ifx-brand)]/70">
                Platform Infrastructure
              </p>
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.2em] text-white/50">
                Institutional-Grade by the Numbers
              </p>
            </div>

            <div className="flex flex-wrap justify-center items-center divide-x divide-white/[0.06]">
              {TRUST_STATS.map((stat) => (
                <StatCounter key={stat.label} stat={stat} inView={statsInView} />
              ))}
            </div>

            {/* Equinix badge */}
            <div className="flex items-center gap-2 rounded-full border border-[var(--ifx-border)] bg-white/[0.02] px-4 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[8px] font-black uppercase tracking-[0.3em] text-white/35">
                Equinix NY4 Co-Located · Sub-millisecond Routing
              </span>
            </div>
          </motion.div>

          {/* ── Partner Logos ─────────────────────────────────────────────── */}
          <div className="flex flex-col items-center justify-center space-y-10 sm:space-y-14">
            <motion.div variants={itemVariants} className="text-center space-y-2">
              <h3 className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.5em] text-emerald-500/80">
                Seamless Infrastructure
              </h3>
              <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.25em] text-white">
                Institutional Integration Partners
              </p>
            </motion.div>

            <motion.div
              variants={itemVariants}
              className="w-full max-w-5xl mx-auto flex flex-wrap justify-center items-center gap-6 sm:gap-10 md:gap-12"
            >
              {partners.map((partner) => (
                <div
                  key={partner.name}
                  className="group relative flex flex-col items-center gap-2 transition-all duration-500 ease-out"
                >
                  <div className="w-24 h-12 sm:w-32 sm:h-16 flex items-center justify-center relative">
                    <img
                      src={partner.logo_url}
                      alt={partner.name}
                      draggable={false}
                      loading="lazy"
                      className="max-w-full max-h-full object-contain drop-shadow-md"
                    />
                  </div>
                </div>
              ))}
            </motion.div>
          </div>

          {/* ── Data Source Marquee ───────────────────────────────────────── */}
          <motion.div variants={itemVariants} className="relative mt-4 pt-12 border-t border-white/[0.03]">
            <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-[#020305] to-transparent z-10 pointer-events-none" />
            <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-[#020305] to-transparent z-10 pointer-events-none" />

            <div className="flex overflow-hidden whitespace-nowrap">
              <div className="animate-ticker flex gap-16 sm:gap-32 py-4">
                {[...DATA_SOURCES, ...DATA_SOURCES].map((source, i) => (
                  <span
                    key={i}
                    className="text-[10px] sm:text-xs font-black uppercase tracking-[0.4em] text-white/10 hover:text-white/30 transition-colors duration-500 cursor-default select-none"
                  >
                    {source}
                  </span>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
};
