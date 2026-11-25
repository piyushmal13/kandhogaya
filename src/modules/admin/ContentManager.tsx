import React, { useState, useEffect, SyntheticEvent } from "react";
import {
  Zap, FileText, Plus, Search, Trash2, Edit2, Globe,
  Eye, EyeOff, RefreshCw, CheckCircle, XCircle, Tag, Upload, UserCheck, Shield
} from "lucide-react";
import { Dialog } from "../../components/ui/Dialog";
import { cn } from "../../utils/cn";

import { Blog } from "../../types";
import { BlogCommentModeration } from "./BlogCommentModeration";

type ContentPost = Blog;

const CONTENT_TYPES = [
  { value: "blog",          label: "Article / Analysis" },
  { value: "signal",        label: "Technical Signal" },
  { value: "market_report", label: "Institutional Report" },
  { value: "course",        label: "Course Material" },
  { value: "faq",           label: "Knowledge Base (FAQ)" },
];

const STATUSES = ["published", "draft", "archived"];

const adminRequest = async (path: string, init?: RequestInit) => {
  const key = sessionStorage.getItem("ifx_admin_key") || "";
  const response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", "x-admin-key": key, ...(init?.headers || {}) } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) throw new Error(result.error || `Request failed (${response.status})`);
  return result;
};

const slugify = (str: string) =>
  str.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/(^-|-$)/g, "");

export const ContentManager = () => {
  // Form State
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState("blog");
  const [status, setStatus] = useState("published");
  const [coverImage, setCoverImage] = useState("");
  const [category, setCategory] = useState("Research");
  const [authorBio, setAuthorBio] = useState("IFXTrades Editorial Team");
  const [metadata, setMetadata] = useState<any>({
    key_insights: [],
    video_url: "",
    author_name: "IFXTrades Editorial Team",
    author_profile_url: ""
  });
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // List State
  const [posts, setPosts] = useState<ContentPost[]>([]);
  const [fetching, setFetching] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType] = useState<string>("all");

  // UI State
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [contentToDelete, setContentToDelete] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  const showToast = (type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchPosts = async () => {
    setFetching(true);
    try {
      const result = await adminRequest("/api/admin/manage/content");
      setPosts(Array.isArray(result.data) ? result.data : []);
    } catch (error) {
      console.error("[ContentManager] Fetch error:", error);
      showToast("error", error instanceof Error ? error.message : "Failed to load content.");
    }
    setFetching(false);
  };

  useEffect(() => { fetchPosts(); }, []);

  const handleEdit = (item: ContentPost) => {
    setEditingId(item.id);
    setTitle(item.title || "");
    setSubtitle(item.metadata?.subtitle || "");
    setBody(item.content || item.body || "");

    setType(item.content_type || "blog");
    setStatus(item.status || "published");
    setCoverImage(item.image_url || item.featured_image || "");
    setCategory(item.category || "Research");
    setAuthorBio(item.author_bio || "");
    setMetadata(item.metadata || {});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setTitle("");
    setSubtitle("");
    setBody("");
    setType("blog");
    setStatus("published");
    setCoverImage("");
    setCategory("Research");
    setAuthorBio("");
    setMetadata({
      key_insights: ["Institutional liquidity zones.", "Order block identification.", "Macro-structure alignment."],
      video_url: "",
      author_name: "IFX Lead Analyst",
      author_profile_url: ""
    });
  };

  const handleSubmit = async (e: SyntheticEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const slug = slugify(title);
      const payload = {
        title,
        slug,
        content_type: type,
        content: body, // Legacy compatibility
        body: body,    // Modern column
        status,
        image_url: coverImage,       // Legacy compatibility
        featured_image: coverImage,  // Modern column
        category,
        author_bio: authorBio,
        metadata: { ...metadata, subtitle },
      };


      if (editingId) {
        await adminRequest(`/api/admin/manage/content/${encodeURIComponent(editingId)}`, { method: "PATCH", body: JSON.stringify(payload) });
        showToast("success", "Content updated successfully.");
      } else {
        await adminRequest("/api/admin/manage/content", { method: "POST", body: JSON.stringify(payload) });
        showToast("success", "Content saved successfully.");
      }

      handleCancelEdit();
      fetchPosts();
    } catch (err: any) {
      console.error("[ContentManager] Submit error:", err);
      showToast("error", err.message || "Operation failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);

    try {
      const text = await file.text();
      const rows = text.split("\n").slice(1);
      const imports = rows.map(row => {
        const cols = row.split(",");
        const title = cols[0]?.trim();
        const content = cols[2]?.trim();
        if (!title || !content) return null;
        
        let parsedMeta = {};
        try { 
          parsedMeta = cols[5] ? JSON.parse(cols[5].trim()) : {}; 
        } catch (e) {
          console.warn("[ContentManager] Item metadata parse error in CSV:", e);
        }

        return {
          title,
          slug: cols[1]?.trim() || slugify(title),
          content,
          content_type: "blog",
          category: cols[3]?.trim() || "Research",
          author_bio: cols[4]?.trim() || "",
          status: "published",
          metadata: parsedMeta,
        };
      }).filter(Boolean);

      if (imports.length > 0) {
        const result = await adminRequest("/api/admin/manage/content/import", { method: "POST", body: JSON.stringify({ items: imports }) });
        showToast("success", `Imported ${result.meta?.imported ?? imports.length} posts.`);
        fetchPosts();
      }
    } catch (err: any) {
      console.error("[ContentManager] CSV Import failure:", err);
      showToast("error", "CSV Import failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "published" ? "draft" : "published";
    try {
      await adminRequest(`/api/admin/manage/content/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify({ status: newStatus }) });
      setPosts(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p));
      showToast("success", `Post ${newStatus === "published" ? "published" : "unpublished"}.`);
    } catch (err: any) {
      showToast("error", err.message || "Toggle failed.");
    }
  };

  const handleDelete = async () => {
    if (!contentToDelete) return;
    setLoading(true);
    try {
      await adminRequest(`/api/admin/manage/content/${encodeURIComponent(contentToDelete)}`, { method: "DELETE" });
      setIsDeleteDialogOpen(false);
      setContentToDelete(null);
      showToast("success", "Content removed.");
      fetchPosts();
    } catch (err: any) {
      showToast("error", err.message || "Delete failed.");
    } finally {
      setLoading(false);
    }
  };

  const filteredPosts = posts.filter(p => {
    const matchSearch = search === "" || p.title.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === "all" || p.content_type === filterType;
    return matchSearch && matchType;
  });

  const STATUS_STYLE: Record<string, string> = {
    published: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    draft:     "bg-amber-500/10 text-amber-400 border-amber-500/20",
    archived:  "bg-gray-500/10 text-gray-500 border-gray-500/20",
  };

  const renderContentList = () => {
    if (fetching) {
      return [1, 2, 3, 4].map((id) => (
        <div key={id} className="h-16 bg-white/5 rounded-2xl animate-pulse" />
      ));
    }

    if (filteredPosts.length === 0) {
      return (
        <div className="text-center py-20 border-2 border-dashed border-white/5 rounded-3xl uppercase font-black text-gray-700 text-[10px] tracking-widest">
          {search || filterType !== "all" ? "No matching content found." : "No content published yet."}
        </div>
      );
    }

    return filteredPosts.map(item => (
      <div
        key={item.id}
        className="p-4 rounded-2xl bg-black/40 border border-white/5 flex items-center justify-between group hover:border-white/10 transition-all"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center text-emerald-500 text-[8px] font-black uppercase shrink-0">
            {item.content_type.substring(0, 3)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-white font-black text-[11px] uppercase tracking-tight line-clamp-1">
              {item.title}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className={cn(
                "px-1.5 py-0.5 rounded text-[7px] font-black uppercase tracking-wider border",
                STATUS_STYLE[item.status] || STATUS_STYLE.archived
              )}>
                {item.status}
              </span>
              <span className="text-[8px] text-gray-700 uppercase">
                {new Date(item.created_at).toLocaleDateString()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all translate-x-2 group-hover:translate-x-0 shrink-0 ml-2">
          <button
            onClick={() => handleToggleStatus(item.id, item.status)}
            className="p-2 text-gray-500 hover:text-amber-400 transition-colors"
            title={item.status === "published" ? "Unpublish" : "Publish"}
          >
            {item.status === "published" ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => handleEdit(item)}
            className="p-2 text-gray-500 hover:text-emerald-500 transition-colors"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => { setContentToDelete(item.id); setIsDeleteDialogOpen(true); }}
            className="p-2 text-gray-500 hover:text-red-500 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    ));
  };

  return (
    <div className="space-y-8">
      {toast && (
        <div className={cn(
          "fixed top-24 right-6 z-50 flex items-center gap-3 px-5 py-4 rounded-2xl border shadow-2xl text-sm font-bold animate-in slide-in-from-right duration-300",
          toast.type === "success"
            ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
            : "bg-red-500/10 border-red-500/30 text-red-400"
        )}>
          {toast.type === "success" ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}

      <BlogCommentModeration />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7">
          <section className="bg-zinc-900 border border-white/10 rounded-[40px] p-8 lg:p-10 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-10 opacity-[0.03] pointer-events-none">
              <FileText className="w-48 h-48 text-emerald-500" />
            </div>

            <div className="flex items-center justify-between mb-8 relative z-10">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                  {editingId ? <Edit2 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white uppercase tracking-tighter">
                    {editingId ? "Edit Content" : "Publish Content"}
                  </h2>
                  <p className="text-[10px] text-gray-500 font-bold uppercase tracking-[0.3em] mt-1">
                    Orchestration Console
                  </p>
                </div>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 py-2 bg-white/5 text-gray-400 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-white/10 transition-all"
                >
                  Cancel
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-6 relative z-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="post-title" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Title *</label>
                  <input
                    id="post-title"
                    value={title} onChange={e => setTitle(e.target.value)} required
                    placeholder="e.g. Gold Macro Structure"
                    className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-emerald-500/50 transition-all placeholder:text-zinc-700"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="post-type" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Content Type</label>
                  <select
                    id="post-type"
                    value={type} onChange={e => setType(e.target.value)}
                    className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-emerald-500/50 transition-all"
                  >
                    {CONTENT_TYPES.map(ct => (
                      <option key={ct.value} value={ct.value}>{ct.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor="post-subtitle" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Subtitle / Headline</label>
                <input
                  id="post-subtitle"
                  value={subtitle} onChange={e => setSubtitle(e.target.value)}
                  placeholder="The core thesis of this insight..."
                  className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-emerald-500/50 transition-all placeholder:text-zinc-700"
                />
              </div>


              <div className="space-y-2">
                <label htmlFor="post-body" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Body (Markdown) *</label>
                <textarea
                  id="post-body"
                  rows={6} value={body} onChange={e => setBody(e.target.value)} required
                  placeholder="Analyze markets here..."
                  className="w-full bg-black border border-white/5 rounded-3xl p-6 text-white text-sm outline-none focus:border-emerald-500/50 transition-all font-mono resize-none placeholder:text-zinc-700"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label htmlFor="post-image" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Cover Image</label>
                  <input
                    id="post-image"
                    type="url" value={coverImage} onChange={e => setCoverImage(e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-cyan-500/50 transition-all placeholder:text-zinc-700"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="post-status" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Status</label>
                  <select
                    id="post-status"
                    value={status} onChange={e => setStatus(e.target.value)}
                    className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-emerald-500/50 transition-all uppercase font-black"
                  >
                    {STATUSES.map(s => (
                      <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-black/30 p-6 rounded-3xl border border-white/5">
                <div className="space-y-2">
                  <label className="text-[9px] font-black uppercase tracking-widest text-emerald-400 px-1 flex items-center gap-2">
                    <Tag className="w-3 h-3" /> Category
                  </label>
                  <input
                    value={category} onChange={e => setCategory(e.target.value)}
                    placeholder="e.g. Macro Analysis"
                    className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-emerald-500/50 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[9px] font-black uppercase tracking-widest text-emerald-400 px-1 flex items-center gap-2">
                    <UserCheck className="w-3 h-3" /> Author Title
                  </label>
                  <input
                    value={authorBio} onChange={e => setAuthorBio(e.target.value)}
                    placeholder="e.g. Lead Analyst"
                    className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-emerald-500/50 transition-all"
                  />
                </div>
              </div>

              <div className="space-y-6 bg-black/40 p-8 rounded-[32px] border border-white/5 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-[0.05] pointer-events-none">
                  <Shield className="w-20 h-20 text-cyan-500" />
                </div>
                
                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-cyan-400 mb-2 flex items-center gap-2">
                   Institutional Metadata
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="author_name" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Author Display Name</label>
                    <input 
                      id="author_name"
                      value={metadata.author_name || ""} 
                      onChange={e => setMetadata({...metadata, author_name: e.target.value})}
                      placeholder="e.g. IFX Lead Analyst"
                      className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-cyan-500/50 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="video_url" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Video Insight URL</label>
                    <input 
                      id="video_url"
                      value={metadata.video_url || ""} 
                      onChange={e => setMetadata({...metadata, video_url: e.target.value})}
                      placeholder="YouTube/Vimeo link..."
                      className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-cyan-500/50 transition-all"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="key_insights" className="text-[9px] font-black uppercase tracking-widest text-gray-500 px-1">Key Insights (Comma Separated)</label>
                  <input 
                    id="key_insights"
                    value={metadata.key_insights?.join(", ") || ""} 
                    onChange={e => setMetadata({...metadata, key_insights: e.target.value.split(",").map(i => i.trim())})}
                    placeholder="Insight 1, Insight 2, Insight 3"
                    className="w-full bg-black border border-white/5 rounded-2xl p-4 text-white text-sm outline-none focus:border-cyan-500/50 transition-all"
                  />
                </div>
              </div>

              <button
                type="submit" disabled={loading}
                className="w-full py-4 bg-emerald-500 text-black font-black text-[10px] uppercase tracking-[0.2em] rounded-2xl hover:bg-emerald-400 transition-all flex items-center justify-center gap-3 shadow-2xl disabled:opacity-50"
              >
                {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                {editingId ? "Update Content" : "Publish to Desk"}
              </button>
            </form>
          </section>
        </div>

        <div className="lg:col-span-5">
          <section className="bg-zinc-900 border border-white/10 rounded-[40px] overflow-hidden shadow-2xl flex flex-col h-full">
            <div className="p-6 border-b border-white/5 bg-black/20 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 text-white font-black text-sm uppercase">
                  <Globe className="w-4 h-4 text-emerald-500" /> Content Feed
                </div>
                <div className="flex items-center gap-2">
                  <label className="cursor-pointer">
                    <input type="file" accept=".csv" onChange={handleCsvImport} className="hidden" />
                    <Upload className="w-3.5 h-3.5 text-gray-600 hover:text-white transition-colors" />
                  </label>
                  <button onClick={fetchPosts} disabled={fetching} className="p-2 text-gray-600 hover:text-white transition-colors">
                    <RefreshCw className={cn("w-3.5 h-3.5", fetching && "animate-spin")} />
                  </button>
                </div>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-600" />
                <input
                  type="text" value={search} onChange={e => setSearch(e.target.value)}
                  placeholder="Search articles..."
                  className="w-full bg-black border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs text-white outline-none focus:border-emerald-500/50 transition-all"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2 max-h-[600px] scrollbar-hide">
              {renderContentList()}
            </div>
          </section>
        </div>
      </div>

      <Dialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        isLoading={loading}
        title="Destroy Content?"
        variant="danger"
        confirmText="Confirm Destruction"
      >
        <p className="text-gray-400 text-sm p-4 text-center">Permanently remove this intelligence from the primary feed?</p>
      </Dialog>
    </div>
  );
};
