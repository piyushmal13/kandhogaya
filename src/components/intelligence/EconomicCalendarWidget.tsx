/**
 * iFXTrades OS  -  Canonical Economic Calendar Component
 * Location: /src/components/intelligence/EconomicCalendarWidget.tsx
 * 
 * Displays Phase 4 structured macroeconomic calendar releases.
 * Distinguishes Scheduled, Actual, Revised, and Unavailable states.
 * Absolute zero tolerance for guessed or synthetic numbers.
 */

import React, { useState } from 'react';
import { Calendar, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { EconomicRelease } from '../../../ifx-os/website/contracts/types';

interface EconomicCalendarWidgetProps {
  releases: EconomicRelease[];
  isLoading?: boolean;
}

export const EconomicCalendarWidget: React.FC<EconomicCalendarWidgetProps> = ({
  releases,
  isLoading = false
}) => {
  const [filter, setFilter] = useState<'ALL' | 'HIGH'>('ALL');

  const filteredReleases = releases.filter(r => {
    if (filter === 'HIGH') {
      return r.impact === 'high' || r.impact === 'extreme';
    }
    return true;
  });

  const getImpactBadge = (impact: string) => {
    switch (impact) {
      case 'extreme':
        return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
      case 'high':
        return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      case 'medium':
        return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
      default:
        return 'text-zinc-400 bg-zinc-500/10 border-zinc-500/20';
    }
  };

  const formatDateTime = (iso: string) => {
    try {
      const d = new Date(iso);
      const date = d.toLocaleDateString([], { month: 'short', day: 'numeric', timeZone: 'UTC' });
      const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
      return `${date} • ${time} UTC`;
    } catch {
      return 'Scheduled';
    }
  };

  const formatNumber = (val: number | null, unit: string | null = '') => {
    if (val === null || val === undefined) return ' - ';
    return `${val}${unit || ''}`;
  };

  return (
    <div className="w-full bg-[#03060C] border border-white/5 rounded-2xl p-6 sm:p-8 backdrop-blur-xl relative overflow-hidden shadow-2xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-[10px] font-mono font-black uppercase tracking-[0.3em] text-blue-400">
              Macroeconomic Schedule
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-white font-sans">
            Economic Calendar
          </h2>
          <p className="text-xs text-white/40">
            Authoritative macroeconomic prints sourced directly from national statistical offices and central banks.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 self-start sm:self-auto p-1 bg-white/[0.03] border border-white/5 rounded-xl text-xs font-mono">
          <button
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1 rounded-lg transition-colors ${
              filter === 'ALL' ? 'bg-white/10 text-white font-bold' : 'text-white/40 hover:text-white'
            }`}
          >
            All Releases
          </button>
          <button
            onClick={() => setFilter('HIGH')}
            className={`px-3 py-1 rounded-lg transition-colors ${
              filter === 'HIGH' ? 'bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30' : 'text-white/40 hover:text-white'
            }`}
          >
            High Impact
          </button>
        </div>
      </div>

      {/* Table / List */}
      <div className="mt-6 overflow-x-auto">
        {isLoading ? (
          <div className="py-12 text-center text-xs font-mono text-white/30 animate-pulse">
            Loading canonical calendar releases...
          </div>
        ) : filteredReleases.length === 0 ? (
          <div className="py-12 text-center text-xs font-mono text-white/30">
            No releases match current filter criteria.
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-white/5 text-[10px] font-mono uppercase tracking-wider text-white/35">
                <th className="py-3 px-4">Date / Time</th>
                <th className="py-3 px-4">Currency</th>
                <th className="py-3 px-4">Event</th>
                <th className="py-3 px-4 text-center">Impact</th>
                <th className="py-3 px-4 text-right">Actual</th>
                <th className="py-3 px-4 text-right">Forecast</th>
                <th className="py-3 px-4 text-right">Previous</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.03] text-xs font-mono">
              {filteredReleases.map(item => (
                <tr key={item.id} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 px-4 text-white/60 whitespace-nowrap">
                    {formatDateTime(item.scheduled_time)}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-bold text-white/80">
                      {item.currency}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-sans font-medium text-white/90">
                    <div className="flex flex-col">
                      <span>{item.event_name}</span>
                      <span className="text-[10px] font-mono text-white/30">{item.source}</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-center">
                    <span className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold border ${getImpactBadge(item.impact)}`}>
                      {item.impact}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold">
                    {item.is_released ? (
                      <span className="text-emerald-400">
                        {formatNumber(item.actual, item.unit)}
                      </span>
                    ) : (
                      <span className="text-white/20"> - </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right text-white/50">
                    {formatNumber(item.forecast, item.unit)}
                  </td>
                  <td className="py-3.5 px-4 text-right text-white/40">
                    <div className="flex flex-col items-end">
                      <span>{formatNumber(item.previous, item.unit)}</span>
                      {item.revised_previous !== null && (
                        <span className="text-[9px] text-amber-400/80">
                          Rev: {formatNumber(item.revised_previous, item.unit)}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Transparency Notice */}
      <div className="mt-6 pt-4 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between text-[10px] font-mono text-white/40 gap-2">
        <span>Numbers reflect certified official statistics. Revisions highlighted in amber.</span>
        <span className="text-emerald-400/70">Deterministic Provenance Maintained</span>
      </div>
    </div>
  );
};
