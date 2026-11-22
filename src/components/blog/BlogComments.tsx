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
}

export const BlogComments: React.FC<BlogCommentsProps> = ({ postSlug }) => {
  const [comments, setComments] = useState<ApprovedBlogComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState("");
  const [notice, setNotice] = useState("");

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("blog_comments")
        .select("id, author_name, body, created_at")
        .eq("post_slug", postSlug)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      setComments((data || []) as ApprovedBlogComment[]);
    } catch (error) {
      console.error("[BlogComments] Could not load approved comments:", error);
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [postSlug]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const submitComment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (website.trim()) return;
    const name = authorName.trim();
    const message = body.trim();
    if (name.length < 2 || name.length > 80 || message.length < 12 || message.length > 3000) {
      setNotice("Please enter your name and a comment between 12 and 3,000 characters.");
      return;
    }

    const cooldownKey = `ifx-blog-comment-${postSlug}`;
    const lastSubmitted = Number(window.localStorage.getItem(cooldownKey) || 0);
    if (Date.now() - lastSubmitted < 30_000) {
      setNotice("Please wait a moment before sending another comment.");
      return;
    }

    setSubmitting(true);
    setNotice("");
    try {
      const { error } = await supabase.from("blog_comments").insert({
        post_slug: postSlug,
        author_name: name,
        body: message,
        status: "pending"
      });
      if (error) throw error;

      window.localStorage.setItem(cooldownKey, String(Date.now()));
      setAuthorName("");
      setBody("");
      setNotice("Thank you. Your comment has been received and will appear after editorial review.");
    } catch (error) {
      console.error("[BlogComments] Comment submission failed:", error);
      setNotice("We could not submit your comment. Please try again shortly.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-16 rounded-3xl border border-white/10 bg-white/[0.02] p-6 sm:p-8" aria-labelledby="blog-comments-title">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-400/20 bg-blue-400/10 text-blue-300">
          <MessageCircle className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h2 id="blog-comments-title" className="text-lg font-bold text-white">Client discussion</h2>
          <p className="text-xs text-gray-500">{comments.length} published comments</p>
        </div>
      </div>

      <form onSubmit={submitComment} className="mt-6 space-y-4">
        <div>
          <label htmlFor="blog-comment-name" className="mb-1.5 block text-xs font-semibold text-gray-300">Your name</label>
          <input
            id="blog-comment-name"
            value={authorName}
            onChange={event => setAuthorName(event.target.value)}
            maxLength={80}
            minLength={2}
            required
            autoComplete="name"
            placeholder="Name shown with your comment"
            className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-blue-400/50"
          />
        </div>

        <div>
          <label htmlFor="blog-comment-body" className="mb-1.5 block text-xs font-semibold text-gray-300">Comment</label>
          <textarea
            id="blog-comment-body"
            value={body}
            onChange={event => setBody(event.target.value)}
            minLength={12}
            maxLength={3000}
            rows={4}
            required
            placeholder="Share a question, observation, or considered response…"
            className="w-full resize-y rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm leading-relaxed text-white outline-none transition focus:border-blue-400/50"
          />
          <p className="mt-1 text-right text-[10px] text-gray-600">{body.length}/3000</p>
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute -left-[10000px] h-px w-px overflow-hidden">
          <label htmlFor="blog-comment-website">Leave this field empty</label>
          <input
            id="blog-comment-website"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={event => setWebsite(event.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-lg text-[11px] leading-relaxed text-gray-500">Comments are reviewed before appearing publicly. Please keep discussion respectful and relevant to the article.</p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" aria-hidden />
            {submitting ? "Sending…" : "Submit comment"}
          </button>
        </div>
        {notice && <p role="status" className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-gray-300">{notice}</p>}
      </form>

      <div className="mt-8 space-y-4 border-t border-white/10 pt-6">
        {loading ? (
          <p className="text-xs text-gray-500">Loading discussion…</p>
        ) : comments.length === 0 ? (
          <p className="text-xs text-gray-500">No published comments yet. Start the discussion.</p>
        ) : comments.map(comment => (
          <article key={comment.id} className="rounded-2xl border border-white/10 bg-black/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-white">{comment.author_name}</p>
              <time dateTime={comment.created_at} className="text-[10px] text-gray-500">
                {new Date(comment.created_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" })}
              </time>
            </div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-300">{comment.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
};
