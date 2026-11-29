/**
 * iFXTrades OS - Top Macro Driver & Scenario Workstation
 * Location: /src/components/intelligence/TopMacroDriver.tsx
 * 
 * Primary institutional intelligence panel surfacing the highest impact current macro catalyst.
 * Integrates Phase 4 canonical event scoring with Phase 5 conditional scenario branches.
 * Replaces simulated MT5 terminal visuals with authentic macro analysis.
 */

import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, Compass, AlertCircle, ArrowUpRight, TrendingUp, TrendingDown, Minus, Layers } from 'lucide-react';
import { TopDriver } from '../../../ifx-os/website/contracts/types';

interface TopMacroDriverProps {
  driver: TopDriver | null;
  isLoading?: boolean;
}

export const TopMacroDriver: React.FC<TopMacroDriverProps> = ({ driver, isLoading = false }) => {
  if (isLoading) {
    return (
      <div className="w-full h-80 rounded-2xl bg-[#03060C] border border-white/5 flex items-center justify-center font-mono text-xs text-white/30 animate-pulse">
        Resolving primary macro volatility driver...
      </div>
    );
  }

  if (!driver) {
    return null;
  }

  const getDirectionBadge = (dir: string) => {
    switch (dir) {
      case 'BULLISH':
        return {
          icon: TrendingUp,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
          label: 'Bullish Bias'
        };
      case 'BEARISH':
        return {
          icon: TrendingDown,
          color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
          label: 'Bearish Bias'
        };
      case 'VOLATILE':
        return {
          icon: AlertCircle,
          color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
          label: 'High Volatility'
        };
      default:
        return {
          icon: Minus,
          color: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/20',
          label: 'Range-Bound'
        };
    }
  };

  return (
    <section className="w-full relative py-12 bg-[#010204]">
      <div className="max-w-[1440px] mx-auto px-6 sm:px-12">
        <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#080D18] to-[#03060C] p-6 sm:p-10 shadow-2xl relative overflow-hidden">
          
          {/* Subtle Institutional Grid Backdrop */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(59,130,246,0.04)_0%,transparent_60%)] pointer-events-none" />

          {/* Header Banner */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8 border-b border-white/10 relative z-10">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-3 py-1 rounded-full text-[10px] font-mono font-black uppercase tracking-[0.25em] bg-blue-500/15 border border-blue-500/30 text-blue-400">
                  Primary Market Driver
                </span>
                <span className="text-xs font-mono text-white/40 uppercase">
                  {driver.category}
                </span>
                <span className="text-white/20"> | </span>
                <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Deterministic Score: {driver.impact_score}/100
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight leading-tight uppercase font-sans">
                {driver.headline}
              </h2>
              
              <p className="text-sm text-white/60 leading-relaxed">
                {driver.subheadline}
              </p>
            </div>

            {/* Source & Freshness Metadata */}
            <div className="flex flex-col lg:items-end justify-between gap-3 self-start lg:self-auto p-4 rounded-xl bg-white/[0.02] border border-white/5 shrink-0">
              <div className="text-[10px] font-mono text-white/40 uppercase tracking-wider">
                Canonical Source Provenance
              </div>
              <a
                href={driver.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-white/90 hover:text-blue-400 transition-colors"
              >
                <span>{driver.source_name}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-blue-400" />
              </a>
              <div className="text-[10px] font-mono text-white/30">
                Verified at {new Date(driver.published_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
            </div>
          </div>

          {/* Core Body Grid: Facts & Scenarios */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 mt-8 relative z-10">
            
            {/* Left Column (5 cols): Key Facts & Macro Context */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <h3 className="text-xs font-mono font-black uppercase tracking-[0.2em] text-white/40 flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  Verified Economic Facts
                </h3>
                <div className="space-y-2.5">
                  {driver.key_facts.map((fact, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-xl bg-white/[0.015] border border-white/5 text-xs text-white/80 leading-relaxed flex items-start gap-2.5"
                    >
                      <span className="text-blue-400 font-mono font-bold shrink-0">{i + 1}.</span>
                      <span>{fact.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Why It Matters */}
              <div className="p-4 rounded-xl bg-blue-500/[0.03] border border-blue-500/15 space-y-2">
                <h4 className="text-[10px] font-mono font-black uppercase tracking-wider text-blue-400">
                  Macro Mechanics & Transmission
                </h4>
                <p className="text-xs text-white/70 leading-relaxed">
                  {driver.why_it_matters}
                </p>
              </div>

              {/* Affected Assets */}
              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-white/40">
                  Directly Affected Currency Pairs
                </div>
                <div className="flex flex-wrap gap-2">
                  {driver.affected_assets.map(asset => (
                    <span
                      key={asset}
                      className="px-3 py-1 rounded-lg bg-white/[0.03] border border-white/10 text-xs font-mono font-bold text-white/90"
                    >
                      {asset}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column (7 cols): Conditional Scenarios Matrix */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-mono font-black uppercase tracking-[0.2em] text-white/40 flex items-center gap-2">
                  <Compass className="w-3.5 h-3.5 text-emerald-400" />
                  Conditional Scenario Matrix
                </h3>
                <span className="text-[10px] font-mono text-white/30">
                  Strictly Non-Deterministic Forecasts
                </span>
              </div>

              <div className="space-y-3">
                {driver.scenarios.map((scenario, idx) => {
                  const badge = getDirectionBadge(scenario.expected_direction);
                  const BadgeIcon = badge.icon;

                  return (
                    <div
                      key={idx}
                      className="p-5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-white/10 transition-colors space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold flex items-center gap-1.5 border ${badge.color}`}>
                          <BadgeIcon className="w-3 h-3" />
                          {badge.label}
                        </span>

                        <span className="text-[10px] font-mono text-white/40">
                          Confidence: <strong className="text-white/70">{scenario.confidence}</strong>
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-mono uppercase text-white/40">Condition</div>
                        <p className="text-xs sm:text-sm font-semibold text-white/90">
                          {scenario.condition}
                        </p>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-mono uppercase text-white/40">Analytical Rationale</div>
                        <p className="text-xs text-white/60 leading-relaxed">
                          {scenario.rationale}
                        </p>
                      </div>

                      {/* Invalidation Criteria */}
                      <div className="pt-2 border-t border-white/5 flex items-start gap-2 text-[11px] font-mono text-white/40">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-400/70 shrink-0 mt-0.5" />
                        <span>
                          <strong className="text-white/60">Invalidation Rule:</strong> {scenario.invalidation_condition}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

        </div>
      </div>
    </section>
  );
};
