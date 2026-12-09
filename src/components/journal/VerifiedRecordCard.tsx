import React, { useState } from 'react';
import { ShieldCheck, Copy, Check, Eye, EyeOff, Share2, ExternalLink, Lock } from 'lucide-react';

interface VerifiedRecordCardProps {
  verificationHash?: string | null;
  traderAlias?: string;
  sampleSize: number;
  winRatePct: number;
  profitFactor: number;
  netPips: number;
  maxDrawdownPct: number;
  totalPnl?: number;
  costOfTiltSaved?: number;
  createdAt?: string;
  isPrivateUnverified?: boolean;
}

export const VerifiedRecordCard: React.FC<VerifiedRecordCardProps> = ({
  verificationHash = null,
  traderAlias = 'Desk Quantitative Operator',
  sampleSize,
  winRatePct,
  profitFactor,
  netPips,
  maxDrawdownPct,
  totalPnl = 0.0,
  costOfTiltSaved = 0.0,
  createdAt = new Date().toISOString(),
  isPrivateUnverified = false
}) => {
  const [maskBalance, setMaskBalance] = useState(true);
  const [copied, setCopied] = useState(false);

  const hasHash = Boolean(verificationHash && verificationHash.length > 10);
  const verifyUrl = hasHash
    ? `${window.location.origin}/journal/verified/${verificationHash!.slice(0, 16)}`
    : `${window.location.origin}/journal`;

  const handleCopy = () => {
    navigator.clipboard.writeText(verifyUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative w-full max-w-xl mx-auto rounded-3xl bg-[#06080D] border border-[#D4AF37]/30 p-6 md:p-8 shadow-[0_0_50px_rgba(212,175,55,0.08)] font-mono overflow-hidden space-y-6">
      {/* Background Sovereign Crest Watermark */}
      <img
        src="/assets/journal/verified-crest.webp"
        alt="IFX Sovereign Crest"
        className="absolute -right-12 -bottom-12 w-72 h-72 opacity-15 pointer-events-none select-none mix-blend-screen"
        loading="lazy"
      />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
        <div className="flex items-center gap-3">
          <img src="/assets/journal/verified-seal.svg" alt="Seal" className="w-8 h-8" />
          <div>
            <div className="flex items-center gap-1.5 text-xs font-black text-[#D4AF37] tracking-wider uppercase">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isPrivateUnverified ? 'PRIVATE TRADEBOOK AUDIT' : 'IFX TRADEBOOK RECORD'}</span>
            </div>
            <div className="text-[10px] text-slate-300">
              {isPrivateUnverified
                ? 'Client Self-Imported Execution History'
                : 'Cryptographically Hashed Execution Log'}
            </div>
          </div>
        </div>

        {/* Balance Masking Toggle */}
        <button
          onClick={() => setMaskBalance(!maskBalance)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0D121D] border border-white/10 text-[11px] text-slate-200 hover:text-white transition-colors"
        >
          {maskBalance ? <EyeOff className="w-3.5 h-3.5 text-[#D4AF37]" /> : <Eye className="w-3.5 h-3.5" />}
          <span>{maskBalance ? 'Balance Masked' : 'Balance Visible'}</span>
        </button>
      </div>

      {/* Operator Metadata */}
      <div className="flex items-center justify-between text-xs">
        <div>
          <div className="text-slate-300 text-[10px] uppercase">
            {isPrivateUnverified ? 'Account Scope' : 'Verified Desk Account'}
          </div>
          <div className="text-[#F8FAFC] font-bold text-sm">{traderAlias}</div>
        </div>
        <div className="text-right">
          <div className="text-slate-300 text-[10px] uppercase">Sample Size</div>
          <div className="text-[#00A3FF] font-bold text-sm">{sampleSize} Realized Trades</div>
        </div>
      </div>

      {/* Metric Bento Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-[#0D121D] border border-white/[0.06] space-y-1">
          <div className="text-[10px] text-slate-300 uppercase">Win Rate</div>
          <div className="text-xl font-black text-[#10B981]">{winRatePct.toFixed(1)}%</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0D121D] border border-white/[0.06] space-y-1">
          <div className="text-[10px] text-slate-300 uppercase">Profit Factor</div>
          <div className="text-xl font-black text-[#D4AF37]">{profitFactor.toFixed(2)}</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0D121D] border border-white/[0.06] space-y-1">
          <div className="text-[10px] text-slate-300 uppercase">Net Yield</div>
          <div className="text-xl font-black text-[#F8FAFC]">
            {maskBalance ? `${netPips > 0 ? '+' : ''}${netPips.toFixed(0)}p` : `$${totalPnl.toFixed(2)}`}
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0D121D] border border-white/[0.06] space-y-1">
          <div className="text-[10px] text-slate-300 uppercase">Max Drawdown</div>
          <div className="text-xl font-black text-[#F59E0B]">{maxDrawdownPct.toFixed(1)}%</div>
        </div>
      </div>

      {/* Cryptographic Hash Bar */}
      <div className="p-3 rounded-xl bg-[#0D121D]/80 border border-white/[0.06] space-y-1 text-xs">
        <div className="flex items-center justify-between text-[10px] text-slate-300 uppercase">
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3 text-[#D4AF37]" />
            <span>{isPrivateUnverified ? 'Import Integrity Fingerprint' : 'SHA-256 State Fingerprint'}</span>
          </span>
          <span>{hasHash ? 'Immutable Ledger Verification' : 'Private Local Record'}</span>
        </div>
        <div className="text-[11px] text-[#D4AF37] truncate font-mono">
          {hasHash ? verificationHash : 'Unpublished (Private to authenticated session)'}
        </div>
      </div>

      {/* Share Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
        <div className="text-[10px] text-slate-300">
          Generated {new Date(createdAt).toLocaleDateString()} | IFXTrades Telemetry Matrix
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-bold text-xs transition-all"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Link Copied!' : 'Share Track Record'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
