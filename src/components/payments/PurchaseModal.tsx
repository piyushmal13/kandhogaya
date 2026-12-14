import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle2, ShieldCheck, Tag, Wallet, CreditCard, ArrowRight } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { trackConversion } from "../../lib/tracking";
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
      trackConversion("InitiateCheckout", { label: plan, valueUsd: effectiveAmount, category: "dodo_payments" });
      window.location.href = String(json.data.checkout_url);
    } catch {
      setDodoError("Network error connecting to Dodo Payments.");
    } finally {
      setDodoBusy(false);
    }
  };

  const handleSuccess = (res: { verified: boolean; status: string; tx_hash: string; network: string }) => {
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
      trackConversion("Purchase", { label: plan, valueUsd: amount, category: "tradebook_pro_crypto" });
      onUnlocked?.();
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/75 px-3 pt-20 pb-8 backdrop-blur-sm sm:px-6 sm:pt-24"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={`${plan} checkout`}
        className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-[#0B101B] text-[#F8FAFC] shadow-2xl focus:outline-none md:grid-cols-12 [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Pane (5 cols): Brand, Plan Summary, Value Bullets, Trust Badges & Links */}
        <div className="flex flex-col justify-between border-b border-white/10 bg-[#05070B] p-6 md:col-span-5 md:border-b-0 md:border-r md:p-7 [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB]">
          <div className="space-y-6">
            {/* Brand Mark */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37] text-xs font-semibold text-[#05070B]">
                  IFX
                </div>
                <div>
                  <div className="text-sm font-semibold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                    IFXTrades
                  </div>
                  <div className="text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                    Est. 2018
                  </div>
                </div>
              </div>
            </div>

            {/* Plan & Price Summary */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                30-day access pass
              </div>
              <h2 className="text-lg font-semibold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                {plan}
              </h2>
              <div className="flex items-baseline gap-2 pt-1">
                <span className="text-3xl font-semibold tracking-tight tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                  ${effectiveAmount.toFixed(2)}
                </span>
                <span className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                  USD / 30 days
                </span>
                {couponApplied && (
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium tabular-nums text-emerald-300 [[data-theme=pearl]_&]:bg-emerald-700/10 [[data-theme=pearl]_&]:text-[#047857]">
                    {couponApplied.discountPct}% off
                  </span>
                )}
              </div>
            </div>

            {/* Value Bullets */}
            <ul className="space-y-2.5 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>Automated Tradebook &amp; MT5 statement sync</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>30 AI execution debriefs and risk diagnostics per month</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>Non-Gaussian position sizing &amp; drawdown guardrails</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>Auto-expires after 30 days with no recurring charges</span>
              </li>
            </ul>
          </div>

          {/* Trust Badges & Real Links */}
          <div className="mt-8 space-y-4 border-t border-white/10 pt-5 [[data-theme=pearl]_&]:border-[#0F172A]/10">
            <div className="flex flex-wrap gap-1.5">
              {["Visa", "Mastercard", "UPI", "Apple Pay", "USDT / USDC", "Read-Only Non-Custodial"].map((badge) => (
                <span
                  key={badge}
                  className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#334155]"
                >
                  {badge}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
              <a
                href="/pricing"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Pricing
              </a>
              <a
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Terms
              </a>
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Privacy
              </a>
              <a
                href="/contact"
                className="rounded-sm transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Contact
              </a>
            </div>
          </div>
        </div>

        {/* Right Pane (7 cols): Checkout Form */}
        <div className="flex flex-col justify-between p-6 md:col-span-7 md:p-7">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                {completed ? "Payment confirmation" : "Complete your order"}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settlement modal"
                className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#475569] [[data-theme=pearl]_&]:hover:bg-[#E2E8F0] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {completed ? (
              <div className="space-y-5 py-2 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                    {completed.verified ? "30-day Pro access activated" : "Settlement reference submitted"}
                  </h3>
                  <p className="mx-auto max-w-md text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                    {completed.verified
                      ? "Your 30-day Tradebook Pro subscription is now active, including Risk Guard, MT5 statement sync, and Monthly Email Reports."
                      : "Your transaction hash has been queued for block confirmation audit."}
                  </p>
                </div>
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#05070B] p-4 text-left font-mono text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#334155]">
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">Method</span>
                    <span>{completed.network}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">Status</span>
                    <span className="text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">{completed.status}</span>
                  </div>
                  {completed.expiresAt && (
                    <div className="flex justify-between">
                      <span className="text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">Valid through</span>
                      <span className="tabular-nums">{new Date(completed.expiresAt).toLocaleDateString()}</span>
                    </div>
                  )}
                  <div className="pt-1">
                    <span className="block text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">Reference</span>
                    <span className="break-all text-[11px] text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">{completed.tx_hash}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-xl bg-[#D4AF37] px-5 py-3 text-sm font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                >
                  Continue to Tradebook
                </button>
              </div>
            ) : (
              <>
                {/* Promo Coupon Section */}
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#05070B] p-3.5 [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB]">
                  <label
                    htmlFor="purchase-promo-code"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-[#334155]"
                  >
                    <Tag aria-hidden="true" className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" />
                    Promo code
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="purchase-promo-code"
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter coupon code"
                      className="h-10 flex-1 rounded-lg border border-white/15 bg-[#0B101B] px-3 font-mono text-xs uppercase text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/15 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder-[#475569] [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                    />
                    <button
                      type="button"
                      disabled={couponBusy}
                      onClick={() => void handleApplyCoupon()}
                      className="h-10 rounded-lg border border-white/15 bg-white/[0.04] px-4 text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-white/10 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/15 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:hover:bg-[#E2E8F0] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                    >
                      {couponBusy ? "..." : "Apply"}
                    </button>
                  </div>
                  {couponError && (
                    <p role="alert" className="text-xs text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]">
                      {couponError}
                    </p>
                  )}
                  {couponApplied && (
                    <p className="text-xs tabular-nums text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                      Coupon {couponApplied.code} applied: {couponApplied.discountPct}% off (${effectiveAmount.toFixed(2)} USD due).
                    </p>
                  )}
                </div>

                {couponApplied && couponApplied.discountPct >= 100 ? (
                  <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
                    <label
                      htmlFor="purchase-free-email"
                      className="block text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]"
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
                      className="h-10 w-full rounded-lg border border-white/15 bg-[#05070B] px-3 text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/15 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder-[#475569] [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                    />
                    <button
                      type="button"
                      disabled={couponBusy}
                      onClick={() => void handleFreeCouponActivate()}
                      className="h-10 w-full rounded-lg bg-[#D4AF37] text-sm font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                    >
                      {couponBusy ? "Activating..." : "Activate free 30-day Pro pass"}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div
                      role="group"
                      aria-label="Payment method"
                      className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB]"
                    >
                      <button
                        type="button"
                        aria-pressed={paymentMethod === "dodo"}
                        onClick={() => setPaymentMethod("dodo")}
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                          paymentMethod === "dodo"
                            ? "bg-[#D4AF37] text-[#05070B]"
                            : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-[#475569] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                        }`}
                      >
                        <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Card / UPI (Dodo)</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={paymentMethod === "crypto"}
                        onClick={() => setPaymentMethod("crypto")}
                        className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                          paymentMethod === "crypto"
                            ? "bg-[#D4AF37] text-[#05070B]"
                            : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-[#475569] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                        }`}
                      >
                        <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>USDT / USDC Crypto</span>
                      </button>
                    </div>

                    {paymentMethod === "dodo" ? (
                      <div className="space-y-3.5 rounded-xl border border-white/10 bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                            Dodo Payments checkout
                          </span>
                          <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 [[data-theme=pearl]_&]:text-[#047857]">
                            {dodoConfig.configured ? `${dodoConfig.env} mode` : "Setup pending"}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                          Pay via Visa, Mastercard, Apple Pay, Google Pay, or UPI. Instant 30-day Pro activation on confirmation.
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
                              className="h-10 w-full rounded-lg border border-white/15 bg-[#0B101B] px-3 text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/15 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder-[#475569] [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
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
                              className="h-10 w-full rounded-lg border border-white/15 bg-[#0B101B] px-3 text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/15 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder-[#475569] [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                            />
                          </div>
                        </div>
                        {dodoError && (
                          <p role="alert" className="text-xs text-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]">
                            {dodoError}
                          </p>
                        )}
                        {!dodoConfig.configured && (
                          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 [[data-theme=pearl]_&]:text-amber-800">
                            Card/UPI checkout awaits Dodo API Key &amp; Product ID in CRM. You can pay immediately with{" "}
                            <button
                              type="button"
                              onClick={() => setPaymentMethod("crypto")}
                              className="rounded-sm font-semibold underline cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                            >
                              USDT / USDC Crypto
                            </button>.
                          </div>
                        )}
                        <button
                          type="button"
                          disabled={dodoBusy || !dodoConfig.configured}
                          onClick={() => void handleDodoCheckout()}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] text-sm font-semibold tabular-nums text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                        >
                          <span>{dodoBusy ? "Creating checkout..." : `Pay $${effectiveAmount.toFixed(2)} via Dodo Payments`}</span>
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <CryptoPaymentFlow
                        amount={effectiveAmount}
                        productId={productId}
                        userEmail={user?.email || ""}
                        onSuccess={handleSuccess}
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" aria-hidden="true" />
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
