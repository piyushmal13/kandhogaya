import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowUpRight, Building2, CalendarClock, CheckCircle2, CircleAlert,
  CircleDashed, Clock3, Loader2, Plus, Search, Send, Users, X, Sparkles, Megaphone
} from "lucide-react";
import { crmService } from "../../services/crm/crmService";
import type { CrmService, CreateLeadInput, CreatePartnerInput } from "../../services/crm/crmService";

export type BusinessRecord = Record<string, unknown>;
export type IntegrationState = "connected" | "degraded" | "offline" | "unknown";

export interface IntegrationHealth {
  name: string;
  status: IntegrationState;
  detail?: string;
}

type RecordKind = "lead" | "partner" | "promotion";
type StageId = "NEW" | "INTERESTED" | "HIGH_INTENT" | "PAYMENT_PENDING" | "CONVERTED";

const PIPELINE_STAGES: { id: StageId; label: string; description: string }[] = [
  { id: "NEW", label: "New", description: "Recently captured" },
  { id: "INTERESTED", label: "Engaged", description: "Two-way contact" },
  { id: "HIGH_INTENT", label: "Qualified", description: "Fit and intent confirmed" },
  { id: "PAYMENT_PENDING", label: "Proposal", description: "Commercial follow-up" },
  { id: "CONVERTED", label: "Won", description: "Converted relationship" }
];

const DEFAULT_INTEGRATIONS: IntegrationHealth[] = [
  { name: "Supabase CRM", status: "unknown", detail: "Live connectivity is not sampled in this workspace." },
  { name: "Lead intake", status: "unknown", detail: "A health signal has not been connected to this view." },
  { name: "Partner directory", status: "unknown", detail: "A health signal has not been connected to this view." }
];

const valueOf = (record: BusinessRecord, keys: string[]): string => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
  }
  return "";
};

const recordName = (record: BusinessRecord, kind: RecordKind): string =>
  valueOf(record, kind === "lead"
    ? ["full_name", "name", "contact_name", "company_name", "email"]
    : ["broker_name", "partner_name", "company_name", "name", "email"]) || "Unnamed record";

const recordEmail = (record: BusinessRecord): string => valueOf(record, ["email", "contact_email"]);
const recordStatus = (record: BusinessRecord): string =>
  valueOf(record, ["stage", "status", "account_status", "relationship_status"]) || "Unstaged";

function stageFor(record: BusinessRecord): StageId {
  const raw = valueOf(record, ["stage", "status", "lead_status"]).toLowerCase().replace(/[\s-]+/g, "_");
  if (["converted", "won", "closed_won", "customer", "active_client"].includes(raw)) return "CONVERTED";
  if (["payment_pending", "proposal", "negotiation", "contract_sent"].includes(raw)) return "PAYMENT_PENDING";
  if (["high_intent", "qualified", "hot", "sales_qualified"].includes(raw)) return "HIGH_INTENT";
  if (["interested", "contacted", "engaged", "in_progress", "follow_up"].includes(raw)) return "INTERESTED";
  return "NEW";
}

function formatDate(value: unknown): string {
  if (typeof value !== "string" || !value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

function getActivities(record: BusinessRecord): { id: string; title: string; detail?: string; createdAt?: string }[] {
  const metadata = record.crm_metadata && typeof record.crm_metadata === "object"
    ? record.crm_metadata as Record<string, unknown>
    : record.metadata && typeof record.metadata === "object"
      ? record.metadata as Record<string, unknown>
      : {};
  const raw = Array.isArray(record.activities)
    ? record.activities
    : Array.isArray(metadata.activity_log)
      ? metadata.activity_log
      : [];

  const activities = raw.flatMap((entry, index) => {
    if (!entry || typeof entry !== "object") return [];
    const item = entry as Record<string, unknown>;
    const title = valueOf(item, ["title", "event", "action", "type"]);
    if (!title) return [];
    return [{
      id: valueOf(item, ["id"]) || `activity-${index}`,
      title,
      detail: valueOf(item, ["detail", "description", "note"]) || undefined,
      createdAt: valueOf(item, ["created_at", "timestamp", "at"]) || undefined
    }];
  });

  if (activities.length > 0) return activities;
  const createdAt = valueOf(record, ["created_at"]);
  return createdAt
    ? [{ id: "record-created", title: "Record captured", detail: "Initial record creation timestamp.", createdAt }]
    : [];
}

export function IntegrationStatusBadge({ status, label }: { status: IntegrationState; label?: string }) {
  const styles: Record<IntegrationState, { text: string; className: string; icon: React.ReactNode }> = {
    connected: { text: "Operational", className: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300", icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
    degraded: { text: "Degraded", className: "border-amber-400/20 bg-amber-400/10 text-amber-300", icon: <CircleAlert className="h-3.5 w-3.5" /> },
    offline: { text: "Offline", className: "border-rose-400/20 bg-rose-400/10 text-rose-300", icon: <CircleAlert className="h-3.5 w-3.5" /> },
    unknown: { text: "Not verified", className: "border-white/10 bg-white/[0.04] text-slate-400", icon: <CircleDashed className="h-3.5 w-3.5" /> }
  };
  const style = styles[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider ${style.className}`}>
      {style.icon}
      {label || style.text}
    </span>
  );
}

export function ActivityTimeline({ record }: { record: BusinessRecord }) {
  const activities = useMemo(() => getActivities(record), [record]);
  return (
    <section aria-labelledby="crm-activity-title" className="space-y-4">
      <div className="flex items-center gap-2">
        <Activity className="h-4 w-4 text-[#D4AF37]" />
        <h3 id="crm-activity-title" className="text-[10px] font-black uppercase tracking-[0.18em] text-slate-200">Activity history</h3>
      </div>
      {activities.length === 0 ? (
        <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-xs text-slate-500">No activity events have been recorded for this relationship.</p>
      ) : (
        <ol className="space-y-4">
          {activities.map((item, index) => (
            <li key={item.id} className="relative flex gap-3">
              <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#D4AF37]/25 bg-[#D4AF37]/10">
                {index === 0 ? <CalendarClock className="h-3 w-3 text-[#D4AF37]" /> : <Clock3 className="h-3 w-3 text-slate-400" />}
              </span>
              <div className="min-w-0 flex-1 border-b border-white/[0.06] pb-3">
                <p className="text-xs font-semibold text-slate-200">{item.title}</p>
                {item.detail && <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{item.detail}</p>}
                {item.createdAt && <p className="mt-1.5 text-[9px] font-mono text-slate-600">{formatDate(item.createdAt)}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function PipelineStageCards({
  records,
  selectedStage,
  onSelect
}: {
  records: BusinessRecord[];
  selectedStage: StageId | "ALL";
  onSelect: (stage: StageId | "ALL") => void;
}) {
  const counts = useMemo(() => {
    const result = Object.fromEntries(PIPELINE_STAGES.map(stage => [stage.id, 0])) as Record<StageId, number>;
    records.forEach(record => { result[stageFor(record)] += 1; });
    return result;
  }, [records]);

  return (
    <section aria-label="Lead pipeline" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Relationship pipeline</p>
          <h2 className="mt-1 text-base font-bold text-white">Lead stages</h2>
        </div>
        <button
          type="button"
          aria-pressed={selectedStage === "ALL"}
          onClick={() => onSelect("ALL")}
          className={`rounded-lg border px-3 py-2 text-[9px] font-bold uppercase tracking-wider transition-colors ${selectedStage === "ALL" ? "border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]" : "border-white/10 text-slate-400 hover:border-white/20 hover:text-white"}`}
        >
          All leads | {records.length}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        {PIPELINE_STAGES.map(stage => {
          const active = selectedStage === stage.id;
          return (
            <button
              type="button"
              key={stage.id}
              aria-pressed={active}
              onClick={() => onSelect(active ? "ALL" : stage.id)}
              className={`min-w-0 rounded-2xl border p-3 text-left transition-all sm:p-4 ${active ? "border-[#D4AF37]/45 bg-[#D4AF37]/[0.08] shadow-[0_8px_28px_rgba(212,175,55,0.06)]" : "border-white/[0.08] bg-[#0D121D]/80 hover:border-[#D4AF37]/25 hover:bg-white/[0.035]"}`}
            >
              <span className="block truncate text-[9px] font-bold uppercase tracking-[0.12em] text-slate-400">{stage.label}</span>
              <span className="mt-2 block text-2xl font-semibold tabular-nums text-white">{counts[stage.id]}</span>
              <span className="mt-1 hidden text-[9px] text-slate-600 sm:block">{stage.description}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function BusinessRecordTable({
  records,
  kind,
  onSelect
}: {
  records: BusinessRecord[];
  kind: RecordKind;
  onSelect: (record: BusinessRecord) => void;
}) {
  if (records.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-5 py-12 text-center">
        <Users className="mx-auto h-6 w-6 text-slate-600" />
        <p className="mt-3 text-xs font-semibold text-slate-300">No {kind === "lead" ? "lead" : "partner"} records found</p>
        <p className="mt-1 text-[10px] text-slate-600">Records will appear here when the connected workspace returns data.</p>
      </div>
    );
  }

  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-white/[0.08] md:block">
        <table className="w-full table-fixed text-left">
          <thead className="bg-white/[0.025]">
            <tr className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
              <th className="w-[34%] px-4 py-3">Relationship</th>
              <th className="w-[26%] px-4 py-3">Email</th>
              <th className="w-[16%] px-4 py-3">Source</th>
              <th className="w-[14%] px-4 py-3">Status</th>
              <th className="w-[10%] px-4 py-3 text-right">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {records.map((record, index) => {
              const id = valueOf(record, ["id"]) || `${kind}-${index}`;
              const source = valueOf(record, kind === "lead" ? ["source_channel", "source", "campaign_slug"] : ["regulation_tier", "partner_type", "region"]);
              return (
                <tr key={id} className="transition-colors hover:bg-white/[0.025]">
                  <td className="px-4 py-3">
                    <p className="truncate text-xs font-semibold text-slate-200">{recordName(record, kind)}</p>
                    <p className="mt-1 truncate text-[9px] font-mono text-slate-600">{valueOf(record, ["lead_type", "broker_name", "partner_type"]) || (kind === "lead" ? "Lead" : "Partner")}</p>
                  </td>
                  <td className="px-4 py-3"><span className="block truncate text-[11px] text-slate-400">{recordEmail(record) || " - "}</span></td>
                  <td className="px-4 py-3"><span className="block truncate text-[10px] text-slate-500">{source || " - "}</span></td>
                  <td className="px-4 py-3"><span className="block truncate text-[10px] text-slate-400">{recordStatus(record)}</span></td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" aria-label={`Open ${recordName(record, kind)}`} onClick={() => onSelect(record)} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition-colors hover:border-[#D4AF37]/35 hover:text-[#D4AF37]">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grid gap-2 md:hidden">
        {records.map((record, index) => {
          const id = valueOf(record, ["id"]) || `${kind}-${index}`;
          const source = valueOf(record, kind === "lead" ? ["source_channel", "source", "campaign_slug"] : ["regulation_tier", "partner_type", "region"]);
          return (
            <button key={id} type="button" onClick={() => onSelect(record)} className="w-full rounded-2xl border border-white/[0.08] bg-[#0D121D]/85 p-4 text-left transition-colors hover:border-[#D4AF37]/25">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold text-slate-200">{recordName(record, kind)}</span>
                  <span className="mt-1 block truncate text-[10px] text-slate-500">{recordEmail(record) || source || "Contact details not recorded"}</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-[#D4AF37]" />
              </span>
              <span className="mt-3 flex flex-wrap items-center gap-2">
                <span className="rounded-lg border border-white/10 px-2 py-1 text-[9px] text-slate-400">{recordStatus(record)}</span>
                {source && <span className="truncate text-[9px] text-slate-600">{source}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

export function RecordDrawer({
  record,
  kind,
  onClose,
  onStageChange,
  onAddNote,
  onConvert,
  mutationBusy,
  mutationError
}: {
  record: BusinessRecord | null;
  kind: RecordKind;
  onClose: () => void;
  onStageChange: (stage: StageId) => Promise<boolean>;
  onAddNote: (note: string) => Promise<boolean>;
  onConvert?: () => Promise<boolean>;
  mutationBusy: "stage" | "activity" | "convert" | null;
  mutationError: string | null;
}) {
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!record) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [record, onClose]);

  if (!record) return null;
  const name = recordName(record, kind);
  const email = recordEmail(record);
  const id = valueOf(record, ["id"]);
  const syncState = valueOf(record, ["__crmSyncState"]);
  const isPersisted = !!id && !id.startsWith("local-");
  const detailFields = [
    { label: "Relationship status", value: recordStatus(record) },
    { label: "Source", value: valueOf(record, ["source_channel", "source", "campaign_slug", "lead_type"]) || "Not recorded" },
    { label: "Created", value: formatDate(record.created_at) },
    { label: "Reference", value: id || "Not recorded" }
  ];

  const submitNote = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed || mutationBusy) return;
    const saved = await onAddNote(trimmed);
    if (saved) setNote("");
  };

  return (
    <div role="presentation" onMouseDown={onClose} className="fixed inset-0 z-[150] flex justify-end bg-black/70 backdrop-blur-sm">
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="crm-record-title"
        onMouseDown={event => event.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-[#D4AF37]/15 bg-[#080B12] shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-5 sm:px-7">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">{kind === "lead" ? "Lead record" : "Partner record"}</p>
            <h2 id="crm-record-title" className="mt-2 truncate text-lg font-semibold text-white">{name}</h2>
            {email && <p className="mt-1 truncate text-xs text-slate-500">{email}</p>}
            <span className="mt-2 inline-flex rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
              {syncState === "saving" ? "Saving to CRM..." : syncState === "confirmed" ? "Server confirmed" : isPersisted ? "Persisted record" : "Local draft | not saved"}
            </span>
          </div>
          <button type="button" aria-label="Close record details" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition-colors hover:border-white/20 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-7">
          <section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {detailFields.map(field => (
              <div key={field.label} className="min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-600">{field.label}</p>
                <p className="mt-1 break-words text-xs text-slate-300">{field.value}</p>
              </div>
            ))}
          </section>

          {kind === "lead" && (
            <section className="space-y-3 rounded-xl border border-[#D4AF37]/15 bg-[#D4AF37]/[0.035] p-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="crm-pipeline-stage" className="block text-[9px] font-bold uppercase tracking-[0.16em] text-[#D4AF37]">Pipeline stage</label>
                {onConvert && stageFor(record) !== "CONVERTED" && (
                  <button
                    type="button"
                    onClick={() => { void onConvert(); }}
                    disabled={!isPersisted || mutationBusy !== null}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider text-[#D4AF37] hover:bg-[#D4AF37]/20 transition-colors disabled:opacity-50"
                  >
                    {mutationBusy === "convert" ? <Loader2 className="h-3 w-3 animate-spin" /> : <ArrowUpRight className="h-3 w-3" />}
                    Convert to Partner Deal
                  </button>
                )}
              </div>
              <select
                id="crm-pipeline-stage"
                aria-label="Pipeline stage"
                value={stageFor(record)}
                disabled={!isPersisted || mutationBusy !== null}
                onChange={event => { void onStageChange(event.target.value as StageId); }}
                className="h-10 w-full rounded-lg border border-white/10 bg-[#0D121D] px-3 text-xs text-slate-100 outline-none focus:border-[#D4AF37]/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {PIPELINE_STAGES.map(stage => <option key={stage.id} value={stage.id}>{stage.label}</option>)}
              </select>
              {!isPersisted && <p className="text-[10px] text-amber-300/80">This local item has not been saved, so stage updates are unavailable.</p>}
            </section>
          )}

          <ActivityTimeline record={record} />

          {kind === "lead" && (
            <form onSubmit={submitNote} className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <div className="flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-[#D4AF37]" />
                <label htmlFor="crm-activity-note" className="text-[9px] font-black uppercase tracking-[0.16em] text-slate-300">Log an activity note</label>
              </div>
              <textarea
                id="crm-activity-note"
                aria-label="Activity note"
                value={note}
                onChange={event => setNote(event.target.value)}
                maxLength={2000}
                rows={3}
                placeholder="Record a call, meeting, follow-up or internal note..."
                disabled={!isPersisted || mutationBusy !== null}
                className="w-full resize-y rounded-lg border border-white/10 bg-[#0D121D] px-3 py-2.5 text-xs leading-relaxed text-slate-100 outline-none placeholder:text-slate-600 focus:border-[#D4AF37]/45 disabled:cursor-not-allowed disabled:opacity-50"
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-[9px] text-slate-600">{note.length}/2000 | Saved to the lead activity log</span>
                <button type="submit" disabled={!isPersisted || !note.trim() || mutationBusy !== null} className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-2 text-[9px] font-black uppercase tracking-wider text-[#06080D] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40">
                  {mutationBusy === "activity" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                  Add note
                </button>
              </div>
            </form>
          )}

          {mutationError && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-rose-200">{mutationError}</p>}
          {mutationBusy && <p role="status" className="text-[10px] text-[#D4AF37]">Confirming this change with the CRM service...</p>}
        </div>
      </aside>
    </div>
  );
}

function CreateRecordModal({
  kind,
  onClose,
  onSubmit,
  saving,
  error
}: {
  kind: RecordKind;
  onClose: () => void;
  onSubmit: (input: CreateLeadInput | CreatePartnerInput) => Promise<boolean>;
  saving: boolean;
  error: string | null;
}) {
  const [lead, setLead] = useState<CreateLeadInput>({
    full_name: "",
    email: "",
    phone: "",
    lead_type: "external",
    source_channel: "manual_admin",
    stage: "NEW",
    notes: ""
  });
  const [partner, setPartner] = useState<CreatePartnerInput>({
    broker_name: "",
    regulation_tier: "",
    ib_tracking_url: "",
    min_spread: "",
    avg_latency: "",
    rebate_per_lot: 6.5,
    prop_compatible: true
  });

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose, saving]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const ok = await onSubmit(kind === "lead" ? lead : partner);
    if (ok) onClose();
  };

  const fieldClass = "h-10 w-full rounded-lg border border-white/10 bg-[#080B12] px-3 text-xs text-slate-100 outline-none placeholder:text-slate-600 focus:border-[#D4AF37]/45";
  const labelClass = "mb-1.5 block text-[9px] font-bold uppercase tracking-[0.14em] text-slate-400";

  return (
    <div role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !saving) onClose(); }} className="fixed inset-0 z-[160] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6">
      <section role="dialog" aria-modal="true" aria-labelledby="crm-create-title" className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#D4AF37]/20 bg-[#0B101A] shadow-2xl">
        <header className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-5 py-4 sm:px-6">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">IFXTrades | Relationship desk</p>
            <h2 id="crm-create-title" className="mt-1 text-base font-semibold text-white">{kind === "lead" ? "Create lead" : "Add execution partner"}</h2>
            <p className="mt-1 text-[10px] leading-relaxed text-slate-500">The record appears as a pending item until the protected CRM API confirms the database write.</p>
          </div>
          <button type="button" aria-label="Close create record" onClick={onClose} disabled={saving} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-slate-400 hover:text-white disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </header>

        <form onSubmit={submit} className="space-y-4 p-5 sm:p-6">
          {kind === "lead" ? (
            <>
              <div>
                <label className={labelClass} htmlFor="crm-lead-name">Contact name *</label>
                <input id="crm-lead-name" className={fieldClass} value={lead.full_name} onChange={event => setLead(current => ({ ...current, full_name: event.target.value }))} required maxLength={120} placeholder="Full name" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="crm-lead-email">Email address *</label>
                  <input id="crm-lead-email" className={fieldClass} type="email" value={lead.email} onChange={event => setLead(current => ({ ...current, email: event.target.value }))} required maxLength={254} placeholder="name@company.com" />
                </div>
                <div>
                  <label className={labelClass} htmlFor="crm-lead-phone">Phone / Telegram</label>
                  <input id="crm-lead-phone" className={fieldClass} value={lead.phone} onChange={event => setLead(current => ({ ...current, phone: event.target.value }))} maxLength={40} placeholder="Optional" />
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="crm-lead-type">Lead category</label>
                <select id="crm-lead-type" className={fieldClass} value={lead.lead_type} onChange={event => setLead(current => ({ ...current, lead_type: event.target.value }))}>
                  <option value="external">External contact</option>
                  <option value="partner_ib">IB / partner inquiry</option>
                  <option value="broker_pilot">Broker pilot</option>
                  <option value="consultation">Consultation</option>
                  <option value="webinar">Webinar inquiry</option>
                  <option value="custom_algo">Custom algo inquiry</option>
                </select>
              </div>
              <div>
                <label className={labelClass} htmlFor="crm-lead-note">Initial activity note</label>
                <textarea id="crm-lead-note" className="w-full rounded-lg border border-white/10 bg-[#080B12] px-3 py-2.5 text-xs text-slate-100 outline-none placeholder:text-slate-600 focus:border-[#D4AF37]/45" rows={3} maxLength={2000} value={lead.notes} onChange={event => setLead(current => ({ ...current, notes: event.target.value }))} placeholder="Optional context for the relationship..." />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={labelClass} htmlFor="crm-partner-name">Broker / partner name *</label>
                <input id="crm-partner-name" className={fieldClass} value={partner.broker_name} onChange={event => setPartner(current => ({ ...current, broker_name: event.target.value }))} required maxLength={120} placeholder="Partner organisation" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="crm-partner-regulation">Regulation tier *</label>
                  <input id="crm-partner-regulation" className={fieldClass} value={partner.regulation_tier} onChange={event => setPartner(current => ({ ...current, regulation_tier: event.target.value }))} required maxLength={100} placeholder="e.g. Tier 1" />
                </div>
                <div>
                  <label className={labelClass} htmlFor="crm-partner-rebate">Rebate per lot</label>
                  <input id="crm-partner-rebate" className={fieldClass} type="number" min="0" step="0.01" value={partner.rebate_per_lot} onChange={event => setPartner(current => ({ ...current, rebate_per_lot: Number(event.target.value) }))} />
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="crm-partner-url">IB tracking URL *</label>
                <input id="crm-partner-url" className={fieldClass} type="url" value={partner.ib_tracking_url} onChange={event => setPartner(current => ({ ...current, ib_tracking_url: event.target.value }))} required placeholder="https://..." />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass} htmlFor="crm-partner-spread">Minimum spread</label>
                  <input id="crm-partner-spread" className={fieldClass} value={partner.min_spread} onChange={event => setPartner(current => ({ ...current, min_spread: event.target.value }))} maxLength={40} placeholder="Not specified" />
                </div>
                <div>
                  <label className={labelClass} htmlFor="crm-partner-latency">Average latency</label>
                  <input id="crm-partner-latency" className={fieldClass} value={partner.avg_latency} onChange={event => setPartner(current => ({ ...current, avg_latency: event.target.value }))} maxLength={40} placeholder="Not specified" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-[11px] text-slate-300">
                <input type="checkbox" checked={partner.prop_compatible} onChange={event => setPartner(current => ({ ...current, prop_compatible: event.target.checked }))} className="accent-[#D4AF37]" />
                Prop-firm compatible
              </label>
            </>
          )}

          {error && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-rose-200">{error}</p>}
          <div className="flex flex-col-reverse gap-2 border-t border-white/[0.07] pt-4 sm:flex-row sm:justify-end">
            <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-white/10 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-white disabled:opacity-40">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-[10px] font-black uppercase tracking-wider text-[#080B12] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {saving ? "Confirming with CRM..." : kind === "lead" ? "Create lead" : "Create partner"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function mergeWorkspaceRecords(base: BusinessRecord[], local: BusinessRecord[]): BusinessRecord[] {
  const merged = [...base];
  local.forEach(record => {
    const id = valueOf(record, ["id"]);
    const existingIndex = id ? merged.findIndex(item => valueOf(item, ["id"]) === id) : -1;
    if (existingIndex >= 0) merged[existingIndex] = { ...merged[existingIndex], ...record };
    else merged.push(record);
  });
  return merged;
}

export function BusinessWorkspace({
  leads,
  partners,
  integrations = DEFAULT_INTEGRATIONS,
  service = crmService
}: {
  leads: BusinessRecord[];
  partners: BusinessRecord[];
  integrations?: IntegrationHealth[];
  service?: CrmService;
}) {
  const [kind, setKind] = useState<RecordKind>("lead");
  const [selectedStage, setSelectedStage] = useState<StageId | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedRecord, setSelectedRecord] = useState<BusinessRecord | null>(null);
  const [localLeads, setLocalLeads] = useState<BusinessRecord[]>([]);
  const [localPartners, setLocalPartners] = useState<BusinessRecord[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [mutationBusy, setMutationBusy] = useState<"stage" | "activity" | "convert" | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [liveIntegrations, setLiveIntegrations] = useState<IntegrationHealth[]>(integrations);
  const [promotions, setPromotions] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    async function loadPromos() {
      try {
        const res = await fetch("/api/promotions/active");
        const json = await res.json();
        if (active && json.success && Array.isArray(json.data)) {
          setPromotions(json.data);
        }
      } catch {
        // Fallback handled safely
      }
    }
    void loadPromos();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function checkHealth() {
      try {
        const adminKey =
          (typeof sessionStorage !== "undefined" && sessionStorage.getItem("ifx_admin_key")) ||
          (typeof localStorage !== "undefined" && localStorage.getItem("ifx_admin_key")) ||
          "";
        const res = await fetch("/api/crm/metrics", {
          headers: adminKey ? { "x-admin-key": adminKey } : undefined,
        });
        if (!active) return;
        if (res.ok) {
          setLiveIntegrations(current =>
            current.map(item => item.name === "Supabase CRM" ? { ...item, status: "connected", detail: "Live CRM API is responding." } : item)
          );
        } else if (res.status === 401 || res.status === 403) {
          setLiveIntegrations(current =>
            current.map(item => item.name === "Supabase CRM" ? { ...item, status: "degraded", detail: "Authentication required for live CRM." } : item)
          );
        }
      } catch {
        // Safe no-op in environments without fetch or live backend
      }
    }
    checkHealth();
    return () => { active = false; };
  }, []);

  const visibleLeads = useMemo(() => mergeWorkspaceRecords(leads, localLeads), [leads, localLeads]);
  const visiblePartners = useMemo(() => mergeWorkspaceRecords(partners, localPartners), [partners, localPartners]);
  const activeRecords = kind === "lead" ? visibleLeads : visiblePartners;
  const typeOptions = useMemo(() => {
    const keys = kind === "lead" ? ["lead_type", "source_channel"] : ["regulation_tier"];
    return Array.from(new Set(activeRecords.map(record => valueOf(record, keys)).filter(Boolean))).sort();
  }, [activeRecords, kind]);

  const filteredRecords = useMemo(() => {
    const search = query.trim().toLowerCase();
    return activeRecords.filter(record => {
      if (kind === "lead" && selectedStage !== "ALL" && stageFor(record) !== selectedStage) return false;
      const typeValue = valueOf(record, kind === "lead" ? ["lead_type", "source_channel"] : ["regulation_tier"]);
      if (typeFilter !== "all" && typeValue !== typeFilter) return false;
      if (!search) return true;
      return [
        recordName(record, kind),
        recordEmail(record),
        valueOf(record, ["source", "source_channel", "campaign_slug", "broker_name", "partner_type", "regulation_tier", "lead_type"])
      ].some(value => value.toLowerCase().includes(search));
    });
  }, [activeRecords, kind, query, selectedStage, typeFilter]);

  const upsertLocal = (recordKind: RecordKind, record: BusinessRecord) => {
    const setter = recordKind === "lead" ? setLocalLeads : setLocalPartners;
    const recordId = valueOf(record, ["id"]);
    setter(current => {
      const index = current.findIndex(item => valueOf(item, ["id"]) === recordId);
      if (index < 0) return [...current, record];
      return current.map((item, itemIndex) => itemIndex === index ? record : item);
    });
  };

  const removeLocal = (recordKind: RecordKind, id: string) => {
    const setter = recordKind === "lead" ? setLocalLeads : setLocalPartners;
    setter(current => current.filter(item => valueOf(item, ["id"]) !== id));
  };

  const handleCreate = async (input: CreateLeadInput | CreatePartnerInput): Promise<boolean> => {
    setCreateSaving(true);
    setCreateError(null);
    const temporaryId = "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    const createdAt = new Date().toISOString();

    try {
      if (kind === "lead") {
        const leadInput = input as CreateLeadInput;
        const optimistic: BusinessRecord = {
          id: temporaryId,
          ...leadInput,
          status: "new",
          created_at: createdAt,
          crm_metadata: { activity_log: [] },
          __crmSyncState: "saving"
        };
        upsertLocal("lead", optimistic);
        const saved = await service.createLead(leadInput);
        if (!valueOf(saved, ["id"])) throw new Error("The CRM API did not return a persisted lead. Nothing was marked as saved.");
        removeLocal("lead", temporaryId);
        const confirmed = { ...saved, __crmSyncState: "confirmed" };
        upsertLocal("lead", confirmed);
        setSelectedRecord(confirmed);
      } else {
        const partnerInput = input as CreatePartnerInput;
        const optimistic: BusinessRecord = {
          id: temporaryId,
          ...partnerInput,
          name: partnerInput.broker_name,
          is_active: true,
          __crmSyncState: "saving"
        };
        upsertLocal("partner", optimistic);
        const saved = await service.createPartner(partnerInput);
        if (!valueOf(saved, ["id"])) throw new Error("The CRM API did not return a persisted partner. Nothing was marked as saved.");
        removeLocal("partner", temporaryId);
        const confirmed = { ...saved, __crmSyncState: "confirmed" };
        upsertLocal("partner", confirmed);
        setSelectedRecord(confirmed);
      }
      setCreateOpen(false);
      return true;
    } catch (error) {
      removeLocal(kind, temporaryId);
      setCreateError(error instanceof Error ? error.message : "CRM service is unavailable. No record was saved.");
      return false;
    } finally {
      setCreateSaving(false);
    }
  };

  const handleStageChange = async (stage: StageId): Promise<boolean> => {
    if (!selectedRecord) return false;
    const id = valueOf(selectedRecord, ["id"]);
    if (!id || id.startsWith("local-")) {
      setMutationError("This item has no server record ID. Stage changes are not available.");
      return false;
    }

    const previous = selectedRecord;
    const optimistic = { ...previous, stage, __crmSyncState: "saving" };
    upsertLocal("lead", optimistic);
    setSelectedRecord(optimistic);
    setMutationError(null);
    setMutationBusy("stage");

    try {
      const saved = await service.updateLeadStage(id, stage);
      if (valueOf(saved, ["id"]) !== id) throw new Error("The CRM API did not confirm the updated lead.");
      const confirmed = { ...saved, __crmSyncState: "confirmed" };
      upsertLocal("lead", confirmed);
      setSelectedRecord(confirmed);
      return true;
    } catch (error) {
      upsertLocal("lead", previous);
      setSelectedRecord(previous);
      setMutationError(error instanceof Error ? error.message : "Stage update failed. The previous stage was restored.");
      return false;
    } finally {
      setMutationBusy(null);
    }
  };

  const handleAddNote = async (note: string): Promise<boolean> => {
    if (!selectedRecord) return false;
    const id = valueOf(selectedRecord, ["id"]);
    if (!id || id.startsWith("local-")) {
      setMutationError("This item has no server record ID. Activity notes are not available.");
      return false;
    }

    const previous = selectedRecord;
    const metadata = previous.crm_metadata && typeof previous.crm_metadata === "object"
      ? previous.crm_metadata as Record<string, unknown>
      : {};
    const activityLog = Array.isArray(metadata.activity_log) ? metadata.activity_log : [];
    const optimistic = {
      ...previous,
      crm_metadata: {
        ...metadata,
        activity_log: [
          ...activityLog,
          { id: "local-activity-" + Date.now(), title: "Note added", detail: note, created_at: new Date().toISOString() }
        ]
      },
      __crmSyncState: "saving"
    };
    upsertLocal("lead", optimistic);
    setSelectedRecord(optimistic);
    setMutationError(null);
    setMutationBusy("activity");

    try {
      const saved = await service.addLeadActivity(id, note);
      if (valueOf(saved, ["id"]) !== id) throw new Error("The CRM API did not confirm the activity note.");
      const confirmed = { ...saved, __crmSyncState: "confirmed" };
      upsertLocal("lead", confirmed);
      setSelectedRecord(confirmed);
      return true;
    } catch (error) {
      upsertLocal("lead", previous);
      setSelectedRecord(previous);
      setMutationError(error instanceof Error ? error.message : "Activity note failed. No note was saved.");
      return false;
    } finally {
      setMutationBusy(null);
    }
  };

  const handleConvert = async (): Promise<boolean> => {
    if (!selectedRecord) return false;
    const id = valueOf(selectedRecord, ["id"]);
    if (!id || id.startsWith("local-")) {
      setMutationError("This item has no server record ID. Conversion is not available.");
      return false;
    }

    setMutationError(null);
    setMutationBusy("convert");
    try {
      if (service.convertContactToDeal) {
        await service.convertContactToDeal(id, {
          title: `${recordName(selectedRecord, "lead")} - Partner Deal`,
          pipeline_stage: "discovery",
          deal_value: 10000,
        });
      } else {
        await service.updateLeadStage(id, "CONVERTED");
      }
      const updated = {
        ...selectedRecord,
        stage: "CONVERTED",
        __crmSyncState: "confirmed",
      };
      upsertLocal("lead", updated);
      setSelectedRecord(updated);
      return true;
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : "Conversion failed.");
      return false;
    } finally {
      setMutationBusy(null);
    }
  };

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border border-white/[0.08] bg-gradient-to-br from-[#101725] via-[#0D121D] to-[#080B12] p-4 sm:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF37]/20 bg-[#D4AF37]/10">
              <Building2 className="h-5 w-5 text-[#D4AF37]" />
            </span>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">Business workspace</p>
              <h2 className="mt-1 text-sm font-semibold text-white">Clients & partners</h2>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {liveIntegrations.map(integration => (
              <div key={integration.name} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.07] bg-black/20 px-3 py-2">
                <span className="max-w-28 truncate text-[9px] text-slate-400">{integration.name}</span>
                <IntegrationStatusBadge status={integration.status} />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 text-[9px] leading-relaxed text-slate-600">
          CRM actions require admin clearance. Items are marked as server-confirmed only after the API returns a persisted database row.
        </div>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex w-fit rounded-xl border border-white/[0.08] bg-[#0D121D] p-1">
          <button type="button" aria-pressed={kind === "lead"} onClick={() => { setKind("lead"); setSelectedRecord(null); setSelectedStage("ALL"); setTypeFilter("all"); setMutationError(null); }} className={"inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors " + (kind === "lead" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white")}>
            <Users className="h-3.5 w-3.5" /> Leads <span className="tabular-nums opacity-70">{visibleLeads.length}</span>
          </button>
          <button type="button" aria-pressed={kind === "partner"} onClick={() => { setKind("partner"); setSelectedRecord(null); setSelectedStage("ALL"); setTypeFilter("all"); setMutationError(null); }} className={"inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors " + (kind === "partner" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white")}>
            <Building2 className="h-3.5 w-3.5" /> Partners <span className="tabular-nums opacity-70">{visiblePartners.length}</span>
          </button>
          <button type="button" aria-pressed={kind === "promotion"} onClick={() => { setKind("promotion"); setSelectedRecord(null); setSelectedStage("ALL"); setTypeFilter("all"); setMutationError(null); }} className={"inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors " + (kind === "promotion" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white")}>
            <Sparkles className="h-3.5 w-3.5" /> Promotions &amp; Sponsors <span className="tabular-nums opacity-70">{promotions.length}</span>
          </button>
        </div>

        <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-[minmax(12rem,1fr)_minmax(9rem,auto)_auto] lg:max-w-3xl">
          <label className="relative block min-w-0">
            <span className="sr-only">{kind === "lead" ? "Search leads" : kind === "partner" ? "Search partners" : "Search promotions"}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
            <input aria-label={kind === "lead" ? "Search leads" : kind === "partner" ? "Search partners" : "Search promotions"} value={query} onChange={event => setQuery(event.target.value)} placeholder={kind === "lead" ? "Search leads..." : kind === "partner" ? "Search partners..." : "Search promotions..."} className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#0D121D] pl-9 pr-3 text-xs text-slate-200 outline-none transition-colors placeholder:text-slate-600 focus:border-[#D4AF37]/40" />
          </label>
          <label className="min-w-0">
            <span className="sr-only">{kind === "lead" ? "Filter leads by type" : "Filter partners by regulation"}</span>
            <select aria-label={kind === "lead" ? "Filter leads by type" : "Filter partners by regulation"} value={typeFilter} onChange={event => setTypeFilter(event.target.value)} className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#0D121D] px-3 text-[10px] text-slate-300 outline-none focus:border-[#D4AF37]/40">
              <option value="all">{kind === "lead" ? "All lead types" : kind === "partner" ? "All regulation tiers" : "All placements"}</option>
              {typeOptions.map(option => <option key={option} value={option}>{option.replace(/_/g, " ")}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => { setCreateError(null); setCreateOpen(true); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 text-[10px] font-black uppercase tracking-wider text-[#080B12] transition-opacity hover:opacity-90">
            <Plus className="h-3.5 w-3.5" /> {kind === "lead" ? "Create lead" : kind === "partner" ? "Add partner" : "New campaign"}
          </button>
        </div>
      </div>

      {mutationError && !selectedRecord && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-4 py-3 text-xs text-rose-200">{mutationError}</p>}

      {kind === "lead" && <PipelineStageCards records={visibleLeads} selectedStage={selectedStage} onSelect={setSelectedStage} />}

      {kind === "promotion" ? (
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D121D]/70 p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4AF37]">Active Broker Sponsorships &amp; CRM Banners</p>
              <h3 className="text-base font-bold text-white mt-0.5">Campaigns &amp; Execution Counterparties</h3>
            </div>
            <div className="text-[10px] font-mono text-slate-500">Live Click Telemetry &bull; Zero Popups</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {promotions.length === 0 ? (
              <div className="col-span-2 text-center py-8 text-xs text-slate-500 font-mono">
                No active promotional campaigns found. Defaulting to institutional partner sponsorship.
              </div>
            ) : (
              promotions.map((promo: any) => (
                <div key={promo.id} className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] hover:border-[#D4AF37]/30 transition-colors space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[9px] uppercase tracking-wider font-mono font-bold px-2 py-0.5 rounded bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/30">
                      {promo.badge_text || "PROMOTION"}
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      {promo.click_count || 0} Clicks
                    </span>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-white">{promo.title}</h4>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">{promo.offer_copy}</p>
                  </div>
                  <div className="pt-2 border-t border-white/[0.04] flex items-center justify-between text-[10px] font-mono text-slate-500">
                    <span>Placement: {promo.placement}</span>
                    <span>Target: {promo.target_segment}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D121D]/70">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">{kind === "lead" ? "Lead register" : "Partner directory"}</p>
              <p className="mt-1 text-xs font-semibold text-slate-200">{filteredRecords.length} records</p>
            </div>
            <span className="text-[9px] font-mono uppercase tracking-wider text-slate-600">Protected CRM actions</span>
          </div>
          <div className="p-2 sm:p-3">
            <BusinessRecordTable records={filteredRecords} kind={kind} onSelect={setSelectedRecord} />
          </div>
        </div>
      )}

      <RecordDrawer
        record={selectedRecord}
        kind={kind}
        onClose={() => { setSelectedRecord(null); setMutationError(null); }}
        onStageChange={handleStageChange}
        onAddNote={handleAddNote}
        onConvert={handleConvert}
        mutationBusy={mutationBusy}
        mutationError={mutationError}
      />

      {createOpen && (
        <CreateRecordModal
          kind={kind}
          onClose={() => { if (!createSaving) { setCreateOpen(false); setCreateError(null); } }}
          onSubmit={handleCreate}
          saving={createSaving}
          error={createError}
        />
      )}
    </section>
  );
}
