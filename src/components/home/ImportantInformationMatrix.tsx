import React from "react";
import { CheckCircle, Database, Scale, ShieldAlert, type LucideIcon } from "lucide-react";

interface CompliancePoint {
  number: string;
  title: string;
  subtitle: string;
  description: string;
  icon: LucideIcon;
}

const POINTS: CompliancePoint[] = [
  {
    number: "01",
    title: "Research & education",
    subtitle: "Separate from brokerage, custody and investment advice",
    description: "IFXTrades operates purely as a quantitative technology, market research, and broker growth firm. We do not hold client funds, execute retail orders, or manage individual capital. All tools are user-controlled.",
    icon: Scale,
  },
  {
    number: "02",
    title: "Sources & timestamps",
    subtitle: "Deterministic provenance and institutional citations",
    description: "Every macroeconomic release, central bank rate decision, and news wire published across IFXTrades includes verifiable source attribution, provider timestamps, and contextual data integrity checks.",
    icon: Database,
  },
  {
    number: "03",
    title: "Personal records & risk reviews",
    subtitle: "Trade records and risk audits support discipline, not guaranteed outcomes",
    description: "Execution telemetry, tick-level MAE/MFE logs, and risk audits are engineered to enforce mathematical risk boundaries and prop firm survival (<4.5% drawdown). They do not guarantee market returns.",
    icon: ShieldAlert,
  },
];

export const ImportantInformationMatrix: React.FC = () => {
  return (
    <section className="relative border-b border-white/[0.08] bg-[#06080D] py-20 lg:py-28">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-10">
        {/* Section Header */}
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
            03 / IMPORTANT INFORMATION
          </div>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-4xl lg:text-5xl">
            Before you use IFXTrades.
          </h2>
          <p className="mt-4 text-base leading-7 text-slate-400">
            Understand the role of this research, education and tools before making a trading decision.
          </p>
        </div>

        {/* 3 Regulatory Pillars matching Figma layout */}
        <div className="mt-14 grid gap-8 lg:grid-cols-3">
          {POINTS.map((pt) => {
            const Icon = pt.icon;
            return (
              <div
                key={pt.number}
                className="group rounded-2xl border border-white/10 bg-[#0D121D] p-8 shadow-xl transition-all duration-300 hover:border-[#D4AF37]/40"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="font-mono text-2xl font-bold tracking-tight text-[#D4AF37]">
                    {pt.number}
                  </span>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D4AF37]/20 bg-[#D4AF37]/10 text-[#D4AF37]">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>

                <h3 className="mt-6 text-xl font-semibold text-white group-hover:text-[#D4AF37] transition-colors">
                  {pt.title}
                </h3>
                <div className="mt-1 font-mono text-xs text-slate-400">
                  {pt.subtitle}
                </div>

                <p className="mt-4 text-sm leading-6 text-slate-400">
                  {pt.description}
                </p>

                <div className="mt-6 flex items-center gap-2 font-mono text-[11px] text-[#10B981]">
                  <CheckCircle className="h-3.5 w-3.5" />
                  <span>Institutional Compliance Standard</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
