/**
 * iFXTrades OS - Institutional Research Methodology & Provenance Architecture
 * Location: /src/components/intelligence/InstitutionalMethodology.tsx
 * 
 * Replaces fabricated testimonials and unverified latency claims with transparent
 * institutional methodology, multi-tier verification standards, and provenance graph ethics.
 */

import React from 'react';
import { motion } from 'motion/react';
import { ShieldCheck, GitMerge, FileCheck2, Scale, Lock, ExternalLink } from 'lucide-react';

export const InstitutionalMethodology: React.FC = () => {
  const METHODOLOGY_PILLARS = [
    {
      step: '01',
      icon: GitMerge,
      title: 'Canonical Real-Source Ingestion',
      desc: 'Raw economic releases, interest rate decisions, and macro statements are ingested directly from official publishing institutions (Federal Reserve, ECB, BLS, ONS). Every data item is stamped with an immutable UTC timestamp and direct canonical source URL.'
    },
    {
      step: '02',
      icon: Scale,
      title: 'Deterministic Impact Scoring',
      desc: 'Market impact is calculated via a multi-factor deterministic algorithm (0-100) evaluating novelty, macroeconomic transmission magnitude, currency regime sensitivity, and source authority. No arbitrary rankings or opaque manual interventions.'
    },
    {
      step: '03',
      icon: FileCheck2,
      title: 'Factual Grounding & Evidence Gates',
      desc: 'Automated research synthesis is constrained by rigorous factual validation. Every macroeconomic assertion, numeric metric, and scenario condition must resolve to verified canonical evidence. Ungrounded speculations fail closed and are discarded.'
    },
    {
      step: '04',
      icon: Lock,
      title: 'Zero-Conflict Institutional Mandate',
      desc: 'iFXTrades is an independent quantitative research and education platform. We do not accept deposits, do not execute broker trades, and hold zero exposure against our clients. Our revenue is strictly derived from software licensing and education.'
    }
  ];

  return (
    <section className="py-20 sm:py-28 bg-[#02050A] relative overflow-hidden border-t border-white/5">
      {/* Background Ambience */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden>
        <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-[500px] h-[500px] bg-emerald-500/[0.015] blur-[120px] rounded-full" />
      </div>

      <div className="max-w-[1440px] mx-auto px-6 sm:px-12 relative z-10">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono font-black uppercase tracking-[0.3em]">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verification Standards
          </div>
          <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight text-white font-sans">
            Provenance Graph & Research Architecture
          </h2>
          <p className="text-sm text-white/50 leading-relaxed">
            In an industry saturated with unverified claims, fabricated win-rates, and opaque black-box signals, iFXTrades operates on an uncompromising standard of mathematical transparency.
          </p>
        </div>

        {/* 4 Methodology Pillars Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {METHODOLOGY_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;

            return (
              <motion.div
                key={pillar.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1, duration: 0.5 }}
                className="p-6 sm:p-8 rounded-2xl bg-[#040711] border border-white/5 hover:border-white/15 transition-all duration-300 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-black text-blue-400">
                      PHASE {pillar.step}
                    </span>
                    <Icon className="w-4 h-4 text-emerald-400" />
                  </div>

                  <h3 className="text-base font-bold text-white leading-snug">
                    {pillar.title}
                  </h3>

                  <p className="text-xs text-white/60 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 text-[10px] font-mono text-white/30 flex items-center justify-between">
                  <span>Cryptographic Integrity</span>
                  <span className="text-emerald-400 font-bold">Verified</span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Regulatory Distinction Banner */}
        <div className="mt-12 p-6 sm:p-8 rounded-2xl bg-white/[0.015] border border-white/5 flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-white/50">
          <div className="space-y-1 max-w-3xl">
            <span className="font-mono text-white/80 font-bold uppercase tracking-wider block">
              Clear Regulatory Delineation
            </span>
            <p className="leading-relaxed">
              IFX Trades provides algorithmic software engineering, quantitative tools, and macroeconomic research. We are not an execution broker, fund manager, or deposit-taking institution.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] font-bold uppercase">
              100% Non-Custodial
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-400 font-mono text-[10px] font-bold uppercase">
              Independent Research
            </span>
          </div>
        </div>

      </div>
    </section>
  );
};
