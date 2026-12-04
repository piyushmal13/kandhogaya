import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Minus, ShieldCheck } from "lucide-react";

interface CapabilityRow {
  capability: string;
  ifxtrades: string;
  standaloneAlternative: string;
  scope: string;
}

const CAPABILITY_MATRIX: CapabilityRow[] = [
  {
    capability: "Tradebook & Risk Journal",
    ifxtrades: "Free Starter + $10/mo Pro · MT5 Bridge, MAE/MFE Optimizer, Trade Replay & Tilt Lock",
    standaloneAlternative: "$35-$99/mo TradeZella ($0 free tier) or $197/yr Edgewonk",
    scope: "/journal",
  },
  {
    capability: "Macro Wire & Audio Squawk Desk",
    ifxtrades: "Live Desk Scenario Briefings, London/NY Session Radar & Breaking Catalyst Squawk",
    standaloneAlternative: "Fragmented RSS snippets or $300+/mo multi-feed terminals",
    scope: "/intelligence",
  },
  {
    capability: "Economic Release Surprise Matrix",
    ifxtrades: "Real-Time BEAT / MISS % Surprise Calculator, T-15m Telegram Alerts & Lot Buffers",
    standaloneAlternative: "Static table calendars without execution buffers or surprise math",
    scope: "/calendar",
  },
  {
    capability: "Pre-Deployment Auditor & White-Box EA",
    ifxtrades: "Free MQL4/MQL5/Python/Pine Drawdown Auditor + Full-Source Custom Algo Builds",
    standaloneAlternative: "Locked compiled binaries or separate paid audit consultants",
    scope: "/auditor",
  },
];

export const CompetitiveMatrix: React.FC = () => {
  return (
    <section className="border-b border-white/[0.10] bg-transparent px-4 py-10 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] space-y-6">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <ShieldCheck className="h-3.5 w-3.5" /> Platform Scope &amp; Deliverables
            </div>
            <h2 className="text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
              Institutional Infrastructure vs. Fragmented Tools
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed text-[#CBD5E1]">
              Side-by-side comparison of documented capabilities included inside your IFXTrades workspace against typical standalone subscriptions.
            </p>
          </div>

          <Link
            to="/journal"
            className="fi-btn-gold inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[#D4AF37] bg-gradient-to-r from-[#F4DF9B] via-[#D4AF37] to-[#B68D2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#090F1E] shadow-[0_6px_22px_rgba(212,175,55,0.28)] transition hover:brightness-110 self-start lg:self-auto"
          >
            Open Tradebook Pro <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Clean 4-Row Institutional Comparison Table */}
        <div className="overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0D121D] shadow-lg">
          <div className="hidden md:grid md:grid-cols-[1.1fr_1.5fr_1.2fr_auto] gap-4 border-b border-white/[0.10] bg-white/[0.04] px-6 py-3.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
            <span>Core Discipline</span>
            <span className="text-[#D4AF37]">IFXTrades Desk Standard</span>
            <span>Typical Standalone Tools</span>
            <span className="text-right">Workspace</span>
          </div>

          <div className="divide-y divide-white/[0.08]">
            {CAPABILITY_MATRIX.map((row) => (
              <div
                key={row.capability}
                className="grid grid-cols-1 gap-3 px-5 py-4 sm:px-6 md:grid-cols-[1.1fr_1.5fr_1.2fr_auto] md:items-center md:gap-4"
              >
                <div className="text-sm font-bold text-[#F8FAFC]">{row.capability}</div>

                <div className="flex items-start gap-2 text-xs sm:text-sm text-[#CBD5E1]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span className="font-medium text-[#F8FAFC]">{row.ifxtrades}</span>
                </div>

                <div className="flex items-start gap-2 text-xs text-[#94A3B8]">
                  <Minus className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70" />
                  <span>{row.standaloneAlternative}</span>
                </div>

                <div className="md:text-right">
                  <Link
                    to={row.scope}
                    className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#D4AF37] hover:underline"
                  >
                    Open <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
