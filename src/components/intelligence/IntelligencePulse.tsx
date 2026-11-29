/**
 * iFXTrades OS  -  Live Intelligence Pulse Component
 * Location: /src/components/intelligence/IntelligencePulse.tsx
 * 
 * Displays streaming verified macro intelligence from Phase 4 & Phase 5.
 * Features deterministic impact scores (0-100), currency heatmaps,
 * verified analytical summaries, and authoritative source links.
 */

import React from 'react';
import { motion } from 'motion/react';
import { Activity, ExternalLink, ShieldCheck, Clock, ArrowUpRight } from 'lucide-react';
import { LatestEvent } from '../../../ifx-os/website/contracts/types';

interface IntelligencePulseProps {
  events: LatestEvent[];
  isLoading?: boolean;
}

export const IntelligencePulse: React.FC<IntelligencePulseProps> = ({ events, isLoading = false }) => {
  const getImpactColor = (score: number) => {
    if (score >= 80) return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    if (score >= 60) return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
  };

  const getImpactLabel = (score: number) => {
    if (score >= 80) return 'High Volatility Impact';
    if (score >= 60) return 'Moderate Impact';
    return 'Contextual Flow';
  };

  const formatTime = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC';
    } catch {
      return 'Recent';
    }
  };

  return (
    <div className="w-full bg-[#03060C] border border-white/5 rounded-2xl p-6 sm:p-8 backdrop-blur-xl relative overflow-hidden shadow-2xl">
      {/* Background Ambience */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/[0.02] blur-[100px] pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-emerald-400">
              Live Macro Telemetry
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white font-sans">
            Intelligence Pulse
          </h2>
          <p className="text-xs text-white/40">
            Real-source ingestion verified across central bank releases, economic indicators, and regulatory filings.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto px-3 py-1.5 rounded-full bg-white/[0.03] border border-white/5 text-[10px] font-mono text-white/50">
          <Clock className="w-3 h-3 text-blue-400" />
          <span>Real-time Ingestion Filtered</span>
        </div>
      </div>

      {/* Events List */}
      <div className="mt-6 space-y-4">
        {isLoading ? (
          <div className="py-16 text-center text-xs font-mono text-white/30 animate-pulse">
            Syncing canonical intelligence stream...
          </div>
        ) : events.length === 0 ? (
          <div className="py-12 text-center text-xs font-mono text-white/30">
            No active volatility catalysts detected in current ingestion cycle.
          </div>
        ) : (
          events.map((event, idx) => {
            const impactBadge = getImpactColor(event.impact_score);

            return (
              <motion.div
                key={event.id || idx}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                className="group relative p-4 sm:p-5 rounded-xl bg-white/[0.015] hover:bg-white/[0.03] border border-white/[0.03] hover:border-white/10 transition-all duration-300"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column: Metadata & Title */}
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Score Badge */}
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-mono font-bold border ${impactBadge}`}>
                        {event.impact_score}/100 • {getImpactLabel(event.impact_score)}
                      </span>

                      {/* Category */}
                      <span className="text-[10px] font-mono uppercase tracking-wider text-white/30">
                        {event.category}
                      </span>

                      <span className="text-white/20">•</span>

                      {/* Timestamp */}
                      <span className="text-[10px] font-mono text-white/40">
                        {formatTime(event.published_at)}
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-white/90 group-hover:text-white transition-colors leading-snug">
                      {event.title}
                    </h3>

                    <p className="text-xs text-white/50 leading-relaxed max-w-4xl line-clamp-2">
                      {event.summary}
                    </p>
                  </div>

                  {/* Right Column: Affected Assets & Canonical Source */}
                  <div className="flex flex-wrap lg:flex-col lg:items-end justify-between gap-3 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/5">
                    {/* Currency Badges */}
                    <div className="flex items-center gap-1.5">
                      {event.affected_currencies.slice(0, 4).map(curr => (
                        <span
                          key={curr}
                          className="px-2 py-0.5 rounded text-[9px] font-mono font-black bg-blue-500/10 border border-blue-500/20 text-blue-400"
                        >
                          {curr}
                        </span>
                      ))}
                    </div>

                    {/* Source Attribution Link */}
                    <a
                      href={event.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] font-mono text-white/40 hover:text-blue-400 transition-colors"
                      title={`Verified via ${event.source_name}`}
                    >
                      <ShieldCheck className="w-3 h-3 text-emerald-400" />
                      <span className="truncate max-w-[140px]">{event.source_name}</span>
                      <ArrowUpRight className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
};
