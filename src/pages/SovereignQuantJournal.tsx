import React, { useState } from "react";
import { KeyRound, Copy, Check, AlertCircle, BookOpen, Upload, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";

export const SovereignQuantJournal: React.FC = () => {
  const [token, setToken] = useState("");
  const [tokenLoading, setTokenLoading] = useState(false);
  const [tokenError, setTokenError] = useState("");
  const [copied, setCopied] = useState(false);

  const createSyncToken = async () => {
    setTokenLoading(true);
    setTokenError("");
    setToken("");
    try {
      const response = await fetch("/api/journal/sync-token", { method: "POST", credentials: "include" });
      const payload = await response.json();
      if (!response.ok || payload?.success !== true || typeof payload?.data?.sync_token !== "string" || !payload.data.sync_token) {
        throw new Error(payload?.message || "The server did not issue a sync token.");
      }
      setToken(payload.data.sync_token);
    } catch (error) {
      setTokenError(error instanceof Error ? error.message : "Unable to create a sync token. Please try again.");
    } finally {
      setTokenLoading(false);
    }
  };

  const copyToken = async () => {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setTokenError("Clipboard access was denied. Select and copy the token manually.");
    }
  };

  return (
    <>
      <PageMeta
        title="Trading Journal & Execution Review | IFXTrades"
        description="Review your own imported trading records. Performance analysis is shown only when supported by records you provide."
        path="/journal"
      />
      <main className="min-h-screen bg-[#080B10] px-4 py-12 text-white sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="border-b border-white/10 pb-8">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">
              <BookOpen className="h-4 w-4" /> Trading journal
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-5xl">Your trading record. Your data.</h1>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">
              Import or connect your own trade history to review execution, risk and consistency. IFXTrades does not populate this journal with sample trades or assumed performance figures.
            </p>
          </div>

          <section className="mt-8 rounded-2xl border border-white/10 bg-[#10151D] p-6 sm:p-8" aria-labelledby="empty-journal-title">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#D6B46A]/20 bg-[#D6B46A]/10 text-[#D6B46A]">
              <Upload className="h-5 w-5" />
            </div>
            <h2 id="empty-journal-title" className="mt-5 text-xl font-semibold">No trade records available</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
              Performance metrics, replay charts and behavioural analysis will appear only after genuine trade records have been connected and validated. There are no demo results or placeholder statistics in this view.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/tradebook" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2.5 text-sm font-semibold text-[#10151D] hover:bg-[#E6CA8B]">
                Open tradebook
              </Link>
              <Link to="/contact" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-white hover:border-white/30">
                Ask about account connection
              </Link>
            </div>
          </section>

          <section className="mt-6 rounded-2xl border border-white/10 bg-[#10151D] p-6 sm:p-8" aria-labelledby="sync-title">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/5 text-[#D6B46A]"><KeyRound className="h-5 w-5" /></div>
              <div>
                <h2 id="sync-title" className="font-semibold">MT5 sync credentials</h2>
                <p className="mt-1 text-xs text-slate-400">A credential is displayed only after the server successfully issues it.</p>
              </div>
            </div>
            <button type="button" onClick={createSyncToken} disabled={tokenLoading} className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#D6B46A]/35 px-4 py-2.5 text-sm font-medium text-[#E6CA8B] hover:bg-[#D6B46A]/10 disabled:cursor-wait disabled:opacity-50">
              <ShieldCheck className="h-4 w-4" /> {tokenLoading ? "Requesting credential…" : "Request sync credential"}
            </button>
            {tokenError && <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-rose-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{tokenError}</p>}
            {token && (
              <div className="mt-4 rounded-xl border border-white/10 bg-[#080B10] p-4">
                <label htmlFor="journal-sync-token" className="text-xs text-slate-400">Server-issued sync credential</label>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input id="journal-sync-token" readOnly value={token} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#10151D] px-3 py-2.5 font-mono text-xs text-white" />
                  <button type="button" onClick={copyToken} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-4 py-2.5 text-sm font-semibold text-[#10151D]">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-2 text-xs text-slate-500">Keep this credential private. Revoke or rotate it if it is exposed.</p>
              </div>
            )}
          </section>

          <p className="mt-6 text-xs leading-5 text-slate-500">
            Imported records are user-provided data. Calculated statistics are descriptive and are not an audit, broker statement, proof of execution or investment advice.
          </p>
        </div>
      </main>
    </>
  );
};

export default SovereignQuantJournal;
