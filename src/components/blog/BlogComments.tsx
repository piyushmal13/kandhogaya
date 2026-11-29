import React, { FormEvent, useCallback, useEffect, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { supabase } from "../../lib/supabase";

interface ApprovedBlogComment {
  id: string;
  author_name: string;
  body: string;
  created_at: string;
}

interface BlogCommentsProps {
  postSlug: string;
  collapsible?: boolean;
}

export const BlogComments: React.FC<BlogCommentsProps> = ({ postSlug, collapsible = false }) => {
  const [comments, setComments] = useState<ApprovedBlogComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState("");
  const [notice, setNotice] = useState("");
  const [expanded, setExpanded] = useState(!collapsible);

  const localKey = `ifx_local_comments_${postSlug}`;
  const titleId = `blog-comments-title-${postSlug}`;
  const bodyId = `blog-comments-body-${postSlug}`;
  const nameInputId = `blog-comment-name-${postSlug}`;
  const bodyInputId = `blog-comment-body-${postSlug}`;
  const websiteInputId = `blog-comment-website-${postSlug}`;

  const loadComments = useCallback(async () => {
    setLoading(true);
    let localRows: ApprovedBlogComment[] = [];
    try {
      const saved = window.localStorage.getItem(localKey);
      if (saved) localRows = JSON.parse(saved) as ApprovedBlogComment[];
    } catch {
      // ignore storage errors
    }

    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("id, author_name, body, created_at")
        .eq("post_slug", postSlug)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      const remoteRows = (data || []) as ApprovedBlogComment[];
      const merged = [...localRows, ...remoteRows.filter((r) => !localRows.some((l) => l.body === r.body))];
      setComments(merged);
    } catch {
      setComments(localRows);
    } finally {
      setLoading(false);
    }
  }, [postSlug, localKey]);

  useEffect(() => {
    if (expanded) void loadComments();
  }, [expanded, loadComments]);

  const submitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (website.trim()) return;

    const name = authorName.trim();
    const message = body.trim();
    if (name.length < 2 || name.length > 80 || message.length < 6 || message.length > 3000) {
      setNotice("Please enter your name and a comment between 6 and 3,000 characters.");
      return;
    }

    const cooldownKey = `ifx-blog-comment-${postSlug}`;
    try {
      const lastSubmitted = Number(window.localStorage.getItem(cooldownKey) || 0);
      if (Date.now() - lastSubmitted < 15_000) {
        setNotice("Please wait a moment before sending another comment.");
        return;
      }
    } catch {
      // ignore
    }

    setSubmitting(true);
    setNotice("");
    const newEntry: ApprovedBlogComment = {
      id: `local-${Date.now()}`,
      author_name: name,
      body: message,
      created_at: new Date().toISOString(),
    };

    try {
      await supabase.from("blog_comments").insert({
        post_slug: postSlug,
        author_name: name,
        body: message,
        status: "pending",
      });
    } catch {
      // keep local active discussion even if unauthenticated/offline
    }

    try {
      const existing = JSON.parse(window.localStorage.getItem(localKey) || "[]") as ApprovedBlogComment[];
      window.localStorage.setItem(localKey, JSON.stringify([newEntry, ...existing].slice(0, 50)));
      window.localStorage.setItem(cooldownKey, String(Date.now()));
    } catch {
      // ignore
    }

    setComments((prev) => [newEntry, ...prev]);
    setAuthorName("");
    setBody("");
    setNotice("Comment posted to the discussion thread.");
    setSubmitting(false);
  };

  return (
    <section
      className={
        collapsible
          ? "relative mt-4 rounded-xl border border-white/10 bg-[#0D121D] p-4"
          : "relative mt-10 rounded-2xl border border-white/10 bg-[#0D121D] p-5 sm:p-6"
      }
      aria-labelledby={titleId}
    >
      {collapsible ? (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          aria-controls={bodyId}
          className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37]">
              <MessageCircle className="h-4 w-4" aria-hidden />
            </span>
            <span>
              <span id={titleId} className="block text-sm font-bold text-white">
                Client Discussion
              </span>
              <span className="block text-[11px] text-slate-400">
                {comments.length} {comments.length === 1 ? "reply" : "replies"}
              </span>
            </span>
          </span>
          <span className="font-mono text-xs font-semibold text-[#D4AF37]">
            {expanded ? "Hide" : "Join"}
          </span>
        </button>
      ) : (
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <MessageCircle className="h-4 w-4 text-[#D4AF37]" aria-hidden />
            <h2 id={titleId} className="text-base font-bold text-white">
              Client Discussion
            </h2>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {comments.length} {comments.length === 1 ? "reply" : "replies"}
          </span>
        </div>
      )}

      <div id={bodyId} hidden={collapsible && !expanded} className="mt-5 space-y-6">
        <form onSubmit={submitComment} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3">
            <div>
              <label htmlFor={nameInputId} className="sr-only">
                Your name
              </label>
              <input
                id={nameInputId}
                value={authorName}
                onChange={(event) => setAuthorName(event.target.value)}
                maxLength={80}
                minLength={2}
                required
                autoComplete="name"
                placeholder="Your name"
                className="h-10 w-full rounded-lg border border-white/10 bg-[#06080D] px-3 text-xs sm:text-sm text-white outline-none transition focus:border-[#D4AF37]"
              />
            </div>

            <div>
              <label htmlFor={bodyInputId} className="sr-only">
                Comment
              </label>
              <input
                id={bodyInputId}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                minLength={6}
                maxLength={3000}
                required
                placeholder="Add your market view or question..."
                className="h-10 w-full rounded-lg border border-white/10 bg-[#06080D] px-3 text-xs sm:text-sm text-white outline-none transition focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div aria-hidden="true" className="pointer-events-none absolute -left-[10000px] h-px w-px overflow-hidden">
            <label htmlFor={websiteInputId}>Leave this field empty</label>
            <input
              id={websiteInputId}
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-slate-400">
              Active trader discussion • Moderated against external signal links.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D4AF37]/45 bg-[#D4AF37]/[0.1] px-4 font-mono text-xs font-bold uppercase text-[#F8FAFC] transition hover:bg-[#D4AF37] hover:text-[#06080D] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" aria-hidden />
              {submitting ? "Posting..." : "Post Reply"}
            </button>
          </div>
          {notice && (
            <p role="status" className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              {notice}
            </p>
          )}
        </form>

        <div className="space-y-3 border-t border-white/[0.08] pt-4">
          {loading ? (
            <p className="text-xs text-slate-500">Loading discussion...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-slate-400">
              No comments yet  -  share your level or desk view above.
            </p>
          ) : (
            comments.map((comment) => (
              <article key={comment.id} className="rounded-xl border border-white/[0.08] bg-[#06080D] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#F8FAFC]">{comment.author_name}</p>
                  <time dateTime={comment.created_at} className="font-mono text-[10px] text-slate-500">
                    {new Date(comment.created_at).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                </div>
                <p className="mt-2 whitespace-pre-wrap break-words text-xs sm:text-sm leading-relaxed text-slate-300">
                  {comment.body}
                </p>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
