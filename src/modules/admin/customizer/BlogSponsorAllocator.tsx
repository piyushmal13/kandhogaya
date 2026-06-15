import React, { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabase";

interface BlogPost {
  id: string;
  title: string;
  metadata?: any;
}

interface Broker {
  id: string;
  name: string;
  logo_url: string;
  website_url: string;
  tagline: string;
  description: string;
}

export const BlogSponsorAllocator: React.FC = () => {
  const [blogsList, setBlogsList] = useState<BlogPost[]>([]);
  const [brokersList, setBrokersList] = useState<Broker[]>([]);
  
  const [selectedBlogId, setSelectedBlogId] = useState("");
  const [selectedBrokerIdForBlog, setSelectedBrokerIdForBlog] = useState("");
  const [loading, setLoading] = useState(false);

  const [blogSponsorConfig, setBlogSponsorConfig] = useState({
    name: "",
    logo_url: "",
    link_url: "",
    tagline: "",
    description: ""
  });

  const loadInitialData = async () => {
    setLoading(true);
    try {
      // Fetch blogs
      const { data: blgData } = await supabase
        .from("content_posts")
        .select("id, title, metadata")
        .eq("content_type", "blog")
        .order("created_at", { ascending: false });
      setBlogsList(blgData || []);
      if (blgData && blgData.length > 0) {
        setSelectedBlogId(blgData[0].id);
      }

      // Fetch brokers
      const { data: brokersData } = await supabase
        .from("brokers")
        .select("*")
        .order("name", { ascending: true });
      setBrokersList(brokersData || []);
    } catch (err) {
      console.error("[BlogSponsorAllocator] Initial load error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    if (selectedBlogId && blogsList.length > 0) {
      const blog = blogsList.find(b => b.id === selectedBlogId);
      if (blog && blog.metadata?.sponsor) {
        const matchedBroker = brokersList.find(br => br.name === blog.metadata.sponsor.name);
        if (matchedBroker) {
          setSelectedBrokerIdForBlog(matchedBroker.id);
        } else {
          setSelectedBrokerIdForBlog("");
        }
        setBlogSponsorConfig({
          name: blog.metadata.sponsor.name || "",
          logo_url: blog.metadata.sponsor.logo_url || "",
          link_url: blog.metadata.sponsor.link_url || "",
          tagline: blog.metadata.sponsor.tagline || "",
          description: blog.metadata.sponsor.description || ""
        });
      } else {
        setSelectedBrokerIdForBlog("");
        setBlogSponsorConfig({
          name: "",
          logo_url: "",
          link_url: "",
          tagline: "",
          description: ""
        });
      }
    }
  }, [selectedBlogId, blogsList, brokersList]);

  // Update form fields when selected broker changes
  useEffect(() => {
    if (selectedBrokerIdForBlog) {
      const broker = brokersList.find(b => b.id === selectedBrokerIdForBlog);
      if (broker) {
        setBlogSponsorConfig(prev => ({
          ...prev,
          name: broker.name,
          logo_url: broker.logo_url,
          link_url: broker.website_url,
          tagline: prev.tagline || broker.tagline || "Official Sponsor",
          description: prev.description || broker.description || ""
        }));
      }
    } else {
      setBlogSponsorConfig({
        name: "",
        logo_url: "",
        link_url: "",
        tagline: "",
        description: ""
      });
    }
  }, [selectedBrokerIdForBlog, brokersList]);

  const handleAssignBlogSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBlogId) return;
    setLoading(true);
    try {
      const blog = blogsList.find(b => b.id === selectedBlogId);
      if (!blog) return;

      let sponsorObj = null;
      if (selectedBrokerIdForBlog) {
        const broker = brokersList.find(b => b.id === selectedBrokerIdForBlog);
        if (broker) {
          sponsorObj = {
            name: broker.name,
            logo_url: broker.logo_url,
            link_url: broker.website_url,
            tagline: blogSponsorConfig.tagline || broker.tagline || "Official Sponsor",
            description: blogSponsorConfig.description || broker.description || ""
          };
        }
      }

      const updatedMetadata = {
        ...(blog.metadata || {}),
        sponsor: sponsorObj
      };

      if (!sponsorObj) {
        delete updatedMetadata.sponsor;
      }

      const { error } = await supabase
        .from("content_posts")
        .update({ metadata: updatedMetadata })
        .eq("id", selectedBlogId);
      if (error) throw error;

      setBlogsList(prev => prev.map(b => b.id === selectedBlogId ? { ...b, metadata: updatedMetadata } : b));
      alert("Blog post sponsorship updated successfully!");
    } catch (err) {
      console.error("[BlogSponsorAllocator] Failed updating blog sponsor:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
      {/* Blog Selection */}
      <div className="lg:col-span-6 space-y-4">
        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Select Blog Post Target</label>
          <select
            value={selectedBlogId}
            onChange={e => setSelectedBlogId(e.target.value)}
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-black uppercase"
          >
            {blogsList.map(b => (
              <option key={b.id} value={b.id}>{b.title}</option>
            ))}
          </select>
        </div>

        <div className="p-6 bg-zinc-950/80 border border-white/5 rounded-3xl space-y-3 text-xs leading-relaxed">
          <div className="text-[#00A3FF] font-black uppercase tracking-wider text-[10px]">Sponsorship Protocol</div>
          <p className="text-gray-400 font-medium">
            By default, if no broker is allocated, blog posts rotate randomly through active broker sponsors configured under <strong>"Master Broker Registry"</strong>.
          </p>
          <p className="text-gray-400 font-medium">
            Select a broker on the right to lock a specific broker for this article. Select "Rotate Automatically" to reset it.
          </p>
        </div>
      </div>

      {/* Assignment Form */}
      <form onSubmit={handleAssignBlogSponsor} className="lg:col-span-6 space-y-4 bg-black/40 border border-white/5 p-6 rounded-3xl">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">Assign Specific Broker Sponsor</h4>
        
        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Select Broker Profile *</label>
          <select
            value={selectedBrokerIdForBlog}
            onChange={e => setSelectedBrokerIdForBlog(e.target.value)}
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none focus:border-[#00A3FF]/50 transition-all font-bold"
          >
            <option value="">-- Rotate Automatically (Random active Broker) --</option>
            {brokersList.map(b => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Custom Tagline (Overrides Broker default)</label>
          <input
            type="text"
            value={blogSponsorConfig.tagline}
            onChange={e => setBlogSponsorConfig({ ...blogSponsorConfig, tagline: e.target.value })}
            placeholder="e.g. Exclusive CPA Broker Partner"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Custom Ad Description (Overrides Broker default)</label>
          <textarea
            rows={2}
            value={blogSponsorConfig.description}
            onChange={e => setBlogSponsorConfig({ ...blogSponsorConfig, description: e.target.value })}
            placeholder="Describe their competitive edge..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none resize-none"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-[#00A3FF] hover:bg-[#008BE3] text-black font-black text-[10px] uppercase tracking-widest rounded-xl transition-all disabled:opacity-50"
        >
          Save Allocation
        </button>
      </form>
    </div>
  );
};
