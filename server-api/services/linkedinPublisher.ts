import { rejectionKind, linkedInStatus } from "./linkedinStatus";
import { readSocialMemory } from "./socialMemoryService";
function linkedInToken() {
  return (process.env.LINKEDIN_ACCESS_TOKEN || "").trim().replace(/^Bearer\s+/i,"").trim();
}

async function diagnostic(response:Response,stage:string) {
  const kind = rejectionKind(await response.text().catch(()=>""));
  console.warn("[IFX-LINKEDIN]",stage,response.status,kind);
  return kind;
}

// Read-only check. Lookup permission is independent of permission to publish.
export async function inspectCompanyConnection() {
  const ctx=await resolveLinkedInCompanyContext();
  const version=getActiveLinkedInVersion();
  console.info("[IFX-LINKEDIN] company",Boolean(ctx.orgUrn),"auto",ctx.autoPublishNewsletters,"version",version);
  void readSocialMemory().then(rows=>{
    const previous=rows.find(row=>row.linkedin_error || row.linkedin_sent);
    if(previous) console.info("[IFX-LINKEDIN] previous",linkedInStatus({sent:previous.linkedin_sent,error:previous.linkedin_error}),rejectionKind(previous.linkedin_error||""));
  }).catch(()=>{});
  if(!ctx.orgUrn || !linkedInToken()) return;
  const lookup=await fetch("https://api.linkedin.com/rest/organizations/"+ctx.orgUrn.split(":").pop(),{
    headers:{Authorization:"Bearer "+linkedInToken(),"LinkedIn-Version":version,"X-Restli-Protocol-Version":"2.0.0"},
    signal:AbortSignal.timeout(6500)
  });
  if(!lookup.ok) {await diagnostic(lookup,"lookup");return;}
  const org=await lookup.json();
  const verified=org.vanityName?.toLowerCase()==="ifxtrades" && ctx.orgUrn==="urn:li:organization:"+org.id;
  console.info("[IFX-LINKEDIN] branded_page",verified);
}

/**
 * IFXTrades LinkedIn Company Page Publisher & Live URL Verifier
 * Location: server-api/services/linkedinPublisher.ts
 *
 * Enforces `linkedin-company-manager` guardrails:
 * 1. Strict Company Organization publishing ONLY (`urn:li:organization:...` or Company Webhook;
 *    personal profile URNs `urn:li:person:...` are strictly blocked).
 * 2. Live URL & backend verification before ANY LinkedIn dispatch (never post dead/404 slugs).
 * 3. Native LinkedIn `/rest/posts` `content.article` metadata embedding for clickable Article Cards,
 *    with graceful commentary-only retry and `/v2/ugcPosts` `shareMediaCategory: "ARTICLE"` fallback.
 */

import { supabaseAdmin as supabase } from "../utils/supabase";
import { BRANDING } from "../../src/constants/branding";
import { ensureOffloadSchema, getOffloadClient } from "../../src/lib/db/client";
import { getSeoNewsArticleBySlugOrWireId } from "./seoEditorialService";
import { readServerMdxBlogBySlug, readServerMdxBlogs } from "./mdxRepository";
import { unslopSocialCopy } from "./growthSocialBrain";
import { containsForbiddenBranding } from "./validationPipeline";

const LINKEDIN_COMPANY_KEY = "ifx_linkedin_company_v1";
const WEBSITE_ORIGIN = "https://www.ifxtrades.com";
const API_ORIGIN = "https://api.ifxtrades.com";
const DEFAULT_BLOG_FALLBACK_URL = `${WEBSITE_ORIGIN}/blog`;
const VERIFY_TIMEOUT_MS = 4500;

const KNOWN_PUBLIC_ROUTES = new Set([
  "/",
  "/blog",
  "/intelligence",
  "/journal",
  "/tradebook",
  "/auditor",
  "/algorithms",
  "/algorithms/studio",
  "/brokers",
  "/calculators",
  "/calendar",
  "/academy",
  "/webinars",
  "/partners",
  "/about",
  "/pricing",
  "/contact",
]);

export interface SavedLinkedInCompanyConfig {
  org_urn: string;
  org_name: string;
  org_page_url: string;
  newsletter_series_title: string;
  company_webhook_url: string;
  auto_publish_newsletters: boolean;
  updated_at: string | null;
}

let cachedLiCompany: { expiresAt: number; value: SavedLinkedInCompanyConfig } | null = null;

export function resetLinkedInConfigCacheForTests(): void {
  cachedLiCompany = null;
}

export function normalizeLinkedInOrgUrn(raw: string | undefined | null): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  if (/^urn:li:person:/i.test(trimmed)) {
    // Explicitly reject urn:li:person:... so personal accounts can never be targeted
    return "";
  }
  if (/^urn:li:organization:\d+$/i.test(trimmed)) {
    return `urn:li:organization:${trimmed.split(":").pop()}`;
  }
  if (/^\d{4,}$/.test(trimmed)) {
    return `urn:li:organization:${trimmed}`;
  }
  const urlMatch = trimmed.match(/linkedin\.com\/company\/(\d+)/i);
  if (urlMatch?.[1]) {
    return `urn:li:organization:${urlMatch[1]}`;
  }
  return "";
}

async function ensureAdminSettingsTable() {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    await client.execute(
      `CREATE TABLE IF NOT EXISTS admin_settings (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    );
    return client;
  } catch {
    return null;
  }
}

export async function readSavedLinkedInCompanyConfig(
  forceRefresh = false
): Promise<SavedLinkedInCompanyConfig> {
  if (!forceRefresh && cachedLiCompany && Date.now() < cachedLiCompany.expiresAt) {
    return cachedLiCompany.value;
  }
  const fallback: SavedLinkedInCompanyConfig = {
    org_urn: normalizeLinkedInOrgUrn(process.env.LINKEDIN_ORG_URN || process.env.LINKEDIN_AUTHOR_URN),
    org_name: "IFXTrades",
    org_page_url: BRANDING.linkedInCompanyUrl || "https://www.linkedin.com/company/ifxtrades/",
    newsletter_series_title: "IFXTrades Institutional Desk Newsletter",
    company_webhook_url: (process.env.LINKEDIN_COMPANY_WEBHOOK_URL || "").trim(),
    auto_publish_newsletters: true,
    updated_at: null,
  };
  try {
    const client = await ensureAdminSettingsTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT value_json FROM admin_settings WHERE key = ? LIMIT 1`,
        args: [LINKEDIN_COMPANY_KEY],
      });
      const raw = rs.rows?.[0]?.value_json ? String(rs.rows[0].value_json) : "";
      if (raw) {
        const val = JSON.parse(raw) as Record<string, unknown>;
        const resolved: SavedLinkedInCompanyConfig = {
          org_urn: normalizeLinkedInOrgUrn(typeof val.org_urn === "string" ? val.org_urn : "") || fallback.org_urn,
          org_name: typeof val.org_name === "string" && val.org_name.trim() ? val.org_name.trim() : fallback.org_name,
          org_page_url:
            typeof val.org_page_url === "string" && val.org_page_url.trim()
              ? val.org_page_url.trim()
              : fallback.org_page_url,
          newsletter_series_title:
            typeof val.newsletter_series_title === "string" && val.newsletter_series_title.trim()
              ? val.newsletter_series_title.trim()
              : fallback.newsletter_series_title,
          company_webhook_url:
            typeof val.company_webhook_url === "string"
              ? val.company_webhook_url.trim()
              : fallback.company_webhook_url,
          auto_publish_newsletters:
            typeof val.auto_publish_newsletters === "boolean" ? val.auto_publish_newsletters : true,
          updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
        };
        cachedLiCompany = { expiresAt: Date.now() + 15_000, value: resolved };
        return resolved;
      }
    }
  } catch {
    // fallback to Supabase
  }
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", LINKEDIN_COMPANY_KEY)
        .maybeSingle();
      if (!error && data?.value && typeof data.value === "object") {
        const val = data.value as Record<string, unknown>;
        const resolved: SavedLinkedInCompanyConfig = {
          org_urn: normalizeLinkedInOrgUrn(typeof val.org_urn === "string" ? val.org_urn : "") || fallback.org_urn,
          org_name: typeof val.org_name === "string" && val.org_name.trim() ? val.org_name.trim() : fallback.org_name,
          org_page_url:
            typeof val.org_page_url === "string" && val.org_page_url.trim()
              ? val.org_page_url.trim()
              : fallback.org_page_url,
          newsletter_series_title:
            typeof val.newsletter_series_title === "string" && val.newsletter_series_title.trim()
              ? val.newsletter_series_title.trim()
              : fallback.newsletter_series_title,
          company_webhook_url:
            typeof val.company_webhook_url === "string"
              ? val.company_webhook_url.trim()
              : fallback.company_webhook_url,
          auto_publish_newsletters:
            typeof val.auto_publish_newsletters === "boolean" ? val.auto_publish_newsletters : true,
          updated_at: typeof val.updated_at === "string" ? val.updated_at : null,
        };
        cachedLiCompany = { expiresAt: Date.now() + 15_000, value: resolved };
        return resolved;
      }
    } catch {
      // non-fatal
    }
  }
  return fallback;
}

export async function saveLinkedInCompanyConfig(
  partial: Partial<SavedLinkedInCompanyConfig>
): Promise<SavedLinkedInCompanyConfig> {
  const prev = await readSavedLinkedInCompanyConfig(true);
  const next: SavedLinkedInCompanyConfig = {
    org_urn: partial.org_urn !== undefined ? normalizeLinkedInOrgUrn(partial.org_urn) : prev.org_urn,
    org_name:
      partial.org_name !== undefined && String(partial.org_name).trim()
        ? String(partial.org_name).trim().slice(0, 80)
        : prev.org_name,
    org_page_url:
      partial.org_page_url !== undefined && String(partial.org_page_url).trim()
        ? String(partial.org_page_url).trim().slice(0, 240)
        : prev.org_page_url,
    newsletter_series_title:
      partial.newsletter_series_title !== undefined && String(partial.newsletter_series_title).trim()
        ? String(partial.newsletter_series_title).trim().slice(0, 120)
        : prev.newsletter_series_title,
    company_webhook_url:
      partial.company_webhook_url !== undefined
        ? String(partial.company_webhook_url || "").trim().slice(0, 300)
        : prev.company_webhook_url,
    auto_publish_newsletters:
      partial.auto_publish_newsletters !== undefined
        ? Boolean(partial.auto_publish_newsletters)
        : prev.auto_publish_newsletters,
    updated_at: new Date().toISOString(),
  };
  cachedLiCompany = { expiresAt: Date.now() + 15_000, value: next };
  try {
    const client = await ensureAdminSettingsTable();
    if (client) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO admin_settings (key, value_json, updated_at) VALUES (?, ?, ?)`,
        args: [LINKEDIN_COMPANY_KEY, JSON.stringify(next), next.updated_at || new Date().toISOString()],
      });
    }
  } catch {
    // non-fatal
  }
  if (supabase) {
    try {
      await supabase
        .from("site_settings")
        .upsert({ key: LINKEDIN_COMPANY_KEY, value: next, updated_at: next.updated_at }, { onConflict: "key" });
    } catch {
      // non-fatal
    }
  }
  return next;
}

export function getActiveLinkedInVersion(): string {
  const override = (process.env.LINKEDIN_API_VERSION || "").trim();
  if (/^\d{6}$/.test(override)) return override;
  const safeDate = new Date(Date.now() - 45 * 86_400_000);
  const year = safeDate.getUTCFullYear();
  const month = String(safeDate.getUTCMonth() + 1).padStart(2, "0");
  return `${year}${month}`;
}

export async function resolveLinkedInCompanyContext(options?: {
  resolveOrgViaApi?: boolean;
  allowRemoteDb?: boolean;
}): Promise<{
  orgUrn: string;
  orgName: string;
  orgPageUrl: string;
  newsletterTitle: string;
  companyWebhook: string;
  autoPublishNewsletters: boolean;
  personalUrnBlocked: boolean;
  tokenConfigured: boolean;
}> {
  const token = linkedInToken();
  const envOrgUrn = (process.env.LINKEDIN_ORG_URN || "").trim();
  const envAuthorUrn = (process.env.LINKEDIN_AUTHOR_URN || "").trim();
  const personalUrnBlocked =
    envAuthorUrn.toLowerCase().startsWith("urn:li:person:") ||
    envOrgUrn.toLowerCase().startsWith("urn:li:person:");

  const saved =
    options?.allowRemoteDb === false
      ? {
          org_urn: normalizeLinkedInOrgUrn(envOrgUrn || envAuthorUrn),
          org_name: "IFXTrades",
          org_page_url: BRANDING.linkedInCompanyUrl || "https://www.linkedin.com/company/ifxtrades/",
          newsletter_series_title: "IFXTrades Institutional Desk Newsletter",
          company_webhook_url: (process.env.LINKEDIN_COMPANY_WEBHOOK_URL || "").trim(),
          auto_publish_newsletters: true,
          updated_at: null,
        }
      : await readSavedLinkedInCompanyConfig();

  let orgUrn =
    normalizeLinkedInOrgUrn(saved.org_urn) ||
    normalizeLinkedInOrgUrn(envOrgUrn) ||
    normalizeLinkedInOrgUrn(envAuthorUrn);

  // Resolve only our branded Page. A sole admin role can belong to an unrelated company.
  if (options?.resolveOrgViaApi !== false && !orgUrn && token) {
    try {
      const response = await fetch("https://api.linkedin.com/rest/organizations?q=vanityName&vanityName=ifxtrades", {
        headers: {
          Authorization: `Bearer ${token}`,
          "LinkedIn-Version": getActiveLinkedInVersion(),
          "X-Restli-Protocol-Version": "2.0.0",
        },
        signal: AbortSignal.timeout(4500),
      });
      if (response.ok) {
        const entries = (await response.json())?.elements;
        if (Array.isArray(entries) && entries.length === 1 && entries[0]?.vanityName?.toLowerCase() === "ifxtrades") {
          orgUrn = normalizeLinkedInOrgUrn(String(entries[0].id));
        }
      }
    } catch {
      // No permission or temporary outage. Keep the explicit company webhook available.
    }
  }

  const companyWebhook =
    saved.company_webhook_url ||
    (process.env.LINKEDIN_COMPANY_WEBHOOK_URL || "").trim() ||
    (process.env.POSTIZ_WEBHOOK_URL || "").trim();

  return {
    orgUrn,
    orgName: saved.org_name || "IFXTrades",
    orgPageUrl: saved.org_page_url || BRANDING.linkedInCompanyUrl || "https://www.linkedin.com/company/ifxtrades/",
    newsletterTitle: saved.newsletter_series_title || "IFXTrades Institutional Desk Newsletter",
    companyWebhook,
    autoPublishNewsletters: saved.auto_publish_newsletters,
    personalUrnBlocked,
    tokenConfigured: Boolean(token),
  };
}

function safeDecodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function normalizeIfxWebsiteUrl(candidateUrl: string): URL | null {
  const trimmed = String(candidateUrl || "").trim();
  if (!trimmed) return null;
  try {
    const parsed = trimmed.startsWith("/") ? new URL(trimmed, WEBSITE_ORIGIN) : new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (host !== "ifxtrades.com" && host !== "www.ifxtrades.com") return null;
    parsed.protocol = "https:";
    parsed.hostname = "www.ifxtrades.com";
    return parsed;
  } catch {
    return null;
  }
}

async function hasLocalBlogSlug(slug: string): Promise<boolean> {
  if (!slug) return false;
  if (readServerMdxBlogBySlug(slug)) return true;

  try {
    const client = getOffloadClient();
    if (client) {
      const draftRes = await client.execute({
        sql: `SELECT slug FROM generated_blog_drafts WHERE slug = ? AND status = 'published' LIMIT 1`,
        args: [slug],
      });
      if ((draftRes.rows?.length || 0) > 0) return true;

      const seoRes = await client.execute({
        sql: `SELECT slug FROM seo_news_articles WHERE slug = ? AND status = 'published' LIMIT 1`,
        args: [slug],
      });
      if ((seoRes.rows?.length || 0) > 0) return true;
    }
  } catch {
    // non-fatal
  }

  if (supabase) {
    try {
      const { data } = await supabase
        .from("content_posts")
        .select("slug")
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();
      if (data?.slug) return true;
    } catch {
      // non-fatal
    }
  }

  return false;
}

async function checkBlogSlugBackendExists(slug: string): Promise<{ ok: boolean; status: number }> {
  try {
    const apiRes = await fetch(`${API_ORIGIN}/api/content/${encodeURIComponent(slug)}`, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (apiRes.status === 200) {
      const payload = await apiRes.json().catch(() => null);
      if (
        payload &&
        typeof payload === "object" &&
        !(payload as Record<string, unknown>).error &&
        Boolean(
          (payload as Record<string, unknown>).slug ||
            (payload as Record<string, unknown>).title ||
            (payload as Record<string, unknown>).id
        )
      ) {
        return { ok: true, status: 200 };
      }
      return { ok: false, status: 404 };
    }
    await apiRes.body?.cancel?.().catch(() => {});
    if (apiRes.status === 400 || apiRes.status === 404 || apiRes.status === 410) {
      return { ok: false, status: apiRes.status };
    }
    const localExists = await hasLocalBlogSlug(slug);
    return { ok: localExists, status: localExists ? 200 : apiRes.status };
  } catch {
    const localExists = await hasLocalBlogSlug(slug);
    return { ok: localExists, status: localExists ? 200 : 503 };
  }
}

async function checkIntelligenceSlugBackendExists(slug: string): Promise<{ ok: boolean; status: number }> {
  try {
    const apiRes = await fetch(`${API_ORIGIN}/api/news/${encodeURIComponent(slug)}`, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (apiRes.status === 200) {
      const payload = await apiRes.json().catch(() => null);
      if (
        payload &&
        typeof payload === "object" &&
        (payload as Record<string, unknown>).success !== false &&
        !(payload as Record<string, unknown>).error &&
        Boolean(
          (payload as Record<string, unknown>).data ||
            (payload as Record<string, unknown>).news ||
            (payload as Record<string, unknown>).id ||
            (payload as Record<string, unknown>).headline ||
            (payload as Record<string, unknown>).slug
        )
      ) {
        return { ok: true, status: 200 };
      }
      return { ok: false, status: 404 };
    }
    await apiRes.body?.cancel?.().catch(() => {});
    if (apiRes.status === 400 || apiRes.status === 404 || apiRes.status === 410) {
      return { ok: false, status: apiRes.status };
    }
    const localSeo = await getSeoNewsArticleBySlugOrWireId(slug).catch(() => null);
    return { ok: Boolean(localSeo), status: localSeo ? 200 : apiRes.status };
  } catch {
    const localSeo = await getSeoNewsArticleBySlugOrWireId(slug).catch(() => null);
    return { ok: Boolean(localSeo), status: localSeo ? 200 : 503 };
  }
}

async function checkPublicHttp200(url: string): Promise<{ ok: boolean; status: number }> {
  try {
    const pageRes = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    await pageRes.body?.cancel?.().catch(() => {});
    if (pageRes.status !== 200) {
      return { ok: false, status: pageRes.status || 404 };
    }
    if (pageRes.url) {
      try {
        const finalUrl = new URL(pageRes.url);
        if (finalUrl.pathname.toLowerCase().includes("/404")) {
          return { ok: false, status: 404 };
        }
      } catch {
        // ignore unparseable response url in mocks
      }
    }
    return { ok: true, status: 200 };
  } catch {
    return { ok: false, status: 0 };
  }
}

async function verifySingleWebsiteCandidate(
  candidateUrl: string
): Promise<{ ok: boolean; normalizedUrl: string; status: number; checkedSlug?: string }> {
  const parsed = normalizeIfxWebsiteUrl(candidateUrl);
  if (!parsed) {
    return { ok: false, normalizedUrl: "", status: 0 };
  }
  const normalizedUrl = parsed.toString();
  const pathname = parsed.pathname.replace(/\/+$/, "") || "/";

  const blogMatch = pathname.match(/^\/blog\/([^/]+)$/i);
  if (blogMatch?.[1]) {
    const slug = safeDecodeSlug(blogMatch[1]);
    if (!slug) return { ok: false, normalizedUrl, status: 404 };
    const backend = await checkBlogSlugBackendExists(slug);
    if (!backend.ok) {
      return { ok: false, normalizedUrl, status: backend.status || 404, checkedSlug: slug };
    }
    const httpCheck = await checkPublicHttp200(normalizedUrl);
    return {
      ok: httpCheck.ok,
      normalizedUrl,
      status: httpCheck.ok ? 200 : httpCheck.status || 404,
      checkedSlug: slug,
    };
  }

  const intelMatch = pathname.match(/^\/intelligence\/([^/]+)$/i);
  if (intelMatch?.[1]) {
    const slug = safeDecodeSlug(intelMatch[1]);
    if (!slug) return { ok: false, normalizedUrl, status: 404 };
    const backend = await checkIntelligenceSlugBackendExists(slug);
    if (!backend.ok) {
      return { ok: false, normalizedUrl, status: backend.status || 404, checkedSlug: slug };
    }
    const httpCheck = await checkPublicHttp200(normalizedUrl);
    return {
      ok: httpCheck.ok,
      normalizedUrl,
      status: httpCheck.ok ? 200 : httpCheck.status || 404,
      checkedSlug: slug,
    };
  }

  if (KNOWN_PUBLIC_ROUTES.has(pathname.toLowerCase())) {
    const httpCheck = await checkPublicHttp200(normalizedUrl);
    return {
      ok: httpCheck.ok,
      normalizedUrl,
      status: httpCheck.ok ? 200 : httpCheck.status || 404,
    };
  }

  return { ok: false, normalizedUrl, status: 404 };
}

async function listFallbackBlogSlugs(): Promise<string[]> {
  const slugs: string[] = [];
  const seen = new Set<string>();
  const pushSlug = (raw: unknown) => {
    const s = typeof raw === "string" ? raw.trim() : "";
    if (!s || containsForbiddenBranding(s)) return;
    const key = s.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    slugs.push(s);
  };

  try {
    const feedRes = await fetch(`${API_ORIGIN}/api/content?type=blog&limit=3`, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    if (feedRes.ok) {
      const json = await feedRes.json().catch(() => null);
      const list = Array.isArray(json)
        ? json
        : json && typeof json === "object" && Array.isArray((json as Record<string, unknown>).data)
          ? ((json as Record<string, unknown>).data as unknown[])
          : [];
      for (const item of list) {
        if (item && typeof item === "object") {
          const rec = item as Record<string, unknown>;
          if (!containsForbiddenBranding(String(rec.title || ""))) {
            pushSlug(rec.slug);
          }
        }
      }
    } else {
      await feedRes.body?.cancel?.().catch(() => {});
    }
  } catch {
    // non-fatal
  }

  if (slugs.length === 0) {
    try {
      const client = getOffloadClient();
      if (client) {
        const rs = await client.execute(
          `SELECT slug, title FROM generated_blog_drafts WHERE status = 'published' ORDER BY created_at DESC LIMIT 3`
        );
        for (const row of rs.rows || []) {
          if (!containsForbiddenBranding(String(row.title || ""))) {
            pushSlug(row.slug);
          }
        }
      }
    } catch {
      // non-fatal
    }

    for (const mdx of readServerMdxBlogs().slice(0, 3)) {
      if (!containsForbiddenBranding(mdx.title)) {
        pushSlug(mdx.slug);
      }
    }
  }

  return slugs.slice(0, 3);
}

/**
 * Verifies a candidate IFXTrades website URL via live backend lookup
 * (`/api/content/<slug>` or local Turso/Supabase/MDX for `/blog/<slug>`;
 * `/api/news/<slug>` for `/intelligence/<slug>`) plus HTTP 200 check (`redirect: "follow"`).
 * Never returns a dead/404 slug URL: falls back to the newest verified `/blog/<slug>`
 * from `/api/content?type=blog&limit=3` or finally `https://www.ifxtrades.com/blog`.
 */
export async function verifyLiveWebsiteUrl(
  candidateUrl: string
): Promise<{ ok: boolean; verifiedUrl: string; status: number }> {
  const candidate = await verifySingleWebsiteCandidate(candidateUrl);
  if (candidate.ok) {
    return {
      ok: true,
      verifiedUrl: candidate.normalizedUrl,
      status: 200,
    };
  }

  const fallbackSlugs = await listFallbackBlogSlugs();
  for (const slug of fallbackSlugs) {
    if (candidate.checkedSlug && slug.toLowerCase() === candidate.checkedSlug.toLowerCase()) {
      continue;
    }
    const candidateFallback = `${WEBSITE_ORIGIN}/blog/${encodeURIComponent(slug)}`;
    const verifiedFallback = await verifySingleWebsiteCandidate(candidateFallback);
    if (verifiedFallback.ok) {
      return {
        ok: false,
        verifiedUrl: verifiedFallback.normalizedUrl,
        status: candidate.status || 404,
      };
    }
  }

  return {
    ok: false,
    verifiedUrl: DEFAULT_BLOG_FALLBACK_URL,
    status: candidate.status || 404,
  };
}

async function replaceStaleWebsiteUrlsInCommentary(
  commentary: string,
  candidateUrl: string,
  verifiedUrl: string,
  candidateVerifiedOk: boolean
): Promise<string> {
  const normalizedCandidate = normalizeIfxWebsiteUrl(candidateUrl)?.toString() || "";
  const verifiedParsed = normalizeIfxWebsiteUrl(verifiedUrl);
  const verifiedPath = verifiedParsed ? verifiedParsed.pathname.replace(/\/+$/, "") : "";

  const extraArticleUrls = new Set<string>();
  for (const m of commentary.matchAll(/https?:\/\/(?:www\.)?ifxtrades\.com\/(?:blog|intelligence)\/[^\s)<>\]"']+/gi)) {
    const clean = m[0].replace(/[.,;:!?)]+$/, "");
    const parsed = normalizeIfxWebsiteUrl(clean);
    if (!parsed) continue;
    const pathKey = parsed.pathname.replace(/\/+$/, "");
    if (pathKey && pathKey !== verifiedPath) {
      extraArticleUrls.add(parsed.toString());
    }
  }

  const deadExtraPaths = new Set<string>();
  if (candidateVerifiedOk && extraArticleUrls.size > 0) {
    await Promise.all(
      Array.from(extraArticleUrls).map(async (u) => {
        const res = await verifySingleWebsiteCandidate(u);
        if (!res.ok) {
          const p = normalizeIfxWebsiteUrl(u)?.pathname.replace(/\/+$/, "");
          if (p) deadExtraPaths.add(p);
        }
      })
    );
  }

  return commentary.replace(
    /https?:\/\/(?:www\.)?ifxtrades\.com\/[^\s)<>\]"']+/gi,
    (match) => {
      const trailingMatch = match.match(/[.,;:!?)]+$/);
      const trailing = trailingMatch ? trailingMatch[0] : "";
      const cleanMatch = trailing ? match.slice(0, match.length - trailing.length) : match;
      const parsedMatch = normalizeIfxWebsiteUrl(cleanMatch);
      if (!parsedMatch) return match;

      const matchPath = parsedMatch.pathname.replace(/\/+$/, "");
      const isArticlePath = /^\/(?:blog|intelligence)\/[^/]+$/i.test(matchPath);
      const matchesFailedCandidate =
        !candidateVerifiedOk &&
        normalizedCandidate &&
        (parsedMatch.toString() === normalizedCandidate ||
          matchPath === (normalizeIfxWebsiteUrl(normalizedCandidate)?.pathname.replace(/\/+$/, "") || ""));

      if (
        matchesFailedCandidate ||
        (!candidateVerifiedOk && isArticlePath && matchPath !== verifiedPath) ||
        deadExtraPaths.has(matchPath)
      ) {
        return `${verifiedUrl}${trailing}`;
      }
      return match;
    }
  );
}

function deriveArticleMetadata(
  commentary: string,
  meta?: { title?: string; description?: string; websiteUrl?: string; pillar?: string }
): { title: string; description: string } {
  const lines = commentary
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const fallbackTitle =
    lines.find((l) => !/^https?:\/\//i.test(l) && !/^#/i.test(l)) ||
    "IFXTrades Institutional Desk Briefing";

  const rawTitle = meta?.title?.trim() ? unslopSocialCopy(meta.title) : fallbackTitle;
  const title = rawTitle.replace(/\s+/g, " ").trim().slice(0, 120) || "IFXTrades Institutional Desk Briefing";

  const bodyLines = lines.filter(
    (l) =>
      l !== fallbackTitle &&
      !/^https?:\/\//i.test(l) &&
      !/^Follow IFXTrades:/i.test(l) &&
      !/^Read\b.*https?:\/\//i.test(l) &&
      !/^(?:#[A-Za-z0-9_]+\s*)+$/i.test(l)
  );
  const fallbackDesc =
    bodyLines.join(" ").trim() ||
    "Institutional FX, Gold, and quantitative risk intelligence from IFXTrades.";
  const rawDesc = meta?.description?.trim() ? unslopSocialCopy(meta.description) : fallbackDesc;
  const description =
    rawDesc.replace(/\s+/g, " ").trim().slice(0, 240) ||
    "Institutional FX, Gold, and quantitative risk intelligence from IFXTrades.";

  return { title, description };
}

// Rest.li little text applies to the entire string, including URL fragments and tags.
export function encodePostText(text:string) {
  const out:string[]=[];
  let size=0;
  for (const char of text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g," ")) {
    const token = /[\\|{}@[\]()<>#*~_]/.test(char) ? "\\"+char : char;
    if (size+token.length>2999) break;
    out.push(token);
    size+=token.length;
  }
  return out.join("");
}

export async function confirmedPostId(response: Response) {
  if (!response.ok || response.status === 202) return undefined;
  const header = response.headers.get("x-restli-id");
  const body = header ? null : await response.json().catch(() => null);
  const id = header || body?.id || body?.post_id;
  if (typeof id === "string" && /^urn:li:(share|ugcPost):[0-9]+$/.test(id)) return id;
  return undefined;
}

const unconfirmed = {
  sent: false, mode: "delivery_unconfirmed",
  error: "Delivery unconfirmed. Check the company page before retrying.",
};

export async function publishToLinkedIn(
  commentary: string,
  meta?: { title?: string; description?: string; websiteUrl?: string; pillar?: string }
): Promise<{
  sent: boolean;
  post_id?: string;
  mode?: string;
  org_urn?: string;
  verified_url?: string;
  error?: string;
}> {
  const token = linkedInToken();
  const ctx = await resolveLinkedInCompanyContext();

  // Strictly block personal profile URN (only urn:li:organization:... or dedicated Company Webhook allowed)
  if ((ctx.orgUrn && ctx.orgUrn.toLowerCase().startsWith("urn:li:person:")) || (!ctx.orgUrn && !ctx.companyWebhook && ctx.personalUrnBlocked)) {
    return {
      sent: false,
      mode: "company_page_auth_required",
      error:
        "Blocked personal profile (urn:li:person). Configure IFXTrades Company Organization ID (urn:li:organization:...) with w_organization_social scope or add a Company Page webhook in CRM.",
    };
  }

  // Extract candidate website URL from meta or commentary, then verify live status before dispatch
  const commentaryArticleMatch = String(commentary || "").match(
    /https?:\/\/(?:www\.)?ifxtrades\.com\/(?:blog|intelligence)\/[^\s)<>\]"']+/i
  );
  const commentaryArticleUrl = commentaryArticleMatch
    ? commentaryArticleMatch[0].replace(/[.,;:!?)]+$/, "")
    : "";
  const candidateUrl = (meta?.websiteUrl || commentaryArticleUrl || DEFAULT_BLOG_FALLBACK_URL).trim();
  const urlCheck = await verifyLiveWebsiteUrl(candidateUrl);
  const verifiedUrl = urlCheck.verifiedUrl;

  const patchedCommentary = await replaceStaleWebsiteUrlsInCommentary(
    String(commentary || ""),
    candidateUrl,
    verifiedUrl,
    urlCheck.ok
  );
  const cleanCommentary = unslopSocialCopy(patchedCommentary).slice(0, 2900);
  const hasArticleUrl = /^https:\/\/(?:www\.)?ifxtrades\.com\//i.test(verifiedUrl);
  const articleMeta = deriveArticleMetadata(cleanCommentary, meta);

  // Strictly block personal profile posting: only urn:li:organization:... OR dedicated Company Page Webhook allowed
  if (ctx.orgUrn && /^urn:li:organization:\d+$/i.test(ctx.orgUrn) && token) {
    try {
      const apiVersion = getActiveLinkedInVersion();
      const restCommentary = encodePostText(cleanCommentary);
      const restBaseBody = {
        author: ctx.orgUrn,
        commentary: restCommentary,
        visibility: "PUBLIC",
        distribution: {
          feedDistribution: "MAIN_FEED",
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: "PUBLISHED",
        isReshareDisabledByAuthor: false,
      };
      const restBody = hasArticleUrl
        ? {
            ...restBaseBody,
            content: {
              article: {
                source: verifiedUrl,
                title: articleMeta.title,
                description: articleMeta.description,
              },
            },
          }
        : restBaseBody;

      const liRes = await fetch("https://api.linkedin.com/rest/posts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "X-Restli-Protocol-Version": "2.0.0",
          "LinkedIn-Version": apiVersion,
        },
        body: JSON.stringify(restBody),
        signal: AbortSignal.timeout(6500),
      });

      if (liRes.ok || liRes.status === 201) {
        const postId = await confirmedPostId(liRes);
          if (!postId) return unconfirmed;
        return {
          sent: true,
          post_id: postId,
          mode: `linkedin_company_rest_${apiVersion}`,
          org_urn: ctx.orgUrn,
          verified_url: verifiedUrl,
        };
      }

      const restErrText = await diagnostic(liRes,"rest");

      // If /rest/posts rejects the article attachment with 400, retry commentary-only on /rest/posts first
      if (hasArticleUrl && (liRes.status === 400)) {
        const retryRestRes = await fetch("https://api.linkedin.com/rest/posts", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "X-Restli-Protocol-Version": "2.0.0",
            "LinkedIn-Version": apiVersion,
          },
          body: JSON.stringify(restBaseBody),
          signal: AbortSignal.timeout(6500),
        });
        if (retryRestRes.ok || retryRestRes.status === 201) {
          const postId = await confirmedPostId(retryRestRes);
          if (!postId) return unconfirmed;
          return {
            sent: true,
            post_id: postId,
            mode: `linkedin_company_rest_${apiVersion}_commentary`,
            org_urn: ctx.orgUrn,
            verified_url: verifiedUrl,
          };
        }
        await diagnostic(retryRestRes,"commentary");
        if (retryRestRes.status !== 400) {
          return { sent:false, mode:"linkedin_company_api", error:`Company Page commentary HTTP ${retryRestRes.status}` };
        }
      }

      if (liRes.status === 400) {
        const shareContent = hasArticleUrl
          ? {
              shareCommentary: { text: cleanCommentary },
              shareMediaCategory: "ARTICLE",
              media: [
                {
                  status: "READY",
                  originalUrl: verifiedUrl,
                  title: { text: articleMeta.title },
                  description: { text: articleMeta.description },
                },
              ],
            }
          : {
              shareCommentary: { text: cleanCommentary },
              shareMediaCategory: "NONE",
            };

        const ugcRes = await fetch("https://api.linkedin.com/v2/ugcPosts", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "X-Restli-Protocol-Version": "2.0.0",
          },
          body: JSON.stringify({
            author: ctx.orgUrn,
            lifecycleState: "PUBLISHED",
            specificContent: {
              "com.linkedin.ugc.ShareContent": shareContent,
            },
            visibility: {
              "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC",
            },
          }),
          signal: AbortSignal.timeout(6500),
        });
        if (ugcRes.ok || ugcRes.status === 201) {
          const ugcId = await confirmedPostId(ugcRes);
          if (!ugcId) return unconfirmed;
          return {
            sent: true,
            post_id: ugcId,
            mode: "linkedin_company_ugc",
            org_urn: ctx.orgUrn,
            verified_url: verifiedUrl,
          };
        }
        const ugcErrText = await diagnostic(ugcRes,"ugc");
        return {
          sent: false,
          mode: "linkedin_company_api",
          org_urn: ctx.orgUrn,
          verified_url: verifiedUrl,
          error: `Company Page REST (${liRes.status}): ${restErrText.slice(0, 100)} | UGC (${ugcRes.status}): ${ugcErrText.slice(0, 100)}`,
        };
      }

      return {
        sent: false,
        mode: "linkedin_company_api",
        org_urn: ctx.orgUrn,
        verified_url: verifiedUrl,
        error: `Company Page API (${liRes.status}): ${restErrText.slice(0, 180)}`,
      };
    } catch {
      return unconfirmed;
    }
  }

  if (ctx.companyWebhook) {
    try {
      const pRes = await fetch(ctx.companyWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: "linkedin_company",
          event: "ifxtrades.company.newsletter.publish",
          org_urn: ctx.orgUrn || "urn:li:organization:ifxtrades",
          org_name: ctx.orgName,
          org_page_url: ctx.orgPageUrl,
          newsletter_title: articleMeta.title || ctx.newsletterTitle,
          description: articleMeta.description,
          website_url: verifiedUrl,
          pillar: meta?.pillar || "macro_regime",
          commentary: cleanCommentary,
          timestamp: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(5000),
      });
      const post_id = await confirmedPostId(pRes);
      if (pRes.ok && !post_id) return unconfirmed;
      return {
        sent: Boolean(post_id),
        post_id,
        mode: "linkedin_company_webhook",
        verified_url: verifiedUrl,
        ...(pRes.ok ? {} : { error: `Company Page webhook HTTP ${pRes.status}` }),
      };
    } catch {
      return unconfirmed;
    }
  }

  return {
    sent: false,
    mode: "company_page_auth_required",
    verified_url: verifiedUrl,
    error: ctx.personalUrnBlocked
      ? "Blocked personal profile (urn:li:person). Configure IFXTrades Company Organization ID (urn:li:organization:...) with w_organization_social scope or add a Company Page webhook in CRM."
      : "Configure IFXTrades Company Organization ID (LINKEDIN_ORG_URN=urn:li:organization:...) with w_organization_social token or connect a Company Page webhook.",
  };
}
