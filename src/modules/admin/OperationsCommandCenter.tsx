import React, { useState, useEffect, useMemo } from "react";
import {
  Activity, ShieldAlert, CheckCircle2, XCircle, AlertTriangle, Radio,
  Eye, Layers, FileText, Send, Database, Cpu, Clock, Lock, RefreshCw,
  DollarSign, Filter, Search, ChevronRight, Terminal, ExternalLink,
  Info, Sparkles, MessageSquare, AlertCircle, Ban, Play, UserCheck
} from "lucide-react";
import { cn } from "@/utils/cn";
import { supabase } from "@/lib/supabase";

type NavSection =
  | "OVERVIEW"
  | "SOURCE_HEALTH"
  | "EVENTS"
  | "INTELLIGENCE"
  | "EDITORIAL"
  | "DISTRIBUTION"
  | "APPROVALS"
  | "KILL_SWITCH"
  | "ALERTS"
  | "COST_USAGE"
  | "HEALTH"
  | "AUDIT";

export const OperationsCommandCenter: React.FC = () => {
  const [activeSection, setActiveSection] = useState<NavSection>("OVERVIEW");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Core Data States
  const [overview, setOverview] = useState<any>(null);
  const [sources, setSources] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [distributionCandidates, setDistributionCandidates] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [costUsage, setCostUsage] = useState<any>(null);
  const [systemHealth, setSystemHealth] = useState<any>(null);
  const [auditLog, setAuditLog] = useState<any[]>([]);

  // Selection / Detail Inspector
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [lineageDetail, setLineageDetail] = useState<any>(null);
  const [lineageLoading, setLineageLoading] = useState(false);

  // Approval Action Modal
  const [actionModal, setActionModal] = useState<{
    isOpen: boolean;
    approvalId: string | null;
    candidateHeadline?: string;
    action: "APPROVE" | "REJECT" | "REQUEST_CHANGES" | null;
  }>({ isOpen: false, approvalId: null, action: null });
  const [reviewReason, setReviewReason] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [submittingAction, setSubmittingAction] = useState(false);

  // Kill Switch Confirmation Modal
  const [killSwitchModal, setKillSwitchModal] = useState<{
    isOpen: boolean;
    targetActive: boolean;
  }>({ isOpen: false, targetActive: true });
  const [killSwitchReason, setKillSwitchReason] = useState("");

  // Filters
  const [eventSearch, setEventSearch] = useState("");
  const [selectedCurrency, setSelectedCurrency] = useState<string>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

  // Fetch all primary operational telemetry
  const fetchOperationsData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    setError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      // Parallel fetch across internal control plane endpoints
      const [
        overviewRes,
        sourcesRes,
        eventsRes,
        distRes,
        approvalsRes,
        alertsRes,
        costRes,
        healthRes,
        auditRes
      ] = await Promise.all([
        fetch("/api/ops/overview", { headers }),
        fetch("/api/ops/sources", { headers }),
        fetch("/api/ops/events", { headers }),
        fetch("/api/ops/distribution", { headers }),
        fetch("/api/ops/approvals", { headers }),
        fetch("/api/ops/alerts", { headers }),
        fetch("/api/ops/cost", { headers }),
        fetch("/api/ops/health", { headers }),
        fetch("/api/ops/audit", { headers })
      ]);

      if (overviewRes.ok) setOverview(await overviewRes.json());
      if (sourcesRes.ok) setSources(await sourcesRes.json());
      if (eventsRes.ok) setEvents(await eventsRes.json());
      if (distRes.ok) setDistributionCandidates(await distRes.json());
      if (approvalsRes.ok) setApprovals(await approvalsRes.json());
      if (alertsRes.ok) setAlerts(await alertsRes.json());
      if (costRes.ok) setCostUsage(await costRes.json());
      if (healthRes.ok) setSystemHealth(await healthRes.json());
      if (auditRes.ok) setAuditLog(await auditRes.json());
    } catch (err: any) {
      console.error("[OperationsCommandCenter] Telemetry retrieval failed:", err);
      setError(err.message || "Failed to contact operations control plane.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOperationsData();
    const interval = setInterval(() => {
      fetchOperationsData();
    }, 20000); // 20s background sync
    return () => clearInterval(interval);
  }, []);

  // Fetch full lineage when an event is selected
  const inspectEventLineage = async (eventId: string) => {
    setSelectedEventId(eventId);
    setLineageLoading(true);
    try {
      const res = await fetch(`/api/ops/events/${eventId}/lineage`);
      if (res.ok) {
        setLineageDetail(await res.json());
      }
    } catch (err) {
      console.error("[OperationsCommandCenter] Lineage fetch error:", err);
    } finally {
      setLineageLoading(false);
    }
  };

  // Trigger manual shadow pipeline simulation
  const handleTriggerPipeline = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/ops/pipeline/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({})
      });
      if (res.ok) {
        await fetchOperationsData(true);
      }
    } catch (err) {
      console.error("Pipeline trigger error:", err);
    } finally {
      setRefreshing(false);
    }
  };

  // Submit human approval review
  const handleExecuteReview = async () => {
    if (!actionModal.approvalId || !actionModal.action) return;
    if (actionModal.action === "REJECT" && !reviewReason.trim()) {
      alert("A formal rejection reason is mandatory.");
      return;
    }

    setSubmittingAction(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`/api/ops/approvals/${actionModal.approvalId}/review`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": session?.access_token ? `Bearer ${session.access_token}` : "",
          "x-operator-role": "EDITOR" // Default editor role
        },
        body: JSON.stringify({
          action: actionModal.action,
          review_reason: reviewReason,
          review_notes: reviewNotes,
          reviewer_id: session?.user?.id || "admin_operator"
        })
      });

      if (res.ok) {
        setActionModal({ isOpen: false, approvalId: null, action: null });
        setReviewReason("");
        setReviewNotes("");
        await fetchOperationsData(true);
        if (selectedEventId) {
          inspectEventLineage(selectedEventId);
        }
      } else {
        const data = await res.json();
        alert(data.error || data.message || "Failed to execute review action.");
      }
    } catch (err: any) {
      alert(err.message || "Network error while submitting approval.");
    } finally {
      setSubmittingAction(false);
    }
  };

  // Execute emergency kill switch toggle
  const handleExecuteKillSwitch = async () => {
    if (!killSwitchReason.trim()) {
      alert("An explicit operational reason is mandatory for emergency controls.");
      return;
    }

    setSubmittingAction(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch("/api/ops/emergency/kill-switch", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": session?.access_token ? `Bearer ${session.access_token}` : "",
          "x-operator-role": "ADMIN"
        },
        body: JSON.stringify({
          active: killSwitchModal.targetActive,
          reason: killSwitchReason
        })
      });

      if (res.ok) {
        setKillSwitchModal({ isOpen: false, targetActive: true });
        setKillSwitchReason("");
        await fetchOperationsData(true);
      } else {
        const data = await res.json();
        alert(data.error || "Failed to update Kill Switch.");
      }
    } catch (err: any) {
      alert(err.message || "Network error during emergency kill switch toggle.");
    } finally {
      setSubmittingAction(false);
    }
  };

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      const matchSearch = !eventSearch || e.headline.toLowerCase().includes(eventSearch.toLowerCase()) || e.event_key.toLowerCase().includes(eventSearch.toLowerCase());
      const matchCurr = selectedCurrency === "ALL" || (e.currencies && e.currencies.includes(selectedCurrency)) || e.currency === selectedCurrency;
      const matchCat = selectedCategory === "ALL" || e.category === selectedCategory;
      return matchSearch && matchCurr && matchCat;
    });
  }, [events, eventSearch, selectedCurrency, selectedCategory]);

  return (
    <div className="space-y-6 text-zinc-100 font-sans">
      {/* 1. Header Ribbon & Safety Status */}
      <div className="relative overflow-hidden rounded-2xl bg-zinc-950/80 border border-white/10 p-5 shadow-2xl backdrop-blur-xl">
        <div className="absolute top-0 right-0 w-96 h-32 bg-cyan-500/5 blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
              <Terminal className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black uppercase tracking-tight text-white font-serif">
                  iFXTrades Operations Command Desk
                </h1>
                <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  PHASE 9
                </span>
              </div>
              <p className="text-xs text-zinc-400 font-mono">
                Institutional observability, pipeline governance, and human review gate.
              </p>
            </div>
          </div>

          {/* Safety Status Indicators */}
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
            {/* Global Kill Switch Pill */}
            <div className={cn(
              "px-3 py-1.5 rounded-xl border flex items-center gap-2 shadow-inner",
              overview?.global_kill_switch_active
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-red-500/10 border-red-500/30 text-red-400"
            )}>
              <span className={cn("w-2 h-2 rounded-full", overview?.global_kill_switch_active ? "bg-emerald-500 animate-pulse" : "bg-red-500")} />
              <span className="font-bold">KILL SWITCH: {overview?.global_kill_switch_active ? "ARMED (SAFE)" : "DISARMED"}</span>
            </div>

            {/* Shadow Mode Pill */}
            <div className="px-3 py-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-400 flex items-center gap-2 shadow-inner">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span className="font-bold">MODE: SHADOW-ONLY</span>
            </div>

            {/* Future Live Gate Locked Pill */}
            <div className="px-3 py-1.5 rounded-xl border border-zinc-700/60 bg-zinc-900/80 text-zinc-400 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-bold">LIVE GATE: LOCKED 🔒</span>
            </div>

            {/* Refresh Button */}
            <button
              onClick={() => fetchOperationsData(true)}
              disabled={refreshing}
              className="px-3 py-1.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
              <span>SYNC</span>
            </button>
          </div>
        </div>

        {/* Pipeline Stage Visualizer */}
        <div className="mt-5 pt-4 border-t border-white/5 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2 font-mono text-[10px]">
          {[
            { id: "SOURCES", label: "1. Sources", status: "HEALTHY", count: sources.length },
            { id: "EVENTS", label: "2. Events", status: "HEALTHY", count: events.length },
            { id: "AI", label: "3. AI Intelligence", status: "HEALTHY", count: overview?.ai_analyses_generated || 0 },
            { id: "EDITORIAL", label: "4. Editorial", status: "HEALTHY", count: overview?.editorial_objects_ready || 0 },
            { id: "WEBSITE", label: "5. Website Adapter", status: "HEALTHY", count: "LIVE" },
            { id: "TELEGRAM", label: "6. Telegram Shadow", status: "SHADOW", count: overview?.telegram_shadow_candidates || 0 },
            { id: "WHATSAPP", label: "7. WhatsApp Shadow", status: "SHADOW", count: overview?.whatsapp_shadow_candidates || 0 },
            { id: "HUMAN_GATE", label: "8. Human Approval", status: "GATE", count: approvals.filter(a => a.review_status === "PENDING").length, highlight: true }
          ].map((stage) => (
            <div
              key={stage.id}
              className={cn(
                "p-2 rounded-lg border text-center transition-all",
                stage.highlight && stage.count > 0
                  ? "border-amber-500/50 bg-amber-500/10 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]"
                  : "border-white/5 bg-black/40 text-zinc-400"
              )}
            >
              <div className="text-[9px] uppercase tracking-wider text-zinc-500">{stage.label}</div>
              <div className="font-bold text-white text-xs mt-0.5">{stage.count}</div>
              <div className="text-[8px] text-cyan-400 font-semibold mt-0.5">{stage.status}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Navigation Tabs */}
      <div className="flex overflow-x-auto pb-2 scrollbar-none gap-2 border-b border-white/10">
        {[
          { id: "OVERVIEW", label: "Overview", icon: Activity },
          { id: "SOURCE_HEALTH", label: "Source Health", icon: Radio },
          { id: "EVENTS", label: "Events & Lineage", icon: Layers },
          { id: "DISTRIBUTION", label: "Shadow Distribution", icon: Send },
          { id: "APPROVALS", label: `Approval Queue (${approvals.filter(a => a.review_status === 'PENDING').length})`, icon: UserCheck, alert: approvals.filter(a => a.review_status === 'PENDING').length > 0 },
          { id: "KILL_SWITCH", label: "Safety & Kill Switch", icon: ShieldAlert },
          { id: "COST_USAGE", label: "Cost & Usage", icon: DollarSign },
          { id: "HEALTH", label: "Subsystem Scorecard", icon: Cpu },
          { id: "ALERTS", label: `Alerts (${alerts.filter(a => !a.acknowledged).length})`, icon: AlertTriangle },
          { id: "AUDIT", label: "Audit Stream", icon: Clock }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveSection(tab.id as NavSection)}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer",
                isActive
                  ? "bg-cyan-500/15 text-cyan-400 border border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.15)]"
                  : "text-zinc-400 hover:text-white hover:bg-white/5 border border-transparent"
              )}
            >
              <Icon className={cn("w-4 h-4", isActive ? "text-cyan-400" : "text-zinc-500")} />
              <span>{tab.label}</span>
              {tab.alert && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* 3. Section Content Renderer */}

      {/* SECTION: OVERVIEW */}
      {activeSection === "OVERVIEW" && (
        <div className="space-y-6">
          {/* Top Key Metrics Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono">
            {[
              { label: "Healthy Sources", value: `${overview?.sources_healthy || 0} / ${(overview?.sources_healthy || 0) + (overview?.sources_degraded || 0)}`, icon: Radio, color: "text-emerald-400", border: "border-emerald-500/20" },
              { label: "High Impact Events", value: overview?.high_impact_events || 0, icon: AlertCircle, color: "text-amber-400", border: "border-amber-500/20" },
              { label: "Shadow Messages Simulated", value: (overview?.telegram_shadow_candidates || 0) + (overview?.whatsapp_shadow_candidates || 0), icon: Send, color: "text-blue-400", border: "border-blue-500/20" },
              { label: "Pending Approvals", value: overview?.pending_approvals || 0, icon: UserCheck, color: overview?.pending_approvals > 0 ? "text-amber-400" : "text-zinc-400", border: overview?.pending_approvals > 0 ? "border-amber-500/40 bg-amber-500/5" : "border-white/10" }
            ].map((card, i) => {
              const Icon = card.icon;
              return (
                <div key={i} className={cn("p-4 rounded-xl border bg-zinc-950/60 backdrop-blur-md", card.border)}>
                  <div className="flex items-center justify-between text-zinc-500 text-[10px] uppercase font-bold tracking-widest">
                    <span>{card.label}</span>
                    <Icon className={cn("w-4 h-4", card.color)} />
                  </div>
                  <div className={cn("text-2xl font-black mt-2 font-mono", card.color)}>
                    {card.value}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Subsystem Health Scorecard Grid */}
          <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60 backdrop-blur-xl">
            <h3 className="text-sm font-bold uppercase tracking-wider font-mono text-zinc-300 mb-4 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span>Institutional Subsystem Scorecard</span>
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3 font-mono text-xs">
              {[
                { name: "Data Health", state: overview?.scorecard?.data_health || "HEALTHY" },
                { name: "Intelligence Health", state: overview?.scorecard?.intelligence_health || "HEALTHY" },
                { name: "Editorial Health", state: overview?.scorecard?.editorial_health || "HEALTHY" },
                { name: "Website Health", state: overview?.scorecard?.website_health || "HEALTHY" },
                { name: "Distribution Health", state: overview?.scorecard?.distribution_health || "HEALTHY" },
                { name: "Security Health", state: overview?.scorecard?.security_health || "HEALTHY" }
              ].map((sc, i) => (
                <div key={i} className="p-3 rounded-xl border border-white/5 bg-black/40 text-center">
                  <div className="text-[10px] text-zinc-500 uppercase">{sc.name}</div>
                  <div className={cn(
                    "font-bold text-xs mt-1 inline-flex items-center gap-1",
                    sc.state === "HEALTHY" ? "text-emerald-400" : sc.state === "DEGRADED" ? "text-amber-400" : "text-red-400"
                  )}>
                    <span className={cn("w-1.5 h-1.5 rounded-full", sc.state === "HEALTHY" ? "bg-emerald-500" : "bg-amber-500")} />
                    {sc.state}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Actions Bar */}
          <div className="p-4 rounded-xl border border-cyan-500/30 bg-cyan-500/5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-cyan-400 shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-white font-mono">Operations Pipeline Runner: </span>
                <span className="text-zinc-400 font-mono">Trigger an on-demand shadow simulation across all verified canonical events.</span>
              </div>
            </div>
            <button
              onClick={handleTriggerPipeline}
              disabled={refreshing}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-mono font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Simulate Pipeline Ingestion</span>
            </button>
          </div>
        </div>
      )}

      {/* SECTION: SOURCE HEALTH */}
      {activeSection === "SOURCE_HEALTH" && (
        <div className="space-y-4 font-mono">
          <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60 overflow-x-auto">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300 mb-4 flex items-center gap-2">
              <Radio className="w-4 h-4 text-cyan-400" />
              <span>Registered Ingestion Feeds & Circuit Breakers</span>
            </h3>

            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[10px] text-zinc-500 uppercase tracking-widest">
                  <th className="pb-3">Source Name</th>
                  <th className="pb-3">Tier</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Latency</th>
                  <th className="pb-3">Last Ingest</th>
                  <th className="pb-3">Circuit Breaker</th>
                  <th className="pb-3">Failures</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {sources.map((src) => (
                  <tr key={src.source_id} className="hover:bg-white/[0.02]">
                    <td className="py-3 font-bold text-white flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                      {src.name}
                    </td>
                    <td className="py-3 text-zinc-400">Tier-{src.tier}</td>
                    <td className="py-3">
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[10px] font-bold border",
                        src.state === "HEALTHY" ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" : "bg-red-500/10 border-red-500/30 text-red-400"
                      )}>
                        {src.state}
                      </span>
                    </td>
                    <td className="py-3 text-zinc-300">{src.latency_ms}ms</td>
                    <td className="py-3 text-zinc-500 text-[11px]">{new Date(src.last_successful_fetch).toLocaleTimeString()}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-zinc-800 text-zinc-300 border border-white/10">
                        {src.circuit_breaker}
                      </span>
                    </td>
                    <td className="py-3 text-zinc-400">{src.consecutive_failures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: EVENTS & LINEAGE */}
      {activeSection === "EVENTS" && (
        <div className="space-y-4 font-mono">
          {/* Filters Bar */}
          <div className="p-4 rounded-xl border border-white/10 bg-zinc-950/60 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search canonical events by headline or event_key..."
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-cyan-500/50 font-mono"
              />
            </div>
            <div className="flex items-center gap-2">
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-zinc-300 outline-none"
              >
                <option value="ALL">Currency: ALL</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-zinc-300 outline-none"
              >
                <option value="ALL">Category: ALL</option>
                <option value="macro">Macroeconomic</option>
                <option value="central_bank">Central Bank</option>
              </select>
            </div>
          </div>

          {/* Events Table */}
          <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[10px] text-zinc-500 uppercase tracking-widest">
                  <th className="pb-3">Event Headline</th>
                  <th className="pb-3">Type</th>
                  <th className="pb-3">FX Asset</th>
                  <th className="pb-3">Impact</th>
                  <th className="pb-3">AI Intel</th>
                  <th className="pb-3">Editorial</th>
                  <th className="pb-3">Distribution</th>
                  <th className="pb-3 text-right">Lineage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredEvents.map((ev) => (
                  <tr key={ev.event_id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3 max-w-sm">
                      <div className="font-bold text-white truncate">{ev.headline}</div>
                      <div className="text-[10px] text-zinc-500 font-mono">{ev.event_key}</div>
                    </td>
                    <td className="py-3 text-zinc-400 capitalize">{ev.category}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                        {ev.currency || "USD"}
                      </span>
                    </td>
                    <td className="py-3">
                      <span className={cn(
                        "px-2 py-0.5 rounded text-[10px] font-bold",
                        ev.impact_score >= 8.5 ? "bg-red-500/20 text-red-400 border border-red-500/40" : "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                      )}>
                        {ev.impact_score.toFixed(1)} / 10.0
                      </span>
                    </td>
                    <td className="py-3 text-zinc-400">{ev.intelligence_status}</td>
                    <td className="py-3 text-zinc-400">{ev.editorial_status}</td>
                    <td className="py-3">
                      <span className="px-2 py-0.5 rounded text-[10px] bg-blue-500/10 text-blue-400 border border-blue-500/30">
                        {ev.distribution_status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => inspectEventLineage(ev.event_id)}
                        className="px-2.5 py-1 rounded bg-white/5 hover:bg-cyan-500/20 text-zinc-300 hover:text-cyan-300 border border-white/10 hover:border-cyan-500/40 text-[10px] uppercase font-bold transition-all cursor-pointer"
                      >
                        Inspect Lineage →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Deep Lineage Inspector Drawer */}
          {selectedEventId && (
            <div className="p-6 rounded-2xl border border-cyan-500/40 bg-zinc-950 shadow-2xl relative animate-in fade-in duration-300">
              <button
                onClick={() => setSelectedEventId(null)}
                className="absolute top-4 right-4 text-zinc-500 hover:text-white text-xs cursor-pointer font-bold"
              >
                ✕ CLOSE
              </button>

              <div className="flex items-center gap-2 mb-4">
                <Layers className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white font-serif">
                  End-to-End Canonical Event Lineage Inspector
                </h3>
              </div>

              {lineageLoading ? (
                <div className="py-12 text-center text-zinc-500 text-xs flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Reconstructing cryptographic lineage tree...</span>
                </div>
              ) : lineageDetail ? (
                <div className="space-y-6">
                  {/* Headline & Core Identifiers */}
                  <div className="p-4 rounded-xl border border-white/10 bg-black/50">
                    <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Headline</div>
                    <div className="text-sm font-bold text-white mt-1">{lineageDetail.headline}</div>
                    <div className="mt-2 flex flex-wrap gap-4 text-[10px] text-zinc-400">
                      <div>EVENT ID: <span className="text-zinc-200">{lineageDetail.event_id}</span></div>
                      <div>CORRELATION ID: <span className="text-cyan-400">{lineageDetail.correlation_id}</span></div>
                      <div>IMPACT: <span className="text-amber-400 font-bold">{lineageDetail.impact_score.toFixed(1)}/10.0</span></div>
                    </div>
                  </div>

                  {/* Fact Inspector: Canonical Facts vs AI Interpretation */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* CANONICAL FACTS (STRICTLY SEGREGATED) */}
                    <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Canonical Facts (Source Ground Truth)
                        </span>
                        <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-500/40">
                          VERIFIED
                        </span>
                      </div>
                      <div className="space-y-2">
                        {lineageDetail.canonical_facts.map((fact: any, idx: number) => (
                          <div key={idx} className="p-2.5 rounded bg-black/40 border border-white/5 text-xs">
                            <div className="text-zinc-400 text-[10px] uppercase font-bold">{fact.metric}</div>
                            <div className="flex items-center gap-4 mt-1 font-mono text-white font-bold">
                              <div>Actual: <span className="text-emerald-400">{fact.actual}{fact.unit}</span></div>
                              <div>Forecast: <span className="text-zinc-400">{fact.forecast}{fact.unit}</span></div>
                              <div>Previous: <span className="text-zinc-500">{fact.previous}{fact.unit}</span></div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* AI INTERPRETATION & SCENARIOS */}
                    <div className="p-4 rounded-xl border border-purple-500/30 bg-purple-500/5">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                          <Cpu className="w-4 h-4" />
                          AI Intelligence Interpretation
                        </span>
                        <span className="text-[9px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded border border-purple-500/40">
                          PROJECTION
                        </span>
                      </div>
                      {lineageDetail.intelligence ? (
                        <div className="space-y-2 text-xs">
                          <p className="text-zinc-300 leading-relaxed font-sans">{lineageDetail.intelligence.thesis}</p>
                          <div className="pt-2 border-t border-purple-500/20">
                            <div className="text-[10px] text-purple-400 uppercase font-bold">Why it Matters:</div>
                            <p className="text-zinc-400 text-[11px] mt-0.5">{lineageDetail.intelligence.why_it_matters}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="text-zinc-500 text-xs italic">No AI intelligence generated for this event.</div>
                      )}
                    </div>
                  </div>

                  {/* Channel Variants & Previews */}
                  <div className="p-4 rounded-xl border border-blue-500/30 bg-blue-500/5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-blue-400 mb-3 flex items-center gap-2">
                      <Send className="w-4 h-4" />
                      <span>Shadow Distribution Candidates ({lineageDetail.shadow_candidates.length})</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {lineageDetail.shadow_candidates.map((cand: any) => (
                        <div key={cand.distribution_id} className="p-3 rounded-lg border border-white/10 bg-black/60 text-xs font-mono">
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-white uppercase">{cand.channel}</span>
                            <span className="px-2 py-0.5 rounded text-[9px] bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              SHADOW  -  NOT SENT
                            </span>
                          </div>
                          <div className="bg-zinc-950 p-2.5 rounded border border-white/5 text-[11px] text-zinc-300 whitespace-pre-wrap font-sans">
                            {cand.formatted_message}
                          </div>
                          <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-500">
                            <span>Target: {cand.audience.target_identifier}</span>
                            <span>{cand.character_count} chars</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* SECTION: SHADOW DISTRIBUTION */}
      {activeSection === "DISTRIBUTION" && (
        <div className="space-y-4 font-mono">
          <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60 overflow-x-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                <Send className="w-4 h-4 text-blue-400" />
                <span>Telegram & WhatsApp Shadow Distribution Queue</span>
              </h3>
              <span className="px-3 py-1 rounded text-xs bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                100% SIMULATED SHADOW MODE (ZERO NETWORK DISPATCH)
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {distributionCandidates.map((cand) => (
                <div key={cand.distribution_id} className="p-5 rounded-xl border border-white/10 bg-black/40 relative overflow-hidden flex flex-col justify-between">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-xl pointer-events-none" />

                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-bold border",
                          cand.channel === "TELEGRAM" ? "bg-cyan-500/15 border-cyan-500/30 text-cyan-300" : "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                        )}>
                          {cand.channel}
                        </span>
                        <span className="text-xs text-zinc-400 font-bold">{cand.audience.name}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[9px] bg-red-500/15 text-red-300 border border-red-500/30 font-bold">
                        {cand.shadow_label}
                      </span>
                    </div>

                    {/* Exact Outbound Message Representation */}
                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider mb-1 font-bold">
                      Exact Rendered Outbound Payload
                    </div>
                    <div className="p-3.5 rounded-lg border border-white/5 bg-zinc-950/80 text-xs text-zinc-200 font-sans leading-relaxed whitespace-pre-wrap">
                      {cand.formatted_text}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-white/5 flex flex-wrap items-center justify-between text-[10px] text-zinc-500 gap-2">
                    <div>TARGET: <span className="text-zinc-300">{cand.audience.target_identifier}</span></div>
                    <div>HASH: <span className="text-zinc-400">{cand.message_hash.substring(0, 12)}...</span></div>
                    <div>CHARS: <span className="text-zinc-300">{cand.character_count}</span></div>
                    <div>PRIORITY: <span className="text-amber-400 font-bold">{cand.priority}</span></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION: APPROVAL QUEUE */}
      {activeSection === "APPROVALS" && (
        <div className="space-y-4 font-mono">
          <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-amber-400" />
                <span>Human Review Gate Queue</span>
              </h3>
              <span className="text-xs text-zinc-500">
                Pending Reviews: {approvals.filter(a => a.review_status === 'PENDING').length}
              </span>
            </div>

            {approvals.length === 0 ? (
              <div className="py-12 text-center text-zinc-500 text-xs">
                No items currently awaiting human review.
              </div>
            ) : (
              <div className="space-y-4">
                {approvals.map((app) => (
                  <div
                    key={app.approval_id}
                    className={cn(
                      "p-5 rounded-xl border transition-all",
                      app.review_status === "PENDING"
                        ? "border-amber-500/40 bg-amber-500/[0.02]"
                        : app.review_status === "APPROVED"
                        ? "border-emerald-500/30 bg-emerald-500/[0.02]"
                        : "border-red-500/30 bg-red-500/[0.02]"
                    )}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold border",
                            app.review_status === "PENDING"
                              ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                              : app.review_status === "APPROVED"
                              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                              : "bg-red-500/20 text-red-300 border-red-500/40"
                          )}>
                            STATUS: {app.review_status}
                          </span>
                          <span className="text-xs text-zinc-400 font-bold">CHANNEL: {app.channel}</span>
                          <span className="text-[10px] text-zinc-500">AUDIENCE: {app.audience?.name}</span>
                        </div>
                        <div className="text-sm font-bold text-white mt-1">
                          Approval Request #{app.approval_id.slice(-8)}
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-1 flex gap-4">
                          <span>Correlation: {app.correlation_id}</span>
                          <span>Lineage Hash: {app.lineage_hash.substring(0, 12)}...</span>
                        </div>
                      </div>

                      {/* Review Actions */}
                      <div className="flex items-center gap-2">
                        {app.review_status === "PENDING" ? (
                          <>
                            <button
                              onClick={() => setActionModal({
                                isOpen: true,
                                approvalId: app.approval_id,
                                action: "APPROVE",
                                candidateHeadline: `Approval #${app.approval_id.slice(-8)} (${app.channel})`
                              })}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase cursor-pointer transition-all shadow-md"
                            >
                              Approve for Future Dispatch
                            </button>
                            <button
                              onClick={() => setActionModal({
                                isOpen: true,
                                approvalId: app.approval_id,
                                action: "REJECT",
                                candidateHeadline: `Approval #${app.approval_id.slice(-8)} (${app.channel})`
                              })}
                              className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white font-bold text-xs uppercase cursor-pointer transition-all"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => setActionModal({
                                isOpen: true,
                                approvalId: app.approval_id,
                                action: "REQUEST_CHANGES",
                                candidateHeadline: `Approval #${app.approval_id.slice(-8)} (${app.channel})`
                              })}
                              className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs uppercase cursor-pointer transition-all"
                            >
                              Request Changes
                            </button>
                          </>
                        ) : (
                          <div className="text-xs text-zinc-400 font-mono">
                            Reviewer: <span className="text-white font-bold">{app.reviewer_id || "System"}</span> | {new Date(app.updated_at).toLocaleTimeString()}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION: SAFETY & KILL SWITCH */}
      {activeSection === "KILL_SWITCH" && (
        <div className="space-y-4 font-mono">
          <div className="p-6 rounded-2xl border border-red-500/30 bg-zinc-950/80 shadow-2xl">
            <h3 className="text-base font-bold uppercase tracking-wider text-red-400 mb-2 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5" />
              <span>Emergency Controls & Absolute Publication Lock</span>
            </h3>
            <p className="text-xs text-zinc-400 mb-6 leading-relaxed">
              Global kill switch immediately halts all queue evaluations and provider simulations.
              Modifications require Level-1 Administrator clearance and immutable audit logging.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-white/10 bg-black/50">
                <div className="text-zinc-500 text-[10px] uppercase font-bold">Global Distribution Mode</div>
                <div className="text-lg font-bold text-blue-400 mt-1">SHADOW ONLY</div>
                <div className="text-[10px] text-zinc-500 mt-2">Zero live sending authorized in Phase 9.</div>
              </div>

              <div className="p-4 rounded-xl border border-white/10 bg-black/50">
                <div className="text-zinc-500 text-[10px] uppercase font-bold">Future Live Gate Control</div>
                <div className="text-lg font-bold text-zinc-500 mt-1 flex items-center gap-2">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>LOCKED (DISABLED)</span>
                </div>
                <div className="text-[10px] text-zinc-500 mt-2">Activation blocked by Phase 8 safety lock.</div>
              </div>

              <div className="p-4 rounded-xl border border-white/10 bg-black/50">
                <div className="text-zinc-500 text-[10px] uppercase font-bold">Active Kill Switch State</div>
                <div className={cn(
                  "text-lg font-bold mt-1",
                  overview?.global_kill_switch_active ? "text-emerald-400" : "text-red-400"
                )}>
                  {overview?.global_kill_switch_active ? "ARMED (PROTECTED)" : "DISARMED"}
                </div>
                <button
                  onClick={() => setKillSwitchModal({
                    isOpen: true,
                    targetActive: !overview?.global_kill_switch_active
                  })}
                  className="mt-3 w-full py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold uppercase transition-all cursor-pointer"
                >
                  {overview?.global_kill_switch_active ? "Disarm Kill Switch" : "ARM Emergency Kill Switch"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: COST & USAGE */}
      {activeSection === "COST_USAGE" && (
        <div className="space-y-4 font-mono">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* AI Usage */}
            <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60">
              <h3 className="text-sm font-bold uppercase tracking-wider text-purple-400 mb-4 flex items-center gap-2">
                <Cpu className="w-4 h-4" />
                <span>AI Provider Telemetry</span>
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-white/5">
                  <span className="text-zinc-400">Total Requests Processed:</span>
                  <span className="font-bold text-white">{costUsage?.ai_usage?.total_requests || 0}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-white/5">
                  <span className="text-zinc-400">Estimated AI Compute Cost:</span>
                  <span className="font-bold text-purple-400">${(costUsage?.ai_usage?.estimated_cost_usd || 0).toFixed(4)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-white/5">
                  <span className="text-zinc-400">Semantic Cache Hit Rate:</span>
                  <span className="font-bold text-emerald-400">{((costUsage?.ai_usage?.cache_hit_rate || 0) * 100).toFixed(1)}%</span>
                </div>
              </div>
            </div>

            {/* Distribution Simulated Cost */}
            <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <DollarSign className="w-4 h-4" />
                  <span>Distribution Cost Accounting</span>
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 font-bold border border-white/10">
                  {costUsage?.distribution_usage?.label || "ACCOUNTING ONLY"}
                </span>
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-white/5">
                  <span className="text-zinc-400">Actual Real-World Spend:</span>
                  <span className="font-bold text-emerald-400">$0.00 (Zero Cost Incurred)</span>
                </div>
                <div className="flex justify-between py-2 border-b border-white/5">
                  <span className="text-zinc-400">Simulated WhatsApp Cloud Budget:</span>
                  <span className="font-bold text-zinc-300">${(costUsage?.distribution_usage?.estimated_provider_cost_usd || 0).toFixed(4)}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-white/5">
                  <span className="text-zinc-400">Telegram Bot API Cost:</span>
                  <span className="font-bold text-zinc-300">$0.00 (Free Tier)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION: AUDIT STREAM */}
      {activeSection === "AUDIT" && (
        <div className="space-y-4 font-mono">
          <div className="p-5 rounded-2xl border border-white/10 bg-zinc-950/60 overflow-x-auto">
            <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300 mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              <span>Immutable Operations Audit Stream</span>
            </h3>

            {auditLog.length === 0 ? (
              <div className="py-8 text-center text-zinc-500 text-xs">
                No audit records logged yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] text-zinc-500 uppercase tracking-widest">
                    <th className="pb-3">Timestamp</th>
                    <th className="pb-3">Actor / Role</th>
                    <th className="pb-3">Action</th>
                    <th className="pb-3">Correlation ID</th>
                    <th className="pb-3">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {auditLog.map((entry) => (
                    <tr key={entry.audit_id} className="hover:bg-white/[0.02]">
                      <td className="py-3 text-zinc-400 text-[11px]">{new Date(entry.timestamp).toLocaleTimeString()}</td>
                      <td className="py-3 font-bold text-white">
                        {entry.actor_id} <span className="text-[10px] text-cyan-400 font-normal">({entry.actor_role})</span>
                      </td>
                      <td className="py-3 font-bold text-amber-400">{entry.action}</td>
                      <td className="py-3 text-zinc-400 text-[11px] font-mono">{entry.correlation_id}</td>
                      <td className="py-3 text-zinc-300 max-w-xs truncate">{entry.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 4. MODALS */}

      {/* Human Approval Modal */}
      {actionModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 font-mono">
          <div className="max-w-md w-full rounded-2xl border border-white/20 bg-zinc-950 p-6 shadow-2xl relative">
            <h3 className="text-base font-bold text-white mb-2">
              Confirm Action: {actionModal.action}
            </h3>
            <p className="text-xs text-zinc-400 mb-4 leading-relaxed font-sans">
              {actionModal.action === "APPROVE"
                ? "This marks the candidate as APPROVED for future dispatch. Under Phase 9, Telegram and WhatsApp remain strictly in SHADOW mode (Zero external sends)."
                : "Provide an explicit operator reason for this action. Rejections are immutably logged to the audit stream."}
            </p>

            <div className="space-y-3">
              {actionModal.action === "REJECT" && (
                <div>
                  <label className="text-[10px] text-zinc-400 uppercase font-bold">Mandatory Rejection Reason</label>
                  <input
                    type="text"
                    placeholder="e.g. Prohibited claim, invalid facts, or stale market context"
                    value={reviewReason}
                    onChange={(e) => setReviewReason(e.target.value)}
                    className="w-full mt-1 bg-black/60 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-red-500/50"
                  />
                </div>
              )}

              <div>
                <label className="text-[10px] text-zinc-400 uppercase font-bold">Operator Notes (Optional)</label>
                <textarea
                  rows={3}
                  placeholder="Additional context or notes for the audit trail..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="w-full mt-1 bg-black/60 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-cyan-500/50"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setActionModal({ isOpen: false, approvalId: null, action: null })}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteReview}
                disabled={submittingAction}
                className={cn(
                  "px-4 py-2 rounded-lg text-white text-xs font-bold cursor-pointer transition-all",
                  actionModal.action === "APPROVE" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"
                )}
              >
                {submittingAction ? "Processing..." : "Confirm Action"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Kill Switch Modal */}
      {killSwitchModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 font-mono">
          <div className="max-w-md w-full rounded-2xl border border-red-500/40 bg-zinc-950 p-6 shadow-2xl relative">
            <h3 className="text-base font-bold text-red-400 mb-2 flex items-center gap-2">
              <ShieldAlert className="w-5 h-5" />
              <span>Emergency Kill Switch Confirmation</span>
            </h3>
            <p className="text-xs text-zinc-300 mb-4 leading-relaxed font-sans">
              You are about to {killSwitchModal.targetActive ? "ARM" : "DISARM"} the Global Kill Switch.
              This action requires Level-1 Administrator clearance and an explicit justification.
            </p>

            <div>
              <label className="text-[10px] text-zinc-400 uppercase font-bold">Operational Justification (Mandatory)</label>
              <textarea
                rows={3}
                placeholder="State the technical reason for this emergency intervention..."
                value={killSwitchReason}
                onChange={(e) => setKillSwitchReason(e.target.value)}
                className="w-full mt-1 bg-black/60 border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-red-500/50 font-mono"
              />
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={() => setKillSwitchModal({ isOpen: false, targetActive: true })}
                className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteKillSwitch}
                disabled={submittingAction}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer"
              >
                {submittingAction ? "Executing..." : "Confirm Emergency Change"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
