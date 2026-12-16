import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, Lock, Mail, User, ArrowRight } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { supabase } from "../../lib/supabase";
import { BRANDING } from "../../constants/branding";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "signin" | "signup";
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  defaultMode = "signin",
}) => {
  const { user, login, signup } = useAuth();
  const { success, error: toastError } = useToast();
  const [mode, setMode] = useState<"signin" | "signup">(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && user) {
      onClose();
    }
  }, [isOpen, user, onClose]);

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
          success("Account created. Welcome to IFXTrades.");
          onClose();
        } else {
          setAuthError(res.error || "Failed to create account. Check your details.");
        }
      } else {
        const res = await login(email.trim(), password);
        if (res.success) {
          success("Signed in.");
          onClose();
        } else {
          setAuthError(res.error || "Invalid email or password.");
        }
      }
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) toastError(error.message);
    } catch (err: unknown) {
      toastError(err instanceof Error ? err.message : "Google authentication failed.");
    }
  };

  const inputClass =
    "h-10 w-full rounded-xl border border-white/15 bg-[#05070B] pl-10 pr-3.5 text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]";

  const dialog = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-black/75 px-4 py-4 backdrop-blur-sm [[data-theme=pearl]_&]:bg-slate-900/45"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={mode === "signin" ? "Sign in to IFXTrades" : "Create IFXTrades account"}
        className="relative w-full max-w-[400px] rounded-2xl border border-white/10 bg-[#0B101B] p-5 text-[#F8FAFC] shadow-2xl focus:outline-none sm:p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src={BRANDING.logoUrl}
                alt="IFXTrades"
                className="h-9 w-9 shrink-0 rounded-lg object-contain"
              />
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  {mode === "signin" ? "Sign in" : "Create account"}
                </h2>
                <p className="text-xs font-medium text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                  IFX Trades
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign in dialog"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#CBD5E1] transition-colors duration-150 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:bg-slate-200 [[data-theme=pearl]_&]:hover:text-slate-900 [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>

          {/* Tab Switcher */}
          <div
            role="group"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100"
          >
            <button
              type="button"
              aria-pressed={mode === "signin"}
              onClick={() => {
                setMode("signin");
                setAuthError(null);
              }}
              className={`min-h-[38px] rounded-lg py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                mode === "signin"
                  ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                  : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === "signup"}
              onClick={() => {
                setMode("signup");
                setAuthError(null);
              }}
              className={`min-h-[38px] rounded-lg py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                mode === "signup"
                  ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                  : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
              }`}
            >
              Create account
            </button>
          </div>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            className="flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-white/[0.08] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-100 [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
          >
            <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                fill="#EA4335"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-white/10 [[data-theme=pearl]_&]:bg-slate-200" />
            <span className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500">or</span>
            <div className="h-px flex-1 bg-white/10 [[data-theme=pearl]_&]:bg-slate-200" />
          </div>

          {/* Auth Error Display */}
          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-[#BE123C]"
            >
              {authError}
            </div>
          )}

          {/* Email/Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "signup" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-full-name"
                  className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                >
                  Full name
                </label>
                <div className="relative">
                  <User
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                  />
                  <input
                    id="auth-full-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="John Doe"
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
              >
                Email address
              </label>
              <div className="relative">
                <Mail
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trader@domain.com"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  aria-hidden="true"
                  strokeWidth={1.5}
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                />
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className={inputClass}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] text-sm font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
            >
              <span>
                {loading
                  ? mode === "signin"
                    ? "Signing in..."
                    : "Creating account..."
                  : mode === "signin"
                  ? "Sign in"
                  : "Create account"}
              </span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>
          </form>

          {/* Compact Legal Links */}
          <p className="pt-1 text-center text-[11px] text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
            By continuing, you agree to our{" "}
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900"
            >
              Terms
            </a>{" "}
            and{" "}
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900"
            >
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return dialog;
  return createPortal(dialog, document.body);
};
