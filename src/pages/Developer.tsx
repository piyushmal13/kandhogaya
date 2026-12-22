import React, { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Copy, Check } from "lucide-react";

interface McpToolMeta {
  name: string;
  version: string;
  access: "public" | "authenticated";
  scopes: string[];
  description: string;
}

const ENDPOINT = "https://www.ifxtrades.com/api/mcp";

const SAMPLE_CURL = `curl -X POST ${ENDPOINT} \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"ifx.search_instruments","arguments":{"query":"GBPUSD","assetClass":"forex"}}}'`;

export const Developer: React.FC = () => {
  const [tools, setTools] = useState<McpToolMeta[]>([]);
  const [protocolVersion, setProtocolVersion] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    let active = true;
    fetch("/api/mcp")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json) => {
        if (!active) return;
        const d = json?.data;
        if (d && Array.isArray(d.tools)) {
          setTools(d.tools);
          setProtocolVersion(typeof d.protocolVersion === "string" ? d.protocolVersion : null);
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
      await navigator.clipboard.writeText(ENDPOINT);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  };

  return (
    <>
      <Helmet>
        <title>IFX MCP &amp; Developer Documentation | IFXTrades</title>
        <meta
          name="description"
          content="Use IFXTrades public research tools in an assistant with a remote MCP connection."
        />
      </Helmet>
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-12 text-[#F8FAFC] sm:px-6 [[data-theme=pearl]_&]:text-slate-900">
        <header className="space-y-3 border-b border-white/10 pb-6 [[data-theme=pearl]_&]:border-slate-200">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Use IFX tools in your assistant</h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
            Look up instruments and calendar events, calculate position size, or test an SMA rule on candles you supply.
            The connection reads public research data. Your Tradebook, account and billing records stay private.
          </p>
        </header>

        <section aria-labelledby="mcp-connect" className="space-y-4 rounded-2xl border border-white/10 bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
          <h2 id="mcp-connect" className="text-lg font-semibold">Connect and try an instrument lookup</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
            <li>Add a remote MCP server in your client's settings. Choose Streamable HTTP if it asks for the transport.</li>
            <li>Enter the server address below.</li>
            <li>Ask “Which GBPUSD intervals does the IFX instrument lookup support?”</li>
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all font-mono text-xs">{ENDPOINT}</code>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium cursor-pointer [[data-theme=pearl]_&]:border-slate-300"
            >
              {copyStatus === "copied" ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
              Copy server address
            </button>
          </div>
          <p role="status" className="text-xs">
            {copyStatus === "copied" ? "Server address copied." : copyStatus === "failed" ? "Select the address above to copy it manually." : ""}
          </p>
          <p className="text-sm text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-700">
            To disconnect, remove IFXTrades from your client's remote servers. The MCP TypeScript reference client
            completed this lookup on 22 December 2026. Individual assistant apps are pending verification.
          </p>
        </section>

        <details className="space-y-4 rounded-xl border border-white/10 p-4 [[data-theme=pearl]_&]:border-slate-200">
          <summary className="flex min-h-11 cursor-pointer items-center font-semibold">Technical reference</summary>
          <p className="text-sm">Streamable HTTP, JSON-RPC 2.0 over POST /api/mcp.{protocolVersion ? ` Protocol version ${protocolVersion}.` : ""}</p>
          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-[#05070B] p-4 font-mono text-xs text-[#CBD5E1] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800">
            {SAMPLE_CURL}
          </pre>
          <h2 className="text-lg font-semibold">Available tools</h2>
          {status === "loading" && (
            <p className="text-sm text-[#94A3B8]">Loading tools…</p>
          )}
          {status === "error" && (
            <p role="alert" className="text-sm text-rose-300 [[data-theme=pearl]_&]:text-rose-700">
              Unable to load the tool list. Reload the page to retry.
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
        </details>
      </main>
    </>
  );
};

export default Developer;
