import React, { useState, useEffect } from "react";
import {
  X,
  AlertTriangle,
  CheckCircle2,
  Clock,
  User,
  Calendar,
  DollarSign,
  FileText,
  ShieldAlert,
  Loader2,
  Check,
  Send
} from "lucide-react";

interface StaffUser {
  id: string;
  email: string;
  full_name?: string;
  role: string;
}

interface ProjectActivity {
  id: string;
  actor_email: string;
  activity_type: string;
  summary: string;
  details_json?: any;
  created_at: string;
}

interface ProjectDetail {
  id: string;
  reference_id: string;
  client_submission_key: string;
  name: string;
  email: string;
  platform: string;
  market: string;
  project_summary: string;
  timeline?: string;
  stage: string;
  owner_id?: string | null;
  owner?: { id: string; email: string; full_name?: string };
  next_action?: string | null;
  due_date?: string | null;
  written_scope?: string | null;
  quote_amount?: number | null;
  quote_currency?: string | null;
  acceptance_criteria?: string | null;
  delivery_status?: string | null;
  proposal_accepted: boolean;
  invoice_issued: boolean;
  payment_settled: boolean;
  version: number;
  created_at: string;
  updated_at: string;
  activities?: ProjectActivity[];
  authoritative_payment?: {
    is_authoritative_settled: boolean;
    note: string;
  };
}

interface Props {
  projectId: string;
  onClose: () => void;
  onUpdated: () => void;
}

function getAdminAuthHeaders(): Record<string, string> {
  const adminKey = sessionStorage.getItem("ifx_admin_key") || "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (adminKey) {
    headers["x-admin-key"] = adminKey;
  }
  return headers;
}

export const CustomAlgoProjectDetailModal: React.FC<Props> = ({ projectId, onClose, onUpdated }) => {
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form states
  const [stage, setStage] = useState("");
  const [ownerId, setOwnerId] = useState<string>("");
  const [nextAction, setNextAction] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [writtenScope, setWrittenScope] = useState("");
  const [quoteAmount, setQuoteAmount] = useState<string>("");
  const [quoteCurrency, setQuoteCurrency] = useState("USD");
  const [acceptanceCriteria, setAcceptanceCriteria] = useState("");
  const [deliveryStatus, setDeliveryStatus] = useState("");
  const [proposalAccepted, setProposalAccepted] = useState(false);
  const [invoiceIssued, setInvoiceIssued] = useState(false);
  const [paymentSettled, setPaymentSettled] = useState(false);

  // New activity note
  const [newNote, setNewNote] = useState("");
  const [isAddingNote, setIsAddingNote] = useState(false);

  const fetchProjectData = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const headers = getAdminAuthHeaders();
      const [projRes, staffRes] = await Promise.all([
        fetch(`/api/crm/algo-projects/${projectId}`, { headers }),
        fetch(`/api/crm/algo-projects/staff-users`, { headers })
      ]);

      if (!projRes.ok) throw new Error(`Failed to load project: ${projRes.statusText}`);
      const projJson = await projRes.json();
      const p: ProjectDetail = projJson.data;

      setProject(p);
      setStage(p.stage || "Enquiry Received");
      setOwnerId(p.owner_id || "");
      setNextAction(p.next_action || "");
      setDueDate(p.due_date ? p.due_date.slice(0, 10) : "");
      setWrittenScope(p.written_scope || "");
      setQuoteAmount(p.quote_amount !== null && p.quote_amount !== undefined ? String(p.quote_amount) : "");
      setQuoteCurrency(p.quote_currency || "USD");
      setAcceptanceCriteria(p.acceptance_criteria || "");
      setDeliveryStatus(p.delivery_status || "");
      setProposalAccepted(Boolean(p.proposal_accepted));
      setInvoiceIssued(Boolean(p.invoice_issued));
      setPaymentSettled(Boolean(p.payment_settled));

      if (staffRes.ok) {
        const staffJson = await staffRes.json();
        setStaffUsers(staffJson.data || []);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to load project details.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProjectData();
  }, [projectId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;

    setErrorMsg(null);
    setSuccessMsg(null);

    // Guardrail: Cannot move out of 'Enquiry Received' into active stage without assigned owner, next action, due date
    const activeStages = ["Rules Clarification", "Scope & Quote", "Build & Test", "Handover"];
    if (activeStages.includes(stage)) {
      if (!ownerId) {
        setErrorMsg(`Cannot advance to '${stage}' without assigning a designated project owner.`);
        return;
      }
      if (!nextAction.trim()) {
        setErrorMsg(`Cannot advance to '${stage}' without specifying the next immediate action.`);
        return;
      }
      if (!dueDate) {
        setErrorMsg(`Cannot advance to '${stage}' without establishing a firm due date.`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload = {
        stage,
        owner_id: ownerId || null,
        next_action: nextAction.trim() || null,
        due_date: dueDate || null,
        written_scope: writtenScope.trim() || null,
        quote_amount: quoteAmount !== "" ? parseFloat(quoteAmount) : null,
        quote_currency: quoteCurrency || "USD",
        acceptance_criteria: acceptanceCriteria.trim() || null,
        delivery_status: deliveryStatus.trim() || null,
        proposal_accepted: proposalAccepted,
        invoice_issued: invoiceIssued,
        payment_settled: paymentSettled,
        expected_version: project.version
      };

      const res = await fetch(`/api/crm/algo-projects/${projectId}`, {
        method: "PATCH",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(payload)
      });

      const json = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          throw new Error("Stale Edit Conflict: This project was updated by another team member. Reloading latest state.");
        }
        throw new Error(json.error || `Update failed (${res.status})`);
      }

      setSuccessMsg("Project updated successfully.");
      onUpdated();
      await fetchProjectData();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save project.");
      if (err.message.includes("Stale Edit Conflict")) {
        setTimeout(() => fetchProjectData(), 1500);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim() || !project) return;
    setIsAddingNote(true);
    try {
      const res = await fetch(`/api/crm/algo-projects/${projectId}/activities`, {
        method: "POST",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({
          activity_type: "manual_note",
          summary: newNote.trim()
        })
      });
      if (!res.ok) throw new Error("Failed to save activity note.");
      setNewNote("");
      await fetchProjectData();
    } catch (err: any) {
      setErrorMsg(err.message || "Could not add activity note.");
    } finally {
      setIsAddingNote(false);
    }
  };

  const isOverdue = dueDate && new Date(dueDate) < new Date() && !["Handover", "Archive/Decline"].includes(stage);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-4xl my-8 bg-[#0D121D] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/10 bg-[#06080D]/80">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-[#D4AF37]">
                {project ? project.reference_id : "Loading..."}
              </span>
              {project && (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-white/5 border border-white/10 text-slate-300">
                  v{project.version}
                </span>
              )}
              {isOverdue && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-rose-500/10 border border-rose-500/30 text-rose-400">
                  <AlertTriangle className="w-3 h-3" /> Overdue
                </span>
              )}
            </div>
            <h2 className="text-lg font-bold text-white mt-1">
              {project ? `${project.name} (${project.email})` : "Project Details"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {isLoading && (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-[#D4AF37]" />
            </div>
          )}

          {errorMsg && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {!isLoading && project && (
            <form id="algo-project-form" onSubmit={handleSave} className="space-y-6">
              {/* Client Submission Brief (Read-Only) */}
              <div className="p-4 rounded-xl bg-[#06080D] border border-white/5 space-y-3">
                <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] font-bold">
                  Client Brief Requirements
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block">Platform:</span>
                    <span className="text-white font-mono font-medium">{project.platform}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Market:</span>
                    <span className="text-white font-mono font-medium">{project.market}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Timeline:</span>
                    <span className="text-white font-mono">{project.timeline || "Not specified"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Submitted:</span>
                    <span className="text-slate-400 font-mono">{new Date(project.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
                <div className="pt-2 border-t border-white/5 text-xs text-slate-300 whitespace-pre-wrap font-sans">
                  {project.project_summary}
                </div>
              </div>

              {/* Stage & Assignment Section */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="project-stage" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                    Stage
                  </label>
                  <select
                    id="project-stage"
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="w-full bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="Enquiry Received">Enquiry Received</option>
                    <option value="Rules Clarification">Rules Clarification</option>
                    <option value="Scope & Quote">Scope & Quote</option>
                    <option value="Build & Test">Build & Test</option>
                    <option value="Handover">Handover</option>
                    <option value="Archive/Decline">Archive/Decline</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="project-owner" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                    Assigned Owner
                  </label>
                  <select
                    id="project-owner"
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                    className="w-full bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="">Unassigned</option>
                    {staffUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name ? `${u.full_name} (${u.email})` : u.email}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="project-due-date" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                    Due Date
                  </label>
                  <input
                    id="project-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className={`w-full bg-[#06080D] border rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37] ${
                      isOverdue ? "border-rose-500/50 text-rose-300" : "border-white/10"
                    }`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="project-next-action" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                  Next Immediate Action
                </label>
                <input
                  id="project-next-action"
                  type="text"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  placeholder="e.g. Schedule rules clarification call; audit PineScript indicators..."
                  className="w-full bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37] placeholder:text-slate-600"
                />
              </div>

              {/* Scope & Quote Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="project-quote-amount" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                    Quote Amount
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="project-quote-amount"
                      type="number"
                      step="0.01"
                      min="0"
                      value={quoteAmount}
                      onChange={(e) => setQuoteAmount(e.target.value)}
                      placeholder="e.g. 1500.00"
                      className="flex-1 bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                    <select
                      value={quoteCurrency}
                      onChange={(e) => setQuoteCurrency(e.target.value)}
                      aria-label="Quote currency"
                      className="bg-[#06080D] border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="USD">USD</option>
                      <option value="EUR">EUR</option>
                      <option value="GBP">GBP</option>
                      <option value="AED">AED</option>
                      <option value="USDT">USDT</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="project-delivery-status" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                    Delivery Status
                  </label>
                  <input
                    id="project-delivery-status"
                    type="text"
                    value={deliveryStatus}
                    onChange={(e) => setDeliveryStatus(e.target.value)}
                    placeholder="e.g. Test build passing on MT5 demo; pending client signoff"
                    className="w-full bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#D4AF37] placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="project-written-scope" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                  Written Technical Scope
                </label>
                <textarea
                  id="project-written-scope"
                  rows={4}
                  value={writtenScope}
                  onChange={(e) => setWrittenScope(e.target.value)}
                  placeholder="Approved parameters, indicator formulas, execution filters, and boundaries..."
                  className="w-full bg-[#06080D] border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#D4AF37] font-mono placeholder:text-slate-600 resize-none"
                />
              </div>

              <div>
                <label htmlFor="project-acceptance-criteria" className="block text-xs font-mono text-slate-400 uppercase tracking-wider mb-1.5">
                  Agreed Test Criteria
                </label>
                <textarea
                  id="project-acceptance-criteria"
                  rows={3}
                  value={acceptanceCriteria}
                  onChange={(e) => setAcceptanceCriteria(e.target.value)}
                  placeholder="Verification standards across latency, max slippage tolerance, and session boundaries..."
                  className="w-full bg-[#06080D] border border-white/10 rounded-xl p-3.5 text-xs text-white focus:outline-none focus:border-[#D4AF37] font-mono placeholder:text-slate-600 resize-none"
                />
              </div>

              {/* Commercial Status (Independent Tracking) */}
              <div className="p-4 rounded-xl bg-[#06080D] border border-white/5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] font-bold">
                    Commercial Tracking (Independent of Build Stage)
                  </span>
                  {project.authoritative_payment && (
                    <span className="text-[10px] font-mono text-slate-400">
                      {project.authoritative_payment.note}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex items-center gap-2 p-3 rounded-lg bg-white/[0.02] border border-white/5 cursor-pointer hover:border-white/10">
                    <input
                      type="checkbox"
                      checked={proposalAccepted}
                      onChange={(e) => setProposalAccepted(e.target.checked)}
                      className="rounded border-white/20 text-[#D4AF37] focus:ring-0 bg-transparent"
                    />
                    <span className="text-xs text-white">Proposal Accepted</span>
                  </label>

                  <label className="flex items-center gap-2 p-3 rounded-lg bg-white/[0.02] border border-white/5 cursor-pointer hover:border-white/10">
                    <input
                      type="checkbox"
                      checked={invoiceIssued}
                      onChange={(e) => setInvoiceIssued(e.target.checked)}
                      className="rounded border-white/20 text-[#D4AF37] focus:ring-0 bg-transparent"
                    />
                    <span className="text-xs text-white">Invoice Issued</span>
                  </label>

                  <label className="flex items-center gap-2 p-3 rounded-lg bg-white/[0.02] border border-white/5 cursor-pointer hover:border-white/10">
                    <input
                      type="checkbox"
                      checked={paymentSettled}
                      onChange={(e) => setPaymentSettled(e.target.checked)}
                      className="rounded border-white/20 text-emerald-400 focus:ring-0 bg-transparent"
                    />
                    <span className="text-xs text-white">Payment Settled</span>
                  </label>
                </div>
              </div>

              {/* Activity History & Audit Log */}
              <div className="space-y-3 pt-4 border-t border-white/5">
                <div className="text-xs font-mono uppercase tracking-wider text-slate-400 font-bold">
                  Activity Audit Trail
                </div>

                {/* Add new note input */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Append manual activity note or log call..."
                    className="flex-1 bg-[#06080D] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-[#D4AF37] placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={handleAddNote}
                    disabled={isAddingNote || !newNote.trim()}
                    className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-mono text-xs font-bold disabled:opacity-40 transition-colors"
                  >
                    {isAddingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {project.activities && project.activities.length > 0 ? (
                    project.activities.map((act) => (
                      <div key={act.id} className="p-3 rounded-lg bg-[#06080D] border border-white/5 text-xs space-y-1">
                        <div className="flex items-center justify-between text-slate-400 font-mono text-[10px]">
                          <span>{act.actor_email}</span>
                          <span>{new Date(act.created_at).toLocaleString()}</span>
                        </div>
                        <div className="text-slate-200">{act.summary}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-xs font-mono text-slate-500 py-2">No activity records logged yet.</div>
                  )}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-white/10 bg-[#06080D]/80">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-400 hover:text-white text-xs font-mono uppercase tracking-wider transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="algo-project-form"
            disabled={isSaving || isLoading}
            className="px-6 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E8CC91] text-[#06080D] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2 transition-colors disabled:opacity-50"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Saving...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" /> Save Changes
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
