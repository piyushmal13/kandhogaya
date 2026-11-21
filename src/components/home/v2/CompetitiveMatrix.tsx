import React from "react";
import { Check, X, ShieldAlert, ShieldCheck, Zap, Lock, DollarSign } from "lucide-react";
import { Link } from "react-router-dom";

export const CompetitiveMatrix: React.FC = () => {
  const comparisonRows = [
    {
      feature: "Monthly Software Licensing Cost",
      ifx: "$0/mo (Subsidized via Vetted Partner) or $10 Manual",
      legacy: "$100 to $1,000 / month recurring SaaS fee",
      advantage: true
    },
    {
      feature: "MT5 Master-Password Custody",
      ifx: "Zero-Password Sharing (Encrypted Local Gateway Token)",
      legacy: "Requires handing master trading credentials to cloud web app",
      advantage: true
    },
    {
      feature: "Maximum Drawdown Profile",
      ifx: "<4.5% Max Drawdown (Prop-Firm Certified Mode)",
      legacy: "20% to 45% unchecked drawdown (Account blown risk)",
      advantage: true
    },
    {
      feature: "High-Impact Macro News Handling",
      ifx: "Automated CPI / NFP Event Volatility Kill-Switch",
      legacy: "Trades blind through slippage and spread spikes",
      advantage: true
    },
    {
      feature: "Broker Compatibility & Spreads",
      ifx: "Raw 0.0 Pip ECN with Automated Weekly IB Cash Rebates",
      legacy: "Locked to affiliate brokers with hidden markup spreads",
      advantage: true
    },
    {
      feature: "Strategy Verification & Backtesting",
      ifx: "Free AI Risk Auditor for Pine Script & MQL5 code",
      legacy: "Closed-box black box with zero independent verification",
      advantage: true
    }
  ];

  return (
    <section className="py-24 bg-[#06080D] relative border-t border-white/[0.06]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 space-y-16">
        
        {/* Section Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-[10px] font-black uppercase tracking-[0.25em]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Competitive Moat
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-[#F8FAFC] uppercase tracking-tight leading-tight">
            Why Elite Traders Leave <br />
            <span className="italic font-serif text-[#D4AF37]">$500/mo SaaS Bots.</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed max-w-2xl mx-auto font-normal">
            A decisive breakdown of why prop firm traders and sovereign capital choose IFXTrades' encrypted token architecture over fragile retail web bots.
          </p>
        </div>

        {/* Matrix Table */}
        <div className="rounded-3xl border border-[#D4AF37]/30 bg-[#0D121D] overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#06080D]/80 font-mono text-[11px] uppercase tracking-wider">
                  <th className="py-5 px-6 text-[#CBD5E1] font-bold">Evaluation Vector</th>
                  <th className="py-5 px-6 text-[#D4AF37] font-black bg-[#D4AF37]/10 border-x border-[#D4AF37]/20">
                    IFXTrades Infrastructure (v2)
                  </th>
                  <th className="py-5 px-6 text-white/40 font-bold">Legacy SaaS Clones (e.g. VibeTrader)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {comparisonRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.01] transition-colors">
                    <td className="py-4 px-6 font-bold text-[#F8FAFC]">
                      {row.feature}
                    </td>
                    <td className="py-4 px-6 text-[#F8FAFC] bg-[#D4AF37]/[0.03] border-x border-[#D4AF37]/20 font-medium">
                      <div className="flex items-center gap-2.5">
                        <Check className="w-4 h-4 text-[#10B981] shrink-0" />
                        <span className="text-[#F8FAFC] font-semibold">{row.ifx}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-white/50">
                      <div className="flex items-center gap-2.5">
                        <X className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>{row.legacy}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Table Bottom Action Ribbon */}
          <div className="p-6 bg-[#06080D]/90 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#F8FAFC] uppercase tracking-wider">
                Ready to eliminate recurring bot subscriptions?
              </div>
              <div className="text-[10px] text-white/40 font-mono">
                Deploy Institutional Algo Suites at $0/mo through our vetted partner broker corridor.
              </div>
            </div>
            <Link
              to="/algorithms"
              className="px-6 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black uppercase tracking-widest text-xs transition-all shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
            >
              Explore Algo Suites Now
            </Link>
          </div>
        </div>

      </div>
    </section>
  );
};
