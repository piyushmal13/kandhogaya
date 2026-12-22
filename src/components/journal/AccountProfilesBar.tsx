import React, { useMemo, useState } from "react";
import {
  BarChart2,
  Check,
  Download,
  Layers,
  Lock,
  Pencil,
  Plus,
  Printer,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { calculatePerformanceMetrics } from "../../lib/forexMath";
import type { JournalAccount, JournalTrade } from "../../services/journalService";
import { ViralShareBar } from "../ui/ViralShareBar";
import { readScopedJson, writeScopedJson } from "../../lib/journal/identityScopedStorage";

export const ACCOUNT_PROFILES_STORAGE_KEY = "ifx_tradebook_account_profiles_v1";
export const ACTIVE_ACCOUNT_STORAGE_KEY = "ifx_tradebook_active_account_v1";

export const MARKET_OPTIONS = [
  "Forex",
  "Crypto Perps",
  "Indian Market (NSE/BSE/MCX)",
  "Gold / Commodities",
  "Indices",
  "Multi-Asset",
] as const;

export const ACCOUNT_TYPE_OPTIONS = [
  "Personal",
  "Prop Challenge",
  "Funded",
  "Demo",
] as const;

export const CURRENCY_OPTIONS = ["USD", "INR", "USDT", "EUR"] as const;

export interface AccountProfileMetadata {
  market?: string;
  account_type?: string;
}

export interface StoredAccountProfilesPayload {
  accounts?: JournalAccount[];
  metadata?: Record<string, AccountProfileMetadata>;
}

export function formatAccountMoney(value: number, currency = "USD", signed = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const decimals = abs < 1000 || !Number.isInteger(abs) ? 2 : 0;
  const formatted = abs.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  });
  const sign = signed ? (safe > 0 ? "+" : safe < 0 ? "-" : "") : safe < 0 ? "-" : "";
  const code = (currency || "USD").toUpperCase();
  if (code === "INR") return `${sign}₹${formatted}`;
  if (code === "EUR") return `${sign}€${formatted}`;
  if (code === "USDT") return `${sign}${formatted} USDT`;
  return `${sign}$${formatted}`;
}

export function readAccountProfilesStorage(userId?: string | null): StoredAccountProfilesPayload {
  if (typeof window === "undefined") return {};
  try {
    const parsed = readScopedJson<unknown>(window.localStorage, userId ?? null, "account_profiles");
    if (!parsed) return {};
    if (Array.isArray(parsed)) {
      return { accounts: parsed as JournalAccount[], metadata: {} };
    }
    if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      return {
        accounts: Array.isArray(obj.accounts) ? (obj.accounts as JournalAccount[]) : undefined,
        metadata:
          obj.metadata && typeof obj.metadata === "object"
            ? (obj.metadata as Record<string, AccountProfileMetadata>)
            : {},
      };
    }
    return {};
  } catch {
    return {};
  }
}

export function writeAccountProfilesStorage(
  patch: StoredAccountProfilesPayload,
  userId?: string | null
): void {
  if (typeof window === "undefined") return;
  try {
    const existing = readAccountProfilesStorage(userId);
    const next: StoredAccountProfilesPayload = {
      accounts: patch.accounts !== undefined ? patch.accounts : existing.accounts,
      metadata: {
        ...(existing.metadata || {}),
        ...(patch.metadata || {}),
      },
    };
    writeScopedJson(window.localStorage, userId ?? null, "account_profiles", next);
  } catch {
    // Ignore browser storage quota errors cleanly
  }
}

export function mergeAccountMetadata(accounts: JournalAccount[], userId?: string | null): JournalAccount[] {
  const { metadata } = readAccountProfilesStorage(userId);
  return accounts.map((acct) => {
    const meta = metadata?.[acct.id];
    return {
      ...acct,
      market: acct.market || meta?.market || "Forex",
      account_type: acct.account_type || meta?.account_type || "Personal",
    };
  });
}

export function belongsToAccount(
  trade: JournalTrade,
  targetAccountId: string,
  primaryAccountId?: string
): boolean {
  if (targetAccountId === "ALL") return true;
  if (trade.account_id === targetAccountId) return true;
  const isLegacyUnassigned =
    !trade.account_id || trade.account_id === "local-acct" || trade.account_id === "demo-acct";
  return Boolean(primaryAccountId && targetAccountId === primaryAccountId && isLegacyUnassigned);
}

interface AccountRowStats {
  account: JournalAccount;
  tradesCount: number;
  netPnl: number;
  roiPct: number;
  winRatePct: number;
  profitFactor: number;
  maxDrawdownPct: number;
}

export interface AccountProfilesBarProps {
  accounts: JournalAccount[];
  selectedAccountId: string;
  allTrades: JournalTrade[];
  isDemoMode?: boolean;
  proUnlocked?: boolean;
  onRequirePro?: () => void;
  onSelectAccount: (accountId: string) => void;
  onCreateAccount: (input: {
    account_name: string;
    market: string;
    account_type: string;
    starting_balance: number;
    currency: string;
  }) => Promise<void>;
  onUpdateAccountProfile: (
    id: string,
    patch: {
      account_name: string;
      market: string;
      account_type: string;
      starting_balance: number;
      currency: string;
    }
  ) => Promise<void>;
  onDeleteAccount: (id: string) => Promise<void>;
}

export const AccountProfilesBar: React.FC<AccountProfilesBarProps> = ({
  accounts,
  selectedAccountId,
  allTrades,
  isDemoMode = false,
  proUnlocked = false,
  onRequirePro,
  onSelectAccount,
  onCreateAccount,
  onUpdateAccountProfile,
  onDeleteAccount,
}) => {
  const [matrixOpen, setMatrixOpen] = useState(false);
  const [formMode, setFormMode] = useState<"closed" | "create" | "edit">("closed");
  const [editingAccountId, setEditingAccountId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [marketInput, setMarketInput] = useState<string>("Forex");
  const [accountTypeInput, setAccountTypeInput] = useState<string>("Personal");
  const [capitalInput, setCapitalInput] = useState<string>("10000");
  const [currencyInput, setCurrencyInput] = useState<string>("USD");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const visibleAccounts = useMemo(
    () => (proUnlocked ? accounts : accounts.slice(0, 1)),
    [proUnlocked, accounts]
  );
  const primaryAccountId = visibleAccounts[0]?.id;

  const perAccountStats = useMemo<AccountRowStats[]>(() => {
    return visibleAccounts.map((acct) => {
      const acctTrades = allTrades
        .filter((t) => belongsToAccount(t, acct.id, primaryAccountId))
        .slice()
        .sort((a, b) => (a.closeTime || a.close_time || "").localeCompare(b.closeTime || b.close_time || ""));
      const capital = Number(acct.starting_balance) > 0 ? Number(acct.starting_balance) : 10000;
      if (!acctTrades.length) {
        return {
          account: acct,
          tradesCount: 0,
          netPnl: 0,
          roiPct: 0,
          winRatePct: 0,
          profitFactor: 0,
          maxDrawdownPct: 0,
        };
      }
      const m = calculatePerformanceMetrics(capital, acctTrades);
      return {
        account: acct,
        tradesCount: m.totalTrades,
        netPnl: m.netRealizedPnL,
        roiPct: capital > 0 ? (m.netRealizedPnL / capital) * 100 : 0,
        winRatePct: m.winRate,
        profitFactor: m.profitFactor,
        maxDrawdownPct: m.maxDrawdownPercent,
      };
    });
  }, [visibleAccounts, allTrades, primaryAccountId]);

  const combinedStats = useMemo(() => {
    const totalCapital = visibleAccounts.reduce(
      (sum, acct) => sum + (Number(acct.starting_balance) > 0 ? Number(acct.starting_balance) : 0),
      0
    );
    const safeCapital = totalCapital > 0 ? totalCapital : 10000;
    const sortedTrades = allTrades
      .slice()
      .sort((a, b) => (a.closeTime || a.close_time || "").localeCompare(b.closeTime || b.close_time || ""));
    if (!sortedTrades.length) {
      return {
        totalCapital: safeCapital,
        tradesCount: 0,
        netPnl: 0,
        roiPct: 0,
        winRatePct: 0,
        profitFactor: 0,
        maxDrawdownPct: 0,
      };
    }
    const m = calculatePerformanceMetrics(safeCapital, sortedTrades);
    return {
      totalCapital: safeCapital,
      tradesCount: m.totalTrades,
      netPnl: m.netRealizedPnL,
      roiPct: safeCapital > 0 ? (m.netRealizedPnL / safeCapital) * 100 : 0,
      winRatePct: m.winRate,
      profitFactor: m.profitFactor,
      maxDrawdownPct: m.maxDrawdownPercent,
    };
  }, [visibleAccounts, allTrades]);

  const uniqueCurrencies = useMemo(
    () => Array.from(new Set(visibleAccounts.map((a) => (a.currency || "USD").toUpperCase()))),
    [visibleAccounts]
  );
  const combinedCurrency = uniqueCurrencies.length === 1 ? uniqueCurrencies[0] : "USD";
  const hasMixedCurrencies = uniqueCurrencies.length > 1;

  const activeAccount =
    visibleAccounts.find((a) => a.id === selectedAccountId) || visibleAccounts[0] || null;
  const showMatrix = proUnlocked && (selectedAccountId === "ALL" || matrixOpen);

  const openCreateForm = () => {
    if (!proUnlocked && visibleAccounts.length >= 1) {
      onRequirePro?.();
      return;
    }
    setFormError(null);
    setEditingAccountId(null);
    setNameInput("");
    setMarketInput("Forex");
    setAccountTypeInput("Personal");
    setCapitalInput("10000");
    setCurrencyInput("USD");
    setFormMode("create");
  };

  const openEditForm = (acct: JournalAccount) => {
    setFormError(null);
    setEditingAccountId(acct.id);
    setNameInput(acct.account_name);
    setMarketInput(acct.market || "Forex");
    setAccountTypeInput(acct.account_type || "Personal");
    setCapitalInput(String(acct.starting_balance || 10000));
    setCurrencyInput(acct.currency || "USD");
    setFormMode("edit");
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (formMode === "create" && !proUnlocked && visibleAccounts.length >= 1) {
      setFormMode("closed");
      onRequirePro?.();
      return;
    }
    const cleanName = nameInput.trim();
    const parsedCapital = Number(capitalInput);
    if (!cleanName) {
      setFormError("Account profile name is required.");
      return;
    }
    if (!Number.isFinite(parsedCapital) || parsedCapital <= 0) {
      setFormError("Invested capital must be greater than zero.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (formMode === "edit" && editingAccountId) {
        await onUpdateAccountProfile(editingAccountId, {
          account_name: cleanName,
          market: marketInput,
          account_type: accountTypeInput,
          starting_balance: parsedCapital,
          currency: currencyInput,
        });
      } else {
        await onCreateAccount({
          account_name: cleanName,
          market: marketInput,
          account_type: accountTypeInput,
          starting_balance: parsedCapital,
          currency: currencyInput,
        });
      }
      setFormMode("closed");
      setEditingAccountId(null);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Unable to save trading account profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (accounts.length <= 1 || deletingId) return;
    setDeletingId(id);
    try {
      await onDeleteAccount(id);
      if (editingAccountId === id) {
        setFormMode("closed");
        setEditingAccountId(null);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportPortfolioCsv = () => {
    const headers = [
      "Scope",
      "Account Name",
      "Market",
      "Account Type",
      "Currency",
      "Invested Capital",
      "Trades",
      "Net PnL",
      "ROI %",
      "Win Rate %",
      "Profit Factor",
      "Max Drawdown %",
    ];
    const rows = perAccountStats.map((row) => [
      "Account",
      `"${row.account.account_name.replaceAll('"', '""')}"`,
      `"${(row.account.market || "Forex").replaceAll('"', '""')}"`,
      `"${(row.account.account_type || "Personal").replaceAll('"', '""')}"`,
      row.account.currency || "USD",
      Number(row.account.starting_balance).toFixed(2),
      row.tradesCount,
      row.netPnl.toFixed(2),
      row.roiPct.toFixed(2),
      row.winRatePct.toFixed(1),
      row.profitFactor === Infinity ? "INF" : row.profitFactor.toFixed(2),
      row.maxDrawdownPct.toFixed(2),
    ]);
    rows.push([
      "Combined",
      "ALL ACCOUNTS (COMBINED)",
      "Multi-Market",
      "Portfolio",
      hasMixedCurrencies ? "MIXED" : combinedCurrency,
      combinedStats.totalCapital.toFixed(2),
      combinedStats.tradesCount,
      combinedStats.netPnl.toFixed(2),
      combinedStats.roiPct.toFixed(2),
      combinedStats.winRatePct.toFixed(1),
      combinedStats.profitFactor === Infinity ? "INF" : combinedStats.profitFactor.toFixed(2),
      combinedStats.maxDrawdownPct.toFixed(2),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ifx-portfolio-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Multi-Account Portfolio Profiles"
      className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
    >
      {/* Top Bar Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {proUnlocked
                ? `Account profiles (${visibleAccounts.length})`
                : `Starter account (${visibleAccounts.length}/1)`}
            </span>
          </span>
          <span className="font-mono text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
            {proUnlocked && selectedAccountId === "ALL" ? (
              <>
                Viewing <strong className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">All accounts combined</strong> ·{" "}
                {formatAccountMoney(combinedStats.totalCapital, combinedCurrency)} total capital
              </>
            ) : activeAccount ? (
              <>
                <strong className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{activeAccount.account_name}</strong> ·{" "}
                {activeAccount.market || "Forex"} · {activeAccount.account_type || "Personal"} ·{" "}
                {formatAccountMoney(activeAccount.starting_balance, activeAccount.currency)}
              </>
            ) : null}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isDemoMode && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/15 px-3 py-1 font-mono text-[11px] font-semibold text-[#E6C86E] transition-colors hover:bg-[#D4AF37] hover:text-[#05070B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:bg-[#D4AF37] [[data-theme=pearl]_&]:hover:text-[#05070B]"
            >
              {!proUnlocked && visibleAccounts.length >= 1 ? (
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>New account</span>
              {!proUnlocked && visibleAccounts.length >= 1 && (
                <span className="rounded bg-[#D4AF37] px-1.5 py-0.5 text-[10px] font-bold text-[#05070B]">
                  Pro
                </span>
              )}
            </button>
          )}
          {activeAccount && !isDemoMode && (
            <button
              type="button"
              onClick={() => openEditForm(activeAccount)}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-1 font-mono text-[11px] font-semibold text-[#D1D5DB] transition-colors hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (!proUnlocked) {
                onRequirePro?.();
                return;
              }
              setMatrixOpen((v) => !v);
            }}
            aria-expanded={showMatrix}
            className={`inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border px-3 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
              showMatrix
                ? "border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-400 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800"
                : "border-white/[0.12] bg-[#05070B] text-[#D1D5DB] hover:border-[#38BDF8]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
            }`}
          >
            {!proUnlocked ? (
              <Lock className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
            ) : (
              <BarChart2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{showMatrix ? "Hide report matrix" : "Report matrix"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!proUnlocked) {
                onRequirePro?.();
                return;
              }
              window.print();
            }}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-1 font-mono text-[11px] font-semibold text-[#D1D5DB] transition-colors hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
          >
            {!proUnlocked ? (
              <Lock className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
            ) : (
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Print / Export portfolio report</span>
            <span className="sm:hidden">Print</span>
          </button>
        </div>
      </div>

      {/* Compact Share Controls */}
      <ViralShareBar
        compact
        badgeLabel="Share tradebook"
        title="IFX Tradebook Pro: Multi-Account Desk Analytics & Prop Drawdown Guard"
        summary="Track Forex, Gold, Crypto Perps, and NSE/MCX ROI, profit factor, and trade debriefs in one desk."
        path="/journal"
        className="border-t border-white/[0.06] pt-2.5 print:hidden [[data-theme=pearl]_&]:border-slate-200"
      />

      {/* Account Switcher Pill Strip */}
      <div
        role="tablist"
        aria-label="Trading Account Switcher"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={proUnlocked && selectedAccountId === "ALL"}
          onClick={() => {
            if (!proUnlocked) {
              onRequirePro?.();
              return;
            }
            onSelectAccount("ALL");
          }}
          className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
            proUnlocked && selectedAccountId === "ALL"
              ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#F8FAFC] [[data-theme=pearl]_&]:border-[#9A6F0C] [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-slate-900"
              : "border-white/[0.1] bg-[#05070B] text-[#D1D5DB] hover:border-white/25 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
          }`}
        >
          {proUnlocked ? (
            <Layers className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
          )}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span>All accounts (combined)</span>
              {!proUnlocked && (
                <span className="rounded bg-[#D4AF37]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#E6C86E] [[data-theme=pearl]_&]:bg-amber-100 [[data-theme=pearl]_&]:text-[#7C5806]">
                  Pro
                </span>
              )}
            </div>
            <div className="text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
              {proUnlocked ? (
                <>
                  {combinedStats.tradesCount} trades ·{" "}
                  <span
                    className={
                      combinedStats.netPnl >= 0
                        ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                    }
                  >
                    {formatAccountMoney(combinedStats.netPnl, combinedCurrency, true)}
                  </span>
                </>
              ) : (
                "Multi-account matrix ($10/30d Pro)"
              )}
            </div>
          </div>
        </button>

        {perAccountStats.map(({ account, tradesCount, netPnl }) => {
          const isSelected = (!proUnlocked && visibleAccounts.length === 1) || selectedAccountId === account.id;
          return (
            <button
              key={account.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectAccount(account.id)}
              className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left font-mono text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                isSelected
                  ? "border-[#38BDF8] bg-[#38BDF8]/12 text-[#F8FAFC] [[data-theme=pearl]_&]:border-sky-600 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-slate-900"
                  : "border-white/[0.1] bg-[#05070B] text-[#D1D5DB] hover:border-white/25 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold">{account.account_name}</span>
                  <span className="rounded bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#D4AF37] [[data-theme=pearl]_&]:bg-amber-100 [[data-theme=pearl]_&]:text-[#7C5806]">
                    {account.market || "Forex"}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                  {formatAccountMoney(account.starting_balance, account.currency)} · {tradesCount}t ·{" "}
                  <span
                    className={
                      netPnl >= 0
                        ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                    }
                  >
                    {formatAccountMoney(netPnl, account.currency, true)}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Create / Edit Account Profile Form */}
      {formMode !== "closed" && (
        <form
          onSubmit={handleSubmitForm}
          className="space-y-3 rounded-xl border border-[#D4AF37]/35 bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-slate-50"
        >
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-2 [[data-theme=pearl]_&]:border-slate-200">
            <h3 className="font-mono text-xs font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
              {formMode === "edit" ? "Edit trading account profile" : "Create trading account profile"}
            </h3>
            <button
              type="button"
              onClick={() => setFormMode("closed")}
              aria-label="Close account form"
              className="cursor-pointer rounded p-1 text-[#9CA3AF] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              Account Name
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. FTMO 100K, NSE F&O"
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.14] bg-[#0B101B] px-3 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
            </label>

            <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              Market
              <select
                value={marketInput}
                onChange={(e) => setMarketInput(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.14] bg-[#0B101B] px-3 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
              >
                {MARKET_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              Account Type
              <select
                value={accountTypeInput}
                onChange={(e) => setAccountTypeInput(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.14] bg-[#0B101B] px-3 text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
              >
                {ACCOUNT_TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              Invested Capital
              <input
                type="number"
                required
                min="0.01"
                step="any"
                value={capitalInput}
                onChange={(e) => setCapitalInput(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.14] bg-[#0B101B] px-3 font-mono text-xs text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
            </label>

            <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
              Currency
              <select
                value={currencyInput}
                onChange={(e) => setCurrencyInput(e.target.value)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-white/[0.14] bg-[#0B101B] px-3 font-mono text-xs text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Quick capital:</span>
              {[1000, 10000, 50000, 100000, 500000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCapitalInput(String(preset))}
                  className="cursor-pointer rounded border border-white/[0.12] bg-[#0B101B] px-2 py-1 text-[#D1D5DB] hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700"
                >
                  {preset >= 1000 ? `${(preset / 1000).toFixed(0)}k` : preset}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFormMode("closed")}
                className="min-h-[36px] cursor-pointer rounded-lg border border-white/[0.14] bg-[#0B101B] px-3 py-1 text-xs font-semibold text-[#D1D5DB] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="fi-btn-gold inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-1 font-mono text-xs font-bold text-[#05070B] hover:bg-[#E6C25A] disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? "Saving..." : formMode === "edit" ? "Update account" : "Create account"}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Combined vs Per-Account Report Matrix */}
      {showMatrix && (
        <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
            <div>
              <h3 className="font-mono text-xs font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                Combined vs. per-account portfolio matrix
              </h3>
              <p className="mt-1 text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                Compare capital efficiency, ROI %, win rate, profit factor, and drawdown across every trading desk.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportPortfolioCsv}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-white/[0.12] bg-[#0B101B] px-3 py-1 font-mono text-[11px] font-semibold text-[#F8FAFC] hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              >
                <Download className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                <span>Export portfolio CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="fi-btn-gold inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg bg-[#D4AF37] px-3 py-1 font-mono text-[11px] font-bold text-[#05070B] hover:bg-[#E6C25A]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print report</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-white/[0.08] bg-[#0B101B] text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-600">
                <tr>
                  <th className="px-3 py-3">Account profile</th>
                  <th className="px-3 py-3">Market</th>
                  <th className="px-3 py-3 text-right">Invested capital</th>
                  <th className="px-3 py-3 text-right">Trades</th>
                  <th className="px-3 py-3 text-right">Net P&amp;L</th>
                  <th className="px-3 py-3 text-right">ROI %</th>
                  <th className="px-3 py-3 text-right">Win rate</th>
                  <th className="px-3 py-3 text-right">Profit factor</th>
                  <th className="px-3 py-3 text-right">Max DD %</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.08] tabular-nums [[data-theme=pearl]_&]:divide-slate-200">
                {perAccountStats.map((row) => {
                  const isActive = selectedAccountId === row.account.id;
                  return (
                    <tr
                      key={row.account.id}
                      className={`transition-colors ${
                        isActive
                          ? "bg-[#38BDF8]/10 [[data-theme=pearl]_&]:bg-sky-50"
                          : "hover:bg-[#0B101B]/80 [[data-theme=pearl]_&]:hover:bg-white"
                      }`}
                    >
                      <td className="px-3 py-3">
                        <div className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                          {row.account.account_name}
                        </div>
                        <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                          {row.account.account_type || "Personal"} · {row.account.currency || "USD"}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        {row.account.market || "Forex"}
                      </td>
                      <td className="px-3 py-3 text-right text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {formatAccountMoney(row.account.starting_balance, row.account.currency)}
                      </td>
                      <td className="px-3 py-3 text-right text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                        {row.tradesCount}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-semibold ${
                          row.netPnl >= 0
                            ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                            : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                        }`}
                      >
                        {formatAccountMoney(row.netPnl, row.account.currency, true)}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-semibold ${
                          row.roiPct >= 0
                            ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                            : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                        }`}
                      >
                        {row.roiPct >= 0 ? `+${row.roiPct.toFixed(2)}%` : `${row.roiPct.toFixed(2)}%`}
                      </td>
                      <td className="px-3 py-3 text-right text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {row.winRatePct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-3 text-right text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                        {row.tradesCount === 0
                          ? "--"
                          : row.profitFactor === Infinity
                          ? "∞"
                          : row.profitFactor.toFixed(2)}
                      </td>
                      <td className="px-3 py-3 text-right text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
                        {row.maxDrawdownPct.toFixed(2)}%
                      </td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectAccount(row.account.id)}
                            className="cursor-pointer rounded px-2 py-1 text-[11px] font-semibold text-[#38BDF8] hover:underline [[data-theme=pearl]_&]:text-sky-700"
                          >
                            {isActive ? "Active" : "Focus"}
                          </button>
                          {!isDemoMode && (
                            <button
                              type="button"
                              onClick={() => openEditForm(row.account)}
                              aria-label={`Edit profile ${row.account.account_name}`}
                              className="cursor-pointer rounded px-2 py-1 text-[11px] font-semibold text-[#D4AF37] hover:underline [[data-theme=pearl]_&]:text-[#7C5806]"
                            >
                              Update
                            </button>
                          )}
                          {!isDemoMode && accounts.length > 1 && (
                            <button
                              type="button"
                              disabled={deletingId === row.account.id}
                              onClick={() => void handleDelete(row.account.id)}
                              aria-label={`Delete profile ${row.account.account_name}`}
                              className="cursor-pointer rounded p-1 text-rose-400 hover:text-rose-300 disabled:opacity-50 [[data-theme=pearl]_&]:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {/* Combined Total Row */}
                <tr className="border-t-2 border-[#D4AF37]/40 bg-[#D4AF37]/10 font-semibold [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50">
                  <td className="px-3 py-3 text-[#E6C86E] [[data-theme=pearl]_&]:text-[#7C5806]">
                    All accounts (combined)
                  </td>
                  <td className="px-3 py-3 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    {accounts.length} Account{accounts.length === 1 ? "" : "s"}
                  </td>
                  <td className="px-3 py-3 text-right text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {formatAccountMoney(combinedStats.totalCapital, combinedCurrency)}
                  </td>
                  <td className="px-3 py-3 text-right text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {combinedStats.tradesCount}
                  </td>
                  <td
                    className={`px-3 py-3 text-right ${
                      combinedStats.netPnl >= 0
                        ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                    }`}
                  >
                    {formatAccountMoney(combinedStats.netPnl, combinedCurrency, true)}
                  </td>
                  <td
                    className={`px-3 py-3 text-right ${
                      combinedStats.roiPct >= 0
                        ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                        : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                    }`}
                  >
                    {combinedStats.roiPct >= 0
                      ? `+${combinedStats.roiPct.toFixed(2)}%`
                      : `${combinedStats.roiPct.toFixed(2)}%`}
                  </td>
                  <td className="px-3 py-3 text-right text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {combinedStats.winRatePct.toFixed(1)}%
                  </td>
                  <td className="px-3 py-3 text-right text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                    {combinedStats.tradesCount === 0
                      ? "--"
                      : combinedStats.profitFactor === Infinity
                      ? "∞"
                      : combinedStats.profitFactor.toFixed(2)}
                  </td>
                  <td className="px-3 py-3 text-right text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
                    {combinedStats.maxDrawdownPct.toFixed(2)}%
                  </td>
                  <td className="px-3 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSelectAccount("ALL")}
                      className="cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-bold text-[#D4AF37] hover:underline [[data-theme=pearl]_&]:text-[#7C5806]"
                    >
                      {selectedAccountId === "ALL" ? "Active" : "View All"}
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {hasMixedCurrencies && (
            <p className="font-mono text-[10px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
              Note: Accounts use multiple base currencies ({uniqueCurrencies.join(", ")}). Per-account rows display each profile&apos;s native currency; Combined Portfolio totals sum nominal balances directly without synthetic FX conversion.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
