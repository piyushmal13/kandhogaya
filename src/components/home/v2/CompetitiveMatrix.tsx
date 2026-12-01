import React from "react";
import { Check, X, ShieldCheck, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

export const CompetitiveMatrix: React.FC = () => {
  const comparisonRows = [
    {
      feature: "Total Ecosystem Cost",
      ifx: "$0 Core Tools (10 Calculators, Auditor, News) · $10/30d Tradebook Pro",
      legacy: "$39 to $99/month per tool (journal + backtester + news terminal split)",
    },
    {
      feature: "MT5 Security & Custody",
      ifx: "Zero Broker Passwords Shared (Encrypted Local Gateway Token)",
      legacy: "Cloud web apps often require investor/master account credentials",
    },
    {
      feature: "On-Terminal Prop Guardrails",
      ifx: "IFXTradesGateway v2.50 EA + MAE/MFE Optimizer + <4.5% Daily Loss Breaker",
      legacy: "Passive post-trade charts only — zero active lot or drawdown clamping",
    },
    {
      feature: "Market Research & Macro Feed",
      ifx: "1,400–2,200w Institutional Briefings, Scenario Tables & Google Calendar Sync",
      legacy: "2-sentence thin RSS headlines buried under display banners & popups",
    },
    {
      feature: "Algorithm Code Ownership",
      ifx: "100% White-Box Source Code in MQL4, MQL5, Python, PineScript & cTrader",
      legacy: "Locked compiled binaries or monthly licensing rent without source handover",
    },
    {
      feature: "Track Record Verification",
      ifx: "SHA-256 Server-Verified Execution Cards + Regulated ECN Broker Benchmarks",
      legacy: "Unverified social screenshots and opaque affiliate broker markups",
    },
  ];

  return (
    <section className="border-b border-white/[0.10] bg-[#070B14] px-4 py-14 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <ShieldCheck className="h-3.5 w-3.5" /> Industry Comparison
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              How IFXTrades Outperforms Legacy Trading Platforms
            </h2>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">
              One unified institutional desk replacing fragmented retail journal subscriptions, ad-heavy news sites, and opaque black-box EA vendors.
            </p>
          </div>
          <Link
            to="/journal"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] transition hover:bg-[#e6c86e] self-start sm:self-auto"
          >
            Open Tradebook Free <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0E1628] shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-white/15 bg-[#090F1D] font-mono text-[11px] uppercase tracking-wider">
                  <th className="px-5 py-4 font-bold text-[#E2E8F0]">Evaluation Dimension</th>
                  <th className="border-x border-[#D4AF37]/25 bg-[#D4AF37]/15 px-5 py-4 font-bold text-[#D4AF37]">
                    IFXTrades Desk OS
                  </th>
                  <th className="px-5 py-4 font-semibold text-[#94A3B8]">
                    Typical Retail Tools &amp; Aggregators
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08]">
                {comparisonRows.map((row) => (
                  <tr key={row.feature} className="transition-colors hover:bg-white/[0.025]">
                    <td className="px-5 py-4 font-semibold text-[#F8FAFC]">{row.feature}</td>
                    <td className="border-x border-[#D4AF37]/20 bg-[#D4AF37]/[0.04] px-5 py-4 text-[#F8FAFC]">
                      <div className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
                        <span className="font-medium leading-relaxed">{row.ifx}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-[#CBD5E1]">
                      <div className="flex items-start gap-2.5">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <span className="leading-relaxed">{row.legacy}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
