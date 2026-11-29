import React, { useState, useEffect } from "react";
import {
  TrendingUp, Users, Target, DollarSign, Activity,
  Globe, Clock, ShieldAlert, RefreshCw,
  CreditCard, Video, Star, Zap, Trophy,
  ToggleLeft, ToggleRight
} from "lucide-react";
import { cn } from "../../utils/cn";
import { supabase } from "../../lib/supabase";
import { useFlags } from "../../hooks/useFlags";
import { useQueryClient } from "@tanstack/react-query";

import { PartnerManager } from "./customizer/PartnerManager";
import { BrokerRegistry } from "./customizer/BrokerRegistry";
import { WebinarSponsorsManager } from "./customizer/WebinarSponsorsManager";
import { BlogSponsorAllocator } from "./customizer/BlogSponsorAllocator";
import { WebinarScheduler } from "./customizer/WebinarScheduler";
import { BlogPublisher } from "./customizer/BlogPublisher";
import { TelemetryMonitor } from "./customizer/TelemetryMonitor";
import { Skeleton } from "../../components/ui/Skeleton";

interface LiveStats {
  revenueToday: number;
  revenueMTD: number;
  totalUsers: number;
  totalLeads: number;
  pendingPayments: number;
  upcomingWebinars: number;
  pendingReviews: number;
  systemHealth: "Optimal" | "Warning" | "Critical";
  conversionRate: number;
  activeSubscriptions: number;
}

const INITIAL_STATS: LiveStats = {
  revenueToday: 0,
  revenueMTD: 0,
  totalUsers: 0,
  totalLeads: 0,
  pendingPayments: 0,
  upcomingWebinars: 0,
  pendingReviews: 0,
  systemHealth: "Optimal",
  conversionRate: 0,
  activeSubscriptions: 0,
};

export const CEOPanel = () => {
  const [stats, setStats] = useState<LiveStats>(INITIAL_STATS);
  const [loading, setLoading] = useState(true);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  const { flags } = useFlags();
  const queryClient = useQueryClient();
  const [localFlags, setLocalFlags] = useState<Record<string, boolean>>({});
  const [updatingFlag, setUpdatingFlag] = useState<string | null>(null);

  // Web Customizer & Sponsorship Desk States
  const [customizerTab, setCustomizerTab] = useState<
    "partners" | "brokers" | "webinar_sponsors" | "blog_allocator" | "webinar_scheduler" | "blog_manager" | "telemetry"
  >("partners");
  const [refreshKey, setRefreshKey] = useState(0);

  // No-op. Customizer handlers have been extracted to micro-components.

  useEffect(() => {
    if (flags) {
      setLocalFlags({
        urgency_banner_active: !!flags.urgency_banner_active,
        market_ticker_active: !!flags.market_ticker_active,
        institutional_reviews_live: !!flags.institutional_reviews_live,
        show_retail_brokers: !!flags.show_retail_brokers,
        maintenance_mode: !!flags.maintenance_mode,
        webinar_pitch_mode: !!flags.webinar_pitch_mode,
      });
    }
  }, [flags]);

  const handleToggle = async (key: string) => {
    const nextVal = !localFlags[key];
    setUpdatingFlag(key);
    setLocalFlags(prev => ({ ...prev, [key]: nextVal }));

    try {
      const { error } = await supabase
        .from("feature_flags")
        .upsert({ key, enabled: nextVal }, { onConflict: "key" });

      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ["flags"] });
    } catch (err) {
      console.error(`[CEOPanel] Failed to toggle flag ${key}:`, err);
      setLocalFlags(prev => ({ ...prev, [key]: !nextVal }));
    } finally {
      setUpdatingFlag(null);
    }
  };

  const fetchAllStats = async () => {
    setLoading(true);
    try {
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

      const [
        salesRes,
        usersRes,
        leadsRes,
        paymentsRes,
        webinarsRes,
        reviewsRes,
        subsRes,
        errorsRes,
      ] = await Promise.all([
        supabase.from("sales_tracking").select("sale_amount, created_at"),
        supabase.from("users").select("*", { count: "exact", head: true }),
        supabase.from("leads").select("*", { count: "exact", head: true }),
        supabase.from("manual_payment_receipts").select("*", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("webinars").select("*", { count: "exact", head: true }).eq("status", "upcoming"),
        supabase.from("reviews").select("*", { count: "exact", head: true }).eq("status", "pending"),
        supabase.from("subscriptions").select("*", { count: "exact", head: true }).eq("status", "active"),
        supabase.from("system_logs").select("*", { count: "exact", head: true }).eq("severity", "critical"),
      ]);

      const salesData = salesRes.data || [];
      const revenueToday = salesData
        .filter(s => s.created_at >= startOfDay)
        .reduce((sum, s) => sum + (s.sale_amount || 0), 0);
      const revenueMTD = salesData
        .filter(s => s.created_at >= startOfMonth)
        .reduce((sum, s) => sum + (s.sale_amount || 0), 0);

      const totalUsers = usersRes.count ?? 0;
      const totalLeads = leadsRes.count ?? 0;

      const errorCount = errorsRes.count ?? 0;
      let systemHealth: LiveStats["systemHealth"] = "Optimal";
      if (errorCount > 5) {
        systemHealth = "Critical";
      } else if (errorCount > 0) {
        systemHealth = "Warning";
      }

      setStats({
        revenueToday,
        revenueMTD,
        totalUsers,
        totalLeads,
        pendingPayments: paymentsRes.count ?? 0,
        upcomingWebinars: webinarsRes.count ?? 0,
        pendingReviews: reviewsRes.count ?? 0,
        systemHealth,
        conversionRate: totalLeads > 0 ? ((subsRes.count ?? 0) / totalLeads) * 100 : 0,
        activeSubscriptions: subsRes.count ?? 0,
      });
      setLastSync(new Date());
    } catch (err) {
      console.error("[CEOPanel] Stats fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const [regionalStats, setRegionalStats] = useState<any[]>([]);
  const [topAgents, setTopAgents] = useState<any[]>([]);

  const fetchExtendedStats = async () => {
     try {
        // 1. Regional Performance (from reviews)
        const { data: regionalData } = await supabase
          .from('reviews')
          .select('region');
        
        if (regionalData) {
           const counts: Record<string, number> = {};
           regionalData.forEach(r => {
              if (r.region) counts[r.region] = (counts[r.region] || 0) + 1;
           });
           const total = regionalData.length || 1;
           const mapped = Object.entries(counts).map(([region, count]) => ({
              id: region,
              region: region,
              perf: Math.round((count / total) * 100),
              color: region.includes('Asia') ? 'var(--color8)' : 'var(--color39)'
           })).sort((a, b) => b.perf - a.perf);
           setRegionalStats(mapped);
        }

        // 2. Top Agents (from sales_tracking joined with agents)
        const { data: salesData } = await supabase
          .from('sales_tracking')
          .select('sale_amount, agent_id, agents(name, role)');
        
        if (salesData) {
           const agentRevenue: Record<string, { name: string, revenue: number }> = {};
           salesData.forEach((s: any) => {
              const id = s.agent_id;
              const name = s.agents?.name || 'Unknown Agent';
              if (!agentRevenue[id]) agentRevenue[id] = { name, revenue: 0 };
              agentRevenue[id].revenue += (s.sale_amount || 0);
           });
           const top = Object.values(agentRevenue)
             .sort((a, b) => b.revenue - a.revenue)
             .slice(0, 3);
           setTopAgents(top);
        }
     } catch (err) {
        console.error("Extended stats fetch failed:", err);
     }
  };

  useEffect(() => {
    fetchAllStats();
    fetchExtendedStats();

    // ⚡ SOVEREIGN REAL-TIME WEBSOCKET LISTENERS (0ms latency sync on DB changes)
    const tablesToSync = ["sales_tracking", "users", "leads", "manual_payment_receipts", "webinars", "reviews", "system_logs"];
    const channels = tablesToSync.map(table => {
      return supabase
        .channel(`ceo_dashboard_sync_${table}`)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          (payload) => {
            console.log(`[CEOPanel Realtime] Table '${table}' modified. Syncing stats...`);
            fetchAllStats();
            if (table === "reviews" || table === "sales_tracking") {
              fetchExtendedStats();
            }
          }
        )
        .subscribe();
    });

    return () => {
      channels.forEach(channel => {
        supabase.removeChannel(channel);
      });
    };
  }, []);

  if (loading && !lastSync) {
    return (
      <div className="space-y-8 animate-in fade-in duration-500">
        {/* Sync Header Skeleton */}
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton height="32px" width="280px" className="rounded-lg" />
            <Skeleton height="10px" width="120px" className="rounded opacity-60" />
          </div>
          <Skeleton height="42px" width="100px" className="rounded-xl" />
        </div>

        {/* Revenue Hero Block Skeleton */}
        <div className="bg-zinc-950 border border-white/5 p-10 lg:p-16 rounded-[56px] space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            <div className="space-y-4">
              <Skeleton height="10px" width="150px" className="rounded opacity-40" />
              <Skeleton height="80px" width="80%" className="rounded-2xl" />
              <Skeleton height="32px" width="220px" className="rounded-xl" />
            </div>
            <div className="flex flex-col justify-end lg:items-end gap-6 space-y-2">
              <Skeleton height="10px" width="100px" className="rounded opacity-40" />
              <Skeleton height="40px" width="160px" className="rounded-xl" />
              <Skeleton height="10px" width="100px" className="rounded opacity-40" />
              <Skeleton height="32px" width="120px" className="rounded-xl" />
            </div>
          </div>
        </div>

        {/* KPI Grid Skeleton */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="p-6 rounded-[28px] border border-white/5 bg-white/[0.02] space-y-4">
              <Skeleton height="20px" width="20px" className="rounded-lg" />
              <Skeleton height="32px" width="80px" className="rounded-lg" />
              <Skeleton height="10px" width="60px" className="rounded" />
            </div>
          ))}
        </div>

        {/* System Health + Performance Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-zinc-900/40 border border-white/5 p-10 rounded-[48px] space-y-6">
            <div className="flex justify-between">
              <Skeleton height="24px" width="200px" className="rounded-lg" />
              <Skeleton height="20px" width="20px" className="rounded-full" />
            </div>
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between">
                    <Skeleton height="12px" width="120px" className="rounded" />
                    <Skeleton height="12px" width="40px" className="rounded" />
                  </div>
                  <Skeleton height="6px" className="rounded-full w-full" />
                </div>
              ))}
            </div>
          </div>
          <div className="bg-zinc-900/40 border border-white/5 p-10 rounded-[48px] space-y-6">
            <Skeleton height="24px" width="150px" className="rounded-lg" />
            <div className="p-6 rounded-3xl bg-white/[0.01] border border-white/5 space-y-3">
              <Skeleton height="10px" width="80px" className="rounded" />
              <Skeleton height="28px" width="120px" className="rounded-xl" />
              <Skeleton height="8px" width="60px" className="rounded" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const healthColor = {
    Optimal: "text-emerald-500",
    Warning:  "text-amber-500",
    Critical: "text-red-500",
  }[stats.systemHealth];

  const healthBg = {
    Optimal: "bg-emerald-500/10 border-emerald-500/20",
    Warning:  "bg-amber-500/10 border-amber-500/20",
    Critical: "bg-red-500/10 border-red-500/20",
  }[stats.systemHealth];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-700">

      {/* Sync Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tighter">Executive Dashboard</h2>
          <p className="text-[10px] text-gray-600 uppercase font-black tracking-widest mt-1">
            {lastSync ? `Last sync: ${lastSync.toLocaleTimeString()}` : "Syncing..."}
          </p>
        </div>
        <button
          onClick={() => { fetchAllStats(); fetchExtendedStats(); }}
          disabled={loading}
          className="flex items-center gap-2 px-5 py-3 bg-white/5 border border-white/10 rounded-xl text-gray-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {/* Revenue Hero Block */}
      <div className="bg-gradient-to-br from-[#000103] via-[#050505] to-[#00A3FF]/5 border border-white/5 p-10 lg:p-16 rounded-[56px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-16 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity pointer-events-none">
          <DollarSign className="w-72 h-72 text-emerald-500" />
        </div>
        <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
          <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_#00A3FF]" />
          <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest italic">Live Revenue Discovery Signal</span>
        </div>

        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.03),transparent)] pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 relative z-10 mt-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.5em] text-emerald-500/60 mb-4">Gross Revenue (MTD)</div>
            <div className="text-7xl lg:text-8xl font-black text-white tracking-tighter tabular-nums">
              ${stats.revenueMTD.toLocaleString()}
            </div>
            <div className="flex items-center gap-3 mt-8">
              <div className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
                <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">
                  {stats.activeSubscriptions} Active Subscriptions
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-col justify-end lg:items-end gap-6">
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-600 mb-3 lg:text-right">Revenue Today</div>
              <div className="text-5xl font-black text-white tracking-tighter tabular-nums">
                ${stats.revenueToday.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-600 mb-3 lg:text-right">Conversion Rate</div>
              <div className="text-4xl font-black text-cyan-500 tracking-tighter tabular-nums">
                {stats.conversionRate.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>

        {/* Lead Discovery Footer */}
        <div className="mt-12 pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-6 opacity-60">
           <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                 <Target className="w-5 h-5 text-cyan-500" />
              </div>
              <div>
                 <div className="text-[9px] font-black text-white uppercase tracking-widest leading-none mb-1">Acquisition Velocity</div>
                 <div className="text-[10px] font-mono text-[#58F2B6]">{stats.totalLeads} Potential Alpha Partners</div>
              </div>
           </div>
           <div className="flex items-center gap-6">
              <div className="text-right">
                 <div className="text-[9px] font-black text-gray-600 uppercase tracking-widest leading-none mb-1">Platform Integrity</div>
                 <div className={cn("text-[10px] font-black uppercase tracking-widest italic", healthColor)}>{stats.systemHealth} Nodes Operational</div>
              </div>
              <div className="w-px h-8 bg-white/5" />
              <div className="flex -space-x-3">
                 {[1,2,3,4].map(i => (
                    <div key={i} className="w-8 h-8 rounded-full bg-zinc-800 border-2 border-black flex items-center justify-center overflow-hidden">
                       <Users size={14} className="text-gray-600" />
                    </div>
                 ))}
              </div>
           </div>
        </div>
      </div>

      {/* KPI Grid  -  Live Supabase Counts */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { id: "users",    label: "Total Users",       value: stats.totalUsers,           icon: Users,       color: "text-white",        bg: "bg-white/5" },
          { id: "leads",    label: "B2B Talent Roster", value: stats.totalLeads,           icon: Target,      color: "text-cyan-400",     bg: "bg-cyan-500/5" },
          { id: "subs",     label: "Active Licences",   value: stats.activeSubscriptions,  icon: Zap,         color: "text-purple-400",   bg: "bg-purple-500/5" },
          { id: "pay",      label: "Escrows Pending",   value: stats.pendingPayments,      icon: CreditCard,  color: stats.pendingPayments > 0 ? "text-amber-400" : "text-gray-600", bg: stats.pendingPayments > 0 ? "bg-amber-500/5" : "bg-white/5" },
          { id: "web",      label: "B2B Briefings",     value: stats.upcomingWebinars,     icon: Video,       color: "text-emerald-400",  bg: "bg-emerald-500/5" },
          { id: "reviews",  label: "Model Audit Queue", value: stats.pendingReviews,       icon: Star,        color: stats.pendingReviews > 0 ? "text-red-400" : "text-gray-600", bg: stats.pendingReviews > 0 ? "bg-red-500/5" : "bg-white/5" },
        ].map(s => (
          <div key={s.id} className={cn("p-6 rounded-[28px] border border-white/5 bg-[var(--raised)] backdrop-blur-xl group hover:border-white/10 transition-all", s.bg)}>
            <s.icon className={cn("w-5 h-5 mb-4 opacity-50 group-hover:opacity-100 transition-opacity", s.color)} />
            <div className={cn("text-3xl font-black tabular-nums tracking-tighter italic", s.color)}>
              {loading ? " - " : s.value.toLocaleString()}
            </div>
            <div className="text-[9px] font-black uppercase tracking-widest text-gray-700 mt-2 group-hover:text-gray-500 transition-colors">{s.label}</div>
          </div>
        ))}
      </div>

      {/* System Health + Regional Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Regional Performance */}
        <div className="lg:col-span-2 bg-[var(--raised)] border border-white/5 p-10 rounded-[48px] shadow-2xl">
          <div className="flex items-center justify-between mb-10">
            <h3 className="text-xl font-black text-white uppercase tracking-tighter">Regional Performance</h3>
            <Globe className="w-5 h-5 text-gray-600" />
          </div>
          <div className="space-y-6">
            {regionalStats.length > 0 ? regionalStats.map(r => (
              <div key={r.id}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-black text-gray-300 uppercase tracking-wider">{r.region}</span>
                  <span className="text-[11px] font-black uppercase tracking-wider" style={{ color: r.color }}>{r.perf}%</span>
                </div>
                <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-1000"
                    style={{ width: `${r.perf}%`, backgroundColor: r.color }}
                  />
                </div>
              </div>
            )) : (
               <div className="py-10 text-center text-[10px] uppercase font-black tracking-widest text-white/10 italic">Awaiting Regional Data Synchronization...</div>
            )}
          </div>
        </div>

        {/* Top Agents Leaderboard */}
        <div className="bg-[var(--raised)] border border-white/5 p-10 rounded-[48px] shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:opacity-10 transition-all">
            <Trophy className="w-24 h-24 text-amber-500" />
          </div>
          <div className="flex items-center justify-between mb-10">
            <h3 className="text-xl font-black text-white uppercase tracking-tighter italic">Top <span className="text-emerald-500">Performers</span></h3>
            <Star className="w-5 h-5 text-amber-500 animate-pulse" />
          </div>
          
          <div className="space-y-6">
             {topAgents.length > 0 ? (
               topAgents.map((agent, i) => (
                  <div key={agent.name} className="flex items-center justify-between p-4 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 transition-all">
                     <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-500 border border-amber-500/20 font-black text-[10px] italic">0{i+1}</div>
                        <div>
                           <div className="text-[10px] font-black text-white uppercase tracking-wider">{agent.name}</div>
                           <div className="text-[8px] font-bold text-gray-500 uppercase tracking-widest leading-none">Senior Growth Agent</div>
                        </div>
                     </div>
                     <div className="text-right">
                        <div className="text-[11px] font-black text-emerald-500 italic tabular-nums">${agent.revenue.toLocaleString()}</div>
                        <div className="text-[8px] font-bold text-[#58F2B6] uppercase tracking-widest">Performance Sync</div>
                     </div>
                  </div>
                ))
             ) : (
                <div className="py-20 text-center text-[10px] uppercase font-black tracking-widest text-white/10 italic">Personnel Audit in Progress...</div>
             )}
          </div>
          
          <button className="w-full mt-10 py-4 bg-white/5 border border-white/10 rounded-xl text-[9px] font-black text-gray-500 uppercase tracking-widest hover:text-white transition-all">
             Full Personnel Audit
          </button>
        </div>

        {/* System Health */}
        <div className="bg-[var(--raised)] border border-white/5 p-10 rounded-[48px] shadow-2xl space-y-6">
          <h3 className="text-xl font-black text-white uppercase tracking-tighter">System Health</h3>

          <div className={cn("p-6 rounded-3xl border", healthBg)}>
            <div className={cn("flex items-center gap-3 mb-3", healthColor)}>
              <Activity className="w-5 h-5" />
              <span className="text-[10px] font-black uppercase tracking-widest">Platform Status</span>
            </div>
            <div className={cn("text-2xl font-black uppercase tracking-tight", healthColor)}>
              {stats.systemHealth}
            </div>
            <div className="text-[9px] font-black text-gray-600 uppercase tracking-widest mt-2">
              <Clock className="inline w-3 h-3 mr-1" />
              {lastSync ? lastSync.toLocaleTimeString() : " - "}
            </div>
          </div>

          {stats.pendingPayments > 0 && (
            <div className="p-6 rounded-3xl bg-amber-500/5 border border-amber-500/20">
              <div className="flex items-center gap-3 text-amber-400 mb-2">
                <ShieldAlert className="w-5 h-5" />
                <span className="text-[10px] font-black uppercase tracking-widest">Action Required</span>
              </div>
              <div className="text-lg font-black text-white uppercase tracking-tight">
                {stats.pendingPayments} Pending Payment{stats.pendingPayments > 1 ? "s" : ""}
              </div>
              <div className="text-[9px] font-black text-gray-600 uppercase tracking-widest mt-1">
                Review & fulfill in Payments tab
              </div>
            </div>
          )}


        </div>
      </div>

      {/* Quick Action Flags */}
      {(stats.pendingPayments > 0 || stats.pendingReviews > 0) && (
        <div className="p-6 bg-black border border-amber-500/20 rounded-3xl">
          <div className="text-[9px] font-black text-amber-400 uppercase tracking-widest mb-4 flex items-center gap-2">
            <ShieldAlert className="w-3.5 h-3.5" />
            Action Queue
          </div>
          <div className="flex flex-wrap gap-3">
            {stats.pendingPayments > 0 && (
              <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">
                  {stats.pendingPayments} payment proof{stats.pendingPayments > 1 ? "s" : ""} waiting
                </span>
              </div>
            )}
            {stats.pendingReviews > 0 && (
              <div className="flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-xl">
                <Star className="w-3.5 h-3.5 text-red-400" />
                <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">
                  {stats.pendingReviews} review{stats.pendingReviews > 1 ? "s" : ""} pending moderation
                </span>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Master Command Center Widget */}
      <div className="bg-[var(--raised)] border border-white/5 p-8 rounded-[48px] shadow-2xl relative overflow-hidden group">
        <div className="absolute top-0 right-0 p-8 opacity-[0.02] pointer-events-none">
          <Zap className="w-48 h-48 text-emerald-500" />
        </div>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h3 className="text-xl font-black text-white uppercase tracking-tighter italic">
              Master Command <span className="text-emerald-500">Control Room</span>
            </h3>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest font-black mt-1">
              Zero-Code Live Dashboard remote configurations
            </p>
          </div>
          <span className="flex items-center gap-2 px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-full text-[9px] font-black uppercase text-emerald-400 tracking-wider">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_#00A3FF]" />
            Postgres Realtime Link Active
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            {
              key: "urgency_banner_active",
              label: "Urgency Banner",
              desc: "Top countdown promo banner bar.",
              icon: Clock,
              color: "text-amber-500",
              bg: "bg-amber-500/5",
              border: "border-amber-500/20"
            },
            {
              key: "market_ticker_active",
              label: "Live Market Ticker",
              desc: "Dynamic streaming indices banner.",
              icon: Activity,
              color: "text-cyan-500",
              bg: "bg-cyan-500/5",
              border: "border-cyan-500/20"
            },
            {
              key: "institutional_reviews_live",
              label: "Social Proof Desk",
              desc: "Synchronized reviews & feedback.",
              icon: Star,
              color: "text-purple-500",
              bg: "bg-purple-500/5",
              border: "border-purple-500/20"
            },
            {
              key: "show_retail_brokers",
              label: "Retail Brokers",
              desc: "Toggle Dhan, Zerodha, IBKR, Refinitiv.",
              icon: Globe,
              color: "text-emerald-500",
              bg: "bg-emerald-500/5",
              border: "border-emerald-500/20"
            },
            {
              key: "webinar_pitch_mode",
              label: "Webinar Pitch Mode",
              desc: "Toggle holding page vs real workspace.",
              icon: Video,
              color: "text-blue-500",
              bg: "bg-blue-500/5",
              border: "border-blue-500/20"
            },
            {
              key: "maintenance_mode",
              label: "Maintenance Mode",
              desc: "Locks public pages, redirects users.",
              icon: ShieldAlert,
              color: "text-red-500",
              bg: "bg-red-500/5",
              border: "border-red-500/20",
              danger: true
            }
          ].map((item) => {
            const isFlagOn = !!localFlags[item.key];
            const isUpdating = updatingFlag === item.key;
            const Icon = item.icon;

            return (
              <div
                key={item.key}
                className={cn(
                  "p-6 rounded-[28px] border bg-white/[0.01] flex flex-col justify-between transition-all duration-300 relative group/card",
                  isFlagOn 
                    ? cn("border-white/10 bg-white/[0.03]", item.danger && "border-red-500/30 bg-red-500/[0.02]") 
                    : "border-white/5 opacity-50 hover:opacity-85 hover:border-white/10"
                )}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className={cn("p-3 rounded-2xl bg-white/5", isFlagOn && item.bg)}>
                      <Icon className={cn("w-4 h-4", isFlagOn ? item.color : "text-gray-600")} />
                    </div>
                    {isFlagOn && (
                      <span className={cn(
                        "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded border",
                        item.danger ? "text-red-400 bg-red-400/10 border-red-400/20" : "text-emerald-400 bg-emerald-400/10 border-emerald-400/20"
                      )}>
                        Active
                      </span>
                    )}
                  </div>
                  <h4 className="text-xs font-black text-white uppercase tracking-wider mb-1">{item.label}</h4>
                  <p className="text-[10px] text-gray-500 leading-normal">{item.desc}</p>
                </div>

                <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between">
                  <span className="text-[9px] font-black tracking-widest text-gray-600 font-mono uppercase">{item.key}</span>
                  <button
                    onClick={() => handleToggle(item.key)}
                    disabled={isUpdating}
                    className="focus:outline-none"
                    aria-label={`Toggle ${item.label}`}
                  >
                    {isUpdating ? (
                      <RefreshCw className="w-6 h-6 text-gray-400 animate-spin" />
                    ) : isFlagOn ? (
                      <ToggleRight className={cn("w-7 h-7 cursor-pointer transition-colors", item.danger ? "text-red-500" : "text-emerald-500")} />
                    ) : (
                      <ToggleLeft className="w-7 h-7 text-gray-700 cursor-pointer" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sovereign Customizer & Sponsorship Console */}
      <div className="bg-[var(--raised)] border border-white/5 p-8 rounded-[48px] shadow-2xl relative overflow-hidden mt-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h3 className="text-xl font-black text-white uppercase tracking-tighter italic">
              Sovereign Web Customizer <span className="text-[#00A3FF]">&amp; Content Desk</span>
            </h3>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest font-black mt-1">
              Link ECN Brokers, customize webinar events, publish macro articles, and configure sponsor nodes
            </p>
          </div>
          <button
            onClick={() => setRefreshKey(prev => prev + 1)}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-gray-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync Dashboard
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="flex flex-wrap gap-2 border-b border-white/5 pb-4 mb-6">
          {[
            { id: "partners", label: "Home Partners" },
            { id: "brokers", label: "Master Broker Registry" },
            { id: "webinar_sponsors", label: "Webinar Sponsors" },
            { id: "blog_allocator", label: "Blog Allocator" },
            { id: "webinar_scheduler", label: "Webinar Scheduler" },
            { id: "blog_manager", label: "Blog Publisher" },
            { id: "telemetry", label: "Telemetry & Webhooks" }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setCustomizerTab(tab.id as any)}
              className={cn(
                "px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border",
                customizerTab === tab.id
                  ? "bg-[#00A3FF]/10 text-[#00A3FF] border-[#00A3FF]/20"
                  : "text-gray-500 hover:text-white bg-white/[0.02] border-transparent"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Customizer Sub-content */}
        <div className="space-y-6">
          {customizerTab === "partners" && <PartnerManager key={refreshKey} />}
          {customizerTab === "brokers" && <BrokerRegistry key={refreshKey} />}
          {customizerTab === "webinar_sponsors" && <WebinarSponsorsManager key={refreshKey} />}
          {customizerTab === "blog_allocator" && <BlogSponsorAllocator key={refreshKey} />}
          {customizerTab === "webinar_scheduler" && <WebinarScheduler key={refreshKey} />}
          {customizerTab === "blog_manager" && <BlogPublisher key={refreshKey} />}
          {customizerTab === "telemetry" && <TelemetryMonitor key={refreshKey} />}
        </div>
      </div>

    </div>
  );
};
