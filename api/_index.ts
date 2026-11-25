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
import { AdminManageController } from "../server-api/controllers/AdminManageController";
import { PaymentController } from "../server-api/controllers/PaymentController";
import { authenticate as authenticateServerUser } from "../server-api/middleware/auth";
import { CrmController } from "../server-api/controllers/CrmController";
import { CommunityController } from "../server-api/controllers/CommunityController";
import { WebinarController } from "../server-api/controllers/WebinarController";
import { PromotionsController } from "../server-api/controllers/PromotionsController";
import { JournalSyncController } from "../server-api/controllers/JournalSyncController";
import { StrategyBacktestController } from "../server-api/controllers/StrategyBacktestController";
import { BroadcastController } from "../server-api/controllers/BroadcastController";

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
app.use(express.json());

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

/** Admin Header Guard (x-admin-key) */
const requireAdminKey = (req: Request, res: Response, next: NextFunction) => {
  const adminKey = getAdminSecretKey();
  if (!adminKey) return res.status(503).json({ success: false, error: "Admin authentication is not configured" });
  const provided = (req.headers["x-admin-key"] as string | undefined)?.trim();
  if (!provided || provided !== adminKey) {
    return res.status(401).json({ success: false, error: "Unauthorized: Invalid Admin Clearance" });
  }
  next();
};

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

// ============================================================================
// INSTITUTIONAL MACRO NEWS WIRE (`/api/news`)
// ============================================================================

app.get("/api/news", MacroNewsController.getNews);

// ============================================================================
// QUANTITATIVE STRATEGY RISK AUDITOR (`/api/audit-strategy`)
// ============================================================================

// Server-side market quote proxy. Provider credentials never enter the browser bundle.
// Uses IntelligenceController with LiveMarketFeedProvider fallback for 100% serverless uptime.
app.get("/api/intelligence/market", IntelligenceController.getMarketQuotes);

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
        } catch {}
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
// BESPOKE ALGO ENGINEERING ORDERS (`/api/custom-orders` & `/api/custom-request`)
// ============================================================================

const handleCustomOrderSubmission = async (req: Request, res: Response) => {
  try {
    const email = (req.body.client_email || req.body.clientEmail || req.body.email || "")?.trim();
    const brief = (req.body.strategy_brief || req.body.strategyBrief || req.body.strategyConcept || req.body.message || req.body.brief || "")?.trim();
    const client_name = (req.body.client_name || req.body.clientName || req.body.name || req.body.full_name || "Institutional Client")?.trim();
    const platform = req.body.platform || req.body.targetPlatform || "MT5";
    const budget_tier = req.body.budget_tier || req.body.budgetRange || req.body.budget || "standard";
    const risk_rules = req.body.risk_rules || req.body.riskRules || req.body.risk_profile || null;

    if (!email || !brief) {
      return res.status(400).json({
        success: false,
        error: "Client email and strategy brief are required."
      });
    }

    const orderRecord = {
      client_name,
      client_email: email,
      platform,
      strategy_brief: brief,
      risk_rules,
      budget_tier,
      status: "pending_scoping",
      metadata: {
        ...(req.body.metadata || {}),
        telegram_handle: req.body.telegramHandle || req.body.telegram_handle || null,
        userAgent: req.headers["user-agent"],
        ip: req.ip,
        submittedAt: new Date().toISOString()
      }
    };

    if (!getSupabaseUrl().includes("placeholder")) {
      try {
        await getSupabase().from("custom_bot_orders").insert([orderRecord]);
      } catch (dbErr) {
        console.warn("[CustomOrders] Supabase insert skipped:", dbErr);
      }
    }

    const n8nWebhookUrl = getEnv("N8N_WEBHOOK_URL");
    if (n8nWebhookUrl) {
      fetch(n8nWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...orderRecord, _ifx_event: "custom_bot_order.created" })
      }).catch(err => console.warn("[CustomOrders] n8n alert failed:", err));
    }

    const orderId = `BOT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    res.json({
      success: true,
      orderId,
      message: "Custom engineering request received. Desk engineers will review and dispatch technical scope."
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: "Failed to submit custom bot order", message: err.message });
  }
};

app.post("/api/custom-orders", handleCustomOrderSubmission);
app.post("/api/custom-request", handleCustomOrderSubmission);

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

app.get("/api/webinars", async (_req: Request, res: Response) => {
  const { data, error } = await getSupabase()
    .from("webinar_events")
    .select("id, title, slug, summary, speaker_name, speaker_role, speaker_image_url, cover_image_url, sponsor_broker_name, sponsor_deal_id, co_brand_name, co_brand_logo_url, co_brand_banner_url, scheduled_at, stream_or_join_url, is_published, duration_minutes, price_amount, currency, is_paid, capacity, registration_open, recording_url, agenda, learning_points, about_content, event_status, sort_order")
    .eq("is_published", true)
    .order("scheduled_at", { ascending: true });

  if (error) {
    return res.status(503).json({
      success: false,
      data: [],
      error: "The webinar schedule is temporarily unavailable."
    });
  }

  return res.status(200).json({
    success: true,
    data: data || [],
    meta: { count: data?.length || 0, source: "webinar_events" }
  });
});

app.post("/api/webinars/register", async (_req: Request, res: Response) => {
  return res.status(410).json({
    success: false,
    data: null,
    error: "This registration route is retired. Register against a published event using /api/webinars/:id/register."
  });
});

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
app.get("/api/intelligence/research/:slug", IntelligenceController.getResearchBySlug);
app.delete("/api/admin/manage/campaigns/:id", requireAdminKey, async (req: Request, res: Response) => {
  try {
    const { error } = await getSupabase().from("campaigns").delete().eq("id", req.params.id);
    if (error) return res.status(400).json({ success: false, error: error.message });
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message });
  }
});
app.post("/api/webhooks/payment", PaymentController.handleWebhook);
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
app.post("/api/crm/deals", authenticateServerUser, CrmController.createDeal);
app.get("/api/crm/deals/:id", authenticateServerUser, CrmController.getDealById);
app.patch("/api/crm/deals/:id", authenticateServerUser, CrmController.updateDeal);
app.delete("/api/crm/deals/:id", authenticateServerUser, CrmController.deleteDeal);
app.get("/api/crm/activities", authenticateServerUser, CrmController.getActivities);
app.post("/api/crm/activities", authenticateServerUser, CrmController.createActivity);
app.get("/api/crm/metrics", authenticateServerUser, CrmController.getMetrics);
app.post("/api/crm/events/dispatch", authenticateServerUser, CrmController.dispatchManualEvent);

// IFXTrades Community Chat — Multi-Room Trader Network
app.get("/api/community/messages", CommunityController.getMessages);
app.post("/api/community/messages", authenticateServerUser, CommunityController.postMessage);

// Broker-Sponsored Webinars (Public with CRM Attribution)
app.post("/api/webinars/:id/register", WebinarController.registerWebinar);


// Admin-managed creative banners and promotional placements.
const BANNER_PLACEMENTS = ["global", "home", "webinar", "marketplace", "partner", "header", "footer", "sidebar"];
app.get("/api/admin/manage/publishers/review", AdminManageController.getPublisherReviewQueue);
app.patch("/api/admin/manage/publishers/:id/review", AdminManageController.reviewPublisher);
app.get("/api/admin/manage/articles/review", AdminManageController.getArticleReviewQueue);
app.patch("/api/admin/manage/articles/:id/review", AdminManageController.reviewArticle);
app.get("/api/admin/manage/content", AdminManageController.getContentPosts);
app.post("/api/admin/manage/content", AdminManageController.createContentPost);
app.post("/api/admin/manage/content/import", AdminManageController.importContentPosts);
app.patch("/api/admin/manage/content/:id", AdminManageController.updateContentPost);
app.delete("/api/admin/manage/content/:id", AdminManageController.deleteContentPost);
app.get("/api/admin/manage/blog-comments", AdminManageController.getPendingBlogComments);
app.patch("/api/admin/manage/blog-comments/:id", AdminManageController.moderateBlogComment);

app.get("/api/admin/manage/webinars", requireAdminKey, async (_req: Request, res: Response) => {
  const { data, error } = await getSupabase().from("webinar_events").select("*").order("scheduled_at", { ascending: false });
  if (error) return res.status(400).json({ success: false, error: error.message });
  return res.json({ success: true, data: data || [] });
});
app.post("/api/admin/manage/webinars", requireAdminKey, async (req: Request, res: Response) => {
  const body = req.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const scheduledAt = typeof body.scheduled_at === "string" ? body.scheduled_at : "";
  if (!title || !slug || !Number.isFinite(new Date(scheduledAt).getTime())) return res.status(400).json({ success: false, error: "A title, unique slug and valid scheduled date are required." });
  const record = {
    title, slug, summary: typeof body.summary === "string" ? body.summary : "", scheduled_at: scheduledAt,
    speaker_name: body.speaker_name || null, speaker_role: body.speaker_role || null, speaker_image_url: body.speaker_image_url || null, cover_image_url: body.cover_image_url || null,
    event_status: body.event_status || "draft", price_amount: Number(body.price_amount) || 0, currency: typeof body.currency === "string" ? body.currency.toUpperCase().slice(0,3) : "USD",
    duration_minutes: Math.max(1, Number(body.duration_minutes) || 60), is_paid: body.is_paid === true, capacity: Number(body.capacity) > 0 ? Number(body.capacity) : null,
    recording_url: body.recording_url || null, stream_or_join_url: body.stream_or_join_url || null, co_brand_name: body.co_brand_name || null,
    co_brand_logo_url: body.co_brand_logo_url || null, co_brand_banner_url: body.co_brand_banner_url || null, about_content: body.about_content || null,
    learning_points: Array.isArray(body.learning_points) ? body.learning_points.filter((v: unknown) => typeof v === "string") : [],
    agenda: Array.isArray(body.agenda) ? body.agenda.filter((v: unknown) => typeof v === "string") : [],
    is_published: body.is_published === true && body.event_status !== "draft",
    registration_open: body.registration_open === true && body.event_status !== "draft" && body.event_status !== "past",
    updated_at: new Date().toISOString()
  };
  const { data, error } = await getSupabase().from("webinar_events").insert(record).select("*").single();
  if (error) return res.status(400).json({ success: false, error: error.message });
  return res.status(201).json({ success: true, data });
});
app.patch("/api/admin/manage/webinars/:id", requireAdminKey, async (req: Request, res: Response) => {
  const body = req.body || {};
  const updates: Record<string, unknown> = {};
  const allowed = ["title","slug","summary","scheduled_at","speaker_name","speaker_role","speaker_image_url","cover_image_url","event_status","price_amount","currency","duration_minutes","is_paid","capacity","recording_url","stream_or_join_url","co_brand_name","co_brand_logo_url","co_brand_banner_url","about_content","learning_points","agenda","is_published","registration_open"];
  for (const key of allowed) if (body[key] !== undefined) updates[key] = body[key];
  if (updates.event_status === "draft" || updates.event_status === "past") { updates.registration_open = false; if (updates.event_status === "draft") updates.is_published = false; }
  updates.updated_at = new Date().toISOString();
  const { data, error } = await getSupabase().from("webinar_events").update(updates).eq("id", req.params.id).select("*").maybeSingle();
  if (error) return res.status(400).json({ success: false, error: error.message });
  if (!data) return res.status(404).json({ success: false, error: "Webinar event not found." });
  return res.json({ success: true, data });
});
app.get("/api/admin/manage/webinars/:id/registrations", requireAdminKey, async (req: Request, res: Response) => {
  const { data, error, count } = await getSupabase().from("webinar_registrations")
    .select("id, webinar_id, full_name, email, telegram_handle, trading_segment, attended, created_at, metadata_json", { count: "exact" })
    .eq("webinar_id", req.params.id)
    .order("created_at", { ascending: false });
  if (error) return res.status(400).json({ success: false, error: error.message });
  return res.json({ success: true, data: data || [], meta: { count: count ?? data?.length ?? 0 } });
});
app.delete("/api/admin/manage/webinars/:id", requireAdminKey, async (req: Request, res: Response) => {
  const { data, error } = await getSupabase().from("webinar_events").update({ is_published: false, registration_open: false, event_status: "draft", updated_at: new Date().toISOString() }).eq("id", req.params.id).select("id").maybeSingle();
  if (error) return res.status(400).json({ success: false, error: error.message });
  if (!data) return res.status(404).json({ success: false, error: "Webinar event not found." });
  return res.json({ success: true });
});

app.get("/api/admin/manage/banners", requireAdminKey, async (_req: Request, res: Response) => {
  const { data, error } = await getSupabase().from("banners").select("*").order("priority", { ascending: false }).order("created_at", { ascending: false });
  if (error) return res.status(400).json({ success: false, error: error.message });
  return res.json({ success: true, data: data || [] });
});
app.post("/api/admin/manage/banners", requireAdminKey, async (req: Request, res: Response) => {
  const body = req.body || {};
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const placement = typeof body.placement === "string" ? body.placement : "";
  if (!title || title.length > 140) return res.status(400).json({ success: false, error: "Banner title is required (maximum 140 characters)." });
  if (!BANNER_PLACEMENTS.includes(placement)) return res.status(400).json({ success: false, error: "Unsupported banner placement." });
  const record = {
    name: title, title,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 1000) : "",
    placement,
    image_url: typeof body.image_url === "string" ? body.image_url.trim() : null,
    link_url: typeof body.link_url === "string" ? body.link_url.trim() : null,
    is_active: body.is_active !== false,
    priority: Number.isFinite(Number(body.priority)) ? Math.trunc(Number(body.priority)) : 0,
    metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {},
    start_at: body.start_at || null,
    end_at: body.end_at || null
  };
  const { data, error } = await getSupabase().from("banners").insert(record).select("*").single();
  if (error) return res.status(400).json({ success: false, error: error.message });
  return res.status(201).json({ success: true, data });
});
app.patch("/api/admin/manage/banners/:id", requireAdminKey, async (req: Request, res: Response) => {
  const body = req.body || {};
  const updates: Record<string, unknown> = {};
  if (typeof body.title === "string") { const title = body.title.trim(); if (!title || title.length > 140) return res.status(400).json({ success: false, error: "Banner title is invalid." }); updates.title = title; updates.name = title; }
  if (typeof body.description === "string") updates.description = body.description.trim().slice(0, 1000);
  if (typeof body.placement === "string") { if (!BANNER_PLACEMENTS.includes(body.placement)) return res.status(400).json({ success: false, error: "Unsupported banner placement." }); updates.placement = body.placement; }
  if (typeof body.image_url === "string" || body.image_url === null) updates.image_url = body.image_url;
  if (typeof body.link_url === "string" || body.link_url === null) updates.link_url = body.link_url;
  if (typeof body.is_active === "boolean") updates.is_active = body.is_active;
  if (body.priority !== undefined && Number.isFinite(Number(body.priority))) updates.priority = Math.trunc(Number(body.priority));
  if (body.metadata && typeof body.metadata === "object") updates.metadata = body.metadata;
  if (body.start_at !== undefined) updates.start_at = body.start_at || null;
  if (body.end_at !== undefined) updates.end_at = body.end_at || null;
  updates.updated_at = new Date().toISOString();
  const { data, error } = await getSupabase().from("banners").update(updates).eq("id", req.params.id).select("*").maybeSingle();
  if (error) return res.status(400).json({ success: false, error: error.message });
  if (!data) return res.status(404).json({ success: false, error: "Banner not found." });
  return res.json({ success: true, data });
});
app.delete("/api/admin/manage/banners/:id", requireAdminKey, async (req: Request, res: Response) => {
  const { error } = await getSupabase().from("banners").delete().eq("id", req.params.id);
  if (error) return res.status(400).json({ success: false, error: error.message });
  return res.json({ success: true });
});

// CRM Public Identity Capture & Promotions
app.post("/api/crm/identify", CrmController.identifyContact);
app.get("/api/promotions/active", PromotionsController.getActivePromotions);
app.post("/api/promotions/:id/click", PromotionsController.recordClick);
app.post("/api/crm/promotions", authenticateServerUser, PromotionsController.createPromotion);
app.patch("/api/crm/promotions/:id", authenticateServerUser, PromotionsController.updatePromotion);
app.delete("/api/crm/promotions/:id", authenticateServerUser, PromotionsController.deletePromotion);

// Community Broadcaster — Telegram & WhatsApp
app.get("/api/broadcast/status", BroadcastController.getStatus);
app.get("/api/broadcast/preview", BroadcastController.getPreview);
app.get("/api/broadcast/history", BroadcastController.getHistory);
app.post("/api/broadcast/dispatch", BroadcastController.dispatch);

export default app;
