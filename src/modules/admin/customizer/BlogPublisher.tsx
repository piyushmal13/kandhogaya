import React, { useState, useEffect } from "react";
import { supabase } from "../../../lib/supabase";
import { useAuth } from "../../../contexts/AuthContext";
import { cn } from "../../../utils/cn";

interface ClientBlogComment {
  id: string;
  post_slug: string;
  author_name: string;
  body: string;
  created_at: string;
}

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  content: string;
  body?: string;
  image_url?: string;
  featured_image?: string;
  category: string;
  status: string;
  content_type: string;
  created_at: string;
  author_name?: string;
  author_bio?: string;
  bold_headline?: string;
  metadata?: {
    bold_headline?: string;
    key_insights?: string[];
    author_name?: string;
    author_bio?: string;
  };
}

export const BlogPublisher: React.FC = () => {
  const { userProfile } = useAuth();
  const [blogsList, setBlogsList] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [pendingComments, setPendingComments] = useState<ClientBlogComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);

  // Blog Article Manager Form State
  const [blogForm, setBlogForm] = useState({
    id: "",
    title: "",
    slug: "",
    content: "",
    image_url: "",
    category: "Market Analysis",
    status: "published",
    author_name: "IFX Analyst",
    author_bio: "Expert market analyst at IFX Trades Institutional Desk.",
    bold_headline: "",
    key_insights: ["", "", ""]
  });
  const [isBlogFormEditing, setIsBlogFormEditing] = useState(false);

  const loadBlogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("content_posts")
        .select("*")
        .eq("content_type", "blog")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setBlogsList(data || []);
    } catch (err) {
      console.error("[BlogPublisher] Load error:", err);
    } finally {
      setLoading(false);
    }
  };

  const loadPendingComments = async () => {
    setCommentsLoading(true);
    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("id, post_slug, author_name, body, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      setPendingComments((data || []) as ClientBlogComment[]);
    } catch (err) {
      console.error("[BlogPublisher] Failed loading client comments:", err);
      setPendingComments([]);
    } finally {
      setCommentsLoading(false);
    }
  };

  const moderateComment = async (id: string, status: "approved" | "rejected") => {
    if (!userProfile?.id) {
      console.error("[BlogPublisher] Comment moderation requires an authenticated admin profile.");
      return;
    }
    setCommentsLoading(true);
    try {
      const { error } = await supabase
        .from("blog_comments")
        .update({ status, updated_at: new Date().toISOString(), moderated_at: new Date().toISOString(), moderated_by: userProfile.id })
        .eq("id", id)
        .eq("status", "pending");
      if (error) throw error;
      await loadPendingComments();
    } catch (err) {
      console.error("[BlogPublisher] Comment moderation failed:", err);
      setCommentsLoading(false);
    }
  };

  useEffect(() => {
    void loadBlogs();
    void loadPendingComments();
  }, []);

  const handleSaveBlog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blogForm.title || !blogForm.content) return;
    setLoading(true);

    const slug = blogForm.slug || blogForm.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

    const metadata = {
      bold_headline: blogForm.bold_headline,
      key_insights: blogForm.key_insights.filter(Boolean),
      author_name: blogForm.author_name,
      author_bio: blogForm.author_bio,
    };

    const payload = {
      title: blogForm.title,
      slug,
      content: blogForm.content,
      body: blogForm.content,
      image_url: blogForm.image_url,
      featured_image: blogForm.image_url,
      category: blogForm.category,
      status: blogForm.status,
      content_type: "blog",
      metadata,
    };

    try {
      if (isBlogFormEditing && blogForm.id) {
        const { error } = await supabase
          .from("content_posts")
          .update(payload)
          .eq("id", blogForm.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("content_posts")
          .insert([payload]);
        if (error) throw error;
      }

      setBlogForm({
        id: "",
        title: "",
        slug: "",
        content: "",
        image_url: "",
        category: "Market Analysis",
        status: "published",
        author_name: "IFX Analyst",
        author_bio: "Expert market analyst at IFX Trades Institutional Desk.",
        bold_headline: "",
        key_insights: ["", "", ""]
      });
      setIsBlogFormEditing(false);
      loadBlogs();
    } catch (err) {
      console.error("[BlogPublisher] Failed saving blog article:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleEditBlog = (blog: BlogPost) => {
    const meta = blog.metadata || {};
    const keyIns = meta.key_insights || ["", "", ""];
    while (keyIns.length < 3) keyIns.push("");

    setBlogForm({
      id: blog.id,
      title: blog.title,
      slug: blog.slug,
      content: blog.content || blog.body || "",
      image_url: blog.image_url || blog.featured_image || "",
      category: blog.category || "Market Analysis",
      status: blog.status || "published",
      author_name: meta.author_name || blog.author_name || "IFX Analyst",
      author_bio: meta.author_bio || blog.author_bio || "Expert market analyst at IFX Trades Institutional Desk.",
      bold_headline: meta.bold_headline || blog.bold_headline || "",
      key_insights: keyIns
    });
    setIsBlogFormEditing(true);
  };

  const handleDeleteBlog = async (id: string) => {
    if (!confirm("Are you sure you want to delete this blog post?")) return;
    setLoading(true);
    try {
      const { error } = await supabase
        .from("content_posts")
        .delete()
        .eq("id", id);
      if (error) throw error;
      loadBlogs();
    } catch (err) {
      console.error("[BlogPublisher] Failed deleting blog post:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-300">
      {/* Blog Article Form */}
      <form onSubmit={handleSaveBlog} className="lg:col-span-6 space-y-4 bg-black/40 border border-white/5 p-6 rounded-3xl">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          {isBlogFormEditing ? "Modify" : "Write"} Blog Post
        </h4>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Post Title *</label>
          <input
            type="text"
            required
            value={blogForm.title}
            onChange={e => setBlogForm({ ...blogForm, title: e.target.value })}
            placeholder="e.g. Master trading psychology"
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Custom Slug (Auto-generated if empty)</label>
            <input
              type="text"
              value={blogForm.slug}
              onChange={e => setBlogForm({ ...blogForm, slug: e.target.value })}
              placeholder="e.g. master-trading-psychology"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Category</label>
            <input
              type="text"
              value={blogForm.category}
              onChange={e => setBlogForm({ ...blogForm, category: e.target.value })}
              placeholder="e.g. Market Analysis"
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Featured Image URL</label>
            <input
              type="text"
              value={blogForm.image_url}
              onChange={e => setBlogForm({ ...blogForm, image_url: e.target.value })}
              placeholder="https://..."
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Publishing Status</label>
            <select
              value={blogForm.status}
              onChange={e => setBlogForm({ ...blogForm, status: e.target.value })}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none font-bold"
            >
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Bold Introduction / Subtitle</label>
          <input
            type="text"
            value={blogForm.bold_headline}
            onChange={e => setBlogForm({ ...blogForm, bold_headline: e.target.value })}
            placeholder="Brief description that anchors B2B allocation..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Body Content (HTML/Markdown supported) *</label>
          <textarea
            rows={8}
            required
            value={blogForm.content}
            onChange={e => setBlogForm({ ...blogForm, content: e.target.value })}
            placeholder="Write detailed institutional analysis..."
            className="w-full bg-black border border-white/10 rounded-xl px-4 py-2.5 text-white text-xs outline-none resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Author Name</label>
            <input
              type="text"
              value={blogForm.author_name}
              onChange={e => setBlogForm({ ...blogForm, author_name: e.target.value })}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">Author Bio</label>
            <input
              type="text"
              value={blogForm.author_bio}
              onChange={e => setBlogForm({ ...blogForm, author_bio: e.target.value })}
              className="w-full bg-black border border-white/10 rounded-xl px-4 py-2 text-white text-xs outline-none"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-gray-500 block">3 Key Insights Summary</label>
          {blogForm.key_insights.map((ins, i) => (
            <input
              key={i}
              type="text"
              value={ins}
              onChange={e => {
                const next = [...blogForm.key_insights];
                next[i] = e.target.value;
                setBlogForm({ ...blogForm, key_insights: next });
              }}
              placeholder={`Key Insight 0${i + 1}`}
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
            {isBlogFormEditing ? "Update Article" : "Publish Article"}
          </button>
          {isBlogFormEditing && (
            <button
              type="button"
              onClick={() => {
                setIsBlogFormEditing(false);
                setBlogForm({
                  id: "",
                  title: "",
                  slug: "",
                  content: "",
                  image_url: "",
                  category: "Market Analysis",
                  status: "published",
                  author_name: "IFX Analyst",
                  author_bio: "Expert market analyst at IFX Trades Institutional Desk.",
                  bold_headline: "",
                  key_insights: ["", "", ""]
                });
              }}
              className="px-4 py-3 bg-white/5 text-white text-[10px] font-black uppercase tracking-widest rounded-xl"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Blog list */}
      <div className="lg:col-span-6 space-y-3">
        <h4 className="text-xs font-black text-white uppercase tracking-wider">
          Published &amp; Draft Articles ({blogsList.length})
        </h4>
        <div className="space-y-2 max-h-[750px] overflow-y-auto pr-2 scrollbar-none">
          {blogsList.map(item => (
            <div key={item.id} className="p-4 bg-zinc-900 border border-white/5 rounded-2xl flex flex-col gap-3 group">
              <div className="flex items-center justify-between">
                <span className={cn(
                  "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border",
                  item.status === "published" ? "text-emerald-400 bg-emerald-400/10 border-emerald-400/20" : "text-gray-400 bg-zinc-800 border-zinc-700"
                )}>
                  {item.status}
                </span>
                <span className="text-[9px] text-gray-500 font-mono">{new Date(item.created_at).toLocaleDateString()}</span>
              </div>
              <div>
                <div className="text-xs font-black text-white uppercase tracking-tight">{item.title}</div>
                <div className="text-[10px] text-gray-500 mt-1">Slug: {item.slug}</div>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                <button
                  onClick={() => handleEditBlog(item)}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase text-white transition-all"
                >
                  Edit Post
                </button>
                <button
                  disabled={loading}
                  onClick={() => handleDeleteBlog(item.id)}
                  className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-[10px] font-black uppercase text-red-400 transition-all disabled:opacity-50"
                >
                  Delete Post
                </button>
              </div>
            </div>
          ))}
          {!loading && blogsList.length === 0 && (
            <div className="py-12 text-center border border-dashed border-white/5 rounded-2xl text-[10px] text-gray-500 uppercase tracking-widest font-black">
              No articles found.
            </div>
          )}
        </div>
      </div>

      {/* Client comment moderation queue */}
      <section className="lg:col-span-12 space-y-4 rounded-3xl border border-white/10 bg-black/30 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-white">Client comments awaiting review</h4>
            <p className="mt-1 text-[10px] text-gray-500">New comments stay private until an editor approves them.</p>
          </div>
          <span className="rounded-full border border-amber-400/20 bg-amber-400/10 px-3 py-1 text-[10px] font-bold text-amber-300">
            {pendingComments.length} pending
          </span>
        </div>
        {commentsLoading && pendingComments.length === 0 ? (
          <p className="text-xs text-gray-500">Loading comments...</p>
        ) : pendingComments.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-5 text-xs text-gray-500">No comments are waiting for review.</p>
        ) : (
          <div className="space-y-3">
            {pendingComments.map(comment => (
              <article key={comment.id} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-white">{comment.author_name}</div>
                  <div className="text-[10px] font-mono text-gray-500">
                    {new Date(comment.created_at).toLocaleString()} • /{comment.post_slug}
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-300">{comment.body}</p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    disabled={commentsLoading}
                    onClick={() => void moderateComment(comment.id, "approved")}
                    className="rounded-lg bg-emerald-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-300 disabled:opacity-50"
                  >
                    Approve &amp; publish
                  </button>
                  <button
                    type="button"
                    disabled={commentsLoading}
                    onClick={() => void moderateComment(comment.id, "rejected")}
                    className="rounded-lg bg-red-500/10 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-red-300 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
