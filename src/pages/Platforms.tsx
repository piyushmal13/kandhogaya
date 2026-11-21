import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import {
  Download,
  Monitor,
  Smartphone,
  Globe,
  Terminal,
  Code2,
  Server,
  Zap,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  Shield,
  Layers,
  Cpu
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { cn } from "../utils/cn";

type PlatformId = "mt5" | "console" | "tradingview" | "fix";

export const Platforms: React.FC = () => {
  const [activePlatform, setActivePlatform] = useState<PlatformId>("mt5");

  return (
    <>
      <PageMeta
        title="Institutional Trading Platforms — MT5, Bloomberg Console, FIX API | IFX Trades"
        description="Execute trades on MetaTrader 5, in-browser Bloomberg Command Console, TradingView Webhooks, or raw FIX 4.4/5.0 direct market access. Sub-millisecond latency."
        path="/platforms"
        keywords={[
          "IFX Trades platforms",
          "MT5 download institutional",
          "Bloomberg trading console",
          "FIX API forex broker",
          "TradingView MT5 webhook bridge",
          "Equinix NY4 trading platform",
          "MQL5 algorithmic trading"
        ]}
      />

      <div className="relative min-h-screen bg-[var(--ifx-bg)] text-[var(--ifx-text)] pb-24">
        {/* Ambient Top Glow */}
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[400px] bg-[radial-gradient(ellipse_at_top,rgba(0,163,255,0.12),transparent_70%)]" />

        {/* ── HEADER ── */}
        <section className="relative z-10 pt-10 pb-16 max-w-7xl mx-auto px-6 sm:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#00a3ff]/30 bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-[0.25em] mb-4">
            <Monitor className="w-3.5 h-3.5" /> High-Performance Execution Suite
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
            Execute Anywhere. <br />
            <span className="text-shimmer">Sub-Millisecond Multi-Device.</span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--ifx-text-muted)] max-w-2xl mx-auto mt-4 leading-relaxed">
            Trade on industry-benchmark MetaTrader 5, harness our proprietary Bloomberg Command Console directly in the browser, link TradingView alerts, or route orders via raw FIX 4.4 / 5.0 protocols.
          </p>
        </section>

        {/* ── PLATFORM SWITCHER TABS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-12">
          <div className="flex items-center justify-center">
            <div className="flex items-center gap-2 p-1.5 rounded-2xl border border-white/10 bg-[rgba(14,20,40,0.6)] backdrop-blur-xl overflow-x-auto scrollbar-none">
              {[
                { id: "mt5", label: "MetaTrader 5 (MT5)", icon: Monitor },
                { id: "console", label: "Bloomberg Command Console", icon: Terminal },
                { id: "tradingview", label: "TradingView Webhooks", icon: Globe },
                { id: "fix", label: "FIX Protocol & Python SDK", icon: Code2 }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActivePlatform(tab.id as PlatformId)}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all duration-200 cursor-pointer",
                    activePlatform === tab.id
                      ? "bg-[#00a3ff] text-white shadow-lg shadow-[#00a3ff]/25"
                      : "text-[var(--ifx-text-muted)] hover:text-white hover:bg-white/5"
                  )}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* ── ACTIVE PLATFORM SHOWCASE ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-20">
          <AnimatePresence mode="wait">
            {activePlatform === "mt5" && (
              <motion.div
                key="mt5"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3 }}
                className="rounded-3xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-2xl p-8 sm:p-12"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-7 space-y-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-wider">
                      Flagship Institutional Platform
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
                      MetaTrader 5 (MT5) Institutional
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] leading-relaxed">
                      The premier 64-bit multi-asset platform engineered for algorithmic execution, depth of market analysis, and high-frequency Expert Advisors (EAs). Fully synchronized with our Equinix NY4 matching engine.
                    </p>

                    <div className="grid grid-cols-2 gap-4 py-2 font-mono text-xs">
                      {[
                        "Level II Depth of Market (DOM)",
                        "21 Timeframes & 80+ Indicators",
                        "Multi-threaded MQL5 Strategy Tester",
                        "One-Click Ultra-Fast Execution",
                        "Automated Risk Stop / Limit Orders",
                        "VPS Co-location Ready"
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-2 text-white/80">
                          <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>

                    {/* Download buttons */}
                    <div className="pt-4 flex flex-wrap items-center gap-3">
                      <a
                        href="https://download.mql5.com/cdn/web/metaquotes.software.corp/mt5/mt5setup.exe"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-[#00a3ff]/20 transition-all hover:scale-105"
                      >
                        <Download className="w-4 h-4" /> Download Windows (PC)
                      </a>
                      <a
                        href="https://download.mql5.com/cdn/web/metaquotes.software.corp/mt5/MetaTrader5.pkg.zip"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-black uppercase tracking-wider transition-all"
                      >
                        <Download className="w-4 h-4" /> Download macOS
                      </a>
                      <Link
                        to="/contact"
                        className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-black uppercase tracking-wider transition-all"
                      >
                        <Globe className="w-4 h-4 text-[#63e6ff]" /> Launch WebTrader
                      </Link>
                    </div>
                  </div>

                  {/* Visual Mockup Card */}
                  <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-white/10 bg-[#050b14] p-6 shadow-2xl relative overflow-hidden font-mono">
                      <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4 text-[10px] text-white/50">
                        <span className="font-bold text-[#00a3ff]">MT5 // EQUINIX NY4 SERVER</span>
                        <span className="text-emerald-400">LATENCY: 0.82ms</span>
                      </div>
                      <div className="space-y-3 text-xs">
                        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 flex justify-between">
                          <span className="text-white/60">Server</span>
                          <span className="font-bold text-white">IFXTrades-Live</span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 flex justify-between">
                          <span className="text-white/60">Order Fill Protocol</span>
                          <span className="font-bold text-white">Market Execution (100% STP)</span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 flex justify-between">
                          <span className="text-white/60">MQL5 Cloud Backtesting</span>
                          <span className="font-bold text-emerald-400">Supported</span>
                        </div>
                        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 flex justify-between">
                          <span className="text-white/60">Supported OS</span>
                          <span className="font-bold text-white">Windows, Mac, iOS, Android</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activePlatform === "console" && (
              <motion.div
                key="console"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3 }}
                className="rounded-3xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-2xl p-8 sm:p-12"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-7 space-y-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-wider">
                      Browser-Native Innovation
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
                      Bloomberg Command Console
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] leading-relaxed">
                      Our proprietary keyboard-driven terminal built directly into the web platform. Instantly scan macro drivers, check realtime tick spreads, inspect economic releases, and review systematic strategies without installing software.
                    </p>

                    <div className="grid grid-cols-2 gap-4 py-2 font-mono text-xs">
                      {[
                        "Global Shortcut: Ctrl + K or `~`",
                        "Live Macro Intelligence Telemetry",
                        "Real-time Twelve Data Ticker Integration",
                        "Zero Software Installation Required",
                        "Algorithmic Risk Telemetry Monitor",
                        "Direct Quick Order Intake Form"
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-2 text-white/80">
                          <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 flex items-center gap-4">
                      <button
                        onClick={() => {
                          const event = new KeyboardEvent("keydown", { key: "k", ctrlKey: true });
                          window.dispatchEvent(event);
                        }}
                        className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-[#00a3ff]/20 transition-all hover:scale-105 cursor-pointer"
                      >
                        <Terminal className="w-4 h-4" /> Launch Command Console (Ctrl+K)
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-white/10 bg-[#02050a] p-6 shadow-2xl font-mono text-xs text-white/80 space-y-3">
                      <div className="text-[10px] text-white/40 border-b border-white/10 pb-2 flex justify-between">
                        <span>IFX COMMAND PROMPT v2.4</span>
                        <span className="text-[#00a3ff]">ONLINE</span>
                      </div>
                      <p className="text-emerald-400">&gt; MACRO_SCAN --top-driver</p>
                      <p className="text-white/60">Target: FOMC Policy Rate Path // Score: 8.8 High Risk</p>
                      <p className="text-emerald-400">&gt; SPREAD_TELEMETRY --asset XAUUSD</p>
                      <p className="text-white/60">Bid: 2736.48 // Ask: 2736.60 // Spread: 0.12 pts</p>
                      <p className="text-emerald-400">&gt; NY4_CROSSCONNECT --ping</p>
                      <p className="text-white/60">Direct Round-Trip: 0.81ms (Secaucus NJ)</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activePlatform === "tradingview" && (
              <motion.div
                key="tradingview"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3 }}
                className="rounded-3xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-2xl p-8 sm:p-12"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-7 space-y-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-wider">
                      Visual Chart Trading & Webhooks
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
                      TradingView Webhook Integration
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] leading-relaxed">
                      Chart on TradingView with custom Pine Script indicators and automate trade execution directly to your MT5 account via high-speed, secure webhooks. Zero manual intervention required.
                    </p>

                    <div className="grid grid-cols-2 gap-4 py-2 font-mono text-xs">
                      {[
                        "Execute Alerts Directly on MT5",
                        "Sub-Second Webhook Processing",
                        "Automated Position Sizing & SL/TP",
                        "Full Pine Script Strategy Support",
                        "Secure HMAC Webhook Signatures",
                        "Visual Trade Execution Logging"
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-2 text-white/80">
                          <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4">
                      <Link
                        to="/solutions/bridge"
                        className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-[#00a3ff]/20 transition-all hover:scale-105"
                      >
                        Explore MT4/MT5 Bridge <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-white/10 bg-[#050b14] p-6 shadow-2xl font-mono text-xs space-y-3">
                      <div className="text-[10px] text-white/40 border-b border-white/10 pb-2">
                        WEBHOOK PAYLOAD SPECIFICATION
                      </div>
                      <pre className="text-white/70 bg-black/40 p-4 rounded-xl overflow-x-auto text-[11px] leading-relaxed">
{`{
  "action": "BUY",
  "symbol": "EURUSD",
  "volume": 1.00,
  "sl": 1.08100,
  "tp": 1.09200,
  "magic": 884102,
  "key": "ifx_sec_..."
}`}
                      </pre>
                      <div className="text-[10px] text-emerald-400">
                        ✔ Validated by MT5 Bridge Gateway
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activePlatform === "fix" && (
              <motion.div
                key="fix"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.3 }}
                className="rounded-3xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-2xl p-8 sm:p-12"
              >
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                  <div className="lg:col-span-7 space-y-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-wider">
                      Direct Market Access (DMA)
                    </div>
                    <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
                      FIX 4.4 / 5.0 Protocol & Python SDK
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] leading-relaxed">
                      For proprietary trading desks, family offices, and quantitative engineering teams. Tap directly into our Equinix NY4 matching engine via standardized FIX protocol or our open Python SDK.
                    </p>

                    <div className="grid grid-cols-2 gap-4 py-2 font-mono text-xs">
                      {[
                        "Sub-Millisecond Direct TCP Sockets",
                        "FIX 4.4 and 5.0 Protocols Supported",
                        "Python, C++, and Go Client SDKs",
                        "Dedicated Server Ports in NY4 & LD4",
                        "Real-time Level II Market Data Feeds",
                        "Full Historical Tick Data Access"
                      ].map((item, i) => (
                        <div key={i} className="flex items-center gap-2 text-white/80">
                          <CheckCircle2 className="w-4 h-4 text-[#00a3ff] shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-4 flex items-center gap-4">
                      <Link
                        to="/solutions/custom"
                        className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-wider shadow-lg shadow-[#00a3ff]/20 transition-all hover:scale-105"
                      >
                        Request API Credentials <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    <div className="rounded-2xl border border-white/10 bg-[#050b14] p-6 shadow-2xl font-mono text-xs space-y-3">
                      <div className="text-[10px] text-white/40 border-b border-white/10 pb-2">
                        PYTHON QUANT SDK EXAMPLE
                      </div>
                      <pre className="text-cyan-400 bg-black/40 p-4 rounded-xl overflow-x-auto text-[11px] leading-relaxed">
{`from ifx_quant import FIXClient

client = FIXClient(
    account="IFX-PRIME-88",
    datacenter="EQUINIX_NY4"
)

order = client.submit_limit_order(
    symbol="XAUUSD",
    side="BUY",
    lots=2.5,
    price=2736.50
)
print("Order Filled:", order.id)`}
                      </pre>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* ── CO-LOCATION & EQUINIX NY4 ARCHITECTURE ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-20">
          <div className="rounded-3xl border border-white/10 bg-[rgba(10,16,28,0.6)] backdrop-blur-2xl p-8 sm:p-12 text-center">
            <div className="max-w-2xl mx-auto mb-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-[#00a3ff]/30 bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-wider mb-2">
                <Server className="w-3.5 h-3.5" /> Physical Infrastructure
              </div>
              <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
                Co-Located In The World’s Financial Centers
              </h3>
              <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] mt-2">
                Our trading hardware is physically co-located within premier financial data centers, eliminating internet latency and packet jitter.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
              <div className="p-6 rounded-2xl border border-white/5 bg-white/[0.02]">
                <div className="text-xs font-mono text-[#00a3ff] mb-1">DATA CENTER 01</div>
                <div className="text-base font-bold text-white mb-2">Equinix NY4 (Secaucus, NJ)</div>
                <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed">
                  Primary execution engines, matching book, and direct fiber cross-connects to 16+ Tier-1 banking desks and non-bank liquidity providers.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-white/5 bg-white/[0.02]">
                <div className="text-xs font-mono text-[#63e6ff] mb-1">DATA CENTER 02</div>
                <div className="text-base font-bold text-white mb-2">Equinix LD4 (Slough, London)</div>
                <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed">
                  European liquidity routing center for EUR, GBP, and gold spot physical settlements with low transatlantic latency.
                </p>
              </div>

              <div className="p-6 rounded-2xl border border-white/5 bg-white/[0.02]">
                <div className="text-xs font-mono text-emerald-400 mb-1">DATA CENTER 03</div>
                <div className="text-base font-bold text-white mb-2">Equinix TY3 (Tokyo, Japan)</div>
                <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed">
                  Asia-Pacific gateway ensuring lightning-quick order fills during Asian trading hours for JPY, AUD, and NZD currency pairs.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── CALL TO ACTION ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 text-center">
          <div className="p-8 sm:p-12 rounded-3xl border border-[#00a3ff]/30 bg-gradient-to-r from-[#030914] via-[#051426] to-[#030914]">
            <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white mb-3">
              Deploy Your Trading Strategy Now
            </h3>
            <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] max-w-xl mx-auto mb-6">
              Deploy our compiled MQL5 algorithms on your preferred broker, or connect via our low-latency execution bridge.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to="/marketplace"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-widest transition-all shadow-xl shadow-[#00a3ff]/30 hover:scale-105"
              >
                Explore Execution Partners
              </Link>
              <Link
                to="/solutions/custom"
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-black uppercase tracking-widest transition-all"
              >
                Request Custom Solution
              </Link>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Platforms;
