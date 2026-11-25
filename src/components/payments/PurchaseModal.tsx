import { useState, useEffect } from "react";
import { X, CheckCircle2, ShieldCheck, Wallet } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { CryptoPaymentFlow } from "./CryptoPaymentFlow";

interface PurchaseModalProps {
  plan: string;
  amount: number;
  productId?: string;
  downloadUrl?: string;
  onClose: () => void;
  onUnlocked?: () => void;
  cartItems?: { id: string; productId: string; name: string; plan: string; price: number }[];
}

export const PurchaseModal = ({
  plan,
  amount,
  productId = "tradebook_10_pass",
  onClose,
  onUnlocked,
}: PurchaseModalProps) => {
  const { user } = useAuth();
  const [completed, setCompleted] = useState<{
    verified: boolean;
    status: string;
    tx_hash: string;
    network: string;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSuccess = (res: { verified: boolean; status: string; tx_hash: string; network: string }) => {
    setCompleted(res);
    if (res.verified) {
      localStorage.setItem("ifx_tradebook_unlocked", JSON.stringify({
        productId,
        txHash: res.tx_hash,
        unlockedAt: new Date().toISOString(),
      }));
      onUnlocked?.();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md">
      <div className="relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <Wallet className="h-3.5 w-3.5" /> Non-Custodial Crypto Settlement
            </div>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-white">
              {plan} — ${amount}.00 USD
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settlement modal"
            className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {completed ? (
            <div className="space-y-6 py-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-white">
                  {completed.verified ? "On-Chain Payment Verified" : "Settlement Reference Submitted"}
                </h3>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-400">
                  {completed.verified
                    ? "Your stablecoin transfer is confirmed on-chain. Your entitlement has been activated for this account."
                    : "Your transaction hash has been queued for block confirmation audit. Access activates automatically upon confirmation."}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 text-left font-mono text-xs text-slate-300 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Rail</span>
                  <span>{completed.network}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="text-emerald-400 uppercase">{completed.status}</span>
                </div>
                <div className="pt-1">
                  <span className="block text-[10px] text-slate-500">TXID</span>
                  <span className="break-all text-[11px] text-white">{completed.tx_hash}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[#D4AF37] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#06080D] hover:bg-[#E8CC91] transition"
              >
                Continue to Terminal
              </button>
            </div>
          ) : (
            <CryptoPaymentFlow
              amount={amount}
              productId={productId}
              userEmail={user?.email || ""}
              onSuccess={handleSuccess}
            />
          )}
        </div>

        {/* Footer Legal */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#06080D] px-6 py-3 text-[10px] font-mono text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Verified via Public RPC (Zero-Custody)
          </span>
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
            Settlement Terms
          </a>
        </div>
      </div>
    </div>
  );
};
