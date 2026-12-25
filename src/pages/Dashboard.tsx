import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Code2,
  Compass,
  Globe,
  ShieldCheck,
  Tag,
  Users,
  Video,
} from "lucide-react";
import { DashboardLayout } from "@/components/institutional/DashboardLayout";
import { PortfolioValue } from "@/components/institutional/PortfolioValue";
import { PendingOrders } from "@/components/institutional/PendingOrders";
import { WebinarAccessPanel } from "@/components/institutional/WebinarAccessPanel";
import { AffiliateSnapshot } from "@/components/institutional/AffiliateSnapshot";
import { PageMeta } from "@/components/site/PageMeta";
import { ErrorBoundary } from "@/components/ui/ErrorBoundary";
import { useAuth } from "@/contexts/AuthContext";
import { getAttribution, type AttributionData } from "@/lib/attribution";
import { tracker } from "@/core/tracker";
import { cn } from "@/utils/cn";

type DashboardTab = "workspace" | "entitlement";

interface WorkspaceShortcut {
  label: string;
  description: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

interface EntitlementApiResponse {
  success?: boolean;
  data?: {
    unlocked?: boolean;
    verified_on_chain?: boolean;
    tx_hash?: string | null;
  } | null;
}

interface EntitlementVerificationState {
  loading: boolean;
  unlocked: boolean;
  verifiedOnChain: boolean;
  txHash: string | null;
}

const WORKSPACE_SHORTCUTS: readonly WorkspaceShortcut[] = [
  {
    label: "Tradebook",
    description: "Execution diary, risk formulas & MT5/MT4 import",
    path: "/journal",
    icon: BookOpen,
    accentClass: "text-[#D4AF37] bg-[#D4AF37]/10 border-[#D4AF37]/30",
  },
  {
    label: "Upcoming Webinars",
    description: "See sessions and join the waitlist",
    path: "/webinars",
    icon: Video,
    accentClass: "text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/30",
  },
  {
    label: "Economic Calendar",
    description: "High-impact central bank & macro releases",
    path: "/calendar",
    icon: Calendar,
    accentClass: "text-[#38BDF8] bg-[#38BDF8]/10 border-[#38BDF8]/30",
  },
  {
    label: "Algo Studio",
    description: "Write rules and run a historical test",
    path: "/algorithms/studio",
    icon: Code2,
    accentClass: "text-[#D4AF37] bg-[#D4AF37]/10 border-[#D4AF37]/30",
  },
  {
    label: "Strategy Risk Auditor",
    description: "Prop-firm drawdown & slippage diagnostics",
    path: "/auditor",
    icon: ShieldCheck,
    accentClass: "text-[#10B981] bg-[#10B981]/10 border-[#10B981]/30",
  },
] as const;

const DashboardModuleBoundary = ({ children }: { children: React.ReactNode }) => (
  <ErrorBoundary
    fallback={
      <div
        role="status"
        className="rounded-2xl border border-[#D4AF37]/20 bg-[#0D121D] p-5 text-sm text-[#CBD5E1]"
      >
        <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#D4AF37] mb-2">
          Module paused
        </span>
        This dashboard module is temporarily unavailable. Other modules remain active.
      </div>
    }
  >
    {children}
  </ErrorBoundary>
);

const WorkspaceShortcutsCard = () => (
  <section
    aria-label="Workspace Explore IFXTrades"
    className="rounded-3xl bg-[#0D121D] border border-[#D4AF37]/25 p-5 sm:p-6 space-y-4"
  >
    <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
      <div>
        <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF37]">
          Your tools
        </span>
        <h3 className="text-base font-bold text-[#F8FAFC] tracking-tight">
          Explore IFXTrades
        </h3>
      </div>
      <Compass className="w-4 h-4 text-[#D4AF37]" />
    </div>

    <div className="space-y-2.5">
      {WORKSPACE_SHORTCUTS.map((shortcut) => (
        <Link
          key={shortcut.path}
          to={shortcut.path}
          className="group flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#06080D] border border-white/10 hover:border-[#D4AF37]/40 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                "w-9 h-9 rounded-xl border flex items-center justify-center shrink-0",
                shortcut.accentClass
              )}
            >
              <shortcut.icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#F8FAFC] group-hover:text-[#D4AF37] transition-colors truncate">
                {shortcut.label}
              </div>
              <div className="text-xs text-[#CBD5E1] truncate">
                {shortcut.description}
              </div>
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#CBD5E1] group-hover:text-[#D4AF37] shrink-0 transition-colors" />
        </Link>
      ))}
    </div>
  </section>
);

/**
 * Dashboard - Real-Data Client & Trader Portal
 *
 * Workspace hub for Tradebook entitlements, payment receipts,
 * webinar registrations, custom algo scopes, and partner attribution.
 */
export const Dashboard = () => {
  const { user, userProfile, entitlements, access } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>("workspace");
  const [attribution] = useState<AttributionData>(() => getAttribution());
  const [entitlementState, setEntitlementState] = useState<EntitlementVerificationState>({
    loading: true,
    unlocked: false,
    verifiedOnChain: false,
    txHash: null,
  });

  useEffect(() => {
    void tracker.track("page_view", { surface: "client_portal_dashboard" });
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const email = user?.email?.trim();

    if (!email) {
      setEntitlementState({
        loading: false,
        unlocked: false,
        verifiedOnChain: false,
        txHash: null,
      });
      return () => {
        active = false;
        controller.abort();
      };
    }

    fetch(`/api/payments/entitlement?email=${encodeURIComponent(email)}`, {
      signal: controller.signal,
    })
      .then(async (res): Promise<EntitlementApiResponse | null> => {
        if (!res.ok) return null;
        return (await res.json()) as EntitlementApiResponse;
      })
      .then((json) => {
        if (!active) return;
        const unlocked = Boolean(json?.data?.unlocked);
        const txHash = json?.data?.tx_hash ?? null;
        setEntitlementState({
          loading: false,
          unlocked,
          verifiedOnChain: Boolean(json?.data?.verified_on_chain),
          txHash,
        });
      })
      .catch(() => {
        if (!active) return;
        setEntitlementState({
          loading: false,
          unlocked: false,
          verifiedOnChain: false,
          txHash: null,
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [user?.email]);

  const hasActiveDbEntitlement = Boolean(access?.tradebookPro);
  const isProPassActive = Boolean(
    entitlementState.unlocked || hasActiveDbEntitlement || userProfile?.isPro
  );
  const displayName = userProfile?.full_name?.trim() || user?.email || "Client Workspace";
  const hasAttributionTags = Boolean(
    userProfile?.referred_by ||
      attribution.ref ||
      attribution.campaign ||
      attribution.channel ||
      attribution.sponsor
  );

  return (
    <>
      <PageMeta
        title="Client Portal | IFXTrades"
        description="Manage your $10 Tradebook entitlement, webinar access, custom algorithm project scopes, and IB partner attribution."
        path="/dashboard"
      />

      <DashboardLayout>
        <div className="space-y-6 lg:space-y-8">
          {/* Portal Header & Tab Switcher */}
          <header className="rounded-3xl bg-[#0D121D] border border-[#D4AF37]/25 p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF37]">
                <span>IFXTrades</span>
                <span className="text-white/20"> | </span>
                <span className="text-[#38BDF8]">{isProPassActive ? "Pro Desk" : "Workspace"}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#F8FAFC] tracking-tight truncate">
                {displayName}
              </h1>
              <p className="text-xs sm:text-sm text-[#CBD5E1]">
                {isProPassActive ? "Review your executions, check risk and import closed trades." : "Start a trade log or test an idea against market history."}
              </p>
            </div>

            {/* Functional Tab Switcher */}
            <div
              role="tablist"
              aria-label="Client portal views"
              className="inline-flex flex-col sm:flex-row p-1 rounded-2xl bg-[#06080D] border border-white/10 gap-1 shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "workspace"}
                onClick={() => setActiveTab("workspace")}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors text-center",
                  activeTab === "workspace"
                    ? "bg-[#D4AF37] text-[#06080D] shadow-sm"
                    : "text-[#CBD5E1] hover:text-[#F8FAFC]"
                )}
              >
                Account Workspace
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "entitlement"}
                onClick={() => setActiveTab("entitlement")}
                className={cn(
                  "px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors text-center",
                  activeTab === "entitlement"
                    ? "bg-[#D4AF37] text-[#06080D] shadow-sm"
                    : "text-[#CBD5E1] hover:text-[#F8FAFC]"
                )}
              >
                Entitlement &amp; Partner Attribution
              </button>
            </div>
          </header>

          {activeTab === "workspace" && <nav aria-label="Trading workspace" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(isProPassActive ? [
              ["Review trades","Open trade log","/journal?tab=log"],
              ["Sync your account","MT5 and statement import","/journal?tab=import"],
              ["Explore your edge","Execution analytics","/journal?tab=edge"],
              ["Check limits","Risk and drawdown","/journal?tab=risk"],
            ] : [
              ["Start a journal","Log up to five trades free","/journal"],
              ["Plan your risk","Calculate position size","/calculators"],
              ["Test a strategy","Open Algo Studio","/algorithms/studio"],
              ["Explore partnerships","Community enquiries","/partners"],
            ]).map(([title,hint,path],i)=><Link key={path} to={path} className={cn("rounded-2xl border p-5 transition hover:border-amber-300 focus-visible:ring-2", i===0?"bg-[#E7C66D] text-slate-950 border-transparent":"bg-[#101927] text-white border-slate-700")}>
              <ArrowUpRight className="mb-4 h-5 w-5" />
              <strong className="block text-lg">{title}</strong><span className="text-sm opacity-80">{hint}</span>
            </Link>)}
          </nav>}
          {/* Tab Panels */}
          {activeTab === "workspace" ? (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 lg:gap-8 items-start">
              {/* Primary Workspace Column (2/3) */}
              <div className="xl:col-span-2 space-y-6 lg:space-y-8 min-w-0">
                <DashboardModuleBoundary>
                  <PortfolioValue />
                </DashboardModuleBoundary>
                <DashboardModuleBoundary>
                  <PendingOrders />
                </DashboardModuleBoundary>
              </div>

              {/* Right Rail (1/3) */}
              <div className="space-y-6 lg:space-y-8 min-w-0">
                <WorkspaceShortcutsCard />
                <DashboardModuleBoundary>
                  <WebinarAccessPanel />
                </DashboardModuleBoundary>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 lg:gap-8 items-start">
              {/* Entitlement & Attribution Details (2/3) */}
              <div className="xl:col-span-2 space-y-6 lg:space-y-8 min-w-0">
                <section
                  aria-label="Entitlement Verification"
                  className="rounded-3xl bg-[#0D121D] border border-[#D4AF37]/25 p-5 sm:p-8 space-y-6"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
                        <Award className="w-5 h-5" />
                      </div>
                      <div>
                        <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#D4AF37]">
                          Entitlement Ledger
                        </span>
                        <h2 className="text-lg sm:text-xl font-bold text-[#F8FAFC]">
                          $10 Tradebook Pass &amp; Product Access
                        </h2>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "inline-flex items-center gap-2 self-start sm:self-auto px-3.5 py-1.5 rounded-full border text-xs font-bold uppercase tracking-wider",
                        isProPassActive
                          ? "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]"
                          : "bg-[#38BDF8]/10 border-[#38BDF8]/30 text-[#38BDF8]"
                      )}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {entitlementState.loading
                        ? "Verifying..."
                        : isProPassActive
                          ? "Active Pro Pass"
                          : "Free Workspace"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-[#06080D] border border-white/10 space-y-1.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
                        Account Email
                      </div>
                      <div className="text-sm font-semibold text-[#F8FAFC] break-all">
                        {user?.email || "Not provided"}
                      </div>
                    </div>
                    <div className="p-4 rounded-2xl bg-[#06080D] border border-white/10 space-y-1.5">
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
                        Settlement Reference
                      </div>
                      <div className="text-sm font-mono text-[#F8FAFC] break-all">
                        {entitlementState.txHash
                          ? entitlementState.txHash
                          : isProPassActive
                            ? "Active database entitlement"
                            : "No $10 Pass checkout recorded"}
                      </div>
                    </div>
                  </div>

                  {/* Account Entitlement Rows */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-mono uppercase tracking-wider text-[#CBD5E1]">
                      Account Product Entitlements ({entitlements.length})
                    </h3>
                    {entitlements.length === 0 ? (
                      <div className="p-4 rounded-2xl bg-[#06080D] border border-dashed border-white/15 text-xs text-[#CBD5E1]">
                        No additional product entitlements are attached to this account yet.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {entitlements.map((item, idx) => (
                          <div
                            key={`${item.feature}-${idx}`}
                            className="p-4 rounded-2xl bg-[#06080D] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="text-sm font-semibold text-[#F8FAFC]">
                              {item.feature}
                            </div>
                            <div className="flex items-center gap-3 text-xs font-mono">
                              <span
                                className={
                                  item.active ? "text-[#10B981]" : "text-rose-400"
                                }
                              >
                                {item.active ? "Active" : "Inactive"}
                              </span>
                              {item.expires_at && (
                                <span className="text-[#CBD5E1]">
                                  Expires {new Date(item.expires_at).toLocaleDateString()}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <Link
                      to="/journal"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37] text-[#06080D] hover:bg-[#e3c04f] text-xs font-black uppercase tracking-wider transition-colors"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Open Tradebook</span>
                    </Link>
                    <Link
                      to="/pricing"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-[#D4AF37]/40 text-[#F8FAFC] text-xs font-bold uppercase tracking-wider transition-colors"
                    >
                      <span>View Pricing &amp; Passes</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </section>

                {/* Partner & Campaign Attribution Context */}
                <section
                  aria-label="Partner and Campaign Attribution"
                  className="rounded-3xl bg-[#0D121D] border border-[#D4AF37]/25 p-5 sm:p-8 space-y-5"
                >
                  <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
                    <div className="w-11 h-11 rounded-2xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8] shrink-0">
                      <Tag className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-mono uppercase tracking-[0.2em] text-[#38BDF8]">
                        Attribution Telemetry
                      </span>
                      <h2 className="text-lg sm:text-xl font-bold text-[#F8FAFC]">
                        Partner &amp; Campaign Attribution
                      </h2>
                    </div>
                  </div>

                  {hasAttributionTags ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-2xl bg-[#06080D] border border-white/10">
                        <span className="block text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
                          Referral / Partner Tag
                        </span>
                        <span className="mt-1 block text-sm font-mono font-semibold text-[#D4AF37]">
                          {userProfile?.referred_by || attribution.ref || " - "}
                        </span>
                      </div>
                      <div className="p-4 rounded-2xl bg-[#06080D] border border-white/10">
                        <span className="block text-[11px] font-mono uppercase tracking-wider text-[#CBD5E1]">
                          Campaign / Channel
                        </span>
                        <span className="mt-1 block text-sm font-mono font-semibold text-[#F8FAFC]">
                          {[attribution.campaign, attribution.channel, attribution.sponsor]
                            .filter(Boolean)
                            .join(" | ") || "Standard Referral"}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#06080D] border border-dashed border-white/15 text-xs sm:text-sm text-[#CBD5E1]">
                      Direct organic session - no partner referral or campaign attribution tags are attached to this account.
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to="/partners"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-[#D4AF37]/40 text-xs font-bold uppercase tracking-wider text-[#F8FAFC] hover:text-[#D4AF37] transition-colors"
                    >
                      <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>IB Partner Program</span>
                    </Link>
                    <Link
                      to="/partners"
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#06080D] border border-white/15 hover:border-[#38BDF8]/40 text-xs font-bold uppercase tracking-wider text-[#F8FAFC] hover:text-[#38BDF8] transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#38BDF8]" />
                      <span>Community partnerships</span>
                    </Link>
                  </div>
                </section>
              </div>

              {/* Right Rail (1/3) */}
              <div className="space-y-6 lg:space-y-8 min-w-0">
                <DashboardModuleBoundary>
                  <AffiliateSnapshot />
                </DashboardModuleBoundary>
                <WorkspaceShortcutsCard />
              </div>
            </div>
          )}

          {/* Non-Broker / Non-Custody Compliance Notice */}
          <footer className="rounded-2xl bg-[#0D121D] border border-white/10 px-5 py-4 text-xs text-[#CBD5E1] leading-relaxed">
            IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
          </footer>
        </div>
      </DashboardLayout>
    </>
  );
};
