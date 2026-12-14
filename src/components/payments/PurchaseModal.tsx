import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  X,
  CheckCircle2,
  ShieldCheck,
  Tag,
  Wallet,
  CreditCard,
  ArrowRight,
  Copy,
  Check,
  AlertTriangle,
  Clock,
  Fuel,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { trackConversion } from "../../lib/tracking";
import { USDT_NETWORKS, type CryptoNetwork } from "@/config/cryptoAddresses";

interface PurchaseModalProps {
  plan: string;
  amount: number;
  productId?: string;
  downloadUrl?: string;
  onClose: () => void;
  onUnlocked?: () => void;
  cartItems?: { id: string; productId: string; name: string; plan: string; price: number }[];
}

const INPUT_CLASS =
  "h-10 w-full rounded-lg border border-white/15 bg-[#0B101B] px-3 text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/25 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#0F172A] [[data-theme=pearl]_&]:focus:ring-slate-900/15";

const PRIMARY_CTA_CLASS =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-5 text-sm font-semibold tabular-nums text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:bg-[#0F172A] [[data-theme=pearl]_&]:text-white [[data-theme=pearl]_&]:hover:bg-slate-800 [[data-theme=pearl]_&]:disabled:hover:bg-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]";

const SURFACE_PANEL_CLASS =
  "rounded-xl border border-white/10 bg-[#05070B] p-3.5 sm:p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50";

export const PurchaseModal = ({
  plan,
  amount,
  productId = "tradebook_10_pass",
  onClose,
  onUnlocked,
}: PurchaseModalProps) => {
  const { user, userProfile, access } = useAuth();
  const isProMember = Boolean(user && (userProfile?.isPro || access?.tradebookPro));
  const [couponInput, setCouponInput] = useState("");
  const [couponApplied, setCouponApplied] = useState<{
    code: string;
    discountPct: number;
    finalAmountUsd: number;
  } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);

  const [redeemEmail, setRedeemEmail] = useState(user?.email || "");
  const [redeemName, setRedeemName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"dodo" | "crypto">("crypto");
  const [dodoConfig, setDodoConfig] = useState<{ enabled: boolean; configured: boolean; env: string }>({
    enabled: false,
    configured: false,
    env: "test",
  });
  const [dodoBusy, setDodoBusy] = useState(false);
  const [dodoError, setDodoError] = useState<string | null>(null);

  // Crypto settlement state
  const [selectedNetwork, setSelectedNetwork] = useState<CryptoNetwork>(USDT_NETWORKS[0]);
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [txHash, setTxHash] = useState("");
  const [cryptoVerifying, setCryptoVerifying] = useState(false);
  const [creatingInvoice, setCreatingInvoice] = useState(false);
  const [invoiceInfo, setInvoiceInfo] = useState<{
    order_id?: string;
    invoice_url?: string;
    message?: string;
    mode?: string;
  } | null>(null);
  const [cryptoError, setCryptoError] = useState<string | null>(null);
  const [cryptoStatusMessage, setCryptoStatusMessage] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement>(null);

  const [completed, setCompleted] = useState<{
    verified: boolean;
    status: string;
    tx_hash: string;
    network: string;
    expiresAt?: string;
  } | null>(null);

  useEffect(() => {
    if (user?.email) setRedeemEmail(user.email);
  }, [user?.email]);

  useEffect(() => {
    let active = true;
    fetch("/api/payments/dodo/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.data) return;
        const next = {
          enabled: Boolean(json.data.enabled),
          configured: Boolean(json.data.configured),
          env: String(json.data.env || "test"),
        };
        setDodoConfig(next);
        if (next.enabled && next.configured) {
          setPaymentMethod("dodo");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  const effectiveAmount = couponApplied ? couponApplied.finalAmountUsd : amount;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponBusy(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, amount }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setCouponApplied(null);
        setCouponError(json?.error || "Invalid or expired coupon.");
      } else {
        setCouponApplied(json.data);
      }
    } catch {
      setCouponError("Unable to verify coupon right now.");
    } finally {
      setCouponBusy(false);
    }
  };

  const handleFreeCouponActivate = async () => {
    if (!couponApplied || couponApplied.discountPct < 100) return;
    const email = (redeemEmail || user?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setCouponError("Enter your email to activate the 30-day Pro Pass.");
      return;
    }
    setCouponBusy(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/coupons/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: couponApplied.code, email, product_id: productId }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setCouponError(json?.error || "Unable to redeem coupon.");
        return;
      }
      const expiresAt = json.data?.subscription?.expiresAt;
      const storageKey =
        productId === "academy_full_99" ? "ifx_academy_unlocked" : "ifx_tradebook_unlocked";
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          productId,
          email,
          couponCode: couponApplied.code,
          unlockedAt: new Date().toISOString(),
          expiresAt,
        })
      );
      setCompleted({
        verified: true,
        status: "active (30 days)",
        tx_hash: `COUPON-${couponApplied.code}`,
        network: "CRM Promo Pass",
        expiresAt,
      });
      trackConversion("Purchase", { label: plan, valueUsd: 0, category: "tradebook_pro_coupon" });
      onUnlocked?.();
    } catch {
      setCouponError("Network error activating coupon.");
    } finally {
      setCouponBusy(false);
    }
  };

  const handleDodoCheckout = async () => {
    const email = (redeemEmail || user?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setDodoError("Enter a valid email address for receipt and Pro activation.");
      return;
    }
    setDodoBusy(true);
    setDodoError(null);
    try {
      const res = await fetch("/api/payments/dodo/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          full_name: redeemName.trim() || undefined,
          product_id: productId,
          amount_usd: effectiveAmount,
          coupon_code: couponApplied?.code || null,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data?.checkout_url) {
        setDodoError(json?.error || "Unable to start Dodo Payments checkout right now.");
        return;
      }
      trackConversion("InitiateCheckout", {
        label: plan,
        valueUsd: effectiveAmount,
        category: "dodo_payments",
      });
      window.location.href = String(json.data.checkout_url);
    } catch {
      setDodoError("Network error connecting to Dodo Payments.");
    } finally {
      setDodoBusy(false);
    }
  };

  const handleCryptoSuccess = (res: {
    verified: boolean;
    status: string;
    tx_hash: string;
    network: string;
  }) => {
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    setCompleted({ ...res, expiresAt });
    if (res.verified) {
      const storageKey =
        productId === "academy_full_99" ? "ifx_academy_unlocked" : "ifx_tradebook_unlocked";
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          productId,
          email: (redeemEmail || user?.email || "").trim().toLowerCase() || undefined,
          txHash: res.tx_hash,
          unlockedAt: new Date().toISOString(),
          expiresAt,
        })
      );
      trackConversion("Purchase", {
        label: plan,
        valueUsd: effectiveAmount,
        category: "tradebook_pro_crypto",
      });
      onUnlocked?.();
    }
  };

  const handleCopyAddress = useCallback(async (text: string) => {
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
    setCopiedAddress(true);
    setTimeout(() => setCopiedAddress(false), 2000);
  }, []);

  const handleLaunchNowPayments = async () => {
    setCryptoError(null);
    setCryptoStatusMessage(null);
    const email = (redeemEmail || user?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setCryptoError("Enter a valid email address above to generate your automated crypto invoice.");
      return;
    }
    setCreatingInvoice(true);
    try {
      const res = await fetch("/api/payments/nowpayments/create-invoice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          product_id: productId,
          amount_usd: effectiveAmount,
          network: selectedNetwork.id,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        setCryptoError(json?.error || "Unable to create automated payment invoice.");
        return;
      }
      const d = json.data || {};
      setInvoiceInfo(d);
      if (d.invoice_url && /^https?:\/\//i.test(d.invoice_url)) {
        window.open(d.invoice_url, "_blank", "noopener,noreferrer");
        setCryptoStatusMessage(
          `Automated invoice ${d.order_id} opened. Access unlocks via IPN once confirmed.`
        );
      } else {
        setCryptoStatusMessage(d.message || "Direct USDT/USDC settlement ready below.");
      }
    } catch {
      setCryptoError("Network error reaching crypto gateway.");
    } finally {
      setCreatingInvoice(false);
    }
  };

  const handleVerifyTx = async (e: React.FormEvent) => {
    e.preventDefault();
    setCryptoError(null);
    setCryptoStatusMessage(null);

    const email = (redeemEmail || user?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setCryptoError("Enter a valid email address so your access pass can be issued.");
      return;
    }
    if (!txHash.trim() || txHash.trim().length < 16) {
      setCryptoError("Paste the on-chain Transaction Hash (TXID) from your wallet.");
      return;
    }

    setCryptoVerifying(true);
    try {
      const res = await fetch("/api/payments/verify-crypto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          network: selectedNetwork.id,
          tx_hash: txHash.trim(),
          email,
          product_id: productId,
          amount_usd: effectiveAmount,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setCryptoError(json.error || json.data?.reason || "Transaction verification failed.");
        return;
      }

      const payload = json.data;
      setCryptoStatusMessage(
        payload.verified
          ? `On-chain verified ($${payload.amount_observed_usd || effectiveAmount}). Access unlocked.`
          : `TXID recorded in audit queue: ${payload.reason}`
      );
      handleCryptoSuccess({
        verified: Boolean(payload.verified),
        status: payload.status,
        tx_hash: payload.tx_hash,
        network: payload.network,
      });
    } catch {
      setCryptoError("Verification service temporarily unavailable. Please retry.");
    } finally {
      setCryptoVerifying(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/75 px-3 pt-10 pb-6 backdrop-blur-sm sm:px-6 sm:pt-20 sm:pb-8 [[data-theme=pearl]_&]:bg-slate-950/50"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`${plan} checkout`}
        className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-[#0B101B] text-[#F8FAFC] shadow-2xl focus:outline-none md:grid-cols-12 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Pane (5 cols): Brand, Plan Summary, Value Bullets, Trust Badges & Links */}
        <div className="flex min-w-0 flex-col justify-between border-b border-white/10 bg-[#05070B] p-4 sm:p-6 md:col-span-5 md:border-b-0 md:border-r md:p-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
          <div className="space-y-4 sm:space-y-6">
            {/* Brand Mark */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37] text-xs font-semibold text-[#05070B] [[data-theme=pearl]_&]:bg-[#0F172A] [[data-theme=pearl]_&]:text-white">
                  IFX
                </div>
                <div>
                  <div className="text-sm font-semibold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    IFXTrades
                  </div>
                  <div className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                    Est. 2018
                  </div>
                </div>
              </div>
            </div>

            {/* Plan & Price Summary */}
            <div className="space-y-1.5">
              <h2 className="text-lg font-semibold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-950">
                {plan}
              </h2>
              <p className="text-xs font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                30-day access pass
              </p>
              <div className="flex items-baseline gap-2 pt-1.5">
                <span className="text-3xl font-semibold tracking-tight tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-950">
                  ${effectiveAmount.toFixed(2)}
                </span>
                <span className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                  USD / 30 days
                </span>
                {couponApplied && (
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium tabular-nums text-emerald-300 [[data-theme=pearl]_&]:bg-emerald-100 [[data-theme=pearl]_&]:text-emerald-800">
                    {couponApplied.discountPct}% off
                  </span>
                )}
              </div>
            </div>

            {/* Value Bullets */}
            <ul className="space-y-2.5 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                />
                <span>Automated Tradebook &amp; MT5 statement sync</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                />
                <span>30 AI execution debriefs and risk diagnostics per month</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                />
                <span>Non-Gaussian position sizing &amp; drawdown guardrails</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2
                  aria-hidden="true"
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                />
                <span>Auto-expires after 30 days with no recurring charges</span>
              </li>
            </ul>
          </div>

          {/* Trust Badges & Real Links */}
          <div className="mt-5 space-y-3 border-t border-white/10 pt-4 sm:mt-8 sm:space-y-4 sm:pt-5 [[data-theme=pearl]_&]:border-slate-200">
            <div className="flex flex-wrap gap-1.5">
              {["Visa", "Mastercard", "UPI", "Apple Pay", "USDT / USDC", "Read-Only Non-Custodial"].map(
                (badge) => (
                  <span
                    key={badge}
                    className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700"
                  >
                    {badge}
                  </span>
                )
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
              <a
                href="/pricing"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]"
              >
                Pricing
              </a>
              <a
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]"
              >
                Terms
              </a>
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]"
              >
                Privacy
              </a>
              <a
                href="/contact"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]"
              >
                Contact
              </a>
            </div>
          </div>
        </div>

        {/* Right Pane (7 cols): Checkout Form */}
        <div className="flex min-w-0 flex-col justify-between bg-[#0B101B] p-4 sm:p-6 md:col-span-7 md:p-7 [[data-theme=pearl]_&]:bg-white">
          <div className="min-w-0 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-950">
                {completed ? "Payment confirmation" : "Complete your order"}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settlement modal"
                className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-slate-200 [[data-theme=pearl]_&]:hover:text-slate-950 [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {!completed && isProMember && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs leading-relaxed text-emerald-200 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-900">
                <ShieldCheck
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700"
                  aria-hidden="true"
                />
                <span>
                  Your Pro Pass is currently active — completing this order extends access by +30 days.
                </span>
              </div>
            )}

            {completed ? (
              <div className="space-y-5 py-2 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 [[data-theme=pearl]_&]:border-emerald-200 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-950">
                    {completed.verified ? "30-day Pro access activated" : "Settlement reference submitted"}
                  </h3>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                    {completed.verified
                      ? "Your 30-day Tradebook Pro subscription is now active, including Risk Guard, MT5 statement sync, and Monthly Email Reports."
                      : "Your transaction hash has been queued for block confirmation audit."}
                  </p>
                </div>
                <div className={`${SURFACE_PANEL_CLASS} space-y-2 text-left font-mono text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700`}>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">Method</span>
                    <span className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      {completed.network}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">Status</span>
                    <span className="text-emerald-300 [[data-theme=pearl]_&]:text-emerald-700">
                      {completed.status}
                    </span>
                  </div>
                  {completed.expiresAt && (
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                        Valid through
                      </span>
                      <span className="tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {new Date(completed.expiresAt).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                  <div className="min-w-0 pt-1">
                    <span className="mb-1 block text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                      Reference
                    </span>
                    <div className="flex min-w-0 items-center">
                      <code className="min-w-0 flex-1 truncate rounded-md border border-white/10 bg-[#0B101B] px-2.5 py-1.5 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">
                        {completed.tx_hash}
                      </code>
                    </div>
                  </div>
                </div>
                <button type="button" onClick={onClose} className={PRIMARY_CTA_CLASS}>
                  Continue to Tradebook
                </button>
              </div>
            ) : (
              <>
                {/* Promo Coupon Section */}
                <div className={`${SURFACE_PANEL_CLASS} space-y-2 p-3.5`}>
                  <label
                    htmlFor="purchase-promo-code"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                  >
                    <Tag
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                    />
                    Promo code
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="purchase-promo-code"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className={`${INPUT_CLASS} flex-1 font-mono text-xs uppercase`}
                    />
                    <button
                      type="button"
                      disabled={couponBusy}
                      onClick={() => void handleApplyCoupon()}
                      className="h-10 shrink-0 rounded-lg border border-white/15 bg-[#111827] px-4 text-xs font-semibold text-[#F8FAFC] transition-colors duration-150 hover:bg-white/10 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-100 [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]"
                    >
                      {couponBusy ? "..." : "Apply"}
                    </button>
                  </div>
                  {couponError && (
                    <p
                      role="alert"
                      className="text-xs font-medium text-rose-300 [[data-theme=pearl]_&]:text-rose-700"
                    >
                      {couponError}
                    </p>
                  )}
                  {couponApplied && (
                    <p className="text-xs font-medium tabular-nums text-emerald-300 [[data-theme=pearl]_&]:text-emerald-700">
                      Coupon {couponApplied.code} applied: {couponApplied.discountPct}% off ($
                      {effectiveAmount.toFixed(2)} USD due).
                    </p>
                  )}
                </div>

                {couponApplied && couponApplied.discountPct >= 100 ? (
                  <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] p-4 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50">
                    <label
                      htmlFor="purchase-free-email"
                      className="block text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-950"
                    >
                      100% free 30-day Pro pass unlocked
                    </label>
                    <input
                      id="purchase-free-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={redeemEmail}
                      onChange={(e) => setRedeemEmail(e.target.value)}
                      placeholder="Enter your email to bind 30-day Pro access"
                      className={INPUT_CLASS}
                    />
                    <button
                      type="button"
                      disabled={couponBusy}
                      onClick={() => void handleFreeCouponActivate()}
                      className={PRIMARY_CTA_CLASS}
                    >
                      {couponBusy ? "Activating..." : "Activate free 30-day Pro pass"}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Primary Payment Method Segmented Switcher */}
                    <div
                      role="group"
                      aria-label="Payment method"
                      className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100"
                    >
                      <button
                        type="button"
                        aria-pressed={paymentMethod === "dodo"}
                        onClick={() => setPaymentMethod("dodo")}
                        className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg py-2.5 px-2 sm:px-3 text-[11px] sm:text-xs font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A] ${
                          paymentMethod === "dodo"
                            ? "bg-[#D4AF37] text-[#05070B] shadow-xs [[data-theme=pearl]_&]:bg-[#0F172A] [[data-theme=pearl]_&]:text-white"
                            : "text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-white/80 [[data-theme=pearl]_&]:hover:text-slate-950"
                        }`}
                      >
                        <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">Card / UPI (Dodo)</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={paymentMethod === "crypto"}
                        onClick={() => setPaymentMethod("crypto")}
                        className={`flex items-center justify-center gap-1.5 sm:gap-2 rounded-lg py-2.5 px-2 sm:px-3 text-[11px] sm:text-xs font-semibold transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A] ${
                          paymentMethod === "crypto"
                            ? "bg-[#D4AF37] text-[#05070B] shadow-xs [[data-theme=pearl]_&]:bg-[#0F172A] [[data-theme=pearl]_&]:text-white"
                            : "text-[#CBD5E1] hover:bg-white/[0.06] hover:text-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-white/80 [[data-theme=pearl]_&]:hover:text-slate-950"
                        }`}
                      >
                        <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">USDT / USDC Crypto</span>
                      </button>
                    </div>

                    {paymentMethod === "dodo" ? (
                      <div className={`${SURFACE_PANEL_CLASS} space-y-3.5`}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-950">
                            Dodo Payments checkout
                          </span>
                          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 [[data-theme=pearl]_&]:border-emerald-200 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                            {dodoConfig.configured ? `${dodoConfig.env} mode` : "Setup pending"}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                          Pay via Visa, Mastercard, Apple Pay, Google Pay, or UPI. Instant 30-day Pro
                          activation on confirmation.
                        </p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div>
                            <label htmlFor="dodo-full-name" className="sr-only">
                              Full name (optional)
                            </label>
                            <input
                              id="dodo-full-name"
                              type="text"
                              autoComplete="name"
                              value={redeemName}
                              onChange={(e) => setRedeemName(e.target.value)}
                              placeholder="Full name (optional)"
                              className={INPUT_CLASS}
                            />
                          </div>
                          <div>
                            <label htmlFor="dodo-account-email" className="sr-only">
                              Account email
                            </label>
                            <input
                              id="dodo-account-email"
                              type="email"
                              required
                              autoComplete="email"
                              value={redeemEmail}
                              onChange={(e) => setRedeemEmail(e.target.value)}
                              placeholder="Account email"
                              className={INPUT_CLASS}
                            />
                          </div>
                        </div>
                        {dodoError && (
                          <p
                            role="alert"
                            className="text-xs font-medium text-rose-300 [[data-theme=pearl]_&]:text-rose-700"
                          >
                            {dodoError}
                          </p>
                        )}
                        {!dodoConfig.configured && (
                          <div className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2.5 text-xs leading-relaxed text-amber-100 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-950">
                            <AlertTriangle
                              aria-hidden="true"
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300 [[data-theme=pearl]_&]:text-amber-700"
                            />
                            <span>
                              Card/UPI checkout awaits Dodo API Key &amp; Product ID in CRM. You can pay
                              immediately with{" "}
                              <button
                                type="button"
                                onClick={() => setPaymentMethod("crypto")}
                                className="rounded-sm font-semibold underline underline-offset-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A]"
                              >
                                USDT / USDC Crypto
                              </button>
                              .
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={dodoBusy || !dodoConfig.configured}
                          onClick={() => void handleDodoCheckout()}
                          className={PRIMARY_CTA_CLASS}
                        >
                          <span>
                            {dodoBusy
                              ? "Creating checkout..."
                              : `Pay $${effectiveAmount.toFixed(2)} via Dodo Payments`}
                          </span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Stablecoin Rail Selector */}
                        <div className="space-y-2">
                          <div className="text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
                            Select settlement network
                          </div>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            {USDT_NETWORKS.map((net) => {
                              const active = selectedNetwork.id === net.id;
                              return (
                                <button
                                  key={net.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => {
                                    setSelectedNetwork(net);
                                    setCryptoError(null);
                                  }}
                                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A] ${
                                    active
                                      ? "border-[#D4AF37] bg-[#D4AF37] text-[#05070B] shadow-xs [[data-theme=pearl]_&]:border-[#0F172A] [[data-theme=pearl]_&]:bg-[#0F172A] [[data-theme=pearl]_&]:text-white"
                                      : "border-white/15 bg-[#111827] text-slate-200 hover:border-white/30 hover:bg-[#161F33] hover:text-white [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-slate-400 [[data-theme=pearl]_&]:hover:bg-slate-200/75 [[data-theme=pearl]_&]:hover:text-slate-950"
                                  }`}
                                >
                                  <div
                                    className={`text-[11px] font-medium tabular-nums ${
                                      active
                                        ? "text-[#05070B]/80 [[data-theme=pearl]_&]:text-slate-300"
                                        : "text-slate-400 [[data-theme=pearl]_&]:text-slate-600"
                                    }`}
                                  >
                                    {net.icon} · {net.estimatedTime}
                                  </div>
                                  <div
                                    className={`mt-0.5 text-xs font-semibold ${
                                      active
                                        ? "text-[#05070B] [[data-theme=pearl]_&]:text-white"
                                        : "text-slate-100 [[data-theme=pearl]_&]:text-slate-900"
                                    }`}
                                  >
                                    {net.name}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* QR + Deposit Address Card */}
                        <div
                          className={`${SURFACE_PANEL_CLASS} grid min-w-0 gap-3.5 sm:grid-cols-[144px_1fr] sm:items-center sm:gap-4`}
                        >
                          <div className="mx-auto flex h-32 w-32 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white p-2 shadow-xs sm:h-36 sm:w-36 [[data-theme=pearl]_&]:border-slate-200">
                            <QRCodeSVG
                              value={selectedNetwork.address}
                              size={128}
                              className="h-full w-full"
                              bgColor="#FFFFFF"
                              fgColor="#0F172A"
                              level="M"
                            />
                          </div>

                          <div className="min-w-0 space-y-2.5">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <span className="text-xs font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                                Send exact amount
                              </span>
                              <span className="font-mono text-base font-semibold tabular-nums text-[#F8FAFC] sm:text-lg [[data-theme=pearl]_&]:text-slate-950">
                                ${effectiveAmount.toFixed(2)} {selectedNetwork.asset}
                              </span>
                            </div>

                            <div className="min-w-0">
                              <div className="mb-1 text-[11px] font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                                {selectedNetwork.fullName} treasury address
                              </div>
                              <div className="flex min-w-0 items-center gap-2">
                                <code className="min-w-0 flex-1 truncate rounded-lg border border-white/15 bg-[#0B101B] px-3 py-2 font-mono text-xs text-[#F8FAFC] select-all [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">
                                  {selectedNetwork.address}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyAddress(selectedNetwork.address)}
                                  aria-label="Copy deposit address"
                                  className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#0F172A] ${
                                    copiedAddress
                                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                                      : "border-white/15 bg-[#111827] text-slate-200 hover:border-[#D4AF37]/60 hover:bg-[#D4AF37] hover:text-[#05070B] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-[#0F172A] [[data-theme=pearl]_&]:hover:bg-[#0F172A] [[data-theme=pearl]_&]:hover:text-white"
                                  }`}
                                >
                                  {copiedAddress ? (
                                    <>
                                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                              <span className="inline-flex items-center gap-1">
                                <Clock
                                  className="h-3 w-3 text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700"
                                  aria-hidden="true"
                                />
                                {selectedNetwork.estimatedTime}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <ShieldCheck
                                  className="h-3 w-3 text-emerald-400 [[data-theme=pearl]_&]:text-emerald-700"
                                  aria-hidden="true"
                                />
                                {selectedNetwork.confirmations} confs
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Fuel
                                  className="h-3 w-3 text-[#D4AF37] [[data-theme=pearl]_&]:text-amber-700"
                                  aria-hidden="true"
                                />
                                {selectedNetwork.gasFeeNote}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Chain Safety Notice */}
                        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-950">
                          <AlertTriangle
                            aria-hidden="true"
                            className="mt-0.5 h-4 w-4 shrink-0 text-amber-300 [[data-theme=pearl]_&]:text-amber-700"
                          />
                          <span>
                            Send strictly <strong>{selectedNetwork.asset}</strong> via{" "}
                            <strong>{selectedNetwork.fullName}</strong> (contract ending{" "}
                            <code className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-white [[data-theme=pearl]_&]:bg-amber-200/70 [[data-theme=pearl]_&]:text-amber-950">
                              ...{selectedNetwork.contractSuffix}
                            </code>
                            ). Transfers on wrong chains cannot be recovered.
                          </span>
                        </div>

                        {/* On-chain TXID Verification Form */}
                        <form onSubmit={handleVerifyTx} className="space-y-3">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                htmlFor="crypto-receipt-email"
                                className="mb-1.5 block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                              >
                                Account / receipt email
                              </label>
                              <input
                                id="crypto-receipt-email"
                                type="email"
                                required
                                autoComplete="email"
                                value={redeemEmail}
                                onChange={(e) => setRedeemEmail(e.target.value)}
                                placeholder="trader@domain.com"
                                className={INPUT_CLASS}
                              />
                            </div>

                            <div>
                              <label
                                htmlFor="crypto-tx-hash"
                                className="mb-1.5 block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                              >
                                Transaction hash (TXID)
                              </label>
                              <input
                                id="crypto-tx-hash"
                                type="text"
                                required
                                value={txHash}
                                onChange={(e) => setTxHash(e.target.value)}
                                placeholder="Paste 64-char hash or 0x..."
                                className={`${INPUT_CLASS} font-mono text-xs`}
                              />
                            </div>
                          </div>

                          {cryptoError && (
                            <div
                              role="alert"
                              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-900"
                            >
                              {cryptoError}
                            </div>
                          )}

                          {cryptoStatusMessage && (
                            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-200 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-900">
                              <span>{cryptoStatusMessage}</span>
                              {txHash.trim() && (
                                <a
                                  href={`${selectedNetwork.explorerTxUrl}${txHash.trim()}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-semibold underline underline-offset-2"
                                >
                                  Explorer <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          )}

                          <button
                            type="submit"
                            disabled={cryptoVerifying}
                            className={PRIMARY_CTA_CLASS}
                          >
                            {cryptoVerifying ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                <span>Verifying on-chain receipt...</span>
                              </>
                            ) : (
                              <>
                                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                                <span>Verify TXID &amp; unlock access</span>
                              </>
                            )}
                          </button>

                          <div className="relative flex items-center py-0.5">
                            <div className="flex-grow border-t border-white/10 [[data-theme=pearl]_&]:border-slate-200" />
                            <span className="mx-3 text-[11px] font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                              or automated gateway
                            </span>
                            <div className="flex-grow border-t border-white/10 [[data-theme=pearl]_&]:border-slate-200" />
                          </div>

                          <button
                            type="button"
                            disabled={creatingInvoice}
                            onClick={() => void handleLaunchNowPayments()}
                            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-4 text-xs font-semibold text-[#7DD3FC] transition-colors duration-150 hover:bg-[#38BDF8]/20 hover:text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-900 [[data-theme=pearl]_&]:hover:border-sky-400 [[data-theme=pearl]_&]:hover:bg-sky-100 [[data-theme=pearl]_&]:hover:text-sky-950 [[data-theme=pearl]_&]:focus-visible:outline-sky-700"
                          >
                            {creatingInvoice ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                <span>Creating invoice...</span>
                              </>
                            ) : (
                              <>
                                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                <span>Auto-checkout via NOWPayments (70+ coins)</span>
                              </>
                            )}
                          </button>

                          {invoiceInfo?.invoice_url && (
                            <div className="text-center">
                              <a
                                href={invoiceInfo.invoice_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-[11px] font-medium text-[#7DD3FC] underline underline-offset-2 [[data-theme=pearl]_&]:text-sky-800"
                              >
                                Re-open Invoice #{invoiceInfo.order_id}
                              </a>
                            </div>
                          )}
                        </form>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                aria-hidden="true"
              />
              256-bit encrypted checkout
            </span>
            <span>No auto-renewal</span>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return modalContent;
  return createPortal(modalContent, document.body);
};
