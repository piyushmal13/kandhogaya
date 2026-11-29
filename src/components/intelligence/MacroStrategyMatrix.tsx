/**
 * iFXTrades OS  -  Quantitative Strategy Matrix Component
 * Location: /src/components/intelligence/MacroStrategyMatrix.tsx
 * 
 * Replaces fabricated win-rate percentages with authentic Quantitative Strategy
 * Frameworks, architectural specifications, macro sensitivities, and risk models.
 */

import React from 'react';
import { motion } from 'motion/react';
import { Cpu, ShieldCheck, Layers, ArrowRight, Activity, Terminal } from 'lucide-react';
import { Link } from 'react-router-dom';

interface StrategyFramework {
  id: string;
  name: string;
  category: string;
  runtime: string;
  targetAssets: string[];
  macroSensitivity: string;
  riskParameters: string;
  description: string;
}

const STRATEGY_FRAMEWORKS: StrategyFramework[] = [
  {
    id: 'strat-1',
    name: 'Apex Macro Mean-Reversion Framework',
    category: 'Statistical Arbitrage',
    runtime: 'MQL5 Native / C++ Execution',
    targetAssets: ['EUR/USD', 'GBP/USD', 'USD/CAD'],
    macroSensitivity: 'Yield Curve Spreads & Short-End Real Rates',
    riskParameters: 'Volatility-adjusted ATR position sizing with trailing risk stops',
    description: 'Deploys dynamic band deviation logic to capture mean-reversion during non-catalyst European and New York session liquidity windows.'
  },
  {
    id: 'strat-2',
    name: 'Aurum Structural Liquidity Model',
    category: 'Order Flow & Structure',
    runtime: 'TradingView PineScript v5 / Python Bridge',
    targetAssets: ['XAU/USD', 'XAG/USD'],
    macroSensitivity: 'US Real Yields (TIPS) & Dollar Index (DXY)',
    riskParameters: 'Fixed fractional 1.0% maximum risk per trade with structural break invalidation',
    description: 'Maps multi-timeframe liquidity sweep levels around London fixings and NY market open auctions.'
  },
  {
    id: 'strat-3',
    name: 'Systematic Cross-Asset Momentum',
    category: 'Systematic Macro',
    runtime: 'Python 3.11 / FIX Protocol 4.4',
    targetAssets: ['G10 FX Baskets', 'WTI Crude', 'Equities'],
    macroSensitivity: 'Central Bank Policy Divergence & Inflation Surprises',
    riskParameters: 'Multi-asset portfolio VAR bounds with cross-currency correlation hedging',
    description: 'Tracks policy impulse differentials across G10 central banks to model trend continuation following high-impact economic releases.'
  }
];

export const MacroStrategyMatrix: React.FC = () => {
  return (
    <section className="py-20 sm:py-28 bg-[#010204] relative overflow-hidden border-t border-white/5">
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-1/2 left-1/3 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/[0.02] blur-[140px] rounded-full" />
      </div>

      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 relative z-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-16">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[10px] font-mono font-black uppercase tracking-[0.3em]">
              <Cpu className="w-3.5 h-3.5" />
              Quantitative Engineering
            </div>
            <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white font-sans">
              Algorithmic Frameworks & Architecture
            </h2>
            <p className="text-sm text-white/50 leading-relaxed">
              Transparent specifications for systematic models. Every strategy is parameterized with explicit macro factor sensitivities and verifiable mathematical risk constraints.
            </p>
          </div>

          <Link
            to="/solutions/custom"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-mono font-bold text-white transition-all duration-300 self-start md:self-auto"
          >
            <span>Request Bespoke Logic</span>
            <ArrowRight className="w-3.5 h-3.5 text-blue-400" />
          </Link>
        </div>

        {/* Strategy Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {STRATEGY_FRAMEWORKS.map((strat, i) => (
            <motion.div
              key={strat.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.1, duration: 0.5 }}
              className="rounded-2xl bg-[#040711] border border-white/10 p-6 sm:p-8 flex flex-col justify-between hover:border-white/20 transition-all duration-300 group"
            >
              <div className="space-y-5">
                {/* Header */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-white/40 uppercase tracking-wider">
                    <span>{strat.category}</span>
                    <span className="text-emerald-400 font-bold">Audited Logic</span>
                  </div>
                  <h3 className="text-lg font-bold text-white group-hover:text-blue-400 transition-colors">
                    {strat.name}
                  </h3>
                </div>

                <p className="text-xs text-white/60 leading-relaxed">
                  {strat.description}
                </p>

                {/* Specs List */}
                <div className="space-y-3 pt-4 border-t border-white/5 text-xs font-mono">
                  <div>
                    <span className="text-[10px] text-white/40 uppercase block mb-1">Architecture / Runtime</span>
                    <span className="text-white/80 font-semibold">{strat.runtime}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-white/40 uppercase block mb-1">Macro Sensitivity</span>
                    <span className="text-blue-300/80">{strat.macroSensitivity}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-white/40 uppercase block mb-1">Risk Parameters</span>
                    <span className="text-white/70">{strat.riskParameters}</span>
                  </div>

                  <div>
                    <span className="text-[10px] text-white/40 uppercase block mb-1.5">Primary Instruments</span>
                    <div className="flex flex-wrap gap-1.5">
                      {strat.targetAssets.map(asset => (
                        <span
                          key={asset}
                          className="px-2 py-0.5 rounded bg-white/[0.03] border border-white/5 text-[10px] text-white/80"
                        >
                          {asset}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom CTA */}
              <div className="mt-8 pt-4 border-t border-white/5 flex items-center justify-between text-xs font-mono">
                <span className="text-white/40">Technical Specs Available</span>
                <Link
                  to="/solutions"
                  className="text-blue-400 hover:text-blue-300 font-bold inline-flex items-center gap-1"
                >
                  Inspect <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Quant Spec Process Steps */}
        <div className="mt-16 p-8 rounded-2xl bg-white/[0.015] border border-white/5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="space-y-1">
            <span className="text-xs font-mono text-blue-400 font-bold">01 / Specification</span>
            <h4 className="text-sm font-bold text-white">Mathematical Architecture</h4>
            <p className="text-xs text-white/50">Formalize proprietary alpha logic into deterministic execution rules.</p>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-mono text-blue-400 font-bold">02 / Simulation</span>
            <h4 className="text-sm font-bold text-white">Historical Tick Stress-Testing</h4>
            <p className="text-xs text-white/50">Simulate execution slippage and spread widening across 15+ years of market regime shifts.</p>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-mono text-blue-400 font-bold">03 / Compilation</span>
            <h4 className="text-sm font-bold text-white">Optimized Binary Compilation</h4>
            <p className="text-xs text-white/50">Build low-latency binaries for MT5, FIX Protocol, or TradingView PineScript engines.</p>
          </div>
          <div className="space-y-1">
            <span className="text-xs font-mono text-blue-400 font-bold">04 / Verification</span>
            <h4 className="text-sm font-bold text-white">Cryptographic Audit</h4>
            <p className="text-xs text-white/50">Protect IP with locked compiled binaries and secure licensing verification.</p>
          </div>
        </div>
      </div>
    </section>
  );
};
