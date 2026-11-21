import React, { useState } from "react";
import { 
  BookOpen, 
  Upload, 
  FileText, 
  TrendingUp, 
  ShieldCheck, 
  PieChart, 
  Layers, 
  CheckCircle2, 
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
  DollarSign
} from "lucide-react";
import { TradeExecution, calculatePerformanceMetrics, PerformanceMetrics } from "../lib/forexMath";
import { parseMt4HtmlStatement } from "../lib/parsers/mt4StatementParser";
import { parseCsvStatement } from "../lib/parsers/csvStatementParser";

// Default starting trades to demonstrate instant usability
const INITIAL_DEMO_TRADES: TradeExecution[] = [
  { ticket: '782910', symbol: 'EURUSD', direction: 'BUY', lots: 1.0, openTime: '2026-03-01T08:00:00Z', closeTime: '2026-03-01T14:30:00Z', openPrice: 1.0840, closePrice: 1.0890, pnl: 500.00, notes: 'London session breakout' },
  { ticket: '782911', symbol: 'GBPUSD', direction: 'SELL', lots: 1.0, openTime: '2026-03-02T09:15:00Z', closeTime: '2026-03-02T16:00:00Z', openPrice: 1.2980, closePrice: 1.3010, pnl: -300.00, notes: 'Stopped out before NY open' },
  { ticket: '782912', symbol: 'XAUUSD', direction: 'BUY', lots: 0.5, openTime: '2026-03-03T10:00:00Z', closeTime: '2026-03-03T18:00:00Z', openPrice: 2710.0, closePrice: 2726.0, pnl: 800.00, notes: 'Fed rate pause liquidity grab' },
  { ticket: '782913', symbol: 'USDJPY', direction: 'BUY', lots: 1.0, openTime: '2026-03-04T08:30:00Z', closeTime: '2026-03-04T12:00:00Z', openPrice: 154.50, closePrice: 154.10, pnl: -400.00, notes: 'BoJ verbal intervention' },
  { ticket: '782914', symbol: 'AUDUSD', direction: 'BUY', lots: 1.0, openTime: '2026-03-05T08:00:00Z', closeTime: '2026-03-05T15:00:00Z', openPrice: 0.6520, closePrice: 0.6580, pnl: 600.00, notes: 'Asian range expansion' }
];

export const TradingJournal: React.FC = () => {
  const [trades, setTrades] = useState<TradeExecution[]>(INITIAL_DEMO_TRADES);
  const [startingBalance, setStartingBalance] = useState<number>(10000.00);
  const [activeTab, setActiveTab] = useState<'log' | 'analytics' | 'import'>('log');
  const [importNotice, setImportNotice] = useState<string | null>(null);

  // Compute deterministic metrics
  const metrics: PerformanceMetrics = calculatePerformanceMetrics(startingBalance, trades);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      if (file.name.endsWith('.htm') || file.name.endsWith('.html')) {
        const parsed = parseMt4HtmlStatement(content);
        if (parsed.trades.length > 0) {
          setTrades(parsed.trades);
          setImportNotice(`Successfully imported ${parsed.trades.length} trades from MT4 Statement.`);
          setActiveTab('log');
        } else {
          setImportNotice('No valid trades found in MT4 HTML file.');
        }
      } else if (file.name.endsWith('.csv')) {
        const parsed = parseCsvStatement(content);
        if (parsed.trades.length > 0) {
          setTrades(parsed.trades);
          setImportNotice(`Successfully imported ${parsed.trades.length} trades from CSV.`);
          setActiveTab('log');
        } else {
          setImportNotice('No valid trades found in CSV file.');
        }
      } else {
        setImportNotice('Unsupported format. Please upload MT4/MT5 .html or .csv.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#06080D] text-[#CBD5E1] pt-28 pb-20 selection:bg-[#D4AF37]/30 selection:text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        
        {/* Header Hero Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-widest">
              <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
              Systematic Execution Diary
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-[#F8FAFC] tracking-tight uppercase">
              Advanced Trading <br />
              <span className="italic font-serif text-[#D4AF37]">Journal &amp; Analytics.</span>
            </h1>
            <p className="text-xs sm:text-sm text-white/60 max-w-xl">
              Track executions, audit drawdowns, and import MT4/MT5 statements. Deterministic financial metrics with zero AI hallucination.
            </p>
          </div>

          {/* Quick Import Button */}
          <div className="flex items-center gap-3">
            <label className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-bold text-xs uppercase tracking-widest transition-all shadow-lg shadow-[#D4AF37]/20 flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              Import Statement
              <input type="file" accept=".htm,.html,.csv" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Import Notification Banner */}
        {importNotice && (
          <div className="p-4 rounded-xl bg-[#0D121D] border border-[#D4AF37]/40 flex items-center justify-between gap-4 text-xs font-mono text-white">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{importNotice}</span>
            </div>
            <button onClick={() => setImportNotice(null)} className="text-white/40 hover:text-white cursor-pointer">Dismiss</button>
          </div>
        )}

        {/* 4-KPI Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-1">
            <div className="text-[11px] font-mono uppercase text-white/40">Net Realized P&amp;L</div>
            <div className={`text-2xl font-black font-mono ${metrics.netRealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {metrics.netRealizedPnL >= 0 ? `+$${metrics.netRealizedPnL.toFixed(2)}` : `-$${Math.abs(metrics.netRealizedPnL).toFixed(2)}`}
            </div>
            <div className="text-[10px] text-white/50 font-mono">Starting: ${metrics.startingBalance.toFixed(2)}</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-1">
            <div className="text-[11px] font-mono uppercase text-white/40">Win Rate</div>
            <div className="text-2xl font-black font-mono text-[#D4AF37]">
              {metrics.winRate}%
            </div>
            <div className="text-[10px] text-white/50 font-mono">{metrics.winningTrades}W / {metrics.losingTrades}L ({metrics.totalTrades} Total)</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-1">
            <div className="text-[11px] font-mono uppercase text-white/40">Profit Factor</div>
            <div className="text-2xl font-black font-mono text-white">
              {metrics.profitFactor === Infinity ? '100% Win' : metrics.profitFactor.toFixed(2)}
            </div>
            <div className="text-[10px] text-white/50 font-mono">Gross Win: ${metrics.totalGrossProfit.toFixed(0)}</div>
          </div>

          <div className="p-5 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-1">
            <div className="text-[11px] font-mono uppercase text-white/40">Max Drawdown</div>
            <div className="text-2xl font-black font-mono text-rose-400">
              {metrics.maxDrawdownPercent}%
            </div>
            <div className="text-[10px] text-white/50 font-mono">-${metrics.maxDrawdownDollar.toFixed(2)} Peak-to-Valley</div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-white/[0.08] space-x-6">
          <button
            onClick={() => setActiveTab('log')}
            className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
              activeTab === 'log'
                ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            Trade Execution Log ({trades.length})
          </button>
          <button
            onClick={() => setActiveTab('analytics')}
            className={`pb-3 text-xs uppercase tracking-wider font-bold transition-all cursor-pointer ${
              activeTab === 'analytics'
                ? 'border-b-2 border-[#D4AF37] text-[#D4AF37]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            Equity &amp; Drawdown Analytics
          </button>
        </div>

        {/* Tab Content: Execution Log */}
        {activeTab === 'log' && (
          <div className="rounded-2xl bg-[#0D121D] border border-white/[0.08] overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-[#06080D]/80 border-b border-white/[0.08] text-white/40 uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Ticket</th>
                    <th className="py-3 px-4">Symbol</th>
                    <th className="py-3 px-4">Side</th>
                    <th className="py-3 px-4">Lots</th>
                    <th className="py-3 px-4">Open Price</th>
                    <th className="py-3 px-4">Close Price</th>
                    <th className="py-3 px-4 text-right">Realized P&amp;L</th>
                    <th className="py-3 px-4">Strategy Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.04]">
                  {trades.map((t, idx) => (
                    <tr key={t.ticket || idx} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 text-white/40">#{t.ticket || idx + 1}</td>
                      <td className="py-3 px-4 font-bold text-white">{t.symbol}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${t.direction === 'BUY' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'}`}>
                          {t.direction}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-white/80">{t.lots.toFixed(2)}</td>
                      <td className="py-3 px-4 text-white/60">{t.openPrice.toFixed(4)}</td>
                      <td className="py-3 px-4 text-white/60">{t.closePrice.toFixed(4)}</td>
                      <td className={`py-3 px-4 text-right font-bold ${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {t.pnl >= 0 ? `+$${t.pnl.toFixed(2)}` : `-$${Math.abs(t.pnl).toFixed(2)}`}
                      </td>
                      <td className="py-3 px-4 text-white/50 text-[11px] truncate max-w-xs">{t.notes || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab Content: Analytics */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-[#0D121D] border border-white/[0.08] space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-white">Equity Curve Simulation</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-[#06080D]/80 border-b border-white/[0.08] text-white/40 uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">Step</th>
                      <th className="py-2.5 px-3">Symbol</th>
                      <th className="py-2.5 px-3">Trade PnL</th>
                      <th className="py-2.5 px-3">Account Balance</th>
                      <th className="py-2.5 px-3">Running Peak</th>
                      <th className="py-2.5 px-3 text-right">Drawdown %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {metrics.equityCurve.map((point) => (
                      <tr key={point.step} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 px-3 text-white/40">Step {point.step}</td>
                        <td className="py-2.5 px-3 text-white font-bold">{point.symbol || 'Initial'}</td>
                        <td className={`py-2.5 px-3 font-bold ${point.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {point.pnl === 0 ? '$0.00' : point.pnl > 0 ? `+$${point.pnl.toFixed(2)}` : `-$${Math.abs(point.pnl).toFixed(2)}`}
                        </td>
                        <td className="py-2.5 px-3 text-white">${point.balance.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-white/50">${point.peak.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right text-rose-400">{point.drawdownPercent.toFixed(2)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default TradingJournal;
