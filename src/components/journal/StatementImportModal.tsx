import React, { useState, useCallback } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  Loader2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type { TradeExecution } from "../../lib/forexMath";
import { parseMt5Report } from "../../utils/mt5Parser";
import { evaluateTradeRisks } from "../../utils/tradeRiskGuard";
import { bulkUpsertTrades } from "../../services/journalService";

export interface StatementImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (result: { inserted: number; skipped: number; total: number }) => void;
  accountId?: string;
  userEmail?: string;
  /** Guest workspaces persist parsed statements locally without requiring auth. */
  onLocalSave?: (trades: TradeExecution[]) => Promise<{ inserted: number; skipped: number; total: number }>;
}

interface PreviewSummary {
  fileName: string;
  fileSizeKb: string;
  totalTrades: number;
  netPnl: number;
  grossProfit: number;
  grossLoss: number;
  commissions: number;
  swaps: number;
  winRatePct: number;
  dateRange: string;
  tradesWithoutSL: number;
  symbols: string[];
}

interface ParseDiagnostics {
  fileName: string;
  fileSizeKb: string;
  format: "MT5 XML" | "MT4/MT5 HTML" | "CSV / TSV" | "PDF Statement" | "Screenshot AI" | "Unknown";
  warnings: string[];
  failedReason?: string;
}

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/jpg", "image/webp"]);
const IMAGE_MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function isPdfFile(file: File): boolean {
  return file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
}

function resolveImageMimeType(file: File): string | null {
  const normalizedType = (file.type || "").split(";")[0].trim().toLowerCase();
  if (ALLOWED_IMAGE_MIME_TYPES.has(normalizedType)) {
    return normalizedType === "image/jpg" ? "image/jpeg" : normalizedType;
  }
  const lowerName = file.name.toLowerCase();
  for (const [ext, mime] of Object.entries(IMAGE_MIME_BY_EXT)) {
    if (lowerName.endsWith(ext)) return mime;
  }
  return null;
}

function mapVisionTradesToExecutions(rawTrades: unknown[]): TradeExecution[] {
  const fallbackNow = new Date().toISOString();
  const mapped: TradeExecution[] = [];

  for (const item of rawTrades) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const symbol = String(row.symbol ?? "").trim().toUpperCase().replace(/\s+/g, "");
    const rawDir = String(row.direction ?? "").trim().toUpperCase();
    const direction = rawDir === "SELL" ? "SELL" : rawDir === "BUY" ? "BUY" : null;
    const lots = Number(row.lots);
    const pnl = Number(row.pnl);
    if (!symbol || !direction || !Number.isFinite(lots) || lots <= 0 || !Number.isFinite(pnl)) {
      continue;
    }

    const openPrice = Number.isFinite(Number(row.openPrice)) ? Number(row.openPrice) : 0;
    const closePrice = Number.isFinite(Number(row.closePrice)) ? Number(row.closePrice) : openPrice;
    const stopLossNum = Number(row.stopLoss);
    const takeProfitNum = Number(row.takeProfit);
    const commissionNum = Number(row.commission);
    const swapNum = Number(row.swap);
    const openTime = typeof row.openTime === "string" && row.openTime.trim() ? row.openTime.trim() : fallbackNow;
    const closeTime = typeof row.closeTime === "string" && row.closeTime.trim() ? row.closeTime.trim() : openTime;
    const ticket = typeof row.ticket === "string" && row.ticket.trim() ? row.ticket.trim() : undefined;

    mapped.push({
      ticket,
      symbol,
      direction,
      lots,
      openTime,
      closeTime,
      openPrice,
      closePrice,
      stopLoss: Number.isFinite(stopLossNum) && stopLossNum > 0 ? stopLossNum : undefined,
      takeProfit: Number.isFinite(takeProfitNum) && takeProfitNum > 0 ? takeProfitNum : undefined,
      commission: Number.isFinite(commissionNum) ? commissionNum : 0,
      swap: Number.isFinite(swapNum) ? swapNum : 0,
      pnl,
    });
  }

  return mapped;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") {
    return file.arrayBuffer();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(new Error("Unable to read PDF file from disk."));
    reader.readAsArrayBuffer(file);
  });
}

function normalizePdfStatementText(rawText: string): string {
  return rawText
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) =>
      line
        .replace(/^--\s*\d+\s+of\s+\d+\s*--$/i, "")
        .replace(/\u00a0/g, " ")
        .replace(/[ ]{2,}/g, "\t")
        .replace(/\t+/g, "\t")
        .trim()
    )
    .filter((line) => line.length > 0)
    .join("\n");
}

function parseStatementWithPdfFallback(content: string, isPdf: boolean) {
  try {
    return parseMt5Report(content);
  } catch (primaryErr) {
    if (!isPdf) throw primaryErr;
    const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
    const headerPattern = /\b(symbol|instrument|item|ticker)\b/i;
    const metricPattern = /\b(profit|p\/l|pnl|volume|lots|size|type|direction|time)\b/i;
    for (let idx = 1; idx < lines.length; idx += 1) {
      const cells = lines[idx].split("\t");
      if (cells.length >= 4 && headerPattern.test(lines[idx]) && metricPattern.test(lines[idx])) {
        try {
          return parseMt5Report(lines.slice(idx).join("\n"));
        } catch {
          // Continue scanning subsequent header-like lines
        }
      }
    }
    throw primaryErr;
  }
}

function detectReportFormat(
  content: string,
  fileName: string
): "MT5 XML" | "MT4/MT5 HTML" | "CSV / TSV" | "PDF Statement" | "Unknown" {
  const trimmed = content.trim();
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".pdf")) {
    return "PDF Statement";
  }
  if (trimmed.startsWith("<?xml") || trimmed.includes("<Workbook") || lowerName.endsWith(".xml")) {
    return "MT5 XML";
  }
  if (
    trimmed.startsWith("<") ||
    /<table[\s>]/i.test(trimmed) ||
    lowerName.endsWith(".htm") ||
    lowerName.endsWith(".html")
  ) {
    return "MT4/MT5 HTML";
  }
  if (
    trimmed.includes(",") ||
    trimmed.includes(";") ||
    trimmed.includes("\t") ||
    lowerName.endsWith(".csv")
  ) {
    return "CSV / TSV";
  }
  return "Unknown";
}

function formatAccountTarget(accountId?: string, userEmail?: string, hasLocalSave?: boolean): string {
  if (accountId) {
    const shortId =
      accountId.length > 16 ? `${accountId.slice(0, 8)}…${accountId.slice(-4)}` : accountId;
    return userEmail ? `${userEmail} · Account ${shortId}` : `Account ${shortId}`;
  }
  if (userEmail) {
    return `${userEmail} · Primary Tradebook Account`;
  }
  if (hasLocalSave) {
    return "Local Browser Workspace (Guest Mode)";
  }
  return "Default Tradebook Account";
}

export const StatementImportModal: React.FC<StatementImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  accountId,
  userEmail,
  onLocalSave,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<ParseDiagnostics | null>(null);

  // Preview state - preserved on save failures
  const [previewTrades, setPreviewTrades] = useState<TradeExecution[] | null>(null);
  const [summary, setSummary] = useState<PreviewSummary | null>(null);

  const targetDestination = formatAccountTarget(accountId, userEmail, Boolean(onLocalSave));

  const resetState = useCallback(() => {
    setPreviewTrades(null);
    setSummary(null);
    setDiagnostics(null);
    setErrorMessage(null);
    setParsing(false);
    setSaving(false);
  }, []);

  const handleCancel = useCallback(() => {
    // Guaranteed: Cancel writes absolutely nothing to the database
    resetState();
    onClose();
  }, [resetState, onClose]);

  const stageParsedTrades = useCallback(
    (
      trades: TradeExecution[],
      fileName: string,
      fileSizeKb: string,
      detectedFormat: ParseDiagnostics["format"],
      warnings: string[] = []
    ) => {
      if (!trades.length) {
        throw new Error(
          "No closed trade records found. Ensure your statement or screenshot includes closed trades."
        );
      }

      // Calculate preview statistics with exact fee & P&L reconciliation
      const wins = trades.filter((t) => t.pnl > 0);
      const losses = trades.filter((t) => t.pnl < 0);
      const grossProfit = wins.reduce((acc, t) => acc + t.pnl, 0);
      const grossLoss = Math.abs(losses.reduce((acc, t) => acc + t.pnl, 0));
      const commissions = trades.reduce((acc, t) => acc + (t.commission || 0), 0);
      const swaps = trades.reduce((acc, t) => acc + (t.swap || 0), 0);
      // Net PnL = Gross Profit - Gross Loss + Commissions + Swaps
      const netPnl = grossProfit - grossLoss + commissions + swaps;
      const winRatePct = trades.length > 0 ? (wins.length / trades.length) * 100 : 0;

      const riskAudit = evaluateTradeRisks(trades, 10000);
      const symbols = Array.from(new Set(trades.map((t) => t.symbol.toUpperCase()))).slice(0, 6);

      // Date range
      const dates = trades
        .map((t) => new Date(t.closeTime || t.openTime).getTime())
        .filter((d) => Number.isFinite(d))
        .sort((a, b) => a - b);

      const dateRangeStr =
        dates.length >= 2
          ? `${new Date(dates[0]).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })} - ${new Date(dates[dates.length - 1]).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}`
          : "Single session";

      setDiagnostics({
        fileName,
        fileSizeKb,
        format: detectedFormat,
        warnings,
      });

      setSummary({
        fileName,
        fileSizeKb,
        totalTrades: trades.length,
        netPnl,
        grossProfit,
        grossLoss,
        commissions,
        swaps,
        winRatePct,
        dateRange: dateRangeStr,
        tradesWithoutSL: riskAudit.tradesWithoutStopLoss,
        symbols,
      });

      // Populate preview trades for user confirmation
      setPreviewTrades(trades);
    },
    []
  );

  const processFileContent = useCallback(
    (
      rawContent: string,
      fileName: string,
      fileSize: number,
      forcedFormat?: ParseDiagnostics["format"]
    ) => {
      const content = rawContent.replace(/^\uFEFF/, "");
      const fileSizeKb = (fileSize / 1024).toFixed(1) + " KB";
      const detectedFormat = forcedFormat || detectReportFormat(content, fileName);

      try {
        setParsing(true);
        setErrorMessage(null);

        if (!content.trim()) {
          throw new Error("The selected statement file is empty.");
        }

        const parseResult = parseStatementWithPdfFallback(content, detectedFormat === "PDF Statement");
        stageParsedTrades(
          parseResult.trades,
          fileName,
          fileSizeKb,
          detectedFormat,
          parseResult.errors || []
        );
      } catch (err: any) {
        const reason = err?.message || "Failed to parse statement.";
        setDiagnostics({
          fileName,
          fileSizeKb,
          format: detectedFormat,
          warnings: [],
          failedReason: reason,
        });
        setErrorMessage(reason);
      } finally {
        setParsing(false);
      }
    },
    [stageParsedTrades]
  );

  const handleSelectedFile = useCallback(
    async (file: File) => {
      const fileSizeKb = (file.size / 1024).toFixed(1) + " KB";
      resetState();
      if (!file.size) {
        const reason = "Empty file. No trades saved. Export a date range with closed trades and try again.";
        setDiagnostics({fileName: file.name, fileSizeKb, format: "Unknown", warnings: [], failedReason: reason});
        setErrorMessage(reason);
        return;
      }
      const imageMimeType = resolveImageMimeType(file);

      if (imageMimeType) {
        if (file.size > MAX_UPLOAD_BYTES) {
          const reason = "Image exceeds the 8 MB maximum size. Upload a compressed PNG, JPG, or WEBP screenshot.";
          setDiagnostics({
            fileName: file.name,
            fileSizeKb,
            format: "Screenshot AI",
            warnings: [],
            failedReason: reason,
          });
          setErrorMessage(reason);
          return;
        }

        try {
          setParsing(true);
          setErrorMessage(null);
          setDiagnostics(null);

          const buffer = await readFileAsArrayBuffer(file);
          const contentBase64 = arrayBufferToBase64(buffer);
          const response = await fetch("/api/journal/parse-statement-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              mimeType: imageMimeType,
              contentBase64,
            }),
          });

          const payload = (await response.json().catch(() => null)) as {
            success?: boolean;
            data?: { trades?: unknown[] } | null;
            error?: string | null;
          } | null;

          if (!response.ok || !payload?.success || !Array.isArray(payload?.data?.trades)) {
            throw new Error(
              payload?.error || "Unable to extract trade rows from this screenshot."
            );
          }

          const mappedTrades = mapVisionTradesToExecutions(payload.data.trades);
          stageParsedTrades(mappedTrades, file.name, fileSizeKb, "Screenshot AI", []);
        } catch (err: any) {
          const reason = err?.message || "Failed to parse statement screenshot.";
          setDiagnostics({
            fileName: file.name,
            fileSizeKb,
            format: "Screenshot AI",
            warnings: [],
            failedReason: reason,
          });
          setErrorMessage(reason);
        } finally {
          setParsing(false);
        }
        return;
      }

      if (isPdfFile(file)) {
        if (file.size > MAX_UPLOAD_BYTES) {
          const reason = "PDF file exceeds the 8 MB maximum size. Export a smaller PDF or an HTML/XML/CSV statement.";
          setDiagnostics({
            fileName: file.name,
            fileSizeKb,
            format: "PDF Statement",
            warnings: [],
            failedReason: reason,
          });
          setErrorMessage(reason);
          return;
        }

        try {
          setParsing(true);
          setErrorMessage(null);
          setDiagnostics(null);

          const buffer = await readFileAsArrayBuffer(file);
          const contentBase64 = arrayBufferToBase64(buffer);
          const response = await fetch("/api/journal/parse-statement-pdf", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: file.name,
              contentBase64,
            }),
          });

          const payload = (await response.json().catch(() => null)) as {
            success?: boolean;
            data?: { text?: string } | null;
            error?: string | null;
          } | null;

          if (!response.ok || !payload?.success || !payload?.data?.text) {
            throw new Error(
              payload?.error || "Unable to extract trade rows from this PDF statement."
            );
          }

          const normalizedText = normalizePdfStatementText(payload.data.text);
          processFileContent(normalizedText, file.name, file.size, "PDF Statement");
        } catch (err: any) {
          const reason = err?.message || "Failed to parse PDF statement.";
          setDiagnostics({
            fileName: file.name,
            fileSizeKb,
            format: "PDF Statement",
            warnings: [],
            failedReason: reason,
          });
          setErrorMessage(reason);
          setParsing(false);
        }
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const content = String(event.target?.result || "");
        processFileContent(content, file.name, file.size);
      };
      reader.onerror = () => {
        setErrorMessage("Unable to read file from disk.");
      };
      reader.readAsText(file);
    },
    [processFileContent, stageParsedTrades, resetState]
  );

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void handleSelectedFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void handleSelectedFile(file);
  };

  const handleConfirmSave = async () => {
    if (!previewTrades || !previewTrades.length || saving) return;

    try {
      setSaving(true);
      setErrorMessage(null);

      // Authenticated workspaces use the idempotent Supabase upsert. Guests
      // keep the same preview/duplicate contract while saving to local storage.
      const result =
        !accountId && !userEmail && onLocalSave
          ? await onLocalSave(previewTrades)
          : await bulkUpsertTrades(previewTrades, accountId);

      // Reset local state and notify parent
      resetState();
      onSuccess(result);
      onClose();
    } catch (err: any) {
      // Guaranteed: A failed save preserves the preview so user doesn't lose parsed data
      setErrorMessage(
        err?.message || "Database persistence failed. Your statement preview is preserved."
      );
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="statement-import-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#06080D]/85 backdrop-blur-md [[data-theme=pearl]_&]:bg-slate-900/55"
    >
      <div className="relative flex flex-col max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#0D121D] shadow-[0_24px_80px_rgba(0,0,0,0.6)] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-[0_24px_80px_rgba(15,23,42,0.18)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5 [[data-theme=pearl]_&]:border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#9A6F0C]">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3
                  id="statement-import-title"
                  className="text-lg font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900"
                >
                  Import Broker Statement
                </h3>
                <span className="rounded bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#10B981] [[data-theme=pearl]_&]:border [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                  Private Vault
                </span>
              </div>
              <p
                className="text-xs text-slate-300 truncate [[data-theme=pearl]_&]:text-slate-600"
                title={accountId ? `Target Account ID: ${accountId}` : targetDestination}
              >
                Target Destination: <span className="font-mono font-semibold text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806]">{targetDestination}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Close modal"
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:bg-slate-100 [[data-theme=pearl]_&]:hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Error Banner with Parsing Diagnostics */}
          {errorMessage && (
            <div className="flex items-start gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-900">
              <AlertTriangle
                className="h-4 w-4 shrink-0 text-rose-400 mt-0.5 [[data-theme=pearl]_&]:text-rose-600"
                aria-hidden="true"
              />
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="font-bold">
                  {previewTrades ? "Save Notice (Preview Preserved)" : "Statement Parsing Notice"}
                </div>
                <div>{errorMessage}</div>
                {diagnostics && (
                  <div className="rounded-lg border border-rose-500/20 bg-black/25 px-3 py-2 font-mono text-[11px] text-rose-200/90 space-y-1 [[data-theme=pearl]_&]:border-rose-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-rose-800">
                    <div>
                      File: <strong>{diagnostics.fileName}</strong> ({diagnostics.fileSizeKb}) · Detected Format:{" "}
                      <strong>{diagnostics.format}</strong>
                    </div>
                    {diagnostics.failedReason && !previewTrades && (
                      <div className="text-[10px] opacity-90">
                        {diagnostics.format === "Screenshot AI"
                          ? "Screenshot tip: Upload a clear PNG, JPG, or WEBP showing symbol, side (Buy/Sell), lots/size, and P&L."
                          : diagnostics.format === "PDF Statement"
                            ? "PDF tip: Ensure the PDF is text-based with closed trade columns, or upload a screenshot, HTML, XML, or CSV export."
                            : "Export tip: In MT4/MT5 Account History, right-click → Report → HTML or Open XML, or upload a screenshot/CSV."}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 1: Upload Zone (shown when no preview exists) */}
          {!previewTrades && (
            <div className="space-y-4">
              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition cursor-pointer ${
                  dragActive
                    ? "border-[#D4AF37] bg-[#D4AF37]/5 [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-amber-50/70"
                    : "border-white/15 bg-[#06080D]/60 hover:border-[#D4AF37]/50 hover:bg-[#06080D] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:hover:border-[#9A6F0C] [[data-theme=pearl]_&]:hover:bg-slate-100/80"
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D4AF37]/25 bg-[#D4AF37]/10 text-[#D4AF37] mb-4 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#9A6F0C]">
                  {parsing ? (
                    <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                  ) : (
                    <FileText className="h-7 w-7" aria-hidden="true" />
                  )}
                </div>
                <span className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  {parsing
                    ? "Extracting trade records..."
                    : "Drop your statement or trade screenshot here"}
                </span>
                <span className="mt-1 font-mono text-xs text-slate-300 [[data-theme=pearl]_&]:text-slate-600">
                  Works with <strong className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">MT4, MT5, cTrader, Binance/Bybit, Zerodha/Indian Brokers, &amp; Prop Firms</strong> via Screenshot, PDF, HTML, or CSV
                </span>
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.html,.htm,.xml,.csv,.txt"
                  onChange={handleFileInput}
                  disabled={parsing}
                  className="hidden"
                />
              </label>

              {/* Security & Verification Callout */}
              <div className="grid gap-3 sm:grid-cols-2 font-mono text-[11px] text-slate-300 [[data-theme=pearl]_&]:text-slate-700">
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#06080D] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <ShieldCheck className="h-4 w-4 text-[#10B981] shrink-0 [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
                  <span>Zero-Leak Parsing: Never shared with external third parties.</span>
                </div>
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#06080D] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <CheckCircle2 className="h-4 w-4 text-[#D4AF37] shrink-0 [[data-theme=pearl]_&]:text-[#9A6F0C]" aria-hidden="true" />
                  <span>Idempotent Sync: Re-importing ignores duplicates.</span>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Statement Preview (shown when parsed) */}
          {previewTrades && summary && (
            <div className="space-y-6">
              {/* Parsing Diagnostics & Target Account Strip */}
              {diagnostics && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#06080D] px-4 py-3 font-mono text-[11px] text-slate-300 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-300 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                      {diagnostics.format}
                    </span>
                    <span className="truncate">
                      {diagnostics.fileName} ({diagnostics.fileSizeKb})
                    </span>
                    <span className="inline-flex items-center gap-1 text-sky-300 [[data-theme=pearl]_&]:text-sky-800">
                      <Database className="h-3.5 w-3.5" aria-hidden="true" />
                      {accountId ? `Account ID: ${accountId}` : targetDestination}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={resetState}
                    disabled={saving}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-[10px] font-bold uppercase text-slate-200 hover:bg-white/10 transition cursor-pointer disabled:opacity-50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Choose Different File
                  </button>
                </div>
              )}

              {/* Parser Warnings if present */}
              {diagnostics && diagnostics.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-900">
                  <div className="font-bold mb-1">Parser Diagnostics</div>
                  <ul className="list-disc pl-4 space-y-0.5 font-mono text-[11px]">
                    {diagnostics.warnings.slice(0, 5).map((warn, i) => (
                      <li key={i}>{warn}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Summary Stats Grid */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <div className="font-mono text-[10px] uppercase text-slate-300 [[data-theme=pearl]_&]:text-slate-600">
                    Total Executions
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                    {summary.totalTrades}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 mt-0.5 truncate [[data-theme=pearl]_&]:text-slate-600">
                    {summary.fileName}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <div className="font-mono text-[10px] uppercase text-slate-300 [[data-theme=pearl]_&]:text-slate-600">
                    Net Realized P&L
                  </div>
                  <div
                    className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                      summary.netPnl >= 0
                        ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                    }`}
                  >
                    {summary.netPnl >= 0 ? "+" : ""}${summary.netPnl.toFixed(2)}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 mt-0.5 tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                    {summary.winRatePct.toFixed(1)}% Win Rate
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <div className="font-mono text-[10px] uppercase text-slate-300 [[data-theme=pearl]_&]:text-slate-600">
                    Date Horizon
                  </div>
                  <div className="mt-1 font-mono text-xs font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {summary.dateRange}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 mt-0.5 [[data-theme=pearl]_&]:text-slate-600">
                    {summary.symbols.join(", ")}
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-[#06080D] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <div className="font-mono text-[10px] uppercase text-slate-300 [[data-theme=pearl]_&]:text-slate-600">
                    Risk Guard Audit
                  </div>
                  <div
                    className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                      summary.tradesWithoutSL > 0
                        ? "text-amber-400 [[data-theme=pearl]_&]:text-amber-700"
                        : "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                    }`}
                  >
                    {summary.tradesWithoutSL > 0 ? `${summary.tradesWithoutSL} No-SL` : "Passed"}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 mt-0.5 [[data-theme=pearl]_&]:text-slate-600">
                    {summary.tradesWithoutSL > 0
                      ? "Uncapped risk detected"
                      : "All positions protected"}
                  </div>
                </div>
              </div>

              {/* Financial Reconciliation Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl border border-white/10 bg-[#06080D] font-mono text-[11px] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase [[data-theme=pearl]_&]:text-slate-600">
                    Gross Profit
                  </span>
                  <span className="text-[#10B981] font-bold tabular-nums [[data-theme=pearl]_&]:text-emerald-700">
                    +${summary.grossProfit.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase [[data-theme=pearl]_&]:text-slate-600">
                    Gross Loss
                  </span>
                  <span className="text-rose-400 font-bold tabular-nums [[data-theme=pearl]_&]:text-rose-700">
                    -${summary.grossLoss.toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase [[data-theme=pearl]_&]:text-slate-600">
                    Fees (Commissions &amp; Swaps)
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      summary.commissions + summary.swaps <= 0
                        ? "text-amber-300 [[data-theme=pearl]_&]:text-amber-700"
                        : "text-slate-200 [[data-theme=pearl]_&]:text-slate-800"
                    }`}
                  >
                    {summary.commissions + summary.swaps >= 0 ? "+" : ""}$
                    {(summary.commissions + summary.swaps).toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[9px] uppercase [[data-theme=pearl]_&]:text-slate-600">
                    Reconciled Net Yield
                  </span>
                  <span
                    className={`font-bold tabular-nums ${
                      summary.netPnl >= 0
                        ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                    }`}
                  >
                    {summary.netPnl >= 0 ? "+" : ""}${summary.netPnl.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* No-SL Risk Warning Banner if present */}
              {summary.tradesWithoutSL > 0 && (
                <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-900">
                  <ShieldAlert
                    className="h-4 w-4 shrink-0 text-amber-400 [[data-theme=pearl]_&]:text-amber-700"
                    aria-hidden="true"
                  />
                  <span>
                    <strong>Behavioral Risk Warning:</strong> {summary.tradesWithoutSL} position(s)
                    were closed without a stop loss order. Importing these will log them into your
                    Behavioral Tilt risk matrix.
                  </span>
                </div>
              )}

              {/* Scrollable Trades Preview Table */}
              <div className="rounded-xl border border-white/10 bg-[#06080D] overflow-hidden [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="border-b border-white/10 px-4 py-2.5 flex items-center justify-between text-xs font-mono text-slate-300 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700">
                  <span>
                    Parsed Statement Preview (First {Math.min(previewTrades.length, 25)} of{" "}
                    {previewTrades.length})
                  </span>
                  <span>Review Before Saving</span>
                </div>
                <div className="max-h-60 overflow-y-auto">
                  <table className="w-full text-left font-mono text-[11px]">
                    <thead className="sticky top-0 bg-[#0A0E17] border-b border-white/10 text-slate-300 [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-700">
                      <tr>
                        <th className="py-2 px-3">Ticket</th>
                        <th className="py-2 px-3">Time</th>
                        <th className="py-2 px-3">Symbol</th>
                        <th className="py-2 px-3">Side</th>
                        <th className="py-2 px-3">Lots</th>
                        <th className="py-2 px-3">Open</th>
                        <th className="py-2 px-3">Close</th>
                        <th className="py-2 px-3 text-right">P&amp;L</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-slate-200 [[data-theme=pearl]_&]:divide-slate-200 [[data-theme=pearl]_&]:text-slate-700">
                      {previewTrades.slice(0, 25).map((t, idx) => (
                        <tr
                          key={t.ticket || idx}
                          className="hover:bg-white/[0.02] [[data-theme=pearl]_&]:hover:bg-slate-50"
                        >
                          <td className="py-2 px-3 text-slate-400 tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                            {t.ticket || "Auto-Gen"}
                          </td>
                          <td className="py-2 px-3 text-slate-400 tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                            {t.closeTime
                              ? new Date(t.closeTime).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                })
                              : " - "}
                          </td>
                          <td className="py-2 px-3 font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            {t.symbol}
                          </td>
                          <td className="py-2 px-3">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                t.direction === "BUY"
                                  ? "bg-[#10B981]/15 text-[#10B981] [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800"
                                  : "bg-rose-500/15 text-rose-400 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
                              }`}
                            >
                              {t.direction}
                            </span>
                          </td>
                          <td className="py-2 px-3 tabular-nums">{t.lots}</td>
                          <td className="py-2 px-3 tabular-nums">{t.openPrice}</td>
                          <td className="py-2 px-3 tabular-nums">{t.closePrice}</td>
                          <td
                            className={`py-2 px-3 text-right font-bold tabular-nums ${
                              t.pnl >= 0
                                ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                                : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                            }`}
                          >
                            {t.pnl >= 0 ? "+" : ""}${t.pnl.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/10 bg-[#06080D] px-6 py-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
          <div className="font-mono text-[11px] text-slate-300 [[data-theme=pearl]_&]:text-slate-700">
            {previewTrades
              ? `${previewTrades.length} trades staged for ${targetDestination}.`
              : `No statement selected · Destination: ${targetDestination}.`}
          </div>

          <div className="flex items-center gap-3">
            {/* Cancel Button: Guaranteed to write nothing */}
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="rounded-xl border border-white/15 px-5 py-2.5 font-mono text-xs font-semibold text-slate-200 hover:border-white/30 hover:text-white transition cursor-pointer disabled:opacity-50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-800 [[data-theme=pearl]_&]:hover:border-slate-400 [[data-theme=pearl]_&]:hover:bg-slate-100"
            >
              Cancel
            </button>

            {/* Confirm & Save Button */}
            {previewTrades && (
              <button
                type="button"
                onClick={handleConfirmSave}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] shadow-lg shadow-[#D4AF37]/20 hover:bg-[#E8CC91] transition cursor-pointer disabled:opacity-50 [[data-theme=pearl]_&]:bg-[#9A6F0C] [[data-theme=pearl]_&]:text-white [[data-theme=pearl]_&]:shadow-none [[data-theme=pearl]_&]:hover:bg-[#7C5806]"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Saving to Journal...</span>
                  </>
                ) : (
                  <>
                    <span>Confirm &amp; Save ({previewTrades.length} Trades)</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
