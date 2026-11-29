import { useState } from "react";
import {
  Wallet,
  ArrowRight,
  Copy,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { USDT_NETWORKS } from "@/config/cryptoAddresses";

interface GuideStep {
  number: number;
  title: string;
  description: string;
  icon: LucideIcon;
  details: string[];
  warning?: string;
}

const PAYMENT_STEPS: GuideStep[] = [
  {
    number: 1,
    title: "Select Stablecoin Network",
    description: "Choose USDT (TRC20), USDT (BEP20), or USDC (Polygon) depending on your exchange or self-custody wallet.",
    icon: Wallet,
    details: [
      "USDT (TRC20): Fast confirmation across Binance, OKX, Bybit, and Tron wallets.",
      "USDT (BEP20): Low BNB gas overhead (~$0.08) across MetaMask, Trust Wallet, and BSC exchanges.",
      "USDC (Polygon): Ultra-low gas (~$0.01) across Polygon PoS wallets.",
    ],
  },
  {
    number: 2,
    title: "Scan QR or Copy Treasury Address",
    description: "Copy the verified IFXTrades treasury address or scan the QR code directly from your mobile wallet.",
    icon: Copy,
    details: [
      "Always use the integrated Copy button or QR scanner  -  never type hexadecimal addresses manually.",
      "Verify that your withdrawal network matches the chosen rail identically.",
    ],
    warning: "Cross-chain transfers sent on the wrong network (e.g. ERC20 to TRC20) are irrecoverable.",
  },
  {
    number: 3,
    title: "Submit On-Chain TXID for Verification",
    description: "Paste your 64-character Transaction Hash (TXID) and email to verify settlement against public RPC nodes.",
    icon: ArrowRight,
    details: [
      "Public BSC/Polygon JSON-RPC and TronScan nodes confirm receipt mathematically.",
      "No middleman card processor or fiat banking intermediary is required.",
    ],
  },
];

export const PaymentGuide = () => {
  const [expandedStep, setExpandedStep] = useState<number | null>(1);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#D4AF37]">
        <ShieldCheck className="h-4 w-4" /> Non-Custodial Settlement Guide
      </div>

      <div className="space-y-2.5">
        {PAYMENT_STEPS.map((step) => {
          const isOpen = expandedStep === step.number;
          const Icon = step.icon;
          return (
            <div key={step.number} className="rounded-xl border border-white/10 bg-[#06080D] overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandedStep(isOpen ? null : step.number)}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37]/10 text-[#D4AF37]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-white">
                      {step.number}. {step.title}
                    </div>
                    <div className="text-[11px] text-slate-400">{step.description}</div>
                  </div>
                </div>
                {isOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
              </button>
              {isOpen && (
                <div className="border-t border-white/10 px-4 py-3 space-y-2 text-xs text-slate-300">
                  {step.details.map((d) => (
                    <div key={d} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{d}</span>
                    </div>
                  ))}
                  {step.warning && (
                    <p className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
                      {step.warning}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2">
        {USDT_NETWORKS.map((n) => (
          <div key={n.id} className="rounded-lg border border-white/10 bg-[#06080D] p-2.5 text-center">
            <div className={`font-mono text-[10px] font-bold ${n.color}`}>{n.name}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">{n.estimatedTime}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
