import { useState, useEffect } from "react";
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/85 px-3 pt-28 pb-8 backdrop-blur-md sm:px-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[calc(100vh-8.5rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-6 sm:py-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
              <Wallet className="h-3.5 w-3.5" /> 30-Day Pro Subscription Checkout
            </div>
            <h2 className="mt-1 text-base sm:text-xl font-semibold tracking-tight text-white">
              {plan} - ${effectiveAmount.toFixed(2)} USD
              {couponApplied && (
                <span className="ml-2 text-xs font-mono text-emerald-400">
                  ({couponApplied.discountPct}% off)
                </span>
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settlement modal"
            className="shrink-0 rounded-lg border border-white/15 bg-white/[0.04] p-2 text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {completed ? (
            <div className="space-y-6 py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-white">
                  {completed.verified ? "30-Day Pro Access Activated" : "Settlement Reference Submitted"}
                </h3>
                <p className="mx-auto max-w-md text-xs leading-relaxed text-slate-400">
                  {completed.verified
                    ? "Your 30-day Tradebook Pro subscription is now active, including Risk Guard, MT5 statement sync, and Monthly Email Reports."
                    : "Your transaction hash has been queued for block confirmation audit."}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 text-left font-mono text-xs text-slate-300 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Method</span>
                  <span>{completed.network}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <span className="text-emerald-400 uppercase">{completed.status}</span>
                </div>
                {completed.expiresAt && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Valid Through</span>
                    <span>{new Date(completed.expiresAt).toLocaleDateString()}</span>
                  </div>
                )}
                <div className="pt-1">
                  <span className="block text-[10px] text-slate-500">Reference</span>
                  <span className="break-all text-[11px] text-white">{completed.tx_hash}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[#D4AF37] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-[#06080D] hover:bg-[#E8CC91] transition cursor-pointer"
              >
                Continue to Tradebook
              </button>
            </div>
          ) : (
            <>
              {/* Promo Coupon Section */}
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <Tag className="h-3.5 w-3.5" /> Have a Promo Coupon?
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="h-9 flex-1 rounded-lg border border-white/15 bg-[#0D121D] px-3 font-mono text-xs uppercase text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={couponBusy}
                    onClick={() => void handleApplyCoupon()}
                    className="h-9 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-4 font-mono text-[11px] font-bold uppercase text-[#F8FAFC] hover:bg-[#D4AF37] hover:text-[#06080D] cursor-pointer disabled:opacity-50"
                  >
                    {couponBusy ? "..." : "Apply"}
                  </button>
                </div>
                {couponError && <p className="text-[11px] text-rose-400">{couponError}</p>}
                {couponApplied && (
                  <p className="text-[11px] text-emerald-400 font-mono">
                    Coupon {couponApplied.code} applied: {couponApplied.discountPct}% discount (${effectiveAmount.toFixed(2)} USD due).
                  </p>
                )}
              </div>

              {couponApplied && couponApplied.discountPct >= 100 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5 space-y-3">
                  <div className="text-sm font-bold text-white">
                    100% Free 30-Day Pro Pass Unlocked by Coupon
                  </div>
                  <input
                    type="email"
                    required
                    value={redeemEmail}
                    onChange={(e) => setRedeemEmail(e.target.value)}
                    placeholder="Enter your email to bind 30-day Pro access"
                    className="h-10 w-full rounded-lg border border-white/15 bg-[#06080D] px-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={couponBusy}
                    onClick={() => void handleFreeCouponActivate()}
                    className="h-10 w-full rounded-lg bg-[#D4AF37] font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91] cursor-pointer disabled:opacity-50"
                  >
                    {couponBusy ? "Activating..." : "Activate Free 30-Day Pro Pass"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#06080D] p-1">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("dodo")}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 font-mono text-[11px] font-bold transition cursor-pointer ${
                        paymentMethod === "dodo"
                          ? "bg-[#D4AF37] text-[#06080D]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Card / UPI (Dodo)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod("crypto")}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 font-mono text-[11px] font-bold transition cursor-pointer ${
                        paymentMethod === "crypto"
                          ? "bg-[#D4AF37] text-[#06080D]"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      <span>USDT / USDC Crypto</span>
                    </button>
                  </div>

                  {paymentMethod === "dodo" ? (
                    <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">Dodo Payments Secure Checkout</span>
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] uppercase text-emerald-400">
                          {dodoConfig.configured ? `${dodoConfig.env} mode` : "setup pending"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Pay seamlessly via Visa, Mastercard, Apple Pay, Google Pay, or UPI. Instant 30-day Pro activation on confirmation.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={redeemName}
                          onChange={(e) => setRedeemName(e.target.value)}
                          placeholder="Full name (optional)"
                          className="h-10 rounded-lg border border-white/15 bg-[#0D121D] px-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                        />
                        <input
                          type="email"
                          required
                          value={redeemEmail}
                          onChange={(e) => setRedeemEmail(e.target.value)}
                          placeholder="Account email for Pro access"
                          className="h-10 rounded-lg border border-white/15 bg-[#0D121D] px-3 text-xs text-white focus:border-[#D4AF37] focus:outline-none"
                        />
                      </div>
                      {dodoError && <p className="text-[11px] text-rose-400">{dodoError}</p>}
                      {!dodoConfig.configured && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-300">
                          Card/UPI checkout awaits Dodo API Key &amp; Product ID in CRM. You can pay immediately with{" "}
                          <button
                            type="button"
                            onClick={() => setPaymentMethod("crypto")}
                            className="underline font-bold cursor-pointer"
                          >
                            USDT / USDC Crypto
                          </button>.
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={dodoBusy || !dodoConfig.configured}
                        onClick={() => void handleDodoCheckout()}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91] cursor-pointer disabled:opacity-50"
                      >
                        <span>{dodoBusy ? "Creating Checkout..." : `Pay $${effectiveAmount.toFixed(2)} via Dodo Payments`}</span>
                        <ArrowRight className="h-4 w-4" />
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

        {/* Footer Legal */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#06080D] px-6 py-3 text-[10px] font-mono text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Auto-expires after 30 days
          </span>
          <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
            Settlement Terms
          </a>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return modalContent;
  return createPortal(modalContent, document.body);
};
