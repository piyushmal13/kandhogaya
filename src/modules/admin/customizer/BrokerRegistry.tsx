import React, { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabase";

interface Broker {
  id: string;
  name: string;
  logo_url: string;
  website_url: string;
  tagline: string;
  description: string;
  is_active: boolean;
}

export const BrokerRegistry: React.FC = () => {
  const [brokersList, setBrokersList] = useState<Broker[]>([]);
  const [loading, setLoading] = useState(false);

  // Broker Master Registry Form State
  const [brokerForm, setBrokerForm] = useState({
    id: "",
    name: "",
    logo_url: "",
    website_url: "",
    tagline: "",
    description: "",
    is_active: true
  });
  const [isBrokerEditing, setIsBrokerEditing] = useState(false);

  const loadBrokers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("brokers")
        .select("*")
        .order("name", { ascending: true });
      if (error) throw error;
      setBrokersList(data || []);
    } catch (err) {
      console.error("[BrokerRegistry] Load error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrokers();
  }, []);

  const handleSaveBroker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!brokerForm.name || !brokerForm.logo_url) return;
    setLoading(true);

    const payload = {
      name: brokerForm.name,
      logo_url: brokerForm.logo_url,
      website_url: brokerForm.website_url,
      tagline: brokerForm.tagline,
      description: brokerForm.description,
      is_active: brokerForm.is_active,
      updated_at: new Date().toISOString()
    };

    try {
      if (isBrokerEditing && brokerForm.id) {
        const { error } = await supabase
          .from("brokers")
          .update(payload)
          .eq("id", brokerForm.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("brokers")
          .insert([payload]);
        if (error) throw error;
      }

      setBrokerForm({
        id: "",
        name: "",
        logo_url: "",
        website_url: "",
        tagline: "",
        description: "",
        is_active: true
      });
      setIsBrokerEditing(false);
      loadBrokers();
    } catch (err) {
      console.error("[BrokerRegistry] Save broker failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditBroker = (broker: Broker) => {
    setBrokerForm({
      id: broker.id,
      name: broker.name,
      logo_url: broker.logo_url,
      website_url: broker.website_url || "",
      tagline: broker.tagline || "",
      description: broker.description || "",
      is_active: broker.is_active ?? true
    });
    setIsBrokerEditing(true);
  };

  const handleDeleteBroker = async (id: string) => {
    if (!confirm("Are you sure you want to delete this broker from the master registry? It will not delete linked sponsorships but they will lose connection reference.")) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("brokers")
        .delete()
        .eq("id", id);
      if (error) throw error;
      loadBrokers();
    } catch (err) {
      console.error("[BrokerRegistry] Delete broker failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
      {/* Broker Form */}
      <form onSubmit={handleSaveBroker} className="lg:col-span-5 space-y-4 bg-black/40 border border-white/5 p-6 rounded-3xl">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          {isBrokerEditing ? "Modify" : "Register"} Master Sponsor Broker
        </h4>
        
        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Broker Name *</label>
          <input
            type="text"
            required
            value={brokerForm.name}
            onChange={e => setBrokerForm({ ...brokerForm, name: e.target.value })}
            placeholder="e.g. Pepperstone"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Logo Image URL (Or local SVG path like /vantage.svg) *</label>
          <input
            type="text"
            required
            value={brokerForm.logo_url}
            onChange={e => setBrokerForm({ ...brokerForm, logo_url: e.target.value })}
            placeholder="/vantage.svg or https://..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">CPA / Referral Website URL</label>
          <input
            type="url"
            value={brokerForm.website_url}
            onChange={e => setBrokerForm({ ...brokerForm, website_url: e.target.value })}
            placeholder="https://..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Ad Tagline / Accent Badge</label>
          <input
            type="text"
            value={brokerForm.tagline}
            onChange={e => setBrokerForm({ ...brokerForm, tagline: e.target.value })}
            placeholder="e.g. Raw Spreads Partner"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">CPA Ad Description</label>
          <textarea
            rows={2}
            value={brokerForm.description}
            onChange={e => setBrokerForm({ ...brokerForm, description: e.target.value })}
            placeholder="Describe spreads, leverage, or key benefits..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all resize-none"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-3 bg-[#00A3FF] hover:bg-[#008BE3] text-black font-black text-[10px] uppercase tracking-widest rounded-xl transition-all disabled:opacity-50"
          >
            {isBrokerEditing ? "Update Broker" : "Register Broker"}
          </button>
          {isBrokerEditing && (
            <button
              type="button"
              onClick={() => {
                setIsBrokerEditing(false);
                setBrokerForm({
                  id: "",
                  name: "",
                  logo_url: "",
                  website_url: "",
                  tagline: "",
                  description: "",
                  is_active: true
                });
              }}
              className="px-4 py-3 bg-white/5 text-white text-[10px] font-black uppercase tracking-widest rounded-xl"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Master Registry List */}
      <div className="lg:col-span-7 space-y-3">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          Registered Broker pool ({brokersList.length})
        </h4>
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-2 scrollbar-none">
          {brokersList.map(item => (
            <div key={item.id} className="p-4 bg-zinc-900 border border-white/5 rounded-2xl flex items-center justify-between gap-4 group">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-black border border-white/10 flex items-center justify-center p-1.5 shrink-0 overflow-hidden relative">
                  <img src={item.logo_url} alt="" className="w-full h-full object-contain rounded" />
                </div>
                <div>
                  <div className="text-xs font-black text-white uppercase tracking-tight">{item.name}</div>
                  <div className="text-[10px] text-gray-500 line-clamp-1">{item.tagline || "Broker Sponsor"}</div>
                  <div className="text-[9px] text-[#00A3FF] font-mono truncate max-w-[200px]">{item.website_url}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleEditBroker(item)}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase text-white transition-all"
                >
                  Edit
                </button>
                <button
                  onClick={() => handleDeleteBroker(item.id)}
                  className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-[10px] font-black uppercase text-red-400 transition-all"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {!loading && brokersList.length === 0 && (
            <div className="py-12 text-center border border-dashed border-white/5 rounded-2xl text-[10px] text-gray-500 uppercase tracking-widest font-black">
              No brokers registered.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
