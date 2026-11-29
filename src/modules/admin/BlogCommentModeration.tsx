import React, { useCallback, useEffect, useState } from "react";
import { Check, MessageCircle, RefreshCw, X } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../contexts/AuthContext";

interface PendingComment {
  id: string;
  post_slug: string;
  author_name: string;
  body: string;
  created_at: string;
}

export const BlogCommentModeration: React.FC = () => {
  const { userProfile } = useAuth();
  const [items, setItems] = useState<PendingComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("blog_comments")
      .select("id, post_slug, author_name, body, created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) {
      setNotice("Comments could not be loaded. Apply the blog_comments migration in Supabase and verify this account has administrator access.");
      setItems([]);
    } else {
      setItems((data || []) as PendingComment[]);
      setNotice("");
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const moderate = async (item: PendingComment, status: "approved" | "rejected") => {
    if (!userProfile?.id) {
      setNotice("Sign in with an administrator account to moderate comments.");
      return;
    }
    setBusyId(item.id);
    const { error } = await supabase
      .from("blog_comments")
      .update({ status, moderated_at: new Date().toISOString(), moderated_by: userProfile.id })
      .eq("id", item.id)
      .eq("status", "pending");
    if (error) {
      setNotice("The comment could not be updated. Check administrator permissions and the Supabase migration.");
    } else {
      setItems(current => current.filter(comment => comment.id !== item.id));
    }
    setBusyId(null);
  };

  return (
    <section className="rounded-3xl border border-white/10 bg-zinc-900/70 p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <MessageCircle className="h-5 w-5 text-emerald-400" />
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-white">Client blog comments</h2>
            <p className="text-xs text-gray-500">{items.length} awaiting review</p>
          </div>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="rounded-lg border border-white/10 p-2 text-gray-400 hover:text-white disabled:opacity-50" aria-label="Refresh comments">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>
      {notice && <p role="status" className="mb-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-200">{notice}</p>}
      {loading ? <p className="text-xs text-gray-500">Loading comments...</p> :
        items.length === 0 ? <p className="text-xs text-gray-500">No comments are waiting for review.</p> :
        <div className="space-y-3">
          {items.map(item => (
            <article key={item.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">{item.author_name}</p>
                  <p className="text-[10px] text-gray-500">/{item.post_slug} | {new Date(item.created_at).toLocaleString()}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" disabled={busyId === item.id} onClick={() => void moderate(item, "approved")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-400/10 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-400/20 disabled:opacity-50">
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button type="button" disabled={busyId === item.id} onClick={() => void moderate(item, "rejected")} className="inline-flex items-center gap-1 rounded-lg bg-rose-400/10 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-400/20 disabled:opacity-50">
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-300">{item.body}</p>
            </article>
          ))}
        </div>}
    </section>
  );
};
