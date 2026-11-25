import React, { useCallback, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import {
  Check,
  CheckCircle2,
  Eye,
  FileText,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";

type BlogCategory =
  | "Macro Research"
  | "Quantitative Risk"
  | "Forex & Gold"
  | "Algorithm Engineering"
  | "Playbooks";

type BlogStatus = "published" | "draft";

type ChartSymbol = "XAUUSD" | "EURUSD" | "GBPUSD" | "USDJPY" | "BTCUSD" | "SPX";

interface BlogPostRecord {
  id: string;
  title: string;
  slug: string;
  category: BlogCategory;
  status: BlogStatus;
  primary_symbol: ChartSymbol;
  markdown: string;
  key_insights: string[];
  author: string;
  cover_url: string;
  image_attribution: string;
  created_at: string;
  updated_at: string;
}

interface BlogFormState {
  id: string | null;
  title: string;
  slug: string;
  category: BlogCategory;
  status: BlogStatus;
  primary_symbol: ChartSymbol;
  markdown: string;
  key_insights: string[];
  author: string;
  cover_url: string;
  image_attribution: string;
}

interface UnsplashPhotoItem {
  id: string;
  url: string;
  thumbUrl: string;
  alt: string;
  photographer: string;
  photographerUrl: string;
}

const BLOG_CATEGORIES: readonly BlogCategory[] = [
  "Macro Research",
  "Quantitative Risk",
  "Forex & Gold",
  "Algorithm Engineering",
  "Playbooks",
];

const CHART_SYMBOLS: readonly ChartSymbol[] = [
  "XAUUSD",
  "EURUSD",
  "GBPUSD",
  "USDJPY",
  "BTCUSD",
  "SPX",
];

const adminHeaders = (): Record<string, string> => ({
  "Content-Type": "application/json",
  "x-admin-key": sessionStorage.getItem("ifx_admin_key") || "",
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string") return val;
  }
  return "";
}

function readStringArray(obj: Record<string, unknown>, ...keys: string[]): string[] {
  for (const key of keys) {
    const val = obj[key];
    if (Array.isArray(val)) {
      return val.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    }
    if (typeof val === "string" && val.trim().startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(val);
        if (Array.isArray(parsed)) {
          return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
        }
      } catch {
        // Ignore malformed JSON
      }
    } else if (typeof val === "string" && val.trim().length > 0) {
      return val
        .split("\n")
        .map((s) => s.replace(/^[-*]\s*/, "").trim())
        .filter(Boolean);
    }
  }
  return [];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function isBlogCategory(value: string): value is BlogCategory {
  return (BLOG_CATEGORIES as readonly string[]).includes(value);
}

function isChartSymbol(value: string): value is ChartSymbol {
  return (CHART_SYMBOLS as readonly string[]).includes(value);
}

function normalizeBlogStatus(value: string): BlogStatus {
  return value.toLowerCase() === "published" ? "published" : "draft";
}

function normalizeBlogPost(raw: unknown): BlogPostRecord | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw, "id", "slug");
  const title = readString(raw, "title");
  if (!id && !title) return null;

  const catRaw = readString(raw, "category");
  const symRaw = readString(raw, "primary_symbol", "chart_symbol", "symbol").toUpperCase();
  const statusRaw = readString(raw, "status");
  const insights = readStringArray(raw, "key_insights", "keyInsights", "insights");

  return {
    id: id || `post_${slugify(title)}`,
    title: title || "Untitled Research Brief",
    slug: readString(raw, "slug") || slugify(title || id),
    category: isBlogCategory(catRaw) ? catRaw : "Macro Research",
    status: normalizeBlogStatus(statusRaw),
    primary_symbol: isChartSymbol(symRaw) ? symRaw : "XAUUSD",
    markdown: readString(raw, "markdown", "content", "body"),
    key_insights: insights,
    author: readString(raw, "author", "author_name") || "IFXTrades Research Desk",
    cover_url: readString(raw, "cover_url", "cover_image_url", "image_url"),
    image_attribution: readString(raw, "image_attribution", "imageAttribution"),
    created_at: readString(raw, "created_at", "createdAt"),
    updated_at: readString(raw, "updated_at", "updatedAt", "created_at"),
  };
}

function parseBlogsPayload(json: unknown): BlogPostRecord[] {
  if (!isRecord(json)) return [];
  const data = json.data;
  let rows: unknown[] = [];
  if (Array.isArray(data)) rows = data;
  else if (isRecord(data)) {
    if (Array.isArray(data.blogs)) rows = data.blogs;
    else if (Array.isArray(data.posts)) rows = data.posts;
    else if (Array.isArray(data.items)) rows = data.items;
  }
  return rows.map(normalizeBlogPost).filter((p): p is BlogPostRecord => p !== null);
}

function parseUnsplashPayload(json: unknown): UnsplashPhotoItem[] {
  if (!isRecord(json)) return [];
  const data = json.data;
  let rows: unknown[] = [];
  if (Array.isArray(data)) rows = data;
  else if (isRecord(data)) {
    if (Array.isArray(data.photos)) rows = data.photos;
    else if (Array.isArray(data.results)) rows = data.results;
  }
  const photos: UnsplashPhotoItem[] = [];
  for (const item of rows) {
    if (!isRecord(item)) continue;
    const urlsObj = isRecord(item.urls) ? item.urls : {};
    const url = readString(item, "url") || readString(urlsObj, "regular", "full");
    const thumbUrl = readString(item, "thumbUrl", "thumb_url") || readString(urlsObj, "small", "thumb") || url;
    if (!url) continue;
    photos.push({
      id: readString(item, "id") || url,
      url,
      thumbUrl,
      alt: readString(item, "alt", "alt_description", "description") || "Editorial photo",
      photographer: readString(item, "photographer") || "Unsplash Contributor",
      photographerUrl: readString(item, "photographerUrl", "photographer_url") || "https://unsplash.com",
    });
  }
  return photos;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed encoding image."));
    };
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.readAsDataURL(file);
  });
}

function createEmptyBlogForm(): BlogFormState {
  return {
    id: null,
    title: "",
    slug: "",
    category: "Macro Research",
    status: "draft",
    primary_symbol: "XAUUSD",
    markdown:
      "## Macro Regime Thesis\nDescribe central bank rate expectations, real yield divergence, and liquidity structure.\n\n## Quantitative Execution Playbook\n- Define London/NY session volatility windows\n- Enforce hard daily drawdown ceiling under 2.0%\n- Validate slippage tolerance prior to high-impact CPI/FOMC releases",
    key_insights: [
      "Real yield compression continues to dictate directional XAUUSD institutional flows.",
      "Pre-event spread widening requires deterministic slippage caps in automated systems.",
    ],
    author: "IFXTrades Research Desk",
    cover_url: "",
    image_attribution: "",
  };
}

function postToForm(post: BlogPostRecord): BlogFormState {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    category: post.category,
    status: post.status,
    primary_symbol: post.primary_symbol,
    markdown: post.markdown,
    key_insights: post.key_insights.length > 0 ? [...post.key_insights] : [""],
    author: post.author || "IFXTrades Research Desk",
    cover_url: post.cover_url,
    image_attribution: post.image_attribution,
  };
}

export const BlogEditorialCms: React.FC = () => {
  const [posts, setPosts] = useState<BlogPostRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | BlogCategory>("All");
  const [statusFilter, setStatusFilter] = useState<"all" | BlogStatus>("all");

  // Editor State
  const [form, setForm] = useState<BlogFormState>(createEmptyBlogForm);
  const [slugTouched, setSlugTouched] = useState(false);
  const [editorMode, setEditorMode] = useState<"write" | "preview">("write");
  const [saving, setSaving] = useState(false);
  const [newInsightText, setNewInsightText] = useState("");

  // Media Upload & Unsplash Drawer
  const [uploadingCover, setUploadingCover] = useState(false);
  const [unsplashOpen, setUnsplashOpen] = useState(false);
  const [unsplashQuery, setUnsplashQuery] = useState("financial markets gold trading chart");
  const [unsplashPhotos, setUnsplashPhotos] = useState<UnsplashPhotoItem[]>([]);
  const [unsplashLoading, setUnsplashLoading] = useState(false);

  // Delete State
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/ops/blogs", { headers: adminHeaders() });
      const json: unknown = await res.json().catch(() => ({}));
      if (res.ok) {
        setPosts(parseBlogsPayload(json));
      } else if (isRecord(json)) {
        setFeedback({
          kind: "error",
          message: readString(json, "error", "message") || "Failed loading editorial posts.",
        });
      }
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error loading blogs.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts
      .filter((p) => (categoryFilter === "All" ? true : p.category === categoryFilter))
      .filter((p) => (statusFilter === "all" ? true : p.status === statusFilter))
      .filter((p) => {
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.slug.toLowerCase().includes(q) ||
          p.primary_symbol.toLowerCase().includes(q) ||
          p.author.toLowerCase().includes(q)
        );
      });
  }, [posts, categoryFilter, statusFilter, searchQuery]);

  const wordCount = useMemo(() => {
    const words = form.markdown.trim().split(/\s+/).filter(Boolean);
    return words.length;
  }, [form.markdown]);

  const startNewPost = () => {
    setSlugTouched(false);
    setEditorMode("write");
    setForm(createEmptyBlogForm());
    setNewInsightText("");
    setUnsplashOpen(false);
  };

  const selectPostForEdit = (post: BlogPostRecord) => {
    setSlugTouched(true);
    setEditorMode("write");
    setForm(postToForm(post));
    setNewInsightText("");
    setUnsplashOpen(false);
  };

  const handleUploadCover = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({ kind: "error", message: "Please select an image file (PNG, JPG, WebP)." });
      return;
    }

    setUploadingCover(true);
    setFeedback(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await fetch("/api/admin/ops/media/upload", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({
          dataUrl,
          filename: file.name,
          folder: "ifxtrades/blogs",
        }),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || !isRecord(json) || json.success === false) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Cloudinary upload failed.");
      }
      const dataObj = isRecord(json.data) ? json.data : json;
      const url = readString(dataObj, "url", "secure_url", "publicUrl");
      if (!url) throw new Error("Upload finished without returning a CDN URL.");

      setForm((prev) => ({
        ...prev,
        cover_url: url,
        image_attribution: "IFXTrades Editorial Asset",
      }));
      setFeedback({ kind: "success", message: "Cover uploaded to Cloudinary CDN." });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed uploading cover image.",
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleUnsplashSearch = async (queryOverride?: string) => {
    const query = (queryOverride ?? unsplashQuery).trim() || "financial markets chart";
    setUnsplashQuery(query);
    setUnsplashOpen(true);
    setUnsplashLoading(true);
    try {
      const res = await fetch(
        `/api/admin/ops/media/unsplash?q=${encodeURIComponent(query)}`,
        { headers: adminHeaders() }
      );
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed searching Unsplash.");
      }
      setUnsplashPhotos(parseUnsplashPayload(json));
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Unsplash request error.",
      });
    } finally {
      setUnsplashLoading(false);
    }
  };

  const appendInsight = () => {
    const trimmed = newInsightText.trim();
    if (!trimmed) return;
    setForm((prev) => ({
      ...prev,
      key_insights: [...prev.key_insights.filter((i) => i.trim().length > 0), trimmed],
    }));
    setNewInsightText("");
  };

  const updateInsight = (index: number, value: string) => {
    setForm((prev) => ({
      ...prev,
      key_insights: prev.key_insights.map((item, i) => (i === index ? value : item)),
    }));
  };

  const removeInsight = (index: number) => {
    setForm((prev) => ({
      ...prev,
      key_insights: prev.key_insights.filter((_, i) => i !== index),
    }));
  };

  const appendMarkdownSnippet = (snippet: string) => {
    setForm((prev) => ({
      ...prev,
      markdown: prev.markdown ? `${prev.markdown}\n\n${snippet}` : snippet,
    }));
  };

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const cleanInsights = form.key_insights.map((i) => i.trim()).filter(Boolean);
    const payload = {
      ...(form.id ? { id: form.id } : {}),
      title: form.title.trim(),
      slug: form.slug.trim() || slugify(form.title),
      category: form.category,
      status: form.status,
      primary_symbol: form.primary_symbol,
      chart_symbol: form.primary_symbol,
      markdown: form.markdown,
      body: form.markdown,
      content: form.markdown,
      key_insights: cleanInsights,
      author: form.author.trim() || "IFXTrades Research Desk",
      cover_url: form.cover_url.trim(),
      cover_image_url: form.cover_url.trim(),
      image_attribution: form.image_attribution.trim(),
    };

    try {
      const res = await fetch("/api/admin/ops/blogs", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify(payload),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed saving editorial post.");
      }

      setFeedback({
        kind: "success",
        message: `${form.status === "published" ? "Published" : "Saved draft"}: "${payload.title}".`,
      });
      await loadPosts();
      if (!form.id) {
        startNewPost();
      }
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error saving post.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePost = async (id: string) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/ops/blogs/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: adminHeaders(),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed deleting editorial post.");
      }
      setConfirmDeleteId(null);
      setPosts((prev) => prev.filter((p) => p.id !== id));
      if (form.id === id) {
        startNewPost();
      }
      setFeedback({ kind: "success", message: "Article removed from editorial CMS." });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed deleting article.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 shadow-[0_0_24px_rgba(212,175,55,0.06)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
            <FileText className="h-3.5 w-3.5" />
            Unified Editorial Blog &amp; Market Playbook CMS
          </div>
          <h2 className="text-lg font-black tracking-tight text-[#F8FAFC]">
            Macro Research, Quantitative Risk &amp; Playbooks
          </h2>
          <p className="text-xs text-[#CBD5E1]">
            Author institutional research &amp; playbooks with TradingView symbol pairing, Cloudinary cover CDN, and 1-click Unsplash photography.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadPosts()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2 font-mono text-xs font-semibold text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={startNewPost}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665]"
          >
            <Plus className="h-4 w-4" />
            New Article / Playbook
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 font-mono text-xs ${
            feedback.kind === "success"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main Responsive Split Grid: Library (left 5 cols) + Editor (right 7 cols) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left: Editorial Post Library */}
        <section className="space-y-4 rounded-2xl border border-white/10 bg-[#0D121D] p-5 xl:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
              Editorial Library ({filteredPosts.length})
            </h3>
            <div className="flex gap-1">
              {(["all", "published", "draft"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2 py-1 font-mono text-[10px] font-bold uppercase ${
                    statusFilter === st
                      ? "bg-[#D4AF37] text-[#06080D]"
                      : "bg-[#06080D] text-[#CBD5E1] hover:text-white"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#CBD5E1]/50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, symbol..."
                className="w-full rounded-lg border border-white/10 bg-[#06080D] py-1.5 pl-8 pr-2.5 font-mono text-xs text-[#F8FAFC]"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => {
                const val = e.target.value;
                setCategoryFilter(val === "All" ? "All" : isBlogCategory(val) ? val : "All");
              }}
              className="rounded-lg border border-white/10 bg-[#06080D] px-2.5 py-1.5 font-mono text-xs text-[#F8FAFC]"
            >
              <option value="All">All Categories</option>
              {BLOG_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="max-h-[720px] space-y-2.5 overflow-y-auto pr-1">
            {loading && posts.length === 0 ? (
              <div className="py-12 text-center font-mono text-xs text-[#CBD5E1]">
                <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin text-[#D4AF37]" />
                Loading editorial posts...
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 py-12 text-center font-mono text-xs text-[#CBD5E1]/70">
                No articles match this filter.
              </div>
            ) : (
              filteredPosts.map((post) => {
                const isSelected = form.id === post.id;
                const isConfirmingDelete = confirmDeleteId === post.id;
                return (
                  <div
                    key={post.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isSelected
                        ? "border-[#D4AF37]/60 bg-[#06080D]"
                        : "border-white/10 bg-[#06080D]/60 hover:border-white/25"
                    }`}
                  >
                    <div className="flex gap-3">
                      {post.cover_url ? (
                        <img
                          src={post.cover_url}
                          alt={post.title}
                          className="h-16 w-24 shrink-0 rounded-lg border border-white/10 object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#0D121D] font-mono text-[9px] text-[#CBD5E1]/40">
                          NO COVER
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                              post.status === "published"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-amber-500/20 text-amber-300"
                            }`}
                          >
                            {post.status}
                          </span>
                          <span className="rounded bg-[#38BDF8]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#38BDF8]">
                            {post.primary_symbol}
                          </span>
                          <span className="font-mono text-[9px] text-[#D4AF37]">{post.category}</span>
                        </div>
                        <h4 className="line-clamp-2 text-xs font-bold text-[#F8FAFC]">{post.title}</h4>
                        <div className="truncate font-mono text-[10px] text-[#CBD5E1]/60">
                          /{post.slug} · {post.author}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5">
                      <span className="font-mono text-[10px] text-[#CBD5E1]/60">
                        {post.key_insights.length} key insights
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => selectPostForEdit(post)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#F8FAFC] hover:border-[#D4AF37]"
                        >
                          <Pencil className="h-3 w-3 text-[#D4AF37]" />
                          Edit
                        </button>
                        {isConfirmingDelete ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === post.id}
                              onClick={() => void handleDeletePost(post.id)}
                              className="rounded bg-rose-500 px-2 py-1 font-mono text-[10px] font-bold text-white"
                            >
                              {deletingId === post.id ? "..." : "Confirm"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-white/15 px-2 py-1 font-mono text-[10px] text-[#CBD5E1]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(post.id)}
                            className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                            aria-label={`Delete ${post.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Editorial Composer */}
        <section className="rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 xl:col-span-7">
          <form onSubmit={handleSavePost} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  {form.id ? "Editing Existing Article" : "Drafting New Article / Playbook"}
                </div>
                <div className="font-mono text-xs text-[#CBD5E1]">
                  {wordCount} words · {form.key_insights.filter((i) => i.trim()).length} key insights
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, status: normalizeBlogStatus(e.target.value) }))
                  }
                  className="rounded-lg border border-white/15 bg-[#06080D] px-3 py-1.5 font-mono text-xs font-bold text-[#F8FAFC]"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665] disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  {form.status === "published" ? "Save & Publish" : "Save Draft"}
                </button>
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                  Headline Title *
                </label>
                <input
                  required
                  type="text"
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug: slugTouched ? prev.slug : slugify(nextTitle),
                    }));
                  }}
                  placeholder="XAUUSD Institutional Liquidity Playbook: Real Yields & London Session Flows"
                  className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                  URL Slug
                </label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                  Author Desk
                </label>
                <input
                  type="text"
                  value={form.author}
                  onChange={(e) => setForm((prev) => ({ ...prev, author: e.target.value }))}
                  placeholder="IFXTrades Research Desk"
                  className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                  Editorial Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isBlogCategory(val)) {
                      setForm((prev) => ({ ...prev, category: val }));
                    }
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                >
                  {BLOG_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                  Primary Chart Symbol
                </label>
                <select
                  value={form.primary_symbol}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (isChartSymbol(val)) {
                      setForm((prev) => ({ ...prev, primary_symbol: val }));
                    }
                  }}
                  className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#38BDF8]"
                >
                  {CHART_SYMBOLS.map((sym) => (
                    <option key={sym} value={sym}>
                      {sym}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Cover Image Field + 2 Integrated Media Tools (Cloudinary + Unsplash Drawer) */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#06080D] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase text-[#D4AF37]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  Cover Image &amp; Media Studio
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/20">
                    {uploadingCover ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {uploadingCover ? "Uploading..." : "Upload to Cloudinary"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingCover}
                      onChange={(e) => void handleUploadCover(e)}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      const suggested =
                        form.title.trim() || `${form.category} ${form.primary_symbol} finance`;
                      if (!unsplashOpen) {
                        void handleUnsplashSearch(suggested);
                      } else {
                        setUnsplashOpen(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {unsplashOpen ? "Close Unsplash Drawer" : "Search Unsplash Photos"}
                  </button>
                </div>
              </div>

              <div className="grid items-center gap-3 sm:grid-cols-12">
                <div className="space-y-2 sm:col-span-8">
                  <input
                    type="text"
                    value={form.cover_url}
                    onChange={(e) => setForm((prev) => ({ ...prev, cover_url: e.target.value }))}
                    placeholder="https://res.cloudinary.com/... or https://images.unsplash.com/..."
                    className="w-full rounded-lg border border-white/10 bg-[#0D121D] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                  />
                  {form.image_attribution && (
                    <div className="font-mono text-[10px] text-emerald-400">
                      <Check className="mr-1 inline h-3 w-3" />
                      {form.image_attribution}
                    </div>
                  )}
                </div>
                <div className="sm:col-span-4">
                  {form.cover_url ? (
                    <img
                      src={form.cover_url}
                      alt="Article cover preview"
                      className="aspect-[16/9] w-full rounded-lg border border-white/10 object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[16/9] items-center justify-center rounded-lg border border-dashed border-white/15 font-mono text-[10px] text-[#CBD5E1]/40">
                      16:9 Cover Preview
                    </div>
                  )}
                </div>
              </div>

              {/* 1-Click Unsplash Photo Search Drawer */}
              {unsplashOpen && (
                <div className="space-y-3 rounded-xl border border-[#38BDF8]/30 bg-[#0D121D] p-3.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={unsplashQuery}
                      onChange={(e) => setUnsplashQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void handleUnsplashSearch();
                        }
                      }}
                      placeholder="Search editorial photography (e.g. gold bullion, wall street, data screen)..."
                      className="flex-1 rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-xs text-[#F8FAFC]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleUnsplashSearch()}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8] px-3 py-1.5 font-mono text-xs font-bold text-[#06080D]"
                    >
                      <Search className="h-3.5 w-3.5" /> Search
                    </button>
                  </div>

                  {unsplashLoading ? (
                    <div className="py-6 text-center font-mono text-xs text-[#CBD5E1]">
                      <Loader2 className="mx-auto mb-1 h-4 w-4 animate-spin text-[#38BDF8]" />
                      Fetching licensed Unsplash photography...
                    </div>
                  ) : unsplashPhotos.length === 0 ? (
                    <div className="py-4 text-center font-mono text-xs text-[#CBD5E1]/70">
                      No Unsplash thumbnails returned for &ldquo;{unsplashQuery}&rdquo;. Try a broader query.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {unsplashPhotos.map((photo) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              cover_url: photo.url,
                              image_attribution: `Photo by ${photo.photographer} on Unsplash`,
                            }));
                            setUnsplashOpen(false);
                          }}
                          className="group overflow-hidden rounded-lg border border-white/10 bg-[#06080D] text-left transition-colors hover:border-[#D4AF37]"
                        >
                          <img
                            src={photo.thumbUrl}
                            alt={photo.alt}
                            className="aspect-video w-full object-cover transition-transform group-hover:scale-105"
                          />
                          <div className="truncate px-2 py-1 font-mono text-[9px] text-[#CBD5E1]">
                            {photo.photographer}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Key Insights Bullets */}
            <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#06080D] p-4">
              <div className="font-mono text-[11px] font-bold uppercase text-[#D4AF37]">
                Key Institutional Insights (Executive Bullets)
              </div>
              <div className="space-y-2">
                {form.key_insights.map((bullet, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#D4AF37]">•</span>
                    <input
                      type="text"
                      value={bullet}
                      onChange={(e) => updateInsight(idx, e.target.value)}
                      placeholder="Key institutional takeaway..."
                      className="flex-1 rounded-lg border border-white/10 bg-[#0D121D] px-3 py-1.5 text-xs text-[#F8FAFC]"
                    />
                    <button
                      type="button"
                      onClick={() => removeInsight(idx)}
                      className="rounded border border-rose-500/25 p-1.5 text-rose-300 hover:bg-rose-500/15"
                      aria-label="Remove insight bullet"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={newInsightText}
                  onChange={(e) => setNewInsightText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      appendInsight();
                    }
                  }}
                  placeholder="Add new bullet takeaway..."
                  className="flex-1 rounded-lg border border-white/10 bg-[#0D121D] px-3 py-1.5 text-xs text-[#F8FAFC]"
                />
                <button
                  type="button"
                  onClick={appendInsight}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 font-mono text-xs font-bold text-[#D4AF37]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Bullet
                </button>
              </div>
            </div>

            {/* Markdown Content Editor with Write / Preview Toggle */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#06080D] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-2 font-mono text-[11px] font-bold uppercase text-[#D4AF37]">
                    Markdown Body
                  </span>
                  <button
                    type="button"
                    onClick={() => appendMarkdownSnippet("## Section Heading")}
                    className="rounded border border-white/10 bg-[#0D121D] px-2 py-1 font-mono text-[10px] text-[#CBD5E1] hover:border-[#D4AF37]"
                  >
                    + H2
                  </button>
                  <button
                    type="button"
                    onClick={() => appendMarkdownSnippet("- Key structural level or catalyst")}
                    className="rounded border border-white/10 bg-[#0D121D] px-2 py-1 font-mono text-[10px] text-[#CBD5E1] hover:border-[#D4AF37]"
                  >
                    + Bullet
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      appendMarkdownSnippet("```text\nPosition Size = (Equity * Risk%) / (StopPips * PipValue)\n```")
                    }
                    className="rounded border border-white/10 bg-[#0D121D] px-2 py-1 font-mono text-[10px] text-[#CBD5E1] hover:border-[#D4AF37]"
                  >
                    + Formula
                  </button>
                </div>

                <div className="inline-flex rounded-lg border border-white/10 bg-[#0D121D] p-0.5 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => setEditorMode("write")}
                    className={`rounded-md px-2.5 py-1 font-bold uppercase ${
                      editorMode === "write" ? "bg-[#D4AF37] text-[#06080D]" : "text-[#CBD5E1]"
                    }`}
                  >
                    Write
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode("preview")}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-bold uppercase ${
                      editorMode === "preview" ? "bg-[#38BDF8] text-[#06080D]" : "text-[#CBD5E1]"
                    }`}
                  >
                    <Eye className="h-3 w-3" /> Preview
                  </button>
                </div>
              </div>

              {editorMode === "write" ? (
                <textarea
                  required
                  rows={12}
                  value={form.markdown}
                  onChange={(e) => setForm((prev) => ({ ...prev, markdown: e.target.value }))}
                  placeholder="Write your institutional macro analysis or trading playbook in Markdown..."
                  className="w-full rounded-lg border border-white/10 bg-[#0D121D] p-3 font-mono text-xs leading-relaxed text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                />
              ) : (
                <div className="prose prose-invert prose-sm max-w-none rounded-lg border border-white/10 bg-[#0D121D] p-4 text-[#CBD5E1] min-h-[260px]">
                  <ReactMarkdown>{form.markdown || "*Nothing to preview yet.*"}</ReactMarkdown>
                </div>
              )}
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
