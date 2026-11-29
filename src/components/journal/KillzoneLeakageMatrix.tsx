import React from 'react';
import { Clock, AlertOctagon, Flame, ShieldAlert, Award, ArrowUpRight } from 'lucide-react';

export interface SessionData {
  trades: number;
  wins: number;
  win_rate_pct: number;
  pnl: number;
  pips: number;
  expectancy_pips: number;
}

interface KillzoneLeakageMatrixProps {
  costOfTiltUsd: number;
  tiltTradeCount: number;
  sessions: Record<string, SessionData>;
  totalTrades: number;
}

export const KillzoneLeakageMatrix: React.FC<KillzoneLeakageMatrixProps> = ({
  costOfTiltUsd,
  tiltTradeCount,
  sessions,
  totalTrades
}) => {
  const sessionList = [
    { key: 'ASIA_RANGE', label: 'Asia Range', window: '00:00 - 07:00 UTC', color: '#94A3B8' },
    { key: 'LONDON_OPEN', label: 'London Open', window: '07:00 - 12:00 UTC', color: '#D4AF37' },
    { key: 'NY_OVERLAP', label: 'NY Overlap', window: '12:00 - 17:00 UTC', color: '#00A3FF' },
    { key: 'LONDON_CLOSE', label: 'London Close', window: '17:00 - 21:00 UTC', color: '#10B981' },
    { key: 'OFF_SESSION', label: 'Off-Session / Asian Roll', window: '21:00 - 24:00 UTC', color: '#EF4444' }
  ];

  return (
    <div className="w-full rounded-2xl bg-[#06080D] border border-white/[0.08] p-6 space-y-6">
      {/* Exact Cost of Tilt Banner */}
      <div className={`p-5 rounded-xl border font-mono transition-all ${
        costOfTiltUsd > 0
          ? 'bg-[#EF4444]/10 border-[#EF4444]/30'
          : 'bg-[#10B981]/10 border-[#10B981]/30'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-lg ${costOfTiltUsd > 0 ? 'bg-[#EF4444]/20 text-[#EF4444]' : 'bg-[#10B981]/20 text-[#10B981]'}`}>
              {costOfTiltUsd > 0 ? <AlertOctagon className="w-6 h-6 animate-pulse" /> : <Award className="w-6 h-6" />}
            </div>
            <div>
              <div className="text-[10px] text-white/50 uppercase tracking-widest">
                BEHAVIORAL RISK TELEMETRY
              </div>
              <h4 className="text-xl font-black text-[#F8FAFC] uppercase tracking-wide">
                {costOfTiltUsd > 0 ? 'Exact Cost of Tilt' : 'Zero Capital Leakage Confirmed'}
              </h4>
            </div>
          </div>

          <div className="text-right">
            <div className={`text-2xl font-black ${costOfTiltUsd > 0 ? 'text-[#EF4444]' : 'text-[#10B981]'}`}>
              {costOfTiltUsd > 0 ? `-$${Number(costOfTiltUsd).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '$0.00 Lost to Tilt'}
            </div>
            <div className="text-[11px] text-slate-300">
              {costOfTiltUsd > 0
                ? `Lost across ${tiltTradeCount} trades violating Stop-Loss or revenge sizing rules.`
                : '100% of trades adhered strictly to hard Stop-Loss parameters.'}
            </div>
          </div>
        </div>
      </div>

      {/* 24x5 Killzone Edge Matrix Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#00A3FF]/10 border border-[#00A3FF]/30 text-[#00A3FF] text-[10px] font-mono uppercase tracking-widest">
          <Clock className="w-3.5 h-3.5" />
          <span>24x5 Session Telemetry Matrix</span>
        </div>
        <h3 className="text-lg font-black text-[#F8FAFC] uppercase tracking-wide mt-1">
          Execution Edge by Killzone (UTC)
        </h3>
        <p className="text-xs text-slate-300 font-mono">
          Isolate where your mathematical edge flourishes and where off-session slippage causes negative expectancy.
        </p>
      </div>

      {/* Grid of Sessions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 font-mono">
        {sessionList.map(s => {
          const data = sessions[s.key] || {
            trades: 0,
            wins: 0,
            win_rate_pct: 0,
            pnl: 0,
            pips: 0,
            expectancy_pips: 0
          };

          const isProfitable = data.pnl > 0;
          const hasTrades = data.trades > 0;

          return (
            <div
              key={s.key}
              className="p-4 rounded-xl bg-[#0D121D] border border-white/[0.06] hover:border-[#D4AF37]/30 transition-all space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#F8FAFC]" style={{ color: s.color }}>
                  {s.label}
                </span>
                <span className="text-[9px] text-slate-300">{data.trades} trades</span>
              </div>

              <div className="text-[10px] text-white/40">{s.window}</div>

              <div className="space-y-1.5 pt-1 border-t border-white/[0.04]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/40">Win Rate:</span>
                  <span className={`font-bold ${data.win_rate_pct >= 50 ? 'text-[#10B981]' : 'text-white/60'}`}>
                    {hasTrades ? `${data.win_rate_pct}%` : ' - '}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/40">Net PnL:</span>
                  <span className={`font-bold ${isProfitable ? 'text-[#10B981]' : data.pnl < 0 ? 'text-[#EF4444]' : 'text-white/40'}`}>
                    {hasTrades ? `${isProfitable ? '+' : ''}$${data.pnl.toFixed(0)}` : ' - '}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-white/40">Expectancy:</span>
                  <span className="text-[#D4AF37] font-bold">
                    {hasTrades ? `${data.expectancy_pips > 0 ? '+' : ''}${data.expectancy_pips}p` : ' - '}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
