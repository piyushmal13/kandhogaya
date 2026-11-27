import React, { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabase";
import { fetchPartnerTrackingUrl, setCachedPartnerTrackingUrl } from "../../../lib/partnerLink";

interface PartnerBanner {
  id: string;
  title: string;
  description: string;
  image_url: string;
  link_url: string;
  placement: string;
  priority: number;
}

export const PartnerManager: React.FC = () => {
  const [partnerBanners, setPartnerBanners] = useState<PartnerBanner[]>([]);
  const [loading, setLoading] = useState(false);
  const [globalPartnerLink, setGlobalPartnerLink] = useState("");
  const [partnerLinkStatus, setPartnerLinkStatus] = useState("");

  useEffect(() => {
    void fetchPartnerTrackingUrl().then((url) => setGlobalPartnerLink(url === "/partners" ? "" : url));
  }, []);

  const handleSaveGlobalPartnerLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setPartnerLinkStatus("Saving...");
    setCachedPartnerTrackingUrl(globalPartnerLink);
    try {
      const adminKey = localStorage.getItem("ifx_admin_key") || sessionStorage.getItem("ifx_admin_key") || "";
      const res = await fetch("/api/admin/partner-link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(adminKey ? { "x-admin-key": adminKey } : {}),
        },
        body: JSON.stringify({ url: globalPartnerLink }),
      });
      if (res.ok) {
        setPartnerLinkStatus("Saved & synced across site.");
      } else {
        setPartnerLinkStatus("Saved locally (enter x-admin-key to persist server-wide).");
      }
    } catch {
      setPartnerLinkStatus("Saved locally.");
    }
  };
  
  // Partner Form State
  const [partnerForm, setPartnerForm] = useState({
    id: "",
    title: "",
    description: "",
    image_url: "",
    link_url: "",
    placement: "partner",
    priority: 1,
  });
  const [isPartnerEditing, setIsPartnerEditing] = useState(false);

  const loadPartners = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("banners")
        .select("*")
        .eq("placement", "partner")
        .order("priority", { ascending: true });
      if (error) throw error;
      setPartnerBanners(data || []);
    } catch (err) {
      console.error("[PartnerManager] Load error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPartners();
  }, []);

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerForm.title || !partnerForm.image_url) return;
    setLoading(true);

    const payload = {
      title: partnerForm.title,
      description: partnerForm.description,
      image_url: partnerForm.image_url,
      link_url: partnerForm.link_url,
      placement: "partner",
      priority: partnerForm.priority,
      is_active: true
    };

    try {
      if (isPartnerEditing && partnerForm.id) {
        const { error } = await supabase
          .from("banners")
          .update(payload)
          .eq("id", partnerForm.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("banners")
          .insert([payload]);
        if (error) throw error;
      }

      setPartnerForm({
        id: "",
        title: "",
        description: "",
        image_url: "",
        link_url: "",
        placement: "partner",
        priority: partnerForm.priority + 1,
      });
      setIsPartnerEditing(false);
      loadPartners();
    } catch (err) {
      console.error("[PartnerManager] Save partner failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditPartner = (partner: PartnerBanner) => {
    setPartnerForm({
      id: partner.id,
      title: partner.title || "",
      description: partner.description || "",
      image_url: partner.image_url || "",
      link_url: partner.link_url || "",
      placement: "partner",
      priority: partner.priority || 1,
    });
    setIsPartnerEditing(true);
  };

  const handleDeletePartner = async (id: string) => {
    if (!confirm("Are you sure you want to delete this partner?")) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("banners")
        .delete()
        .eq("id", id);
      if (error) throw error;
      loadPartners();
    } catch (err) {
      console.error("[PartnerManager] Delete partner failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Single Partner Tracking Link Slot */}
      <form
        onSubmit={handleSaveGlobalPartnerLink}
        className="bg-black/40 border border-[#D4AF37]/30 p-5 rounded-3xl flex flex-col md:flex-row md:items-end gap-4"
      >
        <div className="flex-1 space-y-1">
          <label className="text-[10px] font-black uppercase tracking-widest text-[#D4AF37]">
            Single Partner Tracking Link Slot (Academy &amp; Broker Unlock CTA)
          </label>
          <input
            type="url"
            value={globalPartnerLink}
            onChange={(e) => setGlobalPartnerLink(e.target.value)}
            placeholder="https://your-broker-partner.com/?ref=ifxtrades"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#D4AF37]"
          />
          {partnerLinkStatus && (
            <p className="text-[11px] text-emerald-400 pt-1">{partnerLinkStatus}</p>
          )}
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#e6c86e] text-[#06080D] text-xs font-black uppercase tracking-wider cursor-pointer shrink-0"
        >
          Save Partner Link
        </button>
      </form>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Partner Form */}
      <form onSubmit={handleSavePartner} className="lg:col-span-5 space-y-4 bg-black/40 border border-white/5 p-6 rounded-3xl">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          {isPartnerEditing ? "Modify" : "Create"} Home Integration Partner
        </h4>
        
        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Partner Name *</label>
          <input
            type="text"
            required
            value={partnerForm.title}
            onChange={e => setPartnerForm({ ...partnerForm, title: e.target.value })}
            placeholder="e.g. MetaTrader 5"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Category Label</label>
          <input
            type="text"
            value={partnerForm.description}
            onChange={e => setPartnerForm({ ...partnerForm, description: e.target.value })}
            placeholder="e.g. Trading Platform"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Logo Image URL *</label>
          <input
            type="url"
            required
            value={partnerForm.image_url}
            onChange={e => setPartnerForm({ ...partnerForm, image_url: e.target.value })}
            placeholder="https://..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Referral Link URL</label>
          <input
            type="url"
            value={partnerForm.link_url}
            onChange={e => setPartnerForm({ ...partnerForm, link_url: e.target.value })}
            placeholder="https://..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Sort Priority</label>
          <input
            type="number"
            value={partnerForm.priority}
            onChange={e => setPartnerForm({ ...partnerForm, priority: parseInt(e.target.value) || 1 })}
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-3 bg-[#00A3FF] hover:bg-[#008BE3] text-black font-black text-[10px] uppercase tracking-widest rounded-xl transition-all disabled:opacity-50"
          >
            {isPartnerEditing ? "Update Partner" : "Add Partner"}
          </button>
          {isPartnerEditing && (
            <button
              type="button"
              onClick={() => {
                setIsPartnerEditing(false);
                setPartnerForm({
                  id: "",
                  title: "",
                  description: "",
                  image_url: "",
                  link_url: "",
                  placement: "partner",
                  priority: 1
                });
              }}
              className="px-4 py-3 bg-white/5 text-white text-[10px] font-black uppercase tracking-widest rounded-xl"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Partner List */}
      <div className="lg:col-span-7 space-y-3">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          Active Partners ({partnerBanners.length})
        </h4>
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-2 scrollbar-none">
          {partnerBanners.map(item => (
            <div key={item.id} className="p-4 bg-zinc-900 border border-white/5 rounded-2xl flex items-center justify-between gap-4 group">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-black border border-white/10 flex items-center justify-center p-1.5 shrink-0 overflow-hidden relative">
                  <img src={item.image_url} alt="" className="w-full h-full object-contain rounded" />
                </div>
                <div>
                  <div className="text-xs font-black text-white uppercase tracking-tight">{item.title}</div>
                  <div className="text-[10px] text-gray-500">{item.description}</div>
                  <div className="text-[9px] text-zinc-600 font-mono">Priority: {item.priority}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleEditPartner(item)}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase text-white transition-all"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDeletePartner(item.id)}
                  className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-[10px] font-black uppercase text-red-400 transition-all"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!loading && partnerBanners.length === 0 && (
            <div className="py-12 text-center border border-dashed border-white/5 rounded-2xl text-[10px] text-gray-500 uppercase tracking-widest font-black">
              No partners configured.
            </div>
          )}
        </div>
      </div>
    </div>
    </div>
  );
};
