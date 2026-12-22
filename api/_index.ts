/**
 * @fileoverview IFXTrades Sovereign API Gateway
 * Unified Serverless Controller for Vercel & Node.js Runtimes
 * 
 * Provides 100% parity across:
 * - Macro News Wire (`/api/news`)
 * - Quantitative Strategy Risk Auditor (`/api/audit-strategy`)
 * - Universal Lead Intake (`/api/leads`)
 * - Public Config (`/api/config/public`)
 * - Admin Control Plane (`/api/admin/manage/*`)
 * - Smart Campaign Redirects (`/go/:slug`)
 * - Automated Tradebook Analytics (`/api/tradebook/analyze`)
 * - Bespoke Algo Engineering Orders (`/api/custom-orders`)
 * - Content, Products, Webinars, and License Verification
 * 
 * @module api/index
 * @license Proprietary - IFXTrades Quantitative Systems (Est. 2018)
 */

import express, { Request, Response, NextFunction } from "express";
import helmet from "helmet";
import compression from "compression";
import jwt from "jsonwebtoken";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ContentController } from "../server-api/controllers/ContentController";
import { IntelligenceController } from "../server-api/controllers/IntelligenceController";
import { MacroNewsController } from "../server-api/controllers/MacroNewsController";
import { OperationsController } from "../server-api/controllers/OperationsController";
import { AdminController } from "../server-api/controllers/AdminController";
import { AdminManageController } from "../server-api/controllers/AdminManageController";
import { PaymentController } from "../server-api/controllers/PaymentController";
import { StrategyAuditorController } from "../server-api/controllers/StrategyAuditorController";
import { draftStrategy } from "../server-api/controllers/StrategyDraftController";
import { ResearchCapabilitiesController } from "../server-api/research/capabilities";
import { RequestController } from "../server-api/controllers/RequestController";
import { TelemetryController, recordServerTelemetry } from "../server-api/controllers/TelemetryController";
import { errorHandler, globalLimiter, sensitiveLimiter } from "../server-api/middleware";
import { apiNotFound, assetNotFound, missingAssetPath } from "../server-api/middleware/notFound";
import { applyCors } from "../server-api/middleware/cors";
import { maintenanceGuard } from "../server-api/middleware/maintenance";
import { authenticate as authenticateServerUser } from "../server-api/middleware/auth";
import { attachCrmPrincipal, allowAdminOrAuth, requireCrmAccess, requireCrmPermission, getCrmSession } from "../server-api/utils/crmAccess";
import { CrmController } from "../server-api/controllers/CrmController";
import { CommunityController } from "../server-api/controllers/CommunityController";
import { WebinarController } from "../server-api/controllers/WebinarController";
import { PromotionsController } from "../server-api/controllers/PromotionsController";
import { JournalSyncController } from "../server-api/controllers/JournalSyncController";
import { TradeShareController } from "../server-api/controllers/TradeShareController";
import { StrategyBacktestController } from "../server-api/controllers/StrategyBacktestController";
import { handleImageProxy } from "../server-api/utils/imageProxyHandler";
import { handleSupabaseProxy } from "../server-api/utils/supabaseProxy";
import { SubscriptionController } from "../server-api/controllers/SubscriptionController";
import { McpController } from "../server-api/mcp/handler";
import { BroadcastController } from "../server-api/controllers/BroadcastController";
import { CustomAlgoProjectController } from "../server-api/controllers/CustomAlgoProjectController";
import { OgImageController } from "../server-api/controllers/OgImageController";
import { SponsorSlotController } from "../server-api/controllers/SponsorSlotController";
import { CrmOffloadController } from "../server-api/controllers/CrmOffloadController";
import { AdminAiOpsController } from "../server-api/controllers/AdminAiOpsController";
import { CronController } from "../server-api/controllers/CronController";
import { SiteControlController } from "../server-api/controllers/SiteControlController";
import { SeoController } from "../server-api/controllers/SeoController";
import { LeadController } from "../server-api/controllers/LeadController";
import { NewsletterController } from "../server-api/controllers/NewsletterController";
import { IntakeController } from "../server-api/controllers/IntakeController";
import { CrmOpsController } from "../server-api/controllers/CrmOpsController";
import { CrmGrowthController } from "../server-api/controllers/CrmGrowthController";
import { AcademyController } from "../server-api/controllers/AcademyController";
import { GoogleOAuthController } from "../server-api/controllers/GoogleOAuthController";
import { handleGeoDetect } from "../server-api/utils/geoLocale";
import { supabaseTimedFetch } from "../server-api/utils/supabase";

// ============================================================================
// CONFIGURATION & RESILIENT SUPABASE CLIENT INITIALIZATION
// ============================================================================

const getEnv = (key: string, fallback = ""): string => {
  if (typeof process === "undefined" || !process.env) return fallback;
  return process.env[key] || fallback;
};

const getIsProduction = (): boolean => getEnv("NODE_ENV") === "production";
const getJwtSecret = (): string => getEnv("JWT_SECRET") || getEnv("SUPABASE_JWT_SECRET") || (getIsProduction() ? "" : "dev-only-jwt-secret");
const getSupabaseUrl = (): string =>
  getEnv("VITE_SUPABASE_URL") ||
  getEnv("SUPABASE_URL") ||
  getEnv("NEXT_PUBLIC_SUPABASE_URL") ||
  "https://placeholder.supabase.co";
const getSupabaseAnonKey = (): string =>
  getEnv("VITE_SUPABASE_ANON_KEY") ||
  getEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
  getEnv("SUPABASE_ANON_KEY") ||
  getEnv("SUPABASE_PUBLISHABLE_KEY") ||
  getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ||
  getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ||
  "placeholder";
const getSupabaseServiceKey = (): string | undefined =>
  getEnv("SUPABASE_SERVICE_ROLE_KEY") ||
  getEnv("SUPABASE_SERVICE_KEY") ||
  getEnv("SUPABASE_SECRET_KEY") ||
  undefined;
const getAdminSecretKey = (): string => (getEnv("ADMIN_SECRET_KEY") || "").trim();

let supabaseInstance: SupabaseClient | null = null;

/**
 * Returns a singleton Supabase client using Service Role or Anon Key.
 * Operates in Resilience Mode if credentials are absent.
 */
export const getSupabase = (): SupabaseClient => {
  if (!supabaseInstance) {
    supabaseInstance = createClient(
      getSupabaseUrl(),
      getSupabaseServiceKey() || getSupabaseAnonKey(),
      {
        global: { fetch: supabaseTimedFetch },
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );
  }
  return supabaseInstance;
};

const createAuthedSupabaseClient = (token: string): SupabaseClient => createClient(
  getSupabaseUrl(),
  getSupabaseAnonKey(),
  {
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: supabaseTimedFetch,
    },
    auth: { persistSession: false, autoRefreshToken: false }
  }
);

// ============================================================================
// INSTITUTIONAL FALLBACK DATASETS
// ============================================================================

const FALLBACK_EXECUTION_PARTNERS: any[] = [];

// ============================================================================
// APP & ROUTING DEFINITION
// ============================================================================

const app = express();
app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 1));
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));
app.use(applyCors);
app.use(compression());
app.use(express.json({
  limit: "12mb",
  verify: (req, _res, buf) => {
    (req as unknown as { rawBody?: string }).rawBody = buf.toString("utf8");
  },
}));
app.all("/sb/*", handleSupabaseProxy);
app.use("/api", globalLimiter);
app.use("/api", maintenanceGuard);

// ── Authentication Middleware ────────────────────────────────────────────────
const authenticate = authenticateServerUser;

/** Admin Clearance Guard (Owner email, Active CRM Team Seat, or x-admin-key) */
const requireAdminKey = requireCrmAccess;

app.use(["/api/admin", "/api/crm", "/api/v2/crm", "/api/broadcast", "/api/cron", "/api/n8n"], attachCrmPrincipal);
app.get("/api/admin/session", getCrmSession);

// ============================================================================
// SYSTEM & HEALTH ENDPOINTS
// ============================================================================

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    success: true,
    status: "ok",
    node: "IFX Sovereign Gateway v2.2",
    env: {
      hasSupabaseUrl: !getSupabaseUrl().includes("placeholder"),
      hasAdminKey: !!process.env.ADMIN_SECRET_KEY,
      hasGroqKey: !!process.env.GROQ_API_KEY,
      hasGeminiKey: !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY || process.env.VITE_GEMINI_API_KEY),
      hasN8nWebhook: !!process.env.N8N_WEBHOOK_URL
    },
    timestamp: new Date().toISOString()
  });
});

app.get("/api/config", (_req: Request, res: Response) => {
  res.json({
    success: true,
    supabaseUrl: getSupabaseUrl(),
    supabaseAnonKey: getSupabaseAnonKey()
  });
});

// Image proxy — streams external news/webinar images through Vercel (with wsrv CDN fallback) to bypass hotlink/403 blocks
app.get("/api/img-proxy", handleImageProxy);
app.get("/api/geo", handleGeoDetect);

// ============================================================================
// INSTITUTIONAL MACRO NEWS WIRE (`/api/news`)
// ============================================================================

app.get("/api/news", MacroNewsController.getNews);
app.get("/api/news/:id", MacroNewsController.getNewsById);

// ============================================================================
// QUANTITATIVE STRATEGY RISK AUDITOR (`/api/audit-strategy`)
// ============================================================================

// Server-side market quote proxy. Provider credentials never enter the browser bundle.
// Uses IntelligenceController with LiveMarketFeedProvider fallback for 100% serverless uptime.
app.get("/api/intelligence/market", IntelligenceController.getMarketQuotes);
app.get("/api/intelligence/candles", IntelligenceController.getCandles);
app.get("/api/intelligence/market-board", IntelligenceController.getMarketBoard);
app.post("/api/intelligence/explain-event", sensitiveLimiter, IntelligenceController.explainEvent);

app.post("/api/audit-strategy", sensitiveLimiter, StrategyAuditorController.auditStrategy);

// Strategy Backtest Simulation Engine
app.post("/api/auditor/backtest", sensitiveLimiter, StrategyBacktestController.runBacktest);

// Tradebook Webhook Sync & Sovereign Quant Engine
app.post("/api/journal/sync-token", authenticate, JournalSyncController.getSyncToken);
app.post("/api/journal/push-trade", JournalSyncController.ingestMt5);
app.post("/api/journal/ingest-mt5", JournalSyncController.ingestMt5);
app.post("/api/journal/parse-statement-pdf", sensitiveLimiter, JournalSyncController.parsePdfStatement);
app.post("/api/journal/parse-statement-image", sensitiveLimiter, JournalSyncController.parseImageStatement);
app.get("/api/journal/quant-edge", authenticate, JournalSyncController.getQuantEdge);
app.post("/api/journal/ai-debrief", authenticate, JournalSyncController.getAiDebrief);
app.get("/api/journal/verify/:hash", JournalSyncController.getVerifiedRecord);
app.post("/api/journal/create-verification", authenticate, JournalSyncController.createVerification);
app.get("/api/journal/risk-directive", JournalSyncController.getRiskDirective);
app.get("/api/journal/candles", JournalSyncController.getCandles);
app.get("/api/journal/mt5-bridge", authenticate, JournalSyncController.getInvestorBridgeStatus);
app.post("/api/journal/mt5-bridge", authenticate, JournalSyncController.connectInvestorBridge);
app.post("/api/journal/mt5-bridge/:id/sync", authenticate, JournalSyncController.syncInvestorBridge);
app.delete("/api/journal/mt5-bridge/:id", authenticate, JournalSyncController.deleteInvestorBridge);

// Full-Funnel Server Telemetry & IP/Geo Forensics
app.post("/api/telemetry/collect", TelemetryController.collect);
app.post("/api/telemetry/identify", TelemetryController.identify);
app.get("/api/admin/crm/person/:id/telemetry", TelemetryController.getPersonTelemetry);
app.get("/api/admin/crm/telemetry/overview", TelemetryController.getTelemetryOverview);
app.get("/api/admin/crm/telemetry/feed", TelemetryController.getVisitorFeed);

// Shareable Verified Trade Cards (viral growth loop)
app.post("/api/journal/share-card", authenticate, TradeShareController.createShareCard);
app.get("/api/journal/share/:hash", TradeShareController.getShareCard);

// ============================================================================
// UNIVERSAL LEAD INTAKE (`/api/leads`)
// ============================================================================

// Single write path shared with the Express server (server.ts). Both runtimes
// must answer identically, including honest persistence failures.
app.post("/api/leads", sensitiveLimiter, LeadController.submitLead);
app.post("/api/v2/intake", sensitiveLimiter, IntakeController.capture);
app.get("/api/v2/intake", requireCrmPermission("leads"), IntakeController.list);
app.patch("/api/v2/intake/:id", requireCrmPermission("leads"), IntakeController.review);
app.post("/api/v2/intake/:id/promote", requireCrmPermission("leads"), IntakeController.promote);
app.post("/api/v2/intake/:id/discard", requireCrmPermission("leads"), IntakeController.discard);

// Unified CRM (phase 1): one board, one people directory, one event spine.
app.get("/api/v2/crm/overview", requireCrmPermission("leads"), CrmOpsController.overview);
app.get("/api/v2/crm/pipelines", requireCrmPermission("leads"), CrmOpsController.pipelines);
app.get("/api/v2/crm/board", requireCrmPermission("leads"), CrmOpsController.board);
app.get("/api/v2/crm/people", requireCrmPermission("leads"), CrmOpsController.people);
app.get("/api/v2/crm/people/:id", requireCrmPermission("leads"), CrmOpsController.person);
app.post("/api/v2/crm/stage", requireCrmPermission("leads"), CrmOpsController.stage);
app.get("/api/v2/crm/tasks", requireCrmPermission("leads"), CrmOpsController.tasks);
app.post("/api/v2/crm/tasks", requireCrmPermission("leads"), CrmOpsController.createTask);
app.patch("/api/v2/crm/tasks/:id/complete", requireCrmPermission("leads"), CrmOpsController.completeTask);
app.get("/api/v2/crm/forecast", requireCrmPermission("leads"), CrmOpsController.forecast);
app.get("/api/v2/crm/attribution", requireCrmPermission("leads"), CrmOpsController.attribution);
app.post("/api/v2/crm/attribution", requireCrmPermission("sponsors"), CrmOpsController.recordAttribution);
app.get("/api/v2/crm/duplicates", requireCrmPermission("leads"), CrmOpsController.duplicates);
app.post("/api/v2/crm/duplicates/:id/resolve", requireCrmPermission("leads"), CrmOpsController.resolveDuplicate);
app.get("/api/v2/crm/data-quality", requireCrmPermission("leads"), CrmOpsController.dataQuality);
app.post("/api/v2/crm/admin/backfill", requireCrmAccess, CrmOpsController.backfill);

// Unified CRM (phase 2): SLA escalation, sponsor ROI, consent and erasure.
app.get("/api/v2/crm/escalations", requireCrmPermission("leads"), CrmGrowthController.escalations);
app.post("/api/v2/crm/escalations/run", requireCrmPermission("leads"), CrmGrowthController.runEscalations);
app.get("/api/v2/crm/sponsors/roi", requireCrmPermission("leads"), CrmGrowthController.sponsorRoi);
app.get("/api/v2/crm/people/:id/consents", requireCrmPermission("leads"), CrmGrowthController.consents);
app.post("/api/v2/crm/people/:id/consents", requireCrmPermission("leads"), CrmGrowthController.setConsent);
app.post("/api/v2/crm/people/:id/erase", requireCrmAccess, CrmGrowthController.erasePerson);

// First-Party Google OAuth (`api.ifxtrades.com/api/auth/google/*`)
app.get("/api/auth/google/config", GoogleOAuthController.getConfig);
app.get("/api/auth/google/start", GoogleOAuthController.start);
app.get("/api/auth/google/callback", GoogleOAuthController.callback);

// ============================================================================
// PUBLIC CONFIG (`/api/config/public`)
// ============================================================================

app.get("/api/config/public", async (_req: Request, res: Response) => {
  try {
    let sponsor = null;
    let partners = FALLBACK_EXECUTION_PARTNERS;
    let campaigns: any[] = [];

    if (!getSupabaseUrl().includes("placeholder")) {
      const [sponsorRes, partnerRes, campaignRes] = await Promise.all([
        getSupabase().from("webinar_sponsors").select("*").eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        getSupabase().from("execution_partners").select("*").eq("is_active", true).order("display_order", { ascending: true }),
        getSupabase().from("campaigns").select("*").eq("is_active", true).order("created_at", { ascending: false }).limit(50)
      ]);

      if (sponsorRes.data) sponsor = sponsorRes.data;
      if (partnerRes.data && partnerRes.data.length > 0) partners = partnerRes.data;
      if (campaignRes.data) campaigns = campaignRes.data;
    }

    res.json({
      success: true,
      sponsor,
      partners,
      campaigns,
      meta: { timestamp: new Date().toISOString() }
    });
  } catch (err: any) {
    res.json({
      success: true,
      sponsor: null,
      partners: FALLBACK_EXECUTION_PARTNERS,
      campaigns: [],
      meta: { fallbackReason: err.message }
    });
  }
});

// ============================================================================
// SMART CAMPAIGN REDIRECT (`/go/:slug`)
// ============================================================================

app.get("/go/:slug", async (req: Request, res: Response) => {
  const { slug } = req.params;
  const ref = req.query.ref || "";
  const channel = req.query.channel || "";
  const sponsor = req.query.sponsor || "";

  try {
    void recordServerTelemetry(req, [
      {
        event_type: "campaign_redirect",
        cta_label: slug,
        path: `/go/${slug}`,
        utm: {
          ref: ref ? String(ref) : null,
          channel: channel ? String(channel) : null,
          campaign: slug,
          sponsor: sponsor ? String(sponsor) : null,
        },
      },
    ]);
    if (!getSupabaseUrl().includes("placeholder")) {
      // Non-blocking click increment
      try {
        await getSupabase().rpc("increment_campaign_clicks" as any, { p_slug: slug });
      } catch {
        try {
          const { data } = await getSupabase().from("campaigns").select("id, clicks").eq("slug", slug).maybeSingle();
          if (data) await getSupabase().from("campaigns").update({ clicks: (data.clicks || 0) + 1 }).eq("id", data.id);
        } catch { }
      }

      const { data } = await getSupabase()
        .from("campaigns")
        .select("destination_path")
        .eq("slug", slug)
        .maybeSingle();

      const destination = data?.destination_path || "/academy";
      const qs = new URLSearchParams();
      if (ref) qs.set("ref", String(ref));
      if (channel) qs.set("channel", String(channel));
      if (sponsor) qs.set("sponsor", String(sponsor));
      qs.set("campaign", slug);
      return res.redirect(302, `${destination}?${qs.toString()}`);
    }
  } catch {
    // Fail silently to default destination
  }
  res.redirect(302, "/academy");
});

// ============================================================================
// AUTOMATED TRADEBOOK ANALYTICS ENGINE (`/api/tradebook/analyze`)
// ============================================================================

app.post("/api/tradebook/analyze", JournalSyncController.analyzeBatch);

// ============================================================================
// CUSTOM TRADING ALGORITHM DEVELOPMENT V1 (`/api/project-enquiries`, `/api/custom-orders`, `/api/custom-request`)
// ============================================================================

app.post("/api/project-enquiries", sensitiveLimiter, CustomAlgoProjectController.submitEnquiry);
app.post("/api/custom-orders", sensitiveLimiter, CustomAlgoProjectController.submitEnquiry);
app.post("/api/custom-request", sensitiveLimiter, CustomAlgoProjectController.submitEnquiry);
app.get("/api/crm/algo-projects", allowAdminOrAuth, CustomAlgoProjectController.listProjects);
app.get("/api/crm/algo-projects/staff-users", allowAdminOrAuth, CustomAlgoProjectController.getStaffUsers);
app.get("/api/crm/algo-projects/:id", allowAdminOrAuth, CustomAlgoProjectController.getProjectById);
app.patch("/api/crm/algo-projects/:id", allowAdminOrAuth, CustomAlgoProjectController.updateProject);
app.post("/api/crm/algo-projects/:id/activities", allowAdminOrAuth, CustomAlgoProjectController.addActivity);

// ============================================================================
// ADMIN CONTROL PLANE (`/api/admin/manage/*`)
// ============================================================================

app.get("/api/admin/manage/dashboard", requireAdminKey, AdminManageController.getDashboard);

app.get("/api/admin/manage/sponsors", requireAdminKey, async (_req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("webinar_sponsors").select("*").order("created_at", { ascending: false });
    if (error) return res.json({ success: true, data: [], warning: error.message });
    res.json({ success: true, data: data || [] });
  } catch (err: any) {
    res.json({ success: true, data: [], warning: err.message });
  }
});

app.post("/api/admin/manage/sponsors", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("webinar_sponsors").insert([req.body]).select().single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    res.json({ success: true, data, error: null, meta: {} });
  } catch (err: any) {
    res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});

app.patch("/api/admin/manage/sponsors/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("webinar_sponsors").update(req.body).eq("id", req.params.id).select().single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    res.json({ success: true, data, error: null, meta: {} });
  } catch (err: any) {
    res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});

app.delete("/api/admin/manage/sponsors/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { error } = await getSupabase().from("webinar_sponsors").delete().eq("id", req.params.id);
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    res.json({ success: true, data: { deleted: true }, error: null, meta: {} });
  } catch (err: any) {
    res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});

app.get("/api/admin/manage/partners", requireAdminKey, async (_req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("execution_partners").select("*").order("display_order", { ascending: true });
    if (error || !data || data.length === 0) {
      return res.json({ success: true, data: FALLBACK_EXECUTION_PARTNERS, note: "No configured provider records" });
    }
    res.json({ success: true, data });
  } catch {
    res.json({ success: true, data: FALLBACK_EXECUTION_PARTNERS });
  }
});

app.post("/api/admin/manage/partners", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("execution_partners").insert([req.body]).select().single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    res.json({ success: true, data, error: null, meta: {} });
  } catch (err: any) {
    res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});

app.patch("/api/admin/manage/partners/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("execution_partners").update(req.body).eq("id", req.params.id).select().single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    res.json({ success: true, data, error: null, meta: {} });
  } catch (err: any) {
    res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});

app.get("/api/admin/manage/campaigns", requireAdminKey, async (_req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("campaigns").select("*").order("created_at", { ascending: false });
    if (error) return res.json({ success: true, data: [], warning: error.message });
    res.json({ success: true, data: data || [] });
  } catch (err: any) {
    res.json({ success: true, data: [], warning: err.message });
  }
});

app.post("/api/admin/manage/campaigns", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("campaigns").insert([req.body]).select().single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    res.json({ success: true, data, error: null, meta: {} });
  } catch (err: any) {
    res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});

app.patch("/api/admin/manage/campaigns/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("campaigns").update(req.body).eq("id", req.params.id).select().single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    res.json({ success: true, data, error: null, meta: {} });
  } catch (err: any) {
    res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});

app.get("/api/admin/manage/leads", requireAdminKey, async (req: Request, res: Response) => {
  try {
    let q = getSupabase().from("leads").select("*").order("created_at", { ascending: false }).limit(200);
    if (req.query.lead_type) q = q.eq("lead_type", req.query.lead_type as string);
    if (req.query.source_channel) q = q.eq("source_channel", req.query.source_channel as string);

    const { data, error } = await q;
    if (error) {
      const { data: legacyData } = await getSupabase().from("consultations").select("*").order("created_at", { ascending: false }).limit(200);
      return res.json({ success: true, data: legacyData || [], warning: error.message });
    }
    res.json({ success: true, data: data || [] });
  } catch (err: any) {
    res.json({ success: true, data: [], warning: err.message });
  }
});

// ── Admin CRM mutation API (same contract as the Express router) ───────────────
const CRM_LEAD_STAGES = ["NEW", "INTERESTED", "HIGH_INTENT", "PAYMENT_PENDING", "CONVERTED"];
const CRM_LEAD_TYPES = ["external", "webinar", "manual_10_pass", "auditor", "partner_ib", "broker_pilot", "consultation", "tradebook", "custom_algo"];
const crmObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};

app.post("/api/crm/leads", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const body = crmObject(req.body);
    const fullName = typeof body.full_name === "string" ? body.full_name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const leadType = typeof body.lead_type === "string" ? body.lead_type : "external";
    const stage = typeof body.stage === "string" ? body.stage : "NEW";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const notes = typeof body.notes === "string" ? body.notes.trim() : "";

    if (!fullName) return res.status(400).json({ success: false, error: "Contact name is required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ success: false, error: "A valid email address is required." });
    if (!CRM_LEAD_TYPES.includes(leadType)) return res.status(400).json({ success: false, error: "Unsupported lead type." });
    if (!CRM_LEAD_STAGES.includes(stage)) return res.status(400).json({ success: false, error: "Unsupported lead stage." });

    const now = new Date().toISOString();
    const activityLog = notes
      ? [{ id: "activity-" + Date.now(), title: "Initial note", detail: notes, created_at: now }]
      : [];
    const sourceChannel =
      typeof body.source_channel === "string" && body.source_channel.trim()
        ? body.source_channel.trim()
        : typeof body.channel === "string" && body.channel.trim()
          ? body.channel.trim()
          : "manual_admin";
    const campaignSlug =
      typeof body.campaign_slug === "string" && body.campaign_slug.trim()
        ? body.campaign_slug.trim()
        : typeof body.campaign === "string" && body.campaign.trim()
          ? body.campaign.trim()
          : null;
    const sponsorId =
      typeof body.sponsor_id === "string" && body.sponsor_id.trim()
        ? body.sponsor_id.trim()
        : typeof body.sponsor === "string" && body.sponsor.trim()
          ? body.sponsor.trim()
          : null;
    const ref = typeof body.ref === "string" && body.ref.trim() ? body.ref.trim() : null;

    const record = {
      full_name: fullName,
      email,
      telegram_or_phone: phone || null,
      lead_type: leadType,
      source_channel: sourceChannel,
      campaign_slug: campaignSlug,
      sponsor_id: sponsorId,
      stage,
      status: "new",
      metadata: { manual_entry: true, ref, campaign: campaignSlug, channel: sourceChannel, sponsor: sponsorId },
      crm_metadata: { activity_log: activityLog }
    };
    const { data, error } = await getSupabase().from("leads").insert([record]).select("*").single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    if (!data || !data.id) return res.status(502).json({ success: false, data: null, error: "Database did not return a persisted lead.", meta: {} });
    return res.status(201).json({ success: true, data, error: null, meta: {} });
  } catch (err: any) {
    return res.status(503).json({ success: false, data: null, error: "Unable to create lead.", meta: {} });
  }
});

app.patch("/api/crm/leads/:id/stage", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const stage = typeof req.body?.stage === "string" ? req.body.stage : "";
    if (!CRM_LEAD_STAGES.includes(stage)) return res.status(400).json({ success: false, error: "Unsupported lead stage." });
    const { data: current, error: readError } = await getSupabase().from("leads")
      .select("id,stage,crm_metadata").eq("id", req.params.id).maybeSingle();
    if (readError) return res.status(400).json({ success: false, error: readError.message });
    if (!current) return res.status(404).json({ success: false, error: "Lead not found." });

    const now = new Date().toISOString();
    const metadata = crmObject(current.crm_metadata);
    const activityLog = Array.isArray(metadata.activity_log) ? metadata.activity_log : [];
    const previousStage = typeof current.stage === "string" ? current.stage : "UNKNOWN";
    const activity = {
      id: "activity-" + Date.now(),
      title: "Pipeline stage updated",
      detail: previousStage + " → " + stage,
      event: "stage_change",
      created_at: now
    };
    const { data, error } = await getSupabase().from("leads").update({
      stage,
      status: stage.toLowerCase(),
      last_action_at: now,
      crm_metadata: { ...metadata, activity_log: [...activityLog, activity] }
    }).eq("id", req.params.id).select("*").single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    if (!data || !data.id) return res.status(502).json({ success: false, data: null, error: "Database did not confirm the stage update.", meta: {} });
    return res.json({ success: true, data, error: null, meta: {} });
  } catch {
    return res.status(503).json({ success: false, data: null, error: "Unable to update lead stage.", meta: {} });
  }
});

app.post("/api/crm/leads/:id/activities", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
    if (!note || note.length > 2000) return res.status(400).json({ success: false, error: "Activity note must contain 1–2000 characters." });
    const { data: current, error: readError } = await getSupabase().from("leads")
      .select("id,crm_metadata").eq("id", req.params.id).maybeSingle();
    if (readError) return res.status(400).json({ success: false, error: readError.message });
    if (!current) return res.status(404).json({ success: false, error: "Lead not found." });

    const now = new Date().toISOString();
    const metadata = crmObject(current.crm_metadata);
    const activityLog = Array.isArray(metadata.activity_log) ? metadata.activity_log : [];
    const activity = {
      id: "activity-" + Date.now(),
      title: "Note added",
      detail: note,
      event: "note",
      created_at: now
    };
    const { data, error } = await getSupabase().from("leads").update({
      last_action_at: now,
      crm_metadata: { ...metadata, activity_log: [...activityLog, activity] }
    }).eq("id", req.params.id).select("*").single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    if (!data || !data.id) return res.status(502).json({ success: false, data: null, error: "Database did not confirm the activity note.", meta: {} });
    return res.json({ success: true, data, error: null, meta: {} });
  } catch {
    return res.status(503).json({ success: false, data: null, error: "Unable to save activity note.", meta: {} });
  }
});

app.post("/api/crm/partners", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const body = crmObject(req.body);
    const brokerName = typeof body.broker_name === "string" ? body.broker_name.trim() : "";
    const regulationTier = typeof body.regulation_tier === "string" ? body.regulation_tier.trim() : "";
    const trackingUrl = typeof body.ib_tracking_url === "string" ? body.ib_tracking_url.trim() : "";
    if (!brokerName || !regulationTier || !trackingUrl) {
      return res.status(400).json({ success: false, error: "Broker, regulation tier, and IB tracking URL are required." });
    }
    let parsedUrl: URL;
    try { parsedUrl = new URL(trackingUrl); } catch {
      return res.status(400).json({ success: false, error: "Enter a valid IB tracking URL." });
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return res.status(400).json({ success: false, error: "IB tracking URL must use HTTP or HTTPS." });
    }
    const rebate = body.rebate_per_lot === undefined || body.rebate_per_lot === "" ? 6.5 : Number(body.rebate_per_lot);
    if (!Number.isFinite(rebate) || rebate < 0) return res.status(400).json({ success: false, error: "Rebate per lot must be a non-negative number." });

    const record = {
      broker_name: brokerName,
      regulation_tier: regulationTier,
      ib_tracking_url: trackingUrl,
      min_spread: typeof body.min_spread === "string" && body.min_spread.trim() ? body.min_spread.trim() : "Not specified",
      avg_latency: typeof body.avg_latency === "string" && body.avg_latency.trim() ? body.avg_latency.trim() : "Not specified",
      rebate_per_lot: rebate,
      prop_compatible: body.prop_compatible !== false,
      display_order: 1,
      is_active: true
    };
    const { data, error } = await getSupabase().from("execution_partners").insert([record]).select("*").single();
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    if (!data || !data.id) return res.status(502).json({ success: false, data: null, error: "Database did not return a persisted partner.", meta: {} });
    return res.status(201).json({ success: true, data, error: null, meta: {} });
  } catch {
    return res.status(503).json({ success: false, data: null, error: "Unable to create partner.", meta: {} });
  }
});

// ============================================================================
// CONTENT, PRODUCTS, WEBINARS & LICENSES
// ============================================================================

app.get("/api/content", ContentController.getPosts);

app.get("/api/products", ContentController.getProducts);

app.get("/api/webinars", WebinarController.getWebinars);
app.get("/api/webinars/:id", WebinarController.getWebinarById);

app.post("/api/webinars/register", authenticate, ContentController.registerWebinar);

app.post("/api/license/validate", async (req: Request, res: Response) => {
  try {
    const { license_key, account_id, hardware_id } = req.body || {};
    if (!license_key || !account_id || !hardware_id) {
      return res.status(400).json({ success: false, valid: false, error: "Missing mandatory validation parameters" });
    }

    const secret = getJwtSecret();
    if (!secret) {
      return res.status(503).json({ success: false, valid: false, error: "License signing service not configured" });
    }

    const { data: license, error } = await getSupabase()
      .from("bot_licenses")
      .select("*")
      .eq("license_key", license_key)
      .eq("is_active", true)
      .single();

    if (error || !license) {
      return res.status(403).json({ success: false, valid: false, error: "Invalid or inactive license" });
    }

    if (!license.account_id) {
      await getSupabase()
        .from("bot_licenses")
        .update({ account_id, hardware_id, last_validated_at: new Date().toISOString() })
        .eq("id", license.id);
    } else if (license.account_id !== account_id || license.hardware_id !== hardware_id) {
      return res.status(403).json({ success: false, valid: false, error: "License bound to another device" });
    }

    const token = jwt.sign({ key: license_key, account_id }, secret, { expiresIn: "1h" });
    return res.json({ success: true, valid: true, validation_token: token, valid_until: license.expires_at });
  } catch (err: any) {
    return res.status(503).json({ success: false, valid: false, data: null, error: err?.message || "License validation failed", meta: {} });
  }
});

app.post("/api/ai/strategy-draft", sensitiveLimiter, authenticateServerUser, draftStrategy);
app.get("/api/v1/research/capabilities", authenticateServerUser, ResearchCapabilitiesController.getCapabilities);
app.post("/api/ai/advisor", sensitiveLimiter, RequestController.askAiAdvisor);


app.get("/api/content/:slug", ContentController.getPostBySlug);
app.get("/api/intelligence/home", IntelligenceController.getHome);
app.get("/api/intelligence/events", IntelligenceController.getEvents);
app.get("/api/intelligence/calendar", IntelligenceController.getCalendar);
app.post("/api/intelligence/enrich", sensitiveLimiter, async (req: Request, res: Response) => {
  try {
    const { extractJournalismFromUrl } = await import("../src/lib/tinyfish");
    const body = (req.body || {}) as Record<string, unknown>;
    const url = typeof body.url === "string" ? body.url : "";
    const title = typeof body.title === "string" ? body.title : "Macro Market Briefing";
    const summary = typeof body.summary === "string" ? body.summary : "";
    const result = await extractJournalismFromUrl(url, title, summary);
    return res.json({ success: true, data: result, error: null, meta: { provider: result.provider } });
  } catch (err: unknown) {
    return res.status(503).json({ success: false, data: null, error: err instanceof Error ? err.message : "Enrichment failed", meta: {} });
  }
});
app.get("/api/intelligence/research/:slug", IntelligenceController.getResearchBySlug);
app.get("/api/cron/ingest-wire", IntelligenceController.cronIngestWire);
app.delete("/api/admin/manage/campaigns/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { error } = await getSupabase().from("campaigns").delete().eq("id", req.params.id);
    if (error) return res.status(400).json({ success: false, data: null, error: error.message, meta: {} });
    return res.json({ success: true, data: { deleted: true }, error: null, meta: {} });
  } catch (err: any) {
    return res.status(503).json({ success: false, data: null, error: err.message, meta: {} });
  }
});
// Non-Custodial Crypto Settlement, Dodo Payments, NOWPayments IPN, OG Cards & Broker Ad Slots
app.get("/api/payments/crypto-config", PaymentController.getCryptoConfig);
app.get("/api/payments/dodo/config", PaymentController.getDodoConfig);
app.post("/api/payments/dodo/checkout", sensitiveLimiter, PaymentController.createDodoCheckout);
app.post("/api/payments/dodo/webhook", PaymentController.handleDodoWebhook);
app.get("/api/admin/payments/dodo", requireAdminKey, PaymentController.adminGetDodoState);
app.post("/api/admin/payments/dodo", requireAdminKey, PaymentController.adminSaveDodoConfig);
app.post("/api/payments/nowpayments/create", sensitiveLimiter, PaymentController.createNowPaymentsInvoice);
app.post("/api/payments/nowpayments/ipn", PaymentController.handleNowPaymentsIpn);
app.post("/api/payments/verify-crypto", sensitiveLimiter, PaymentController.verifyCryptoTx);
app.get("/api/payments/entitlement", PaymentController.getEntitlement);
app.get("/api/og/blog", OgImageController.getBlogOgImage);
app.get("/api/og/trade", OgImageController.getTradeCardOgImage);
app.get("/api/ads/slots", SponsorSlotController.getSlots);
let partnerTrackingUrlMemory = "";
app.get("/api/public/partner-link", async (_req: Request, res: Response) => {
  try {
    const { data } = await getSupabase().from("site_settings").select("value").eq("key", "partner_tracking_url").maybeSingle();
    const url = typeof data?.value === "string" && data.value.trim() ? data.value.trim() : partnerTrackingUrlMemory;
    return res.json({ success: true, data: { url: url || "/partners" }, error: null, meta: {} });
  } catch {
    return res.json({ success: true, data: { url: partnerTrackingUrlMemory || "/partners" }, error: null, meta: {} });
  }
});
app.post("/api/admin/partner-link", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as Record<string, unknown>;
    const url = typeof body.url === "string" ? body.url.trim() : "";
    partnerTrackingUrlMemory = url;
    try {
      await getSupabase().from("site_settings").upsert({ key: "partner_tracking_url", value: url }, { onConflict: "key" });
    } catch {
      // memory fallback already updated
    }
    return res.json({ success: true, data: { url: url || "/partners" }, error: null, meta: {} });
  } catch (err: unknown) {
    return res.status(503).json({ success: false, data: null, error: err instanceof Error ? err.message : "Failed to save partner link", meta: {} });
  }
});
app.get("/api/journal/subscription", SubscriptionController.getSubscriptionStatus);
app.post("/api/coupons/validate", sensitiveLimiter, SubscriptionController.validateCoupon);
app.post("/api/coupons/redeem", sensitiveLimiter, SubscriptionController.redeemCoupon);
app.get("/api/mcp", McpController.getMetadata);
app.post("/api/mcp", sensitiveLimiter, McpController.handleRpc);
app.get("/api/admin/coupons", requireAdminKey, SubscriptionController.listCoupons);
app.post("/api/admin/coupons", requireAdminKey, SubscriptionController.upsertCoupon);
app.delete("/api/admin/coupons/:code", requireAdminKey, SubscriptionController.deleteCoupon);
app.get("/api/admin/subscriptions", requireAdminKey, SubscriptionController.listSubscriptions);
app.post("/api/admin/subscriptions", requireAdminKey, SubscriptionController.manageSubscription);
app.post("/api/journal/send-monthly-report", sensitiveLimiter, SubscriptionController.sendMonthlyReport);
app.get("/api/academy/cohort", AcademyController.getCohortStatus);
app.get("/api/academy/courses", AcademyController.getCoursesCatalog);
app.get("/api/academy/progress", authenticateServerUser, AcademyController.getProgress);
app.post("/api/academy/progress", authenticateServerUser, AcademyController.saveProgress);
  app.get("/api/academy/global-progress", authenticateServerUser, AcademyController.getGlobalProgress);
  app.post("/api/academy/global-progress", authenticateServerUser, AcademyController.saveGlobalProgress);
  app.post("/api/academy/certificate", authenticateServerUser, AcademyController.issueCertificate);
app.get("/api/admin/academy/progress", requireAdminKey, AcademyController.adminListProgress);
app.get("/api/admin/courses", requireAdminKey, AcademyController.adminListCourses);
app.post("/api/admin/courses", requireAdminKey, AcademyController.adminSaveCourse);
app.put("/api/admin/courses/:id", requireAdminKey, AcademyController.adminSaveCourse);
app.delete("/api/admin/courses/:id", requireAdminKey, AcademyController.adminDeleteCourse);
app.post("/api/admin/courses/cohort", requireAdminKey, AcademyController.adminSaveCohortConfig);

// Unified Site CMS, Media Vault & Pro Catalyst Alert Subscriptions
app.get("/api/public/site-config", SiteControlController.getPublicSiteConfig);
app.get("/api/public/trustpilot", SiteControlController.getPublicTrustpilot);
app.post("/api/admin/trustpilot/sync", requireAdminKey, SiteControlController.syncAdminTrustpilot);
app.get("/api/admin/site-config", requireAdminKey, SiteControlController.getAdminSiteConfig);
app.put("/api/admin/site-config", requireAdminKey, SiteControlController.saveAdminSiteConfig);
app.post("/api/admin/seo/ping-indexnow", requireAdminKey, SeoController.adminPingIndexNow);
app.get("/api/admin/media", requireAdminKey, SiteControlController.listMediaAssets);
app.post("/api/admin/media", requireAdminKey, SiteControlController.uploadMediaAsset);
app.delete("/api/admin/media/:id", requireAdminKey, SiteControlController.deleteMediaAsset);
app.get("/api/media/:id", SiteControlController.serveMediaAsset);
app.get("/api/journal/alert-preferences", SiteControlController.getAlertPreferences);
app.post("/api/journal/alert-preferences", sensitiveLimiter, SiteControlController.saveAlertPreferences);
app.get("/api/admin/pro-alerts", requireAdminKey, SiteControlController.adminListProAlerts);
app.post("/api/ads/telemetry", SponsorSlotController.recordTelemetry);
app.get("/api/ads/telemetry/summary", SponsorSlotController.getTelemetrySummary);
app.get("/api/admin/ops/overview-hub", AdminAiOpsController.getOpsOverview);
app.post("/api/admin/ops/ai-config", AdminAiOpsController.saveCustomAiConfig);
app.post("/api/admin/ops/token-governor", AdminAiOpsController.manageTokenGovernor);
app.post("/api/admin/ops/rss-sources", AdminAiOpsController.addRssSource);
app.delete("/api/admin/ops/rss-sources/:id", AdminAiOpsController.deleteRssSource);
app.post("/api/admin/ops/run-16-desk-pipeline", AdminAiOpsController.run16DeskPipeline);
app.post("/api/admin/ops/team-seats", AdminAiOpsController.upsertStaffSeat);
app.delete("/api/admin/ops/team-seats/:id", AdminAiOpsController.deleteStaffSeat);
app.get("/api/admin/ops/notebooklm-pack", AdminAiOpsController.exportNotebookLmPack);
app.post("/api/admin/ops/notebooklm-import", AdminAiOpsController.importNotebookLmDraft);
app.post("/api/admin/ops/auto-image", AdminAiOpsController.generateImagePreview);
app.post("/api/admin/ops/webhook-ping", AdminAiOpsController.pingWebhook);
app.get("/api/admin/ops/n8n/:filename", AdminAiOpsController.downloadN8nWorkflow);
app.post("/api/admin/ops/media/upload", AdminAiOpsController.uploadMedia);
app.get("/api/admin/ops/media/unsplash", AdminAiOpsController.searchUnsplash);
app.get("/api/admin/ops/blogs", AdminAiOpsController.listAdminBlogs);
app.post("/api/admin/ops/blogs", AdminAiOpsController.saveAdminBlog);
app.delete("/api/admin/ops/blogs/:id", AdminAiOpsController.deleteAdminBlog);
app.get("/api/admin/ops/sponsor-deals", SponsorSlotController.adminListDeals);
app.post("/api/admin/ops/sponsor-deals", SponsorSlotController.adminUpsertDeal);
app.patch("/api/admin/ops/sponsor-deals/:id", SponsorSlotController.adminUpsertDeal);
app.patch("/api/admin/ops/sponsor-deals/:id/toggle", SponsorSlotController.adminToggleDeal);
app.delete("/api/admin/ops/sponsor-deals/:id", SponsorSlotController.adminDeleteDeal);
app.get("/api/admin/ops/webinars", WebinarController.adminListWebinars);
app.post("/api/admin/ops/webinars", WebinarController.adminSaveWebinar);
app.patch("/api/admin/ops/webinars/:id", WebinarController.adminSaveWebinar);
app.delete("/api/admin/ops/webinars/:id", WebinarController.adminDeleteWebinar);
app.get("/api/admin/ops/webinars/:id/registrations", WebinarController.adminListRegistrations);
app.post("/api/admin/ops/webinars/:id/notify", WebinarController.adminNotifyRegistrants);
app.get("/api/admin/stats", authenticateServerUser, AdminController.getDashboardStats);
app.get("/api/admin/agents", authenticateServerUser, AdminController.getAgents);
app.post("/api/admin/licenses", authenticateServerUser, AdminController.createLicense);
app.post("/api/admin/content", authenticateServerUser, AdminController.createContent);
app.get("/api/ops/overview", authenticateServerUser, OperationsController.getOverview);
app.get("/api/ops/sources", authenticateServerUser, OperationsController.getSources);
app.get("/api/ops/events", authenticateServerUser, OperationsController.getEvents);
app.get("/api/ops/events/:id/lineage", authenticateServerUser, OperationsController.getEventLineage);
app.get("/api/ops/distribution", authenticateServerUser, OperationsController.getDistribution);
app.get("/api/ops/approvals", authenticateServerUser, OperationsController.getApprovals);
app.post("/api/ops/approvals/:id/review", authenticateServerUser, OperationsController.reviewApproval);
app.get("/api/ops/cost", authenticateServerUser, OperationsController.getCost);
app.get("/api/ops/health", authenticateServerUser, OperationsController.getHealth);
app.get("/api/ops/alerts", authenticateServerUser, OperationsController.getAlerts);
app.post("/api/ops/alerts/:id/ack", authenticateServerUser, OperationsController.acknowledgeAlert);
app.get("/api/ops/audit", authenticateServerUser, OperationsController.getAudit);
app.post("/api/ops/emergency/kill-switch", authenticateServerUser, OperationsController.setKillSwitch);
app.post("/api/ops/pipeline/trigger", authenticateServerUser, OperationsController.triggerPipeline);

// IFXTrades Business OS — CRM & Pipeline Control Plane
app.get("/api/crm/contacts", authenticateServerUser, CrmController.getContacts);
app.post("/api/crm/contacts", authenticateServerUser, CrmController.createContact);
app.get("/api/crm/contacts/:id", authenticateServerUser, CrmController.getContactById);
app.patch("/api/crm/contacts/:id", authenticateServerUser, CrmController.updateContact);
app.delete("/api/crm/contacts/:id", authenticateServerUser, CrmController.deleteContact);
app.post("/api/crm/contacts/:id/convert", authenticateServerUser, CrmController.convertContactToDeal);
app.get("/api/crm/deals", authenticateServerUser, CrmController.getDeals);
app.get("/api/crm/deals/register", authenticateServerUser, CrmController.getDealsRegister);
app.post("/api/crm/deals", authenticateServerUser, CrmController.createDeal);
app.get("/api/crm/followups", authenticateServerUser, CrmController.getFollowUps);
app.post("/api/crm/followups", authenticateServerUser, CrmController.createFollowUp);
app.patch("/api/crm/followups/:id", authenticateServerUser, CrmController.updateFollowUp);
app.delete("/api/crm/followups/:id", authenticateServerUser, CrmController.deleteFollowUp);
app.get("/api/crm/deals/:id", authenticateServerUser, CrmController.getDealById);
app.patch("/api/crm/deals/:id", authenticateServerUser, CrmController.updateDeal);
app.delete("/api/crm/deals/:id", authenticateServerUser, CrmController.deleteDeal);
app.get("/api/crm/activities", authenticateServerUser, CrmController.getActivities);
app.post("/api/crm/activities", authenticateServerUser, CrmController.createActivity);
app.get("/api/crm/metrics", authenticateServerUser, CrmController.getMetrics);
app.post("/api/crm/events/dispatch", authenticateServerUser, CrmController.dispatchManualEvent);
app.get("/api/crm/kanban", requireCrmPermission("leads"), CrmOffloadController.getKanbanBoard);
app.post("/api/crm/kanban/deals", requireCrmPermission("sponsors"), CrmOffloadController.createSponsorDeal);
app.patch("/api/crm/kanban/deals/:id", requireCrmPermission("sponsors"), CrmOffloadController.updateSponsorDealStage);
app.patch("/api/crm/kanban/leads/:id", requireCrmPermission("leads"), CrmOffloadController.updateRetailLeadStage);

// IFXTrades Community Chat & Persistent Forum
app.get("/api/community/messages", CommunityController.getMessages);
app.post("/api/community/messages", authenticateServerUser, CommunityController.postMessage);
app.get("/api/community/threads", CommunityController.getThreads);
app.post("/api/community/threads", authenticateServerUser, CommunityController.createThread);
app.post("/api/community/threads/:id/upvote", CommunityController.upvoteThread);

// Broker-Sponsored Webinars & Newsletter Capture (Public with CRM Attribution)
app.post("/api/webinars/:id/register", WebinarController.registerWebinar);
app.post("/api/webinars/:id/questions", WebinarController.submitQuestion);
app.post("/api/newsletter/subscribe", NewsletterController.subscribe);

// CRM Identity Capture & Promotions — authenticated seats only.
app.post("/api/crm/identify", requireCrmPermission("leads"), CrmController.identifyContact);
app.get("/api/promotions/active", PromotionsController.getActivePromotions);
app.post("/api/promotions/:id/click", PromotionsController.recordClick);
app.post("/api/crm/promotions", requireCrmPermission("sponsors"), PromotionsController.createPromotion);
app.patch("/api/crm/promotions/:id", requireCrmPermission("sponsors"), PromotionsController.updatePromotion);
app.delete("/api/crm/promotions/:id", requireCrmPermission("sponsors"), PromotionsController.deletePromotion);

// Community Broadcaster — Telegram, WhatsApp & LinkedIn
app.get("/api/broadcast/status", BroadcastController.getStatus);
app.get("/api/broadcast/preview", BroadcastController.getPreview);
app.get("/api/broadcast/history", BroadcastController.getHistory);
app.post("/api/broadcast/dispatch", BroadcastController.dispatch);
app.post("/api/broadcast/generate-ai-brief", BroadcastController.generateAiBrief);
app.get("/api/broadcast/telegram-team", BroadcastController.getTeamHistory);
app.post("/api/broadcast/telegram-team", BroadcastController.dispatchTeamUpdate);
app.post("/api/broadcast/telegram-pin-welcome", BroadcastController.pinWelcomeGuide);
app.post("/api/broadcast/telegram-config", BroadcastController.saveTelegramConfig);
app.post("/api/broadcast/whatsapp-config", BroadcastController.saveWhatsAppConfig);
app.post("/api/broadcast/whatsapp-pair", BroadcastController.pairWhatsAppBridge);
app.get("/api/broadcast/whatsapp-groups", BroadcastController.listWhatsAppGroups);
app.get("/api/broadcast/promos", BroadcastController.listPromos);
app.post("/api/broadcast/promos", BroadcastController.createPromo);
app.delete("/api/broadcast/promos/:id", BroadcastController.deletePromo);
app.get("/api/broadcast/linkedin/company", BroadcastController.getLinkedInCompanyManager);
app.post("/api/broadcast/linkedin/company", BroadcastController.saveLinkedInCompanyManager);
app.post("/api/broadcast/linkedin/generate", BroadcastController.generateLinkedInDraft);
app.post("/api/broadcast/linkedin/publish", BroadcastController.publishLinkedInPost);
app.get("/api/broadcast/daily-report", BroadcastController.getDailyReport);
app.get("/api/cron/live-broadcaster", CronController.liveBroadcaster);
app.post("/api/cron/live-broadcaster", CronController.liveBroadcaster);
app.get("/api/cron/sync-news-media", CronController.syncNewsMedia);
app.post("/api/cron/sync-news-media", CronController.syncNewsMedia);
app.get("/api/cron/sync-calendar", CronController.syncCalendar);
app.post("/api/cron/sync-calendar", CronController.syncCalendar);
app.get("/api/cron/crm-sla-digest", CronController.crmSlaDigest);
app.post("/api/cron/crm-sla-digest", CronController.crmSlaDigest);
app.get("/api/cron/crm-escalation", CronController.crmEscalation);
app.post("/api/cron/crm-escalation", CronController.crmEscalation);
app.get("/api/cron/generate-seo-news", CronController.generateSeoNewsBriefs);
app.post("/api/cron/generate-seo-news", CronController.generateSeoNewsBriefs);
app.get("/api/cron/health-status", CronController.getHealthStatus);
app.get("/api/n8n/bridge", CronController.n8nPullBridge);
app.post("/api/n8n/bridge", CronController.n8nPushBridge);

// Autonomous SEO, Google News XML Sitemap, SSR Route Injection & Site Search
app.get("/api", async (req: Request, res: Response) => {
  const special = typeof req.query.__seo_special === "string" ? req.query.__seo_special.trim() : "";
  if (special === "sitemap.xml" || special === "sitemap_index.xml" || special === "sitemap-index.xml") return SeoController.getSitemapXml(req, res);
  if (special === "news-sitemap.xml") return SeoController.getNewsSitemapXml(req, res);
  if (special === "llms.txt" || special === "llms-full.txt") return SeoController.getLlmsTxt(req, res);
  if (typeof req.query.__seo_path === "string" || typeof req.query.path === "string") {
    return SeoController.renderPageHtml(req, res);
  }
  return res.status(200).json({ success: true, status: "ok", gateway: "IFXTrades API" });
});
app.get("/api/seo/llms.txt", SeoController.getLlmsTxt);
app.get("/api/seo/llms-full.txt", SeoController.getLlmsTxt);
app.get("/api/seo/news-sitemap.xml", SeoController.getNewsSitemapXml);
app.get("/api/seo/sitemap.xml", SeoController.getSitemapXml);
app.get("/api/seo/sitemap_index.xml", SeoController.getSitemapXml);
app.get("/api/seo/sitemap-index.xml", SeoController.getSitemapXml);
app.get("/api/seo/render", SeoController.renderPageHtml);
app.get("/api/seo/rss.xml", SeoController.getRssXml);
app.get("/api/rss.xml", SeoController.getRssXml);
app.get("/api/feed.xml", SeoController.getRssXml);
app.get("/api/search", SeoController.searchSite);
app.get("/llms.txt", SeoController.getLlmsTxt);
app.get("/llms-full.txt", SeoController.getLlmsTxt);
app.get("/news-sitemap.xml", SeoController.getNewsSitemapXml);
app.get("/sitemap.xml", SeoController.getSitemapXml);
app.get("/sitemap_index.xml", SeoController.getSitemapXml);
app.get("/sitemap-index.xml", SeoController.getSitemapXml);
app.get("/manifest.json", (_req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(410).json({ gone: true });
});
app.get("/site.webmanifest", (_req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.status(410).json({ gone: true });
});
app.use("/api", apiNotFound);
app.get(["/assets/*", missingAssetPath], assetNotFound);
app.get("*", async (req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith("/go/")) {
    return next();
  }
  return SeoController.renderPageHtml(req, res);
});

app.use(errorHandler);

export default app;
