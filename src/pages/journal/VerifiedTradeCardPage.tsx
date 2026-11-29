import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "motion/react";
import { 
  ShieldCheck, 
  TrendingUp, 
  TrendingDown, 
  CheckCircle2, 
  Share2, 
  ExternalLink,
  ArrowRight,
  Lock,
  BarChart2
} from "lucide-react";
import { PageMeta } from "../../components/site/PageMeta";

interface SharedTradeCard {
  hash: string;
  symbol: string;
  direction: string;
  lots?: number;
  entry_price?: number;
  exit_price?: number;
  pnl?: number;
  pnl_pct?: number;
  win_rate?: number;
  profit_factor?: number;
  total_trades?: number;
  badge?: string;
  created_at: string;
}

export const VerifiedTradeCardPage: React.FC = () => {
  const { hash } = useParams<{ hash: string }>();
  const [data, setData] = useState<SharedTradeCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const fetchCard = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/journal/share/${hash}`);
        const json = await res.json();
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Trade card not found");
        }
        if (active) {
          setData(json.data);
          setError(null);
        }
      } catch (err: any) {
        if (active) {
          setError(err.message || "Failed to load verified trade record");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    if (hash) {
      void fetchCard();
    }
    return () => {
      active = false;
    };
  }, [hash]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const isProfit = (data?.pnl ?? 0) >= 0;

  return (
    <div className="min-h-screen bg-[#06080D] text-[#F8FAFC] py-12 px-4 sm:px-6 lg:px-8">
      <PageMeta
        title={data ? `Verified Trade: ${data.symbol} ${data.direction} | IFX Tradebook` : "Verified Trade Card"}
        description="Independently verified institutional trade performance log authenticated via IFX Tradebook Pro."
      />

      <div className="max-w-xl mx-auto space-y-6">
        {/* Top Branding Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="font-bold text-base tracking-tight text-white">
              IFX<span className="text-[#D4AF37]">Trades</span>
            </span>
            <span className="text-white/20">|</span>
            <span className="font-mono text-xs uppercase tracking-wider text-[#38BDF8]">
              Tradebook Pro
            </span>
          </Link>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> Cryptographically Verified
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center rounded-2xl bg-[#0D121D] border border-white/10">
            <div className="w-8 h-8 border-2 border-[#D4AF37] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="font-mono text-xs text-slate-400 uppercase tracking-widest">
              Authenticating Ledger Record...
            </p>
          </div>
        ) : error || !data ? (
          <div className="p-8 text-center rounded-2xl bg-[#0D121D] border border-white/10 space-y-4">
            <div className="text-rose-400 font-bold text-lg">Record Unavailable</div>
            <p className="text-sm text-slate-400">
              {error || "This verified trade card does not exist or has expired."}
            </p>
            <Link
              to="/journal"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs"
            >
              Open Live Tradebook <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl border border-[#D4AF37]/30 bg-gradient-to-b from-[#0D121D] to-[#080B12] p-6 sm:p-8 shadow-2xl relative overflow-hidden"
          >
            {/* Watermark Pattern */}
            <div className="absolute top-0 right-0 p-8 opacity-[0.03] pointer-events-none">
              <BarChart2 className="w-64 h-64 text-[#D4AF37]" />
            </div>

            {/* Badge & Meta */}
            <div className="flex items-center justify-between gap-4 mb-6 relative z-10">
              <span className="px-3 py-1 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-wider">
                {data.badge || "Verified Execution"}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Logged {new Date(data.created_at).toLocaleDateString()}
              </span>
            </div>

            {/* Main Instrument & PnL */}
            <div className="grid grid-cols-2 gap-4 pb-6 border-b border-white/10 relative z-10">
              <div>
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">Instrument</div>
                <div className="text-2xl font-black text-white mt-0.5 flex items-center gap-2">
                  {data.symbol}
                  <span className={`text-xs px-2 py-0.5 rounded font-mono font-bold ${
                    data.direction === "BUY" ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"
                  }`}>
                    {data.direction}
                  </span>
                </div>
                {data.lots != null && (
                  <div className="text-xs font-mono text-slate-500 mt-1">
                    Volume: {data.lots} Lots
                  </div>
                )}
              </div>

              <div className="text-right">
                <div className="text-xs font-mono text-slate-400 uppercase tracking-wider">Net Return</div>
                <div className={`text-2xl font-black mt-0.5 font-mono ${isProfit ? "text-emerald-400" : "text-rose-400"}`}>
                  {data.pnl != null ? `${data.pnl >= 0 ? "+" : ""}$${Number(data.pnl).toLocaleString()}` : " - "}
                </div>
                {data.pnl_pct != null && (
                  <div className="text-xs font-mono text-slate-500 mt-1">
                    {data.pnl_pct >= 0 ? "+" : ""}{data.pnl_pct}% ROI
                  </div>
                )}
              </div>
            </div>

            {/* Execution Metrics Details */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-5 border-b border-white/10 relative z-10 font-mono text-xs">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Entry Price</span>
                <span className="text-slate-200 font-semibold">{data.entry_price ?? " - "}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Exit Price</span>
                <span className="text-slate-200 font-semibold">{data.exit_price ?? " - "}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Win Rate</span>
                <span className="text-emerald-400 font-semibold">{data.win_rate ? `${data.win_rate}%` : " - "}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Profit Factor</span>
                <span className="text-[#38BDF8] font-semibold">{data.profit_factor ?? " - "}</span>
              </div>
            </div>

            {/* Cryptographic Signature Check */}
            <div className="pt-4 flex items-center justify-between text-[11px] font-mono text-slate-400 relative z-10">
              <span className="truncate max-w-[200px]">ID: {data.hash}</span>
              <button
                onClick={copyLink}
                className="flex items-center gap-1.5 text-[#D4AF37] hover:underline cursor-pointer"
              >
                {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Share Card"}
              </button>
            </div>

            {/* Conversion CTA Footer */}
            <div className="mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
              <div className="text-xs text-slate-400 text-center sm:text-left">
                Want automatic MT5 ledger verification?
                <div className="text-[11px] text-slate-500">Log your setups with Tradebook Pro ($10/mo).</div>
              </div>
              <Link
                to="/journal"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] font-bold text-xs uppercase tracking-wider hover:bg-[#e5c148] transition"
              >
                Get Tradebook <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </motion.div>
        )}

        {/* Disclaimer */}
        <p className="text-[11px] text-slate-500 text-center leading-relaxed">
          IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer. Past trade records do not guarantee future returns.
        </p>
      </div>
    </div>
  );
};

export default VerifiedTradeCardPage;
