import { useState, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  Copy,
  Check,
  AlertTriangle,
  ShieldCheck,
  Clock,
  Fuel,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { USDT_NETWORKS, type CryptoNetwork } from "@/config/cryptoAddresses";

interface CryptoPaymentFlowProps {
  amount: number;
  productId?: string;
  userEmail?: string;
  onSuccess?: (result: { verified: boolean; status: string; tx_hash: string; network: string }) => void;
}

export const CryptoPaymentFlow = ({
  amount,
  productId = "tradebook_10_pass",
  userEmail = "",
  onSuccess,
}: CryptoPaymentFlowProps) => {
  const [selectedNetwork, setSelectedNetwork] = useState<CryptoNetwork>(USDT_NETWORKS[0]);
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState(userEmail);
  const [txHash, setTxHash] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [invoiceInfo, setInvoiceInfo] = useState<{
    order_id?: string;
    invoice_url?: string;
    message?: string;
    mode?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleLaunchNowPayments = async () => {
    setError(null);
    setStatusMessage(null);
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address above to generate your automated crypto invoice.");
      return;
    }
    setCreatingInvoice(true);
    try {
      const res = await fetch("/api/payments/nowpayments/create-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          product_id: productId,
          amount_usd: amount,
          network: selectedNetwork.id,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setError(json?.error || "Unable to create automated payment invoice.");
        return;
      }
      const d = json.data || {};
      setInvoiceInfo(d);
      if (d.invoice_url && /^https?:\/\//i.test(d.invoice_url)) {
        window.open(d.invoice_url, "_blank", "noopener,noreferrer");
        setStatusMessage(`Automated invoice ${d.order_id} opened. Access unlocks via IPN once confirmed.`);
      } else {
        setStatusMessage(d.message || "Direct USDT/USDC settlement ready below.");
      }
    } catch {
      setError("Network error reaching crypto gateway.");
    } finally {
      setCreatingInvoice(false);
    }
  };

  const handleCopy = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, []);

  const handleVerifyTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address so your access pass can be issued.");
      return;
    }
    if (!txHash.trim() || txHash.trim().length < 16) {
      setError("Paste the on-chain Transaction Hash (TXID) from your wallet.");
      return;
    }

    setVerifying(true);
    try {
      const res = await fetch("/api/payments/verify-crypto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          network: selectedNetwork.id,
          tx_hash: txHash.trim(),
          email: email.trim().toLowerCase(),
          product_id: productId,
          amount_usd: amount,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || json.data?.reason || "Transaction verification failed.");
        return;
      }

      const payload = json.data;
      setStatusMessage(
        payload.verified
          ? `On-chain verified ($${payload.amount_observed_usd || amount}). Tradebook Pro unlocked.`
          : `TXID recorded in audit queue: ${payload.reason}`
      );
      onSuccess?.({
        verified: Boolean(payload.verified),
        status: payload.status,
        tx_hash: payload.tx_hash,
        network: payload.network,
      });
    } catch {
      setError("Verification service temporarily unavailable. Please retry.");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Network Pills */}
      <div>
        <div className="mb-2 text-[10px] font-mono uppercase tracking-[0.18em] text-slate-400">
          Select Stablecoin Rail
        </div>
        <div className="grid grid-cols-3 gap-2">
          {USDT_NETWORKS.map((net) => {
            const active = selectedNetwork.id === net.id;
            return (
              <button
                key={net.id}
                type="button"
                onClick={() => {
                  setSelectedNetwork(net);
                  setError(null);
                }}
                className={`rounded-xl border px-3 py-3 text-left transition ${
                  active
                    ? "border-[#D4AF37] bg-[#D4AF37]/10 text-white"
                    : "border-white/10 bg-[#06080D] text-slate-400 hover:border-white/25 hover:text-white"
                }`}
              >
                <div className="font-mono text-[10px] font-bold uppercase text-[#D4AF37]">
                  {net.asset}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white">{net.name}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* QR + Deposit Address Card */}
      <div className="grid gap-5 rounded-2xl border border-white/10 bg-[#06080D] p-5 sm:grid-cols-[140px_1fr] sm:items-center">
        <div className="mx-auto flex h-[132px] w-[132px] items-center justify-center rounded-xl bg-white p-2.5">
          <QRCodeSVG
            value={selectedNetwork.address}
            size={112}
            bgColor="#FFFFFF"
            fgColor="#06080D"
            level="M"
          />
        </div>

        <div className="space-y-3 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-slate-400">
              Send Exactly
            </span>
            <span className="font-mono text-xl font-bold text-[#F8FAFC] tabular-nums">
              ${amount}.00 {selectedNetwork.asset}
            </span>
          </div>

          <div>
            <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-slate-500">
              {selectedNetwork.fullName} Treasury Address
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg border border-white/10 bg-[#0D121D] px-3 py-2 font-mono text-xs text-white select-all">
                {selectedNetwork.address}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(selectedNetwork.address)}
                aria-label="Copy deposit address"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#06080D] transition"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-[10px] font-mono text-slate-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3 text-[#38BDF8]" /> {selectedNetwork.estimatedTime}
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3 w-3 text-emerald-400" /> {selectedNetwork.confirmations} confs
            </span>
            <span className="inline-flex items-center gap-1">
              <Fuel className="h-3 w-3 text-[#D4AF37]" /> {selectedNetwork.gasFeeNote}
            </span>
          </div>
        </div>
      </div>

      {/* Warning */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 text-[11px] leading-relaxed text-amber-200/80">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
        <span>
          Send strictly <strong>{selectedNetwork.asset}</strong> via{" "}
          <strong>{selectedNetwork.fullName}</strong> (contract ending{" "}
          <code className="font-mono">...{selectedNetwork.contractSuffix}</code>). Transfers on wrong chains cannot be recovered.
        </span>
      </div>

      {/* On-chain TXID Verification Form */}
      <form onSubmit={handleVerifyTx} className="space-y-4">
        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Account / Receipt Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="trader@domain.com"
            className="w-full rounded-xl border border-white/10 bg-[#06080D] px-4 py-3 text-sm text-white outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-wider text-slate-400">
            On-Chain Transaction Hash (TXID)
          </label>
          <input
            type="text"
            required
            value={txHash}
            onChange={(e) => setTxHash(e.target.value)}
            placeholder="Paste 64-char hash or 0x... TXID after broadcasting transfer"
            className="w-full rounded-xl border border-white/10 bg-[#06080D] px-4 py-3 font-mono text-xs text-white outline-none focus:border-[#D4AF37]"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            {error}
          </div>
        )}

        {statusMessage && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
            <span>{statusMessage}</span>
            <a
              href={`${selectedNetwork.explorerTxUrl}${txHash.trim()}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] uppercase text-white underline"
            >
              Explorer <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}

        <button
          type="submit"
          disabled={verifying}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-3.5 font-mono text-xs font-bold uppercase tracking-widest text-[#06080D] transition hover:bg-[#E8CC91] disabled:opacity-50"
        >
          {verifying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Verifying On-Chain Receipt...
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" /> Verify TXID &amp; Unlock Access
            </>
          )}
        </button>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-white/10" />
          <span className="mx-3 font-mono text-[10px] uppercase text-slate-500">or automated gateway</span>
          <div className="flex-grow border-t border-white/10" />
        </div>

        <button
          type="button"
          disabled={creatingInvoice}
          onClick={() => void handleLaunchNowPayments()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8] transition hover:bg-[#38BDF8]/20 disabled:opacity-50 cursor-pointer"
        >
          {creatingInvoice ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Creating Invoice...
            </>
          ) : (
            <>
              <ExternalLink className="h-4 w-4" /> Auto-Checkout via NOWPayments (70+ Coins)
            </>
          )}
        </button>
        {invoiceInfo?.invoice_url && (
          <div className="text-center">
            <a
              href={invoiceInfo.invoice_url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] text-[#38BDF8] underline"
            >
              Re-open Invoice #{invoiceInfo.order_id}
            </a>
          </div>
        )}
      </form>
    </div>
  );
};
