import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Terminal, Copy, Check, ShieldCheck, AlertTriangle } from "lucide-react";

interface McpToolMeta {
  name: string;
  version: string;
  access: "public" | "authenticated";
  scopes: string[];
  description: string;
}

const SAMPLE_CURL = `curl -X POST https://www.ifxtrades.com/api/mcp \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ifx.list_indicators","arguments":{}}}'`;

export const Developer: React.FC = () => {
  const [tools, setTools] = useState<McpToolMeta[]>([]);
  const [protocolVersion, setProtocolVersion] = useState<string>("Loading...");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/mcp")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json) => {
        if (!active) return;
        const d = json?.data;
        if (d && Array.isArray(d.tools)) {
          setTools(d.tools);
          setProtocolVersion(String(d.protocolVersion || "2025-03-26"));
          setStatus("ready");
        } else {
          setStatus("error");
        }
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_CURL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <>
      <Helmet>
        <title>IFX MCP &amp; Developer Documentation | IFXTrades</title>
        <meta
          name="description"
          content="Public read-only IFXTrades Model Context Protocol (MCP) Streamable HTTP tools for instruments, 30 verified indicators, economic calendar, position sizing, static code audits, and deterministic backtests."
        />
      </Helmet>
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-12 text-[#F8FAFC] sm:px-6 [[data-theme=pearl]_&]:text-slate-900">
        <header className="space-y-3 border-b border-white/10 pb-6 [[data-theme=pearl]_&]:border-slate-200">
          <div className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
            <Terminal className="h-4 w-4" aria-hidden="true" />
            IFX MCP · Streamable HTTP JSON-RPC 2.0
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Developer &amp; MCP Hub</h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
            Connect MCP-compatible clients to IFXTrades public deterministic research tools over{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs [[data-theme=pearl]_&]:bg-slate-100">
              POST /api/mcp
            </code>
            . Metadata endpoint:{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs [[data-theme=pearl]_&]:bg-slate-100">
              GET /api/mcp
            </code>
            . Protocol: <span className="font-mono">{protocolVersion}</span>.
          </p>
        </header>

        <section className="rounded-2xl border border-white/10 bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
          <div className="flex items-center justify-between gap-2 pb-3">
            <h2 className="text-base font-semibold">Quick Start (Harmless Read-Only Call)</h2>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium cursor-pointer [[data-theme=pearl]_&]:border-slate-300"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy curl"}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#05070B] p-4 font-mono text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800">
            {SAMPLE_CURL}
          </pre>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-semibold">Registered Tools ({status === "ready" ? tools.length : "—"})</h2>
          {status === "loading" && (
            <p className="text-sm text-[#94A3B8]">Loading live registry from GET /api/mcp...</p>
          )}
          {status === "error" && (
            <p role="alert" className="text-sm text-rose-300 [[data-theme=pearl]_&]:text-rose-700">
              Unable to load tool registry right now. Retry or inspect GET /api/mcp directly.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {tools.map((t) => (
              <div
                key={t.name}
                className="rounded-xl border border-white/10 bg-[#0B101B] p-4 space-y-1.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="font-mono text-xs font-semibold text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">
                    {t.name}
                  </code>
                  <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] uppercase [[data-theme=pearl]_&]:bg-slate-100">
                    v{t.version} · {t.access}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                  {t.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] p-4 text-xs leading-relaxed space-y-1.5 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-300 [[data-theme=pearl]_&]:text-emerald-900">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Security Boundaries
            </div>
            <p className="text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
              Read-only public research tools only. No customer Tradebook records, CRM data, credentials, arbitrary SQL, code execution, or broker order placement are exposed via MCP.
            </p>
          </div>
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/[0.06] p-4 text-xs leading-relaxed space-y-1.5 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50">
            <div className="flex items-center gap-1.5 font-semibold text-amber-200 [[data-theme=pearl]_&]:text-amber-950">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" /> Interoperability Notice
            </div>
            <p className="text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
              Third-party desktop client certification (Claude Desktop, ChatGPT, Cursor, Codex) is listed as pending until verified with live external handshakes. Supports JSON-RPC <code>initialize</code>, <code>notifications/initialized</code> (202), <code>ping</code>, <code>tools/list</code>, and <code>tools/call</code>.
            </p>
          </div>
        </section>
      </main>
    </>
  );
};

export default Developer;
