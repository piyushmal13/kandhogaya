import { Request, Response } from "express";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";

export interface CouponRecord {
  code: string;
  discountPct: number; // 1 - 100
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface ProSubscriptionRecord {
  email: string;
  plan: string;
  source: "crypto" | "coupon" | "admin_grant";
  couponCode?: string | null;
  startedAt: string;
  expiresAt: string;
  active: boolean;
}

const COUPONS_KEY = "ifx_crm_coupons";
const SUBS_KEY = "ifx_crm_subscriptions";

let memoryCoupons: CouponRecord[] = [
  {
    code: "LAUNCH20",
    discountPct: 20,
    maxUses: 500,
    usedCount: 0,
    active: true,
    expiresAt: null,
    createdAt: new Date().toISOString(),
  },
];
let memorySubs: ProSubscriptionRecord[] = [];

async function loadSettingArray<T>(key: string, fallback: T[]): Promise<T[]> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", key)
      .maybeSingle();
    if (data && typeof data.value === "string") {
      const parsed = JSON.parse(data.value);
      if (Array.isArray(parsed)) return parsed as T[];
    } else if (data && Array.isArray(data.value)) {
      return data.value as T[];
    }
  } catch {
    // non-fatal fallback to memory
  }
  return fallback;
}

async function saveSettingArray<T>(key: string, items: T[]): Promise<void> {
  try {
    await supabaseAdmin
      .from("site_settings")
      .upsert({ key, value: JSON.stringify(items) }, { onConflict: "key" });
  } catch {
    // memory already updated
  }
}

export async function getActiveSubscriptionForEmail(
  email: string
): Promise<ProSubscriptionRecord | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;
  const subs = await loadSettingArray<ProSubscriptionRecord>(SUBS_KEY, memorySubs);
  const now = Date.now();
  const active = subs.find(
    (s) =>
      s.email.toLowerCase() === clean &&
      s.active &&
      Number.isFinite(Date.parse(s.expiresAt)) &&
      Date.parse(s.expiresAt) > now
  );
  return active || null;
}

export async function grant30DaySubscription(
  email: string,
  source: ProSubscriptionRecord["source"],
  couponCode?: string | null
): Promise<ProSubscriptionRecord> {
  const clean = email.trim().toLowerCase();
  const subs = await loadSettingArray<ProSubscriptionRecord>(SUBS_KEY, memorySubs);
  const now = new Date();
  const existing = subs.find((s) => s.email.toLowerCase() === clean);
  const baseMs =
    existing && existing.active && Date.parse(existing.expiresAt) > now.getTime()
      ? Date.parse(existing.expiresAt)
      : now.getTime();
  const expiresAt = new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString();

  const updated: ProSubscriptionRecord = {
    email: clean,
    plan: "tradebook_10_monthly",
    source,
    couponCode: couponCode || null,
    startedAt: existing?.startedAt || now.toISOString(),
    expiresAt,
    active: true,
  };

  const next = [updated, ...subs.filter((s) => s.email.toLowerCase() !== clean)];
  memorySubs = next;
  await saveSettingArray(SUBS_KEY, next);
  return updated;
}

function isCouponValid(c: CouponRecord): boolean {
  if (!c.active) return false;
  if (c.maxUses > 0 && c.usedCount >= c.maxUses) return false;
  if (c.expiresAt && Number.isFinite(Date.parse(c.expiresAt)) && Date.parse(c.expiresAt) <= Date.now()) {
    return false;
  }
  return true;
}

export const SubscriptionController = {
  validateCoupon: async (req: Request, res: Response) => {
    try {
      const code = String((req.body || {}).code || "").trim().toUpperCase();
      if (!code) {
        return res.status(400).json({ success: false, data: null, error: "Coupon code is required.", meta: {} });
      }
      const coupons = await loadSettingArray<CouponRecord>(COUPONS_KEY, memoryCoupons);
      const found = coupons.find((c) => c.code.toUpperCase() === code);
      if (!found || !isCouponValid(found)) {
        return res.status(404).json({ success: false, data: null, error: "Invalid or expired coupon code.", meta: {} });
      }
      const baseAmount = Number((req.body || {}).amount || 10);
      const finalAmount = Math.max(0, Number((baseAmount * (1 - found.discountPct / 100)).toFixed(2)));
      return res.json({
        success: true,
        data: {
          code: found.code,
          discountPct: found.discountPct,
          finalAmountUsd: finalAmount,
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      return res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Coupon validation failed",
        meta: {},
      });
    }
  },

  redeemCoupon: async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const code = String(body.code || "").trim().toUpperCase();
      const email = String(body.email || "").trim().toLowerCase();
      if (!code || !email || !email.includes("@")) {
        return res.status(400).json({
          success: false,
          data: null,
          error: "Valid email and coupon code are required.",
          meta: {},
        });
      }

      const coupons = await loadSettingArray<CouponRecord>(COUPONS_KEY, memoryCoupons);
      const idx = coupons.findIndex((c) => c.code.toUpperCase() === code);
      if (idx < 0 || !isCouponValid(coupons[idx])) {
        return res.status(404).json({
          success: false,
          data: null,
          error: "Invalid, expired, or exhausted coupon code.",
          meta: {},
        });
      }

      const coupon = coupons[idx];
      if (coupon.discountPct < 100) {
        return res.status(400).json({
          success: false,
          data: null,
          error: `Coupon ${coupon.code} gives ${coupon.discountPct}% off at crypto checkout.`,
          meta: {},
        });
      }

      coupons[idx] = { ...coupon, usedCount: coupon.usedCount + 1 };
      memoryCoupons = coupons;
      await saveSettingArray(COUPONS_KEY, coupons);

      const sub = await grant30DaySubscription(email, "coupon", coupon.code);
      try {
        await supabaseAdmin.from("leads").insert([{
          full_name: email.split("@")[0],
          email,
          lead_type: "tradebook_pro_coupon",
          source_channel: "coupon_redeem",
          status: "converted",
          metadata: { coupon_code: coupon.code, expires_at: sub.expiresAt },
        }]);
      } catch {
        // non-fatal mirror
      }

      return res.json({
        success: true,
        data: { unlocked: true, subscription: sub },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      return res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Coupon redemption failed",
        meta: {},
      });
    }
  },

  listCoupons: async (_req: Request, res: Response) => {
    const coupons = await loadSettingArray<CouponRecord>(COUPONS_KEY, memoryCoupons);
    return res.json({ success: true, data: coupons, error: null, meta: {} });
  },

  upsertCoupon: async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const discountPct = Math.min(100, Math.max(1, Number(body.discountPct || 20)));
    const maxUses = Math.max(0, Number(body.maxUses || 100));
    const active = body.active !== false;
    const expiresAt = typeof body.expiresAt === "string" && body.expiresAt.trim() ? body.expiresAt.trim() : null;

    if (!code || code.length < 3) {
      return res.status(400).json({ success: false, data: null, error: "Coupon code must be at least 3 characters.", meta: {} });
    }

    const coupons = await loadSettingArray<CouponRecord>(COUPONS_KEY, memoryCoupons);
    const existingIdx = coupons.findIndex((c) => c.code === code);
    const nextItem: CouponRecord = {
      code,
      discountPct,
      maxUses,
      usedCount: existingIdx >= 0 ? coupons[existingIdx].usedCount : 0,
      active,
      expiresAt,
      createdAt: existingIdx >= 0 ? coupons[existingIdx].createdAt : new Date().toISOString(),
    };
    const next = existingIdx >= 0
      ? coupons.map((c, i) => (i === existingIdx ? nextItem : c))
      : [nextItem, ...coupons];
    memoryCoupons = next;
    await saveSettingArray(COUPONS_KEY, next);
    return res.json({ success: true, data: nextItem, error: null, meta: {} });
  },

  deleteCoupon: async (req: Request, res: Response) => {
    const code = String(req.params.code || "").trim().toUpperCase();
    const coupons = await loadSettingArray<CouponRecord>(COUPONS_KEY, memoryCoupons);
    const next = coupons.filter((c) => c.code !== code);
    memoryCoupons = next;
    await saveSettingArray(COUPONS_KEY, next);
    return res.json({ success: true, data: { deleted: code }, error: null, meta: {} });
  },

  listSubscriptions: async (_req: Request, res: Response) => {
    const subs = await loadSettingArray<ProSubscriptionRecord>(SUBS_KEY, memorySubs);
    return res.json({ success: true, data: subs, error: null, meta: {} });
  },

  manageSubscription: async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const email = String(body.email || "").trim().toLowerCase();
    const action = String(body.action || "grant_30d");
    if (!email || !email.includes("@")) {
      return res.status(400).json({ success: false, data: null, error: "Valid email required.", meta: {} });
    }

    if (action === "revoke") {
      const subs = await loadSettingArray<ProSubscriptionRecord>(SUBS_KEY, memorySubs);
      const next = subs.map((s) => (s.email.toLowerCase() === email ? { ...s, active: false } : s));
      memorySubs = next;
      await saveSettingArray(SUBS_KEY, next);
      return res.json({ success: true, data: { email, active: false }, error: null, meta: {} });
    }

    const sub = await grant30DaySubscription(email, "admin_grant", null);
    return res.json({ success: true, data: sub, error: null, meta: {} });
  },

  sendMonthlyReport: async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const email = String(body.email || "").trim().toLowerCase();
      const summary = (body.summary || {}) as Record<string, unknown>;
      if (!email || !email.includes("@")) {
        return res.status(400).json({ success: false, data: null, error: "Valid recipient email required.", meta: {} });
      }

      const monthLabel = String(summary.monthLabel || new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }));
      const totalTrades = Number(summary.totalTrades || 0);
      const netPnL = Number(summary.netPnL || 0);
      const winRate = String(summary.winRate || "0.0");
      const profitFactor = String(summary.profitFactor || "0.00");
      const maxDrawdown = String(summary.maxDrawdown || "0.0");
      const topSymbol = String(summary.topSymbol || "XAUUSD");

      const html = `
        <div style="font-family:Arial,sans-serif;background:#06080D;color:#F8FAFC;padding:24px;border-radius:12px;">
          <h2 style="color:#D4AF37;margin:0 0 8px;">IFXTrades Monthly Performance Report</h2>
          <p style="color:#CBD5E1;font-size:13px;margin:0 0 18px;">Period: ${monthLabel}</p>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <tr><td style="padding:8px;border-bottom:1px solid #1E293B;color:#94A3B8;">Total Closed Trades</td><td style="padding:8px;border-bottom:1px solid #1E293B;text-align:right;font-weight:bold;">${totalTrades}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #1E293B;color:#94A3B8;">Net Realized P&amp;L</td><td style="padding:8px;border-bottom:1px solid #1E293B;text-align:right;font-weight:bold;color:${netPnL >= 0 ? "#10B981" : "#F87171"};">${netPnL >= 0 ? `+$${netPnL.toFixed(2)}` : `-$${Math.abs(netPnL).toFixed(2)}`}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #1E293B;color:#94A3B8;">Win Rate</td><td style="padding:8px;border-bottom:1px solid #1E293B;text-align:right;font-weight:bold;">${winRate}%</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #1E293B;color:#94A3B8;">Profit Factor</td><td style="padding:8px;border-bottom:1px solid #1E293B;text-align:right;font-weight:bold;">${profitFactor}</td></tr>
            <tr><td style="padding:8px;border-bottom:1px solid #1E293B;color:#94A3B8;">Max Drawdown</td><td style="padding:8px;border-bottom:1px solid #1E293B;text-align:right;font-weight:bold;color:#F87171;">${maxDrawdown}%</td></tr>
            <tr><td style="padding:8px;color:#94A3B8;">Primary Symbol</td><td style="padding:8px;text-align:right;font-weight:bold;color:#D4AF37;">${topSymbol}</td></tr>
          </table>
        </div>
      `;

      let delivered = false;
      let provider = "preview";
      const resendKey = process.env.RESEND_API_KEY;
      if (resendKey && resendKey.trim().length > 0) {
        try {
          const mailRes = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${resendKey.trim()}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: process.env.RESEND_FROM_EMAIL || "IFXTrades Desk <reports@ifxtrades.com>",
              to: [email],
              subject: `IFXTrades Tradebook Monthly Report — ${monthLabel}`,
              html,
            }),
            signal: AbortSignal.timeout(7000),
          });
          if (mailRes.ok) {
            delivered = true;
            provider = "resend";
          }
        } catch (mailErr) {
          logger.warn({ err: mailErr }, "Resend monthly report failed");
        }
      }

      return res.json({
        success: true,
        data: {
          delivered,
          provider,
          email,
          monthLabel,
          message: delivered
            ? `Monthly report delivered to ${email}.`
            : `Monthly report compiled for ${email} (email delivery awaits RESEND_API_KEY configuration).`,
        },
        error: null,
        meta: {},
      });
    } catch (err: unknown) {
      return res.status(500).json({
        success: false,
        data: null,
        error: err instanceof Error ? err.message : "Unable to send monthly report",
        meta: {},
      });
    }
  },
};
