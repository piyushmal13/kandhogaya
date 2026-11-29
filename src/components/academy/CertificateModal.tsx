import React, { useState } from "react";
import { Award, Check, Copy, Printer, X } from "lucide-react";

interface CertificateModalProps {
  trackTitle: string;
  trackNumber: string;
  onClose: () => void;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  trackTitle,
  trackNumber,
  onClose,
}) => {
  const [traderName, setTraderName] = useState("Desk Trader");
  const [copied, setCopied] = useState(false);

  const issueDate = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const certId = `IFX-${trackNumber.replace(/\s+/g, "").toUpperCase()}-${new Date().getFullYear()}-${String(
    Math.abs(
      Array.from(traderName + trackTitle).reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
    ) % 9000 + 1000
  )}`;

  const handleCopyId = () => {
    navigator.clipboard?.writeText(`${certId} | ${traderName} | ${trackTitle}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#0D121D] border border-[#D4AF37]/40 p-5 sm:p-8 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close certificate modal"
          className="absolute right-4 top-4 p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pr-8">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF37]">
              IFXTrades Quantitative Academy
            </span>
            <h3 className="text-lg sm:text-xl font-bold text-white">
              Certificate of Track Completion
            </h3>
          </div>
          <div className="w-full sm:w-56">
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
              Recipient Name
            </label>
            <input
              type="text"
              value={traderName}
              onChange={(e) => setTraderName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full rounded-lg bg-[#06080D] border border-white/15 px-3 py-1.5 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>
        </div>

        {/* Certificate Preview Card */}
        <div className="rounded-xl bg-[#06080D] border-2 border-[#D4AF37]/50 p-6 sm:p-10 text-center space-y-5 relative overflow-hidden">
          <div className="flex items-center justify-center gap-2 text-[#D4AF37]">
            <Award className="w-6 h-6" />
            <span className="text-xs font-mono font-bold uppercase tracking-[0.25em]">
              IFXTrades Academy | Est. 2018
            </span>
          </div>

          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              This certifies that
            </p>
            <h4 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {traderName.trim() || "Desk Trader"}
            </h4>
            <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
              has completed all lessons and risk-discipline checkpoints for
            </p>
            <div className="text-base sm:text-lg font-bold text-[#D4AF37]">
              {trackNumber}: {trackTitle}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
            <span>Issued: {issueDate}</span>
            <span className="text-[#D4AF37]">Certificate ID: {certId}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={handleCopyId}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied ID" : "Copy Certificate ID"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] text-xs font-black uppercase tracking-wider cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>
    </div>
  );
};
