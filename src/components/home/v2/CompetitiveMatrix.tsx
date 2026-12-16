import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Minus } from "lucide-react";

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
    standaloneAlternative: "$35–$99/mo standalone cloud journals or $197/yr desktop trackers",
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
    ifxtrades: "Real-Time Beat / Miss % Surprise Calculator, T-15m Telegram Alerts & Lot Buffers",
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
    <section className="border-b border-white/[0.08] bg-transparent px-4 py-16 sm:px-8 lg:px-10">
      <div className="mx-auto max-w-[1440px] space-y-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[#D4AF37]">
              Platform scope and deliverables
            </p>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#F8FAFC] sm:text-3xl">
              Institutional infrastructure vs. fragmented tools
            </h2>
            <p className="text-sm leading-relaxed text-[#D1D5DB]">
              Side-by-side comparison of documented capabilities included inside your IFXTrades workspace against typical standalone subscriptions.
            </p>
          </div>

          <Link
            to="/journal"
            className="fi-btn-gold inline-flex h-10 shrink-0 items-center gap-2 self-start rounded-lg bg-[#D4AF37] px-5 text-sm font-medium text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] lg:self-auto"
          >
            <span>Open Tradebook Pro</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </Link>
        </div>

        {/* 4-Row Institutional Comparison Table */}
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B]">
          <div className="hidden gap-4 border-b border-white/[0.08] bg-white/[0.03] px-6 py-3.5 text-xs font-medium text-[#9CA3AF] md:grid md:grid-cols-[1.1fr_1.5fr_1.2fr_auto]">
            <span>Core discipline</span>
            <span className="text-[#E6C25A]">IFXTrades desk standard</span>
            <span>Typical standalone tools</span>
            <span className="text-right">Workspace</span>
          </div>

          <div className="divide-y divide-white/[0.08]">
            {CAPABILITY_MATRIX.map((row) => (
              <div
                key={row.capability}
                className="grid grid-cols-1 gap-3 px-6 py-4 transition-colors duration-150 hover:bg-white/[0.02] md:grid-cols-[1.1fr_1.5fr_1.2fr_auto] md:items-center md:gap-4"
              >
                <div className="text-sm font-medium text-[#F8FAFC]">
                  {row.capability}
                </div>

                <div className="flex items-start gap-2.5 text-sm text-[#D1D5DB]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" strokeWidth={1.5} />
                  <span className="text-[#F8FAFC] tabular-nums">{row.ifxtrades}</span>
                </div>

                <div className="flex items-start gap-2.5 text-sm text-[#9CA3AF]">
                  <Minus className="mt-0.5 h-4 w-4 shrink-0 text-[#9CA3AF]" strokeWidth={1.5} />
                  <span className="tabular-nums">{row.standaloneAlternative}</span>
                </div>

                <div className="md:text-right">
                  <Link
                    to={row.scope}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF37] transition-colors duration-150 hover:text-[#E6C25A]"
                  >
                    <span>Open</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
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
