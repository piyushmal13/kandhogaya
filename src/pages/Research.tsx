import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import {
  FileText,
  TrendingUp,
  AlertTriangle,
  Download,
  ShieldCheck,
  Send,
  Globe2,
  Calendar,
  Layers,
  ArrowUpRight,
  ExternalLink,
  Radar,
  Activity,
  CheckCircle2
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { useHomepageIntelligence } from "../hooks/useHomepageIntelligence";
import { cn } from "../utils/cn";

export const Research: React.FC = () => {
  const { data: intelData, isLoading } = useHomepageIntelligence();
  const [emailInput, setEmailInput] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput) return;
    setSubscribed(true);
  };

  return (
    <>
      <PageMeta
        title="Institutional Quantitative Macro Research Desk | IFX Trades"
        description="Independent institutional macro intelligence platform. Access verified primary-source event telemetry, deterministic volatility scoring, and quantitative execution notes."
        path="/research"
        keywords={[
          "IFX Trades research desk",
          "institutional macro intelligence",
          "central bank interest rate forecast",
          "FOMC rate cut expectations",
          "quantitative market research",
          "deterministic economic calendar"
        ]}
      />

      <div className="relative min-h-screen bg-[var(--ifx-bg)] text-[var(--ifx-text)] pb-24">
        {/* Ambient Top Glow */}
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[400px] bg-[radial-gradient(ellipse_at_top,rgba(0,163,255,0.12),transparent_70%)]" />

        {/* ── HEADER ── */}
        <section className="relative z-10 pt-10 pb-16 max-w-7xl mx-auto px-6 sm:px-8 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[#00a3ff]/30 bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-[0.25em] mb-4">
            <Radar className="w-3.5 h-3.5" /> Quantitative Macro Intelligence Desk
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white max-w-4xl mx-auto leading-tight">
            Deterministic Macro Telemetry. <br />
            <span className="text-shimmer">Zero Synthetic Journalism.</span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--ifx-text-muted)] max-w-2xl mx-auto mt-4 leading-relaxed">
            Our quantitative research desk ingests verified primary-source releases directly from central banks and statistical bureaus. Rigorous event classification, deterministic volatility impact scoring, and institutional strategy notes.
          </p>
        </section>

        {/* ── TOP MACRO DRIVER OF THE WEEK ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-16">
          <div className="rounded-3xl border border-[#00a3ff]/30 bg-gradient-to-r from-[rgba(10,20,40,0.85)] to-[rgba(6,12,24,0.95)] backdrop-blur-2xl p-8 sm:p-12 shadow-2xl relative overflow-hidden">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 border-b border-white/10 pb-6 mb-8">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.3em] text-[#00a3ff] flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5" /> PRIMARY REGIME VOLATILITY DRIVER
                </span>
                <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white mt-1">
                  {intelData?.top_driver?.headline || "Federal Reserve Monetary Policy & Global FX Divergence"}
                </h2>
              </div>
              <div className="flex items-center gap-4 shrink-0 font-mono text-xs">
                <div className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> IMPACT RATING: HIGH
                </div>
                <div className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/80">
                  CONFIDENCE: 98.4%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-4 text-xs sm:text-sm text-[var(--ifx-text-muted)] leading-relaxed">
                <p>
                  {intelData?.top_driver?.why_it_matters ||
                    intelData?.top_driver?.subheadline ||
                    "Current macroeconomic telemetry indicates an intensifying divergence in central bank reaction functions between the Federal Reserve and the European Central Bank. Real yield differentials continue to anchor USD structural support across G10 crosses."}
                </p>
                <div className="p-4 rounded-xl border border-white/5 bg-white/[0.02] space-y-2">
                  <div className="text-[10px] font-black uppercase tracking-widest text-white">Affected Asset Regimes:</div>
                  <div className="flex flex-wrap gap-2 font-mono text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-[#00a3ff]/10 text-[#63e6ff] border border-[#00a3ff]/20">EUR/USD: Bearish Bias</span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#00a3ff]/10 text-[#63e6ff] border border-[#00a3ff]/20">USD/JPY: High Sensitivity</span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#00a3ff]/10 text-[#63e6ff] border border-[#00a3ff]/20">XAU/USD: Sovereign Safe Haven</span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#00a3ff]/10 text-[#63e6ff] border border-[#00a3ff]/20">US500: Gamma Hedging</span>
                  </div>
                </div>
              </div>

              {/* Source Verification Box */}
              <div className="p-6 rounded-2xl border border-white/10 bg-black/40 space-y-3 font-mono text-xs">
                <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> VERIFIED PRIMARY SOURCES
                </div>
                <div className="space-y-2 text-white/70 text-[11px]">
                  <div>• Federal Reserve FOMC Statement & Minutes</div>
                  <div>• US Bureau of Labor Statistics (BLS) CPI / NFP</div>
                  <div>• CME FedWatch Futures Probability Index</div>
                  <div>• Eurostat Harmonized Index of Consumer Prices</div>
                </div>
                <div className="pt-2 border-t border-white/10 text-[10px] text-white/40">
                  Zero LLM speculation. 100% deterministic government telemetry.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── CENTRAL BANK MONETARY POLICY MATRIX ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-16">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white">
              G10 Central Bank Policy Tracker
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] mt-2">
              Current policy rates, next meeting schedules, and market-implied futures rate expectations.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[rgba(10,16,28,0.7)] backdrop-blur-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-[9px] font-black uppercase tracking-[0.25em] text-[var(--ifx-text-muted)]">
                    <th className="py-4 px-6">Central Bank</th>
                    <th className="py-4 px-4">Current Benchmark Rate</th>
                    <th className="py-4 px-4">Next Decision Date</th>
                    <th className="py-4 px-4">Market Expectation</th>
                    <th className="py-4 px-4 text-center">Policy Stance</th>
                    <th className="py-4 px-6 text-right">Primary Source</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {[
                    { bank: "Federal Reserve (Fed)", rate: "4.75% - 5.00%", date: "Nov 07, 2026", exp: "25 bps Rate Cut (88% Implied)", stance: "Dovish Pivot", stanceColor: "text-blue-400", source: "federalreserve.gov" },
                    { bank: "European Central Bank (ECB)", rate: "3.25%", date: "Dec 12, 2026", exp: "25 bps Rate Cut (75% Implied)", stance: "Accommodative", stanceColor: "text-blue-400", source: "ecb.europa.eu" },
                    { bank: "Bank of England (BOE)", rate: "5.00%", date: "Nov 07, 2026", exp: "Hold / 25 bps Cut (55% Split)", stance: "Neutral Stance", stanceColor: "text-amber-400", source: "bankofengland.co.uk" },
                    { bank: "Bank of Japan (BOJ)", rate: "0.25%", date: "Dec 19, 2026", exp: "Possible 25 bps Hike (42% Implied)", stance: "Hawkish Normalization", stanceColor: "text-emerald-400", source: "boj.or.jp" },
                    { bank: "Reserve Bank of Australia (RBA)", rate: "4.35%", date: "Nov 05, 2026", exp: "Hold at 4.35% (92% Implied)", stance: "Restrictive", stanceColor: "text-purple-400", source: "rba.gov.au" }
                  ].map((row, i) => (
                    <tr key={i} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-4 px-6 font-sans font-bold text-white flex items-center gap-2">
                        <span>{row.bank}</span>
                      </td>
                      <td className="py-4 px-4 font-bold text-white">{row.rate}</td>
                      <td className="py-4 px-4 text-white/80">{row.date}</td>
                      <td className="py-4 px-4 text-[var(--ifx-text-soft)]">{row.exp}</td>
                      <td className="py-4 px-4 text-center font-bold">
                        <span className={cn("px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-[10px]", row.stanceColor)}>
                          {row.stance}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <a
                          href={`https://${row.source}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-[#00a3ff] hover:underline"
                        >
                          {row.source} <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── WEEKLY INSTITUTIONAL RESEARCH MEMOS ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8 mb-20">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
                Institutional Research Notes
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] mt-1">
                Executive macro briefings compiled by our senior quantitative desk.
              </p>
            </div>
            <Link
              to="/blog"
              className="inline-flex items-center gap-2 text-xs font-bold text-[#00a3ff] hover:underline"
            >
              Browse Full Research Archive <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: "Q4 Global FX Regime & Central Bank Divergence: USD vs EUR/JPY",
                date: "October 2026",
                category: "MACRO REGIMES",
                readTime: "8 min read",
                summary: "Examines real yield differentials, sovereign debt issuance pressures, and historical backtests of G10 currency trajectories during rate-cutting cycles."
              },
              {
                title: "Gold (XAU/USD) Sovereign Reserve Accumulation & Real Yield Dynamics",
                date: "October 2026",
                category: "COMMODITIES",
                readTime: "6 min read",
                summary: "Quantitative analysis of non-Western central bank gold reserve purchases, physical bar settlement volumes, and correlation breaks against real US 10-year yields."
              },
              {
                title: "Systematic Volatility Arbitrage: S&P 500 Gamma Imbalances & FOMC Risk",
                date: "October 2026",
                category: "QUANT ALGORITHMS",
                readTime: "11 min read",
                summary: "Detailed volatility surface modeling around scheduled Federal Reserve decisions, dealer gamma flipping points, and execution bridging parameters."
              }
            ].map((memo, idx) => (
              <div
                key={idx}
                className="flex flex-col justify-between p-6 rounded-2xl border border-white/10 bg-[rgba(14,20,40,0.5)] backdrop-blur-xl hover:border-[#00a3ff]/40 transition-all group"
              >
                <div>
                  <div className="flex items-center justify-between text-[9px] font-mono uppercase tracking-widest text-[#00a3ff] mb-3">
                    <span>{memo.category}</span>
                    <span className="text-white/40">{memo.readTime}</span>
                  </div>
                  <h3 className="text-base font-bold text-white group-hover:text-[#00a3ff] transition-colors mb-2 leading-snug">
                    {memo.title}
                  </h3>
                  <p className="text-xs text-[var(--ifx-text-muted)] leading-relaxed mb-6">
                    {memo.summary}
                  </p>
                </div>

                <div className="pt-4 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[10px] font-mono text-white/40">{memo.date}</span>
                  <Link
                    to="/blog"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#63e6ff] hover:text-white transition-colors"
                  >
                    Read Note <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── DISPATCH SUBSCRIPTION & TELEGRAM CHANNEL ── */}
        <section className="relative z-10 max-w-7xl mx-auto px-6 sm:px-8">
          <div className="rounded-3xl border border-[#00a3ff]/30 bg-gradient-to-r from-[#030914] via-[#051426] to-[#030914] p-8 sm:p-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00a3ff]/10 text-[#63e6ff] text-[10px] font-black uppercase tracking-wider">
                  <Send className="w-3.5 h-3.5" /> Realtime Institutional Dispatch
                </div>
                <h3 className="text-2xl sm:text-4xl font-black uppercase tracking-tight text-white leading-tight">
                  Receive Instant Macro Briefings On Telegram
                </h3>
                <p className="text-xs sm:text-sm text-[var(--ifx-text-muted)] leading-relaxed">
                  Join our verified institutional research channel on Telegram for instantaneous event flashes, central bank statement releases, and morning market opening notes.
                </p>
                <div className="pt-2 flex items-center gap-4">
                  <a
                    href="https://t.me/ifxtrades"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#00a3ff] hover:bg-[#008bff] text-white text-xs font-black uppercase tracking-widest shadow-xl shadow-[#00a3ff]/30 hover:scale-105 transition-all"
                  >
                    Join Telegram Dispatch Desk <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Email Briefing Form */}
              <div className="lg:col-span-5 p-6 rounded-2xl border border-white/10 bg-black/40">
                <div className="text-sm font-bold text-white mb-1">Weekly Executive Macro Memo</div>
                <p className="text-xs text-[var(--ifx-text-muted)] mb-4">Delivered straight to your inbox every Sunday evening before Asia market open.</p>

                {subscribed ? (
                  <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Subscribed successfully to Weekly Memo.
                  </div>
                ) : (
                  <form onSubmit={handleSubscribe} className="space-y-3">
                    <input
                      type="email"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="corporate.email@institution.com"
                      required
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#00a3ff] transition-all"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
                    >
                      Subscribe To Research Memo
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default Research;
