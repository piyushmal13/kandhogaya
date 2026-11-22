import React, { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowUpRight, Building2, CalendarClock, CheckCircle2, CircleAlert,
  CircleDashed, Clock3, Mail, Search, UserRound, Users, X
} from "lucide-react";

export type BusinessRecord = Record<string, unknown>;
export type IntegrationState = "connected" | "degraded" | "offline" | "unknown";

export interface IntegrationHealth {
  name: string;
  status: IntegrationState;
  detail?: string;
}

type RecordKind = "lead" | "partner";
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
          All leads · {records.length}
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
                  <td className="px-4 py-3"><span className="block truncate text-[11px] text-slate-400">{recordEmail(record) || "—"}</span></td>
                  <td className="px-4 py-3"><span className="block truncate text-[10px] text-slate-500">{source || "—"}</span></td>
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
  onClose
}: {
  record: BusinessRecord | null;
  kind: RecordKind;
  onClose: () => void;
}) {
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
  const detailFields = [
    { label: "Relationship status", value: recordStatus(record) },
    { label: "Source", value: valueOf(record, ["source_channel", "source", "campaign_slug", "lead_type"]) || "Not recorded" },
    { label: "Created", value: formatDate(record.created_at) },
    { label: "Reference", value: valueOf(record, ["id"]) || "Not recorded" }
  ];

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
          </div>
          <button type="button" aria-label="Close record details" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition-colors hover:border-white/20 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </header>
        <div className="flex-1 space-y-8 overflow-y-auto px-5 py-6 sm:px-7">
          <section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {detailFields.map(field => (
              <div key={field.label} className="min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-600">{field.label}</p>
                <p className="mt-1 break-words text-xs text-slate-300">{field.value}</p>
              </div>
            ))}
          </section>
          <ActivityTimeline record={record} />
          <section className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">Workspace note</p>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">This drawer is read-only. Record updates and activity writes will be enabled when the CRM mutation workflow is connected.</p>
          </section>
        </div>
      </aside>
    </div>
  );
}

export function BusinessWorkspace({
  leads,
  partners,
  integrations = DEFAULT_INTEGRATIONS
}: {
  leads: BusinessRecord[];
  partners: BusinessRecord[];
  integrations?: IntegrationHealth[];
}) {
  const [kind, setKind] = useState<RecordKind>("lead");
  const [selectedStage, setSelectedStage] = useState<StageId | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [selectedRecord, setSelectedRecord] = useState<BusinessRecord | null>(null);

  const activeRecords = kind === "lead" ? leads : partners;
  const filteredRecords = useMemo(() => {
    const search = query.trim().toLowerCase();
    return activeRecords.filter(record => {
      if (kind === "lead" && selectedStage !== "ALL" && stageFor(record) !== selectedStage) return false;
      if (!search) return true;
      return [
        recordName(record, kind),
        recordEmail(record),
        valueOf(record, ["source", "source_channel", "campaign_slug", "broker_name", "partner_type", "regulation_tier"])
      ].some(value => value.toLowerCase().includes(search));
    });
  }, [activeRecords, kind, query, selectedStage]);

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
            {integrations.map(integration => (
              <div key={integration.name} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/[0.07] bg-black/20 px-3 py-2">
                <span className="max-w-28 truncate text-[9px] text-slate-400">{integration.name}</span>
                <IntegrationStatusBadge status={integration.status} />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 text-[9px] leading-relaxed text-slate-600">
          Integration badges show the supplied health state. Unverified integrations are intentionally not presented as connected.
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0D121D] p-1">
          <button type="button" aria-pressed={kind === "lead"} onClick={() => { setKind("lead"); setSelectedStage("ALL"); }} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${kind === "lead" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white"}`}>
            <Users className="h-3.5 w-3.5" /> Leads <span className="tabular-nums opacity-70">{leads.length}</span>
          </button>
          <button type="button" aria-pressed={kind === "partner"} onClick={() => { setKind("partner"); setSelectedStage("ALL"); }} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${kind === "partner" ? "bg-[#D4AF37] text-[#06080D]" : "text-slate-400 hover:text-white"}`}>
            <Building2 className="h-3.5 w-3.5" /> Partners <span className="tabular-nums opacity-70">{partners.length}</span>
          </button>
        </div>
        <label className="relative block w-full min-w-0 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
          <input value={query} onChange={event => setQuery(event.target.value)} placeholder={kind === "lead" ? "Search leads..." : "Search partners..."} className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#0D121D] pl-9 pr-3 text-xs text-slate-200 outline-none transition-colors placeholder:text-slate-600 focus:border-[#D4AF37]/40" />
        </label>
      </div>

      {kind === "lead" && <PipelineStageCards records={leads} selectedStage={selectedStage} onSelect={setSelectedStage} />}

      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D121D]/70">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">{kind === "lead" ? "Lead register" : "Partner directory"}</p>
            <p className="mt-1 text-xs font-semibold text-slate-200">{filteredRecords.length} records</p>
          </div>
          <span className="text-[9px] font-mono uppercase tracking-wider text-slate-600">Read-only view</span>
        </div>
        <div className="p-2 sm:p-3">
          <BusinessRecordTable records={filteredRecords} kind={kind} onSelect={setSelectedRecord} />
        </div>
      </div>

      <RecordDrawer record={selectedRecord} kind={kind} onClose={() => setSelectedRecord(null)} />
    </section>
  );
}
