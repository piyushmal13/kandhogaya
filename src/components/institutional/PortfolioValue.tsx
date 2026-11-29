import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Award,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Cpu,
  CreditCard,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useDashboardData } from "@/hooks/useDashboardData";
import { getAttribution } from "@/lib/attribution";
import { supabase } from "@/lib/supabase";
import { cn } from "@/utils/cn";

interface EntitlementApiResponse {
  success?: boolean;
  data?: {
    unlocked?: boolean;
    verified_on_chain?: boolean;
    tx_hash?: string | null;
  } | null;
}

interface LocalTradebookPass {
  unlocked: boolean;
  txHash: string | null;
}

interface LocalTradebookMetrics {
  rulesConfigured: boolean;
  maxRiskPerTradePercent: number | null;
  debriefCount: number;
}

interface SyncedTradeRow {
  id: string;
  pnl: number | string | null;
  commission: number | string | null;
  swap: number | string | null;
}

interface AffiliateCodeRow {
  code: string;
  total_clicks: number | null;
  total_registrations: number | null;
}

interface PortfolioSnapshotState {
  checkingEntitlement: boolean;
  apiUnlocked: boolean;
  verifiedOnChain: boolean;
  txHash: string | null;
  syncedTradesCount: number;
  syncedNetPnl: number;
  partnerCode: string | null;
  partnerClicks: number;
  partnerRegistrations: number;
}

function readLocalTradebookPass(): LocalTradebookPass {
  if (typeof window === "undefined") {
    return { unlocked: false, txHash: null };
  }
  try {
    const raw = window.localStorage.getItem("ifx_tradebook_unlocked");
    if (!raw) return { unlocked: false, txHash: null };
    if (raw === "1" || raw === "true") return { unlocked: true, txHash: null };
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const record = parsed as { txHash?: unknown };
      return {
        unlocked: true,
        txHash: typeof record.txHash === "string" ? record.txHash : null,
      };
    }
    return { unlocked: true, txHash: null };
  } catch {
    return { unlocked: false, txHash: null };
  }
}

function readLocalTradebookMetrics(): LocalTradebookMetrics {
  if (typeof window === "undefined") {
    return { rulesConfigured: false, maxRiskPerTradePercent: null, debriefCount: 0 };
  }
  let rulesConfigured = false;
  let maxRiskPerTradePercent: number | null = null;
  let debriefCount = 0;

  try {
    const rulesRaw = window.localStorage.getItem("ifx_tradebook_rules");
    if (rulesRaw) {
      const parsed: unknown = JSON.parse(rulesRaw);
      if (parsed && typeof parsed === "object") {
        rulesConfigured = true;
        const riskVal = (parsed as { maxRiskPerTradePercent?: unknown }).maxRiskPerTradePercent;
        if (typeof riskVal === "number" && Number.isFinite(riskVal)) {
          maxRiskPerTradePercent = riskVal;
        }
      }
    }
  } catch {
    // Ignore malformed local storage
  }

  try {
    const interRaw = window.localStorage.getItem("ifx_tradebook_interrogations");
    if (interRaw) {
      const parsed: unknown = JSON.parse(interRaw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        debriefCount = Object.keys(parsed as Record<string, unknown>).length;
      }
    }
  } catch {
    // Ignore malformed local storage
  }

  return { rulesConfigured, maxRiskPerTradePercent, debriefCount };
}

function formatSignedUsd(value: number): string {
  const absFormatted = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value >= 0 ? `+$${absFormatted}` : `-$${absFormatted}`;
}

/**
 * PortfolioValue  -  Repurposed as "Trading & Entitlement Snapshot"
 * Displays real Tradebook Pass entitlement, synced Tradebook metrics,
 * verified webinar registrations, and IB Partner code status.
 */
export function PortfolioValue() {
  const { user, userProfile, entitlements } = useAuth();
  const { data: dashData, isLoading: dashLoading } = useDashboardData();
  const [copiedCode, setCopiedCode] = useState(false);

  const [snapshot, setSnapshot] = useState<PortfolioSnapshotState>({
    checkingEntitlement: true,
    apiUnlocked: false,
    verifiedOnChain: false,
    txHash: null,
    syncedTradesCount: 0,
    syncedNetPnl: 0,
    partnerCode: null,
    partnerClicks: 0,
    partnerRegistrations: 0,
  });

  const localPass = readLocalTradebookPass();
  const localMetrics = readLocalTradebookMetrics();
  const attribution = getAttribution();

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadSnapshot() {
      let apiUnlocked = false;
      let verifiedOnChain = false;
      let txHash: string | null = null;
      let syncedTradesCount = 0;
      let syncedNetPnl = 0;
      let partnerCode: string | null = null;
      let partnerClicks = 0;
      let partnerRegistrations = 0;

      const email = user?.email?.trim();
      const userId = user?.id;

      const entitlementTask = email
        ? fetch(`/api/payments/entitlement?email=${encodeURIComponent(email)}`, {
            signal: controller.signal,
          })
            .then(async (res): Promise<EntitlementApiResponse | null> => {
              if (!res.ok) return null;
              return (await res.json()) as EntitlementApiResponse;
            })
            .catch((): null => null)
        : Promise.resolve(null);

      const tradesTask = userId
        ? Promise.resolve(
            supabase
              .from("journal_trades")
              .select("id, pnl, commission, swap")
              .eq("user_id", userId)
          )
            .then(({ data, error }) => {
              if (error || !Array.isArray(data)) return [] as SyncedTradeRow[];
              return data as SyncedTradeRow[];
            })
            .catch((): SyncedTradeRow[] => [])
        : Promise.resolve([] as SyncedTradeRow[]);

      const partnerTask = userId
        ? Promise.resolve(
            supabase
              .from("affiliate_codes")
              .select("code, total_clicks, total_registrations")
              .eq("user_id", userId)
              .maybeSingle()
          )
            .then(({ data, error }) => {
              if (error || !data) return null;
              return data as AffiliateCodeRow;
            })
            .catch((): AffiliateCodeRow | null => null)
        : Promise.resolve(null);

      const [entitlementRes, tradesRows, partnerRow] = await Promise.all([
        entitlementTask,
        tradesTask,
        partnerTask,
      ]);

      if (!active) return;

      if (entitlementRes?.data?.unlocked) {
        apiUnlocked = true;
        verifiedOnChain = Boolean(entitlementRes.data.verified_on_chain);
        txHash = entitlementRes.data.tx_hash ?? null;
      }

      if (tradesRows.length > 0) {
        syncedTradesCount = tradesRows.length;
        syncedNetPnl = tradesRows.reduce((sum, row) => {
          const pnl = Number(row.pnl ?? 0);
          const commission = Number(row.commission ?? 0);
          const swap = Number(row.swap ?? 0);
          return (
            sum +
            (Number.isFinite(pnl) ? pnl : 0) +
            (Number.isFinite(commission) ? commission : 0) +
            (Number.isFinite(swap) ? swap : 0)
          );
        }, 0);
      }

      if (partnerRow?.code) {
        partnerCode = partnerRow.code;
        partnerClicks = Number(partnerRow.total_clicks ?? 0);
        partnerRegistrations = Number(partnerRow.total_registrations ?? 0);
      }

      setSnapshot({
        checkingEntitlement: false,
        apiUnlocked,
        verifiedOnChain,
        txHash,
        syncedTradesCount,
        syncedNetPnl,
        partnerCode,
        partnerClicks,
        partnerRegistrations,
      });
    }

    void loadSnapshot();

    return () => {
      active = false;
      controller.abort();
    };
  }, [user?.id, user?.email]);

  const handleCopyPartnerCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  if (dashLoading && snapshot.checkingEntitlement) {
    return (
      <div className="h-[290px] rounded-3xl bg-[#0D121D] animate-pulse border border-[#D4AF37]/20" />
    );
  }

  const hasActiveEntitlement = entitlements.some((ent) => ent.active);
  const isProPassActive = Boolean(
    snapshot.apiUnlocked ||
      localPass.unlocked ||
      hasActiveEntitlement ||
      userProfile?.isPro
  );

  // Exclude offline hardcoded fallback entry from useDashboardData catch branch
  const realWebinars = (dashData?.webinarRegistrations ?? []).filter(
    (w) => !(w.id === "w_1" && w.date === "2026-06-15T14:00:00Z")
  );
  const webinarCount = realWebinars.length;

  const activeTxHash = snapshot.txHash || localPass.txHash;
  const referredCode = userProfile?.referred_by || attribution.ref || null;

  return (
    <section
      aria-label="Trading and Entitlement Snapshot"
      className="relative p-5 sm:p-8 rounded-3xl bg-[#0D121D] border border-[#D4AF37]/25 shadow-[0_0_40px_rgba(212,175,55,0.05)] overflow-hidden space-y-6"
    >
      {/* Subtle Ambient Gradient */}
      <div
        className="absolute -top-24 -right-24 w-72 h-72 bg-[#D4AF37]/5 rounded-full blur-[100px] pointer-events-none"
        aria-hidden="true"
      />

      {/* Header */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF37]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Workspace Telemetry</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#F8FAFC] tracking-tight truncate">
              Trading &amp; Entitlement Snapshot
            </h2>
          </div>
        </div>

        <div
          className={cn(
            "inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-1.5 rounded-full border text-xs font-bold uppercase tracking-wider shrink-0",
            isProPassActive
              ? "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]"
              : "bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#38BDF8]"
          )}
        >
          <span
            className={cn(
              "w-2 h-2 rounded-full",
              isProPassActive ? "bg-[#10B981]" : "bg-[#38BDF8]"
            )}
          />
          {isProPassActive ? "Active Pro Pass" : "Free Workspace"}
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* 1. $10 Tradebook Pass Status */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#06080D] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
              $10 Tradebook Pass
            </span>
            <Award
              className={cn(
                "w-4 h-4 shrink-0",
                isProPassActive ? "text-[#D4AF37]" : "text-[#38BDF8]"
              )}
            />
          </div>
          <div>
            <div className="text-lg font-bold text-[#F8FAFC]">
              {snapshot.checkingEntitlement
                ? "Checking..."
                : isProPassActive
                  ? "Active Pro Pass"
                  : "Free Workspace"}
            </div>
            <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed break-all">
              {snapshot.verifiedOnChain || activeTxHash
                ? `Verified TX: ${activeTxHash ? `${activeTxHash.slice(0, 10)}...` : "On-chain"}`
                : isProPassActive
                  ? "Full Tradebook analytics enabled"
                  : "Core trade log ready • $10 pass optional"}
            </p>
          </div>
        </div>

        {/* 2. Synced & Local Tradebook Stats */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#06080D] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
              Tradebook Ledger
            </span>
            <TrendingUp className="w-4 h-4 text-[#38BDF8] shrink-0" />
          </div>
          <div>
            <div className="text-lg font-bold text-[#F8FAFC] tabular-nums">
              {snapshot.syncedTradesCount}{" "}
              <span className="text-xs font-normal text-[#CBD5E1]">
                synced trade{snapshot.syncedTradesCount === 1 ? "" : "s"}
              </span>
            </div>
            <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
              {snapshot.syncedTradesCount > 0 ? (
                <span>
                  Net P&amp;L:{" "}
                  <span
                    className={cn(
                      "font-mono font-semibold",
                      snapshot.syncedNetPnl >= 0 ? "text-[#10B981]" : "text-rose-400"
                    )}
                  >
                    {formatSignedUsd(snapshot.syncedNetPnl)}
                  </span>
                </span>
              ) : localMetrics.debriefCount > 0 ? (
                `${localMetrics.debriefCount} local trade debrief${localMetrics.debriefCount === 1 ? "" : "s"} saved`
              ) : localMetrics.rulesConfigured && localMetrics.maxRiskPerTradePercent !== null ? (
                `Risk cap set: ${localMetrics.maxRiskPerTradePercent}% / trade`
              ) : (
                "Import MT5/MT4 history in Tradebook"
              )}
            </p>
          </div>
        </div>

        {/* 3. Registered Webinars */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#06080D] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
              Registered Webinars
            </span>
            <Calendar className="w-4 h-4 text-[#38BDF8] shrink-0" />
          </div>
          <div>
            <div className="text-lg font-bold text-[#F8FAFC] tabular-nums">
              {webinarCount}{" "}
              <span className="text-xs font-normal text-[#CBD5E1]">
                session{webinarCount === 1 ? "" : "s"}
              </span>
            </div>
            <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
              {webinarCount > 0
                ? realWebinars[0]?.title
                : "Reserve a Sunday live desk seat"}
            </p>
          </div>
        </div>

        {/* 4. IB Partner Code Status */}
        <div className="p-4 sm:p-5 rounded-2xl bg-[#06080D] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
              IB Partner Status
            </span>
            <Users className="w-4 h-4 text-[#D4AF37] shrink-0" />
          </div>
          <div>
            {snapshot.partnerCode ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-bold font-mono text-[#D4AF37] truncate">
                    {snapshot.partnerCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyPartnerCode(snapshot.partnerCode ?? "")}
                    aria-label="Copy IB Partner Code"
                    className="p-1.5 rounded-lg bg-white/5 border border-white/10 text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors shrink-0"
                  >
                    {copiedCode ? (
                      <Check className="w-3.5 h-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <p className="text-xs text-[#CBD5E1] mt-1">
                  {snapshot.partnerRegistrations} registrations • {snapshot.partnerClicks} clicks
                </p>
              </>
            ) : referredCode ? (
              <>
                <div className="text-lg font-bold text-[#F8FAFC] truncate">
                  Tag: <span className="font-mono text-[#38BDF8]">{referredCode}</span>
                </div>
                <p className="text-xs text-[#CBD5E1] mt-1">
                  Referral attribution active
                </p>
              </>
            ) : (
              <>
                <div className="text-lg font-bold text-[#F8FAFC]">Not Enrolled</div>
                <p className="text-xs text-[#CBD5E1] mt-1">
                  Eligible for Master-IB corridor setup
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Direct Action Links */}
      <div className="relative z-10 pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-xs text-[#CBD5E1] font-mono">
          {user?.email ? (
            <span>
              Signed in as <span className="text-[#F8FAFC]">{user.email}</span>
            </span>
          ) : (
            <span>Authenticated Client Session</span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          <Link
            to="/journal"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] hover:bg-[#e3c04f] text-xs font-black uppercase tracking-wider transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Open Tradebook</span>
          </Link>
          <Link
            to="/webinars"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-[#38BDF8]/50 text-[#F8FAFC] text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <Calendar className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <span>Webinars</span>
          </Link>
          <Link
            to="/algorithms"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-[#D4AF37]/50 text-[#F8FAFC] text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <Cpu className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>Custom Algos</span>
          </Link>
          <Link
            to="/pricing"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-white/30 text-[#CBD5E1] hover:text-[#F8FAFC] text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <CreditCard className="w-3.5 h-3.5 text-[#CBD5E1] shrink-0" />
            <span>Pricing</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
