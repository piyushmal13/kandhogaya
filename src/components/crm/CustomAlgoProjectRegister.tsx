import React, { useState, useEffect } from "react";
import {
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Clock,
  User,
  Calendar,
  DollarSign,
  ChevronRight,
  RefreshCw,
  Loader2,
  FileText,
  AlertCircle
} from "lucide-react";
import { CustomAlgoProjectDetailModal } from "./CustomAlgoProjectDetailModal";

interface ProjectRow {
  id: string;
  reference_id: string;
  name: string;
  email: string;
  platform: string;
  market: string;
  stage: string;
  owner_id?: string | null;
  owner?: { id: string; email: string; full_name?: string } | null;
  next_action?: string | null;
  due_date?: string | null;
  quote_amount?: number | null;
  quote_currency?: string | null;
  proposal_accepted: boolean;
  invoice_issued: boolean;
  payment_settled: boolean;
  version: number;
  created_at: string;
}

function getAdminAuthHeaders(): Record<string, string> {
  const adminKey = sessionStorage.getItem("ifx_admin_key") || "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (adminKey) {
    headers["x-admin-key"] = adminKey;
  }
  return headers;
}

const STAGE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  "Enquiry Received": { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/30" },
  "Rules Clarification": { bg: "bg-sky-500/10", text: "text-sky-400", border: "border-sky-500/30" },
  "Scope & Quote": { bg: "bg-purple-500/10", text: "text-purple-400", border: "border-purple-500/30" },
  "Build & Test": { bg: "bg-indigo-500/10", text: "text-indigo-400", border: "border-indigo-500/30" },
  "Handover": { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/30" },
  "Archive/Decline": { bg: "bg-slate-500/10", text: "text-slate-400", border: "border-slate-500/30" },
};

export const CustomAlgoProjectRegister: React.FC = () => {
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Selected for editing
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const fetchProjects = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (stageFilter && stageFilter !== "all") params.append("stage", stageFilter);
      if (unassignedOnly) params.append("unassigned", "true");
      if (overdueOnly) params.append("overdue", "true");
      if (searchQuery.trim()) params.append("q", searchQuery.trim());

      const res = await fetch(`/api/crm/algo-projects?${params.toString()}`, {
        headers: getAdminAuthHeaders()
      });

      if (!res.ok) throw new Error(`HTTP error ${res.status}: ${res.statusText}`);
      const json = await res.json();
      setProjects(json.data || []);
    } catch (err: any) {
      setError(err.message || "Failed to fetch algorithm projects.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [stageFilter, unassignedOnly, overdueOnly]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchProjects();
  };

  return (
    <div className="space-y-6">
      {/* Control Bar: Search + Filters */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 p-4 rounded-2xl bg-[#0D121D] border border-white/10">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by client name, email, platform, or ref ID..."
              className="w-full bg-[#06080D] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-white hover:bg-white/10 transition-colors"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Stage Dropdown */}
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            aria-label="Filter by project stage"
            className="bg-[#06080D] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="all">All Stages</option>
            <option value="Enquiry Received">Enquiry Received</option>
            <option value="Rules Clarification">Rules Clarification</option>
            <option value="Scope & Quote">Scope & Quote</option>
            <option value="Build & Test">Build & Test</option>
            <option value="Handover">Handover</option>
            <option value="Archive/Decline">Archive/Decline</option>
          </select>

          {/* Unassigned Toggle */}
          <button
            type="button"
            onClick={() => setUnassignedOnly(!unassignedOnly)}
            className={`px-3 py-2.5 rounded-xl text-xs font-mono transition-colors flex items-center gap-1.5 ${
              unassignedOnly
                ? "bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold"
                : "bg-[#06080D] border border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            <User className="w-3.5 h-3.5" /> Unassigned
          </button>

          {/* Overdue Toggle */}
          <button
            type="button"
            onClick={() => setOverdueOnly(!overdueOnly)}
            className={`px-3 py-2.5 rounded-xl text-xs font-mono transition-colors flex items-center gap-1.5 ${
              overdueOnly
                ? "bg-rose-500/20 border border-rose-500/50 text-rose-300 font-bold"
                : "bg-[#06080D] border border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" /> Overdue
          </button>

          {/* Refresh */}
          <button
            type="button"
            onClick={fetchProjects}
            className="p-2.5 rounded-xl bg-[#06080D] border border-white/10 text-slate-400 hover:text-white transition-colors"
            title="Refresh list"
            aria-label="Refresh project list"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Projects Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D121D]">
        <table className="w-full text-xs text-left">
          <thead>
            <tr className="bg-[#06080D] border-b border-white/10 text-[10px] font-mono uppercase tracking-wider text-slate-400">
              <th className="py-3.5 px-4">Reference</th>
              <th className="py-3.5 px-4">Client</th>
              <th className="py-3.5 px-4">Platform / Market</th>
              <th className="py-3.5 px-4">Stage</th>
              <th className="py-3.5 px-4">Owner</th>
              <th className="py-3.5 px-4">Next Action</th>
              <th className="py-3.5 px-4">Due Date</th>
              <th className="py-3.5 px-4">Commercial Status</th>
              <th className="py-3.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {loading && projects.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-16 text-center text-slate-500 font-mono text-xs">
                  <Loader2 className="w-6 h-6 animate-spin text-[#D4AF37] mx-auto mb-2" />
                  Loading bespoke algorithm projects...
                </td>
              </tr>
            ) : projects.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-16 text-center text-slate-500 font-mono text-xs">
                  No projects match your active search and filters.
                </td>
              </tr>
            ) : (
              projects.map((proj) => {
                const stageStyle = STAGE_COLORS[proj.stage] || {
                  bg: "bg-white/5",
                  text: "text-slate-300",
                  border: "border-white/10"
                };
                const isOverdue =
                  proj.due_date &&
                  new Date(proj.due_date) < new Date() &&
                  !["Handover", "Archive/Decline"].includes(proj.stage);

                return (
                  <tr
                    key={proj.id}
                    onClick={() => setSelectedProjectId(proj.id)}
                    className="hover:bg-white/[0.02] cursor-pointer transition-colors"
                  >
                    {/* Reference ID */}
                    <td className="py-3.5 px-4 font-mono font-bold text-[#D4AF37]">
                      {proj.reference_id}
                    </td>

                    {/* Client Info */}
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{proj.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{proj.email}</div>
                    </td>

                    {/* Platform / Market */}
                    <td className="py-3.5 px-4">
                      <div className="font-mono text-white text-[11px]">{proj.platform}</div>
                      <div className="text-[10px] text-slate-400">{proj.market}</div>
                    </td>

                    {/* Stage */}
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase border ${stageStyle.bg} ${stageStyle.text} ${stageStyle.border}`}
                      >
                        {proj.stage}
                      </span>
                    </td>

                    {/* Owner */}
                    <td className="py-3.5 px-4">
                      {proj.owner ? (
                        <div className="flex items-center gap-1.5 text-slate-200">
                          <User className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span className="truncate max-w-[120px]">
                            {proj.owner.full_name || proj.owner.email.split("@")[0]}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-mono text-amber-400 bg-amber-500/10 border border-amber-500/20">
                          Unassigned
                        </span>
                      )}
                    </td>

                    {/* Next Action */}
                    <td className="py-3.5 px-4 max-w-[180px]">
                      {proj.next_action ? (
                        <span className="text-slate-300 truncate block text-[11px]" title={proj.next_action}>
                          {proj.next_action}
                        </span>
                      ) : (
                        <span className="text-slate-600 font-mono text-[10px]">—</span>
                      )}
                    </td>

                    {/* Due Date */}
                    <td className="py-3.5 px-4 font-mono text-[11px]">
                      {proj.due_date ? (
                        <div className="flex items-center gap-1">
                          <span className={isOverdue ? "text-rose-400 font-bold" : "text-slate-300"}>
                            {proj.due_date.slice(0, 10)}
                          </span>
                          {isOverdue && (
                            <span title="Overdue">
                              <AlertTriangle className="w-3 h-3 text-rose-400" />
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>

                    {/* Commercial Status (Independent) */}
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase ${
                            proj.proposal_accepted
                              ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                              : "bg-white/5 text-slate-600"
                          }`}
                          title="Proposal Accepted"
                        >
                          PROP
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase ${
                            proj.invoice_issued
                              ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                              : "bg-white/5 text-slate-600"
                          }`}
                          title="Invoice Issued"
                        >
                          INV
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-mono uppercase ${
                            proj.payment_settled
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                              : "bg-white/5 text-slate-600"
                          }`}
                          title="Payment Settled"
                        >
                          PAID
                        </span>
                      </div>
                    </td>

                    {/* Detail Action */}
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProjectId(proj.id);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#D4AF37] hover:text-[#06080D] text-slate-300 text-xs font-mono transition-colors"
                      >
                        Review <ChevronRight className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Detail Modal */}
      {selectedProjectId && (
        <CustomAlgoProjectDetailModal
          projectId={selectedProjectId}
          onClose={() => setSelectedProjectId(null)}
          onUpdated={fetchProjects}
        />
      )}
    </div>
  );
};
