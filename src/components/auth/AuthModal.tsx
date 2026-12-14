import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Lock, Mail, User, ArrowRight, CheckCircle2, ShieldCheck } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { supabase } from "../../lib/supabase";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "signin" | "signup";
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  defaultMode = "signin"
}) => {
  const { login, signup } = useAuth();
  const { success, error: toastError } = useToast();
  const [mode, setMode] = useState<"signin" | "signup">(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMode(defaultMode);
    setAuthError(null);
  }, [defaultMode, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setAuthError(null);

    try {
      if (mode === "signup") {
        if (!fullName.trim()) {
          setAuthError("Full name is required.");
          setLoading(false);
          return;
        }
        const res = await signup(email.trim(), password, fullName.trim(), "");
        if (res.success) {
          success("Account registered. Welcome to IFXTrades.");
          onClose();
        } else {
          setAuthError(res.error || "Failed to create account. Please check credentials.");
        }
      } else {
        const res = await login(email.trim(), password);
        if (res.success) {
          success("Welcome back to your institutional desk.");
          onClose();
        } else {
          setAuthError(res.error || "Invalid email or password.");
        }
      }
    } catch (err: any) {
      setAuthError(err.message || "An unexpected authentication error occurred.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/dashboard`
        }
      });
      if (error) toastError(error.message);
    } catch (err: any) {
      toastError(err.message || "Google authentication failed.");
    }
  };

  const dialog = (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/75 px-3 py-4 backdrop-blur-sm sm:px-6 sm:py-12 md:items-center [[data-theme=pearl]_&]:bg-slate-900/45"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={mode === "signin" ? "Sign in to IFXTrades" : "Create IFXTrades account"}
        className="relative grid w-full max-w-3xl grid-cols-1 overflow-hidden rounded-2xl border border-white/10 bg-[#0B101B] text-[#F8FAFC] shadow-2xl focus:outline-none md:grid-cols-12 [[data-theme=pearl]_&]:border-[#0F172A]/12 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Pane (5 cols): Brand, Account Summary, Value Bullets, Trust Badges & Links */}
        <div className="order-2 flex flex-col justify-between border-t border-white/10 bg-[#05070B] p-5 sm:p-6 md:order-1 md:col-span-5 md:border-t-0 md:border-r md:p-7 [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB]">
          <div className="space-y-6">
            {/* Brand Mark */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D4AF37] text-xs font-semibold text-[#05070B]">
                IFX
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                  IFXTrades
                </div>
                <div className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                  Est. 2018 · Non-broker FinTech
                </div>
              </div>
            </div>

            {/* Account Summary */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                Institutional desk access
              </div>
              <h2 className="text-lg font-semibold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                {mode === "signin" ? "Sign in to your account" : "Create your free account"}
              </h2>
              <p className="text-xs leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
                {mode === "signin"
                  ? "Access your Tradebook logs, webinar seats, and training progress."
                  : "Start with Tradebook local logging, Track 01 manual, and live sessions."}
              </p>
            </div>

            {/* Value Bullets */}
            <ul className="space-y-2.5 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>Sync Tradebook execution logs &amp; risk metrics</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>Reserve seats for Sunday institutional webinars</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>Read-only, non-custodial architecture</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" />
                <span>Manage Pro passes and billing in one place</span>
              </li>
            </ul>
          </div>

          {/* Trust Badges & Real Links */}
          <div className="mt-8 space-y-3 border-t border-white/10 pt-5 [[data-theme=pearl]_&]:border-[#0F172A]/10">
            <div className="flex flex-wrap gap-1.5">
              {["Visa", "Mastercard", "UPI", "Apple Pay", "USDT / USDC", "Read-Only Non-Custodial"].map((badge) => (
                <span
                  key={badge}
                  className="rounded-md border border-white/10 bg-white/[0.03] px-2 py-1 text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:border-[#0F172A]/12 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#334155]"
                >
                  {badge}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">
              <a
                href="/pricing"
                className="inline-flex min-h-[40px] items-center rounded-sm px-1.5 transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Pricing
              </a>
              <a
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center rounded-sm px-1.5 transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Terms
              </a>
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center rounded-sm px-1.5 transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Privacy
              </a>
              <a
                href="/contact"
                className="inline-flex min-h-[40px] items-center rounded-sm px-1.5 transition-colors duration-150 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                Contact
              </a>
            </div>
          </div>
        </div>

        {/* Right Pane (7 cols): Auth Form */}
        <div className="order-1 flex flex-col justify-between p-5 sm:p-6 md:order-2 md:col-span-7 md:p-7">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                {mode === "signin" ? "Sign in" : "Create account"}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/12 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:bg-[#E2E8F0] [[data-theme=pearl]_&]:hover:text-[#0F172A] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Tab Switcher */}
            <div
              role="group"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:bg-[#F5F7FB]"
            >
              <button
                type="button"
                aria-pressed={mode === "signin"}
                onClick={() => { setMode("signin"); setAuthError(null); }}
                className={`min-h-[40px] rounded-lg py-2 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                  mode === "signin"
                    ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                    : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-[#475569] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                aria-pressed={mode === "signup"}
                onClick={() => { setMode("signup"); setAuthError(null); }}
                className={`min-h-[40px] rounded-lg py-2 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                  mode === "signup"
                    ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                    : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-[#475569] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                }`}
              >
                Create account
              </button>
            </div>

            {/* Auth Error Display */}
            {authError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:text-[#BE123C]"
              >
                {authError}
              </div>
            )}

            {/* Email/Password Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-full-name"
                    className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-[#334155]"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]" />
                    <input
                      id="auth-full-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={e => setFullName(e.target.value)}
                      placeholder="John Doe"
                      className="h-11 sm:h-10 w-full rounded-xl border border-white/15 bg-[#05070B] pl-10 pr-4 text-base sm:text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/18 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder-[#475569] [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-[#334155]"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="trader@domain.com"
                    className="h-11 sm:h-10 w-full rounded-xl border border-white/15 bg-[#05070B] pl-10 pr-4 text-base sm:text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/18 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder-[#475569] [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-[#334155]"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="h-11 sm:h-10 w-full rounded-xl border border-white/15 bg-[#05070B] pl-10 pr-4 text-base sm:text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/18 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder-[#475569] [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] text-sm font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                {loading ? "Authenticating..." : mode === "signin" ? "Sign in to desk" : "Create account"}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-white/10 [[data-theme=pearl]_&]:bg-[#0F172A]/10" />
              <span className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-[#475569]">Or continue with</span>
              <div className="h-px flex-1 bg-white/10 [[data-theme=pearl]_&]:bg-[#0F172A]/10" />
            </div>

            {/* Google OAuth */}
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="flex h-11 sm:h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-white/[0.08] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-[#0F172A]/18 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:hover:bg-[#E2E8F0] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
            >
              <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
              </svg>
              Google
            </button>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-[#94A3B8] [[data-theme=pearl]_&]:border-[#0F172A]/10 [[data-theme=pearl]_&]:text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]" aria-hidden="true" />
              Secured by Supabase Auth
            </span>
            <span>Non-custodial</span>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return dialog;
  return createPortal(dialog, document.body);
};
