import React, { useEffect, useState, useMemo, useRef } from "react";
import {
  BookOpen,
  Upload,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Activity,
  BellRing,
  Share2,
  BarChart3,
  Download,
  Eye,
  EyeOff,
  Lock,
  Plus,
  SlidersHorizontal
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { VerifiedRecordCard } from "../components/journal/VerifiedRecordCard";
import { supabase } from "../lib/supabase";
import { TradeExecution, calculatePerformanceMetrics, PerformanceMetrics } from "../lib/forexMath";
import { useAuth } from "../contexts/AuthContext";
import * as journalServiceApi from "../services/journalService";
import { fetchOrCreateDefaultAccount, updateAccount, fetchTrades, bulkUpsertTrades, createTrade, updateTrade, deleteTrade, fetchLogbookEntries, upsertLogbookEntry, deleteLogbookEntry, type JournalAccount, type JournalTrade, type JournalTradeInput, type JournalLogbookEntry, type JournalLogbookInput } from "../services/journalService";
import {
  AccountProfilesBar,
  ACTIVE_ACCOUNT_STORAGE_KEY,
  belongsToAccount,
  mergeAccountMetadata,
  readAccountProfilesStorage,
  writeAccountProfilesStorage,
} from "../components/journal/AccountProfilesBar";
import { parseMt5Report } from "../utils/mt5Parser";
import { TradebookTour } from "../components/journal/TradebookTour";
import { quarantineLegacyGuestTrades } from "../lib/journal/guestDraftQuarantine";
import {
  IDENTITY_EPOCH_STORAGE_KEY,
  isolateLegacyUnscopedPrefs,
  publishIdentityEpoch,
  readScopedJson,
  readScopedValue,
  resolveIdentityScope,
  writeScopedJson,
  writeScopedValue,
} from "../lib/journal/identityScopedStorage";
import {
  compareLondonVsNy,
  computeEventWindowStats,
  findWorstSetup,
  measurePostLossSizingBias,
} from "../lib/journal/tradebookIntelligence";
import {
  calculateJournalAnalytics,
  computeAdvancedJournalStats,
  computeAssetBreakdown,
  computeCounterfactualCurve,
  computeDayHourHeatmap,
  computeRealMaeMfeOptimization,
  computeTradeRMultiple,
  computeTraderReadinessScore,
  getSymbolPipMult,
} from "../utils/journalAnalytics";
import {
  TradebookCockpitHeader,
  type AssetFilter,
  type DateRangeFilter,
  type DirectionFilter,
  type PropPresetKey,
} from "../components/journal/TradebookCockpitHeader";
import { KpiHealthStrip } from "../components/journal/KpiHealthStrip";
import { DeskReadinessRadar } from "../components/journal/DeskReadinessRadar";
import { TimeSessionHeatmap } from "../components/journal/TimeSessionHeatmap";
import { evaluateTradeRisks } from "../utils/tradeRiskGuard";
import { EquityDrawdownCharts } from "../components/journal/EquityDrawdownCharts";
import { MaeMfeOptimizer } from "../components/journal/MaeMfeOptimizer";
import { KillzoneLeakageMatrix, type SessionData } from "../components/journal/KillzoneLeakageMatrix";
import { PositionSizerBar } from "../components/journal/PositionSizerBar";
import { PlaybookMatrixPanel } from "../components/journal/PlaybookMatrixPanel";
import { MonteCarloSimulator } from "../components/journal/MonteCarloSimulator";
import { MonthlyCalendarGrid } from "../components/journal/MonthlyCalendarGrid";
import { StatementImportModal } from "../components/journal/StatementImportModal";
import { TradebookDiagnosticsPanel } from "../components/journal/TradebookDiagnosticsPanel";
import { TradeInterrogationModal } from "../components/journal/TradeInterrogationModal";
import { TradeReplayCanvas } from "../components/journal/TradeReplayCanvas";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { PurchaseModal } from "../components/payments/PurchaseModal";
import { getAttribution } from "../lib/attribution";
import { trackConversion } from "../lib/tracking";
import { ProUpgradeModal } from "../components/journal/ProUpgradeModal";
import { Mt5QuickTicket, type QuickTicketSubmit } from "../components/journal/Mt5QuickTicket";
import { LockedProTabCard, TradebookProShowcase } from "../components/journal/TradebookProShowcase";
import { Mt5BridgePanel } from "../components/journal/Mt5BridgePanel";
import { PageHero } from "../components/institutional/PageHero";
import {
  analyzeTradebookDiagnostics,
  DEFAULT_DESK_RULES,
  getTradeKey,
  type CalendarReleaseInput,
  type DeskRulesConfig,
  type TradeInterrogation,
} from "../utils/tradebookDiagnostics";

interface TradeDraft {
  ticket: string; symbol: string; direction: "BUY" | "SELL"; lots: string;
  openTime: string; closeTime: string; openPrice: string; closePrice: string;
  pnl: string; commission: string; swap: string; stopLoss: string; takeProfit: string;
  tag: string; notes: string;
}
const emptyTradeDraft = (): TradeDraft => ({
  ticket: "", symbol: "", direction: "BUY", lots: "", openTime: "", closeTime: "",
  openPrice: "", closePrice: "", pnl: "", commission: "0", swap: "0",
  stopLoss: "", takeProfit: "", tag: "", notes: ""
});
const toDateTimeInput = (value: string) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
interface LogbookDraft {
  entryDate: string; sessionName: string; notes: string; tags: string;
  preMarketReview: string; postMarketReview: string;
}
const localToday = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const emptyLogbookDraft = (): LogbookDraft => ({
  entryDate: localToday(), sessionName: "General", notes: "", tags: "",
  preMarketReview: "", postMarketReview: ""
});

const FREE_STARTER_TRADE_LIMIT = 5;

const buildDefaultGuestAccount = (startingCap: number): JournalAccount => ({
  id: "local-acct",
  user_id: "local-user",
  account_name: "Primary Account",
  currency: "USD",
  starting_balance: Number.isFinite(startingCap) && startingCap > 0 ? startingCap : 10000,
  created_at: new Date(0).toISOString(),
  market: "Forex",
  account_type: "Personal",
});

const EMPTY_PERFORMANCE_METRICS: PerformanceMetrics = {
  totalTrades: 0,
  winningTrades: 0,
  losingTrades: 0,
  breakEvenTrades: 0,
  winRate: 0,
  totalGrossProfit: 0,
  totalGrossLoss: 0,
  netRealizedPnL: 0,
  startingBalance: 0,
  finalBalance: 0,
  profitFactor: 0,
  averageWin: 0,
  averageLoss: 0,
  winLossRatio: 0,
  expectancy: 0,
  maxDrawdownDollar: 0,
  maxDrawdownPercent: 0,
  equityCurve: [],
};

export const TradingJournal: React.FC = () => {
  const { user, userProfile, access } = useAuth();
  const accountSwitchSeqRef = useRef(0);
  const prevUserIdRef = useRef<string | null>(user?.id ?? null);
  const activeUserIdRef = useRef<string | null>(user?.id ?? null);
  activeUserIdRef.current = user?.id ?? null;
  const [tourOpen, setTourOpen] = useState(false);

  const [allTrades, setAllTrades] = useState<JournalTrade[]>([]);
  const [accounts, setAccounts] = useState<JournalAccount[]>(() => {
    const stored = readAccountProfilesStorage(null);
    if (stored.accounts && stored.accounts.length > 0) {
      return mergeAccountMetadata(stored.accounts, null);
    }
    let savedCap = 10000;
    try {
      const cap = typeof window !== "undefined" ? Number(readScopedValue(window.localStorage, null, "starting_balance")) : NaN;
      if (Number.isFinite(cap) && cap > 0) savedCap = cap;
    } catch {
      // ignore
    }
    return [buildDefaultGuestAccount(savedCap)];
  });
  const [selectedAccountId, setSelectedAccountId] = useState<string>(() => {
    try {
      if (typeof window !== "undefined") {
        const saved = readScopedValue(window.localStorage, null, "active_account");
        if (saved) return saved;
      }
    } catch {
      // ignore
    }
    return "local-acct";
  });
  const primaryAccountId = accounts[0]?.id;
  const activeWriteAccount = useMemo(
    () =>
      (selectedAccountId === "ALL"
        ? accounts[0]
        : accounts.find((a) => a.id === selectedAccountId) || accounts[0]) || null,
    [accounts, selectedAccountId]
  );
  const accountId = activeWriteAccount?.id || null;

  const [tradeModalOpen, setTradeModalOpen] = useState(false);
  const [editingTrade, setEditingTrade] = useState<JournalTrade | null>(null);
  const [tradeDraft, setTradeDraft] = useState<TradeDraft>(emptyTradeDraft());
  const [tradeMutationLoading, setTradeMutationLoading] = useState(false);
  const [deletingTradeId, setDeletingTradeId] = useState<string | null>(null);
  const [sharingTradeId, setSharingTradeId] = useState<string | null>(null);

  const handleShareTrade = async (t: JournalTrade) => {
    try {
      setSharingTradeId(t.id);
      const session = (await supabase.auth.getSession()).data.session;
      const res = await fetch("/api/journal/share-card", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {})
        },
        body: JSON.stringify({
          tradeId: t.id,
          symbol: t.symbol,
          direction: t.direction,
          lots: t.lots,
          entryPrice: t.openPrice ?? t.open_price,
          exitPrice: t.closePrice ?? t.close_price,
          pnl: t.pnl,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to generate card");
      await navigator.clipboard.writeText(json.data.shareUrl);
      setImportNotice(`Verified share card copied to clipboard: ${json.data.shareUrl}`);
    } catch (err: any) {
      setJournalError(err.message || "Failed to share trade card");
    } finally {
      setSharingTradeId(null);
    }
  };
  const [logbookEntries, setLogbookEntries] = useState<JournalLogbookEntry[]>([]);
  const [logbookDraft, setLogbookDraft] = useState<LogbookDraft>(emptyLogbookDraft());
  const [editingLogbook, setEditingLogbook] = useState<JournalLogbookEntry | null>(null);
  const [logbookLoading, setLogbookLoading] = useState(true);
  const [logbookMutationLoading, setLogbookMutationLoading] = useState(false);
  const [deletingLogbookId, setDeletingLogbookId] = useState<string | null>(null);
  const [logbookError, setLogbookError] = useState<string | null>(null);
  const [journalLoading, setJournalLoading] = useState(true);
  const [journalError, setJournalError] = useState<string | null>(null);
  const [startingBalance, setStartingBalance] = useState<number>(() => {
    try {
      const saved = typeof window !== "undefined" ? Number(readScopedValue(window.localStorage, null, "starting_balance")) : NaN;
      return Number.isFinite(saved) && saved > 0 ? saved : 10000.00;
    } catch {
      return 10000.00;
    }
  });
  const [editingCapital, setEditingCapital] = useState(false);
  const [capitalDraft, setCapitalDraft] = useState<string>("");
  const [capitalSaving, setCapitalSaving] = useState(false);
  const [assetFilter, setAssetFilter] = useState<AssetFilter>("ALL");
  const [dateRange, setDateRange] = useState<DateRangeFilter>("ALL");
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("ALL");
  const [setupFilter, setSetupFilter] = useState<string>("ALL");
  const [quantMode, setQuantMode] = useState(false);
  const [propPreset, setPropPreset] = useState<PropPresetKey>("CUSTOM");
  const [quickRecorderOpen, setQuickRecorderOpen] = useState(true);
  const [privacyMode, setPrivacyMode] = useState(false);
  const [displayUnit, setDisplayUnit] = useState<"$" | "R" | "%">("$");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const trades = useMemo(() => {
    if (selectedAccountId === "ALL") return allTrades;
    return allTrades.filter((t) => belongsToAccount(t, selectedAccountId, primaryAccountId));
  }, [allTrades, selectedAccountId, primaryAccountId]);
  const [activeTab, setActiveTab] = useState<"overview" | "log" | "edge" | "risk" | "import">(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "import" || params.get("import")) return "import";
      if (params.get("tab") === "diagnostics" || params.get("tab") === "risk") return "risk";
      if (params.get("tab") === "playbooks" || params.get("tab") === "edge") return "edge";
      if (params.get("tab") === "log") return "log";
    }
    return "overview";
  });
  const [statementImportOpen, setStatementImportOpen] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [dismissedAlerts, setDismissedAlerts] = useState<Record<string, boolean>>({});
  const [proShowcaseOpen, setProShowcaseOpen] = useState(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      return params.get("upgrade") === "pro" || params.get("pro") === "1";
    }
    return false;
  });
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [alertEmail, setAlertEmail] = useState("");
  const [alertWhatsApp, setAlertWhatsApp] = useState("");
  const [alertTelegram, setAlertTelegram] = useState("");
  const [alertSaving, setAlertSaving] = useState(false);
  const [alertMsg, setAlertMsg] = useState<string | null>(null);
  const [proUnlocked, setProUnlocked] = useState(() => {
    try {
      const raw = typeof window !== "undefined" ? window.localStorage.getItem("ifx_tradebook_unlocked") : null;
      if (!raw || raw === "1") return false;
      const parsed = JSON.parse(raw) as { productId?: string; txHash?: string; couponCode?: string; expiresAt?: string };
      if (!parsed || parsed.productId !== "tradebook_10_pass") return false;
      if (!parsed.txHash && !parsed.couponCode) return false;
      if (parsed.expiresAt && Number.isFinite(Date.parse(parsed.expiresAt))) {
        return Date.parse(parsed.expiresAt) > Date.now();
      }
      return false;
    } catch {
      return false;
    }
  });
  const freeTradeLimitReached = !proUnlocked && allTrades.length >= FREE_STARTER_TRADE_LIMIT;

  const jumpToSandbox = () => {
    setActiveTab("overview");
    setQuickRecorderOpen(true);
    if (typeof document !== "undefined") {
      window.setTimeout(() => {
        document.getElementById("tradebook-free-sandbox")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  const [reportSending, setReportSending] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<CalendarReleaseInput[]>([]);
  const [interrogatingItem, setInterrogatingItem] = useState<{ trade: TradeExecution; key: string } | null>(null);
  const [replayingTrade, setReplayingTrade] = useState<TradeExecution | null>(null);
  const [deskRules, setDeskRules] = useState<DeskRulesConfig>(() => {
    try {
      const parsed = typeof window !== "undefined" ? readScopedJson<Partial<DeskRulesConfig>>(window.localStorage, null, "rules") : null;
      return parsed ? { ...DEFAULT_DESK_RULES, ...parsed } : DEFAULT_DESK_RULES;
    } catch {
      return DEFAULT_DESK_RULES;
    }
  });
  const [interrogations, setInterrogations] = useState<Record<string, TradeInterrogation>>(() => {
    try {
      const parsed = typeof window !== "undefined" ? readScopedJson<Record<string, TradeInterrogation>>(window.localStorage, null, "interrogations") : null;
      return parsed || {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (typeof fetch !== "function" || typeof window === "undefined") return;
    let active = true;
    fetch("/api/intelligence/calendar")
      .then((res) => (res?.ok ? res.json() : []))
      .then((rows) => {
        if (!active || !Array.isArray(rows)) return;
        setCalendarEvents(
          rows
            .filter((r: any) => r && (r.title || r.event_name) && (r.scheduled_at || r.scheduled_time))
            .map((r: any, idx: number) => ({
              id: String(r.id || `cal-${idx}`),
              title: String(r.title || r.event_name),
              currency: String(r.currency || "USD"),
              impact: String(r.impact || "medium"),
              scheduled_at: String(r.scheduled_at || r.scheduled_time),
            }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user?.email && !alertEmail) {
      setAlertEmail(user.email);
    }
  }, [user?.email, alertEmail]);

  const handleSaveProAlerts = async (e: React.FormEvent) => {
    e.preventDefault();
    setAlertSaving(true);
    setAlertMsg(null);
    try {
      const res = await fetch("/api/journal/alert-preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: (alertEmail || user?.email || "").trim(),
          whatsapp_number: alertWhatsApp.trim(),
          telegram_handle: alertTelegram.trim(),
          high_impact_only: true,
          currencies: ["USD", "XAU", "EUR"],
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setAlertMsg("High-Impact CPI/FOMC/NFP WhatsApp & Telegram alerts activated.");
      } else {
        setAlertMsg(json?.error || "Unable to save alert preferences.");
      }
    } catch {
      setAlertMsg("Network error saving alert settings.");
    } finally {
      setAlertSaving(false);
    }
  };

  const updateDeskRules = (next: DeskRulesConfig) => {
    setDeskRules(next);
    writeScopedJson(typeof window !== "undefined" ? window.localStorage : null, user?.id, "rules", next);
  };

  const saveInterrogation = (record: TradeInterrogation) => {
    const next = { ...interrogations, [record.tradeKey]: record };
    setInterrogations(next);
    setInterrogatingItem(null);
    writeScopedJson(typeof window !== "undefined" ? window.localStorage : null, user?.id, "interrogations", next);
  };

  // Listen for navigation search param changes (?upgrade=pro)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const search = window.location?.search || "";
    const params = new URLSearchParams(search);
    if (params.get("upgrade") === "pro" || params.get("pro") === "1") {
      setProShowcaseOpen(true);
    }
  }, []);

  // Auto-process statement dropped from Homepage Hero
  useEffect(() => {
    if (typeof window === "undefined") return;
    const droppedContent = window.sessionStorage.getItem("ifx_dropped_statement");
    if (!droppedContent) return;

    window.sessionStorage.removeItem("ifx_dropped_statement");
    const filename = window.sessionStorage.getItem("ifx_dropped_filename") || "statement.html";
    window.sessionStorage.removeItem("ifx_dropped_filename");

    if (!proUnlocked) {
      setImportNotice(
        "Bulk MT4/MT5 statement import requires Tradebook Pro ($10 / 30d). Log up to 5 trades in the Free Starter Sandbox or upgrade to Pro."
      );
      setProShowcaseOpen(true);
      return;
    }

    try {
      const parsed = parseMt5Report(droppedContent).trades;
      if (!parsed.length) {
        setImportNotice("No valid closed trades found in the dropped statement.");
        return;
      }
      if (!user) {
        const targetAcctId = activeWriteAccount?.id || "local-acct";
        const targetCurrency = activeWriteAccount?.currency || "USD";
        const importedTrades = parsed.map((trade, index) => ({
          ...trade,
          id: `local-drop-${Date.now()}-${index}`,
          account_id: targetAcctId,
          user_id: "local-user",
          ticket_number: trade.ticket || null,
          open_time: trade.openTime,
          close_time: trade.closeTime,
          open_price: trade.openPrice,
          close_price: trade.closePrice,
          account_currency: targetCurrency,
        })) as JournalTrade[];
        setAllTrades((prev) => {
          const next = [...prev, ...importedTrades];
          writeScopedJson(window.localStorage, null, "local_trades", next);
          return next;
        });
        setImportNotice(`Imported ${importedTrades.length} trades from ${filename} into the local workspace.`);
        setActiveTab("log");
        return;
      }
      void bulkUpsertTrades(parsed, accountId || undefined).then(async (result) => {
        const refreshed = await fetchTrades(accounts.length > 1 || selectedAccountId === "ALL" ? "ALL" : accountId || undefined);
        setAllTrades(refreshed);
        const riskCheck = evaluateTradeRisks(parsed, startingBalance);
        if (riskCheck.tradesWithoutStopLoss > 0) {
          setImportNotice(
            `Imported ${result.inserted} trades from ${filename}. Risk Alert: ${riskCheck.tradesWithoutStopLoss} position(s) imported with NO Stop-Loss - Uncapped Exposure!`
          );
        } else {
          setImportNotice(`Imported ${result.inserted} new trades from ${filename}; skipped ${result.skipped} duplicate ticket(s).`);
        }
        setActiveTab("log");
      });
    } catch (err: any) {
      setImportNotice(err?.message || "Failed to parse dropped statement.");
    }
  }, [startingBalance, user, proUnlocked]);

  // D-06-01/D-06-02: Purge in-memory account state immediately on logout, user switch,
  // or cross-tab identity epoch changes. Reload scoped preferences per identity and
  // never delete recoverable quarantined guest drafts (`ifx_tradebook_quarantined_drafts_v1`).
  useEffect(() => {
    const purgeSessionMemory = (clearUnlockToken = false) => {
      accountSwitchSeqRef.current += 1;
      setAllTrades([]);
      setLogbookEntries([]);
      setAccounts([buildDefaultGuestAccount(10000)]);
      setSelectedAccountId("local-acct");
      setStartingBalance(10000);
      setProUnlocked(false);
      setReplayingTrade(null);
      setInterrogatingItem(null);
      setAiDebriefReport(null);
      setSyncToken(null);
      setTradeModalOpen(false);
      setEditingTrade(null);
      setTradeDraft(emptyTradeDraft());
      setEditingLogbook(null);
      setLogbookDraft(emptyLogbookDraft());
      setEditingCapital(false);
      setCapitalDraft("");
      setAlertEmail("");
      setAlertWhatsApp("");
      setAlertTelegram("");
      setAlertMsg(null);
      setJournalError(null);
      setImportNotice(null);
      setLogbookError(null);
      setProShowcaseOpen(false);
      if (clearUnlockToken && typeof window !== "undefined") {
        try {
          window.localStorage.removeItem("ifx_tradebook_unlocked");
        } catch {
          // ignore
        }
      }
    };
    const currentUserId = user?.id ?? null;
    const prevUserId = prevUserIdRef.current;
    if (prevUserId !== currentUserId) {
      purgeSessionMemory(Boolean(prevUserId));
    }
    prevUserIdRef.current = currentUserId;

    if (typeof window !== "undefined") {
      isolateLegacyUnscopedPrefs(window.localStorage, currentUserId);
      publishIdentityEpoch(window.localStorage, currentUserId);
      const scopedRules = readScopedJson<Partial<DeskRulesConfig>>(window.localStorage, currentUserId, "rules");
      setDeskRules(scopedRules ? { ...DEFAULT_DESK_RULES, ...scopedRules } : DEFAULT_DESK_RULES);
      const scopedInterrogations = readScopedJson<Record<string, TradeInterrogation>>(window.localStorage, currentUserId, "interrogations");
      setInterrogations(scopedInterrogations || {});
      const monthSlot = `debrief_count_${new Date().toISOString().slice(0, 7)}` as const;
      setDebriefCountMonth(Number(readScopedValue(window.localStorage, currentUserId, monthSlot) || "0") || 0);
    }

    const onStorageSync = (event: StorageEvent) => {
      if (event.key !== IDENTITY_EPOCH_STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as { scope?: string };
        if (parsed.scope !== resolveIdentityScope(activeUserIdRef.current)) {
          purgeSessionMemory(true);
        }
      } catch {
        // Ignore malformed cross-tab event
      }
    };

    const onAppLogout = () => purgeSessionMemory(true);
    window.addEventListener("app:logout", onAppLogout);
    window.addEventListener("storage", onStorageSync);
    return () => {
      window.removeEventListener("app:logout", onAppLogout);
      window.removeEventListener("storage", onStorageSync);
    };
  }, [user?.id]);

  useEffect(() => {
    let active = true;
    if (!user) {
      const stored = readAccountProfilesStorage(null);
      let fallbackCap = 10000;
      try {
        const savedCap = Number(readScopedValue(window.localStorage, null, "starting_balance"));
        if (Number.isFinite(savedCap) && savedCap > 0) fallbackCap = savedCap;
      } catch {
        // ignore
      }
      const guestAccounts =
        stored.accounts && stored.accounts.length > 0
          ? mergeAccountMetadata(stored.accounts, null)
          : [buildDefaultGuestAccount(fallbackCap)];
      setAccounts(guestAccounts);
      let nextSelected = guestAccounts[0].id;
      try {
        const savedSelection = readScopedValue(window.localStorage, null, "active_account");
        if (
          savedSelection === "ALL" ||
          (savedSelection && guestAccounts.some((a) => a.id === savedSelection))
        ) {
          nextSelected = savedSelection;
        }
      } catch {
        // ignore
      }
      setSelectedAccountId(nextSelected);
      if (nextSelected === "ALL") {
        const totalCap = guestAccounts.reduce((s, a) => s + (Number(a.starting_balance) || 0), 0);
        setStartingBalance(totalCap > 0 ? totalCap : 10000);
      } else {
        const match = guestAccounts.find((a) => a.id === nextSelected) || guestAccounts[0];
        setStartingBalance(Number(match.starting_balance) || 10000);
      }
      const savedLocal = readScopedJson<JournalTrade[]>(window.localStorage, null, "local_trades");
      setAllTrades(Array.isArray(savedLocal) ? savedLocal : []);
      const savedLogbook = readScopedJson<JournalLogbookEntry[]>(window.localStorage, null, "local_logbook");
      setLogbookEntries(Array.isArray(savedLogbook) ? savedLogbook : []);
      setSyncToken(null);
      setJournalLoading(false);
      setLogbookLoading(false);
      return;
    }
    if (userProfile?.isPro || access?.tradebookPro) {
      setProUnlocked(true);
    } else if (user?.email && typeof fetch === "function") {
      Promise.allSettled([
        fetch(`/api/journal/subscription?email=${encodeURIComponent(user.email)}`).then((r) => (r.ok ? r.json() : null)),
        fetch(`/api/payments/entitlement?email=${encodeURIComponent(user.email)}`).then((r) => (r.ok ? r.json() : null)),
      ]).then(([subRes, entRes]) => {
        if (!active) return;
        const subOk = subRes.status === "fulfilled" && subRes.value?.success === true;
        const entOk = entRes.status === "fulfilled" && entRes.value?.success === true;
        const unlocked =
          (subRes.status === "fulfilled" && subRes.value?.data?.unlocked) ||
          (entRes.status === "fulfilled" && (entRes.value?.data?.tradebook_pro || entRes.value?.data?.unlocked));
        if (unlocked) {
          setProUnlocked(true);
        } else if (subOk && entOk && !userProfile?.isPro && !access?.tradebookPro) {
          setProUnlocked(false);
          try {
            window.localStorage.removeItem("ifx_tradebook_unlocked");
          } catch {
            // Ignore
          }
        }
      });
    }
    setJournalLoading(true);
    void fetchOrCreateDefaultAccount()
      .then(async account => {
        if (!active) return;
        const hasFetchAccounts = Object.prototype.hasOwnProperty.call(journalServiceApi, "fetchAccounts");
        const rawAccounts = hasFetchAccounts
          ? await journalServiceApi.fetchAccounts().catch(() => [account])
          : [account];
        const mergedAccounts = mergeAccountMetadata(rawAccounts.length > 0 ? rawAccounts : [account], user.id);
        if (!active) return;
        setAccounts(mergedAccounts);
        let nextSelected = account.id;
        const isAccountPro = proUnlocked || Boolean(userProfile?.isPro || access?.tradebookPro);
        if (isAccountPro) {
          try {
            const savedSelection = readScopedValue(window.localStorage, user.id, "active_account");
            if (
              savedSelection === "ALL" ||
              (savedSelection && mergedAccounts.some((a) => a.id === savedSelection))
            ) {
              nextSelected = savedSelection;
            }
          } catch {
            // ignore
          }
        }
        setSelectedAccountId(nextSelected);
        if (nextSelected === "ALL") {
          const totalCap = mergedAccounts.reduce((s, a) => s + (Number(a.starting_balance) || 0), 0);
          setStartingBalance(totalCap > 0 ? totalCap : 10000);
        } else {
          const activeAcct = mergedAccounts.find((a) => a.id === nextSelected) || account;
          setStartingBalance(Number(activeAcct.starting_balance));
        }
        // Losslessly quarantine legacy unscoped guest trades without silently importing them
        // or ever deleting incoming drafts before persistence read-back verification.
        const quarantineOutcome = quarantineLegacyGuestTrades(window.localStorage);
        if (active && quarantineOutcome.message) {
          setJournalError(quarantineOutcome.message);
        }
        const fetchTarget = mergedAccounts.length > 1 || nextSelected === "ALL" ? "ALL" : nextSelected;
        const persisted = await fetchTrades(fetchTarget);
        if (active) setAllTrades(persisted);
        void fetchLogbookEntries()
          .then(entries => { if (active) setLogbookEntries(entries); })
          .catch(error => { if (active) setLogbookError(error instanceof Error ? error.message : "Unable to load Logbook."); })
          .finally(() => { if (active) setLogbookLoading(false); });
      })
      .catch(error => { if (active) setJournalError(error instanceof Error ? error.message : "Unable to load your journal."); })
      .finally(() => { if (active) setJournalLoading(false); });
    return () => {
      active = false;
    };
  }, [user?.id, userProfile?.isPro, proUnlocked]);

  useEffect(() => {
    if (!proUnlocked || !user || !accountId) return;
    let active = true;
    const pollInterval = window.setInterval(() => {
      const target = accounts.length > 1 || selectedAccountId === "ALL" ? "ALL" : accountId;
      void fetchTrades(target)
        .then((rows) => {
          if (active && Array.isArray(rows)) setAllTrades(rows);
        })
        .catch(() => {});
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(pollInterval);
    };
  }, [proUnlocked, user?.id, accountId, accounts.length, selectedAccountId]);

  const handleSelectAccount = async (nextId: string) => {
    if (!proUnlocked && (nextId === "ALL" || (accounts[0] && nextId !== accounts[0].id))) {
      setProShowcaseOpen(true);
      return;
    }
    const seq = ++accountSwitchSeqRef.current;
    const reqUserId = user?.id ?? null;
    setSelectedAccountId(nextId);
    writeScopedValue(window.localStorage, reqUserId, "active_account", nextId);
    if (nextId === "ALL") {
      const totalCap = accounts.reduce((s, a) => s + (Number(a.starting_balance) || 0), 0);
      setStartingBalance(totalCap > 0 ? totalCap : 10000);
    } else {
      const match = accounts.find((a) => a.id === nextId);
      if (match) setStartingBalance(Number(match.starting_balance) || 10000);
    }
    if (!user) return;
    try {
      const rows = await fetchTrades(nextId);
      if (accountSwitchSeqRef.current !== seq || activeUserIdRef.current !== reqUserId) return;
      if (nextId === "ALL") {
        setAllTrades(rows);
      } else {
        setAllTrades((prev) => [
          ...prev.filter((t) => !belongsToAccount(t, nextId, primaryAccountId)),
          ...rows,
        ]);
      }
    } catch {
      // keep existing rows in memory if refresh fails
    }
  };

  const handleCreateAccountProfile = async (input: {
    account_name: string;
    market: string;
    account_type: string;
    starting_balance: number;
    currency: string;
  }) => {
    if (!proUnlocked && accounts.length >= 1) {
      setProShowcaseOpen(true);
      return;
    }
    if (user) {
      const hasCreateAccount = Object.prototype.hasOwnProperty.call(journalServiceApi, "createAccount");
      if (!hasCreateAccount) {
        throw new Error("Account creation is unavailable in this environment.");
      }
      const created = await journalServiceApi.createAccount({
        account_name: input.account_name,
        currency: input.currency,
        starting_balance: input.starting_balance,
        market: input.market,
        account_type: input.account_type,
      });
      writeAccountProfilesStorage(
        { metadata: { [created.id]: { market: input.market, account_type: input.account_type } } },
        user.id
      );
      const enriched: JournalAccount = {
        ...created,
        market: input.market,
        account_type: input.account_type,
      };
      setAccounts((prev) => [...prev, enriched]);
      setSelectedAccountId(enriched.id);
      setStartingBalance(Number(enriched.starting_balance) || 10000);
      writeScopedValue(window.localStorage, user.id, "active_account", enriched.id);
      if (accounts.length === 1) {
        void fetchTrades("ALL")
          .then((rows) => setAllTrades(rows))
          .catch(() => {});
      }
      setImportNotice(`Created account profile "${enriched.account_name}" (${input.market}).`);
      return;
    }

    const guestCreated: JournalAccount = {
      id: `local-acct-${Date.now()}`,
      user_id: "local-user",
      account_name: input.account_name,
      currency: input.currency,
      starting_balance: input.starting_balance,
      created_at: new Date().toISOString(),
      market: input.market,
      account_type: input.account_type,
    };
    const nextAccounts = [...accounts, guestCreated];
    setAccounts(nextAccounts);
    writeAccountProfilesStorage(
      {
        accounts: nextAccounts,
        metadata: { [guestCreated.id]: { market: input.market, account_type: input.account_type } },
      },
      null
    );
    setSelectedAccountId(guestCreated.id);
    setStartingBalance(guestCreated.starting_balance);
    writeScopedValue(window.localStorage, null, "active_account", guestCreated.id);
    setImportNotice(`Created local account profile "${guestCreated.account_name}".`);
  };

  const handleUpdateAccountProfile = async (
    id: string,
    patch: {
      account_name: string;
      market: string;
      account_type: string;
      starting_balance: number;
      currency: string;
    }
  ) => {
    let updatedAcct: JournalAccount | null = null;
    if (user) {
      const saved = await updateAccount(id, {
        account_name: patch.account_name,
        currency: patch.currency,
        starting_balance: patch.starting_balance,
      });
      updatedAcct = {
        ...saved,
        market: patch.market,
        account_type: patch.account_type,
      };
      writeAccountProfilesStorage(
        { metadata: { [id]: { market: patch.market, account_type: patch.account_type } } },
        user.id
      );
    }

    const nextAccounts = accounts.map((acct) => {
      if (acct.id !== id) return acct;
      return (
        updatedAcct || {
          ...acct,
          account_name: patch.account_name,
          market: patch.market,
          account_type: patch.account_type,
          starting_balance: patch.starting_balance,
          currency: patch.currency,
        }
      );
    });
    setAccounts(nextAccounts);
    if (!user) {
      writeAccountProfilesStorage(
        {
          accounts: nextAccounts,
          metadata: { [id]: { market: patch.market, account_type: patch.account_type } },
        },
        null
      );
    }
    if (selectedAccountId === id) {
      setStartingBalance(patch.starting_balance);
    } else if (selectedAccountId === "ALL") {
      const totalCap = nextAccounts.reduce((s, a) => s + (Number(a.starting_balance) || 0), 0);
      setStartingBalance(totalCap > 0 ? totalCap : 10000);
    }
    setImportNotice(`Updated account profile "${patch.account_name}".`);
  };

  const handleDeleteAccountProfile = async (id: string) => {
    if (accounts.length <= 1) return;
    if (user && Object.prototype.hasOwnProperty.call(journalServiceApi, "deleteAccount")) {
      await journalServiceApi.deleteAccount(id);
    }
    const nextAccounts = accounts.filter((a) => a.id !== id);
    setAccounts(nextAccounts);
    if (!user) {
      writeAccountProfilesStorage({ accounts: nextAccounts }, null);
    }
    const nextTrades = allTrades.filter((t) => !belongsToAccount(t, id, primaryAccountId));
    setAllTrades(nextTrades);
    if (!user) {
      writeScopedJson(window.localStorage, null, "local_trades", nextTrades);
    }
    if (selectedAccountId === id) {
      const fallback = nextAccounts[0];
      setSelectedAccountId(fallback.id);
      setStartingBalance(Number(fallback.starting_balance) || 10000);
      writeScopedValue(window.localStorage, user?.id, "active_account", fallback.id);
    } else if (selectedAccountId === "ALL") {
      const totalCap = nextAccounts.reduce((s, a) => s + (Number(a.starting_balance) || 0), 0);
      setStartingBalance(totalCap > 0 ? totalCap : 10000);
    }
    setImportNotice("Account profile removed.");
  };

  const handleQuickTicketLog = async (ticket: QuickTicketSubmit) => {
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }
    if (!proUnlocked && allTrades.length >= FREE_STARTER_TRADE_LIMIT) {
      setImportNotice(
        "Free starter sandbox limit reached (5/5 trades). Upgrade to Tradebook Pro ($10 / 30 days) for unlimited executions."
      );
      setProShowcaseOpen(true);
      return;
    }
    const nowIso = new Date().toISOString();
    const fiveMinAgo = new Date(Date.now() - 5 * 60_000).toISOString();
    const payload: JournalTradeInput = {
      symbol: ticket.symbol,
      direction: ticket.direction,
      lots: ticket.lots,
      openTime: fiveMinAgo,
      closeTime: nowIso,
      openPrice: ticket.openPrice,
      closePrice: ticket.closePrice,
      pnl: ticket.pnl,
      commission: 0,
      swap: 0,
      stopLoss: ticket.stopLoss,
      tag: "MT5 Quick Ticket",
      accountCurrency: activeWriteAccount?.currency || "USD",
    };

    if (!user) {
      const targetAcctId = activeWriteAccount?.id || "local-acct";
      const localItem: JournalTrade = {
        ...payload,
        id: "local-" + Date.now(),
        account_id: targetAcctId,
        user_id: "local-user",
        ticket_number: null,
        open_time: payload.openTime,
        close_time: payload.closeTime,
        open_price: payload.openPrice,
        close_price: payload.closePrice,
        account_currency: activeWriteAccount?.currency || "USD",
      };
      const next = [...allTrades, localItem];
      setAllTrades(next);
      writeScopedJson(window.localStorage, null, "local_trades", next);
      setImportNotice(`Logged ${ticket.direction} ${ticket.lots.toFixed(2)} ${ticket.symbol} cleanly.`);
      return;
    }

    const pendingId = "pending-" + Date.now();
    const optimistic = {
      ...payload,
      id: pendingId,
      account_id: accountId || "",
      user_id: user.id || "",
      ticket_number: null,
      open_time: payload.openTime,
      close_time: payload.closeTime,
      open_price: payload.openPrice,
      close_price: payload.closePrice,
      account_currency: activeWriteAccount?.currency || "USD",
    } as JournalTrade;
    setAllTrades((current) => [...current, optimistic]);
    try {
      const saved = await createTrade(payload, accountId || undefined);
      setAllTrades((current) => current.map((item) => (item.id === pendingId ? saved : item)));
      setImportNotice(`Logged ${ticket.direction} ${ticket.lots.toFixed(2)} ${ticket.symbol} to your account.`);
    } catch (error) {
      setAllTrades((current) => current.filter((item) => item.id !== pendingId));
      setJournalError(error instanceof Error ? error.message : "Unable to save quick trade.");
    }
  };

  const handleSendMonthlyReport = async () => {
    if (!proUnlocked) {
      setCheckoutOpen(true);
      return;
    }
    const targetEmail = user?.email || window.prompt("Enter email for Monthly Performance Report:") || "";
    if (!targetEmail || !targetEmail.includes("@")) return;
    setReportSending(true);
    try {
      const topSymbol = trades[0]?.symbol || "XAUUSD";
      const res = await fetch("/api/journal/send-monthly-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: targetEmail.trim(),
          summary: {
            totalTrades: metrics.totalTrades,
            netPnL: metrics.netRealizedPnL,
            winRate: metrics.winRate,
            profitFactor: metrics.profitFactor === Infinity ? "∞" : metrics.profitFactor.toFixed(2),
            maxDrawdown: metrics.maxDrawdownPercent,
            topSymbol,
          },
        }),
      });
      const json = await res.json();
      setImportNotice(json?.data?.message || "Monthly report processed.");
    } catch {
      setImportNotice("Unable to dispatch monthly email report right now.");
    } finally {
      setReportSending(false);
    }
  };

  const openPreFilledTrade = (preset: {
    symbol: string;
    direction: "BUY" | "SELL";
    lots: number;
    openPrice: number;
    stopLoss: number;
    takeProfit?: number;
  }) => {
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }
    if (!proUnlocked && allTrades.length >= FREE_STARTER_TRADE_LIMIT) {
      setImportNotice(
        "Free starter sandbox limit reached (5/5 trades). Upgrade to Tradebook Pro ($10 / 30 days) for unlimited executions."
      );
      setProShowcaseOpen(true);
      return;
    }
    const nowLocal = toDateTimeInput(new Date().toISOString());
    setJournalError(null);
    setEditingTrade(null);
    setTradeDraft({
      ...emptyTradeDraft(),
      symbol: preset.symbol,
      direction: preset.direction,
      lots: String(preset.lots),
      openTime: nowLocal,
      closeTime: nowLocal,
      openPrice: String(preset.openPrice),
      closePrice: String(preset.takeProfit ?? preset.openPrice),
      stopLoss: String(preset.stopLoss),
      takeProfit: preset.takeProfit !== undefined ? String(preset.takeProfit) : "",
      pnl: "0",
      tag: "Planned Risk Ticket",
    });
    setTradeModalOpen(true);
  };

  const openTradeForm = (trade?: JournalTrade) => {
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }
    if (!trade && !proUnlocked && allTrades.length >= FREE_STARTER_TRADE_LIMIT) {
      setImportNotice(
        "Free starter sandbox limit reached (5/5 trades). Upgrade to Tradebook Pro ($10 / 30 days) for unlimited executions."
      );
      setProShowcaseOpen(true);
      return;
    }
    setJournalError(null);
    setEditingTrade(trade || null);
    setTradeDraft(trade ? {
      ticket: trade.ticket || "", symbol: trade.symbol, direction: trade.direction,
      lots: String(trade.lots), openTime: toDateTimeInput(trade.openTime), closeTime: toDateTimeInput(trade.closeTime),
      openPrice: String(trade.openPrice), closePrice: String(trade.closePrice), pnl: String(trade.pnl),
      commission: String(trade.commission ?? 0), swap: String(trade.swap ?? 0),
      stopLoss: trade.stopLoss === undefined ? "" : String(trade.stopLoss),
      takeProfit: trade.takeProfit === undefined ? "" : String(trade.takeProfit),
      tag: trade.tag || "", notes: trade.notes || ""
    } : emptyTradeDraft());
    setTradeModalOpen(true);
  };

  const handleTradeSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (tradeMutationLoading) return;
    if (!editingTrade && !proUnlocked && allTrades.length >= FREE_STARTER_TRADE_LIMIT) {
      setTradeModalOpen(false);
      setImportNotice(
        "Free starter sandbox limit reached (5/5 trades). Upgrade to Tradebook Pro ($10 / 30 days) for unlimited executions."
      );
      setProShowcaseOpen(true);
      return;
    }
    const requiredNumber = (value: string, label: string) => {
      const parsed = Number(value);
      if (!value.trim() || !Number.isFinite(parsed)) throw new Error(label + " must be a valid number.");
      return parsed;
    };
    const optionalNumber = (value: string, label: string) => {
      if (!value.trim()) return undefined;
      return requiredNumber(value, label);
    };
    const originalAllTrades = allTrades;
    try {
      const lots = requiredNumber(tradeDraft.lots, "Lots");
      const openPrice = requiredNumber(tradeDraft.openPrice, "Open price");
      const closePrice = requiredNumber(tradeDraft.closePrice, "Close price");
      const pnl = requiredNumber(tradeDraft.pnl, "Realized P&L");
      const openDate = new Date(tradeDraft.openTime);
      const closeDate = new Date(tradeDraft.closeTime);
      if (!tradeDraft.symbol.trim()) throw new Error("Symbol is required.");
      if (lots <= 0 || openPrice <= 0 || closePrice <= 0) throw new Error("Lots and prices must be greater than zero.");
      if (!Number.isFinite(openDate.getTime()) || !Number.isFinite(closeDate.getTime()) || closeDate < openDate) {
        throw new Error("Enter valid execution times; close time must not precede open time.");
      }
      const payload: JournalTradeInput = {
        ticket: tradeDraft.ticket.trim() || undefined,
        symbol: tradeDraft.symbol.trim().toUpperCase(), direction: tradeDraft.direction,
        lots, openTime: openDate.toISOString(), closeTime: closeDate.toISOString(),
        openPrice, closePrice, pnl,
        commission: requiredNumber(tradeDraft.commission || "0", "Commission"),
        swap: requiredNumber(tradeDraft.swap || "0", "Swap"),
        stopLoss: optionalNumber(tradeDraft.stopLoss, "Stop loss"),
        takeProfit: optionalNumber(tradeDraft.takeProfit, "Take profit"),
        tag: tradeDraft.tag.trim() || undefined, notes: tradeDraft.notes.trim() || undefined,
        accountCurrency: activeWriteAccount?.currency || "USD"
      };
      setTradeMutationLoading(true);
      setJournalError(null);
      if (!user) {
        const targetAcctId = activeWriteAccount?.id || "local-acct";
        let nextTrades: JournalTrade[];
        if (editingTrade) {
          const updated: JournalTrade = {
            ...editingTrade,
            ...payload,
            ticket_number: payload.ticket || null,
            open_time: payload.openTime,
            close_time: payload.closeTime,
            open_price: payload.openPrice,
            close_price: payload.closePrice,
          };
          nextTrades = allTrades.map((item) => (item.id === editingTrade.id ? updated : item));
          setImportNotice("Updated trade in Workspace.");
        } else {
          const demoCreated: JournalTrade = {
            ...payload,
            id: "demo-" + Date.now(),
            account_id: targetAcctId,
            user_id: "demo-user",
            ticket_number: payload.ticket || null,
            open_time: payload.openTime,
            close_time: payload.closeTime,
            open_price: payload.openPrice,
            close_price: payload.closePrice,
            account_currency: payload.accountCurrency || activeWriteAccount?.currency || "USD",
          };
          nextTrades = [...allTrades, demoCreated].sort((a, b) => a.closeTime.localeCompare(b.closeTime));
          setImportNotice("Added trade to Workspace.");
        }
        setAllTrades(nextTrades);
        writeScopedJson(window.localStorage, null, "local_trades", nextTrades);
        setTradeModalOpen(false);
        return;
      }
      if (editingTrade) {
        const optimistic = {
          ...editingTrade, ...payload, ticket_number: payload.ticket || null,
          open_time: payload.openTime, close_time: payload.closeTime,
          open_price: payload.openPrice, close_price: payload.closePrice
        } as JournalTrade;
        setAllTrades(current => current.map(item => item.id === editingTrade.id ? optimistic : item));
        const saved = await updateTrade(editingTrade.id, payload);
        setAllTrades(current => current.map(item => item.id === editingTrade.id ? saved : item));
        setImportNotice("Trade updated successfully.");
      } else {
        const pendingId = "pending-" + Date.now();
        const optimistic = {
          ...payload, id: pendingId, account_id: accountId || "",
          user_id: user?.id || "", ticket_number: payload.ticket || null,
          open_time: payload.openTime, close_time: payload.closeTime,
          open_price: payload.openPrice, close_price: payload.closePrice,
          account_currency: payload.accountCurrency || activeWriteAccount?.currency || "USD"
        } as JournalTrade;
        setAllTrades(current => [...current, optimistic].sort((a, b) => a.closeTime.localeCompare(b.closeTime)));
        const saved = await createTrade(payload, accountId || undefined);
        setAllTrades(current => current.map(item => item.id === pendingId ? saved : item));
        setImportNotice("Trade saved successfully.");
      }
      setTradeModalOpen(false);
    } catch (error) {
      setAllTrades(originalAllTrades);
      setJournalError(error instanceof Error ? error.message : "Unable to save trade.");
    } finally {
      setTradeMutationLoading(false);
    }
  };

  const handleTradeDelete = async (trade: JournalTrade) => {
    const originalAllTrades = allTrades;
    setDeletingTradeId(trade.id);
    setJournalError(null);
    setAllTrades(current => current.filter(item => item.id !== trade.id));
    if (!user) {
      const next = originalAllTrades.filter(item => item.id !== trade.id);
      writeScopedJson(window.localStorage, null, "local_trades", next);
      setImportNotice("Removed trade from Workspace.");
      setDeletingTradeId(null);
      return;
    }
    try {
      await deleteTrade(trade.id);
      setImportNotice("Trade deleted successfully.");
    } catch (error) {
      setAllTrades(originalAllTrades);
      setJournalError(error instanceof Error ? error.message : "Unable to delete trade.");
    } finally {
      setDeletingTradeId(null);
    }
  };


  const openLogbookEntry = (entry?: JournalLogbookEntry) => {
    setEditingLogbook(entry || null);
    setLogbookError(null);
    setLogbookDraft(entry ? {
      entryDate: entry.entry_date, sessionName: entry.session_name, notes: entry.session_notes,
      tags: entry.psychological_tags.join(", "), preMarketReview: entry.pre_market_review,
      postMarketReview: entry.post_market_review
    } : emptyLogbookDraft());
  };

  const handleLogbookSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (logbookMutationLoading) return;
    const originalEntries = logbookEntries;
    const tags = [...new Set(logbookDraft.tags.split(",").map(tag => tag.trim()).filter(Boolean))];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(logbookDraft.entryDate) || !Number.isFinite(new Date(logbookDraft.entryDate + "T00:00:00").getTime())) {
      setLogbookError("Choose a valid Logbook date.");
      return;
    }
    if (!logbookDraft.sessionName.trim()) {
      setLogbookError("Session name is required.");
      return;
    }
    const payload: JournalLogbookInput = {
      entry_date: logbookDraft.entryDate,
      session_name: logbookDraft.sessionName.trim(),
      session_notes: logbookDraft.notes.trim(),
      psychological_tags: tags,
      pre_market_review: logbookDraft.preMarketReview.trim(),
      post_market_review: logbookDraft.postMarketReview.trim()
    };
    setLogbookMutationLoading(true);
    setLogbookError(null);
    const optimisticId = editingLogbook?.id || "pending-logbook-" + Date.now();
    const now = new Date().toISOString();
    const optimistic: JournalLogbookEntry = {
      id: optimisticId, user_id: user?.id || "", ...payload,
      created_at: editingLogbook?.created_at || now, updated_at: now
    };
    setLogbookEntries(current => [...current.filter(item =>
      item.id !== editingLogbook?.id &&
      !(item.entry_date === payload.entry_date && item.session_name === payload.session_name)
    ), optimistic].sort((a, b) =>
      b.entry_date.localeCompare(a.entry_date) || a.session_name.localeCompare(b.session_name)
    ));
    if (!user) {
      const nextEntries = [...logbookEntries.filter(item =>
        item.id !== editingLogbook?.id &&
        !(item.entry_date === payload.entry_date && item.session_name === payload.session_name)
      ), optimistic].sort((a, b) =>
        b.entry_date.localeCompare(a.entry_date) || a.session_name.localeCompare(b.session_name)
      );
      setLogbookEntries(nextEntries);
      writeScopedJson(window.localStorage, null, "local_logbook", nextEntries);
      setEditingLogbook(optimistic);
      setImportNotice("Logbook entry saved locally.");
      setLogbookMutationLoading(false);
      return;
    }
    try {
      const saved = await upsertLogbookEntry(payload);
      setLogbookEntries(current => [...current.filter(item =>
        item.id !== optimisticId &&
        !(item.entry_date === saved.entry_date && item.session_name === saved.session_name)
      ), saved].sort((a, b) =>
        b.entry_date.localeCompare(a.entry_date) || a.session_name.localeCompare(b.session_name)
      ));
      setEditingLogbook(saved);
      setLogbookDraft({
        entryDate: saved.entry_date, sessionName: saved.session_name, notes: saved.session_notes,
        tags: saved.psychological_tags.join(", "), preMarketReview: saved.pre_market_review,
        postMarketReview: saved.post_market_review
      });
      setImportNotice("Logbook entry saved.");
    } catch (error) {
      setLogbookEntries(originalEntries);
      setLogbookError(error instanceof Error ? error.message : "Unable to save Logbook entry.");
    } finally {
      setLogbookMutationLoading(false);
    }
  };

  const handleLogbookDelete = async (entry: JournalLogbookEntry) => {
    const originalEntries = logbookEntries;
    setDeletingLogbookId(entry.id);
    setLogbookError(null);
    setLogbookEntries(current => current.filter(item => item.id !== entry.id));
    if (!user) {
      const nextEntries = originalEntries.filter(item => item.id !== entry.id);
      setLogbookEntries(nextEntries);
      writeScopedJson(window.localStorage, null, "local_logbook", nextEntries);
      if (editingLogbook?.id === entry.id) openLogbookEntry();
      setImportNotice("Logbook entry deleted.");
      setDeletingLogbookId(null);
      return;
    }
    try {
      await deleteLogbookEntry(entry.id);
      if (editingLogbook?.id === entry.id) openLogbookEntry();
      setImportNotice("Logbook entry deleted.");
    } catch (error) {
      setLogbookEntries(originalEntries);
      setLogbookError(error instanceof Error ? error.message : "Unable to delete Logbook entry.");
    } finally {
      setDeletingLogbookId(null);
    }
  };

  const availableSetups = useMemo(
    () => Array.from(new Set(trades.map((t) => (t.tag || "").trim()).filter(Boolean))),
    [trades]
  );

  const filteredTrades = useMemo(() => {
    const nowMs = Date.now();
    const maxAgeMs =
      dateRange === "7D"
        ? 7 * 86400_000
        : dateRange === "30D"
        ? 30 * 86400_000
        : dateRange === "90D"
        ? 90 * 86400_000
        : null;
    const isCrypto = (s: string) => /(BTC|ETH|SOL|XRP|BNB|DOGE|AVAX|ADA|USDT|CRYPTO)/i.test(s);
    const isIndex = (s: string) => /(US30|NAS100|SPX|NDX|GER40|UK100|NIFTY|BANKNIFTY|JP225)/i.test(s);
    const isFxGold = (s: string) =>
      /^(EUR|GBP|AUD|NZD|USD|CAD|CHF){2}$/i.test(s) || /(XAU|XAG|OIL|WTI|XTI|NATGAS)/i.test(s);

    return trades.filter((t) => {
      if (maxAgeMs !== null) {
        const ts = new Date(t.closeTime || t.openTime).getTime();
        if (Number.isFinite(ts) && nowMs - ts > maxAgeMs) return false;
      }
      if (directionFilter !== "ALL" && t.direction !== directionFilter) return false;
      if (setupFilter !== "ALL" && (t.tag || "").trim() !== setupFilter) return false;
      if (assetFilter === "CRYPTO") return isCrypto(t.symbol);
      if (assetFilter === "INDICES") return isIndex(t.symbol);
      if (assetFilter === "FX_GOLD") return isFxGold(t.symbol);
      if (assetFilter === "STOCKS") return !isCrypto(t.symbol) && !isIndex(t.symbol) && !isFxGold(t.symbol);
      return true;
    });
  }, [trades, dateRange, directionFilter, setupFilter, assetFilter]);

  // Compute deterministic metrics only from filtered journal rows.
  const metrics: PerformanceMetrics =
    startingBalance > 0
      ? calculatePerformanceMetrics(startingBalance, filteredTrades)
      : EMPTY_PERFORMANCE_METRICS;
  const analytics = calculateJournalAnalytics(startingBalance, filteredTrades);
  const advancedStats = useMemo(
    () => computeAdvancedJournalStats(startingBalance, filteredTrades),
    [startingBalance, filteredTrades]
  );
  const readiness = useMemo(
    () => computeTraderReadinessScore(filteredTrades, analytics, advancedStats),
    [filteredTrades, analytics, advancedStats]
  );
  const daySessionCells = useMemo(() => computeDayHourHeatmap(filteredTrades), [filteredTrades]);
  const assetBreakdown = useMemo(() => computeAssetBreakdown(filteredTrades), [filteredTrades]);
  const counterfactualCurve = useMemo(
    () => computeCounterfactualCurve(startingBalance, filteredTrades),
    [startingBalance, filteredTrades]
  );

  const handlePropPresetChange = (preset: PropPresetKey) => {
    setPropPreset(preset);
    // Preserve the trader's current startingBalance; presets adjust drawdown and daily risk limits only.
    if (preset === "FTMO_100K") {
      updateDeskRules({ ...deskRules, maxDailyLossPct: 5, maxTradesPerDay: 4, maxConsecutiveLosses: 2 });
    } else if (preset === "THE5ERS_50K") {
      updateDeskRules({ ...deskRules, maxDailyLossPct: 2.5, maxTradesPerDay: 3, maxConsecutiveLosses: 2 });
    } else if (preset === "FUNDINGPIPS_50K") {
      updateDeskRules({ ...deskRules, maxDailyLossPct: 3.5, maxTradesPerDay: 3, maxConsecutiveLosses: 2 });
    } else {
      updateDeskRules({ ...DEFAULT_DESK_RULES });
    }
  };

  const propLimits = useMemo(() => {
    if (propPreset === "FTMO_100K") return { targetPct: 10, maxDdPct: 10 };
    if (propPreset === "THE5ERS_50K") return { targetPct: 8, maxDdPct: 6 };
    if (propPreset === "FUNDINGPIPS_50K") return { targetPct: 8, maxDdPct: 8 };
    return { targetPct: 10, maxDdPct: 10 };
  }, [propPreset]);

  const riskEvaluation = evaluateTradeRisks(filteredTrades, startingBalance);
  const activeAlerts = riskEvaluation.alerts.filter(a => !dismissedAlerts[a.id]);
  const diagnostics = useMemo(
    () =>
      analyzeTradebookDiagnostics({
        trades: filteredTrades,
        calendarEvents,
        interrogations,
        rules: { ...deskRules, startingBalance },
      }),
    [filteredTrades, calendarEvents, interrogations, deskRules, startingBalance]
  );
  const hasProDeskView = proUnlocked;

  const noSlTradesCount = filteredTrades.filter(t => !t.stopLoss || Number(t.stopLoss) === 0).length;
  const noSlComplianceRate = filteredTrades.length ? (((filteredTrades.length - noSlTradesCount) / filteredTrades.length) * 100).toFixed(1) : "100.0";

  // Unified Quantitative Forensics (MAE/MFE + 24x5 UTC Killzone Leakage + 30/mo AI Debrief Quota)
  const quantForensics = useMemo(() => {
    const emptySess = (): SessionData => ({ trades: 0, wins: 0, win_rate_pct: 0, pnl: 0, pips: 0, expectancy_pips: 0 });
    const sessions: Record<string, SessionData> = {
      ASIA_RANGE: emptySess(),
      LONDON_OPEN: emptySess(),
      NY_OVERLAP: emptySess(),
      LONDON_CLOSE: emptySess(),
      OFF_SESSION: emptySess(),
    };
    let tiltLossUsd = 0;
    let tiltCount = 0;
    let totalEstimatedPips = 0;

    for (const t of filteredTrades) {
      const noSl = !t.stopLoss || Number(t.stopLoss) <= 0;
      const pnl = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
      if (noSl && pnl < 0) {
        tiltLossUsd += Math.abs(pnl);
        tiltCount += 1;
      }
      const pipFactor = getSymbolPipMult(t.symbol);
      const signedMove = t.direction === "BUY" ? (t.closePrice - t.openPrice) : (t.openPrice - t.closePrice);
      const pips = Number.isFinite(signedMove) ? signedMove * pipFactor : 0;
      totalEstimatedPips += pips;

      const hour = new Date(t.openTime || t.closeTime || Date.now()).getUTCHours();
      const key =
        hour >= 0 && hour < 7
          ? "ASIA_RANGE"
          : hour >= 7 && hour < 12
          ? "LONDON_OPEN"
          : hour >= 12 && hour < 17
          ? "NY_OVERLAP"
          : hour >= 17 && hour < 21
          ? "LONDON_CLOSE"
          : "OFF_SESSION";
      sessions[key].trades += 1;
      if (pnl > 0) sessions[key].wins += 1;
      sessions[key].pnl += pnl;
      sessions[key].pips += pips;
    }

    for (const key of Object.keys(sessions)) {
      const s = sessions[key];
      s.win_rate_pct = s.trades > 0 ? Number(((s.wins / s.trades) * 100).toFixed(1)) : 0;
      s.expectancy_pips = s.trades > 0 ? Number((s.pips / s.trades).toFixed(1)) : 0;
      s.pips = Number(s.pips.toFixed(1));
      s.pnl = Number(s.pnl.toFixed(2));
    }

    const opt = computeRealMaeMfeOptimization(filteredTrades);

    return {
      sessions,
      tiltLossUsd: Number(tiltLossUsd.toFixed(2)),
      tiltCount,
      netPips: Number(totalEstimatedPips.toFixed(1)),
      baselineExpectancyPips: opt.baselineExpectancyPips || Number((filteredTrades.length > 0 ? totalEstimatedPips / filteredTrades.length : 0).toFixed(1)),
      optimizedExpectancyPips: opt.optimizedExpectancyPips,
      recommendedSlPips: opt.recommendedSlPips,
      recommendedTpPips: opt.recommendedTpPips,
      edgeImprovementPct: opt.edgeImprovementPct,
      scenarios: opt.scenarios,
    };
  }, [filteredTrades]);

  const [aiDebriefLoading, setAiDebriefLoading] = useState(false);
  const [aiDebriefReport, setAiDebriefReport] = useState<{
    totalTrades: number;
    winRate: number;
    profitFactor: number;
    maxDrawdown: number;
    expectancy: number;
    isPropFirmViable: boolean;
    deskRating: string;
  } | null>(null);
  const [debriefCountMonth, setDebriefCountMonth] = useState<number>(() => {
    try {
      const monthSlot = `debrief_count_${new Date().toISOString().slice(0, 7)}` as const;
      return Number(readScopedValue(typeof window !== "undefined" ? window.localStorage : null, null, monthSlot) || "0") || 0;
    } catch {
      return 0;
    }
  });

  const handleRunAiDebrief = async () => {
    if (debriefCountMonth >= 30 || filteredTrades.length === 0) return;
    setAiDebriefLoading(true);
    setJournalError(null);
    try {
      const res = await fetch("/api/tradebook/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trades: filteredTrades, accountBalance: startingBalance }),
      });
      const json = await res.json();
      if (!res.ok || !json?.success) throw new Error(json?.error || "Unable to generate debrief");
      setAiDebriefReport(json.analytics);
      const nextCount = debriefCountMonth + 1;
      setDebriefCountMonth(nextCount);
      writeScopedValue(
        window.localStorage,
        user?.id,
        `debrief_count_${new Date().toISOString().slice(0, 7)}`,
        String(nextCount)
      );
    } catch (err: any) {
      setJournalError(err?.message || "Failed running Tradebook Risk Debrief");
    } finally {
      setAiDebriefLoading(false);
    }
  };

  // Real-Time Webhook Token & EA Sync States
  const [syncToken, setSyncToken] = useState<string | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState<"mql5" | "python" | "token" | null>(null);

  const handleGenerateSyncToken = async () => {
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }
    setTokenLoading(true);
    setJournalError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const authToken = sessionData?.session?.access_token || "";
      const res = await fetch("/api/journal/sync-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {})
        }
      });
      const json = await res.json();
      if (json.success && json.data?.sync_token) {
        setSyncToken(json.data.sync_token);
        setImportNotice("Personal Tradebook sync token generated. Webhook endpoint ready for EA transmission.");
      } else {
        setJournalError(json.error || "Failed to generate sync token");
      }
    } catch (err: any) {
      setJournalError(err.message || "Failed to contact sync service");
    } finally {
      setTokenLoading(false);
    }
  };

  const copyToClipboard = (text: string, type: "mql5" | "python" | "token") => {
    navigator.clipboard.writeText(text);
    setCopiedCode(type);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async event => {
      try {
        const content = String(event.target?.result || "");
        if (!content.trim()) throw new Error("The selected statement is empty.");
        let imported: TradeExecution[] = [];
        const name = file.name.toLowerCase();
        if (name.endsWith(".xml") || name.endsWith(".htm") || name.endsWith(".html") || name.endsWith(".csv") || name.endsWith(".txt")) {
          imported = parseMt5Report(content).trades;
        } else {
          throw new Error("Unsupported file. Upload an MT5/MT4 HTML, XML, or CSV trade-history report.");
        }
        if (!imported.length) throw new Error("No valid closed trades were found in this statement.");
        const result = await bulkUpsertTrades(imported, accountId || undefined);
        const refreshed = await fetchTrades(accounts.length > 1 || selectedAccountId === "ALL" ? "ALL" : accountId || undefined);
        setAllTrades(refreshed);
        const riskCheck = evaluateTradeRisks(imported, startingBalance);
        if (riskCheck.tradesWithoutStopLoss > 0) {
          setImportNotice(
            `Imported ${result.inserted} trades. Risk Alert: ${riskCheck.tradesWithoutStopLoss} position(s) imported with NO Stop-Loss - Uncapped Exposure!`
          );
        } else {
          setImportNotice("Imported " + result.inserted + " new trades; skipped " + result.skipped + " duplicate ticket(s).");
        }
        setJournalError(null);
        setActiveTab("log");
      } catch (error) {
        setImportNotice(error instanceof Error ? error.message : "Statement import failed.");
      } finally { e.target.value = ""; }
    };
    reader.onerror = () => setImportNotice("Unable to read the selected statement file.");
    reader.readAsText(file);
  };

  const handleLocalStatementSave = async (imported: TradeExecution[]) => {
    const targetAcctId = activeWriteAccount?.id || "local-acct";
    const targetCurrency = activeWriteAccount?.currency || "USD";
    const baseTrades = allTrades;
    const existingTickets = new Set(
      baseTrades
        .filter((trade) => belongsToAccount(trade, targetAcctId, primaryAccountId))
        .map((trade) => trade.ticket || trade.ticket_number || "")
        .filter(Boolean)
    );
    const now = Date.now();
    const freshTrades: JournalTrade[] = imported
      .map((trade, index) => {
        const ticket = trade.ticket?.trim() || `LOCAL_${now}_${index}`;
        if (existingTickets.has(ticket)) return null;
        existingTickets.add(ticket);
        return {
          ...trade,
          id: `local-import-${now}-${index}`,
          account_id: targetAcctId,
          user_id: "local-user",
          ticket,
          ticket_number: ticket,
          open_time: trade.openTime,
          close_time: trade.closeTime,
          open_price: trade.openPrice,
          close_price: trade.closePrice,
          account_currency: targetCurrency,
        } as JournalTrade;
      })
      .filter((trade): trade is JournalTrade => trade !== null);
    const nextTrades = [...baseTrades, ...freshTrades];
    setAllTrades(nextTrades);
    if (!writeScopedJson(window.localStorage, null, "local_trades", nextTrades)) {
      throw new Error("Unable to save the local ledger. Check available browser storage and try again.");
    }
    return {
      inserted: freshTrades.length,
      skipped: imported.length - freshTrades.length,
      total: imported.length,
    };
  };

  const workspaceTabs = [
    { id: "overview", label: "Overview Cockpit", proOnly: false },
    { id: "log", label: `Trade Log (${filteredTrades.length})`, proOnly: false },
    { id: "edge", label: "Edge & Quant", proOnly: true },
    { id: "risk", label: "Risk & Prop Guard", proOnly: true },
    { id: "import", label: "MT5 Sync & Import", tour: "tb-mt5-sync", proOnly: true },
  ] as const;

  return (
    <div className="min-h-screen bg-[#05070B] pb-16 text-[#D1D5DB] selection:bg-[#D4AF37]/30 selection:text-[#F8FAFC] [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:text-slate-700">
      <div className="hidden md:block">
      <PageHero
        eyebrow="Tradebook & Risk Diary"
        title="Tradebook"
        accentTitle="Performance & Review"
        description="Review execution history, audit MAE/MFE risk exposure, and import MT4/MT5 statements. Every summary calculates directly from verified entries."
        actions={
          <div className="hidden flex-wrap items-center gap-2 sm:flex">
            {!proUnlocked && !user ? (
              <button
                type="button"
                onClick={() => globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }))}
                className="min-h-[40px] cursor-pointer rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#38BDF8] transition-colors hover:bg-[#38BDF8]/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700"
              >
                Sign in for cloud sync
              </button>
            ) : proUnlocked ? (
              <>
                <span className="hidden items-center gap-2 rounded-xl border border-[#10B981]/40 bg-[#10B981]/15 px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#10B981] sm:inline-flex [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> PRO DESK ACTIVE
                </span>
                <button
                  type="button"
                  disabled={reportSending}
                  onClick={() => void handleSendMonthlyReport()}
                  className="min-h-[40px] cursor-pointer rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/10 px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:bg-[#D4AF37] hover:text-[#05070B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50 [[data-theme=pearl]_&]:border-[#9A6F0C]/45 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-slate-900"
                >
                  {reportSending ? "Sending Report..." : "Email Report"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[40px] cursor-pointer rounded-xl border border-white/[0.14] bg-[#0B101B] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-50"
                >
                  Print Tear Sheet
                </button>
              </>
            ) : null}
            <button
              type="button"
              data-tour="tb-export-share"
              onClick={() => {
                if (!trades.length) return;
                const headers = [
                  "Ticket",
                  "Symbol",
                  "Side",
                  "Lots",
                  "OpenTime",
                  "CloseTime",
                  "OpenPrice",
                  "ClosePrice",
                  "StopLoss",
                  "TakeProfit",
                  "PnL",
                  "Commission",
                  "Swap",
                  "Tag",
                ];
                const rows = trades.map((t) => [
                  t.ticket || t.id || "",
                  t.symbol,
                  t.direction,
                  t.lots,
                  t.openTime,
                  t.closeTime,
                  t.openPrice,
                  t.closePrice,
                  t.stopLoss ?? "",
                  t.takeProfit ?? "",
                  t.pnl,
                  t.commission ?? 0,
                  t.swap ?? 0,
                  (t.tag || "").replaceAll(",", ";"),
                ]);
                const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `ifx-tradebook-audit-${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-white/[0.14] bg-[#0B101B] px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (proUnlocked) {
                  setStatementImportOpen(true);
                } else {
                  setProShowcaseOpen(true);
                }
              }}
              className="fi-btn-gold inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              {!proUnlocked ? (
                <Lock className="h-3.5 w-3.5 text-[#05070B]" aria-hidden="true" />
              ) : (
                <Upload className="h-3.5 w-3.5 text-[#05070B]" aria-hidden="true" />
              )}
              <span className="text-[#05070B]">Import MT4/5</span>
            </button>
          </div>
        }
      />
      </div>

      <div className="mx-auto max-w-7xl space-y-4 px-4 pt-4 sm:space-y-6 sm:px-6 sm:pt-6 lg:px-8">
        {/* Unified Top Cockpit Bar (Mobile + Desktop) */}
        <section
          aria-label="Tradebook Cockpit Bar"
          className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-[36px] items-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-3 py-1 font-mono text-xs font-semibold text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1]">
                <span>{proUnlocked ? "Live" : "Sandbox"}</span>
                <span className="tabular-nums">
                  ({proUnlocked ? trades.length : `${Math.min(allTrades.length, FREE_STARTER_TRADE_LIMIT)}/${FREE_STARTER_TRADE_LIMIT}`})
                </span>
              </span>
              <button
                type="button"
                onClick={() => setPrivacyMode((prev) => !prev)}
                aria-label="Toggle privacy mode"
                aria-pressed={privacyMode}
                className="inline-flex min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-lg border border-white/[0.12] bg-[#05070B] text-[#D1D5DB] transition-colors hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
              >
                {privacyMode ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
              <div
                role="group"
                aria-label="Display Unit"
                className="inline-flex rounded-lg border border-white/[0.12] bg-[#05070B] p-0.5 md:hidden [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-100"
              >
                {(["$", "R", "%"] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => setDisplayUnit(unit)}
                    aria-pressed={displayUnit === unit}
                    className={`min-h-[28px] cursor-pointer rounded-md px-2 font-mono text-xs font-semibold transition-colors ${
                      displayUnit === unit
                        ? "bg-[#D4AF37] text-[#05070B]"
                        : "text-[#9CA3AF] hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-600"
                    }`}
                  >
                    {unit}
                  </button>
                ))}
              </div>
              <span
                className={`hidden items-center gap-2 font-mono text-xs font-medium md:inline-flex ${
                  user
                    ? "text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]"
                    : "text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700"
                }`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                {user
                  ? `Signed in (${user.email})`
                  : "Sign in free to save and sync trades"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openTradeForm()}
                className="fi-btn-gold inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg bg-[#D4AF37] px-3 py-1 font-mono text-xs font-bold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Trade</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (proUnlocked) {
                    setStatementImportOpen(true);
                  } else {
                    setProShowcaseOpen(true);
                  }
                }}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg border border-white/[0.14] bg-[#05070B] px-3 py-1 font-mono text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 md:hidden [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
              >
                {!proUnlocked ? (
                  <Lock className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                ) : (
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Import</span>
              </button>
            </div>
          </div>

          {/* 3-Metric Hero Pulse Strip (< md) */}
          <div className="grid grid-cols-3 gap-2 border-t border-white/[0.08] pt-3 md:hidden [[data-theme=pearl]_&]:border-slate-200">
            <div className="rounded-xl bg-[#05070B] px-3 py-2 [[data-theme=pearl]_&]:bg-slate-50">
              <div className="font-mono text-[10px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                Net ({displayUnit})
              </div>
              <div
                className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                  metrics.netRealizedPnL >= 0
                    ? "text-[#10B981] [[data-theme=pearl]_&]:text-[#047857]"
                    : "text-rose-400 [[data-theme=pearl]_&]:text-rose-600"
                }`}
              >
                {privacyMode
                  ? "••••"
                  : displayUnit === "$"
                    ? `${metrics.netRealizedPnL >= 0 ? "+" : "-"}$${Math.abs(metrics.netRealizedPnL).toFixed(2)}`
                    : displayUnit === "R"
                      ? `${advancedStats.totalR >= 0 ? "+" : ""}${advancedStats.totalR.toFixed(1)}R`
                      : `${startingBalance > 0 ? ((metrics.netRealizedPnL / startingBalance) * 100 >= 0 ? "+" : "") + ((metrics.netRealizedPnL / startingBalance) * 100).toFixed(1) : "0.0"}%`}
              </div>
            </div>
            <div className="rounded-xl bg-[#05070B] px-3 py-2 [[data-theme=pearl]_&]:bg-slate-50">
              <div className="font-mono text-[10px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                Win rate
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                {metrics.winRate.toFixed(1)}%
              </div>
            </div>
            <div className="rounded-xl bg-[#05070B] px-3 py-2 [[data-theme=pearl]_&]:bg-slate-50">
              <div className="font-mono text-[10px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-500">
                Profit factor
              </div>
              <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#38BDF8] [[data-theme=pearl]_&]:text-[#0369A1]">
                {metrics.profitFactor === Infinity ? "∞" : metrics.profitFactor.toFixed(2)}
              </div>
            </div>
          </div>

          {!proUnlocked && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#05070B] px-3 py-2 text-xs [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50">
              <span className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Free starter sandbox ({Math.min(allTrades.length, FREE_STARTER_TRADE_LIMIT)}/5 trades). Tradebook Pro ($10 / 30d) adds unlimited logs, MT4/MT5 import, and Edge &amp; Risk audits.
              </span>
              <div className="flex items-center gap-2">
                {!user && (
                  <button
                    type="button"
                    onClick={() => globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }))}
                    className="cursor-pointer rounded-lg border border-[#38BDF8]/40 bg-[#0B101B] px-3 py-1 font-mono text-[11px] font-semibold text-[#38BDF8] hover:border-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0369A1]"
                  >
                    Sign in
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setProShowcaseOpen(true)}
                  className="fi-btn-gold shrink-0 cursor-pointer rounded-lg bg-[#D4AF37] px-3 py-1 font-mono text-[11px] font-bold text-[#05070B] hover:bg-[#E6C25A]"
                >
                  Pro $10/30d
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Sticky Horizontal Tab Pill Bar on Mobile (< md), Classic Underline Tabs on Desktop (>= md) */}
        <nav
          aria-label="Tradebook Workspace Tabs"
          className="sticky top-0 z-30 -mx-4 flex items-center gap-2 overflow-x-auto border-b border-white/[0.08] bg-[#05070B]/95 px-4 py-2 backdrop-blur-md md:static md:z-auto md:mx-0 md:gap-7 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-[#F5F7FB]/95 md:[[data-theme=pearl]_&]:bg-transparent"
        >
          {workspaceTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={isActive}
                data-tour={"tour" in tab ? tab.tour : undefined}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex min-h-[36px] shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 py-1 font-mono text-xs font-semibold transition-colors md:min-h-[44px] md:rounded-none md:px-0 md:py-0 md:pb-3 md:font-sans ${
                  isActive
                    ? "bg-[#D4AF37] text-[#05070B] md:border-b-2 md:border-[#D4AF37] md:bg-transparent md:text-[#E6C86E] [[data-theme=pearl]_&]:md:border-[#9A6F0C] [[data-theme=pearl]_&]:md:text-[#7C5806]"
                    : "border border-white/[0.12] bg-[#0B101B] text-[#9CA3AF] hover:text-[#F8FAFC] md:border-0 md:bg-transparent [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900 md:[[data-theme=pearl]_&]:bg-transparent"
                }`}
              >
                {!proUnlocked && tab.proOnly && (
                  <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Unified Quick Risk & Execution Recorder (Visible Immediately on BOTH Mobile & Desktop) */}
        <section
          id="tradebook-free-sandbox"
          data-tour="tb-log-trade"
          aria-label="Quick Risk and Execution Recorder"
          className="rounded-2xl border border-white/[0.08] bg-[#0B101B] px-4 py-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1 font-mono text-[11px] font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                Quick risk &amp; trade recorder
              </span>
              <span className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                Size lot risk before entry or log a completed execution.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setQuickRecorderOpen((v) => !v)}
              className="cursor-pointer rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-2 font-mono text-xs font-semibold text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#05070B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-[#0369A1] [[data-theme=pearl]_&]:hover:bg-[#38BDF8] [[data-theme=pearl]_&]:hover:text-[#05070B]"
            >
              {quickRecorderOpen ? "Hide quick recorder" : "Open risk sizer & quick recorder"}
            </button>
          </div>
          {quickRecorderOpen && (
            <div className="mt-4 space-y-4 border-t border-white/[0.08] pt-4 [[data-theme=pearl]_&]:border-slate-200">
              <div data-tour="tb-risk-sizer">
                <PositionSizerBar
                  accountBalance={startingBalance}
                  dailyRemainingUsd={Math.max(
                    0,
                    (startingBalance * deskRules.maxDailyLossPct) / 100 -
                      Math.max(0, -diagnostics.circuitBreaker.todayPnlUsd)
                  )}
                  onApplyToTicket={openPreFilledTrade}
                />
              </div>
              <Mt5QuickTicket
                onQuickLog={handleQuickTicketLog}
                freeLimitReached={freeTradeLimitReached}
                onUpgradeClick={() => setProShowcaseOpen(true)}
                requireSignIn={!user}
                onSignInClick={() =>
                  globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }))
                }
              />
            </div>
          )}
        </section>

        {/* Mobile Progressive Disclosure Filters (< md) */}
        <div className="md:hidden">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 rounded-xl border border-white/[0.12] bg-[#0B101B] px-3 py-2 font-mono text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden="true" />
              <span>Filters</span>
              {(dateRange !== "ALL" || assetFilter !== "ALL" || directionFilter !== "ALL" || propPreset !== "CUSTOM") && (
                <span className="rounded-full bg-[#D4AF37] px-2 py-0.5 text-[10px] font-bold text-[#05070B]">
                  {[dateRange !== "ALL", assetFilter !== "ALL", directionFilter !== "ALL", propPreset !== "CUSTOM"].filter(Boolean).length}
                </span>
              )}
            </button>
          </div>
          {mobileFiltersOpen && (
            <div className="mt-2 grid grid-cols-2 gap-2 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
              <label className="space-y-1">
                <span className="block font-mono text-[11px] font-medium text-[#9CA3AF]">Date range</span>
                <select
                  aria-label="Mobile Date Range Filter"
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
                  className="min-h-[36px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-2 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                >
                  <option value="ALL">All Time</option>
                  <option value="7D">Last 7D</option>
                  <option value="30D">Last 30D</option>
                  <option value="90D">Last 90D</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[11px] font-medium text-[#9CA3AF]">Asset class</span>
                <select
                  aria-label="Mobile Asset Filter"
                  value={assetFilter}
                  onChange={(e) => setAssetFilter(e.target.value as AssetFilter)}
                  className="min-h-[36px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-2 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                >
                  <option value="ALL">All Assets</option>
                  <option value="FX_GOLD">FX &amp; Gold</option>
                  <option value="INDICES">Indices</option>
                  <option value="CRYPTO">Crypto</option>
                  <option value="STOCKS">Stocks</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[11px] font-medium text-[#9CA3AF]">Direction</span>
                <select
                  aria-label="Mobile Direction Filter"
                  value={directionFilter}
                  onChange={(e) => setDirectionFilter(e.target.value as DirectionFilter)}
                  className="min-h-[36px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-2 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                >
                  <option value="ALL">All</option>
                  <option value="BUY">BUY</option>
                  <option value="SELL">SELL</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-mono text-[11px] font-medium text-[#9CA3AF]">Prop preset</span>
                <select
                  aria-label="Mobile Prop Preset Filter"
                  value={propPreset}
                  onChange={(e) => handlePropPresetChange(e.target.value as PropPresetKey)}
                  className="min-h-[36px] w-full rounded-lg border border-white/[0.12] bg-[#05070B] px-2 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                >
                  <option value="CUSTOM">Custom</option>
                  <option value="FTMO_100K">FTMO 100K</option>
                  <option value="THE5ERS_50K">The5ers 50K</option>
                  <option value="FUNDINGPIPS_50K">FundingPips 50K</option>
                </select>
              </label>
            </div>
          )}
        </div>

        {/* Desktop Cockpit Toolbar & KPI Wall (>= md) */}
        <div className="hidden space-y-6 md:block">
        {/* 1. Unified Workspace Toolbar + Global Filters */}
        <TradebookCockpitHeader
          liveTradeCount={trades.length}
          quantMode={quantMode}
          onToggleQuantMode={setQuantMode}
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          assetFilter={assetFilter}
          onAssetFilterChange={setAssetFilter}
          directionFilter={directionFilter}
          onDirectionFilterChange={setDirectionFilter}
          setupFilter={setupFilter}
          onSetupFilterChange={setSetupFilter}
          availableSetups={availableSetups}
          propPreset={propPreset}
          onSelectPropPreset={handlePropPresetChange}
          onOpenLogModal={() => openTradeForm()}
          onOpenImport={() => {
            if (proUnlocked) {
              setStatementImportOpen(true);
            } else {
              setProShowcaseOpen(true);
            }
          }}
          onStartTour={() => setTourOpen(true)}
        />

        {/* 2. Executive 5-Card KPI Health Strip */}
        <KpiHealthStrip
          metrics={metrics}
          advanced={advancedStats}
          slCompliancePct={Number(noSlComplianceRate)}
          quantMode={quantMode}
          onEditCapital={() => {
            setCapitalDraft(String(startingBalance));
            setEditingCapital((prev) => !prev);
          }}
        />
        </div>

        {editingCapital && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                Starting capital (USD):
              </span>
              {[100, 1000, 10000, 50000, 100000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCapitalDraft(String(preset))}
                  className="cursor-pointer rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-1 font-mono text-xs text-[#D1D5DB] transition-colors hover:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700"
                >
                  ${preset >= 1000 ? `${(preset / 1000).toFixed(0)}k` : preset}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0.01}
                step="any"
                value={capitalDraft}
                onChange={(e) => setCapitalDraft(e.target.value)}
                aria-label="Starting Capital USD"
                className="min-h-[36px] w-36 rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-1 font-mono text-xs text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
              />
              <button
                type="button"
                disabled={capitalSaving}
                onClick={async () => {
                  const next = Number(capitalDraft);
                  if (!Number.isFinite(next) || next <= 0) return;
                  setCapitalSaving(true);
                  setStartingBalance(next);
                  writeScopedValue(window.localStorage, user?.id, "starting_balance", String(next));
                  if (accountId) {
                    const nextAccounts = accounts.map((a) =>
                      a.id === accountId ? { ...a, starting_balance: next } : a
                    );
                    setAccounts(nextAccounts);
                    if (!user) {
                      writeAccountProfilesStorage({ accounts: nextAccounts }, null);
                    }
                    if (selectedAccountId === "ALL") {
                      const totalCap = nextAccounts.reduce(
                        (s, a) => s + (Number(a.starting_balance) || 0),
                        0
                      );
                      setStartingBalance(totalCap > 0 ? totalCap : next);
                    }
                    if (user) {
                      try {
                        await updateAccount(accountId, { starting_balance: next });
                      } catch {
                        // non-fatal
                      }
                    }
                  }
                  setCapitalSaving(false);
                  setEditingCapital(false);
                }}
                className="fi-btn-gold min-h-[36px] cursor-pointer rounded-lg bg-[#D4AF37] px-4 py-1 font-mono text-xs font-bold text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                {capitalSaving ? "Saving..." : "Save Capital"}
              </button>
            </div>
          </div>
        )}

        {/* Multi-Account Portfolio Switcher & Combined vs Per-Account Report Matrix */}
        <AccountProfilesBar
          accounts={accounts}
          selectedAccountId={selectedAccountId}
          allTrades={allTrades}
          isDemoMode={false}
          proUnlocked={proUnlocked}
          onRequirePro={() => setProShowcaseOpen(true)}
          onSelectAccount={(nextId) => void handleSelectAccount(nextId)}
          onCreateAccount={handleCreateAccountProfile}
          onUpdateAccountProfile={handleUpdateAccountProfile}
          onDeleteAccount={handleDeleteAccountProfile}
        />

        {/* Desktop Pro Alerts / Prop Readiness / Pre-Warning Strips (>= md) */}
        <div className="hidden space-y-4 md:block">
        {proUnlocked && (
          <form
            onSubmit={handleSaveProAlerts}
            className="space-y-3 rounded-xl border border-[#10B981]/30 bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs font-semibold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                <BellRing className="h-4 w-4" aria-hidden="true" />
                <span>Pro high-impact catalyst alerts (WhatsApp &amp; Telegram)</span>
              </div>
              <span className="font-mono text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                Sent 15m before CPI, FOMC &amp; NFP
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                type="email"
                required
                aria-label="Pro Alert Email"
                placeholder="Pro Email"
                value={alertEmail}
                onChange={(e) => setAlertEmail(e.target.value)}
                className="min-h-[40px] rounded-lg border border-white/[0.12] bg-[#05070B] px-3 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
              />
              <input
                type="text"
                aria-label="WhatsApp Number"
                placeholder="WhatsApp (+1...)"
                value={alertWhatsApp}
                onChange={(e) => setAlertWhatsApp(e.target.value)}
                className="min-h-[40px] rounded-lg border border-white/[0.12] bg-[#05070B] px-3 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
              />
              <input
                type="text"
                aria-label="Telegram Handle"
                placeholder="Telegram (@handle)"
                value={alertTelegram}
                onChange={(e) => setAlertTelegram(e.target.value)}
                className="min-h-[40px] rounded-lg border border-white/[0.12] bg-[#05070B] px-3 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
              />
              <button
                type="submit"
                disabled={alertSaving}
                className="fi-btn-gold min-h-[40px] cursor-pointer rounded-lg bg-[#D4AF37] px-4 font-mono text-xs font-bold text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
              >
                {alertSaving ? "Saving..." : "Save alert channels"}
              </button>
            </div>
            {alertMsg && (
              <p role="status" className="font-mono text-xs text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                {alertMsg}
              </p>
            )}
          </form>
        )}

        {/* Prop-Firm Challenge Readiness Scorecard */}
        {trades.length > 0 && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/[0.08] bg-[#0B101B] px-4 py-4 font-mono text-xs sm:grid-cols-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
            <div>
              <div className="text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Prop 10% max DD check</div>
              <div
                className={`mt-1 font-semibold tabular-nums ${
                  metrics.maxDrawdownPercent < 10
                    ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                    : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                }`}
              >
                {metrics.maxDrawdownPercent.toFixed(2)}% · {metrics.maxDrawdownPercent < 10 ? "PASS" : "BREACH"}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Expectancy / trade</div>
              <div
                className={`mt-1 font-semibold tabular-nums ${
                  metrics.expectancy >= 0
                    ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                    : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                }`}
              >
                {metrics.expectancy >= 0
                  ? `+$${metrics.expectancy.toFixed(2)}`
                  : `-$${Math.abs(metrics.expectancy).toFixed(2)}`}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Profit factor</div>
              <div className="mt-1 font-semibold text-[#E6C25A] tabular-nums [[data-theme=pearl]_&]:text-[#7C5806]">
                {Number.isFinite(metrics.profitFactor) ? metrics.profitFactor.toFixed(2) : "∞"}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">No-SL compliance</div>
              <div
                className={`mt-1 font-semibold tabular-nums ${
                  noSlTradesCount === 0
                    ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                    : "text-amber-300 [[data-theme=pearl]_&]:text-amber-800"
                }`}
              >
                {noSlTradesCount === 0 ? "100% Protected" : `${noSlTradesCount} Unprotected`}
              </div>
            </div>
          </div>
        )}

        {/* Always-On Pre-Warning & Overtrading Lockout Strip */}
        {diagnostics.preWarnings.length > 0 && diagnostics.preWarnings[0].severity !== "CLEAR" && (
          <div
            role="status"
            className={`flex flex-col justify-between gap-3 rounded-xl border p-4 text-xs sm:flex-row sm:items-center ${
              diagnostics.circuitBreaker.isLockedOut
                ? "border-rose-500/50 bg-rose-500/10 text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-900"
                : "border-amber-500/40 bg-amber-500/10 text-amber-200 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-900"
            }`}
          >
            <div>
              <div className="font-mono text-xs font-semibold">
                {diagnostics.preWarnings[0].title}
              </div>
              <p className="mt-1 text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{diagnostics.preWarnings[0].detail}</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("risk")}
              className="min-h-[36px] shrink-0 cursor-pointer rounded-lg border border-white/[0.18] bg-[#05070B]/80 px-3 py-2 font-mono text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
            >
              Inspect pre-warnings &amp; fixtures
            </button>
          </div>
        )}
        </div>

        <PageMeta
          title="IFX Tradebook Pro ($10/mo) | Institutional Execution & Risk Journal"
          description="Log and analyze executions free in your local or cloud Tradebook, or upgrade for MT4/MT5 statement and EA sync, MAE/MFE stop optimization, Monte Carlo prop simulation, and 30 monthly AI risk debriefs."
          path="/journal"
          keywords={[
            "IFX Tradebook Pro",
            "forex trading journal",
            "MT5 trade analyzer",
            "MAE MFE optimizer",
            "prop firm drawdown tracker",
            "Monte Carlo trading simulator",
          ]}
          structuredData={[
            {
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              "name": "IFX Tradebook Pro",
              "applicationCategory": "FinanceApplication",
              "operatingSystem": "Web",
              "url": "https://www.ifxtrades.com/journal",
              "offers": {
                "@type": "Offer",
                "price": "10.00",
                "priceCurrency": "USD",
              },
            },
            {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              "mainEntity": [
                {
                  "@type": "Question",
                  "name": "Can I test Tradebook Pro before paying $10/month?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "Yes. Your 5-ticket Sandbox, statement import, and core risk KPIs are free to explore without signing in before upgrading for unlimited executions and Quant Pro analytics.",
                  },
                },
                {
                  "@type": "Question",
                  "name": "Does IFXTrades execute trades or hold funds?",
                  "acceptedAnswer": {
                    "@type": "Answer",
                    "text": "No. Tradebook Pro uses read-only MT4/MT5 HTML/CSV imports or one-way webhook telemetry and never executes orders or holds capital.",
                  },
                },
              ],
            },
          ]}
        />
        {journalLoading && (
          <div className="space-y-4" aria-busy="true" aria-label="Loading journal records">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[1, 2, 3, 4].map((k) => (
                <div key={k} className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <div className="skeleton h-3 w-24 rounded" />
                  <div className="skeleton h-7 w-28 rounded" />
                  <div className="skeleton h-3 w-20 rounded" />
                </div>
              ))}
            </div>
          </div>
        )}

        {journalError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-900"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 [[data-theme=pearl]_&]:text-rose-700" aria-hidden="true" />
              <span>{journalError}</span>
            </div>
            <button
              type="button"
              onClick={() => setJournalError(null)}
              className="cursor-pointer rounded px-2 py-1 font-mono text-[11px] font-semibold text-rose-200 transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 [[data-theme=pearl]_&]:text-rose-800 [[data-theme=pearl]_&]:hover:text-rose-950"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Import Notification Banner */}
        {importNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-4 rounded-xl border border-[#D4AF37]/40 bg-[#0B101B] p-4 font-mono text-xs text-[#F8FAFC] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" aria-hidden="true" />
              <span>{importNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportNotice(null)}
              className="cursor-pointer rounded px-2 py-1 text-[#9CA3AF] transition-colors hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-slate-600 [[data-theme=pearl]_&]:hover:text-slate-900"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* No-SL Risk Guard & Tilt Telemetry Banner */}
        {activeAlerts.length > 0 && (
          <div
            role="region"
            aria-label="Risk Guard Telemetry"
            className="space-y-3 rounded-2xl border border-rose-500/40 bg-[#0B101B] p-4 sm:p-5 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-white"
          >
            <div className="flex flex-col justify-between gap-3 border-b border-rose-500/20 pb-3 sm:flex-row sm:items-center [[data-theme=pearl]_&]:border-rose-200">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
                <span className="font-mono text-xs font-bold uppercase tracking-widest text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
                  REAL-TIME RISK GUARD:{" "}
                  {riskEvaluation.tradesWithoutStopLoss > 0 ? "NO-SL EXPOSURE DETECTED" : "ELEVATED RISK LEVEL"}
                </span>
                {riskEvaluation.tradesWithoutStopLoss > 0 && (
                  <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 font-mono text-[11px] text-rose-300 tabular-nums [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700">
                    {riskEvaluation.tradesWithoutStopLoss} No-SL Position
                    {riskEvaluation.tradesWithoutStopLoss > 1 ? "s" : ""}
                  </span>
                )}
                {riskEvaluation.hasTiltAlert && (
                  <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] text-amber-300 tabular-nums [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-amber-800">
                    Tilt Guard Active ({riskEvaluation.consecutiveLosses} Losses)
                  </span>
                )}
              </div>
              <div className="font-mono text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                Client Execution Guard | Zero VPS
              </div>
            </div>

            <div className="space-y-2">
              {activeAlerts.slice(0, 4).map((alert) => (
                <div
                  key={alert.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.06] p-3 text-xs [[data-theme=pearl]_&]:border-rose-200 [[data-theme=pearl]_&]:bg-rose-50"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      aria-hidden="true"
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        alert.severity === "CRITICAL"
                          ? "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                          : "text-amber-400 [[data-theme=pearl]_&]:text-amber-700"
                      }`}
                    />
                    <div>
                      <p className="font-semibold text-rose-200 [[data-theme=pearl]_&]:text-rose-900">{alert.message}</p>
                      <p className="mt-1 font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                        {alert.symbol ? `Symbol: ${alert.symbol} | ` : ""}
                        {alert.ticket ? `Ticket: ${alert.ticket} | ` : ""}Severity: {alert.severity}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDismissedAlerts((prev) => ({ ...prev, [alert.id]: true }))}
                    className="shrink-0 cursor-pointer rounded px-2 py-1 font-mono text-[11px] text-[#D1D5DB] transition-colors hover:bg-[#121A2B] hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-rose-800 [[data-theme=pearl]_&]:hover:bg-rose-100 [[data-theme=pearl]_&]:hover:text-rose-950"
                  >
                    Acknowledge
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tradeModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="trade-form-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
          >
            <form
              onSubmit={handleTradeSave}
              className="max-h-[90vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-6 shadow-2xl [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white"
            >
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
                <h2 id="trade-form-title" className="text-lg font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  {editingTrade ? "Edit Trade" : "Add Manual Trade"}
                </h2>
                <button
                  type="button"
                  onClick={() => setTradeModalOpen(false)}
                  className="min-h-[36px] cursor-pointer rounded-lg border border-white/[0.12] bg-[#05070B] px-3 py-1 text-xs font-semibold text-[#D1D5DB] transition-colors hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                >
                  Close
                </button>
              </div>
              {!editingTrade && diagnostics.circuitBreaker.isLockedOut && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 p-3 text-xs text-rose-200 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-900">
                  <strong className="font-mono uppercase">Anti-Overtrade Warning:</strong>{" "}
                  {diagnostics.circuitBreaker.lockoutReasons.join(" ")}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Ticket (optional)
                  <input
                    value={tradeDraft.ticket}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, ticket: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Symbol
                  <input
                    required
                    value={tradeDraft.symbol}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, symbol: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm uppercase text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Direction
                  <select
                    value={tradeDraft.direction}
                    onChange={(e) =>
                      setTradeDraft({ ...tradeDraft, direction: e.target.value as "BUY" | "SELL" })
                    }
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                  >
                    <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900" value="BUY">BUY</option>
                    <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900" value="SELL">SELL</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Lots
                  <input
                    required
                    type="number"
                    min="0.0001"
                    step="any"
                    value={tradeDraft.lots}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, lots: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Open Time
                  <input
                    required
                    type="datetime-local"
                    value={tradeDraft.openTime}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, openTime: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Close Time
                  <input
                    required
                    type="datetime-local"
                    value={tradeDraft.closeTime}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, closeTime: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Open Price
                  <input
                    required
                    type="number"
                    min="0.00000001"
                    step="any"
                    value={tradeDraft.openPrice}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, openPrice: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Close Price
                  <input
                    required
                    type="number"
                    min="0.00000001"
                    step="any"
                    value={tradeDraft.closePrice}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, closePrice: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Realized P&amp;L
                  <input
                    required
                    type="number"
                    step="any"
                    value={tradeDraft.pnl}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, pnl: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Commission
                  <input
                    type="number"
                    step="any"
                    value={tradeDraft.commission}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, commission: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Swap
                  <input
                    type="number"
                    step="any"
                    value={tradeDraft.swap}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, swap: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Stop Loss (optional)
                  <input
                    type="number"
                    step="any"
                    value={tradeDraft.stopLoss}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, stopLoss: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Take Profit (optional)
                  <input
                    type="number"
                    step="any"
                    value={tradeDraft.takeProfit}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, takeProfit: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 font-mono text-sm text-[#F8FAFC] tabular-nums focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Strategy Tag
                  <input
                    value={tradeDraft.tag}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, tag: e.target.value })}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="text-xs font-medium text-[#D1D5DB] sm:col-span-2 [[data-theme=pearl]_&]:text-slate-700">
                  Strategy Notes
                  <textarea
                    rows={2}
                    value={tradeDraft.notes}
                    onChange={(e) => setTradeDraft({ ...tradeDraft, notes: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-3 border-t border-white/[0.08] pt-4 [[data-theme=pearl]_&]:border-slate-200">
                <button
                  type="button"
                  onClick={() => setTradeModalOpen(false)}
                  disabled={tradeMutationLoading}
                  className="min-h-[40px] cursor-pointer rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={tradeMutationLoading}
                  className="fi-btn-gold min-h-[40px] cursor-pointer rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
                >
                  {tradeMutationLoading ? "Saving..." : editingTrade ? "Update Trade" : "Save Trade"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Tab Content: Overview Visual Command Center */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <EquityDrawdownCharts
              analytics={analytics}
              counterfactual={counterfactualCurve}
              propMaxDdPct={propLimits.maxDdPct}
            />

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              <div className="xl:col-span-5">
                <DeskReadinessRadar
                  readiness={readiness}
                  netPnl={metrics.netRealizedPnL}
                  startingBalance={startingBalance}
                  maxDrawdownPct={metrics.maxDrawdownPercent}
                  propTargetPct={propLimits.targetPct}
                  propMaxDdPct={propLimits.maxDdPct}
                />
              </div>

              <div className="xl:col-span-7">
                <MonthlyCalendarGrid trades={filteredTrades} />
              </div>
            </div>

            {assetBreakdown.length > 0 && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Performance by Instrument
                  </h3>
                  <span className="font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                    Top {Math.min(6, assetBreakdown.length)} traded symbols
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {assetBreakdown.slice(0, 6).map((item) => {
                    const pos = item.netPnl >= 0;
                    return (
                      <div
                        key={item.symbol}
                        className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#05070B] px-4 py-3 font-mono text-xs [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                      >
                        <div>
                          <div className="font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{item.symbol}</div>
                          <div className="text-[10px] text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-slate-600">
                            {item.trades} trades · {item.winRatePct.toFixed(0)}% Win
                          </div>
                        </div>
                        <div
                          className={`font-semibold tabular-nums ${
                            pos
                              ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                              : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                          }`}
                        >
                          {pos ? `+$${item.netPnl.toFixed(2)}` : `-$${Math.abs(item.netPnl).toFixed(2)}`}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {/* Read-Only IFX Tradebook Intelligence (sample-size disclosed) */}
            {filteredTrades.length > 0 && (() => {
              const worstSetup = findWorstSetup(filteredTrades, interrogations, 3);
              const ldnNy = compareLondonVsNy(filteredTrades);
              const postLoss = measurePostLossSizingBias(filteredTrades);
              const evStats = computeEventWindowStats(
                filteredTrades,
                calendarEvents
              );
              return (
                <div className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 space-y-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Tradebook Intelligence (Read-Only · Descriptive Only)
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-[#94A3B8] [[data-theme=pearl]_&]:text-slate-600">
                      Sample: {filteredTrades.length} trade(s)
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                    <div className="rounded-xl border border-white/[0.07] bg-[#05070B] p-3 space-y-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="font-mono text-[10px] uppercase text-[#94A3B8]">Weakest Setup (&ge;3)</div>
                      <div className="font-mono font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {worstSetup.worst ? `${worstSetup.worst.setupTag} ($${worstSetup.worst.netPnL.toFixed(2)})` : "Insufficient sample"}
                      </div>
                      <p className="text-[10px] text-[#94A3B8]">Confidence: {worstSetup.confidence}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.07] bg-[#05070B] p-3 space-y-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="font-mono text-[10px] uppercase text-[#94A3B8]">London vs NY PM</div>
                      <div className="font-mono font-bold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {ldnNy.london.count} vs {ldnNy.newYork.count} ({ldnNy.netPnlDeltaLondonMinusNy >= 0 ? "+" : ""}${ldnNy.netPnlDeltaLondonMinusNy.toFixed(2)})
                      </div>
                      <p className="text-[10px] text-[#94A3B8]">Overlap kept separate: {ldnNy.overlap.count}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.07] bg-[#05070B] p-3 space-y-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="font-mono text-[10px] uppercase text-[#94A3B8]">Post-Loss Escalation (&ge;1.25x)</div>
                      <div className="font-mono font-bold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {postLoss.escalatedCount} / {postLoss.postLossTrades}
                      </div>
                      <p className="text-[10px] text-[#94A3B8]">Quick re-entry (&le;20m): {postLoss.quickReentryCount}</p>
                    </div>
                    <div className="rounded-xl border border-white/[0.07] bg-[#05070B] p-3 space-y-1 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="font-mono text-[10px] uppercase text-[#94A3B8]">High-Impact Window</div>
                      <div className="font-mono font-bold tabular-nums text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {evStats.matchedEventCount === 0 ? "No events" : `${evStats.inWindow.count} in / ${evStats.outsideWindow.count} out`}
                      </div>
                      <p className="text-[10px] text-[#94A3B8]">-15m / +30m currency-matched</p>
                    </div>
                  </div>
                </div>
              );
            })()}
            {/* Tab Content: Overview Verified Desk Record Card */}
            <VerifiedRecordCard
              verificationHash={accountId || null}
              traderAlias={user?.email?.split("@")[0] || "Live Desk"}
              sampleSize={filteredTrades.length}
              winRatePct={metrics.winRate}
              profitFactor={metrics.profitFactor}
              netPips={quantForensics.netPips}
              maxDrawdownPct={metrics.maxDrawdownPercent}
              totalPnl={metrics.netRealizedPnL}
              costOfTiltSaved={quantForensics.tiltLossUsd}
              isPrivateUnverified={!user}
            />

            {!proUnlocked && (
              <TradebookProShowcase
                onUpgradeClick={() => setProShowcaseOpen(true)}
                onSandboxClick={jumpToSandbox}
                localTradeCount={allTrades.length}
                freeLimit={FREE_STARTER_TRADE_LIMIT}
              />
            )}
          </div>
        )}

        {/* Tab Content: Execution Log */}
        {activeTab === "log" &&
          (() => {
            const isCryptoSymbol = (s: string) =>
              /(BTC|ETH|SOL|XRP|BNB|DOGE|AVAX|ADA|USDT|CRYPTO)/i.test(s);
            const isIndexSymbol = (s: string) =>
              /(US30|NAS100|SPX|NDX|GER40|UK100|NIFTY|BANKNIFTY|JP225)/i.test(s);
            const isFxOrCommodity = (s: string) =>
              /^(EUR|GBP|AUD|NZD|USD|CAD|CHF){2}$/i.test(s) || /(XAU|XAG|OIL|WTI|XTI|NATGAS)/i.test(s);
            const isStockSymbol = (s: string) =>
              !isCryptoSymbol(s) && !isIndexSymbol(s) && !isFxOrCommodity(s);
            const cryptoTrades = filteredTrades.filter((t) => isCryptoSymbol(t.symbol));
            const stockTrades = filteredTrades.filter((t) => isStockSymbol(t.symbol));
            const cryptoPnl = cryptoTrades.reduce(
              (acc, t) => acc + (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0),
              0
            );
            return (
              <div className="space-y-4">
                <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#0B101B] px-4 py-3 sm:flex-row sm:items-center [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  <div className="flex flex-wrap items-center gap-2">
                    {([
                      { id: "ALL", label: `All Executions (${trades.length})` },
                      { id: "FX_GOLD", label: "FX & Commodities" },
                      { id: "INDICES", label: "Indices" },
                      { id: "STOCKS", label: `Global Stocks (${stockTrades.length})` },
                      { id: "CRYPTO", label: `Crypto Spot & Perps (${cryptoTrades.length})` },
                    ] as const).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={assetFilter === tab.id}
                        onClick={() => setAssetFilter(tab.id)}
                        className={`min-h-[36px] cursor-pointer rounded-full px-3 py-1 font-mono text-[11px] font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] ${
                          assetFilter === tab.id
                            ? "fi-btn-gold bg-[#D4AF37] font-bold text-[#05070B] hover:bg-[#E6C25A]"
                            : "border border-white/[0.12] bg-[#05070B] text-[#D1D5DB] hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                    <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                      Crypto P&amp;L:{" "}
                      <strong
                        className={`tabular-nums ${
                          cryptoPnl >= 0
                            ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                            : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                        }`}
                      >
                        {cryptoPnl >= 0 ? `+$${cryptoPnl.toFixed(2)}` : `-$${Math.abs(cryptoPnl).toFixed(2)}`}
                      </strong>
                    </span>
                    <a
                      href="/calculators/crypto"
                      className="rounded-lg border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-3 py-2 text-[11px] font-bold text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#05070B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-700 [[data-theme=pearl]_&]:hover:bg-[#38BDF8] [[data-theme=pearl]_&]:hover:text-[#05070B]"
                    >
                      Open Crypto Perps Sizer &rarr;
                    </a>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0B101B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                  {filteredTrades.length === 0 ? (
                    <div className="px-6 py-14 text-center">
                      <BookOpen className="mx-auto mb-3 h-7 w-7 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                      <div className="text-sm font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                        {assetFilter === "ALL"
                          ? "No executions recorded"
                          : `No ${assetFilter.replace("_", " ")} executions found`}
                      </div>
                      <p className="mx-auto mt-2 max-w-md font-sans text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                        Add a manual execution or import your broker HTML, XML, CSV, or PDF statement.
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                        <button
                          type="button"
                          onClick={() => openTradeForm()}
                          className="fi-btn-gold min-h-[40px] cursor-pointer rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                        >
                          Add First Trade
                        </button>
                        {assetFilter !== "ALL" && (
                          <button
                            type="button"
                            onClick={() => setAssetFilter("ALL")}
                            className="min-h-[40px] cursor-pointer rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                          >
                            Reset Filter
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Mobile Execution Cards */}
                      <div className="divide-y divide-white/[0.08] md:hidden [[data-theme=pearl]_&]:divide-slate-200">
                        {filteredTrades.map((t, idx) => {
                          const rVal = computeTradeRMultiple(t, startingBalance);
                          const netPnl = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
                          return (
                            <div key={`m-${t.ticket || idx}`} className="space-y-3 p-4 font-mono text-xs tabular-nums">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">#{t.ticket || idx + 1}</span>
                                  <span className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{t.symbol}</span>
                                  <span
                                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                      t.direction === "BUY"
                                        ? "border border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700"
                                        : "border border-rose-500/35 bg-rose-500/10 text-rose-400 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700"
                                    }`}
                                  >
                                    {t.direction}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <div
                                    className={`text-sm font-semibold ${
                                      netPnl >= 0
                                        ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                                        : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                                    }`}
                                  >
                                    {netPnl >= 0 ? `+$${netPnl.toFixed(2)}` : `-$${Math.abs(netPnl).toFixed(2)}`}
                                  </div>
                                  <div className={`text-[11px] font-semibold ${rVal >= 0 ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"}`}>
                                    {rVal >= 0 ? `+${rVal}R` : `${rVal}R`}
                                  </div>
                                </div>
                              </div>
                              <div className="grid grid-cols-3 gap-2 rounded-lg border border-white/[0.08] bg-[#05070B] p-3 text-[11px] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                                <div>
                                  <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Lots</div>
                                  <div className="font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{t.lots.toFixed(2)}</div>
                                </div>
                                <div>
                                  <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Open</div>
                                  <div className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{t.openPrice.toFixed(4)}</div>
                                </div>
                                <div>
                                  <div className="text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Close</div>
                                  <div className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{t.closePrice.toFixed(4)}</div>
                                </div>
                              </div>
                              {t.notes && (
                                <p className="line-clamp-2 font-sans text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{t.notes}</p>
                              )}
                              <div className="flex flex-wrap items-center gap-3 pt-1">
                                <button
                                  type="button"
                                  onClick={() => setReplayingTrade(t)}
                                  className="cursor-pointer rounded px-1 text-[#10B981] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                                >
                                  Replay
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setInterrogatingItem({ trade: t, key: getTradeKey(t, idx) })}
                                  className="cursor-pointer rounded px-1 text-[#38BDF8] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700"
                                >
                                  {interrogations[getTradeKey(t, idx)]
                                    ? `Score ${interrogations[getTradeKey(t, idx)].disciplineScore}`
                                    : "Ask Trade"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleShareTrade(t)}
                                  disabled={sharingTradeId === t.id}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded px-1 text-[#10B981] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] disabled:opacity-50 [[data-theme=pearl]_&]:text-emerald-700"
                                >
                                  <Share2 className="h-3 w-3" aria-hidden="true" />
                                  <span>{sharingTradeId === t.id ? "Sharing..." : "Share"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openTradeForm(t)}
                                  className="cursor-pointer rounded px-1 text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleTradeDelete(t)}
                                  disabled={deletingTradeId === t.id}
                                  className="cursor-pointer rounded px-1 text-rose-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 disabled:opacity-50 [[data-theme=pearl]_&]:text-rose-700"
                                >
                                  {deletingTradeId === t.id ? "Deleting..." : "Delete"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Desktop Execution Table */}
                      <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="border-b border-white/[0.08] bg-[#05070B] text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Ticket</th>
                          <th className="px-4 py-3">Symbol</th>
                          <th className="px-4 py-3">Side</th>
                          <th className="px-4 py-3">Lots / Qty</th>
                          <th className="px-4 py-3">Open Price</th>
                          <th className="px-4 py-3">Close Price</th>
                          <th className="px-4 py-3">R-Multiple</th>
                          <th className="px-4 py-3 text-right">Realized P&amp;L</th>
                          <th className="px-4 py-3">Strategy Notes</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.08] tabular-nums [[data-theme=pearl]_&]:divide-slate-200">
                        {filteredTrades.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="px-6 py-14 text-center">
                              <BookOpen className="mx-auto mb-3 h-7 w-7 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                              <div className="text-sm font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                                {assetFilter === "ALL"
                                  ? "No executions recorded"
                                  : `No ${assetFilter.replace("_", " ")} executions found`}
                              </div>
                              <p className="mx-auto mt-2 max-w-md font-sans text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                                Add a manual execution or import your broker HTML, XML, CSV, or PDF statement.
                              </p>
                              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                                <button
                                  type="button"
                                  onClick={() => openTradeForm()}
                                  className="fi-btn-gold min-h-[40px] cursor-pointer rounded-xl bg-[#D4AF37] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                                >
                                  Add First Trade
                                </button>
                                {assetFilter !== "ALL" && (
                                  <button
                                    type="button"
                                    onClick={() => setAssetFilter("ALL")}
                                    className="min-h-[40px] cursor-pointer rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-900"
                                  >
                                    Reset Filter
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ) : (
                          filteredTrades.map((t, idx) => {
                            const netPnl = (Number(t.pnl) || 0) + (Number(t.commission) || 0) + (Number(t.swap) || 0);
                            return (
                            <tr key={t.ticket || idx} className="transition-colors hover:bg-[#121A2B]/60 [[data-theme=pearl]_&]:hover:bg-slate-50">
                              <td className="px-4 py-3 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">#{t.ticket || idx + 1}</td>
                              <td className="px-4 py-3 font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{t.symbol}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    t.direction === "BUY"
                                      ? "border border-[#10B981]/35 bg-[#10B981]/10 text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-700"
                                      : "border border-rose-500/35 bg-rose-500/10 text-rose-400 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-700"
                                  }`}
                                >
                                  {t.direction}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{t.lots.toFixed(2)}</td>
                              <td className="px-4 py-3 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{t.openPrice.toFixed(4)}</td>
                              <td className="px-4 py-3 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">{t.closePrice.toFixed(4)}</td>
                              <td className="px-4 py-3">
                                {(() => {
                                  const rVal = computeTradeRMultiple(t, startingBalance);
                                  return (
                                    <span className={`font-semibold ${rVal >= 0 ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"}`}>
                                      {rVal >= 0 ? `+${rVal}R` : `${rVal}R`}
                                    </span>
                                  );
                                })()}
                              </td>
                              <td
                                className={`px-4 py-3 text-right font-semibold ${
                                  netPnl >= 0 ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700" : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                                }`}
                              >
                                {netPnl >= 0 ? `+$${netPnl.toFixed(2)}` : `-$${Math.abs(netPnl).toFixed(2)}`}
                              </td>
                              <td className="max-w-xs truncate px-4 py-3 font-sans text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                                {t.notes || "-"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <div className="flex items-center justify-end gap-3">
                                  <button
                                    type="button"
                                    onClick={() => setReplayingTrade(t)}
                                    className="cursor-pointer rounded px-1 text-[#10B981] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                                    aria-label={"Replay chart " + t.symbol}
                                  >
                                    Replay
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setInterrogatingItem({ trade: t, key: getTradeKey(t, idx) })}
                                    className="cursor-pointer rounded px-1 text-[#38BDF8] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700"
                                    aria-label={"Audit trade " + t.symbol}
                                  >
                                    {interrogations[getTradeKey(t, idx)]
                                      ? `Score ${interrogations[getTradeKey(t, idx)].disciplineScore}`
                                      : "Ask Trade"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleShareTrade(t)}
                                    disabled={sharingTradeId === t.id}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded px-1 text-[#10B981] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] disabled:opacity-50 [[data-theme=pearl]_&]:text-emerald-700"
                                    aria-label={"Share verified card for " + t.symbol}
                                  >
                                    <Share2 className="h-3 w-3" aria-hidden="true" />
                                    <span>{sharingTradeId === t.id ? "Sharing..." : "Share"}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openTradeForm(t)}
                                    className="cursor-pointer rounded px-1 text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                                    aria-label={"Edit trade " + t.symbol}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleTradeDelete(t)}
                                    disabled={deletingTradeId === t.id}
                                    className="cursor-pointer rounded px-1 text-rose-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 disabled:opacity-50 [[data-theme=pearl]_&]:text-rose-700"
                                    aria-label={"Delete trade " + t.symbol}
                                  >
                                    {deletingTradeId === t.id ? "Deleting..." : "Delete"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                    </>
                  )}
                </div>

                {!proUnlocked && (
                  <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-4 text-xs sm:flex-row sm:items-center [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
                    <div className="space-y-1">
                      <div className="font-mono text-xs font-semibold text-[#E6C86E] tabular-nums [[data-theme=pearl]_&]:text-[#7C5806]">
                        Free starter sandbox · {Math.min(allTrades.length, FREE_STARTER_TRADE_LIMIT)} / {FREE_STARTER_TRADE_LIMIT} executions used
                      </div>
                      <p className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                        Create, edit, or delete up to 5 executions free. Upgrade to Tradebook Pro ($10 / 30 days) for unlimited trades and MT4/MT5, PDF, and screenshot import.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setProShowcaseOpen(true)}
                      className="fi-btn-gold inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-bold text-[#05070B] transition-colors hover:bg-[#E6C25A]"
                    >
                      Upgrade to Pro ($10 / 30d)
                    </button>
                  </div>
                )}
              </div>
            );
          })()}

        {/* Tab Content: Edge & Quant */}
        {activeTab === "edge" &&
          (!hasProDeskView ? (
            <div className="space-y-6">
              <LockedProTabCard
                badge="Pro tab · Edge & Quant intelligence"
                title="Edge & Quant forensics ($10 / 30 days)"
                subtitle="Audit time-of-day killzones, setup expectancy, SQN/Sharpe/Sortino ratios, and real MAE/MFE stop distances from your own fills."
                ctaLabel="Upgrade to Pro ($10 / 30d)"
                onUpgradeClick={() => setProShowcaseOpen(true)}
                onSandboxClick={jumpToSandbox}
                features={[
                  {
                    tag: "Killzones",
                    title: "24x5 Time-Session Heatmap",
                    detail: "Isolate high-expectancy London, NY Overlap, and Asia windows across every trading day.",
                  },
                  {
                    tag: "Attribution",
                    title: "Playbook Setup Matrix",
                    detail: "Compare win rate, SQN, Sharpe, Sortino, and profit factor across strategy tags.",
                  },
                  {
                    tag: "Excursions",
                    title: "MAE / MFE Stop & Target Optimizer",
                    detail: "Derive optimal SL and TP pip levels directly from adverse and favorable trade excursions.",
                  },
                  {
                    tag: "Leakage",
                    title: "Killzone Leakage & Tilt Audit",
                    detail: "Quantify the exact dollar cost of off-session and unprotected No-SL executions.",
                  },
                ]}
              />
              <TradebookProShowcase
                onUpgradeClick={() => setProShowcaseOpen(true)}
                onSandboxClick={jumpToSandbox}
                localTradeCount={allTrades.length}
                freeLimit={FREE_STARTER_TRADE_LIMIT}
              />
            </div>
          ) : (
            <div className="space-y-6">
              <TimeSessionHeatmap cells={daySessionCells} />
              <PlaybookMatrixPanel stats={advancedStats} />
              <MaeMfeOptimizer
                recommendedSlPips={quantForensics.recommendedSlPips}
                recommendedTpPips={quantForensics.recommendedTpPips}
                baselineExpectancyPips={quantForensics.baselineExpectancyPips}
                optimizedExpectancyPips={quantForensics.optimizedExpectancyPips}
                edgeImprovementPct={quantForensics.edgeImprovementPct}
                sampleSize={filteredTrades.length}
                scenarios={quantForensics.scenarios}
              />
              <KillzoneLeakageMatrix
                costOfTiltUsd={quantForensics.tiltLossUsd}
                tiltTradeCount={quantForensics.tiltCount}
                totalTrades={filteredTrades.length}
                sessions={quantForensics.sessions}
              />
            </div>
          ))}

        {/* Tab Content: Risk, Prop Guard, Monte Carlo & Psychological Logbook */}
        {activeTab === "risk" &&
          (!hasProDeskView ? (
            <div className="space-y-6">
              <LockedProTabCard
                badge="Pro tab · Risk & Prop guard"
                title="Prop survival guard, Monte Carlo & 30 debriefs/mo ($10 / 30 days)"
                subtitle="Enforce automated daily drawdown circuit breakers, stress-test prop challenge survival, and persist structured session psychology reviews."
                ctaLabel="Upgrade to Pro ($10 / 30d)"
                onUpgradeClick={() => setProShowcaseOpen(true)}
                onSandboxClick={jumpToSandbox}
                features={[
                  {
                    tag: "<4.5% DD Guard",
                    title: "Prop Challenge Circuit Breaker",
                    detail: "Automated daily loss lockouts, consecutive-loss tilt alerts, and No-SL compliance tracking.",
                  },
                  {
                    tag: "300 Paths",
                    title: "Monte Carlo Survival Simulator",
                    detail: "Stress-test account survival across FTMO, The5ers, and FundingPips max drawdown rules.",
                  },
                  {
                    tag: "30 / Month",
                    title: "AI Quant Desk Debriefs",
                    detail: "Run up to 30 monthly AI risk audits checking prop viability and execution expectancy.",
                  },
                  {
                    tag: "Discipline",
                    title: "Psychological & Session Logbook",
                    detail: "Record pre-market plans, post-market reviews, emotional tags, and execution scores.",
                  },
                ]}
              />
              <TradebookProShowcase
                onUpgradeClick={() => setProShowcaseOpen(true)}
                onSandboxClick={jumpToSandbox}
                localTradeCount={allTrades.length}
                freeLimit={FREE_STARTER_TRADE_LIMIT}
              />
            </div>
          ) : (
            <div className="space-y-6">
              <TradebookDiagnosticsPanel
                diagnostics={diagnostics}
                trades={filteredTrades}
                rules={{ ...deskRules, startingBalance }}
                interrogations={interrogations}
                onUpdateRules={updateDeskRules}
                onSelectTradeToInterrogate={(t, key) => setInterrogatingItem({ trade: t, key })}
              />
              <MonteCarloSimulator
                startingBalance={startingBalance}
                trades={filteredTrades}
                propTargetPct={propLimits.targetPct}
                propMaxDdPct={propLimits.maxDdPct}
              />

              {/* 30/Month Quant Desk AI Debrief Panel */}
              <div className="space-y-4 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-white">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-4 [[data-theme=pearl]_&]:border-slate-200">
                  <div>
                    <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#D4AF37] tabular-nums [[data-theme=pearl]_&]:text-[#7C5806]">
                      <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Monthly Quant Risk Debrief ({debriefCountMonth}/30 Used This Month)</span>
                    </div>
                    <h3 className="mt-1 text-base font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      Audit Prop-Firm Viability (<span className="text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">&lt;4.5% DD</span>) &amp; Edge Expectancy
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={aiDebriefLoading || debriefCountMonth >= 30 || trades.length === 0}
                    onClick={() => void handleRunAiDebrief()}
                    className="fi-btn-gold min-h-[42px] cursor-pointer rounded-xl bg-[#D4AF37] px-5 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
                  >
                    {aiDebriefLoading
                      ? "Auditing..."
                      : debriefCountMonth >= 30
                      ? "30/30 Quota Used"
                      : "Run Desk Audit Debrief"}
                  </button>
                </div>
                {aiDebriefReport && (
                  <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums sm:grid-cols-4">
                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Desk Grade</div>
                      <div className="mt-1 font-bold text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">{aiDebriefReport.deskRating}</div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Prop Survival</div>
                      <div
                        className={`mt-1 font-bold ${
                          aiDebriefReport.isPropFirmViable
                            ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                            : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                        }`}
                      >
                        {aiDebriefReport.isPropFirmViable ? "COMPLIANT" : "AT RISK"}
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Profit Factor</div>
                      <div className="mt-1 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{aiDebriefReport.profitFactor}</div>
                    </div>
                    <div className="rounded-xl border border-white/[0.08] bg-[#05070B] p-3 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                      <div className="text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Expectancy / Trade</div>
                      <div
                        className={`mt-1 font-bold ${
                          aiDebriefReport.expectancy >= 0
                            ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                            : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                        }`}
                      >
                        ${aiDebriefReport.expectancy.toFixed(2)}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Equity Curve Simulation
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-xs">
                    <thead className="border-b border-white/[0.08] bg-[#05070B] text-[10px] uppercase text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-600">
                      <tr>
                        <th className="px-3 py-3">Step</th>
                        <th className="px-3 py-3">Symbol</th>
                        <th className="px-3 py-3">Trade PnL</th>
                        <th className="px-3 py-3">Account Balance</th>
                        <th className="px-3 py-3">Running Peak</th>
                        <th className="px-3 py-3 text-right">Drawdown %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.08] tabular-nums [[data-theme=pearl]_&]:divide-slate-200">
                      {metrics.equityCurve.map((point) => (
                        <tr key={point.step} className="transition-colors hover:bg-[#121A2B]/60 [[data-theme=pearl]_&]:hover:bg-slate-50">
                          <td className="px-3 py-3 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Step {point.step}</td>
                          <td className="px-3 py-3 font-bold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            {point.symbol || "Initial"}
                          </td>
                          <td
                            className={`px-3 py-3 font-bold ${
                              point.pnl >= 0
                                ? "text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700"
                                : "text-rose-400 [[data-theme=pearl]_&]:text-rose-700"
                            }`}
                          >
                            {point.pnl === 0
                              ? "$0.00"
                              : point.pnl > 0
                              ? `+$${point.pnl.toFixed(2)}`
                              : `-$${Math.abs(point.pnl).toFixed(2)}`}
                          </td>
                          <td className="px-3 py-3 text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">${point.balance.toFixed(2)}</td>
                          <td className="px-3 py-3 text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">${point.peak.toFixed(2)}</td>
                          <td className="px-3 py-3 text-right text-rose-400 [[data-theme=pearl]_&]:text-rose-700">
                            {point.drawdownPercent.toFixed(2)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <form
                onSubmit={handleLogbookSave}
                className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white"
              >
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    {editingLogbook ? "Update Session Review" : "Traders' Logbook"}
                  </h2>
                  <p className="mt-1 text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                    Saved in this browser for guests, or synced to your account when signed in. Record session notes, mindset, and desk reviews.
                  </p>
                </div>
                {logbookError && (
                  <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300 [[data-theme=pearl]_&]:border-rose-300 [[data-theme=pearl]_&]:bg-rose-50 [[data-theme=pearl]_&]:text-rose-800">
                    {logbookError}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    Entry Date
                    <input
                      required
                      type="date"
                      value={logbookDraft.entryDate}
                      onChange={(e) => setLogbookDraft({ ...logbookDraft, entryDate: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                    />
                  </label>
                  <label className="text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                    Session
                    <select
                      value={logbookDraft.sessionName}
                      onChange={(e) => setLogbookDraft({ ...logbookDraft, sessionName: e.target.value })}
                      className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] [color-scheme:dark] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:[color-scheme:light]"
                    >
                      <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">General</option>
                      <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">Asia</option>
                      <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">London</option>
                      <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">New York</option>
                      <option className="bg-[#0B101B] text-[#F8FAFC] [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900">London / New York overlap</option>
                    </select>
                  </label>
                </div>
                <label className="block text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Psychological Tags (comma separated)
                  <input
                    value={logbookDraft.tags}
                    onChange={(e) => setLogbookDraft({ ...logbookDraft, tags: e.target.value })}
                    placeholder="disciplined, patient, FOMO"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:placeholder:text-slate-500"
                  />
                </label>
                <label className="block text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Session Notes
                  <textarea
                    rows={3}
                    value={logbookDraft.notes}
                    onChange={(e) => setLogbookDraft({ ...logbookDraft, notes: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="block text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Pre-Market Review
                  <textarea
                    rows={2}
                    value={logbookDraft.preMarketReview}
                    onChange={(e) => setLogbookDraft({ ...logbookDraft, preMarketReview: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <label className="block text-xs font-medium text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                  Post-Market Review
                  <textarea
                    rows={2}
                    value={logbookDraft.postMarketReview}
                    onChange={(e) => setLogbookDraft({ ...logbookDraft, postMarketReview: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-white/[0.12] bg-[#05070B] px-3 py-2 text-sm text-[#F8FAFC] focus:border-[#D4AF37] focus:ring-2 focus:ring-[#D4AF37]/25 focus:outline-none [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                  />
                </label>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={logbookMutationLoading}
                    className="fi-btn-gold min-h-[42px] cursor-pointer rounded-xl bg-[#D4AF37] px-5 py-2 text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50"
                  >
                    {logbookMutationLoading
                      ? "Saving..."
                      : editingLogbook
                      ? "Update Logbook Entry"
                      : "Save Logbook Entry"}
                  </button>
                  {editingLogbook && (
                    <button
                      type="button"
                      onClick={() => openLogbookEntry()}
                      className="min-h-[42px] cursor-pointer rounded-xl border border-white/[0.14] bg-[#05070B] px-4 py-2 text-xs font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-900"
                    >
                      New Entry
                    </button>
                  )}
                </div>
              </form>

              <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-6 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Saved Session Entries
                  </h2>
                  {logbookLoading && <span className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Loading...</span>}
                </div>
                {logbookEntries.length === 0 ? (
                  <p className="rounded-xl border border-white/[0.08] bg-[#05070B] p-5 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700">
                    No Logbook entries yet. Your saved session reviews will appear here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {logbookEntries.map((entry) => (
                      <article
                        key={entry.id}
                        className="space-y-2 rounded-xl border border-white/[0.08] bg-[#05070B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">
                              {entry.entry_date} | {entry.session_name}
                            </div>
                            {entry.psychological_tags.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-2">
                                {entry.psychological_tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 text-[11px] font-medium text-[#E6C86E] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]"
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <div className="flex gap-3">
                            <button
                              type="button"
                              onClick={() => openLogbookEntry(entry)}
                              className="cursor-pointer rounded px-1 text-xs font-semibold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLogbookDelete(entry)}
                              disabled={deletingLogbookId === entry.id}
                              className="cursor-pointer rounded px-1 text-xs font-semibold text-rose-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 disabled:opacity-50 [[data-theme=pearl]_&]:text-rose-700"
                            >
                              {deletingLogbookId === entry.id ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                        </div>
                        {entry.session_notes && (
                          <p className="whitespace-pre-wrap text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-700">
                            {entry.session_notes}
                          </p>
                        )}
                        {entry.pre_market_review && (
                          <p className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                            <strong className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-800">Pre-market:</strong> {entry.pre_market_review}
                          </p>
                        )}
                        {entry.post_market_review && (
                          <p className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                            <strong className="text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-800">Post-market:</strong> {entry.post_market_review}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
          ))}

        {/* Tab Content: Worldwide Broker Sync & Universal Statement Import */}
        {activeTab === "import" &&
          (!hasProDeskView ? (
            <div className="space-y-6">
              <LockedProTabCard
                badge="Pro tab · Universal sync & import"
                title="Screenshot, PDF & MT4/MT5 automated sync ($10 / 30 days)"
                subtitle="Skip manual trade entry. Parse broker screenshots, PDFs, HTML/XML/CSV reports, or connect a read-only AES-256 MT4/MT5 bridge and webhook."
                ctaLabel="Upgrade to Pro ($10 / 30d)"
                onUpgradeClick={() => setProShowcaseOpen(true)}
                onSandboxClick={jumpToSandbox}
                features={[
                  {
                    tag: "Vision OCR",
                    title: "Broker Screenshot & PDF Parser",
                    detail: "Upload executions from Zerodha, Dhan, Binance, Bybit, cTrader, or global broker PDFs.",
                  },
                  {
                    tag: "MT4 / MT5",
                    title: "HTML, XML & CSV Deduplication",
                    detail: "Preview parsed fills, filter duplicates by ticket, and trigger No-SL Risk Guard before saving.",
                  },
                  {
                    tag: "AES-256",
                    title: "Read-Only Investor Bridge",
                    detail: "Encrypted investor-password synchronization with zero custody and zero order execution.",
                  },
                  {
                    tag: "Zero-VPS",
                    title: "Live EA & Python Webhook",
                    detail: "Stream closed trades in real time via a personal HTTPS endpoint and webhook token.",
                  },
                ]}
              />
              <TradebookProShowcase
                onUpgradeClick={() => setProShowcaseOpen(true)}
                onSandboxClick={jumpToSandbox}
                localTradeCount={allTrades.length}
                freeLimit={FREE_STARTER_TRADE_LIMIT}
              />
            </div>
          ) : (
          <div className="space-y-6">
            <Mt5BridgePanel
              proUnlocked={proUnlocked}
              onRequirePro={() => setProShowcaseOpen(true)}
              userEmail={user?.email}
              onOpenImport={() => setStatementImportOpen(true)}
              onTradesSynced={async (meta) => {
                const target =
                  accounts.length > 1 || selectedAccountId === "ALL"
                    ? "ALL"
                    : accountId || undefined;
                const refreshed = await fetchTrades(target);
                setAllTrades(refreshed);
                if (meta?.inserted && meta.inserted > 0) {
                  setImportNotice(
                    `Synced ${meta.inserted} closed trade(s) from your MT4/MT5 Investor Bridge.`
                  );
                }
              }}
            />

            <section
              aria-label="Universal Statement and Screenshot Import"
              className="space-y-5 rounded-2xl border border-[#D4AF37]/30 bg-[#0B101B] p-5 sm:p-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm"
            >
              <div className="flex flex-col justify-between gap-3 border-b border-white/[0.08] pb-4 sm:flex-row sm:items-center [[data-theme=pearl]_&]:border-slate-200">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37] [[data-theme=pearl]_&]:border-amber-300 [[data-theme=pearl]_&]:bg-amber-50 [[data-theme=pearl]_&]:text-[#7C5806]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                    <span>Universal Parser</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Universal Statement &amp; Screenshot Import
                  </h2>
                  <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                    Drop an MT4, MT5, cTrader, Crypto, or Indian broker screenshot, PDF, HTML, or CSV statement.
                  </p>
                </div>
                <div className="inline-flex shrink-0 items-center gap-2 self-start sm:self-auto rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-3.5 py-2 font-mono text-[11px] font-bold text-[#10B981] [[data-theme=pearl]_&]:border-emerald-300 [[data-theme=pearl]_&]:bg-emerald-50 [[data-theme=pearl]_&]:text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>PDF · Screenshot · HTML · XML · CSV</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStatementImportOpen(true)}
                className="group flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/[0.16] bg-[#05070B] px-5 py-7 text-center transition-colors hover:border-[#D4AF37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:hover:border-[#9A6F0C]"
              >
                <Upload
                  className="mb-2.5 h-7 w-7 text-[#9CA3AF] transition-colors group-hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-500 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]"
                  aria-hidden="true"
                />
                <span className="text-sm font-bold text-[#F8FAFC] transition-colors group-hover:text-[#D4AF37] [[data-theme=pearl]_&]:text-slate-900 [[data-theme=pearl]_&]:group-hover:text-[#7C5806]">
                  Upload Screenshot, PDF or CSV
                </span>
                <span className="mt-1 font-mono text-[11px] text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">
                  Preview parsed fills, deduplicate tickets &amp; run No-SL Risk Guard before saving
                </span>
              </button>

              <p className="font-mono text-[11px] text-[#CBD5E1] [[data-theme=pearl]_&]:text-slate-600">
                <strong className="text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">Tip:</strong>{" "}
                MT4/MT5: <span className="text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">History &gt; Report &gt; HTML/XML</span> · Crypto, Indian &amp; global brokers: export CSV/PDF or upload a trade screenshot.
              </p>
            </section>

            <section
              aria-label="Automated EA and Webhook Sync"
              className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 sm:p-7 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:shadow-sm"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/35 bg-[#38BDF8]/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800">
                    <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Zero-VPS Webhook</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-black tracking-tight text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                    Live Trade Sync via Webhook Token
                  </h2>
                  <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                    Optional real-time push from your MT4/MT5 EA or Python script, with no VPS required.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateSyncToken}
                  disabled={tokenLoading}
                  className="fi-btn-gold min-h-[40px] shrink-0 cursor-pointer rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50 [[data-theme=pearl]_&]:bg-[#9A6F0C] [[data-theme=pearl]_&]:text-white [[data-theme=pearl]_&]:hover:bg-[#7C5806]"
                >
                  {tokenLoading ? "Generating..." : syncToken ? "Regenerate Token" : "Generate Sync Token"}
                </button>
              </div>

              {syncToken && (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#05070B] px-3.5 py-2.5 font-mono text-xs [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                    <span className="shrink-0 font-bold text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">POST</span>
                    <span className="min-w-0 truncate text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                      /api/journal/push-trade
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        copyToClipboard(`https://www.ifxtrades.com/api/journal/push-trade?token=${syncToken}`, "token")
                      }
                      className="ml-auto shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                    >
                      {copiedCode === "token" ? "Copied!" : "Copy URL"}
                    </button>
                  </div>

                  <div className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#05070B] px-3.5 py-2.5 font-mono text-xs [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                    <span className="shrink-0 text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Token</span>
                    <span className="min-w-0 select-all truncate font-bold text-[#10B981] [[data-theme=pearl]_&]:text-emerald-700">
                      {syncToken}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(syncToken, "token")}
                      className="ml-auto shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                    >
                      {copiedCode === "token" ? "Copied!" : "Copy Token"}
                    </button>
                  </div>
                </div>
              )}

              <details className="group rounded-xl border border-white/[0.1] bg-[#05070B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-mono text-xs font-semibold text-[#D1D5DB] transition hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [&::-webkit-details-marker]:hidden [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900">
                  <span>Optional: Automated EA &amp; Webhook Code</span>
                  <svg
                    className="h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-200 group-open:rotate-180 [[data-theme=pearl]_&]:text-slate-500"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </summary>

                <div className="space-y-4 border-t border-white/[0.08] p-4 [[data-theme=pearl]_&]:border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#38BDF8]/30 bg-[#0B101B] p-3.5 [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-white">
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-bold text-[#38BDF8] [[data-theme=pearl]_&]:text-sky-700">
                        IFXTradesGateway.mq5 v2.50
                      </div>
                      <p className="mt-0.5 text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                        UTC-normalized MT5 EA with daily drawdown circuit breaker.
                      </p>
                    </div>
                    <a
                      href="/downloads/IFXTradesGateway.mq5"
                      download="IFXTradesGateway.mq5"
                      className="inline-flex min-h-[38px] shrink-0 items-center justify-center gap-2 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3.5 py-2 font-mono text-xs font-bold text-[#38BDF8] transition-colors hover:bg-[#38BDF8] hover:text-[#05070B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] [[data-theme=pearl]_&]:border-sky-300 [[data-theme=pearl]_&]:bg-sky-50 [[data-theme=pearl]_&]:text-sky-800 [[data-theme=pearl]_&]:hover:bg-sky-700 [[data-theme=pearl]_&]:hover:text-white"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Download EA (.mq5)</span>
                    </a>
                  </div>

                  {syncToken ? (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="min-w-0 space-y-2 rounded-xl border border-white/[0.08] bg-[#0B101B] p-3.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold uppercase text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            MQL5 EA Snippet
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                `void OnTradeTransaction(const MqlTradeTransaction& trans, const MqlTradeRequest& req, const MqlTradeResult& res) {
   if(trans.type == TRADE_TRANSACTION_DEAL_ADD) {
      long deal_entry = HistoryDealGetInteger(trans.deal, DEAL_ENTRY);
      if(deal_entry == DEAL_ENTRY_OUT) {
         string payload = StringFormat("{\\"token\\":\\"${syncToken}\\",\\"ticket\\":\\"%d\\",\\"symbol\\":\\"%s\\",\\"direction\\":\\"%s\\",\\"lots\\":%.2f,\\"open_price\\":%.5f,\\"close_price\\":%.5f,\\"stop_loss\\":%.5f,\\"pnl\\":%.2f}",
            trans.position, trans.symbol, trans.deal_type==DEAL_TYPE_BUY?"BUY":"SELL", trans.volume, trans.price, trans.price, 0.0, HistoryDealGetDouble(trans.deal, DEAL_PROFIT));
         char post[], res_data[]; string headers = "Content-Type: application/json\\r\\n";
         StringToCharArray(payload, post, 0, WHOLE_ARRAY, CP_UTF8);
         WebRequest("POST", "https://www.ifxtrades.com/api/journal/push-trade", headers, 3000, post, res_data, headers);
      }
   }
}`,
                                "mql5"
                              )
                            }
                            className="cursor-pointer rounded px-1 font-mono text-[11px] font-semibold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                          >
                            {copiedCode === "mql5" ? "Copied!" : "Copy MQL5"}
                          </button>
                        </div>
                        <pre className="max-h-36 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#05070B] p-3 font-mono text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800">
                          {`void OnTradeTransaction(const MqlTradeTransaction& trans...) {
   // Instant HTTP push to IFX Tradebook
   WebRequest("POST", "https://www.ifxtrades.com/api/journal/push-trade"...);
}`}
                        </pre>
                      </div>

                      <div className="min-w-0 space-y-2 rounded-xl border border-white/[0.08] bg-[#0B101B] p-3.5 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold uppercase text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                            Python Bridge Snippet
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              copyToClipboard(
                                `import requests
res = requests.post("https://www.ifxtrades.com/api/journal/push-trade", json={
    "token": "${syncToken}",
    "ticket": "1049281",
    "symbol": "XAUUSD",
    "direction": "BUY",
    "lots": 1.0,
    "open_price": 2685.50,
    "close_price": 2698.20,
    "stop_loss": 2678.00,
    "pnl": 1270.00
})
print(res.json())`,
                                "python"
                              )
                            }
                            className="cursor-pointer rounded px-1 font-mono text-[11px] font-semibold text-[#D4AF37] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]"
                          >
                            {copiedCode === "python" ? "Copied!" : "Copy Python"}
                          </button>
                        </div>
                        <pre className="max-h-36 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#05070B] p-3 font-mono text-[11px] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-800">
                          {`import requests
res = requests.post("https://www.ifxtrades.com/api/journal/push-trade", json={
    "token": "${syncToken.slice(0, 16)}...",
    "ticket": "1049281",
    "symbol": "XAUUSD", "direction": "BUY", "lots": 1.0, ...
})`}
                        </pre>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B101B] p-4 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white">
                      <p className="text-xs text-[#D1D5DB] [[data-theme=pearl]_&]:text-slate-600">
                        Generate a personal Sync Token to configure your webhook URL and MQL5/Python code snippets.
                      </p>
                      <button
                        type="button"
                        onClick={handleGenerateSyncToken}
                        disabled={tokenLoading}
                        className="fi-btn-gold min-h-[38px] shrink-0 cursor-pointer rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-[#05070B] transition-colors hover:bg-[#E6C25A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] disabled:opacity-50 [[data-theme=pearl]_&]:bg-[#9A6F0C] [[data-theme=pearl]_&]:text-white [[data-theme=pearl]_&]:hover:bg-[#7C5806]"
                      >
                        {tokenLoading ? "Generating..." : "Generate Personal Webhook Token"}
                      </button>
                    </div>
                  )}
                </div>
              </details>
            </section>
          </div>
          ))}

        {/* Statement Import Modal with Preview and Risk Guard */}
        <StatementImportModal
          isOpen={proUnlocked && statementImportOpen}
          onClose={() => setStatementImportOpen(false)}
          accountId={accountId || undefined}
          userEmail={user?.email}
          onLocalSave={handleLocalStatementSave}
          onSuccess={async (result) => {
            setStatementImportOpen(false);
            setImportNotice(`Import complete: ${result.inserted} trades saved, ${result.skipped} duplicate(s) skipped.`);
            if (user) {
              const fetchTarget = accounts.length > 1 || selectedAccountId === "ALL" ? "ALL" : accountId || undefined;
              const refreshed = await fetchTrades(fetchTarget);
              setAllTrades(refreshed);
            }
            setActiveTab("log");
          }}
        />

        {/* Mandatory Per-Trade Interrogation Modal */}
        {interrogatingItem && (
          <TradeInterrogationModal
            trade={interrogatingItem.trade}
            tradeKey={interrogatingItem.key}
            existing={interrogations[interrogatingItem.key]}
            onClose={() => setInterrogatingItem(null)}
            onSave={saveInterrogation}
          />
        )}

        {/* Interactive Lightweight-Charts Trade Execution Replay Modal */}
        {replayingTrade && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
          >
            <div className="max-h-[92vh] w-full max-w-5xl space-y-4 overflow-y-auto rounded-2xl border border-[#D4AF37]/35 bg-[#0B101B] p-5 shadow-2xl sm:p-6 [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-white">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3 [[data-theme=pearl]_&]:border-slate-200">
                <h3 className="font-mono text-sm font-bold uppercase text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">
                  Execution Chart Replay | {replayingTrade.symbol} ({replayingTrade.direction})
                </h3>
                <button
                  type="button"
                  onClick={() => setReplayingTrade(null)}
                  className="min-h-[36px] cursor-pointer rounded-lg border border-white/[0.14] bg-[#05070B] px-3 py-1 font-mono text-xs font-semibold text-[#D1D5DB] transition-colors hover:border-[#D4AF37]/50 hover:text-[#F8FAFC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:border-slate-300 [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:text-slate-700 [[data-theme=pearl]_&]:hover:text-slate-900"
                >
                  Close
                </button>
              </div>
              <TradeReplayCanvas
                trade={{
                  ticket: replayingTrade.ticket || replayingTrade.id || "0",
                  symbol: replayingTrade.symbol,
                  direction: replayingTrade.direction,
                  lots: replayingTrade.lots,
                  open_price: replayingTrade.openPrice,
                  close_price: replayingTrade.closePrice,
                  stop_loss: replayingTrade.stopLoss,
                  take_profit: replayingTrade.takeProfit,
                  open_time: replayingTrade.openTime,
                  close_time: replayingTrade.closeTime,
                  pnl:
                    (Number(replayingTrade.pnl) || 0) +
                    (Number(replayingTrade.commission) || 0) +
                    (Number(replayingTrade.swap) || 0),
                  pips: Number(
                    (
                      (replayingTrade.direction === "BUY"
                        ? replayingTrade.closePrice - replayingTrade.openPrice
                        : replayingTrade.openPrice - replayingTrade.closePrice) *
                      getSymbolPipMult(replayingTrade.symbol)
                    ).toFixed(1)
                  ),
                }}
              />
            </div>
          </div>
        )}

        {/* Step 1: Behavioral Cost & Pro Value Showcase -> Step 2: Checkout */}
        {proShowcaseOpen && (
          <ProUpgradeModal
            localTradeCount={trades.length}
            onClose={() => setProShowcaseOpen(false)}
            onProceedToPayment={() => {
              const attr = getAttribution();
              trackConversion("InitiateCheckout", {
                label: `IFX Quant Tradebook Pro Pass${attr.ref ? ` (${attr.ref})` : ""}`,
                valueUsd: 10,
                category: "tradebook_10_pass",
              });
              setProShowcaseOpen(false);
              setCheckoutOpen(true);
            }}
          />
        )}

        {/* Step 2: $10 30-Day Pro Subscription Checkout */}
        {checkoutOpen && (
          <PurchaseModal
            plan="IFX Quant Tradebook Pro Pass"
            amount={10}
            productId="tradebook_10_pass"
            onClose={() => setCheckoutOpen(false)}
            onUnlocked={() => {
              const attr = getAttribution();
              trackConversion("Purchase", {
                label: `IFX Quant Tradebook Pro Pass${attr.ref ? ` (${attr.ref})` : ""}`,
                valueUsd: 10,
                category: "tradebook_10_pass",
              });
              setProUnlocked(true);
            }}
          />
        )}

        {/* Native Disclosed Broker Partner Card */}
        <BrokerSponsorSlot placement="journal_sidebar_card" />

        {/* Permanent Compliance Disclaimer */}
        <footer className="rounded-2xl border border-white/[0.08] bg-[#0B101B] p-5 text-center text-xs leading-relaxed text-[#9CA3AF] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-slate-600">
          IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
        </footer>

        <TradebookTour
          userId={user?.id}
          open={tourOpen}
          onClose={() => setTourOpen(false)}
        />
      </div>
    </div>
  );
};

export default TradingJournal;
