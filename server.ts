import "dotenv/config";
import express from "express";
import { createServer as createViteServer } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";
import helmet from "helmet";
import compression from "compression";
import fs from "node:fs";
import { injectMetaTags } from "./src/utils/seoRoutes";

// Modular Imports
import { config, logger } from "./server-api/config";
import { RedisService } from "./server-api/services/redisService";
import { authenticate } from "./server-api/middleware/auth";
import { errorHandler, globalLimiter, sensitiveLimiter } from "./server-api/middleware";
import { applyCors } from "./server-api/middleware/cors";
import { maintenanceGuard } from "./server-api/middleware/maintenance";
import { ContentController } from "./server-api/controllers/ContentController";
import { LicenseController } from "./server-api/controllers/LicenseController";
import { AdminController } from "./server-api/controllers/AdminController";
import { SystemController } from "./server-api/controllers/SystemController";
import { draftStrategy } from "./server-api/controllers/StrategyDraftController";
import { ResearchCapabilitiesController } from "./server-api/research/capabilities";
import { RequestController } from "./server-api/controllers/RequestController";
import { PaymentController } from "./server-api/controllers/PaymentController";
import { IntelligenceController } from "./server-api/controllers/IntelligenceController";
import { OperationsController } from "./server-api/controllers/OperationsController";
import { MacroNewsController } from "./server-api/controllers/MacroNewsController";
import { StrategyAuditorController } from "./server-api/controllers/StrategyAuditorController";
import { LeadController } from "./server-api/controllers/LeadController";
import { NewsletterController } from "./server-api/controllers/NewsletterController";
import { IntakeController } from "./server-api/controllers/IntakeController";
import { CrmOpsController } from "./server-api/controllers/CrmOpsController";
import { CrmGrowthController } from "./server-api/controllers/CrmGrowthController";
import { PublicConfigController } from "./server-api/controllers/PublicConfigController";
import { AdminManageController } from "./server-api/controllers/AdminManageController";
import { CrmController } from "./server-api/controllers/CrmController";
import { CommunityController } from "./server-api/controllers/CommunityController";
import { WebinarController } from "./server-api/controllers/WebinarController";
import { PromotionsController } from "./server-api/controllers/PromotionsController";
import { JournalSyncController } from "./server-api/controllers/JournalSyncController";
import { TradeShareController } from "./server-api/controllers/TradeShareController";
import { StrategyBacktestController } from "./server-api/controllers/StrategyBacktestController";
import { handleImageProxy } from "./server-api/utils/imageProxyHandler";
import { handleSupabaseProxy } from "./server-api/utils/supabaseProxy";
import { handleGeoDetect } from "./server-api/utils/geoLocale";
import { SubscriptionController } from "./server-api/controllers/SubscriptionController";
import { McpController } from "./server-api/mcp/handler";
import { CustomAlgoProjectController } from "./server-api/controllers/CustomAlgoProjectController";
import { BroadcastController } from "./server-api/controllers/BroadcastController";
import { OgImageController } from "./server-api/controllers/OgImageController";
import { AcademyController } from "./server-api/controllers/AcademyController";
import { GoogleOAuthController } from "./server-api/controllers/GoogleOAuthController";
import { SponsorSlotController } from "./server-api/controllers/SponsorSlotController";
import { CrmOffloadController } from "./server-api/controllers/CrmOffloadController";
import { AdminAiOpsController } from "./server-api/controllers/AdminAiOpsController";
import { CronController } from "./server-api/controllers/CronController";
import { SiteControlController } from "./server-api/controllers/SiteControlController";
import { SeoController } from "./server-api/controllers/SeoController";
import { attachCrmPrincipal, allowAdminOrAuth, requireCrmAccess, requireCrmPermission, getCrmSession } from "./server-api/utils/crmAccess";
import { TelemetryController, recordServerTelemetry } from "./server-api/controllers/TelemetryController";
import { supabaseAdmin } from "./server-api/utils/supabase";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS || 2));

  // --- SOVEREIGN SECURITY & PERFORMANCE ---
  app.use(helmet({
    contentSecurityPolicy: !config.isProduction ? false : {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        "img-src": ["'self'", "data:", "https:", "blob:"],
        "script-src": ["'self'", "'unsafe-inline'", "https://*.supabase.co", "https://www.googletagmanager.com", "https://*.google-analytics.com", "https://static.cloudflareinsights.com"],
        "connect-src": [
          "'self'",
          "https://api.ifxtrades.com",
          "wss://api.ifxtrades.com",
          "https://*.supabase.co",
          "wss://*.supabase.co",
          "https://*.google-analytics.com",
          "https://www.google-analytics.com",
          "https://analytics.google.com",
          "https://stats.g.doubleclick.net",
          "https://www.google.com"
        ],
        "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      },
    },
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

  // --- API ROUTING (SOVEREIGN CONTROLLER PATTERN) ---
  const apiRouter = express.Router();
  apiRouter.use(globalLimiter);
  apiRouter.use(maintenanceGuard);
  apiRouter.use(["/admin", "/crm", "/v2/crm", "/broadcast", "/cron", "/n8n"], attachCrmPrincipal);

  // Image proxy — streams external news/webinar images through the API origin
  // (with wsrv CDN fallback) to bypass hotlink/403 blocks.
  apiRouter.get("/", async (req, res) => {
    const special = typeof req.query.__seo_special === "string" ? req.query.__seo_special.trim() : "";
    if (special === "sitemap.xml" || special === "sitemap_index.xml" || special === "sitemap-index.xml") return SeoController.getSitemapXml(req, res);
    if (special === "news-sitemap.xml") return SeoController.getNewsSitemapXml(req, res);
    if (special === "llms.txt" || special === "llms-full.txt") return SeoController.getLlmsTxt(req, res);
    if (typeof req.query.__seo_path === "string" || typeof req.query.path === "string") {
      return SeoController.renderPageHtml(req, res);
    }
    return res.status(200).json({ success: true, status: "ok", gateway: "IFXTrades API" });
  });
  apiRouter.get("/img-proxy", handleImageProxy);
  apiRouter.get("/geo", handleGeoDetect);

  // System
  apiRouter.get("/health", (_req, res) => {
    res.json({
      success: true,
      status: "ok",
      node: "ifx-render-origin",
      runtime: "node",
      uptime_s: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });
  apiRouter.get("/config", SystemController.getConfig);

  // Institutional Content & Products
  apiRouter.get("/content", ContentController.getPosts);
  apiRouter.get("/content/:slug", ContentController.getPostBySlug);
  apiRouter.get("/webinars", WebinarController.getWebinars);
  apiRouter.get("/webinars/:id", WebinarController.getWebinarById);
  apiRouter.post("/webinars/register", authenticate, ContentController.registerWebinar);
  apiRouter.post("/license/validate", LicenseController.validateLicense);
  apiRouter.get("/products", ContentController.getProducts);

  // iFXTrades OS — Canonical Intelligence Read Boundary & Live Charts / AI Explainer
  apiRouter.get("/news", MacroNewsController.getNews);
  apiRouter.get("/news/:id", MacroNewsController.getNewsById);
  apiRouter.get("/intelligence/home", IntelligenceController.getHome);
  apiRouter.get("/intelligence/events", IntelligenceController.getEvents);
  apiRouter.get("/intelligence/calendar", IntelligenceController.getCalendar);
  apiRouter.get("/intelligence/market", IntelligenceController.getMarketQuotes);
  apiRouter.get("/intelligence/candles", IntelligenceController.getCandles);
  apiRouter.get("/intelligence/market-board", IntelligenceController.getMarketBoard);
  apiRouter.post("/intelligence/explain-event", sensitiveLimiter, IntelligenceController.explainEvent);
  apiRouter.post("/intelligence/enrich", sensitiveLimiter, async (req, res) => {
    try {
      const { extractJournalismFromUrl } = await import("./src/lib/tinyfish");
      const body = (req.body || {}) as Record<string, unknown>;
      const url = typeof body.url === "string" ? body.url : "";
      const title = typeof body.title === "string" ? body.title : "Macro Market Briefing";
      const summary = typeof body.summary === "string" ? body.summary : "";
      const result = await extractJournalismFromUrl(url, title, summary);
      res.json({ success: true, data: result, error: null, meta: { provider: result.provider } });
    } catch (err: unknown) {
      res.status(503).json({ success: false, data: null, error: err instanceof Error ? err.message : "Enrichment failed", meta: {} });
    }
  });
  apiRouter.get("/intelligence/research/:slug", IntelligenceController.getResearchBySlug);
  apiRouter.get("/cron/ingest-wire", IntelligenceController.cronIngestWire);

  // Strategy Risk Auditor & Code Telemetry
  apiRouter.post("/audit-strategy", sensitiveLimiter, StrategyAuditorController.auditStrategy);
  apiRouter.post("/auditor/backtest", sensitiveLimiter, StrategyBacktestController.runBacktest);

  // Tradebook Webhook Sync & Sovereign Quant Engine
  apiRouter.post("/journal/sync-token", authenticate, JournalSyncController.getSyncToken);
  apiRouter.post("/journal/push-trade", JournalSyncController.ingestMt5);
  apiRouter.post("/journal/ingest-mt5", JournalSyncController.ingestMt5);
  apiRouter.post("/journal/parse-statement-pdf", sensitiveLimiter, JournalSyncController.parsePdfStatement);
  apiRouter.post("/journal/parse-statement-image", sensitiveLimiter, JournalSyncController.parseImageStatement);
  apiRouter.get("/journal/quant-edge", authenticate, JournalSyncController.getQuantEdge);
  apiRouter.post("/journal/ai-debrief", authenticate, JournalSyncController.getAiDebrief);
  apiRouter.get("/journal/verify/:hash", JournalSyncController.getVerifiedRecord);
  apiRouter.post("/journal/create-verification", authenticate, JournalSyncController.createVerification);
  apiRouter.get("/journal/risk-directive", JournalSyncController.getRiskDirective);
  apiRouter.get("/journal/candles", JournalSyncController.getCandles);
  apiRouter.get("/journal/mt5-bridge", authenticate, JournalSyncController.getInvestorBridgeStatus);
  apiRouter.post("/journal/mt5-bridge", authenticate, JournalSyncController.connectInvestorBridge);
  apiRouter.post("/journal/mt5-bridge/:id/sync", authenticate, JournalSyncController.syncInvestorBridge);
  apiRouter.delete("/journal/mt5-bridge/:id", authenticate, JournalSyncController.deleteInvestorBridge);

  // Full-Funnel Server Telemetry & IP/Geo Forensics
  apiRouter.post("/telemetry/collect", TelemetryController.collect);
  apiRouter.post("/telemetry/identify", TelemetryController.identify);
  apiRouter.get("/admin/crm/person/:id/telemetry", TelemetryController.getPersonTelemetry);
  apiRouter.get("/admin/crm/telemetry/overview", TelemetryController.getTelemetryOverview);
  apiRouter.get("/admin/crm/telemetry/feed", TelemetryController.getVisitorFeed);

  // Shareable Verified Trade Cards (viral growth loop)
  apiRouter.post("/journal/share-card", authenticate, TradeShareController.createShareCard);
  apiRouter.get("/journal/share/:hash", TradeShareController.getShareCard);

  // Institutional Lead Intake & Webhook Relay
  // Every inbound lead lands in the unverified intake queue; promotion into the
  // owned pipeline is an explicit owner/seat action.
  apiRouter.post("/leads", sensitiveLimiter, LeadController.submitLead);
  apiRouter.post("/v2/intake", sensitiveLimiter, IntakeController.capture);
  apiRouter.get("/v2/intake", requireCrmPermission("leads"), IntakeController.list);
  apiRouter.patch("/v2/intake/:id", requireCrmPermission("leads"), IntakeController.review);
  apiRouter.post("/v2/intake/:id/promote", requireCrmPermission("leads"), IntakeController.promote);
  apiRouter.post("/v2/intake/:id/discard", requireCrmPermission("leads"), IntakeController.discard);

  // Unified CRM (phase 1): one board, one people directory, one event spine.
  apiRouter.get("/v2/crm/overview", requireCrmPermission("leads"), CrmOpsController.overview);
  apiRouter.get("/v2/crm/pipelines", requireCrmPermission("leads"), CrmOpsController.pipelines);
  apiRouter.get("/v2/crm/board", requireCrmPermission("leads"), CrmOpsController.board);
  apiRouter.get("/v2/crm/people", requireCrmPermission("leads"), CrmOpsController.people);
  apiRouter.get("/v2/crm/people/:id", requireCrmPermission("leads"), CrmOpsController.person);
  apiRouter.post("/v2/crm/stage", requireCrmPermission("leads"), CrmOpsController.stage);
  apiRouter.get("/v2/crm/tasks", requireCrmPermission("leads"), CrmOpsController.tasks);
  apiRouter.post("/v2/crm/tasks", requireCrmPermission("leads"), CrmOpsController.createTask);
  apiRouter.patch("/v2/crm/tasks/:id/complete", requireCrmPermission("leads"), CrmOpsController.completeTask);
  apiRouter.get("/v2/crm/forecast", requireCrmPermission("leads"), CrmOpsController.forecast);
  apiRouter.get("/v2/crm/attribution", requireCrmPermission("leads"), CrmOpsController.attribution);
  apiRouter.post("/v2/crm/attribution", requireCrmPermission("sponsors"), CrmOpsController.recordAttribution);
  apiRouter.get("/v2/crm/duplicates", requireCrmPermission("leads"), CrmOpsController.duplicates);
  apiRouter.post("/v2/crm/duplicates/:id/resolve", requireCrmPermission("leads"), CrmOpsController.resolveDuplicate);
  apiRouter.get("/v2/crm/data-quality", requireCrmPermission("leads"), CrmOpsController.dataQuality);
  apiRouter.post("/v2/crm/admin/backfill", requireCrmAccess, CrmOpsController.backfill);

  // Unified CRM (phase 2): SLA escalation, sponsor ROI, consent and erasure.
  apiRouter.get("/v2/crm/escalations", requireCrmPermission("leads"), CrmGrowthController.escalations);
  apiRouter.post("/v2/crm/escalations/run", requireCrmPermission("leads"), CrmGrowthController.runEscalations);
  apiRouter.get("/v2/crm/sponsors/roi", requireCrmPermission("leads"), CrmGrowthController.sponsorRoi);
  apiRouter.get("/v2/crm/people/:id/consents", requireCrmPermission("leads"), CrmGrowthController.consents);
  apiRouter.post("/v2/crm/people/:id/consents", requireCrmPermission("leads"), CrmGrowthController.setConsent);
  apiRouter.post("/v2/crm/people/:id/erase", requireCrmAccess, CrmGrowthController.erasePerson);

  // Public Config — Active Sponsor, Execution Partners, Campaigns & Single Partner Tracking Link
  apiRouter.get("/config/public", PublicConfigController.getPublicConfig);
  apiRouter.get("/auth/google/config", GoogleOAuthController.getConfig);
  apiRouter.get("/auth/google/start", GoogleOAuthController.start);
  apiRouter.get("/auth/google/callback", GoogleOAuthController.callback);
  let partnerTrackingUrlMemory = "";
  apiRouter.get("/public/partner-link", async (_req, res) => {
    try {
      const { data } = await supabaseAdmin.from("site_settings").select("value").eq("key", "partner_tracking_url").maybeSingle();
      const url = typeof data?.value === "string" && data.value.trim() ? data.value.trim() : partnerTrackingUrlMemory;
      return res.json({ success: true, data: { url: url || "/partners" }, error: null, meta: {} });
    } catch {
      return res.json({ success: true, data: { url: partnerTrackingUrlMemory || "/partners" }, error: null, meta: {} });
    }
  });
  apiRouter.post("/admin/partner-link", requireCrmAccess, async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const url = typeof body.url === "string" ? body.url.trim() : "";
      partnerTrackingUrlMemory = url;
      try {
        await supabaseAdmin.from("site_settings").upsert({ key: "partner_tracking_url", value: url }, { onConflict: "key" });
      } catch {
        // memory fallback already updated
      }
      return res.json({ success: true, data: { url: url || "/partners" }, error: null, meta: {} });
    } catch (err: unknown) {
      return res.status(503).json({ success: false, data: null, error: err instanceof Error ? err.message : "Failed to save partner link", meta: {} });
    }
  });

  // ── Admin Control Plane (x-admin-key protected) ──────────────────────────
  apiRouter.get("/admin/manage/dashboard", AdminManageController.getDashboard);
  apiRouter.get("/admin/manage/sponsors", AdminManageController.getSponsors);
  apiRouter.post("/admin/manage/sponsors", AdminManageController.createSponsor);
  apiRouter.patch("/admin/manage/sponsors/:id", AdminManageController.updateSponsor);
  apiRouter.delete("/admin/manage/sponsors/:id", AdminManageController.deleteSponsor);
  apiRouter.get("/admin/manage/partners", AdminManageController.getPartners);
  apiRouter.post("/admin/manage/partners", AdminManageController.createPartner);
  apiRouter.patch("/admin/manage/partners/:id", AdminManageController.updatePartner);
  apiRouter.get("/admin/manage/campaigns", AdminManageController.getCampaigns);
  apiRouter.post("/admin/manage/campaigns", AdminManageController.createCampaign);
  apiRouter.patch("/admin/manage/campaigns/:id", AdminManageController.updateCampaign);
  apiRouter.delete("/admin/manage/campaigns/:id", AdminManageController.deleteCampaign);
  apiRouter.get("/admin/manage/leads", AdminManageController.getLeads);
  apiRouter.post("/crm/leads", AdminManageController.createLead);
  apiRouter.patch("/crm/leads/:id/stage", AdminManageController.updateLeadStage);
  apiRouter.post("/crm/leads/:id/activities", AdminManageController.addLeadActivity);
  apiRouter.post("/crm/partners", AdminManageController.createCrmPartner);

  // Admin Session + 30-Day Pro Subscriptions, Promo Coupons & Monthly Email Reports
  apiRouter.get("/admin/session", getCrmSession);
  apiRouter.get("/journal/subscription", SubscriptionController.getSubscriptionStatus);
  apiRouter.post("/coupons/validate", sensitiveLimiter, SubscriptionController.validateCoupon);
  apiRouter.post("/coupons/redeem", sensitiveLimiter, SubscriptionController.redeemCoupon);
  apiRouter.get("/mcp", McpController.getMetadata);
  apiRouter.post("/mcp", sensitiveLimiter, McpController.handleRpc);
  apiRouter.get("/admin/coupons", requireCrmAccess, SubscriptionController.listCoupons);
  apiRouter.post("/admin/coupons", requireCrmAccess, SubscriptionController.upsertCoupon);
  apiRouter.delete("/admin/coupons/:code", requireCrmAccess, SubscriptionController.deleteCoupon);
  apiRouter.get("/admin/subscriptions", requireCrmAccess, SubscriptionController.listSubscriptions);
  apiRouter.post("/admin/subscriptions", requireCrmAccess, SubscriptionController.manageSubscription);
  apiRouter.post("/journal/send-monthly-report", sensitiveLimiter, SubscriptionController.sendMonthlyReport);
  apiRouter.get("/academy/cohort", AcademyController.getCohortStatus);
  apiRouter.get("/academy/courses", AcademyController.getCoursesCatalog);
  apiRouter.get("/academy/progress", AcademyController.getProgress);
  apiRouter.post("/academy/progress", AcademyController.saveProgress);
  apiRouter.get("/admin/academy/progress", requireCrmAccess, AcademyController.adminListProgress);
  apiRouter.get("/admin/courses", requireCrmAccess, AcademyController.adminListCourses);
  apiRouter.post("/admin/courses", requireCrmAccess, AcademyController.adminSaveCourse);
  apiRouter.put("/admin/courses/:id", requireCrmAccess, AcademyController.adminSaveCourse);
  apiRouter.delete("/admin/courses/:id", requireCrmAccess, AcademyController.adminDeleteCourse);
  apiRouter.post("/admin/courses/cohort", requireCrmAccess, AcademyController.adminSaveCohortConfig);

  // Unified Site CMS, Media Vault & Pro Catalyst Alert Subscriptions
  apiRouter.get("/public/site-config", SiteControlController.getPublicSiteConfig);
  apiRouter.get("/public/trustpilot", SiteControlController.getPublicTrustpilot);
  apiRouter.post("/admin/trustpilot/sync", requireCrmAccess, SiteControlController.syncAdminTrustpilot);
  apiRouter.get("/seo/llms.txt", SeoController.getLlmsTxt);
  apiRouter.get("/seo/llms-full.txt", SeoController.getLlmsTxt);
  apiRouter.get("/seo/news-sitemap.xml", SeoController.getNewsSitemapXml);
  apiRouter.get("/seo/sitemap.xml", SeoController.getSitemapXml);
  apiRouter.get("/seo/sitemap_index.xml", SeoController.getSitemapXml);
  apiRouter.get("/seo/sitemap-index.xml", SeoController.getSitemapXml);
  apiRouter.get("/seo/rss.xml", SeoController.getRssXml);
  apiRouter.get("/rss.xml", SeoController.getRssXml);
  apiRouter.get("/feed.xml", SeoController.getRssXml);
  apiRouter.get("/seo/render", SeoController.renderPageHtml);
  apiRouter.get("/search", SeoController.searchSite);
  apiRouter.post("/admin/seo/ping-indexnow", requireCrmAccess, SeoController.adminPingIndexNow);
  apiRouter.get("/admin/site-config", requireCrmAccess, SiteControlController.getAdminSiteConfig);
  apiRouter.put("/admin/site-config", requireCrmAccess, SiteControlController.saveAdminSiteConfig);
  apiRouter.get("/admin/media", requireCrmAccess, SiteControlController.listMediaAssets);
  apiRouter.post("/admin/media", requireCrmAccess, SiteControlController.uploadMediaAsset);
  apiRouter.delete("/admin/media/:id", requireCrmAccess, SiteControlController.deleteMediaAsset);
  apiRouter.get("/media/:id", SiteControlController.serveMediaAsset);
  apiRouter.get("/journal/alert-preferences", SiteControlController.getAlertPreferences);
  apiRouter.post("/journal/alert-preferences", sensitiveLimiter, SiteControlController.saveAlertPreferences);
  apiRouter.get("/admin/pro-alerts", requireCrmAccess, SiteControlController.adminListProAlerts);

  // IFXTrades Community Chat & Forum Threads
  apiRouter.get("/community/messages", CommunityController.getMessages);
  apiRouter.post("/community/messages", authenticate, CommunityController.postMessage);
  apiRouter.get("/community/threads", CommunityController.getThreads);
  apiRouter.post("/community/threads", authenticate, CommunityController.createThread);
  apiRouter.post("/community/threads/:id/upvote", CommunityController.upvoteThread);

  // Telegram, WhatsApp & LinkedIn Live Human-Brain Broadcaster
  apiRouter.get("/broadcast/status", BroadcastController.getStatus);
  apiRouter.get("/broadcast/preview", BroadcastController.getPreview);
  apiRouter.get("/broadcast/history", BroadcastController.getHistory);
  apiRouter.post("/broadcast/dispatch", BroadcastController.dispatch);
  apiRouter.post("/broadcast/generate-ai-brief", BroadcastController.generateAiBrief);
  apiRouter.get("/broadcast/telegram-team", BroadcastController.getTeamHistory);
  apiRouter.post("/broadcast/telegram-team", BroadcastController.dispatchTeamUpdate);
  apiRouter.post("/broadcast/telegram-pin-welcome", BroadcastController.pinWelcomeGuide);
  apiRouter.post("/broadcast/telegram-config", BroadcastController.saveTelegramConfig);
  apiRouter.post("/broadcast/whatsapp-config", BroadcastController.saveWhatsAppConfig);
  apiRouter.post("/broadcast/whatsapp-pair", BroadcastController.pairWhatsAppBridge);
  apiRouter.get("/broadcast/whatsapp-groups", BroadcastController.listWhatsAppGroups);
  apiRouter.get("/broadcast/promos", BroadcastController.listPromos);
  apiRouter.post("/broadcast/promos", BroadcastController.createPromo);
  apiRouter.delete("/broadcast/promos/:id", BroadcastController.deletePromo);
  apiRouter.get("/broadcast/linkedin/company", BroadcastController.getLinkedInCompanyManager);
  apiRouter.post("/broadcast/linkedin/company", BroadcastController.saveLinkedInCompanyManager);
  apiRouter.post("/broadcast/linkedin/generate", BroadcastController.generateLinkedInDraft);
  apiRouter.post("/broadcast/linkedin/publish", BroadcastController.publishLinkedInPost);
  apiRouter.get("/broadcast/daily-report", BroadcastController.getDailyReport);
  apiRouter.get("/cron/live-broadcaster", CronController.liveBroadcaster);
  apiRouter.post("/cron/live-broadcaster", CronController.liveBroadcaster);
  apiRouter.get("/cron/sync-news-media", CronController.syncNewsMedia);
  apiRouter.post("/cron/sync-news-media", CronController.syncNewsMedia);
  apiRouter.get("/cron/sync-calendar", CronController.syncCalendar);
  apiRouter.post("/cron/sync-calendar", CronController.syncCalendar);
  apiRouter.get("/cron/crm-sla-digest", CronController.crmSlaDigest);
  apiRouter.post("/cron/crm-sla-digest", CronController.crmSlaDigest);
  apiRouter.get("/cron/crm-escalation", CronController.crmEscalation);
  apiRouter.post("/cron/crm-escalation", CronController.crmEscalation);
  apiRouter.get("/cron/generate-seo-news", CronController.generateSeoNewsBriefs);
  apiRouter.post("/cron/generate-seo-news", CronController.generateSeoNewsBriefs);
  apiRouter.get("/cron/health-status", CronController.getHealthStatus);
  apiRouter.get("/n8n/bridge", CronController.n8nPullBridge);
  apiRouter.post("/n8n/bridge", CronController.n8nPushBridge);

  // Infrastructure Fulfillment & Financial Settlements
  apiRouter.post("/tradebook/analyze", JournalSyncController.analyzeBatch);

  // Custom Trading Algorithm Development v1 — Canonical Intake & CRM Control Plane
  apiRouter.post("/project-enquiries", sensitiveLimiter, CustomAlgoProjectController.submitEnquiry);
  apiRouter.post("/custom-orders", sensitiveLimiter, CustomAlgoProjectController.submitEnquiry);
  apiRouter.post("/custom-request", sensitiveLimiter, CustomAlgoProjectController.submitEnquiry);
  apiRouter.get("/crm/algo-projects", allowAdminOrAuth, CustomAlgoProjectController.listProjects);
  apiRouter.get("/crm/algo-projects/staff-users", allowAdminOrAuth, CustomAlgoProjectController.getStaffUsers);
  apiRouter.get("/crm/algo-projects/:id", allowAdminOrAuth, CustomAlgoProjectController.getProjectById);
  apiRouter.patch("/crm/algo-projects/:id", allowAdminOrAuth, CustomAlgoProjectController.updateProject);
  apiRouter.post("/crm/algo-projects/:id/activities", allowAdminOrAuth, CustomAlgoProjectController.addActivity);
  apiRouter.post("/ai/strategy-draft", sensitiveLimiter, authenticate, draftStrategy);
  apiRouter.get("/v1/research/capabilities", authenticate, ResearchCapabilitiesController.getCapabilities);
  apiRouter.post("/ai/advisor", sensitiveLimiter, RequestController.askAiAdvisor);

  // Non-Custodial Crypto Settlement, NOWPayments IPN, OG Cards & Broker Ad Slots
  apiRouter.get("/payments/crypto-config", PaymentController.getCryptoConfig);
  apiRouter.get("/payments/dodo/config", PaymentController.getDodoConfig);
  apiRouter.post("/payments/dodo/checkout", sensitiveLimiter, PaymentController.createDodoCheckout);
  apiRouter.post("/payments/dodo/webhook", PaymentController.handleDodoWebhook);
  apiRouter.get("/admin/payments/dodo", requireCrmAccess, PaymentController.adminGetDodoState);
  apiRouter.post("/admin/payments/dodo", requireCrmAccess, PaymentController.adminSaveDodoConfig);
  apiRouter.post("/payments/nowpayments/create", sensitiveLimiter, PaymentController.createNowPaymentsInvoice);
  apiRouter.post("/payments/nowpayments/ipn", PaymentController.handleNowPaymentsIpn);
  apiRouter.post("/payments/verify-crypto", sensitiveLimiter, PaymentController.verifyCryptoTx);
  apiRouter.get("/payments/entitlement", PaymentController.getEntitlement);
  apiRouter.get("/og/blog", OgImageController.getBlogOgImage);
apiRouter.get("/og/trade", OgImageController.getTradeCardOgImage);
  apiRouter.get("/ads/slots", SponsorSlotController.getSlots);
  apiRouter.post("/ads/telemetry", SponsorSlotController.recordTelemetry);
  apiRouter.get("/ads/telemetry/summary", SponsorSlotController.getTelemetrySummary);

  // Team Seats, RSS Feeds, AI Waterfall / Colab, NotebookLM & n8n Ops Hub
  apiRouter.get("/admin/ops/overview-hub", AdminAiOpsController.getOpsOverview);
  apiRouter.post("/admin/ops/ai-config", AdminAiOpsController.saveCustomAiConfig);
  apiRouter.post("/admin/ops/token-governor", AdminAiOpsController.manageTokenGovernor);
  apiRouter.post("/admin/ops/rss-sources", AdminAiOpsController.addRssSource);
  apiRouter.delete("/admin/ops/rss-sources/:id", AdminAiOpsController.deleteRssSource);
  apiRouter.post("/admin/ops/run-16-desk-pipeline", AdminAiOpsController.run16DeskPipeline);
  apiRouter.post("/admin/ops/team-seats", AdminAiOpsController.upsertStaffSeat);
  apiRouter.delete("/admin/ops/team-seats/:id", AdminAiOpsController.deleteStaffSeat);
  apiRouter.get("/admin/ops/notebooklm-pack", AdminAiOpsController.exportNotebookLmPack);
  apiRouter.post("/admin/ops/notebooklm-import", AdminAiOpsController.importNotebookLmDraft);
  apiRouter.post("/admin/ops/auto-image", AdminAiOpsController.generateImagePreview);
  apiRouter.post("/admin/ops/webhook-ping", AdminAiOpsController.pingWebhook);
  apiRouter.get("/admin/ops/n8n/:filename", AdminAiOpsController.downloadN8nWorkflow);
  apiRouter.post("/admin/ops/media/upload", AdminAiOpsController.uploadMedia);
  apiRouter.get("/admin/ops/media/unsplash", AdminAiOpsController.searchUnsplash);
  apiRouter.get("/admin/ops/blogs", AdminAiOpsController.listAdminBlogs);
  apiRouter.post("/admin/ops/blogs", AdminAiOpsController.saveAdminBlog);
  apiRouter.delete("/admin/ops/blogs/:id", AdminAiOpsController.deleteAdminBlog);
  apiRouter.get("/admin/ops/sponsor-deals", SponsorSlotController.adminListDeals);
  apiRouter.post("/admin/ops/sponsor-deals", SponsorSlotController.adminUpsertDeal);
  apiRouter.patch("/admin/ops/sponsor-deals/:id", SponsorSlotController.adminUpsertDeal);
  apiRouter.patch("/admin/ops/sponsor-deals/:id/toggle", SponsorSlotController.adminToggleDeal);
  apiRouter.delete("/admin/ops/sponsor-deals/:id", SponsorSlotController.adminDeleteDeal);
  apiRouter.get("/admin/ops/webinars", WebinarController.adminListWebinars);
  apiRouter.post("/admin/ops/webinars", WebinarController.adminSaveWebinar);
  apiRouter.patch("/admin/ops/webinars/:id", WebinarController.adminSaveWebinar);
  apiRouter.delete("/admin/ops/webinars/:id", WebinarController.adminDeleteWebinar);
  apiRouter.get("/admin/ops/webinars/:id/registrations", WebinarController.adminListRegistrations);
  apiRouter.post("/admin/ops/webinars/:id/notify", WebinarController.adminNotifyRegistrants);

  // Administrative Command
  apiRouter.get("/admin/stats", authenticate, AdminController.getDashboardStats);
  apiRouter.get("/admin/agents", authenticate, AdminController.getAgents);
  apiRouter.post("/admin/licenses", authenticate, AdminController.createLicense);
  apiRouter.post("/admin/content", authenticate, AdminController.createContent);

  // iFXTrades OS — Operations Command Center & Human Approval Gate (Phase 9)
  apiRouter.get("/ops/overview", authenticate, OperationsController.getOverview);
  apiRouter.get("/ops/sources", authenticate, OperationsController.getSources);
  apiRouter.get("/ops/events", authenticate, OperationsController.getEvents);
  apiRouter.get("/ops/events/:id/lineage", authenticate, OperationsController.getEventLineage);
  apiRouter.get("/ops/distribution", authenticate, OperationsController.getDistribution);
  apiRouter.get("/ops/approvals", authenticate, OperationsController.getApprovals);
  apiRouter.post("/ops/approvals/:id/review", authenticate, OperationsController.reviewApproval);
  apiRouter.get("/ops/cost", authenticate, OperationsController.getCost);
  apiRouter.get("/ops/health", authenticate, OperationsController.getHealth);
  apiRouter.get("/ops/alerts", authenticate, OperationsController.getAlerts);
  apiRouter.post("/ops/alerts/:id/ack", authenticate, OperationsController.acknowledgeAlert);
  apiRouter.get("/ops/audit", authenticate, OperationsController.getAudit);
  apiRouter.post("/ops/emergency/kill-switch", authenticate, OperationsController.setKillSwitch);
  apiRouter.post("/ops/pipeline/trigger", authenticate, OperationsController.triggerPipeline);

  // IFXTrades Business OS — CRM & Pipeline Control Plane
  apiRouter.get("/crm/contacts", authenticate, CrmController.getContacts);
  apiRouter.post("/crm/contacts", authenticate, CrmController.createContact);
  apiRouter.get("/crm/contacts/:id", authenticate, CrmController.getContactById);
  apiRouter.patch("/crm/contacts/:id", authenticate, CrmController.updateContact);
  apiRouter.delete("/crm/contacts/:id", authenticate, CrmController.deleteContact);
  apiRouter.post("/crm/contacts/:id/convert", authenticate, CrmController.convertContactToDeal);
  apiRouter.get("/crm/deals", authenticate, CrmController.getDeals);
  apiRouter.post("/crm/deals", authenticate, CrmController.createDeal);
  apiRouter.get("/crm/deals/register", authenticate, CrmController.getDealsRegister);
  apiRouter.get("/crm/followups", authenticate, CrmController.getFollowUps);
  apiRouter.post("/crm/followups", authenticate, CrmController.createFollowUp);
  apiRouter.patch("/crm/followups/:id", authenticate, CrmController.updateFollowUp);
  apiRouter.delete("/crm/followups/:id", authenticate, CrmController.deleteFollowUp);
  apiRouter.get("/crm/deals/:id", authenticate, CrmController.getDealById);
  apiRouter.patch("/crm/deals/:id", authenticate, CrmController.updateDeal);
  apiRouter.delete("/crm/deals/:id", authenticate, CrmController.deleteDeal);
  apiRouter.get("/crm/activities", authenticate, CrmController.getActivities);
  apiRouter.post("/crm/activities", authenticate, CrmController.createActivity);
  apiRouter.get("/crm/metrics", authenticate, CrmController.getMetrics);
  apiRouter.post("/crm/events/dispatch", authenticate, CrmController.dispatchManualEvent);
  apiRouter.get("/crm/kanban", requireCrmPermission("leads"), CrmOffloadController.getKanbanBoard);
  apiRouter.post("/crm/kanban/deals", requireCrmPermission("sponsors"), CrmOffloadController.createSponsorDeal);
  apiRouter.patch("/crm/kanban/deals/:id", requireCrmPermission("sponsors"), CrmOffloadController.updateSponsorDealStage);
  apiRouter.patch("/crm/kanban/leads/:id", requireCrmPermission("leads"), CrmOffloadController.updateRetailLeadStage);

  // Broker-Sponsored Webinars & Newsletter Capture (Public with CRM Attribution)
  apiRouter.post("/webinars/:id/register", WebinarController.registerWebinar);
  apiRouter.post("/webinars/:id/questions", WebinarController.submitQuestion);
  apiRouter.post("/newsletter/subscribe", NewsletterController.subscribe);

  // CRM Public Identity Capture & Promotions
  // Identify is a CRM write, not public capture. Anonymous visitors use /api/v2/intake.
  apiRouter.post("/crm/identify", requireCrmPermission("leads"), CrmController.identifyContact);
  apiRouter.get("/promotions/active", PromotionsController.getActivePromotions);
  apiRouter.post("/promotions/:id/click", PromotionsController.recordClick);
  apiRouter.post("/crm/promotions", requireCrmPermission("sponsors"), PromotionsController.createPromotion);
  apiRouter.patch("/crm/promotions/:id", requireCrmPermission("sponsors"), PromotionsController.updatePromotion);
  apiRouter.delete("/crm/promotions/:id", requireCrmPermission("sponsors"), PromotionsController.deletePromotion);

  // --- LOCAL SUPABASE PROXY & HIGH-FREQUENCY CACHE ---
  // ── /go/:slug — Smart Campaign Attribution Redirect ──────────────────────
  app.get("/go/:slug", async (req, res) => {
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
      // Increment click counter in background (non-blocking)
      void (async () => {
        try {
          const { getOffloadClient, isTursoConfigured } = await import("./src/lib/db/client");
          if (isTursoConfigured()) {
            const client = getOffloadClient();
            if (client) {
              await client.execute({
                sql: `UPDATE crm_campaigns_offload SET clicks = clicks + 1 WHERE slug = ?`,
                args: [slug],
              });
              return;
            }
          }
          const { error: rpcErr } = await supabaseAdmin.rpc("increment_campaign_clicks" as never, { p_slug: slug } as never);
          if (rpcErr) {
            const { data } = await supabaseAdmin
              .from("campaigns")
              .select("id, clicks")
              .eq("slug", slug)
              .maybeSingle();
            if (data) {
              await supabaseAdmin.from("campaigns").update({ clicks: (data.clicks || 0) + 1 }).eq("id", data.id);
            }
          }
        } catch {
          // non-blocking analytics update
        }
      })();

      // Fetch destination from Turso primary first, then Supabase
      let destination = "/academy";
      const { getOffloadClient, isTursoConfigured } = await import("./src/lib/db/client");
      let resolvedFromTurso = false;
      if (isTursoConfigured()) {
        try {
          const client = getOffloadClient();
          if (client) {
            const rs = await client.execute({
              sql: `SELECT destination_path FROM crm_campaigns_offload WHERE slug = ? LIMIT 1`,
              args: [slug],
            });
            const rowDest = rs.rows?.[0]?.destination_path;
            if (typeof rowDest === "string" && rowDest.trim()) {
              destination = rowDest.trim();
              resolvedFromTurso = true;
            }
          }
        } catch {
          // fall through
        }
      }
      if (!resolvedFromTurso && process.env.TURSO_PRIMARY !== "true") {
        const { data } = await supabaseAdmin
          .from("campaigns")
          .select("destination_path, is_active")
          .eq("slug", slug)
          .maybeSingle();
        if (data?.destination_path) destination = String(data.destination_path);
      }
      const qs = new URLSearchParams();
      if (ref) qs.set("ref", String(ref));
      if (channel) qs.set("channel", String(channel));
      if (sponsor) qs.set("sponsor", String(sponsor));
      qs.set("campaign", slug);
      res.redirect(302, `${destination}?${qs.toString()}`);
    } catch {
      res.redirect(302, "/academy");
    }
  });

  // --- LOCAL SUPABASE PROXY & HIGH-FREQUENCY CACHE ---
  app.all("/supabase-proxy/*", async (req, res) => {
    try {
      const targetUrl = config.supabaseUrl;
      if (!targetUrl || targetUrl.includes("placeholder")) {
        return res.status(503).json({ success: false, data: null, error: "Supabase URL is not configured in local environment.", meta: {} });
      }

      const pathString = req.originalUrl.replace(/^\/supabase-proxy/, "");
      let decodedPath = pathString;
      try {
        decodedPath = decodeURIComponent(pathString);
      } catch {
        return res.status(400).json({ success: false, data: null, error: "Malformed proxy path.", meta: {} });
      }
      const allowedPrefixes = ["/auth/v1/", "/rest/v1/", "/storage/v1/object/public/"];
      if (
        decodedPath.includes("..") ||
        decodedPath.includes("\\") ||
        !allowedPrefixes.some((prefix) => pathString.startsWith(prefix))
      ) {
        return res.status(403).json({ success: false, data: null, error: "Forbidden proxy path", meta: {} });
      }

      const destination = `${targetUrl.replace(/\/+$/, "")}${pathString}`;

      // High-Frequency Redis Cache ONLY for unauthenticated public storage GETs (never cache auth/user responses)
      const isGetRequest = req.method === "GET" || req.method === "HEAD";
      const hasCallerAuth = Boolean(req.headers.authorization || req.headers.cookie);
      const isCacheablePublicGet =
        isGetRequest && !hasCallerAuth && pathString.startsWith("/storage/v1/object/public/");
      const cacheKey = `proxy_cache:public:${destination}`;

      if (isCacheablePublicGet) {
        const cachedData = await RedisService.get<string>(cacheKey);
        if (cachedData) {
          res.set("X-Proxy-Cache", "HIT");
          res.set("Content-Type", "application/json");
          return res.status(200).send(cachedData);
        }
      }

      const headers = { ...req.headers } as any;
      delete headers.host;
      delete headers.connection;

      const fetchOptions: any = {
        method: req.method,
        headers,
      };

      if (!isGetRequest && req.body && Object.keys(req.body).length > 0) {
        fetchOptions.body = JSON.stringify(req.body);
      }

      const response = await fetch(destination, fetchOptions);
      const data = await response.text();

      if (isCacheablePublicGet && response.ok) {
        await RedisService.set(cacheKey, data, 15);
      }

      response.headers.forEach((value, key) => {
        res.setHeader(key, value);
      });

      res.set("X-Proxy-Cache", "MISS");
      res.status(response.status).send(data);
    } catch (error: any) {
      logger.error(`[Local Supabase Proxy Error]: ${error.message}`);
      res.status(503).json({ success: false, data: null, error: `Supabase proxy failed: ${error.message}`, meta: {} });
    }
  });

  app.get("/llms.txt", SeoController.getLlmsTxt);
  app.get("/llms-full.txt", SeoController.getLlmsTxt);
  app.get("/news-sitemap.xml", SeoController.getNewsSitemapXml);
  app.get("/sitemap.xml", SeoController.getSitemapXml);
  app.get("/sitemap_index.xml", SeoController.getSitemapXml);
  app.get("/sitemap-index.xml", SeoController.getSitemapXml);
  app.get("/rss.xml", SeoController.getRssXml);
  app.get("/feed.xml", SeoController.getRssXml);
  app.get("/news-rss.xml", SeoController.getRssXml);

  app.all("/sb/*", handleSupabaseProxy);
app.use("/api", apiRouter);
  app.use(errorHandler);


  // --- FRONTEND INTEGRATION ---
  if (config.isProduction) {
    // When bundled, __dirname is already <project>/dist; when running source, it is <project>.
    const distPath = path.basename(__dirname) === "dist" ? __dirname : path.join(__dirname, "dist");
    const hasStaticClient = fs.existsSync(path.join(distPath, "index.html"));
    if (hasStaticClient) {
      app.use(express.static(distPath, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(".html")) {
            res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
          } else if (filePath.match(/\.(js|css|woff2?|png|jpg|jpeg|gif|svg|webp)$/)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        }
      }));
      app.get("/assets/*", (_req, res) => {
        res.status(404).type("text/plain").send("Asset not found");
      });
      app.get("*", (req, res) => {
        void SeoController.renderPageHtml(req, res);
      });
    } else {
      // Dedicated API Origin mode on Render (frontend served from Cloudflare Pages)
      app.get("/", (_req, res) => {
        res.status(200).json({
          success: true,
          status: "ok",
          service: "IFXTrades API Origin",
          frontend: "https://www.ifxtrades.com",
        });
      });
      app.get("*", (_req, res) => {
        res.redirect(302, "https://www.ifxtrades.com");
      });
    }
  } else {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
    app.get(["/manifest.json", "/site.webmanifest"], (_req, res) => {
      res.setHeader("Cache-Control", "no-store, max-age=0");
      res.status(410).json({ gone: true });
    });

    app.use("*", async (req, res, next) => {
      try {
        const indexPath = path.join(__dirname, "index.html");
        let html = fs.readFileSync(indexPath, 'utf8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        html = injectMetaTags(html, req.originalUrl);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) { next(e); }
    });
  }

  const httpServer = app.listen(config.port, "0.0.0.0", () => {
    logger.info(`[IFX SOVEREIGN NODE]: OPERATIONAL ON PORT ${config.port}`);
    if (config.isProduction) {
      setTimeout(() => {
        void import("./server-api/services/freeNewsWireService")
          .then((m) => m.refreshFreeNewsWire(false))
          .catch(() => {});
      }, 15_000).unref();

      if (process.env.LINKEDIN_ACCESS_TOKEN && process.env.IFX_GLOBAL_KILL_SWITCH !== "true" && process.env.BROADCAST_KILL_SWITCH !== "true") {
        setTimeout(() => {
          void import("./server-api/services/linkedinPublisher")
            .then(m => m.inspectCompanyConnection())
            .catch(()=>console.warn("[IFX-LINKEDIN] lookup unavailable"));
        }, 8000).unref();
      }
      if ((process.env.TELEGRAM_BOT_TOKEN || process.env.LINKEDIN_ACCESS_TOKEN) && process.env.BROADCAST_AUTO_LIVE !== "false") {
        setTimeout(() => {
          void BroadcastController.runAutonomousSchedulerTick();
        }, 60_000).unref();
        setInterval(() => {
          void BroadcastController.runAutonomousSchedulerTick();
        }, 45 * 60 * 1000).unref();
      }
    }
  });

  const gracefulShutdown = (signal: string) => {
    logger.info(`[IFX SOVEREIGN NODE]: Received ${signal}, draining connections...`);
    httpServer.close(() => {
      logger.info("[IFX SOVEREIGN NODE]: HTTP server drained cleanly.");
      process.exit(0);
    });
    setTimeout(() => {
      logger.warn("[IFX SOVEREIGN NODE]: Forced exit after shutdown drain window.");
      process.exit(0);
    }, 10000).unref();
  };
  process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.once("SIGINT", () => gracefulShutdown("SIGINT"));
}

startServer().catch(err => {
  console.error("[CRITICAL SHUTDOWN]:", err);
  process.exit(1);
});
