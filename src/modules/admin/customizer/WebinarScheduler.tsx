import React, { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabase";
import { cn } from "../../../utils/cn";

interface Webinar {
  id: string;
  title: string;
  description: string;
  date_time: string;
  speaker_name: string;
  speaker_role?: string;
  speaker_profile_url?: string;
  webinar_image_url?: string;
  status: string;
  type: string;
  price: number;
  max_attendees: number;
  recording_url?: string;
  streaming_url?: string;
  co_brand_name?: string;
  co_brand_logo?: string;
  co_brand_banner?: string;
  about_content?: string;
  advanced_features?: {
    learning_points?: string[];
  };
  q_and_a?: any[];
}

export const WebinarScheduler: React.FC = () => {
  const [webinarsList, setWebinarsList] = useState<Webinar[]>([]);
  const [loading, setLoading] = useState(false);

  // Webinar Scheduler Form State
  const [webinarForm, setWebinarForm] = useState({
    id: "",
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
    max_attendees: 500,
    recording_url: "",
    streaming_url: "",
    co_brand_name: "",
    co_brand_logo: "",
    co_brand_banner: "",
    about_content: "",
    learning_points: ["", "", ""],
    q_and_a: [] as any[]
  });
  const [isWebinarFormEditing, setIsWebinarFormEditing] = useState(false);

  const loadWebinars = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("webinars")
        .select("*")
        .order("date_time", { ascending: false });
      if (error) throw error;
      setWebinarsList(data || []);
    } catch (err) {
      console.error("[WebinarScheduler] Load error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWebinars();
  }, []);

  const handleSaveWebinar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webinarForm.title || !webinarForm.date_time) return;
    setLoading(true);

    const advanced_features = {
      learning_points: webinarForm.learning_points.filter(Boolean),
    };

    const payload = {
      title: webinarForm.title,
      description: webinarForm.description,
      date_time: new Date(webinarForm.date_time).toISOString(),
      speaker_name: webinarForm.speaker_name,
      speaker_role: webinarForm.speaker_role,
      status: webinarForm.status,
      type: webinarForm.type,
      price: webinarForm.price || 0,
      is_paid: webinarForm.type === "paid",
      max_attendees: webinarForm.max_attendees || 500,
      recording_url: webinarForm.recording_url,
      streaming_url: webinarForm.streaming_url,
      co_brand_name: webinarForm.co_brand_name,
      co_brand_logo: webinarForm.co_brand_logo,
      co_brand_banner: webinarForm.co_brand_banner,
      about_content: webinarForm.about_content,
      speaker_profile_url: webinarForm.speaker_profile_url,
      webinar_image_url: webinarForm.webinar_image_url,
      advanced_features,
    };

    try {
      if (isWebinarFormEditing && webinarForm.id) {
        const { error } = await supabase
          .from("webinars")
          .update(payload)
          .eq("id", webinarForm.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("webinars")
          .insert([payload]);
        if (error) throw error;
      }

      setWebinarForm({
        id: "",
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
        max_attendees: 500,
        recording_url: "",
        streaming_url: "",
        co_brand_name: "",
        co_brand_logo: "",
        co_brand_banner: "",
        about_content: "",
        learning_points: ["", "", ""],
        q_and_a: []
      });
      setIsWebinarFormEditing(false);
      loadWebinars();
    } catch (err) {
      console.error("[WebinarScheduler] Failed saving webinar:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditWebinar = (web: Webinar) => {
    const learningPts = web.advanced_features?.learning_points || ["", "", ""];
    while (learningPts.length < 3) learningPts.push("");

    setWebinarForm({
      id: web.id,
      title: web.title,
      description: web.description || "",
      date_time: web.date_time ? new Date(web.date_time).toISOString().slice(0, 16) : "",
      speaker_name: web.speaker_name || "",
      speaker_role: web.speaker_role || "",
      speaker_profile_url: web.speaker_profile_url || "",
      webinar_image_url: web.webinar_image_url || "",
      status: web.status || "upcoming",
      type: web.type || "free",
      price: web.price || 0,
      max_attendees: web.max_attendees || 500,
      recording_url: web.recording_url || "",
      streaming_url: web.streaming_url || "",
      co_brand_name: web.co_brand_name || "",
      co_brand_logo: web.co_brand_logo || "",
      co_brand_banner: web.co_brand_banner || "",
      about_content: web.about_content || "",
      learning_points: learningPts,
      q_and_a: web.q_and_a || []
    });
    setIsWebinarFormEditing(true);
  };

  const handleDeleteWebinar = async (id: string) => {
    if (!confirm("Are you sure you want to delete this webinar? This will remove all registrations and sponsors.")) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("webinars")
        .delete()
        .eq("id", id);
      if (error) throw error;
      loadWebinars();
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
          {isWebinarFormEditing ? "Modify" : "Schedule"} Webinar Event
        </h4>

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
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Event Type</label>
            <select
              value={webinarForm.type}
              onChange={e => setWebinarForm({ ...webinarForm, type: e.target.value })}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none font-bold"
            >
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Price (if Paid)</label>
            <input
              type="number"
              value={webinarForm.price}
              onChange={e => setWebinarForm({ ...webinarForm, price: parseFloat(e.target.value) || 0 })}
              disabled={webinarForm.type === "free"}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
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
            {isWebinarFormEditing ? "Update Webinar" : "Create Masterclass"}
          </button>
          {isWebinarFormEditing && (
            <button
              type="button"
              onClick={() => {
                setIsWebinarFormEditing(false);
                setWebinarForm({
                  id: "",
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
                  max_attendees: 500,
                  recording_url: "",
                  streaming_url: "",
                  co_brand_name: "",
                  co_brand_logo: "",
                  co_brand_banner: "",
                  about_content: "",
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
                  item.status === "live" ? "text-red-400 bg-red-400/10 border-red-400/20" :
                  item.status === "past" ? "text-gray-400 bg-zinc-800 border-zinc-700" :
                  "text-emerald-400 bg-emerald-400/10 border-emerald-400/20"
                )}>
                  {item.status}
                </span>
                <span className="text-[9px] text-gray-500 font-mono">{new Date(item.date_time).toLocaleDateString()}</span>
              </div>
              <div>
                <div className="text-xs font-black text-white uppercase tracking-tight">{item.title}</div>
                <div className="text-[10px] text-gray-500 mt-1">Speaker: {item.speaker_name || "N/A"}</div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-white/5">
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
                  Delete Event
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
      </div>
    </div>
  );
};
