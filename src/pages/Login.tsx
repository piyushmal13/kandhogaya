import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Lock, Mail, Phone, User } from "lucide-react";

import { PageMeta } from "../components/site/PageMeta";
import { BRANDING } from "../constants/branding";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { supabase } from "../lib/supabase";

const GoogleIcon = () => (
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
);

export const Login = () => {
  const { user, loading: authLoading, login, signup, verifyOtp } = useAuth();
  const { success, error: toastError, info } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && user) {
      navigate("/journal", { replace: true });
    }
  }, [authLoading, user, navigate]);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const [token, setToken] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [signupSent, setSignupSent] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const searchParams = new URLSearchParams(globalThis.location.search);
    if (searchParams.get("tab") === "signup" || searchParams.get("mode") === "signup") {
      setIsSignUp(true);
    }
    const hash = globalThis.location.hash;
    if (hash?.includes("error_description")) {
      const params = new URLSearchParams(hash.substring(1));
      const errorDesc = params.get("error_description");
      if (errorDesc) {
        toastError(`Authentication error: ${errorDesc.replaceAll("+", " ")}`);
        globalThis.history.replaceState(null, "", globalThis.location.pathname);
      }
    }
  }, [toastError]);

  const handlePasswordFlow = async () => {
    if (signupSent) {
      const result = await verifyOtp(email, token);
      if (result.success) {
        success("Account verified.");
        navigate("/dashboard");
      } else {
        toastError(`Verification failed: ${result.error}`);
      }
      return;
    }

    if (isSignUp) {
      if (!fullName.trim()) {
        toastError("Full name is required.");
        return;
      }
      const result = await signup(email.trim(), password, fullName.trim(), phone.trim());
      if (result.success) {
        if (result.needsEmailConfirmation) {
          setSignupSent(true);
          info("Account created. Enter the verification code sent to your email.");
        } else {
          success("Account created. Welcome to IFXTrades.");
          navigate("/dashboard");
        }
      } else {
        toastError(`Sign up failed: ${result.error}`);
      }
    } else {
      const result = await login(email.trim(), password);
      if (result.success) {
        success("Signed in.");
        navigate("/dashboard");
      } else {
        toastError(`Sign in failed: ${result.error}`);
      }
    }
  };

  const handleSubmit = async (event: React.SyntheticEvent) => {
    event.preventDefault();
    setLoading(true);

    try {
      await handlePasswordFlow();
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${globalThis.location.origin}/dashboard`,
      },
    });

    if (error) {
      toastError(error.message);
    }
  };

  const getButtonText = () => {
    if (loading) return isSignUp ? "Creating account..." : "Signing in...";
    if (signupSent) return "Verify account";
    return isSignUp ? "Create account" : "Sign in";
  };

  const inputClass =
    "h-10 w-full rounded-xl border border-white/15 bg-[#05070B] pl-10 pr-3.5 text-sm text-[#F8FAFC] placeholder-[#94A3B8] transition-[border-color,box-shadow] duration-150 focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder-slate-500 [[data-theme=pearl]_&]:focus:border-[#9A6F0C] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]";

  if (!authLoading && user) {
    return null;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#05070B] px-4 py-6 [[data-theme=pearl]_&]:bg-[#F5F7FB]">
      <PageMeta
        title="Sign In | IFXTrades"
        description="Sign in to IFXTrades to access your Tradebook, calculators, and saved sessions."
        path="/login"
        robots="noindex,follow"
      />

      <div className="w-full max-w-[400px] rounded-2xl border border-white/10 bg-[#0B101B] p-5 text-[#F8FAFC] shadow-2xl sm:p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">
        <div className="space-y-4">
          {/* Header */}
          <div className="flex items-center gap-3">
            <img
              src={BRANDING.logoUrl}
              alt="IFXTrades"
              className="h-9 w-9 shrink-0 rounded-lg object-contain"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold tracking-tight text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                  IFX Trades
                </span>
                <span className="text-xs text-[#64748B]">·</span>
                <h1 className="text-base font-semibold leading-tight tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  {signupSent ? "Verify your email" : isSignUp ? "Create account" : "Sign in"}
                </h1>
              </div>
              <p className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                IFXTrades Tradebook &amp; research access
              </p>
            </div>
          </div>

          {/* Sign In / Create Account Tab Toggle */}
          {!signupSent && (
            <div
              role="group"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-[#05070B] p-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-100"
            >
              <button
                type="button"
                aria-pressed={!isSignUp}
                onClick={() => {
                  setIsSignUp(false);
                  setSignupSent(false);
                }}
                className={`min-h-[38px] rounded-lg py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                  !isSignUp
                    ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                    : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                aria-pressed={isSignUp}
                onClick={() => {
                  setIsSignUp(true);
                  setSignupSent(false);
                }}
                className={`min-h-[38px] rounded-lg py-1.5 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C] ${
                  isSignUp
                    ? "bg-[#D4AF37] font-semibold text-[#05070B]"
                    : "text-[#CBD5E1] hover:text-white [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                }`}
              >
                Create account
              </button>
            </div>
          )}

          {/* Google OAuth */}
          {!signupSent && (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="flex h-10 w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.04] text-xs font-medium text-[#F8FAFC] transition-colors duration-150 hover:bg-white/[0.08] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-100 [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
              >
                <GoogleIcon />
                <span>Continue with Google</span>
              </button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-white/10 [[data-theme=pearl]_&]:bg-slate-200" />
                <span className="text-xs text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500">or</span>
                <div className="h-px flex-1 bg-white/10 [[data-theme=pearl]_&]:bg-slate-200" />
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {isSignUp && !signupSent && (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="fullName"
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
                      id="fullName"
                      required
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      className={inputClass}
                      placeholder="John Doe"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="phone"
                    className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                  >
                    Phone or Telegram (optional)
                  </label>
                  <div className="relative">
                    <Phone
                      aria-hidden="true"
                      strokeWidth={1.5}
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-500"
                    />
                    <input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      className={inputClass}
                      placeholder="+1 555 000 0000 or @handle"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="email"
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
                  id="email"
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={inputClass}
                  placeholder="trader@domain.com"
                />
              </div>
            </div>

            {!signupSent && (
              <div className="space-y-1.5">
                <label
                  htmlFor="password"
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
                    id="password"
                    required
                    type="password"
                    minLength={6}
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={inputClass}
                    placeholder="Minimum 6 characters"
                  />
                </div>
              </div>
            )}

            {signupSent && (
              <div className="space-y-3">
                <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-3 text-center text-xs font-medium text-[#E6C25A] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                  Enter the 6-digit verification code sent to your email.
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="otp-token"
                    className="block text-xs font-medium text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700"
                  >
                    Verification code
                  </label>
                  <input
                    id="otp-token"
                    required
                    type="text"
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#05070B] px-4 text-center font-mono text-lg tracking-[0.4em] text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                    placeholder="000000"
                    maxLength={6}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] text-sm font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
            >
              <span>{getButtonText()}</span>
              <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </button>

            <p className="pt-1 text-center text-[11px] leading-relaxed text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
              By continuing, you agree to our{" "}
              <a
                href="/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900"
              >
                Terms
              </a>
              ,{" "}
              <a
                href="/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900"
              >
                Privacy
              </a>
              , and{" "}
              <a
                href="/risk"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:hover:text-slate-900"
              >
                Risk Disclosures
              </a>
              .
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};
