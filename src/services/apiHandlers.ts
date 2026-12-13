import { supabase, safeQuery } from "../lib/supabase";
import {
  Signal, Product, Blog, Course
} from "../types";

import { webinarService } from "./webinarService";
import { productService } from "./productService";
import { marketService } from "./marketService";
import { faqService } from "./faqService";
import { bannerService } from "./bannerService";
import { CRMService } from "../core/crmService";
import { getAllMdxBlogs, getMdxBlogBySlug } from "../lib/content/mdxEngine";

/**
 * Institutional Reliability Wrappers
 */
const withTimeout = async <T>(promise: PromiseLike<T>, ms = 5000): Promise<T> => {
  let timeoutId: any;

  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("timeout")), ms);
  });

  return Promise.race([
    Promise.resolve(promise).finally(() => clearTimeout(timeoutId)),
    timeout,
  ]);
};

const safeExecute = async (
  fn: () => PromiseLike<any> | Promise<any>,
  retries = 1
): Promise<any> => {
  try {
    const res = await fn();

    if (res?.error) throw res.error;

    return res;
  } catch {
    if (retries > 0) return safeExecute(fn, retries - 1);
    throw new Error("Operation failed");
  }
};

// --- WEBINARS ---

export const getWebinars = async () => {
  return webinarService.getWebinars();
};

export const getWebinarById = async (id: string) => {
  return webinarService.getWebinarById(id);
};

export const checkWebinarRegistration = async (webinarId: string, userId: string) => {
  const { data, error } = await supabase
    .from("webinar_registrations")
    .select("id")
    .eq("webinar_id", webinarId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    return false;
  }
  return !!data;
};

// --- SIGNALS ---

export const getSignals = async () => {
  // Return local mock executions since signals table is dropped
  return [
    {
      id: "exec-1",
      asset: "XAUUSD",
      symbol: "XAUUSD",
      direction: "BUY",
      entry_price: 2345.85,
      entry: 2345.85,
      stop_loss: 2330.00,
      take_profit: 2380.00,
      status: "active",
      created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString()
    },
    {
      id: "exec-2",
      asset: "EURUSD",
      symbol: "EURUSD",
      direction: "SELL",
      entry_price: 1.08250,
      entry: 1.08250,
      stop_loss: 1.08900,
      take_profit: 1.07200,
      status: "active",
      created_at: new Date(Date.now() - 15 * 60 * 1000).toISOString()
    },
    {
      id: "exec-3",
      asset: "GBPUSD",
      symbol: "GBPUSD",
      direction: "BUY",
      entry_price: 1.27420,
      entry: 1.27420,
      stop_loss: 1.26800,
      take_profit: 1.28900,
      status: "active",
      created_at: new Date(Date.now() - 45 * 60 * 1000).toISOString()
    },
    {
      id: "exec-4",
      asset: "USDJPY",
      symbol: "USDJPY",
      direction: "BUY",
      entry_price: 156.40,
      entry: 156.40,
      stop_loss: 155.20,
      take_profit: 158.50,
      status: "active",
      created_at: new Date(Date.now() - 120 * 60 * 1000).toISOString()
    },
    {
      id: "exec-5",
      asset: "USDCAD",
      symbol: "USDCAD",
      direction: "SELL",
      entry_price: 1.3650,
      entry: 1.3650,
      stop_loss: 1.3720,
      take_profit: 1.3510,
      status: "active",
      created_at: new Date(Date.now() - 180 * 60 * 1000).toISOString()
    }
  ] as unknown as Signal[];
};

// --- ALGORITHMS / PRODUCTS ---

export const getProducts = async () => {
  return productService.getProducts();
};

export const getProductById = async (id: string) => {
  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, category, video_explanation_url, image_url, created_at, performance_data, long_plan_offers")
    .eq("id", id)
    .single();
  
  if (error) {
    return null;
  }
  return data as unknown as Product;
};

export const subscribeToAlgo = async (userId: string, algoId: string, durationDays: number) => {
  try {
    const key = `IFX-${Math.random().toString(36).toUpperCase().substring(2, 6)}-${Math.random().toString(36).toUpperCase().substring(2, 6)}`;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + durationDays);

    const res = await safeExecute(() =>
      withTimeout(
        supabase.from('bot_licenses').insert({
          user_id: userId,
          algo_id: algoId,
          license_key: key,
          is_active: true,
          expires_at: expiresAt.toISOString()
        }).select().maybeSingle()
      )
    );

    const data = res?.data ?? null;

    return {
      success: true,
      data: data ?? null
    };
  } catch {
    return {
      success: false,
      error: "Something went wrong. Please try again."
    };
  }
};

// --- BLOG / CONTENT ---

const normalizeBlogRecord = (raw: Record<string, unknown>): Blog | null => {
  const slug = String(raw.slug || raw.id || "").trim();
  const title = String(raw.title || "").trim();
  if (!slug || !title) return null;
  const createdAt = String(raw.created_at || raw.published_at || raw.publishedAt || new Date().toISOString());
  const body = String(raw.body || raw.content || raw.excerpt || raw.subtitle || "");
  const excerpt = String(raw.content || raw.excerpt || raw.subtitle || body.slice(0, 200));
  const rawMeta = (raw.metadata && typeof raw.metadata === "object" ? raw.metadata : {}) as Record<string, unknown>;
  const imageUrl = String(raw.image_url || raw.featured_image || "");
  const readingTime = typeof raw.reading_time === "string"
    ? raw.reading_time
    : typeof rawMeta.reading_time === "string"
      ? rawMeta.reading_time
      : "5 min read";

  return {
    ...(raw as unknown as Blog),
    id: String(raw.id || slug),
    slug,
    title,
    bold_headline: String(raw.bold_headline || rawMeta.bold_headline || raw.subtitle || title),
    category: String(raw.category || "Macro Research"),
    status: String(raw.status || "published") as Blog["status"],
    content_type: (raw.content_type as Blog["content_type"]) || "article",
    created_at: createdAt,
    body,
    content: excerpt,
    featured_image: String(raw.featured_image || imageUrl),
    image_url: imageUrl,
    author_name: String(raw.author_name || (typeof raw.author === "string" ? raw.author : "IFXTrades Market Desk")),
    metadata: {
      ...rawMeta,
      reading_time: readingTime,
      excerpt: typeof rawMeta.excerpt === "string" ? rawMeta.excerpt : excerpt,
    } as Blog["metadata"],
  };
};

export const getBlogPosts = async (page = 0, pageSize = 9, searchQuery = "") => {
  const apiPosts: Blog[] = [];
  try {
    const params = new URLSearchParams({
      type: "blog",
      page: String(page + 1),
      limit: String(pageSize),
    });
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    const resp = await fetch(`/api/content?${params.toString()}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (resp.ok) {
      const json: unknown = await resp.json();
      if (Array.isArray(json)) {
        for (const item of json) {
          if (item && typeof item === "object") {
            const normalized = normalizeBlogRecord(item as Record<string, unknown>);
            if (normalized) apiPosts.push(normalized);
          }
        }
      }
    }
  } catch {
    // Fall back gracefully to local MDX + Supabase when API is unreachable
  }

  const mdxMapped = getAllMdxBlogs().map((p) => ({
    id: `mdx-${p.slug}`,
    author_id: "ifx-desk",
    category: p.category,
    title: p.title,
    bold_headline: p.bold_headline,
    slug: p.slug,
    content_type: "article",
    status: "published",
    body: p.body,
    content: p.excerpt,
    featured_image: p.image_url,
    image_url: p.image_url,
    created_at: p.published_at,
    author_name: p.author,
    author_bio: "IFXTrades Quantitative Research Desk",
    metadata: {
      tags: p.tags,
      key_insights: p.key_insights,
      reading_time: p.reading_time,
      excerpt: p.excerpt,
    },
  })) as unknown as Blog[];

  let dbPosts: Blog[] = [];
  if (apiPosts.length === 0) {
    try {
      let query = supabase
        .from('content_posts')
        .select('id, author_id, category, title, slug, content_type, status, featured_image, image_url, created_at, metadata, author_bio')
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .range(0, 29);

      if (searchQuery) {
        query = query.ilike('title', `%${searchQuery}%`);
      }

      const res = await safeQuery<Blog[]>(query);
      if (Array.isArray(res)) dbPosts = res;
    } catch {
      // Non-blocking fallback to Git MDX archive
    }
  }

  const seenSlugs = new Set<string>();
  const combined: Blog[] = [];
  const sourcePool = apiPosts.length > 0 ? apiPosts : [...mdxMapped, ...dbPosts];
  for (const post of sourcePool) {
    if (!post?.slug || seenSlugs.has(post.slug)) continue;
    if (searchQuery && apiPosts.length === 0) {
      const q = searchQuery.toLowerCase();
      const hay = `${post.title} ${post.category} ${(post as any).content || ""}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    seenSlugs.add(post.slug);
    combined.push(post);
  }

  return apiPosts.length > 0
    ? combined.slice(0, pageSize)
    : combined.slice(page * pageSize, (page + 1) * pageSize);
};

export const getBlogPostBySlug = async (slug: string) => {
  const cleanSlug = decodeURIComponent(String(slug || "")).replace(/^\/+|\/+$/g, "");
  if (!cleanSlug) return null;

  const mdx = getMdxBlogBySlug(cleanSlug);
  if (mdx) {
    return {
      id: `mdx-${mdx.slug}`,
      author_id: "ifx-desk",
      category: mdx.category,
      title: mdx.title,
      bold_headline: mdx.bold_headline,
      slug: mdx.slug,
      content_type: "article",
      status: "published",
      body: mdx.body,
      content: mdx.body,
      featured_image: mdx.image_url,
      image_url: mdx.image_url,
      created_at: mdx.published_at,
      author_name: mdx.author,
      author_bio: "IFXTrades Quantitative Research Desk",
      metadata: {
        tags: mdx.tags,
        key_insights: mdx.key_insights,
        reading_time: mdx.reading_time,
        excerpt: mdx.excerpt,
      },
    } as unknown as Blog;
  }

  try {
    const resp = await fetch(`/api/content/${encodeURIComponent(cleanSlug)}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (resp.ok) {
      const json: unknown = await resp.json();
      if (json && typeof json === "object") {
        const normalized = normalizeBlogRecord(json as Record<string, unknown>);
        if (normalized) return normalized;
      }
    }
  } catch {
    // Fall back to direct Supabase lookup
  }

  const { data, error } = await supabase
    .from('content_posts')
    .select('id, author_id, category, title, slug, content_type, status, body, content, featured_image, image_url, created_at, metadata, author_bio')
    .eq('slug', cleanSlug)
    .single();

  if (error) return null;
  return data as Blog;
};

// --- ACADEMY / COURSES ---

export const getCourses = async () => {
  try {
    const res = await safeQuery<Course[]>(
      supabase
        .from("courses")
        .select("*, chapters:lessons(*)")
        .order("created_at", { ascending: false })
    );

    return res || [];
  } catch (err) {
    console.error("Institutional Academy Course Error:", err);
    return [];
  }
};


export const getCourseById = async (id: string) => {
  const { data, error } = await supabase
    .from("courses")
    .select("*, chapters:lessons(*)")
    .eq("id", id)
    .single();
  
  if (error) {
    return null;
  }
  return data as Course;
};

export const checkUserAccess = async (userId: string, itemId: string) => {
  const { data, error } = await supabase
    .from("user_access")
    .select("id")
    .eq("user_id", userId)
    .eq("item_id", itemId)
    .maybeSingle();
  
  if (error) return false;
  return !!data;
};

// --- REALTIME ---

export const subscribeToSignals = (callback: (payload: unknown) => void) => {
  // Return dummy subscription object with unsubscribe
  return {
    unsubscribe: () => {}
  } as any;
};

export const subscribeToWebinars = (callback: (payload: unknown) => void) => {
  return supabase
    .channel('public:webinars')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'webinars' }, callback)
    .subscribe();
};

// --- AGENTS & SALES ---

export const getAgentStats = async (agentId: string) => {
  const { data: sales, error: salesError } = await supabase
    .from("sales_tracking")
    .select("id, sale_amount, created_at")
    .eq("agent_id", agentId);

  if (salesError) return { totalSales: 0, revenue: 0, referrals: 0 };

  const revenue = (sales || []).reduce((acc, sale) => acc + (sale.sale_amount || 0), 0);
  
  const { count: referrals } = await supabase
    .from("users")
    .select("*", { count: 'exact', head: true })
    .eq("referred_by", agentId);

  return {
    totalSales: (sales || []).length,
    revenue,
    referrals: referrals || 0
  };
};

export const trackSale = async (agentId: string, userId: string, productId: string, amount: number) => {
  try {
    const res = await safeExecute(() =>
      withTimeout(
        supabase
          .from("sales_tracking")
          .insert({
            agent_id: agentId,
            user_id: userId,
            product_id: productId,
            sale_amount: amount
          }).select().maybeSingle()
      )
    );

    const data = res?.data ?? null;

    return {
      success: true,
      data: data ?? null
    };
  } catch {
    return {
      success: false,
      error: "Something went wrong. Please try again."
    };
  }
};

export const sendContactMessage = async (name: string, email: string, subject: string, message: string) => {
  try {
    await safeExecute(() =>
      withTimeout(
        CRMService.captureInquiry({ name, email, subject, message })
      )
    );
    return {
      success: true
    };
  } catch (err) {
    console.error("Institutional Contact Signal Error:", err);
    return {
      success: false,
      error: "Something went wrong. Please try again."
    };
  }
};

export const subscribeToNewsletter = async (email: string) => {
  try {
    await safeExecute(() =>
      withTimeout(
        CRMService.captureLead(email, "Newsletter_Subscription")
      )
    );
    return {
      success: true
    };
  } catch {
    return {
      success: false,
      error: "Something went wrong. Please try again."
    };
  }
};

export const submitPaymentProof = async (userId: string, plan: string, amount: number, screenshotUrl: string) => {
  // 1. Structural Signal Validation
  if (!userId || !plan || !screenshotUrl || amount <= 0) {
    return { success: false, error: "Invalid payment signal. All fields are required." };
  }

  try {
    // 2. Performance Discovery: Prevent Spam Toggles
    const { data: existing } = await supabase
      .from("payment_proofs")
      .select("id")
      .eq("user_id", userId)
      .eq("status", "pending")
      .maybeSingle();

    if (existing) {
      return { success: false, error: "Active fulfillment signal already exists. Awaiting institutional approval." };
    }

    // 3. Fulfill Discovery: Register Proof Signal
    const { error } = await supabase
      .from("payment_proofs")
      .insert([{
        user_id: userId,
        plan,
        amount,
        proof_url: screenshotUrl,
        status: "pending"
      }]);

    if (error) throw error;

    return { success: true };
  } catch (err) {
    console.error("Institutional Payment Proof Signal: Submission failed.", err);
    return { success: false, error: "Communication signal lost. Please retry artifact discovery." };
  }
};

export const registerForWebinar = async (webinarId: string, userId: string, email: string) => {
  try {
    const { data: existing } = await supabase
      .from('webinar_registrations')
      .select('id')
      .eq('webinar_id', webinarId)
      .eq('user_id', userId)
      .maybeSingle();

    if (existing) return { success: true, alreadyRegistered: true };

    // Get webinar title for better CRM context
    const { data: webinar } = await supabase.from("webinars").select("title").eq("id", webinarId).maybeSingle();

    await safeExecute(() =>
      withTimeout(
        CRMService.registerForWebinar(userId, webinarId, email, webinar?.title)
      )
    );

    safeExecute(() =>
      supabase.rpc('increment_webinar_registrations', { webinar_id: webinarId })
    ).catch(() => {});

    return {
      success: true
    };
  } catch (err) {
    console.error("Institutional Webinar Registration Error:", err);
    return {
      success: false,
      error: "Something went wrong. Please try again."
    };
  }
};


// --- MARKET DATA ---

export const getMarketData = async () => {
  return marketService.getMarketPairs();
};

export const subscribeToMarketData = (callback: (payload: any) => void) => {
  return supabase
    .channel('public:market_data')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'market_data' }, callback)
    .subscribe();
};

// --- PERFORMANCE RESULTS ---

export const getPerformanceResults = async () => {
  return safeQuery<any[]>(
    supabase
      .from("performance_results")
      .select("id, month, year, return_pct, win_rate, pips, created_at")
      .order("created_at", { ascending: true })
  );
};
// --- REVIEWS / SOCIAL PROOF ---

export const getReviews = async (limit = 10) => {
  const { data, error } = await supabase
    .from("reviews")
    .select("id, name, role, text, rating, region, image_url, created_at")
    .eq("status", "approved")
    .order("priority", { ascending: false })
    .limit(limit);

  if (error) return [];
  return data.map((r: any) => ({
    id: r.id,
    name: r.name || "Institutional Client",
    role: r.role || "Elite Trader",
    feedback: r.text,
    location: r.region || "Confidential",
    rating: r.rating || 5,
    image_url: r.image_url
  }));
};

// --- FAQ ---

export const getFaqs = async (limit = 10) => {
  return faqService.getFaqs(limit);
};

// --- BANNERS ---

export const getBanners = async (placement?: string) => {
  return bannerService.getBanners(placement);
};
