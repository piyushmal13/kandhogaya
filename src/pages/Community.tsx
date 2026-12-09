import React, { useEffect, useState } from "react";
import {
  MessageSquare,
  ThumbsUp,
  Plus,
  Clock,
  MessageCircle,
  ShieldCheck,
  AlertTriangle,
  Send,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { PageHero } from "../components/institutional/PageHero";
import { CommunityChatPanel } from "../components/community/CommunityChatPanel";
import { BrokerSponsorSlot } from "../components/ads/BrokerSponsorSlot";
import { useAuth } from "../contexts/AuthContext";
import { supabase } from "../lib/supabase";
import { tracker } from "../core/tracker";
import { fetchPublicSiteConfigShared } from "../lib/siteConfigCache";

interface ForumThread {
  id: string;
  category: string;
  title: string;
  snippet: string;
  author: string;
  upvotes: number;
  replies: number;
  tags: string[];
  created_at: string;
  reply_list?: Array<{ id: string; author: string; text: string; created_at: string }>;
}

const CATEGORIES = [
  { id: "ALL", label: "All Discussions" },
  { id: "macro_discussion", label: "Macro & Rates" },
  { id: "prop_firms", label: "Prop Risk Rules" },
  { id: "execution_notes", label: "Execution & Session Notes" },
  { id: "algo_trading", label: "MQL5 / Algo" },
];

export const Community: React.FC = () => {
  const { user } = useAuth();
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [newTitle, setNewTitle] = useState("");
  const [newSnippet, setNewSnippet] = useState("");
  const [newCategory, setNewCategory] = useState("macro_discussion");
  const [isPosting, setIsPosting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [communityLinks, setCommunityLinks] = useState({
    whatsapp_url: "https://chat.whatsapp.com/HINCMAtaVMUH5vKYCZI0bP",
    whatsapp_label: "Join WhatsApp Community",
    telegram_url: "https://t.me/+rg9COtEYk2k3MTll",
    telegram_label: "Join Telegram Macro Channel",
    pinned_notice: "Direct desk updates, high-impact release alerts, and live webinar reminders.",
  });

  useEffect(() => {
    let active = true;
    void fetchPublicSiteConfigShared()
      .then((cfg) => {
        if (active && cfg?.community) {
          setCommunityLinks((prev) => ({ ...prev, ...cfg.community }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [threadsLoaded, setThreadsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/community/threads")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.success && Array.isArray(json.data)) {
          setThreads(json.data);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setThreadsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = filter === "ALL" ? threads : threads.filter((t) => t.category === filter);

  const handleOpenComposer = () => {
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }
    setIsPosting((v) => !v);
    setPostError(null);
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      globalThis.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode: "signin" } }));
      return;
    }

    setPostError(null);
    setSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch("/api/community/threads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: newTitle.trim(),
          snippet: newSnippet.trim(),
          category: newCategory,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setPostError(json.error || "Unable to post thread.");
        return;
      }
      setThreads((curr) => [json.data, ...curr]);
      void tracker.track("community_thread_created", { category: newCategory });
      setNewTitle("");
      setNewSnippet("");
      setIsPosting(false);
    } catch {
      setPostError("Network error publishing forum thread.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpvote = async (id: string) => {
    setThreads((curr) => curr.map((t) => (t.id === id ? { ...t, upvotes: t.upvotes + 1 } : t)));
    void tracker.track("community_upvote", { thread_id: id });
    await fetch(`/api/community/threads/${encodeURIComponent(id)}/upvote`, { method: "POST" }).catch(() => { });
  };

  return (
    <>
      <PageMeta
        title="Trader Discussion Forum & Quantitative Rooms | IFXTrades"
        description="Structured trader forum covering macro catalysts, prop firm drawdown compliance, MQL5 engineering, and raw ECN spread execution notes with anti-spam moderation."
        path="/community"
        keywords={["forex community forum", "prop firm risk discussion", "MQL5 engineering forum", "broker execution audits"]}
      />

      <div className="min-h-screen bg-transparent text-[#CBD5E1] pb-20">
        <PageHero
          eyebrow="Moderated Desk Forum & Floor"
          title="Systematic"
          accentTitle="Trader Forum"
          description="Zero signal selling, zero promo spam. Share verifiable trade post-mortems, session notes, prop-firm risk parameters, and MQL5 engineering discussions."
          actions={
            <button
              type="button"
              onClick={handleOpenComposer}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#D4AF37] px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#06080D] hover:bg-[#E8CC91] shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" /> New Discussion
            </button>
          }
        />

        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-10 pt-6 space-y-6 sm:space-y-8">

          <BrokerSponsorSlot placement="blog_inline_sponsor" />

          {/* Composer */}
          {isPosting && (
            <form onSubmit={handleCreateThread} className="rounded-xl border border-[#D4AF37]/30 bg-[#0D121D] p-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Concise topic headline (min 8 chars)..."
                  className="rounded-lg border border-white/10 bg-[#06080D] px-4 py-2.5 text-sm text-white outline-none focus:border-[#D4AF37]"
                />
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#06080D] px-3 py-2.5 text-xs text-white outline-none"
                >
                  <option value="macro_discussion">Macro &amp; Rates</option>
                  <option value="prop_firms">Prop Risk Rules</option>
                  <option value="execution_notes">Execution &amp; Session Notes</option>
                  <option value="algo_trading">MQL5 / Algo</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={newSnippet}
                onChange={(e) => setNewSnippet(e.target.value)}
                placeholder="Include rules, risk assumptions, or spread measurements (no external Telegram/DM links)..."
                className="w-full rounded-lg border border-white/10 bg-[#06080D] p-3 text-xs text-white outline-none focus:border-[#D4AF37]"
              />
              {postError && (
                <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" /> {postError}
                </div>
              )}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setIsPosting(false)} className="px-4 py-2 text-xs text-slate-400 hover:text-white">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-5 py-2 font-mono text-xs font-bold uppercase text-[#06080D] hover:bg-[#E8CC91] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" /> {submitting ? "Posting..." : "Publish Thread"}
                </button>
              </div>
            </form>
          )}

          {/* Split Forum + Live Desk Chat */}
          <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-5">
              {/* Filter Pills */}
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFilter(c.id)}
                    className={`rounded-md border px-3 py-1.5 font-mono text-[11px] uppercase transition ${filter === c.id
                      ? "border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]"
                      : "border-white/10 bg-[#0D121D] text-slate-400 hover:text-white"
                      }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* Threads List */}
              <div className="space-y-3">
                {!threadsLoaded && threads.length === 0 && (
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D121D] p-6 text-center text-xs text-slate-400">
                    Loading research desk discussions...
                  </div>
                )}
                {threadsLoaded && filtered.length === 0 && (
                  <div className="rounded-xl border border-white/[0.08] bg-[#0D121D] p-6 text-center space-y-2">
                    <div className="text-sm font-semibold text-white">No discussions in this topic yet</div>
                    <p className="text-xs text-slate-400">
                      Start the first post or join our live Telegram and WhatsApp market channels.
                    </p>
                  </div>
                )}
                {filtered.map((t) => {
                  const isOpen = expandedId === t.id;
                  return (
                    <article key={t.id} className="rounded-xl border border-white/[0.08] bg-[#0D121D] p-5 space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                            <span className="rounded bg-white/[0.06] px-2 py-0.5 text-[#38BDF8] uppercase">
                              {t.category.replace("_", " ")}
                            </span>
                            <span className="text-slate-400">by {t.author}</span>
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Clock className="h-3 w-3" /> {new Date(t.created_at).toLocaleDateString()}
                            </span>
                          </div>
                          <h2 className="text-base font-semibold text-white">{t.title}</h2>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleUpvote(t.id)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-[#06080D] px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-[#D4AF37] hover:text-[#D4AF37]"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" /> {t.upvotes}
                        </button>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-300">{t.snippet}</p>

                      <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] font-mono text-[10px]">
                        <div className="flex gap-1.5">
                          {t.tags.map((tag) => (
                            <span key={tag} className="rounded border border-white/10 px-2 py-0.5 text-slate-400">
                              #{tag}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedId(isOpen ? null : t.id)}
                          className="text-[#D4AF37] hover:underline"
                        >
                          {t.replies} replies {isOpen ? "▲" : "▼"}
                        </button>
                      </div>

                      {isOpen && (
                        <div className="mt-2 space-y-2 border-l-2 border-[#D4AF37]/30 pl-3 pt-1">
                          {(t.reply_list || []).length === 0 ? (
                            <div className="text-xs text-slate-500">No peer replies recorded yet.</div>
                          ) : (
                            (t.reply_list || []).map((r) => (
                              <div key={r.id} className="rounded bg-[#06080D] p-2.5 text-xs">
                                <span className="font-mono text-[10px] text-[#38BDF8] font-bold">{r.author}: </span>
                                <span className="text-slate-300">{r.text}</span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4 flex items-center gap-2.5 text-xs text-slate-300">
                <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Automated Anti-Spam Filter blocks signal-selling links, DM solicitation, and unverified profit promises.</span>
              </div>
              <CommunityChatPanel />
            </div>
          </div>

          {/* Official WhatsApp & Telegram Community Desk Channels (Verified In-Page Verification) */}
          <section className="border-t border-white/[0.08] pt-8 space-y-4">
            <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-6 sm:p-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-1.5 max-w-xl">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                  Direct Desk Channels · Verified Access
                </div>
                <h2 className="text-xl font-bold text-white">
                  Official WhatsApp, Telegram &amp; Live Forum Desk
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  {communityLinks.pinned_notice} Connect directly from this page or use the live peer forum above.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <a
                  href={communityLinks.whatsapp_url || "https://chat.whatsapp.com/HINCMAtaVMUH5vKYCZI0bP"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-emerald-500/45 bg-emerald-500/15 px-5 font-mono text-xs font-bold text-emerald-200 transition hover:bg-emerald-500 hover:text-[#06080D]"
                >
                  <MessageCircle className="h-4 w-4" />
                  {communityLinks.whatsapp_label || "Join WhatsApp Community"}
                </a>
                <a
                  href={communityLinks.telegram_url || "https://t.me/+rg9COtEYk2k3MTll"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-[#38BDF8]/45 bg-[#38BDF8]/15 px-5 font-mono text-xs font-bold text-[#E0F2FE] transition hover:bg-[#38BDF8] hover:text-[#06080D]"
                >
                  <Send className="h-4 w-4" />
                  {communityLinks.telegram_label || "Join Telegram Channel"}
                </a>
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
};

export default Community;
