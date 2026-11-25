import React, { useState, useEffect } from "react";
import { cn } from "../../../utils/cn";

interface Webinar {
  registration_count?: number;
  id: string;
  title: string;
  slug: string;
  summary: string;
  scheduled_at: string;
  speaker_name?: string;
  speaker_role?: string;
  speaker_image_url?: string;
  cover_image_url?: string;
  event_status: string;
  price_amount: number;
  currency?: string;
  duration_minutes?: number;
  is_paid: boolean;
  capacity?: number;
  recording_url?: string;
  stream_or_join_url?: string;
  co_brand_name?: string;
  co_brand_logo_url?: string;
  co_brand_banner_url?: string;
  about_content?: string;
  learning_points?: string[];
  agenda?: string[];
}

const adminRequest = async (path: string, init?: RequestInit) => {
  const key = sessionStorage.getItem("ifx_admin_key") || "";
  const response = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", "x-admin-key": key, ...(init?.headers || {}) }
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
};

export const WebinarScheduler: React.FC = () => {
  const [webinarsList, setWebinarsList] = useState<Webinar[]>([]);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  // Webinar Scheduler Form State
  const [webinarForm, setWebinarForm] = useState({
    id: "",
    slug: "",
    title: "",
    description: "",
    date_time: "",
    speaker_name: "",
    speaker_role: "",
    speaker_profile_url: "",
    webinar_image_url: "",
    status: "upcoming",
    type: "free",
    price: 0,
    currency: "USD",
    duration_minutes: 60,
    max_attendees: 500,
    recording_url: "",
    streaming_url: "",
    co_brand_name: "",
    co_brand_logo: "",
    co_brand_banner: "",
    about_content: "",
    agenda_text: "",
    learning_points: ["", "", ""],
    q_and_a: [] as any[]
  });
  const [isWebinarFormEditing, setIsWebinarFormEditing] = useState(false);
  const [viewRegistrations, setViewRegistrations] = useState<string | null>(null);
  const [registrations, setRegistrations] = useState<any[]>([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);
  const [registrationsError, setRegistrationsError] = useState("");

  const loadWebinars = async () => {
    setLoading(true);
    try {
      const result = await adminRequest("/api/admin/manage/webinars");
      setWebinarsList(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      console.error("[WebinarScheduler] Load error:", err);
      setFormError(err instanceof Error ? err.message : "Could not load the CRM webinar catalogue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWebinars();
  }, []);

  const loadRegistrations = async (eventId: string) => {
    setViewRegistrations(eventId);
    setRegistrationsLoading(true);
    setRegistrationsError("");
    try {
      const result = await adminRequest(`/api/admin/manage/webinars/${encodeURIComponent(eventId)}/registrations`);
      setRegistrations(Array.isArray(result.data) ? result.data : []);
    } catch (err) {
      setRegistrationsError(err instanceof Error ? err.message : "Could not load registrations.");
      setRegistrations([]);
    } finally {
      setRegistrationsLoading(false);
    }
  };

  const handleSaveWebinar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webinarForm.title || !webinarForm.date_time) return;
    setLoading(true);
    setFormError("");
    setFormSuccess("");

    const advanced_features = {
      learning_points: webinarForm.learning_points.filter(Boolean),
    };

    const generatedSlug = webinarForm.slug.trim() || `${webinarForm.title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${Math.random().toString(36).slice(2, 7)}`;
    const payload = {
      title: webinarForm.title.trim(),
      slug: generatedSlug,
      summary: webinarForm.description.trim(),
      scheduled_at: new Date(webinarForm.date_time).toISOString(),
      speaker_name: webinarForm.speaker_name.trim() || null,
      speaker_role: webinarForm.speaker_role.trim() || null,
      speaker_image_url: webinarForm.speaker_profile_url.trim() || null,
      cover_image_url: webinarForm.webinar_image_url.trim() || null,
      event_status: webinarForm.status,
      price_amount: webinarForm.type === "paid" ? Math.max(0, webinarForm.price || 0) : 0,
      currency: webinarForm.currency.trim().toUpperCase() || "USD",
      duration_minutes: Math.max(1, Number(webinarForm.duration_minutes) || 60),
      is_paid: webinarForm.type === "paid",
      capacity: webinarForm.max_attendees > 0 ? webinarForm.max_attendees : null,
      recording_url: webinarForm.recording_url.trim() || null,
      stream_or_join_url: webinarForm.streaming_url.trim() || null,
      co_brand_name: webinarForm.co_brand_name.trim() || null,
      co_brand_logo_url: webinarForm.co_brand_logo.trim() || null,
      co_brand_banner_url: webinarForm.co_brand_banner.trim() || null,
      about_content: webinarForm.about_content.trim() || null,
      learning_points: advanced_features.learning_points,
      agenda: webinarForm.agenda_text.split("\\n").map((item: string) => item.trim()).filter(Boolean),
      is_published: webinarForm.status !== "draft",
      registration_open: webinarForm.status !== "draft" && webinarForm.status !== "past",
    };

    try {
      if (isWebinarFormEditing && webinarForm.id) {
        await adminRequest(`/api/admin/manage/webinars/${encodeURIComponent(webinarForm.id)}`, { method: "PATCH", body: JSON.stringify(payload) });
      } else {
        await adminRequest("/api/admin/manage/webinars", { method: "POST", body: JSON.stringify(payload) });
      }

      setWebinarForm({
        id: "",
        slug: "",
        title: "",
        description: "",
        date_time: "",
        speaker_name: "",
        speaker_role: "",
        speaker_profile_url: "",
        webinar_image_url: "",
        status: "upcoming",
        type: "free",
        price: 0,
        currency: "USD",
        duration_minutes: 60,
        max_attendees: 500,
        recording_url: "",
        streaming_url: "",
        co_brand_name: "",
        co_brand_logo: "",
        co_brand_banner: "",
        about_content: "",
        agenda_text: "",
        learning_points: ["", "", ""],
        q_and_a: []
      });
      setIsWebinarFormEditing(false);
      setFormSuccess("Webinar saved to the CRM event catalogue.");
      loadWebinars();
    } catch (err) {
      console.error("[WebinarScheduler] Failed saving webinar:", err);
      setFormError(err instanceof Error ? err.message : "The webinar could not be saved. Check database access and migration status.");
    } finally {
      setLoading(false);
    }
  };

  const handleEditWebinar = (web: Webinar) => {
    const learningPts = web.learning_points || ["", "", ""];
    while (learningPts.length < 3) learningPts.push("");

    setWebinarForm({
      id: web.id,
      slug: web.slug || "",
      title: web.title,
      description: web.summary || "",
      date_time: web.scheduled_at ? new Date(web.scheduled_at).toISOString().slice(0, 16) : "",
      speaker_name: web.speaker_name || "",
      speaker_role: web.speaker_role || "",
      speaker_profile_url: web.speaker_image_url || "",
      webinar_image_url: web.cover_image_url || "",
      status: web.event_status || "upcoming",
      type: web.is_paid ? "paid" : "free",
      price: web.price_amount || 0,
      max_attendees: web.capacity || 0,
      recording_url: web.recording_url || "",
      streaming_url: web.stream_or_join_url || "",
      co_brand_name: web.co_brand_name || "",
      co_brand_logo: web.co_brand_logo_url || "",
      co_brand_banner: web.co_brand_banner_url || "",
      about_content: web.about_content || "",
      learning_points: learningPts,
      agenda_text: Array.isArray(web.agenda) ? web.agenda.join("\\n") : "",
      currency: web.currency || "USD",
      duration_minutes: web.duration_minutes || 60,
      q_and_a: []
    });
    setIsWebinarFormEditing(true);
  };

  const handleDeleteWebinar = async (id: string) => {
    if (!confirm("Unpublish this event? Its registrations and CRM history will be retained.")) return;
    setLoading(true);
    try {
      await adminRequest(`/api/admin/manage/webinars/${encodeURIComponent(id)}`, { method: "DELETE" });
      await loadWebinars();
    } catch (err) {
      console.error("[WebinarScheduler] Failed deleting webinar:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
      {/* Webinar Event Form */}
      <form onSubmit={handleSaveWebinar} className="lg:col-span-6 space-y-4 bg-black/40 border border-white/5 p-6 rounded-3xl">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          {isWebinarFormEditing ? "Edit" : "Create"} CRM webinar event
        </h4>
        {formError && <div role="alert" className="rounded-lg border border-red-400/20 bg-red-400/10 p-3 text-xs text-red-200">{formError}</div>}
        {formSuccess && <div role="status" className="rounded-lg border border-emerald-400/20 bg-emerald-400/10 p-3 text-xs text-emerald-200">{formSuccess}</div>}

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Webinar Title *</label>
          <input
            type="text"
            required
            value={webinarForm.title}
            onChange={e => setWebinarForm({ ...webinarForm, title: e.target.value })}
            placeholder="e.g. Gold Algorithmic Masterclass"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none focus:border-[#00A3FF]/50"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Date &amp; Time *</label>
            <input
              type="datetime-local"
              required
              value={webinarForm.date_time}
              onChange={e => setWebinarForm({ ...webinarForm, date_time: e.target.value })}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Event Status</label>
            <select
              value={webinarForm.status}
              onChange={e => setWebinarForm({ ...webinarForm, status: e.target.value })}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none font-bold"
            >
              <option value="upcoming">Upcoming</option>
              <option value="live">Live</option>
              <option value="past">Past / Archived</option>
              <option value="draft">Draft (not public)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Speaker Name</label>
            <input
              type="text"
              value={webinarForm.speaker_name}
              onChange={e => setWebinarForm({ ...webinarForm, speaker_name: e.target.value })}
              placeholder="e.g. Richard Wyckoff"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Speaker Photo URL</label>
            <input
              type="text"
              value={webinarForm.speaker_profile_url}
              onChange={e => setWebinarForm({ ...webinarForm, speaker_profile_url: e.target.value })}
              placeholder="https://..."
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Speaker Role / Credentials</label>
            <input type="text" value={webinarForm.speaker_role} onChange={e => setWebinarForm({ ...webinarForm, speaker_role: e.target.value })} placeholder="e.g. Macro Strategist" className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Duration (minutes)</label>
            <input type="number" min="1" value={webinarForm.duration_minutes} onChange={e => setWebinarForm({ ...webinarForm, duration_minutes: Number(e.target.value) || 1 })} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Capacity</label>
            <input type="number" min="0" value={webinarForm.max_attendees} onChange={e => setWebinarForm({ ...webinarForm, max_attendees: Number(e.target.value) || 0 })} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Currency</label>
            <input type="text" maxLength={3} value={webinarForm.currency} onChange={e => setWebinarForm({ ...webinarForm, currency: e.target.value.toUpperCase() })} placeholder="USD" className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none" />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Price</label>
            <input type="number" min="0" step="0.01" value={webinarForm.price} onChange={e => setWebinarForm({ ...webinarForm, price: Number(e.target.value) || 0 })} disabled={webinarForm.type === "free"} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none" />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Event Type</label>
          <select value={webinarForm.type} onChange={e => setWebinarForm({ ...webinarForm, type: e.target.value })} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none font-bold">
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Webinar Cover Image URL</label>
          <input
            type="text"
            value={webinarForm.webinar_image_url}
            onChange={e => setWebinarForm({ ...webinarForm, webinar_image_url: e.target.value })}
            placeholder="https://..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Streaming URL (Live Embed link)</label>
          <input
            type="text"
            value={webinarForm.streaming_url}
            onChange={e => setWebinarForm({ ...webinarForm, streaming_url: e.target.value })}
            placeholder="https://..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Recording URL (Past/Archive play link)</label>
          <input
            type="text"
            value={webinarForm.recording_url}
            onChange={e => setWebinarForm({ ...webinarForm, recording_url: e.target.value })}
            placeholder="https://..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Co-Brand Partner Name</label>
            <input
              type="text"
              value={webinarForm.co_brand_name}
              onChange={e => setWebinarForm({ ...webinarForm, co_brand_name: e.target.value })}
              placeholder="e.g. Axi Broker"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Co-Brand Logo URL</label>
            <input
              type="text"
              value={webinarForm.co_brand_logo}
              onChange={e => setWebinarForm({ ...webinarForm, co_brand_logo: e.target.value })}
              placeholder="https://..."
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Co-Brand Banner URL</label>
          <input type="url" value={webinarForm.co_brand_banner} onChange={e => setWebinarForm({ ...webinarForm, co_brand_banner: e.target.value })} placeholder="https://..." className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none" />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Syllabus Overview / Description</label>
          <textarea
            rows={2}
            value={webinarForm.description}
            onChange={e => setWebinarForm({ ...webinarForm, description: e.target.value })}
            placeholder="Brief syllabus / outcome statement..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none resize-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Detail Syllabus Syllabus (Markdown / Full content)</label>
          <textarea
            rows={3}
            value={webinarForm.about_content}
            onChange={e => setWebinarForm({ ...webinarForm, about_content: e.target.value })}
            placeholder="Outline of modules and strategies taught..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none resize-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Agenda (one item per line)</label>
          <textarea rows={4} value={webinarForm.agenda_text} onChange={e => setWebinarForm({ ...webinarForm, agenda_text: e.target.value })} placeholder={"09:00 — Market structure\\n09:20 — Risk framework\\n09:40 — Q&A"} className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none resize-y" />
        </div>

        <div className="space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500 block">3 Core Learning Syllabus Taught</label>
          {webinarForm.learning_points.map((pt, i) => (
            <input
              key={i}
              type="text"
              value={pt}
              onChange={e => {
                const next = [...webinarForm.learning_points];
                next[i] = e.target.value;
                setWebinarForm({ ...webinarForm, learning_points: next });
              }}
              placeholder={`Learning Point 0${i + 1}`}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          ))}
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-3 bg-[#00A3FF] hover:bg-[#008BE3] text-black font-black text-[10px] uppercase tracking-widest rounded-xl transition-all disabled:opacity-50"
          >
            {isWebinarFormEditing ? "Save event changes" : "Create event"}
          </button>
          {isWebinarFormEditing && (
            <button
              type="button"
              onClick={() => {
                setIsWebinarFormEditing(false);
                setWebinarForm({
                  id: "",
                  slug: "",
                  title: "",
                  description: "",
                  date_time: "",
                  speaker_name: "",
                  speaker_role: "",
                  speaker_profile_url: "",
                  webinar_image_url: "",
                  status: "upcoming",
                  type: "free",
                  price: 0,
                  currency: "USD",
                  duration_minutes: 60,
                  max_attendees: 500,
                  recording_url: "",
                  streaming_url: "",
                  co_brand_name: "",
                  co_brand_logo: "",
                  co_brand_banner: "",
                  about_content: "",
                  agenda_text: "",
                  learning_points: ["", "", ""],
                  q_and_a: []
                });
              }}
              className="px-4 py-3 bg-white/5 text-white text-[10px] font-black uppercase tracking-widest rounded-xl"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Webinar Event list */}
      <div className="lg:col-span-6 space-y-3">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          Upcoming &amp; Past Webinars ({webinarsList.length})
        </h4>
        <div className="space-y-2 max-h-[750px] overflow-y-auto pr-2 scrollbar-none">
          {webinarsList.map(item => (
            <div key={item.id} className="p-4 bg-zinc-900 border border-white/5 rounded-2xl flex flex-col gap-3 group">
              <div className="flex items-center justify-between">
                <span className={cn(
                  "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border",
                  item.event_status === "live" ? "text-red-400 bg-red-400/10 border-red-400/20" :
                  item.event_status === "past" ? "text-gray-400 bg-zinc-800 border-zinc-700" :
                  "text-emerald-400 bg-emerald-400/10 border-emerald-400/20"
                )}>
                  {item.event_status}
                </span>
                <span className="text-[9px] text-gray-500 font-mono">{new Date(item.scheduled_at).toLocaleDateString()}</span>
              </div>
              <div>
                <div className="text-xs font-black text-white uppercase tracking-tight">{item.title}</div>
                <div className="text-[10px] text-gray-500 mt-1">Speaker: {item.speaker_name || "N/A"}</div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                <button
                  onClick={() => void loadRegistrations(item.id)}
                  className="px-3 py-1.5 bg-[#D6B46A]/10 hover:bg-[#D6B46A]/20 rounded-lg text-[10px] font-black uppercase text-[#D6B46A] transition-all"
                >
                  Registrations
                </button>
                <button
                  onClick={() => handleEditWebinar(item)}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase text-white transition-all"
                >
                  Edit Details
                </button>
                <button
                  disabled={loading}
                  onClick={() => handleDeleteWebinar(item.id)}
                  className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-[10px] font-black uppercase text-red-400 transition-all disabled:opacity-50"
                >
                  Unpublish
                </button>
              </div>
            </div>
          ))}
          {!loading && webinarsList.length === 0 && (
            <div className="py-12 text-center border border-dashed border-white/5 rounded-2xl text-[10px] text-gray-500 uppercase tracking-widest font-black">
              No webinars scheduled.
            </div>
          )}
        </div>
        {viewRegistrations && <div className="rounded-2xl border border-[#D6B46A]/20 bg-black/50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h5 className="text-xs font-black uppercase tracking-wider text-white">Registration ledger</h5><p className="mt-1 text-[10px] text-gray-500">Private attendee information — visible to authorised CRM administrators only.</p></div>
            <button type="button" onClick={() => { setViewRegistrations(null); setRegistrations([]); }} className="rounded-lg border border-white/10 px-3 py-1.5 text-[10px] text-gray-300">Close</button>
          </div>
          {registrationsLoading ? <p className="py-6 text-center text-xs text-gray-500">Loading attendee records…</p> : registrationsError ? <p role="alert" className="mt-4 text-xs text-red-300">{registrationsError}</p> : registrations.length === 0 ? <p className="py-6 text-center text-xs text-gray-500">No registrations recorded for this event.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-[10px]"><thead className="text-gray-500"><tr><th className="pb-2">Attendee</th><th className="pb-2">Email</th><th className="pb-2">Segment</th><th className="pb-2">Registered</th><th className="pb-2">Attended</th></tr></thead><tbody>{registrations.map(row => <tr key={row.id} className="border-t border-white/5 text-gray-300"><td className="py-2">{row.full_name || "Trader"}</td><td className="py-2">{row.email}</td><td className="py-2 uppercase">{row.trading_segment || "—"}</td><td className="py-2">{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</td><td className="py-2">{row.attended ? "Yes" : "No"}</td></tr>)}</tbody></table></div>}
        </div>}
      </div>
    </div>
  );
};
