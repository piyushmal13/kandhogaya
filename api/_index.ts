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
import jwt from "jsonwebtoken";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { ContentController } from "../server-api/controllers/ContentController";
import { IntelligenceController } from "../server-api/controllers/IntelligenceController";
import { MacroNewsController } from "../server-api/controllers/MacroNewsController";
import { OperationsController } from "../server-api/controllers/OperationsController";
import { AdminController } from "../server-api/controllers/AdminController";
import { PaymentController } from "../server-api/controllers/PaymentController";
import { authenticate as authenticateServerUser } from "../server-api/middleware/auth";
import { CrmController } from "../server-api/controllers/CrmController";
import { CommunityController } from "../server-api/controllers/CommunityController";
import { WebinarController } from "../server-api/controllers/WebinarController";
import { PromotionsController } from "../server-api/controllers/PromotionsController";
import { JournalSyncController } from "../server-api/controllers/JournalSyncController";
import { StrategyBacktestController } from "../server-api/controllers/StrategyBacktestController";
import { SubscriptionController } from "../server-api/controllers/SubscriptionController";
import { BroadcastController } from "../server-api/controllers/BroadcastController";
import { CustomAlgoProjectController } from "../server-api/controllers/CustomAlgoProjectController";
import { OgImageController } from "../server-api/controllers/OgImageController";
import { SponsorSlotController } from "../server-api/controllers/SponsorSlotController";
import { CrmOffloadController } from "../server-api/controllers/CrmOffloadController";
import { AdminAiOpsController } from "../server-api/controllers/AdminAiOpsController";
import { CronController } from "../server-api/controllers/CronController";
import { SiteControlController } from "../server-api/controllers/SiteControlController";
import { SeoController } from "../server-api/controllers/SeoController";
import { attachCrmPrincipal, requireCrmAccess, getCrmSession } from "../server-api/utils/crmAccess";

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
  getEnv("SUPABASE_ANON_KEY") ||
  getEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ||
  getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ||
  "placeholder";
const getSupabaseServiceKey = (): string | undefined =>
  getEnv("SUPABASE_SERVICE_ROLE_KEY") ||
  getEnv("SUPABASE_SERVICE_KEY") ||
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
    global: { headers: { Authorization: `Bearer ${token}` } },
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
app.use(express.json({ limit: "12mb" }));

// ── Authentication Middleware ────────────────────────────────────────────────
const authenticate = async (req: any, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ success: false, error: "Unauthorized: Missing Token" });
  try {
    const authClient = createAuthedSupabaseClient(token);
    const { data: { user }, error } = await authClient.auth.getUser(token);
    if (error || !user) throw error;

    req.supabase = authClient;
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ success: false, error: "Invalid or expired token" });
  }
};

/** Admin Clearance Guard (Owner email, Active CRM Team Seat, or x-admin-key) */
const requireAdminKey = requireCrmAccess;

app.use(["/api/admin", "/api/crm"], attachCrmPrincipal);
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

// Image proxy — streams external news/webinar images through Vercel to bypass hotlink blocks
app.get("/api/img-proxy", async (req: Request, res: Response) => {
  try {
    const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
    if (!rawUrl || !/^https:\/\//i.test(rawUrl)) {
      res.status(400).json({ error: "Invalid or missing url parameter" });
      return;
    }
    const ALLOWED_HOSTS = [
      "content-media.investing.com", "trkd-images.reuters.com", "images.mktw.net",
      "static2.finnhub.io", "i.imgur.com", "res.cloudinary.com",
      "images.unsplash.com", "plus.unsplash.com",
    ];
    let hostname = "";
    try { hostname = new URL(rawUrl).hostname.toLowerCase(); } catch { /* ignore */ }
    if (!ALLOWED_HOSTS.some((h) => hostname === h || hostname.endsWith(`.${h}`))) {
      res.status(403).json({ error: "Host not in allowlist" });
      return;
    }
    const upstream = await fetch(rawUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; IFXTradesBot/1.0; +https://www.ifxtrades.com)",
        "Accept": "image/*",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!upstream.ok) {
      res.status(upstream.status).end();
      return;
    }
    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=86400, stale-while-revalidate=3600");
    res.setHeader("Access-Control-Allow-Origin", "*");
    const ab = await upstream.arrayBuffer();
    res.end(Buffer.from(ab));
  } catch {
    res.status(502).end();
  }
});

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
app.post("/api/intelligence/explain-event", IntelligenceController.explainEvent);

app.post("/api/audit-strategy", async (req: Request, res: Response) => {
  try {
    const { code, strategyType = "mql5", targetAccount = "prop_firm" } = req.body;

    if (!code || typeof code !== "string" || code.trim().length < 10) {
      return res.status(400).json({
        success: false,
        error: "Invalid strategy code. Please provide valid MQL5, Pine Script, or Python source code."
      });
    }

    const groqApiKey = getEnv("GROQ_API_KEY");

    // 1. Groq AI Audit if API key available
    if (groqApiKey) {
      try {
        const groqPrompt = `You are a Quantitative Risk Architect and Institutional Systems Auditor at IFXTrades.
Audit the following algorithmic trading code for prop firm survival (<4.5% max drawdown), spread/slippage fragility, and news risk.

CODE LANGUAGE: ${strategyType}
TARGET ACCOUNT TYPE: ${targetAccount}

SOURCE CODE:
\`\`\`
${code.slice(0, 4000)}
\`\`\`

Respond ONLY with valid, raw JSON matching this TypeScript shape (no markdown, no preamble):
{
  "success": true,
  "modelUsed": "Groq Llama-3.3-70B Institutional Risk Engine",
  "scorecard": {
    "propFirmSurvivalScore": number,
    "isPropFirmSafe": boolean,
    "spreadSlippageSensitivity": "LOW" | "MODERATE" | "HIGH" | "CRITICAL",
    "newsSpikeExposure": "MINIMAL" | "GUARDED" | "MODERATE" | "SEVERE",
    "estimatedMaxDrawdown": string,
    "detectedType": string
  },
  "vulnerabilities": [{ "severity": "CRITICAL"|"WARNING"|"NOTICE", "title": string, "description": string }],
  "institutionalFixes": [{ "title": string, "recommendation": string, "codeSnippet": string }],
  "executiveSummary": string
}`;

        const aiResponse = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${groqApiKey}`
          },
          body: JSON.stringify({
            model: "llama-3.3-70b-versatile",
            messages: [
              { role: "system", content: "You are an automated institutional quantitative risk auditor. Always output pure, strict JSON." },
              { role: "user", content: groqPrompt }
            ],
            temperature: 0.1,
            max_tokens: 1500
          })
        });

        if (aiResponse.ok) {
          const aiJson: any = await aiResponse.json();
          const content = aiJson?.choices?.[0]?.message?.content;
          if (content) {
            const cleanJson = content.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
            const parsed = JSON.parse(cleanJson);
            return res.json(parsed);
          }
        }
      } catch (groqErr) {
        console.warn("[StrategyAuditor] Groq API call failed, falling back to Google Gemini / deterministic engine");
      }
    }

    // 2. Google AI Studio (Gemini 2.5 Flash - 100% Free Frontier Model)
    const geminiApiKey = getEnv("GEMINI_API_KEY") || getEnv("GOOGLE_AI_KEY") || getEnv("VITE_GEMINI_API_KEY");
    if (geminiApiKey) {
      try {
        const geminiPrompt = `You are a Quantitative Risk Architect and Institutional Systems Auditor at IFXTrades.
Audit the following algorithmic trading code for prop firm survival (<4.5% max drawdown), spread/slippage fragility, and news risk.

CODE LANGUAGE: ${strategyType}
TARGET ACCOUNT TYPE: ${targetAccount}

SOURCE CODE:
\`\`\`
${code.slice(0, 4000)}
\`\`\`

Respond ONLY with valid, raw JSON matching this TypeScript shape (no markdown, no preamble):
{
  "success": true,
  "modelUsed": "Google Gemini 2.5 Flash Quantitative Risk Engine",
  "scorecard": {
    "propFirmSurvivalScore": number,
    "isPropFirmSafe": boolean,
    "spreadSlippageSensitivity": "LOW" | "MODERATE" | "HIGH" | "CRITICAL",
    "newsSpikeExposure": "MINIMAL" | "GUARDED" | "MODERATE" | "SEVERE",
    "estimatedMaxDrawdown": string,
    "detectedType": string
  },
  "vulnerabilities": [{ "severity": "CRITICAL"|"WARNING"|"NOTICE", "title": string, "description": string }],
  "institutionalFixes": [{ "title": string, "recommendation": string, "codeSnippet": string }],
  "executiveSummary": string
}`;

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: geminiPrompt }] }],
              generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 1500,
                responseMimeType: "application/json"
              }
            })
          }
        );

        if (geminiRes.ok) {
          const geminiData: any = await geminiRes.json();
          const raw = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (raw) {
            const cleanJson = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
            const parsed = JSON.parse(cleanJson);
            return res.json({
              ...parsed,
              modelUsed: parsed.modelUsed || "Google Gemini 2.5 Flash Free Tier"
            });
          }
        }
      } catch (geminiErr) {
        console.warn("[StrategyAuditor] Gemini API call failed, falling back to deterministic static engine");
      }
    }

    // 3. Deterministic Institutional Static Analysis Engine
    const lower = code.toLowerCase();
    const vulnerabilities: any[] = [];
    const fixes: any[] = [];
    let score = 92;

    const hasMartingale = lower.includes("martingale") || lower.includes("multiplier") || lower.includes("* 2") || lower.includes("grid_step");
    const hasMissingStopLoss = (strategyType === "mql5" && (lower.includes("sl = 0") || lower.includes("stoploss = 0") || !lower.includes("stoploss"))) ||
      (strategyType === "pinescript" && !lower.includes("stop") && !lower.includes("loss"));
    const hasNewsFilter = lower.includes("news") || lower.includes("calendar") || lower.includes("nfp") || lower.includes("cpi");
    const hasSlippageCheck = lower.includes("slippage") || lower.includes("deviation") || lower.includes("spread");

    if (hasMartingale) {
      score -= 38;
      vulnerabilities.push({
        severity: "CRITICAL",
        title: "Exponential Martingale / Uncapped Grid Mechanism Detected",
        description: "The algorithm scales trade sizing upward following adverse market movements. Equity drawdown will exceed prop firm 4.5% daily loss limits."
      });
      fixes.push({
        title: "Replace Position Multipliers with Constant Fractional Volatility Sizing",
        recommendation: "Compute lot size dynamically based on 14-period Average True Range (ATR) risking strictly 0.25% - 0.50% of equity.",
        codeSnippet: "double riskAmount = AccountInfoDouble(ACCOUNT_BALANCE) * 0.005;\ndouble atrValue = iATR(_Symbol, _Period, 14, 0);\ndouble lotSize = MathMin(MaxLot, NormalizeDouble(riskAmount / (atrValue * 100000), 2));"
      });
    }

    if (hasMissingStopLoss) {
      score -= 28;
      vulnerabilities.push({
        severity: "CRITICAL",
        title: "Absence of Hard Terminal StopLoss",
        description: "Orders are submitted without guaranteed hard stop-loss prices at execution time, risking total account liquidation."
      });
      fixes.push({
        title: "Enforce Immediate StopLoss at OrderSend Ticket Creation",
        recommendation: "Never rely purely on software loops; submit stop-loss directly to broker matching engine on initial order fill.",
        codeSnippet: "request.action = TRADE_ACTION_DEAL;\nrequest.sl = NormalizeDouble(price - (atr * 1.5), _Digits);"
      });
    }

    if (!hasNewsFilter) {
      score -= 14;
      vulnerabilities.push({
        severity: "WARNING",
        title: "No Automated Macro News Volatility Shield",
        description: "The strategy does not pause during US NFP, CPI, or FOMC announcements, exposing positions to 30x spread widening."
      });
      fixes.push({
        title: "Implement High-Impact News Pause Gate",
        recommendation: "Disable execution 15 minutes before and 30 minutes after tier-1 macroeconomic releases.",
        codeSnippet: "if (IsMacroReleasePending(15)) { return; }"
      });
    }

    score = Math.max(15, Math.min(score, 98));
    const isPropFirmSafe = score >= 75 && !hasMartingale && !hasMissingStopLoss;

    res.json({
      success: true,
      modelUsed: "IFXTrades Deterministic Quantitative Static Engine v2.0",
      scorecard: {
        propFirmSurvivalScore: score,
        isPropFirmSafe,
        spreadSlippageSensitivity: hasSlippageCheck ? "LOW" : "HIGH",
        newsSpikeExposure: hasNewsFilter ? "GUARDED" : "SEVERE",
        estimatedMaxDrawdown: hasMartingale ? "> 24.5% (High Risk)" : hasMissingStopLoss ? "> 18.0%" : "< 3.9% (Prop Firm Compliant)",
        detectedType: `${strategyType.toUpperCase()} ${hasMartingale ? "Grid/Martingale" : "Algorithmic Strategy"}`
      },
      vulnerabilities,
      institutionalFixes: fixes,
      executiveSummary: isPropFirmSafe
        ? "Strategy demonstrates disciplined risk management architecture meeting prop-firm constraints."
        : "Strategy contains critical architectural risk factors that will violate prop firm drawdown limits (<4.5%). Apply the institutional fixes."
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Internal strategy audit failure", message: err.message });
  }
});

// Strategy Backtest Simulation Engine
app.post("/api/auditor/backtest", StrategyBacktestController.runBacktest);

// Tradebook Webhook Sync & Sovereign Quant Engine
app.post("/api/journal/sync-token", authenticate, JournalSyncController.getSyncToken);
app.post("/api/journal/push-trade", JournalSyncController.ingestMt5);
app.post("/api/journal/ingest-mt5", JournalSyncController.ingestMt5);
app.get("/api/journal/quant-edge", authenticate, JournalSyncController.getQuantEdge);
app.post("/api/journal/ai-debrief", authenticate, JournalSyncController.getAiDebrief);
app.get("/api/journal/verify/:hash", JournalSyncController.getVerifiedRecord);
app.get("/api/journal/risk-directive", JournalSyncController.getRiskDirective);
app.get("/api/journal/candles", JournalSyncController.getCandles);

// ============================================================================
// UNIVERSAL LEAD INTAKE (`/api/leads`)
// ============================================================================

app.post("/api/leads", async (req: Request, res: Response) => {
  try {
    const body = req.body;
    const email = body.email?.trim();

    if (!email || !email.includes("@")) {
      return res.status(400).json({ success: false, error: "A valid email address is required." });
    }

    const leadRecord = {
      full_name: body.full_name || body.name || "Institutional Contact",
      email,
      telegram_or_phone: body.telegram_or_phone || body.phone || null,
      lead_type: body.lead_type || body.leadType || "external",
      source_channel: body.source_channel || body.channel || "direct",
      campaign_slug: body.campaign_slug || body.campaign || null,
      sponsor_id: body.sponsor_id || null,
      tx_hash: body.tx_hash || null,
      metadata: {
        ...(body.metadata || {}),
        company: body.company || null,
        notes: body.notes || null,
        userAgent: req.headers["user-agent"],
        ip: req.ip,
        submittedAt: new Date().toISOString()
      },
      status: "new"
    };

    // 1. Supabase Persistence
    if (!getSupabaseUrl().includes("placeholder")) {
      try {
        const { error } = await getSupabase().from("leads").insert([leadRecord]);
        if (error) {
          // Fallback to legacy consultations table
          await getSupabase().from("consultations").insert([{
            full_name: leadRecord.full_name,
            email: leadRecord.email,
            account_size: leadRecord.lead_type,
            message: body.notes || `Lead type: ${leadRecord.lead_type}`,
            status: "pending",
            metadata: leadRecord.metadata
          }]);
        }
      } catch (dbErr) {
        console.warn("[Lead] Supabase save error:", dbErr);
      }
    }

    // 2. n8n Primary Webhook Relay
    const n8nWebhookUrl = getEnv("N8N_WEBHOOK_URL");
    if (n8nWebhookUrl) {
      fetch(n8nWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...leadRecord, _ifx_event: "lead.submitted" })
      }).catch(err => console.warn("[Lead] n8n relay failed:", err));
    }

    // 3. Sponsor Webhook Forwarding
    if (leadRecord.sponsor_id && !getSupabaseUrl().includes("placeholder")) {
      try {
        const { data } = await getSupabase()
          .from("webinar_sponsors")
          .select("webhook_forward_url")
          .eq("id", leadRecord.sponsor_id)
          .maybeSingle();

        if (data?.webhook_forward_url) {
          fetch(data.webhook_forward_url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: leadRecord.email,
              full_name: leadRecord.full_name,
              lead_type: leadRecord.lead_type,
              source_channel: leadRecord.source_channel,
              sponsor_id: leadRecord.sponsor_id,
              _ifx_event: "sponsor.lead.attributed"
            })
          }).catch(e => console.warn("[Lead] Sponsor forward failed:", e));
        }
      } catch (sponsorErr) {
        console.warn("[Lead] Sponsor lookup skipped:", sponsorErr);
      }
    }

    const refId = `IFX-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
    res.json({
      success: true,
      message: "Lead processed successfully.",
      referenceId: refId
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Failed to process lead inquiry", message: err.message });
  }
});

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

  try {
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

app.post("/api/tradebook/analyze", async (req: Request, res: Response) => {
  try {
    const { trades = [], accountBalance = 10000 } = req.body;

    if (!Array.isArray(trades) || trades.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Invalid trades payload. Please provide an array of trade records."
      });
    }

    let wins = 0;
    let losses = 0;
    let grossProfit = 0;
    let grossLoss = 0;
    let maxDrawdown = 0;
    let peak = accountBalance;
    let runningBalance = accountBalance;

    for (const trade of trades) {
      const pnl = Number(trade.pnl || trade.profit || 0);
      runningBalance += pnl;

      if (runningBalance > peak) peak = runningBalance;
      const dd = ((peak - runningBalance) / peak) * 100;
      if (dd > maxDrawdown) maxDrawdown = dd;

      if (pnl > 0) {
        wins++;
        grossProfit += pnl;
      } else if (pnl < 0) {
        losses++;
        grossLoss += Math.abs(pnl);
      }
    }

    const totalTrades = trades.length;
    const winRate = totalTrades > 0 ? (wins / totalTrades) * 100 : 0;
    const profitFactor = grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? 99.9 : 0;
    const avgWin = wins > 0 ? grossProfit / wins : 0;
    const avgLoss = losses > 0 ? grossLoss / losses : 0;
    const expectancy = totalTrades > 0 ? (grossProfit - grossLoss) / totalTrades : 0;

    res.json({
      success: true,
      analytics: {
        totalTrades,
        winRate: +winRate.toFixed(2),
        profitFactor: +profitFactor.toFixed(2),
        maxDrawdown: +maxDrawdown.toFixed(2),
        expectancy: +expectancy.toFixed(2),
        avgWin: +avgWin.toFixed(2),
        avgLoss: +avgLoss.toFixed(2),
        isPropFirmViable: maxDrawdown < 4.5 && winRate >= 45 && profitFactor >= 1.5,
        deskRating: maxDrawdown < 4.0 && profitFactor > 2.0 ? "INSTITUTIONAL" : maxDrawdown < 6.0 ? "MODERATE" : "HIGH_RISK"
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Failed to analyze tradebook data", message: err.message });
  }
});

// ============================================================================
// CUSTOM TRADING ALGORITHM DEVELOPMENT V1 (`/api/project-enquiries`, `/api/custom-orders`, `/api/custom-request`)
// ============================================================================

const allowAdminOrAuth = (req: any, res: Response, next: NextFunction) => {
  const provided = (req.headers["x-admin-key"] as string | undefined)?.trim();
  const secret = (process.env.ADMIN_SECRET_KEY || "").trim();
  if (secret.length >= 8 && provided === secret) {
    return next();
  }
  return authenticateServerUser(req, res, next);
};

app.post("/api/project-enquiries", CustomAlgoProjectController.submitEnquiry);
app.post("/api/custom-orders", CustomAlgoProjectController.submitEnquiry);
app.post("/api/custom-request", CustomAlgoProjectController.submitEnquiry);
app.get("/api/crm/algo-projects", allowAdminOrAuth, CustomAlgoProjectController.listProjects);
app.get("/api/crm/algo-projects/staff-users", allowAdminOrAuth, CustomAlgoProjectController.getStaffUsers);
app.get("/api/crm/algo-projects/:id", allowAdminOrAuth, CustomAlgoProjectController.getProjectById);
app.patch("/api/crm/algo-projects/:id", allowAdminOrAuth, CustomAlgoProjectController.updateProject);
app.post("/api/crm/algo-projects/:id/activities", allowAdminOrAuth, CustomAlgoProjectController.addActivity);

// ============================================================================
// ADMIN CONTROL PLANE (`/api/admin/manage/*`)
// ============================================================================

app.get("/api/admin/manage/dashboard", requireAdminKey, async (_req: Request, res: Response) => {
  try {
    let leadCount = 0;
    let partnerCount = 3;
    let campaignCount = 0;
    let sponsorCount = 0;

    if (!getSupabaseUrl().includes("placeholder")) {
      const [leads, partners, campaigns, sponsors] = await Promise.all([
        getSupabase().from("leads").select("*", { count: "exact", head: true }),
        getSupabase().from("execution_partners").select("*", { count: "exact", head: true }).eq("is_active", true),
        getSupabase().from("campaigns").select("*", { count: "exact", head: true }).eq("is_active", true),
        getSupabase().from("webinar_sponsors").select("*", { count: "exact", head: true }).eq("is_active", true)
      ]);
      leadCount = leads.count || 0;
      partnerCount = partners.count || partnerCount;
      campaignCount = campaigns.count || 0;
      sponsorCount = sponsors.count || 0;
    }

    res.json({
      success: true,
      stats: {
        totalLeads: leadCount,
        activePartners: partnerCount,
        activeCampaigns: campaignCount,
        activeSponsor: sponsorCount
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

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
    if (error) return res.status(400).json({ success: false, error: error.message });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.patch("/api/admin/manage/sponsors/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("webinar_sponsors").update(req.body).eq("id", req.params.id).select().single();
    if (error) return res.status(400).json({ success: false, error: error.message });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete("/api/admin/manage/sponsors/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { error } = await getSupabase().from("webinar_sponsors").delete().eq("id", req.params.id);
    if (error) return res.status(400).json({ success: false, error: error.message });
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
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
    if (error) return res.status(400).json({ success: false, error: error.message });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.patch("/api/admin/manage/partners/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("execution_partners").update(req.body).eq("id", req.params.id).select().single();
    if (error) return res.status(400).json({ success: false, error: error.message });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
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
    if (error) return res.status(400).json({ success: false, error: error.message });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.patch("/api/admin/manage/campaigns/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { data, error } = await getSupabase().from("campaigns").update(req.body).eq("id", req.params.id).select().single();
    if (error) return res.status(400).json({ success: false, error: error.message });
    res.json({ success: true, data });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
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
    const record = {
      full_name: fullName,
      email,
      telegram_or_phone: phone || null,
      lead_type: leadType,
      source_channel: typeof body.source_channel === "string" && body.source_channel.trim() ? body.source_channel.trim() : "manual_admin",
      stage,
      status: "new",
      metadata: { manual_entry: true },
      crm_metadata: { activity_log: activityLog }
    };
    const { data, error } = await getSupabase().from("leads").insert([record]).select("*").single();
    if (error) return res.status(400).json({ success: false, error: error.message });
    if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not return a persisted lead." });
    return res.status(201).json({ success: true, data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: "Unable to create lead." });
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
      last_action_at: now,
      crm_metadata: { ...metadata, activity_log: [...activityLog, activity] }
    }).eq("id", req.params.id).select("*").single();
    if (error) return res.status(400).json({ success: false, error: error.message });
    if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not confirm the stage update." });
    return res.json({ success: true, data });
  } catch {
    return res.status(500).json({ success: false, error: "Unable to update lead stage." });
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
    if (error) return res.status(400).json({ success: false, error: error.message });
    if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not confirm the activity note." });
    return res.json({ success: true, data });
  } catch {
    return res.status(500).json({ success: false, error: "Unable to save activity note." });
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
    if (error) return res.status(400).json({ success: false, error: error.message });
    if (!data || !data.id) return res.status(502).json({ success: false, error: "Database did not return a persisted partner." });
    return res.status(201).json({ success: true, data });
  } catch {
    return res.status(500).json({ success: false, error: "Unable to create partner." });
  }
});

// ============================================================================
// CONTENT, PRODUCTS, WEBINARS & LICENSES
// ============================================================================

app.get("/api/content", async (req: Request, res: Response) => {
  const { type } = req.query;
  const { data: posts, error } = await getSupabase()
    .from("content_posts")
    .select("*")
    .eq("content_type", type || "blog")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  if (error) return res.status(500).json({ success: false, error: error.message });
  res.json({ success: true, data: posts });
});

app.get("/api/products", async (_req: Request, res: Response) => {
  const { data: products, error } = await getSupabase()
    .from("products")
    .select("*, product_variants(*)");

  if (error) return res.status(500).json({ success: false, error: error.message });
  res.json({
    success: true,
    data: (products || []).map((p: any) => ({
      ...p,
      variants: p.product_variants
    }))
  });
});

app.get("/api/webinars", WebinarController.getWebinars);
app.get("/api/webinars/:id", WebinarController.getWebinarById);

app.post("/api/webinars/register", authenticate, ContentController.registerWebinar);

app.post("/api/license/validate", async (req: Request, res: Response) => {
  const { license_key, account_id, hardware_id } = req.body;

  const { data: license, error } = await getSupabase()
    .from("bot_licenses")
    .select("*")
    .eq("license_key", license_key)
    .eq("is_active", true)
    .single();

  if (error || !license) return res.status(403).json({ success: false, valid: false, error: "Invalid or inactive license" });

  if (!license.account_id) {
    await getSupabase()
      .from("bot_licenses")
      .update({ account_id, hardware_id, last_validated_at: new Date().toISOString() })
      .eq("id", license.id);
  } else if (license.account_id !== account_id || license.hardware_id !== hardware_id) {
    return res.status(403).json({ success: false, valid: false, error: "License bound to another device" });
  }

  const token = jwt.sign({ key: license_key, account_id }, getJwtSecret(), { expiresIn: "1h" });
  res.json({ success: true, valid: true, validation_token: token, valid_until: license.expires_at });
});

app.post("/api/ai/advisor", async (_req: Request, res: Response) => {
  res.json({
    success: true,
    reply: "IFX Sovereign AI Advisor is available via institutional dedicated channels."
  });
});


app.get("/api/content/:slug", ContentController.getPostBySlug);
app.get("/api/intelligence/home", IntelligenceController.getHome);
app.get("/api/intelligence/events", IntelligenceController.getEvents);
app.get("/api/intelligence/calendar", IntelligenceController.getCalendar);
app.post("/api/intelligence/enrich", async (req: Request, res: Response) => {
  try {
    const { extractJournalismFromUrl } = await import("../src/lib/tinyfish");
    const body = (req.body || {}) as Record<string, unknown>;
    const url = typeof body.url === "string" ? body.url : "";
    const title = typeof body.title === "string" ? body.title : "Macro Market Briefing";
    const summary = typeof body.summary === "string" ? body.summary : "";
    const result = await extractJournalismFromUrl(url, title, summary);
    return res.json({ success: true, data: result, error: null, meta: { provider: result.provider } });
  } catch (err: unknown) {
    return res.status(500).json({ success: false, data: null, error: err instanceof Error ? err.message : "Enrichment failed", meta: {} });
  }
});
app.get("/api/intelligence/research/:slug", IntelligenceController.getResearchBySlug);
app.get("/api/cron/ingest-wire", IntelligenceController.cronIngestWire);
app.delete("/api/admin/manage/campaigns/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { error } = await getSupabase().from("campaigns").delete().eq("id", req.params.id);
    if (error) return res.status(400).json({ success: false, error: error.message });
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
// Non-Custodial Crypto Settlement, OG Cards & Broker Ad Slots
app.get("/api/payments/crypto-config", PaymentController.getCryptoConfig);
app.post("/api/payments/verify-crypto", PaymentController.verifyCryptoTx);
app.get("/api/payments/entitlement", PaymentController.getEntitlement);
app.get("/api/og/blog", OgImageController.getBlogOgImage);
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
    return res.status(500).json({ success: false, data: null, error: err instanceof Error ? err.message : "Failed to save partner link", meta: {} });
  }
});
app.post("/api/coupons/validate", SubscriptionController.validateCoupon);
app.post("/api/coupons/redeem", SubscriptionController.redeemCoupon);
app.get("/api/admin/coupons", requireAdminKey, SubscriptionController.listCoupons);
app.post("/api/admin/coupons", requireAdminKey, SubscriptionController.upsertCoupon);
app.delete("/api/admin/coupons/:code", requireAdminKey, SubscriptionController.deleteCoupon);
app.get("/api/admin/subscriptions", requireAdminKey, SubscriptionController.listSubscriptions);
app.post("/api/admin/subscriptions", requireAdminKey, SubscriptionController.manageSubscription);
app.post("/api/journal/send-monthly-report", SubscriptionController.sendMonthlyReport);

// Unified Site CMS, Media Vault & Pro Catalyst Alert Subscriptions
app.get("/api/public/site-config", SiteControlController.getPublicSiteConfig);
app.get("/api/admin/site-config", requireAdminKey, SiteControlController.getAdminSiteConfig);
app.put("/api/admin/site-config", requireAdminKey, SiteControlController.saveAdminSiteConfig);
app.get("/api/admin/media", requireAdminKey, SiteControlController.listMediaAssets);
app.post("/api/admin/media", requireAdminKey, SiteControlController.uploadMediaAsset);
app.delete("/api/admin/media/:id", requireAdminKey, SiteControlController.deleteMediaAsset);
app.get("/api/journal/alert-preferences", SiteControlController.getAlertPreferences);
app.post("/api/journal/alert-preferences", SiteControlController.saveAlertPreferences);
app.get("/api/admin/pro-alerts", requireAdminKey, SiteControlController.adminListProAlerts);
app.post("/api/ads/telemetry", SponsorSlotController.recordTelemetry);
app.get("/api/ads/telemetry/summary", SponsorSlotController.getTelemetrySummary);
app.get("/api/admin/ops/overview-hub", AdminAiOpsController.getOpsOverview);
app.post("/api/admin/ops/ai-config", AdminAiOpsController.saveCustomAiConfig);
app.post("/api/admin/ops/rss-sources", AdminAiOpsController.addRssSource);
app.delete("/api/admin/ops/rss-sources/:id", AdminAiOpsController.deleteRssSource);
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
app.get("/api/crm/kanban", CrmOffloadController.getKanbanBoard);
app.post("/api/crm/kanban/deals", CrmOffloadController.createSponsorDeal);
app.patch("/api/crm/kanban/deals/:id", CrmOffloadController.updateSponsorDealStage);
app.patch("/api/crm/kanban/leads/:id", CrmOffloadController.updateRetailLeadStage);

// IFXTrades Community Chat & Persistent Forum
app.get("/api/community/messages", CommunityController.getMessages);
app.post("/api/community/messages", authenticateServerUser, CommunityController.postMessage);
app.get("/api/community/threads", CommunityController.getThreads);
app.post("/api/community/threads", authenticateServerUser, CommunityController.createThread);
app.post("/api/community/threads/:id/upvote", CommunityController.upvoteThread);

// Broker-Sponsored Webinars (Public with CRM Attribution)
app.post("/api/webinars/:id/register", WebinarController.registerWebinar);

// CRM Public Identity Capture & Promotions
app.post("/api/crm/identify", CrmController.identifyContact);
app.get("/api/promotions/active", PromotionsController.getActivePromotions);
app.post("/api/promotions/:id/click", PromotionsController.recordClick);
app.post("/api/crm/promotions", authenticateServerUser, PromotionsController.createPromotion);
app.patch("/api/crm/promotions/:id", authenticateServerUser, PromotionsController.updatePromotion);
app.delete("/api/crm/promotions/:id", authenticateServerUser, PromotionsController.deletePromotion);

// Community Broadcaster — Telegram, WhatsApp & LinkedIn
app.get("/api/broadcast/status", BroadcastController.getStatus);
app.get("/api/broadcast/preview", BroadcastController.getPreview);
app.get("/api/broadcast/history", BroadcastController.getHistory);
app.post("/api/broadcast/dispatch", BroadcastController.dispatch);
app.post("/api/broadcast/generate-ai-brief", BroadcastController.generateAiBrief);
app.get("/api/cron/live-broadcaster", CronController.liveBroadcaster);
app.post("/api/cron/live-broadcaster", CronController.liveBroadcaster);
app.get("/api/cron/sync-news-media", CronController.syncNewsMedia);
app.post("/api/cron/sync-news-media", CronController.syncNewsMedia);
app.get("/api/cron/sync-calendar", CronController.syncCalendar);
app.post("/api/cron/sync-calendar", CronController.syncCalendar);
app.get("/api/cron/crm-sla-digest", CronController.crmSlaDigest);
app.post("/api/cron/crm-sla-digest", CronController.crmSlaDigest);
app.get("/api/cron/health-status", CronController.getHealthStatus);
app.get("/api/n8n/bridge", CronController.n8nPullBridge);
app.post("/api/n8n/bridge", CronController.n8nPushBridge);

// Autonomous SEO, Google News XML Sitemap & AI Search Discovery
app.get("/api/seo/llms.txt", SeoController.getLlmsTxt);
app.get("/api/seo/llms-full.txt", SeoController.getLlmsTxt);
app.get("/api/seo/news-sitemap.xml", SeoController.getNewsSitemapXml);
app.get("/llms.txt", SeoController.getLlmsTxt);
app.get("/llms-full.txt", SeoController.getLlmsTxt);
app.get("/news-sitemap.xml", SeoController.getNewsSitemapXml);

export default app;
