import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, ShieldCheck, Trash2, Users } from "lucide-react";
import { CRM_PERMISSION_OPTIONS, getAdminAuthHeaders } from "../../lib/adminAuth";

export interface StaffSeatRecord {
  id: string;
  full_name: string;
  email: string;
  role: string;
  desk_region: string;
  permissions?: string[];
  active: boolean;
}

const ROLE_PERMISSION_PRESETS: Record<string, string[]> = {
  OWNER: ["all"],
  ADMIN: ["all"],
  COO: ["dashboard", "leads", "sponsors", "analytics", "ai_ops", "broadcast", "webinars", "courses", "coupons"],
  OPERATIONS: ["dashboard", "leads", "sponsors", "webinars", "courses", "coupons", "analytics"],
  BUSINESS_HEAD: ["dashboard", "sponsors", "leads", "algos", "analytics", "coupons"],
  GROWTH_MANAGER: ["dashboard", "leads", "sponsors", "broadcast", "blogs", "courses", "analytics", "webinars"],
  COURSE_MANAGER: ["dashboard", "courses", "webinars", "blogs", "analytics"],
  SALES: ["dashboard", "leads", "algos"],
  MARKETING: ["dashboard", "sponsors", "leads", "webinars", "broadcast"],
  DESIGNER: ["dashboard", "sponsors", "webinars", "blogs"],
  BDM_BROKER: ["dashboard", "sponsors", "leads"],
  SPONSOR_MANAGER: ["dashboard", "sponsors", "leads"],
  WEBINAR_MANAGER: ["dashboard", "webinars", "leads"],
  ACCOUNT_MANAGER: ["dashboard", "leads", "coupons", "webinars"],
  CONTENT_EDITOR: ["dashboard", "blogs", "courses", "broadcast", "webinars"],
  QUANT_ANALYST: ["dashboard", "algos", "blogs", "courses"],
  SUPPORT: ["dashboard", "leads", "coupons", "analytics"],
};

export const TeamAccessManager: React.FC<{ ownerEmail?: string | null }> = ({ ownerEmail }) => {
  const [seats, setSeats] = useState<StaffSeatRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [newSeat, setNewSeat] = useState({
    full_name: "",
    email: "",
    role: "SALES",
    desk_region: "Global",
    permissions: ROLE_PERMISSION_PRESETS.SALES,
  });

  const loadSeats = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/ops/overview-hub", {
        headers: getAdminAuthHeaders(),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.data?.staff_seats)) {
        setSeats(json.data.staff_seats);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSeats();
  }, [loadSeats]);

  const handleSaveSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/ops/team-seats", {
        method: "POST",
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(newSeat),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setFeedback(`Saved seat & permissions for ${json.data?.email || newSeat.email} (${newSeat.role}).`);
        setNewSeat({
          full_name: "",
          email: "",
          role: "SALES",
          desk_region: "Global",
          permissions: ROLE_PERMISSION_PRESETS.SALES,
        });
        await loadSeats();
      } else {
        setFeedback(json?.error || "Unable to assign employee seat.");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setFeedback(null);
    const res = await fetch(`/api/admin/ops/team-seats/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: getAdminAuthHeaders(),
    });
    if (res.ok) {
      setFeedback("Seat revoked cleanly.");
      await loadSeats();
    }
  };

  const filteredSeats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return seats;
    return seats.filter(
      (s) =>
        s.full_name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.desk_region.toLowerCase().includes(q)
    );
  }, [seats, search]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0D121D] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 p-2.5 text-[#D4AF37]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
              Master Owner Authority
            </div>
            <div className="text-sm font-bold text-[#F8FAFC] mt-0.5">
              {ownerEmail || "piyushmal1301@gmail.com"} · OWNER (Full Access Locked)
            </div>
            <p className="text-xs text-[#CBD5E1] mt-1">
              Employees sign in at <span className="font-mono text-[#38BDF8]">/admin</span> via email or Google OAuth and see only the CRM modules granted to their seat below.
            </p>
          </div>
        </div>
        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-300">
          {seats.length} Active Seat{seats.length === 1 ? "" : "s"}
        </span>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#38BDF8]/35 bg-[#0D121D] px-4 py-3 font-mono text-xs text-white flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleSaveSeat(e)}
          className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-4"
        >
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-white">
            <Users className="h-4 w-4 text-[#D4AF37]" /> Add / Update Employee Seat
          </div>

          <div className="space-y-3">
            <input
              required
              placeholder="Employee Full Name"
              value={newSeat.full_name}
              onChange={(e) => setNewSeat({ ...newSeat, full_name: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
            />
            <input
              required
              type="email"
              placeholder="Work Email (Google / Email login)"
              value={newSeat.email}
              onChange={(e) => setNewSeat({ ...newSeat, email: e.target.value })}
              className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
            />
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={newSeat.role}
                onChange={(e) => {
                  const nextRole = e.target.value;
                  setNewSeat({
                    ...newSeat,
                    role: nextRole,
                    permissions: ROLE_PERMISSION_PRESETS[nextRole] || ["dashboard", "leads"],
                  });
                }}
                className="rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-white"
              >
                <option value="SALES">Sales Team (Leads &amp; Algo)</option>
                <option value="MARKETING">Marketing (Ads, Sponsors, Events)</option>
                <option value="COURSE_MANAGER">Courses &amp; Curriculum Manager</option>
                <option value="WEBINAR_MANAGER">Webinar &amp; Event Manager</option>
                <option value="BDM_BROKER">Broker Partnerships BDM</option>
                <option value="SPONSOR_MANAGER">Sponsor &amp; Ad Manager</option>
                <option value="ACCOUNT_MANAGER">Account Manager</option>
                <option value="CONTENT_EDITOR">Courses &amp; Editorial Desk</option>
                <option value="QUANT_ANALYST">Quant / MQL5 Engineer</option>
                <option value="DESIGNER">Brand &amp; Creative Designer</option>
                <option value="SUPPORT">Trader Support &amp; Pro</option>
                <option value="COO">COO / Operations Lead</option>
                <option value="OPERATIONS">Operations Desk</option>
                <option value="BUSINESS_HEAD">Business Head</option>
                <option value="GROWTH_MANAGER">Growth &amp; Organic Reach Lead</option>
                <option value="ADMIN">Full Admin</option>
                <option value="OWNER">Co-Owner</option>
              </select>
              <input
                placeholder="Desk Region (Global / Dubai / EU)"
                value={newSeat.desk_region}
                onChange={(e) => setNewSeat({ ...newSeat, desk_region: e.target.value })}
                className="rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-white"
              />
            </div>

            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                Granular Module Permissions
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CRM_PERMISSION_OPTIONS.map((perm) => {
                  const isAll = newSeat.permissions.includes("all");
                  const checked = isAll || newSeat.permissions.includes(perm.id);
                  return (
                    <button
                      key={perm.id}
                      type="button"
                      onClick={() =>
                        setNewSeat((prev) => {
                          const base = prev.permissions.includes("all")
                            ? CRM_PERMISSION_OPTIONS.map((o) => o.id)
                            : prev.permissions;
                          return {
                            ...prev,
                            permissions: base.includes(perm.id)
                              ? base.filter((p) => p !== perm.id)
                              : [...base, perm.id],
                          };
                        })
                      }
                      className={`rounded-md border px-2 py-1 font-mono text-[10px] transition cursor-pointer ${
                        checked
                          ? "border-[#D4AF37]/60 bg-[#D4AF37]/15 text-[#D4AF37]"
                          : "border-white/10 bg-[#06080D] text-slate-400 hover:text-white"
                      }`}
                    >
                      {checked ? "✓ " : ""}
                      {perm.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#e5c452] disabled:opacity-50 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {saving ? "Saving Seat..." : "Grant / Update CRM Seat"}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0D121D] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
              Team Directory &amp; Role Scopes
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter team member..."
                className="w-full rounded-lg border border-white/15 bg-[#06080D] py-1.5 pl-8 pr-3 text-xs text-white"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center font-mono text-xs text-slate-400">Loading staff roster...</div>
          ) : filteredSeats.length === 0 ? (
            <div className="py-10 text-center font-mono text-xs text-slate-400">
              No matching team seats found. Use the form to delegate access cleanly.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06] max-h-[420px] overflow-y-auto">
              {filteredSeats.map((seat) => {
                const isCanonicalOwner = seat.email.toLowerCase() === "piyushmal1301@gmail.com";
                return (
                  <div key={seat.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{seat.full_name}</span>
                        <span className="rounded bg-[#D4AF37]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D4AF37]">
                          {seat.role}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">{seat.desk_region}</span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-300 truncate">{seat.email}</div>
                      {seat.permissions && seat.permissions.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {seat.permissions.map((perm) => (
                            <span
                              key={perm}
                              className="rounded border border-white/10 bg-[#06080D] px-1.5 py-0.5 font-mono text-[9px] text-[#38BDF8]"
                            >
                              {perm}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {!isCanonicalOwner && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setNewSeat({
                              full_name: seat.full_name,
                              email: seat.email,
                              role: seat.role,
                              desk_region: seat.desk_region || "Global",
                              permissions:
                                Array.isArray(seat.permissions) && seat.permissions.length > 0
                                  ? seat.permissions
                                  : ROLE_PERMISSION_PRESETS[seat.role] || ["dashboard", "leads"],
                            })
                          }
                          title="Load employee into permission editor"
                          className="rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-1.5 font-mono text-[10px] font-bold text-[#F8FAFC] hover:border-[#D4AF37] cursor-pointer"
                        >
                          Edit Access
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRevoke(seat.id)}
                          title="Revoke CRM access"
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer inline-flex items-center gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Revoke
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
