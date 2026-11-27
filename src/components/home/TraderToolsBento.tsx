import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, Calendar, CheckCircle2, ShieldCheck, Zap } from "lucide-react";

interface TraderToolItem {
  id: string;
  number: string;
  title: string;
  description: string;
  ctaText: string;
  to: string;
  telemetryTag: string;
  features: string[];
}

const TOOLS: TraderToolItem[] = [
  {
    id: "calendar",
    number: "01",
    title: "Economic Calendar",
    description: "Track scheduled central bank releases, CPI, employment numbers, and rate projections with source provenance and timing context.",
    ctaText: "View calendar",
    to: "/calendar",
    telemetryTag: "HIGH-IMPACT MACRO",
    features: ["Fed / ECB / BOJ schedules", "Consensus vs actual deltas", "Volatility risk filters"],
  },
  {
    id: "intelligence",
    number: "02",
    title: "Market Intelligence",
    description: "Independent micro news wire aggregating 25+ verified canonical financial wires, central bank policy divergence, and multi-asset research.",
    ctaText: "Read research",
    to: "/intelligence",
    telemetryTag: "25+ CANONICAL WIRES",
    features: ["Multi-source verification", "Central bank sentiment", "Deterministic attribution"],
  },
  {
    id: "journal",
    number: "03",
    title: "Trading Journal",
    description: "Record your trades, capture tick-level MAE/MFE forensics, evaluate capture efficiency ratio, and track behavioral tilt risk.",
    ctaText: "Open journal",
    to: "/terminal/journal",
    telemetryTag: "QUANT FORENSICS",
    features: ["Tick-level MAE / MFE", "Behavioral tilt circuit breaker", "Cryptographic proof of trade"],
  },
  {
    id: "auditor",
    number: "04",
    title: "Risk Auditor",
    description: "Review exposure, verify non-Gaussian position sizing, and audit execution rules against prop firm drawdown survival (<4.5%).",
    ctaText: "Review risk limits",
    to: "/auditor",
    telemetryTag: "ZERO-ASSUMPTION RISK",
    features: ["Prop firm survival models", "Slippage tolerance bounds", "Kelly / Fractional sizing"],
  },
];

export const TraderToolsBento: React.FC = () => {
  return (
    <section id="trader-tools" className="relative border-b border-white/[0.08] bg-[#06080D] py-20 lg:py-28">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* Section Header */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
              01 / TRADER TOOLS
            </div>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
              Trader tools
            </h2>
            <p className="mt-4 text-base leading-7 text-slate-400">
              Follow economic releases, read market research, and review your own trading records.
            </p>
          </div>

          <Link
            to="/terminal/journal"
            className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] hover:text-[#E8CC91]"
          >
            Launch sovereign quant terminal <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* 4 Interactive Bento Rows matching Figma structure */}
        <div className="mt-12 space-y-4">
          {TOOLS.map((tool) => (
            <Link
              key={tool.id}
              to={tool.to}
              className="group relative block overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] p-6 transition-all duration-300 hover:border-[#D4AF37]/50 hover:bg-[#111726] sm:p-8"
            >
              {/* Subtle gold hover glow in corner */}
              <div className="pointer-events-none absolute -right-16 -top-16 h-32 w-32 rounded-full bg-[#D4AF37]/[0.08] blur-2xl transition-opacity duration-300 group-hover:opacity-100" />

              <div className="grid gap-6 lg:grid-cols-[80px_1fr_1.2fr_auto] lg:items-center">
                {/* Numeric Monospace Indicator */}
                <div className="font-mono text-2xl font-bold tracking-tight text-[#D4AF37] sm:text-3xl">
                  {tool.number}
                </div>

                {/* Title & Telemetry Tag */}
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-xl font-semibold text-white group-hover:text-[#D4AF37] transition-colors sm:text-2xl">
                      {tool.title}
                    </h3>
                    <span className="rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                      {tool.telemetryTag}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {tool.features.map((feat) => (
                      <span
                        key={feat}
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400"
                      >
                        <CheckCircle2 className="h-3 w-3 text-[#10B981]" />
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Description */}
                <p className="text-sm leading-6 text-slate-400 lg:max-w-md">
                  {tool.description}
                </p>

                {/* Arrow CTA */}
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37] group-hover:text-white transition-colors">
                  <span>{tool.ctaText}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1.5" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};


