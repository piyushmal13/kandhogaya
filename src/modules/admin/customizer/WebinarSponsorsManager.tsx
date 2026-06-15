import React, { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabase";

interface Webinar {
  id: string;
  title: string;
  sponsor_logos?: any;
}

interface Broker {
  id: string;
  name: string;
  logo_url: string;
  website_url: string;
}

interface WebinarSponsor {
  id: string;
  webinar_id: string;
  name: string;
  tier: string;
  logo_url: string;
  website_url: string;
}

export const WebinarSponsorsManager: React.FC = () => {
  const [webinarsList, setWebinarsList] = useState<Webinar[]>([]);
  const [brokersList, setBrokersList] = useState<Broker[]>([]);
  const [webinarSponsorsList, setWebinarSponsorsList] = useState<WebinarSponsor[]>([]);
  
  const [selectedWebinarId, setSelectedWebinarId] = useState("");
  const [selectedBrokerIdForWebinar, setSelectedBrokerIdForWebinar] = useState("");
  const [webinarSponsorTier, setWebinarSponsorTier] = useState("Headline");
  const [loading, setLoading] = useState(false);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      // Fetch webinars
      const { data: webData } = await supabase
        .from("webinars")
        .select("id, title, sponsor_logos")
        .order("date_time", { ascending: false });
      setWebinarsList(webData || []);
      if (webData && webData.length > 0) {
        setSelectedWebinarId(webData[0].id);
      }

      // Fetch brokers
      const { data: brokersData } = await supabase
        .from("brokers")
        .select("id, name, logo_url, website_url")
        .order("name", { ascending: true });
      setBrokersList(brokersData || []);
      if (brokersData && brokersData.length > 0) {
        setSelectedBrokerIdForWebinar(brokersData[0].id);
      }
    } catch (err) {
      console.error("[WebinarSponsorsManager] Initial load error:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadWebinarSponsors = async (webinarId: string) => {
    if (!webinarId) return;
    try {
      const { data, error } = await supabase
        .from("webinar_sponsors")
        .select("*")
        .eq("webinar_id", webinarId);
      if (error) throw error;
      setWebinarSponsorsList(data || []);
    } catch (err) {
      console.error("[WebinarSponsorsManager] Failed loading webinar sponsors:", err);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedWebinarId) {
      loadWebinarSponsors(selectedWebinarId);
    }
  }, [selectedWebinarId]);

  const handleAddWebinarSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWebinarId || !selectedBrokerIdForWebinar) return;
    setLoading(true);
    try {
      const broker = brokersList.find(b => b.id === selectedBrokerIdForWebinar);
      if (!broker) return;

      const { error } = await supabase
        .from("webinar_sponsors")
        .insert([{
          webinar_id: selectedWebinarId,
          name: broker.name,
          tier: webinarSponsorTier,
          logo_url: broker.logo_url,
          website_url: broker.website_url
        }]);
      if (error) throw error;
      
      await loadWebinarSponsors(selectedWebinarId);
      
      // Update jsonb sponsor_logos inside webinars table
      const currentWebinar = webinarsList.find(w => w.id === selectedWebinarId);
      if (currentWebinar) {
        const currentSponsorLogos = Array.isArray(currentWebinar.sponsor_logos) ? [...currentWebinar.sponsor_logos] : [];
        const newSponsor = { name: broker.name, logo: broker.logo_url, tier: webinarSponsorTier, url: broker.website_url };
        const updatedSponsorLogos = [...currentSponsorLogos, newSponsor];
        
        await supabase
          .from("webinars")
          .update({ sponsor_logos: updatedSponsorLogos })
          .eq("id", selectedWebinarId);
        
        // Update local webinars list state
        setWebinarsList(prev => prev.map(w => w.id === selectedWebinarId ? { ...w, sponsor_logos: updatedSponsorLogos } : w));
      }
    } catch (err) {
      console.error("[WebinarSponsorsManager] Failed adding webinar sponsor:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteWebinarSponsor = async (id: string, name: string) => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from("webinar_sponsors")
        .delete()
        .eq("id", id);
      if (error) throw error;
      
      await loadWebinarSponsors(selectedWebinarId);
      
      // Update jsonb sponsor_logos inside webinars table
      const currentWebinar = webinarsList.find(w => w.id === selectedWebinarId);
      if (currentWebinar && Array.isArray(currentWebinar.sponsor_logos)) {
        const updatedSponsorLogos = currentWebinar.sponsor_logos.filter((s: any) => s.name !== name);
        await supabase
          .from("webinars")
          .update({ sponsor_logos: updatedSponsorLogos })
          .eq("id", selectedWebinarId);
        
        setWebinarsList(prev => prev.map(w => w.id === selectedWebinarId ? { ...w, sponsor_logos: updatedSponsorLogos } : w));
      }
    } catch (err) {
      console.error("[WebinarSponsorsManager] Failed deleting webinar sponsor:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
      {/* Link List */}
      <div className="lg:col-span-7 space-y-4">
        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Select Webinar Target</label>
          <select
            value={selectedWebinarId}
            onChange={e => setSelectedWebinarId(e.target.value)}
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-black uppercase"
          >
            {webinarsList.map(w => (
              <option key={w.id} value={w.id}>{w.title}</option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-black text-white uppercase tracking-wider">
            Assigned Webinar Sponsors ({webinarSponsorsList.length})
          </h4>
          <div className="space-y-2">
            {webinarSponsorsList.map(s => (
              <div key={s.id} className="p-4 bg-zinc-900 border border-white/5 rounded-2xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-black border border-white/10 flex items-center justify-center p-1 shrink-0 overflow-hidden">
                    <img src={s.logo_url} alt="" className="w-full h-full object-contain rounded" />
                  </div>
                  <div>
                    <div className="text-xs font-black text-white uppercase tracking-tight">{s.name}</div>
                    <div className="text-[9px] font-black uppercase tracking-widest text-[#00A3FF]">{s.tier} Sponsor</div>
                  </div>
                </div>
                <button
                  disabled={loading}
                  onClick={() => handleDeleteWebinarSponsor(s.id, s.name)}
                  className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-[10px] font-black uppercase text-red-400 transition-all disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            ))}
            {webinarSponsorsList.length === 0 && (
              <div className="py-12 text-center border border-dashed border-white/5 rounded-2xl text-[10px] text-gray-500 uppercase tracking-widest font-black">
                No broker sponsors linked to this webinar.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Link Form */}
      <form onSubmit={handleAddWebinarSponsor} className="lg:col-span-5 space-y-4 bg-black/40 border border-white/5 p-6 rounded-3xl">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">Link Master Broker</h4>
        
        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Select Broker Profile *</label>
          <select
            value={selectedBrokerIdForWebinar}
            onChange={e => setSelectedBrokerIdForWebinar(e.target.value)}
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-bold"
          >
            {brokersList.map(b => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Sponsorship Tier *</label>
          <select
            value={webinarSponsorTier}
            onChange={e => setWebinarSponsorTier(e.target.value)}
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-bold"
          >
            <option value="Headline">Headline Presentation</option>
            <option value="Partner">Official Platform Partner</option>
            <option value="Supporter">Supporter</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={brokersList.length === 0 || loading}
          className="w-full py-3 bg-[#00A3FF] hover:bg-[#008BE3] text-black font-black text-[10px] uppercase tracking-widest rounded-xl transition-all disabled:opacity-50"
        >
          Link Broker to Webinar
        </button>
      </form>
    </div>
  );
};
