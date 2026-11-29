import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Cpu,
  Receipt,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useDashboardData } from "@/hooks/useDashboardData";
import { supabase } from "@/lib/supabase";
import { cn } from "@/utils/cn";

interface ManualPaymentReceiptRow {
  id: string;
  product_id: string | null;
  amount: number | string;
  status: string;
  rejection_reason: string | null;
  storage_path: string | null;
  created_at: string;
}

interface CustomAlgoProjectRow {
  id: string;
  reference_id: string;
  platform: string;
  market: string;
  stage: string;
  quote_amount: number | null;
  quote_currency: string | null;
  delivery_status: string | null;
  created_at: string;
}

interface EntitlementApiResponse {
  success?: boolean;
  data?: {
    unlocked?: boolean;
    verified_on_chain?: boolean;
    tx_hash?: string | null;
  } | null;
}

interface CryptoCheckoutSummary {
  id: string;
  txHash: string;
  productLabel: string;
  statusLabel: string;
  verified: boolean;
  createdAt: string;
}

interface DraftAlgoBrief {
  platform: string;
  market: string;
  summary: string;
}

type QueueItemKind = "receipt" | "crypto_checkout" | "webinar" | "custom_algo";
type QueueItemTone = "emerald" | "gold" | "sky" | "rose";

interface WorkspaceQueueItem {
  id: string;
  kind: QueueItemKind;
  categoryLabel: string;
  title: string;
  subtitle: string;
  timestamp: string;
  statusLabel: string;
  tone: QueueItemTone;
  actionLabel: string;
  actionTo: string;
}

function isManualReceiptRow(value: unknown): value is ManualPaymentReceiptRow {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === "string" && typeof candidate.created_at === "string";
}

function readLocalCryptoPass(): CryptoCheckoutSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem("ifx_tradebook_unlocked");
    if (!raw || raw === "1" || raw === "true") return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as { productId?: unknown; txHash?: unknown; unlockedAt?: unknown };
    if (typeof rec.txHash !== "string" || !rec.txHash.trim()) return null;
    return {
      id: `local-tx-${rec.txHash}`,
      txHash: rec.txHash,
      productLabel:
        rec.productId === "tradebook_10_pass"
          ? "$10 Tradebook Pro Pass"
          : typeof rec.productId === "string"
            ? rec.productId
            : "On-Chain Entitlement",
      statusLabel: "On-Chain Verified",
      verified: true,
      createdAt:
        typeof rec.unlockedAt === "string" ? rec.unlockedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function readLocalAlgoDraft(): DraftAlgoBrief | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem("ifx_algo_enquiry_draft_v1");
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as {
      platform?: unknown;
      market?: unknown;
      project_summary?: unknown;
    };
    const summary = typeof rec.project_summary === "string" ? rec.project_summary.trim() : "";
    if (!summary) return null;
    return {
      platform: typeof rec.platform === "string" && rec.platform ? rec.platform : "MT5",
      market: typeof rec.market === "string" && rec.market ? rec.market : "Forex",
      summary,
    };
  } catch {
    return null;
  }
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getToneClasses(tone: QueueItemTone): { iconBox: string; badge: string } {
  switch (tone) {
    case "emerald":
      return {
        iconBox: "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]",
        badge: "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]",
      };
    case "gold":
      return {
        iconBox: "bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#D4AF37]",
        badge: "bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#D4AF37]",
      };
    case "rose":
      return {
        iconBox: "bg-rose-500/10 border-rose-500/30 text-rose-400",
        badge: "bg-rose-500/10 border-rose-500/30 text-rose-400",
      };
    case "sky":
    default:
      return {
        iconBox: "bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#38BDF8]",
        badge: "bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#38BDF8]",
      };
  }
}

/**
 * PendingOrders  -  Repurposed as "Receipts, Custom Algo Scopes & Webinar Access"
 * Combines authenticated payment receipts, verified crypto checkouts,
 * registered webinars, and custom algorithm engineering milestones.
 */
export const PendingOrders = () => {
  const { user } = useAuth();
  const { data: dashData, isLoading: dashLoading } = useDashboardData();

  const [receipts, setReceipts] = useState<ManualPaymentReceiptRow[]>([]);
  const [cryptoCheckouts, setCryptoCheckouts] = useState<CryptoCheckoutSummary[]>([]);
  const [algoProjects, setAlgoProjects] = useState<CustomAlgoProjectRow[]>([]);
  const [loading, setLoading] = useState(true);

  const localDraft = readLocalAlgoDraft();

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function loadQueueData() {
      if (!user?.id) {
        if (active) {
          setReceipts([]);
          setCryptoCheckouts([]);
          setAlgoProjects([]);
          setLoading(false);
        }
        return;
      }

      const localCrypto = readLocalCryptoPass();
      const email = user.email?.trim() ?? "";

      const receiptsTask = Promise.resolve(
        supabase
          .from("manual_payment_receipts")
          .select("id, product_id, amount, status, rejection_reason, storage_path, created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
      )
        .then(({ data, error }) => {
          if (error || !Array.isArray(data)) return [] as ManualPaymentReceiptRow[];
          return data as ManualPaymentReceiptRow[];
        })
        .catch((): ManualPaymentReceiptRow[] => []);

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

      const algoTask = email
        ? Promise.resolve(
            supabase
              .from("custom_algo_projects")
              .select(
                "id, reference_id, platform, market, stage, quote_amount, quote_currency, delivery_status, created_at"
              )
              .eq("email", email)
              .order("created_at", { ascending: false })
          )
            .then(({ data, error }) => {
              if (error || !Array.isArray(data)) return [] as CustomAlgoProjectRow[];
              return data as CustomAlgoProjectRow[];
            })
            .catch((): CustomAlgoProjectRow[] => [])
        : Promise.resolve([] as CustomAlgoProjectRow[]);

      const [receiptRows, entitlementRes, projectRows] = await Promise.all([
        receiptsTask,
        entitlementTask,
        algoTask,
      ]);

      if (!active) return;

      const mergedCrypto: CryptoCheckoutSummary[] = [];
      if (entitlementRes?.data?.unlocked) {
        const txHash = entitlementRes.data.tx_hash ?? localCrypto?.txHash ?? "On-chain";
        mergedCrypto.push({
          id: `entitlement-${txHash}`,
          txHash,
          productLabel: "$10 Tradebook Pro Pass",
          statusLabel: entitlementRes.data.verified_on_chain
            ? "On-Chain Verified"
            : "Entitlement Active",
          verified: true,
          createdAt: localCrypto?.createdAt ?? new Date().toISOString(),
        });
      } else if (localCrypto) {
        mergedCrypto.push(localCrypto);
      }

      setReceipts(receiptRows);
      setCryptoCheckouts(mergedCrypto);
      setAlgoProjects(projectRows);
      setLoading(false);
    }

    void loadQueueData();

    const channel = user?.id
      ? supabase
          .channel(`client:manual_payment_receipts:${user.id}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "manual_payment_receipts",
              filter: `user_id=eq.${user.id}`,
            },
            (payload) => {
              if (!active) return;
              if (payload.eventType === "INSERT" && isManualReceiptRow(payload.new)) {
                const inserted = payload.new;
                setReceipts((prev) =>
                  prev.some((row) => row.id === inserted.id) ? prev : [inserted, ...prev]
                );
              } else if (payload.eventType === "UPDATE" && isManualReceiptRow(payload.new)) {
                const updated = payload.new;
                setReceipts((prev) =>
                  prev.map((row) => (row.id === updated.id ? updated : row))
                );
              }
            }
          )
          .subscribe()
      : null;

    return () => {
      active = false;
      controller.abort();
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [user?.id, user?.email]);

  const queueItems = useMemo<WorkspaceQueueItem[]>(() => {
    const items: WorkspaceQueueItem[] = [];

    for (const r of receipts) {
      const normalizedStatus = r.status.toLowerCase();
      const tone: QueueItemTone =
        normalizedStatus === "approved"
          ? "emerald"
          : normalizedStatus === "rejected"
            ? "rose"
            : "gold";
      const statusLabel =
        normalizedStatus === "approved"
          ? "Approved"
          : normalizedStatus === "rejected"
            ? "Needs Review"
            : "Pending Audit";
      const numericAmount = Number(r.amount);
      const amountLabel = Number.isFinite(numericAmount)
        ? `$${numericAmount.toFixed(2)} USD`
        : "Receipt Uploaded";

      items.push({
        id: `receipt-${r.id}`,
        kind: "receipt",
        categoryLabel: "Payment Receipt",
        title: r.product_id ? `Settlement • ${r.product_id}` : "$10 Tradebook Pass Receipt",
        subtitle: r.rejection_reason
          ? `${amountLabel} • ${r.rejection_reason}`
          : `${amountLabel} • ${formatShortDate(r.created_at)}`,
        timestamp: r.created_at,
        statusLabel,
        tone,
        actionLabel: normalizedStatus === "approved" ? "Open Tradebook" : "View Pricing",
        actionTo: normalizedStatus === "approved" ? "/journal" : "/pricing",
      });
    }

    for (const c of cryptoCheckouts) {
      items.push({
        id: c.id,
        kind: "crypto_checkout",
        categoryLabel: "Crypto Checkout",
        title: c.productLabel,
        subtitle: `TXID: ${c.txHash.length > 18 ? `${c.txHash.slice(0, 12)}...${c.txHash.slice(-6)}` : c.txHash}`,
        timestamp: c.createdAt,
        statusLabel: c.statusLabel,
        tone: c.verified ? "emerald" : "gold",
        actionLabel: "Open Tradebook",
        actionTo: "/journal",
      });
    }

    for (const proj of algoProjects) {
      const isDelivered = proj.stage === "Handover";
      const isDeclined = proj.stage === "Archive/Decline";
      const quoteNote =
        typeof proj.quote_amount === "number" && proj.quote_amount > 0
          ? ` • Quote ${proj.quote_currency ?? "USD"} ${proj.quote_amount.toLocaleString()}`
          : "";

      items.push({
        id: `algo-${proj.id}`,
        kind: "custom_algo",
        categoryLabel: "Custom Algo Scope",
        title: `${proj.reference_id} • ${proj.platform} (${proj.market})`,
        subtitle: `${proj.delivery_status || "Milestone active"}${quoteNote} • ${formatShortDate(proj.created_at)}`,
        timestamp: proj.created_at,
        statusLabel: proj.stage,
        tone: isDelivered ? "emerald" : isDeclined ? "rose" : "gold",
        actionLabel: "Algo Desk",
        actionTo: "/algorithms",
      });
    }

    if (localDraft) {
      items.push({
        id: "algo-draft-local",
        kind: "custom_algo",
        categoryLabel: "Algo Draft",
        title: `Unsent ${localDraft.platform} (${localDraft.market}) Specification`,
        subtitle:
          localDraft.summary.length > 72
            ? `${localDraft.summary.slice(0, 72)}...`
            : localDraft.summary,
        timestamp: new Date().toISOString(),
        statusLabel: "Draft Saved",
        tone: "sky",
        actionLabel: "Continue Brief",
        actionTo: "/algorithms",
      });
    }

    // Filter out offline hardcoded fallback from useDashboardData
    const realWebinars = (dashData?.webinarRegistrations ?? []).filter(
      (w) => !(w.id === "w_1" && w.date === "2026-06-15T14:00:00Z")
    );
    for (const w of realWebinars) {
      const confirmed = w.status.toLowerCase() === "confirmed";
      items.push({
        id: `webinar-${w.id}`,
        kind: "webinar",
        categoryLabel: "Webinar Seat",
        title: w.title,
        subtitle: `Session Date: ${formatShortDate(w.date)}`,
        timestamp: w.date,
        statusLabel: w.status,
        tone: confirmed ? "emerald" : "sky",
        actionLabel: "Webinar Hub",
        actionTo: "/webinars",
      });
    }

    return items.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [receipts, cryptoCheckouts, algoProjects, localDraft, dashData?.webinarRegistrations]);

  if (loading && dashLoading) {
    return (
      <div className="h-44 rounded-3xl bg-[#0D121D] animate-pulse border border-[#D4AF37]/20" />
    );
  }

  return (
    <section
      aria-label="Receipts, Custom Algo Scopes and Webinar Access"
      className="rounded-3xl bg-[#0D121D] border border-[#D4AF37]/25 overflow-hidden relative"
    >
      <div className="p-5 sm:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8] shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#38BDF8]">
                Settlements &amp; Milestones
              </span>
              <h3 className="text-lg sm:text-xl font-bold text-[#F8FAFC] tracking-tight">
                Receipts, Custom Algo Scopes &amp; Webinar Access
              </h3>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/journal"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-[#D4AF37]/40 text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Tradebook</span>
            </Link>
            <Link
              to="/algorithms"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-[#38BDF8]/40 text-xs font-semibold text-[#CBD5E1] hover:text-[#F8FAFC] transition-colors"
            >
              <Cpu className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>Submit Algo Brief</span>
            </Link>
          </div>
        </div>

        {/* Empty State or Unified List */}
        {queueItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#06080D] p-6 sm:p-8 text-center space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/25 flex items-center justify-center text-[#D4AF37]">
              <Clock className="w-5 h-5" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <p className="text-sm sm:text-base font-semibold text-[#F8FAFC]">
                No pending checkouts or active custom project milestones yet.
              </p>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">
                Your verified $10 Tradebook Pass receipts, Sunday webinar seats, and custom MQL5/Python build scopes appear here automatically.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <Link
                to="/journal"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] hover:bg-[#e3c04f] text-xs font-black uppercase tracking-wider transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Open $10 Tradebook</span>
              </Link>
              <Link
                to="/algorithms"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D121D] border border-white/15 hover:border-[#D4AF37]/50 text-[#F8FAFC] text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <Cpu className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Custom Algo Desk</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {queueItems.map((item) => {
              const toneStyles = getToneClasses(item.tone);
              const ItemIcon =
                item.kind === "crypto_checkout"
                  ? Wallet
                  : item.kind === "webinar"
                    ? Calendar
                    : item.kind === "custom_algo"
                      ? Cpu
                      : item.tone === "emerald"
                        ? CheckCircle2
                        : item.tone === "rose"
                          ? ShieldAlert
                          : Clock;

              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 rounded-2xl bg-[#06080D] border border-white/10 hover:border-[#D4AF37]/30 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-xl border flex items-center justify-center shrink-0",
                        toneStyles.iconBox
                      )}
                    >
                      <ItemIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[#CBD5E1] px-2 py-0.5 rounded bg-white/5 border border-white/10">
                          {item.categoryLabel}
                        </span>
                        <span
                          className={cn(
                            "text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border",
                            toneStyles.badge
                          )}
                        >
                          {item.statusLabel}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-[#F8FAFC] truncate">
                        {item.title}
                      </h4>
                      <p className="text-xs text-[#CBD5E1] font-mono break-all sm:break-normal">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <Link
                    to={item.actionTo}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D121D] border border-white/15 hover:border-[#D4AF37]/50 text-xs font-bold uppercase tracking-wider text-[#F8FAFC] hover:text-[#D4AF37] transition-colors shrink-0 self-start md:self-center"
                  >
                    <span>{item.actionLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
