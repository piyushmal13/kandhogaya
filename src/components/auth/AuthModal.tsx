import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { X, Lock, Mail, User, ArrowRight } from "lucide-react";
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

  useEffect(() => {
    setMode(defaultMode);
    setAuthError(null);
  }, [defaultMode, isOpen]);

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
          success("Account registered successfully! Welcome to IFXTrades.");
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
      className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-black/80 px-3 pt-28 pb-8 backdrop-blur-md sm:px-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="relative w-full max-w-md rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-6 text-[#F8FAFC] shadow-2xl shadow-black/80 sm:p-8 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close sign in dialog"
          className="absolute right-4 top-4 rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="space-y-1.5 pr-8">
          <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D4AF37]">
            IFXTrades Account
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
            {mode === "signin" ? "Sign in to your account" : "Create free account"}
          </h2>
          <p className="text-xs text-[#CBD5E1]">
            {mode === "signin"
              ? "Save your Tradebook logs, webinar seats, and training progress."
              : "Free access to Tradebook local log, Free Track 01 manual, and live sessions."}
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#06080D] border border-[#D4AF37]/20">
          <button
            type="button"
            onClick={() => { setMode("signin"); setAuthError(null); }}
            className={`py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
              mode === "signin"
                ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20"
                : "text-[#CBD5E1] hover:text-[#F8FAFC]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode("signup"); setAuthError(null); }}
            className={`py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
              mode === "signup"
                ? "bg-[#D4AF37] text-[#06080D] shadow-md shadow-[#D4AF37]/20"
                : "text-[#CBD5E1] hover:text-[#F8FAFC]"
            }`}
          >
            Create Account
          </button>
        </div>

        {/* Auth Error Display */}
        {authError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono">
            {authError}
          </div>
        )}

        {/* Email/Password Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-white/60">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  placeholder="e.g. John Doe"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-xs text-white placeholder-white/30 focus:border-[#D4AF37] focus:outline-none transition-colors"
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-wider text-white/60">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="trader@domain.com"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-xs text-white placeholder-white/30 focus:border-[#D4AF37] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-mono uppercase tracking-wider text-white/60">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder=" | | | | | | | | | | | | "
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#06080D] border border-white/10 text-xs text-white placeholder-white/30 focus:border-[#D4AF37] focus:outline-none transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] font-black text-xs uppercase tracking-widest transition-all shadow-lg shadow-[#D4AF37]/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? "Authenticating..." : mode === "signin" ? "Sign In to Desk" : "Create Account Free"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="h-px flex-1 bg-white/10" />
          <span className="text-[10px] font-mono text-white/30 uppercase">Or continue with</span>
          <div className="h-px flex-1 bg-white/10" />
        </div>

        {/* Google OAuth */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="w-full py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-bold text-white transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
          </svg>
          Google
        </button>
      </div>
    </div>
  );

  if (typeof document === "undefined") return dialog;
  return createPortal(dialog, document.body);
};
