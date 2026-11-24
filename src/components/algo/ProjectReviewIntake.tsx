import React, { useState, useEffect } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Send,
  RefreshCw,
  Copy,
  Check,
  ShieldAlert,
  ArrowRight,
  Terminal,
} from "lucide-react";

const STORAGE_KEY = "ifx_algo_enquiry_draft_v1";

interface FormData {
  name: string;
  email: string;
  platform: string;
  market: string;
  project_summary: string;
  timeline: string;
  client_submission_key: string;
}

const INITIAL_FORM: FormData = {
  name: "",
  email: "",
  platform: "MT5",
  market: "Forex",
  project_summary: "",
  timeline: "2-4 weeks",
  client_submission_key: "",
};

export const PLATFORMS = [
  { id: "MT5", label: "MetaTrader 5 (MQL5)" },
  { id: "MT4", label: "MetaTrader 4 (MQL4)" },
  { id: "TradingView", label: "TradingView (PineScript v5/v6)" },
  { id: "Python", label: "Python (AsyncIO / ccxt / pandas-ta)" },
  { id: "cTrader", label: "cTrader (C# .NET)" },
  { id: "FIX API", label: "Custom FIX API / Institutional Bridge" },
  { id: "Other", label: "Other Execution Framework" },
];

export const MARKETS = [
  { id: "Forex", label: "Forex (Majors, Minors & Crosses)" },
  { id: "Commodities", label: "Commodities (XAUUSD, Oil, Metals)" },
  { id: "Indices", label: "Equity Indices (US30, NAS100, DAX)" },
  { id: "Crypto", label: "Crypto Assets (BTC, ETH, Derivatives)" },
  { id: "Multi-asset", label: "Multi-Asset Execution" },
];

export const TIMELINES = [
  { id: "Flexible", label: "Flexible (Quality & rigor first)" },
  { id: "1-2 weeks", label: "1-2 Weeks (Standard milestone)" },
  { id: "2-4 weeks", label: "2-4 Weeks (Complex multi-asset logic)" },
  { id: "Urgent", label: "Urgent (Fixed desk deadline)" },
];

export const ProjectReviewIntake: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Initialize or restore draft & idempotency key
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          setFormData({
            ...INITIAL_FORM,
            ...parsed,
            client_submission_key: parsed.client_submission_key || crypto.randomUUID(),
          });
          return;
        }
      }
    } catch {
      // Fallback if sessionStorage is disabled
    }

    setFormData((prev) => ({
      ...prev,
      client_submission_key: prev.client_submission_key || crypto.randomUUID(),
    }));
  }, []);

  // Sync draft to sessionStorage
  const updateField = (field: keyof FormData, value: string) => {
    setErrorMsg(null);
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  };

  const handleCopyRef = async () => {
    if (!submittedRef) return;
    try {
      await navigator.clipboard.writeText(submittedRef);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleReset = () => {
    const newKey = crypto.randomUUID();
    const fresh: FormData = {
      ...INITIAL_FORM,
      client_submission_key: newKey,
    };
    setFormData(fresh);
    setSubmittedRef(null);
    setErrorMsg(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Client-side validation
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      setErrorMsg("Please enter your name (minimum 2 characters).");
      return;
    }

    if (!formData.email.trim() || !formData.email.includes("@")) {
      setErrorMsg("Please provide a valid business or contact email address.");
      return;
    }

    if (!formData.project_summary.trim() || formData.project_summary.trim().length < 20) {
      setErrorMsg("Please provide a summary of your strategy rules (minimum 20 characters).");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/project-enquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Idempotency-Key": formData.client_submission_key,
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success) {
        if (response.status === 409) {
          setErrorMsg(
            "Conflict: This submission key was previously used for a different payload. Click below to generate a new key and resubmit."
          );
        } else {
          setErrorMsg(data?.error || "Submission failed. Please check your network and try again.");
        }
        return;
      }

      // Success: Record reference, clear draft
      setSubmittedRef(data.reference);
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore
      }
    } catch (err: any) {
      setErrorMsg(
        "Network connection interrupted. Your draft and submission key have been preserved. You can safely retry without duplicate records."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-6 sm:p-10 text-center shadow-2xl">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#10B981]/10 text-[#10B981]">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">Project Review Enquiry Received</h3>
        <p className="mt-2 text-sm text-[#CBD5E1] max-w-lg mx-auto leading-relaxed">
          Your trading algorithm requirements have been durably logged in our project intake register.
        </p>

        {/* Reference Block */}
        <div className="mt-6 inline-flex flex-col sm:flex-row items-center gap-3 rounded-xl border border-[#D4AF37]/30 bg-[#06080D] px-5 py-3 font-mono text-sm">
          <span className="text-xs uppercase tracking-widest text-[#D4AF37]">Reference ID:</span>
          <span className="font-bold text-white tracking-wider">{submittedRef}</span>
          <button
            type="button"
            onClick={handleCopyRef}
            aria-label="Copy project reference"
            className="flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:border-[#D4AF37] hover:text-[#D4AF37] transition"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>

        {/* Handover Notice */}
        <div className="mt-8 rounded-xl border border-white/10 bg-[#06080D]/60 p-5 text-left text-xs text-slate-300 space-y-2 max-w-xl mx-auto">
          <div className="font-bold text-white uppercase tracking-wider text-[11px] flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-[#D4AF37]" />
            What happens next:
          </div>
          <ol className="list-decimal pl-4 space-y-1.5 text-slate-400">
            <li>Our engineering desk reviews your logic, platform targets, and indicators.</li>
            <li>We draft a written technical scope and agree on verification test criteria.</li>
            <li>You receive an itemized quote with explicit deliverables before any coding begins.</li>
          </ol>
        </div>

        <div className="mt-8">
          <button
            type="button"
            onClick={handleReset}
            className="font-mono text-xs text-slate-400 hover:text-white underline underline-offset-4"
          >
            Submit another project enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border border-white/10 bg-[#0D121D] shadow-2xl relative overflow-hidden ${compact ? "p-5 sm:p-7" : "p-6 sm:p-10"}`}>
      {/* Top Accent Line */}
      <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent opacity-50" />

      {/* Security Disclaimer Banner */}
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-[#D4AF37]/20 bg-[#D4AF37]/5 p-4 text-xs text-[#CBD5E1]">
        <ShieldAlert className="h-5 w-5 shrink-0 text-[#D4AF37] mt-0.5" />
        <div className="space-y-1">
          <div className="font-bold text-white uppercase tracking-wider text-[11px]">Strict Security & Anonymity Policy</div>
          <p className="leading-relaxed text-slate-300">
            Do <strong>not</strong> submit broker credentials, live account passwords, API secret keys, or proprietary compiled binaries. Strategy requirements are scoped strictly on logic, math, and verification criteria.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Full Name */}
          <div>
            <label htmlFor="algo-intake-name" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Full Name <span className="text-[#D4AF37]">*</span>
            </label>
            <input
              id="algo-intake-name"
              type="text"
              autoComplete="name"
              required
              aria-required="true"
              value={formData.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="e.g. Alex Mercer"
              className="w-full rounded-xl border border-white/10 bg-[#06080D] px-4 py-3 text-sm text-white placeholder-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            />
          </div>

          {/* Email */}
          <div>
            <label htmlFor="algo-intake-email" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Contact / Business Email <span className="text-[#D4AF37]">*</span>
            </label>
            <input
              id="algo-intake-email"
              type="email"
              autoComplete="email"
              required
              aria-required="true"
              value={formData.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="e.g. alex@fundcapital.com"
              className="w-full rounded-xl border border-white/10 bg-[#06080D] px-4 py-3 text-sm text-white placeholder-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Target Platform */}
          <div>
            <label htmlFor="algo-intake-platform" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Platform <span className="text-[#D4AF37]">*</span>
            </label>
            <select
              id="algo-intake-platform"
              value={formData.platform}
              onChange={(e) => updateField("platform", e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#06080D] px-3.5 py-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              {PLATFORMS.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#06080D] text-white">
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Target Market */}
          <div>
            <label htmlFor="algo-intake-market" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Market <span className="text-[#D4AF37]">*</span>
            </label>
            <select
              id="algo-intake-market"
              value={formData.market}
              onChange={(e) => updateField("market", e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#06080D] px-3.5 py-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              {MARKETS.map((m) => (
                <option key={m.id} value={m.id} className="bg-[#06080D] text-white">
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Timeline */}
          <div>
            <label htmlFor="algo-intake-timeline" className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
              Target Timeline
            </label>
            <select
              id="algo-intake-timeline"
              value={formData.timeline}
              onChange={(e) => updateField("timeline", e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#06080D] px-3.5 py-3 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
            >
              {TIMELINES.map((t) => (
                <option key={t.id} value={t.id} className="bg-[#06080D] text-white">
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Project Summary */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="algo-intake-summary" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Strategy Rules & Project Summary <span className="text-[#D4AF37]">*</span>
            </label>
            <span className="text-[11px] text-slate-500 font-mono">
              {formData.project_summary.length} / 5000
            </span>
          </div>
          <textarea
            id="algo-intake-summary"
            rows={compact ? 4 : 5}
            required
            aria-required="true"
            minLength={20}
            maxLength={5000}
            value={formData.project_summary}
            onChange={(e) => updateField("project_summary", e.target.value)}
            placeholder="Explain your rules in plain terms: What triggers entry? What sets invalidation / stop-loss? What are the position-sizing rules and target holding timeframes?"
            className="w-full rounded-xl border border-white/10 bg-[#06080D] p-4 text-sm text-white placeholder-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] leading-relaxed"
          />
        </div>

        {/* Error / Conflict Banner */}
        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="flex-1 space-y-1">
              <p>{errorMsg}</p>
              {errorMsg.includes("Conflict") && (
                <button
                  type="button"
                  onClick={() => updateField("client_submission_key", crypto.randomUUID())}
                  className="font-bold underline text-white hover:text-[#D4AF37] block mt-1"
                >
                  Regenerate unique submission key and retry
                </button>
              )}
            </div>
          </div>
        )}

        {/* Submit Button */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            <span>Encrypted transmission · Zero broker key sharing</span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-xl bg-[#D4AF37] px-8 py-4 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] shadow-lg shadow-[#D4AF37]/15 transition-all hover:bg-[#E8CC91] hover:shadow-xl hover:shadow-[#D4AF37]/25 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                <span>Recording Enquiry…</span>
              </>
            ) : (
              <>
                <span>Request a project review</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};
