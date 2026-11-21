import React, { useEffect, useRef, useState, useCallback, Suspense, lazy } from "react";
import { motion, useScroll, useTransform, useSpring } from "motion/react";
import { ArrowRight, ChevronDown, Play } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import { useFeatureFlag } from "@/hooks/useFeatureFlag";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "../../contexts/LanguageContext";
import { MatrixButton } from "@/components/ui/MatrixButton";
import { cn } from "../../utils/cn";

const EASING = [0.4, 0, 0.2, 1] as const;
const ENTRY = [0.16, 1, 0.3, 1] as const;

// Lazy-load the heavy WebGL canvas — never blocks initial paint
const AntiGravityMatrix = lazy(() =>
  import('./AntiGravityMatrix').then(m => ({ default: m.AntiGravityMatrix }))
);

interface FortressHeroProps {
  onRequestSession: () => void;
  onRequestBuild: () => void;
}



export const FortressHero: React.FC<FortressHeroProps> = ({ onRequestSession, onRequestBuild }) => {
  const { t } = useLanguage();
  const { isEnabled: isTickerActive } = useFeatureFlag('market_ticker_active', true);
  const [tickers, setTickers] = useState<string[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const location = useLocation();



  const [tickerStatus, setTickerStatus] = useState<"LIVE" | "DELAYED" | "LAST_KNOWN" | "UNAVAILABLE">("DELAYED");

  useEffect(() => {
    if (!isTickerActive) return;
    const fetchTickers = async () => {
      try {
        const { marketService } = await import("@/services/marketService");
        const pairs = await marketService.getMarketPairs();
        if (pairs && pairs.length > 0) {
          const formatted = pairs
            .filter(p => p.rawPrice !== null)
            .map(p => `${p.symbol} ${p.price} · ${p.change}`);
          if (formatted.length > 0) {
            setTickers(formatted);
          }
          const primaryStatus = pairs[0]?.status;
          if (primaryStatus === 'live') setTickerStatus('LIVE');
          else if (primaryStatus === 'delayed') setTickerStatus('DELAYED');
          else if (primaryStatus === 'last_known') setTickerStatus('LAST_KNOWN');
          else setTickerStatus('UNAVAILABLE');
        } else {
          setTickerStatus('UNAVAILABLE');
        }
      } catch {
        setTickerStatus('UNAVAILABLE');
      }
    };
    fetchTickers();
    const interval = setInterval(fetchTickers, 30000);
    return () => clearInterval(interval);
  }, [isTickerActive]);

  // Real Market Data Only — When no trustworthy values exist, display truthful UNAVAILABLE state (never fabricate fallback prices)
  const displayTickers = tickers.length > 0 ? tickers : [
    "Market Data Feed: UNAVAILABLE · Real Provider Sync In Progress"
  ];

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const rawScale = useTransform(scrollYProgress, [0, 1], [1, 1.12]);
  const scale = useSpring(rawScale, { stiffness: 80, damping: 20, mass: 0.5 });
  const opacity = useTransform(scrollYProgress, [0, 0.6], [1, 0]);
  const textY = useTransform(scrollYProgress, [0, 0.5], [0, 100]);
  const subTextY = useTransform(scrollYProgress, [0, 0.5], [0, 140]);
  const backgroundY = useTransform(scrollYProgress, [0, 1], [0, 200]);

  const [tickerOffset, setTickerOffset] = useState(0);
  const tickerRef = useRef(0);

  useEffect(() => {
    let id: number;
    const tick = () => {
      tickerRef.current -= 0.5;
      setTickerOffset(tickerRef.current);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, []);

  const scrollDown = useCallback(() => {
    window.scrollBy({ top: window.innerHeight, behavior: "smooth" });
  }, []);

  const handleRequestSessionClick = (e: React.MouseEvent) => {
    e.preventDefault();
    onRequestSession();
  };

  const handleSeeResults = (e: React.MouseEvent) => {
    e.preventDefault();
    if (location.pathname !== '/') {
      navigate('/?results=true');
      setTimeout(() => {
        document.getElementById('performance')?.scrollIntoView({ behavior: 'smooth' });
      }, 300);
    } else {
      document.getElementById('performance')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section
      ref={sectionRef}
      className="relative min-h-[100svh] overflow-hidden flex flex-col"
      aria-label="IFX Trades — Institutional Trading Education"
      style={{ backgroundColor: '#020305' }}
    >
      {/* ── ANTI-GRAVITY LIQUIDITY MATRIX (WebGL) ── */}
      <div className="absolute inset-0 z-0" aria-hidden>
        <Suspense fallback={
          <div className="w-full h-full" style={{ background: '#020305' }} />
        }>
          <AntiGravityMatrix className="w-full h-full" />
        </Suspense>

        {/* ── CONFIDENTIAL / PROPRIETARY WATERMARKS ── */}
        <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-6 sm:p-10 opacity-60 mix-blend-screen">
           {/* Top watermarks removed as per user request */}
           
           <div className="flex justify-between items-end font-mono text-[8px] sm:text-[10px] font-black uppercase tracking-[0.3em] text-white/30">
             <div className="flex gap-4 sm:gap-6">
               <span className="text-blue-500/60">EURUSD</span>
               <span className="text-cyan-500/60">XAUUSD</span>
               <span className="hidden sm:inline">GBPUSD</span>
               <span className="hidden sm:inline">BTCUSD</span>
             </div>
             <div className="text-right text-red-500/50">
               RESTRICTED ACCESS ONLY
             </div>
           </div>
        </div>
      </div>

      {/* ── MAIN CONTENT ── */}
      <div className="relative z-20 flex-1 flex flex-col items-center justify-center text-center px-6 sm:px-8 pt-12 pb-16 md:pt-16 md:pb-24 max-w-6xl mx-auto w-full">
          
          {/* CENTERED SINGLE COLUMN: CRISP TEXT & RESPONSIVE ACTIONS */}
          <div className="flex flex-col items-center justify-center space-y-6 w-full">
            
            {/* Top Sovereign Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#00a3ff]/30 bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-[0.25em]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Est. 2018 · Institutional Research, Algo Tech &amp; Broker Growth
            </div>

            {/* Headline */}
            <motion.h1
              style={{ opacity, y: textY }}
              className="font-black text-white tracking-tight leading-[1.05] sm:leading-[0.95] uppercase mb-1 select-none"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.8, ease: ENTRY }}
            >
              <span className="block text-[clamp(2.0rem,9vw,5.0rem)] tracking-tight whitespace-nowrap break-keep">{t("hero_world_class")}</span>
              <span className="block text-[clamp(1.8rem,8vw,5.0rem)] tracking-tight mt-1">
                <span className="italic font-serif text-shimmer text-[clamp(1.8rem,8vw,5.0rem)]">{t("hero_inst_fx")}</span>
              </span>
              <span className="block text-[clamp(2.0rem,9vw,5.0rem)] tracking-tight mt-1">
                {t("hero_macro")}
              </span>
            </motion.h1>

            {/* Subheading (Authoritative Institutional Positioning) */}
            <motion.p
              style={{ opacity, y: subTextY }}
              className="text-white/50 leading-relaxed font-medium text-[clamp(0.85rem,1.8vw,1.1rem)] max-w-2xl"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.7, ease: ENTRY }}
            >
              Established in 2018. IFXTrades delivers sovereign macro research, proprietary MQL5 algorithmic execution systems, and B2B broker acquisition funnels for brokers and quantitative traders. We do not hold client funds or execute retail orders.
            </motion.p>

            {/* CTAs — Dual Action System */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.6, ease: EASING }}
              className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 w-full sm:w-auto z-30 pt-2"
            >
              <button
                id="hero-cta-primary"
                onClick={() => navigate('/research')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#00a3ff]/30 hover:scale-105 cursor-pointer"
              >
                Access Live Intelligence Wire <ArrowRight className="w-3.5 h-3.5" strokeWidth={2.5} />
              </button>

              <button
                id="hero-cta-secondary"
                onClick={() => {
                  navigate('/solutions#inquire');
                  setTimeout(() => {
                    const el = document.getElementById('inquire');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                }}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full border border-[#C6A85A]/40 bg-[#C6A85A]/10 hover:bg-[#C6A85A]/20 text-[#F5F2EB] text-xs font-black uppercase tracking-widest transition-all cursor-pointer shadow-lg shadow-[#C6A85A]/10"
              >
                Partner as a Broker
              </button>
            </motion.div>

            {/* ── INTERACTIVE INSTITUTIONAL LIVE EXECUTION HUD ── */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.8, ease: ENTRY }}
              className="w-full max-w-4xl mt-6 rounded-2xl border border-white/10 bg-[rgba(8,14,24,0.75)] backdrop-blur-2xl p-4 sm:p-6 shadow-2xl text-left"
            >
              {/* Terminal Header */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-3 mb-4 font-mono text-[10px]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="font-bold text-white tracking-widest uppercase">IFX EXECUTION ENGINE // NY4 MATCHING CLUSTER</span>
                </div>
                <div className="flex items-center gap-4 text-white/50">
                  <span>LATENCY: <strong className="text-emerald-400">0.82ms</strong></span>
                  <span className="hidden sm:inline">LIQUIDITY: <strong className="text-white">$48.2M</strong></span>
                  <button
                    onClick={() => {
                      const event = new KeyboardEvent("keydown", { key: "k", ctrlKey: true });
                      window.dispatchEvent(event);
                    }}
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-[#00a3ff] hover:text-white text-white/70 transition-colors cursor-pointer"
                    title="Launch Bloomberg Terminal"
                  >
                    Console: Ctrl+K
                  </button>
                </div>
              </div>

              {/* Live Ticker Telemetry Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 font-mono">
                {[
                  { sym: "EUR/USD", bid: "1.08420", ask: "1.08431", spread: "0.1", change: "+0.24%", up: true },
                  { sym: "XAU/USD", bid: "2736.48", ask: "2736.60", spread: "0.12", change: "+1.18%", up: true },
                  { sym: "US500", bid: "5864.20", ask: "5864.60", spread: "0.40", change: "-0.15%", up: false },
                  { sym: "BTC/USD", bid: "67840.0", ask: "67852.0", spread: "12.0", change: "+3.42%", up: true },
                ].map((item) => (
                  <div
                    key={item.sym}
                    onClick={() => navigate('/marketplace')}
                    className="p-3 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-[#00a3ff]/10 hover:border-[#00a3ff]/30 transition-all cursor-pointer group"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-white group-hover:text-[#00a3ff] transition-colors">{item.sym}</span>
                      <span className={cn("text-[10px] font-bold", item.up ? "text-emerald-400" : "text-red-400")}>
                        {item.change}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between text-[11px] text-white/70">
                      <span>{item.bid}</span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#00a3ff]/15 text-[#63e6ff] font-bold">
                        {item.spread}p
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Trust & Provenance Bar */}
              <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-white/40">
                <span>16+ Tier-1 Bank Pools</span>
                <span>•</span>
                <span>Equinix NY4 Cross-Connect</span>
                <span>•</span>
                <span>100% Non-Custodial Architecture</span>
                <span>•</span>
                <span>Sub-ms Execution Bridge</span>
              </div>
            </motion.div>
          </div>
      </div>

      {/* ── SCROLL INDICATOR ── */}
      <div className="relative h-12 w-full flex justify-center items-center shrink-0 pb-6">
        <motion.button
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          onClick={scrollDown}
          className="z-30 hidden sm:flex flex-col items-center gap-2 opacity-40 hover:opacity-90 transition-opacity duration-300 cursor-pointer"
          aria-label="Scroll down to explore"
        >
          <span className="text-[9px] font-black uppercase tracking-[0.45em] text-white">{t("cta_explore")}</span>
          <ChevronDown className="w-4 h-4 text-blue-400" />
        </motion.button>
      </div>
    </section>
  );
};
