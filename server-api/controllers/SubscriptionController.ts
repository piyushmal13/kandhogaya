import { Request, Response } from "express";
import { eq } from "drizzle-orm";
import { supabaseAdmin } from "../utils/supabase";
import { logger } from "../config";
import { getOwnerEmail, verifyCrmEndpointAccess } from "../utils/crmAccess";
import { extractRequestContext } from "../utils/requestContext";
import { captureLead } from "../services/leadIntakeService";
import { crmCouponsOffload, ensureOffloadSchema, getOffloadClient, getOffloadDb, isTursoConfigured } from "../../src/lib/db/client";
import { recordServerTelemetry } from "./TelemetryController";

export interface CouponRecord {
  code: string;
  discountPct: number;
  maxUses: number;
  usedCount: number;
  active: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface ProSubscriptionRecord {
  email: string;
  plan: string;
  source: "crypto" | "coupon" | "admin_grant" | "dodo";
  couponCode?: string | null;
  txHash?: string | null;
  nowpaymentsPaymentId?: string | null;
  startedAt: string;
  expiresAt: string;
  active: boolean;
}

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

function normalizeCouponRow(row: Record<string, any>): CouponRecord {
  return {
    code: String(row.code || "").trim().toUpperCase(),
    discountPct: Number(row.discount_pct ?? row.discountPct ?? 20),
    maxUses: Number(row.max_uses ?? row.maxUses ?? 100),
    usedCount: Number(row.used_count ?? row.usedCount ?? 0),
    active: row.active !== false && row.active !== 0,
    expiresAt: row.expires_at ?? row.expiresAt ?? null,
    createdAt: row.created_at ?? row.createdAt ?? new Date().toISOString(),
  };
}

function isCouponValid(c: CouponRecord): boolean {
  if (!c.active) return false;
  if (c.maxUses > 0 && c.usedCount >= c.maxUses) return false;
  if (c.expiresAt) {
    const exp = Date.parse(c.expiresAt);
    if (Number.isFinite(exp) && exp < Date.now()) return false;
  }
  return true;
}

async function listAllCoupons(): Promise<CouponRecord[]> {
  if (isTursoConfigured()) {
    try {
      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (db) {
        const rows = await db.select().from(crmCouponsOffload);
        if (rows.length > 0) {
          return rows.map((r) => normalizeCouponRow(r as unknown as Record<string, any>));
        }
      }
    } catch {
      // fallback below
    }
  }

  try {
    const { data, error } = await supabaseAdmin
      .from("crm_coupons")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && Array.isArray(data) && data.length > 0) {
      return data.map(normalizeCouponRow);
    }
  } catch {
    // fallback to memory
  }

  return memoryCoupons;
}

async function findCouponByCode(code: string): Promise<CouponRecord | null> {
  const clean = code.trim().toUpperCase();
  if (!clean) return null;
  const all = await listAllCoupons();
  const tursoHit = all.find((c) => c.code.toUpperCase() === clean);
  if (tursoHit) return tursoHit;

  if (process.env.TURSO_PRIMARY !== "true") {
    try {
      const { data, error } = await supabaseAdmin
        .from("crm_coupons")
        .select("*")
        .ilike("code", clean)
        .maybeSingle();
      if (!error && data) {
        return normalizeCouponRow(data);
      }
    } catch {
      // ignore
    }
  }
  return null;
}

async function ensureTursoSubscriptionsTable() {
  try {
    await ensureOffloadSchema();
    const client = getOffloadClient();
    if (!client) return null;
    await client.execute(
      `CREATE TABLE IF NOT EXISTS journal_subscriptions_offload (
        email TEXT PRIMARY KEY,
        plan TEXT NOT NULL,
        source TEXT NOT NULL,
        coupon_code TEXT,
        tx_hash TEXT,
        nowpayments_payment_id TEXT,
        started_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL
      )`
    );
    return client;
  } catch {
    return null;
  }
}

export async function getActiveSubscriptionForEmail(
  email: string
): Promise<ProSubscriptionRecord | null> {
  const clean = email.trim().toLowerCase();
  if (!clean) return null;

  if (clean === getOwnerEmail()) {
    return {
      email: clean,
      plan: "owner_full_access",
      source: "admin_grant",
      couponCode: "OWNER",
      txHash: null,
      nowpaymentsPaymentId: null,
      startedAt: "2018-01-01T00:00:00.000Z",
      expiresAt: "2099-12-31T23:59:59.000Z",
      active: true,
    };
  }

  const now = Date.now();

  try {
    const client = await ensureTursoSubscriptionsTable();
    if (client) {
      const rs = await client.execute({
        sql: `SELECT * FROM journal_subscriptions_offload WHERE lower(email) = ? LIMIT 1`,
        args: [clean],
      });
      const row = rs.rows?.[0] as Record<string, any> | undefined;
      if (row && Number(row.active) === 1 && row.expires_at && Date.parse(String(row.expires_at)) > now) {
        return {
          email: clean,
          plan: String(row.plan || "tradebook_10_monthly"),
          source: (row.source || "admin_grant") as ProSubscriptionRecord["source"],
          couponCode: row.coupon_code ? String(row.coupon_code) : null,
          txHash: row.tx_hash ? String(row.tx_hash) : null,
          nowpaymentsPaymentId: row.nowpayments_payment_id ? String(row.nowpayments_payment_id) : null,
          startedAt: String(row.started_at || new Date().toISOString()),
          expiresAt: String(row.expires_at),
          active: true,
        };
      }
      if (row && Number(row.active) === 0) {
        return null;
      }
    }
  } catch {
    // fallback to Supabase below
  }

  try {
    const { data } = await supabaseAdmin
      .from("journal_subscriptions")
      .select("*")
      .ilike("email", clean)
      .eq("status", "active")
      .maybeSingle();
    if (data && data.expires_at && Date.parse(data.expires_at) > now) {
      return {
        email: clean,
        plan: String(data.plan || "tradebook_10_monthly"),
        source: (data.source || "crypto") as ProSubscriptionRecord["source"],
        couponCode: data.coupon_code || null,
        txHash: data.tx_hash || null,
        nowpaymentsPaymentId: data.nowpayments_payment_id || null,
        startedAt: String(data.started_at || data.updated_at || new Date().toISOString()),
        expiresAt: String(data.expires_at),
        active: true,
      };
    }
  } catch {
    // Fall back to user_entitlements or memory cache
  }

  try {
    const { data: ent } = await supabaseAdmin
      .from("user_entitlements")
      .select("*")
      .ilike("email", clean)
      .eq("active", true)
      .order("expires_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (ent && ent.expires_at && Date.parse(ent.expires_at) > now) {
      return {
        email: clean,
        plan: "tradebook_10_monthly",
        source: (ent.source || "crypto") as ProSubscriptionRecord["source"],
        couponCode: ent.coupon_code || null,
        txHash: ent.tx_hash || null,
        startedAt: String(ent.granted_at || new Date().toISOString()),
        expiresAt: String(ent.expires_at),
        active: true,
      };
    }
  } catch {
    // non-fatal
  }

  const active = memorySubs.find(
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
  couponCode?: string | null,
  extra?: {
    txHash?: string | null;
    nowpaymentsPaymentId?: string | null;
    dodoPaymentId?: string | null;
    dodoSubscriptionId?: string | null;
    network?: string | null;
    lifetime?: boolean;
    productId?: string | null;
  }
): Promise<ProSubscriptionRecord> {
  const clean = email.trim().toLowerCase();
  const now = new Date();
  const existing = await getActiveSubscriptionForEmail(clean);
  const baseMs =
    existing && existing.active && Date.parse(existing.expiresAt) > now.getTime()
      ? Date.parse(existing.expiresAt)
      : now.getTime();
  const isAcademy = extra?.productId === "academy_full_99";
  const isLifetime = Boolean(extra?.lifetime || isAcademy);
  const expiresAt = isLifetime
    ? "2099-12-31T23:59:59.000Z"
    : new Date(baseMs + 30 * 24 * 60 * 60 * 1000).toISOString();

  const updated: ProSubscriptionRecord = {
    email: clean,
    plan: isAcademy ? "academy_full_99" : extra?.lifetime ? "tradebook_pro_lifetime" : "tradebook_10_monthly",
    source,
    couponCode: couponCode || null,
    txHash: extra?.txHash || null,
    nowpaymentsPaymentId: extra?.nowpaymentsPaymentId || null,
    startedAt: existing?.startedAt || now.toISOString(),
    expiresAt,
    active: true,
  };

  memorySubs = [updated, ...memorySubs.filter((s) => s.email.toLowerCase() !== clean)];

  try {
    const client = await ensureTursoSubscriptionsTable();
    if (client) {
      await client.execute({
        sql: `INSERT INTO journal_subscriptions_offload (email, plan, source, coupon_code, tx_hash, nowpayments_payment_id, started_at, expires_at, active, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
              ON CONFLICT(email) DO UPDATE SET
                plan = excluded.plan,
                source = excluded.source,
                coupon_code = excluded.coupon_code,
                tx_hash = excluded.tx_hash,
                nowpayments_payment_id = excluded.nowpayments_payment_id,
                expires_at = excluded.expires_at,
                active = 1,
                updated_at = excluded.updated_at`,
        args: [
          clean,
          updated.plan,
          updated.source,
          updated.couponCode,
          updated.txHash,
          updated.nowpaymentsPaymentId,
          updated.startedAt,
          updated.expiresAt,
          now.toISOString(),
        ],
      });
    }
  } catch {
    // non-fatal
  }

  try {
    await supabaseAdmin.from("journal_subscriptions").upsert(
      {
        email: clean,
        plan: updated.plan,
        source: updated.source,
        coupon_code: updated.couponCode,
        tx_hash: updated.txHash,
        nowpayments_payment_id: updated.nowpaymentsPaymentId,
        status: "active",
        started_at: updated.startedAt,
        expires_at: updated.expiresAt,
        updated_at: now.toISOString(),
      },
      { onConflict: "email" }
    );
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[SubscriptionController] journal_subscriptions upsert skipped");
  }

  try {
    const productSlug = isAcademy ? "academy_full_99" : "tradebook-pro-monthly";
    await supabaseAdmin.from("user_entitlements").insert({
      email: clean,
      product_slug: productSlug,
      source: updated.source,
      tx_hash: updated.txHash,
      network: extra?.network || null,
      coupon_code: updated.couponCode,
      nowpayments_payment_id: updated.nowpaymentsPaymentId,
      active: true,
      expires_at: updated.expiresAt,
    });
  } catch {
    // user_entitlements may enforce unique user_id on older schema; journal_subscriptions remains primary
  }

  return updated;
}

export const SubscriptionController = {
  getSubscriptionStatus: async (req: Request, res: Response) => {
    try {
      let email = String(req.query.email || "").trim().toLowerCase();
      const authHeader = req.headers.authorization;
      const token =
        typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")
          ? authHeader.slice(7).trim()
          : "";
      if (token) {
        const uRes = await supabaseAdmin.auth.getUser(token).catch(() => null);
        if (uRes?.data?.user?.email) {
          email = uRes.data.user.email.trim().toLowerCase();
        }
      }
      if (!email || !email.includes("@")) {
        return res.json({
          success: true,
          data: { unlocked: false, isOwner: false, subscription: null },
          error: null,
          meta: {},
        });
      }
      const isOwner = email === getOwnerEmail();
      const sub = await getActiveSubscriptionForEmail(email);
      return res.json({
        success: true,
        data: {
          unlocked: Boolean(isOwner || sub?.active),
          isOwner,
          subscription: sub,
        },
        error: null,
        meta: {},
      });
    } catch {
      return res.json({
        success: true,
        data: { unlocked: false, isOwner: false, subscription: null },
        error: null,
        meta: {},
      });
    }
  },

  validateCoupon: async (req: Request, res: Response) => {
    try {
      const code = String(req.query.code || req.body?.code || "").trim().toUpperCase();
      if (!code) {
        return res.status(400).json({ success: false, data: null, error: "Coupon code is required.", meta: {} });
      }
      const found = await findCouponByCode(code);
      if (!found || !isCouponValid(found)) {
        return res.status(404).json({
          success: false,
          data: null,
          error: "Coupon code is invalid, expired, or fully redeemed.",
          meta: {},
        });
      }
      const rawAmount = Number(req.body?.amount ?? req.query.amount);
      const baseAmountUsd = Number.isFinite(rawAmount) && rawAmount > 0
        ? rawAmount
        : req.body?.product_id === "academy_full_99"
          ? 99
          : 10;
      const finalAmountUsd = Math.max(0, Number((baseAmountUsd * (1 - found.discountPct / 100)).toFixed(2)));
      return res.json({
        success: true,
        data: {
          code: found.code,
          discountPct: found.discountPct,
          baseAmountUsd,
          finalAmountUsd,
          discountedPriceUsd: finalAmountUsd,
          freeUnlock: found.discountPct === 100,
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

      // 1. Attempt atomic Postgres RPC redemption first
      let redeemed = false;
      try {
        const { data: rpcData, error: rpcErr } = await supabaseAdmin.rpc("redeem_crm_coupon", {
          p_code: code,
          p_email: email,
          p_source: "coupon_redeem",
          p_require_full_discount: true,
        });
        if (!rpcErr && rpcData && typeof rpcData === "object") {
          const outcome = rpcData as { ok?: boolean; error?: string; status?: number };
          if (!outcome.ok) {
            return res.status(outcome.status || 400).json({
              success: false,
              data: null,
              error: outcome.error || "Invalid, expired, or exhausted coupon code.",
              meta: {},
            });
          }
          redeemed = true;
        }
      } catch {
        // Fallback below when RPC is not yet applied
      }

      if (!redeemed) {
        const idx = memoryCoupons.findIndex((c) => c.code.toUpperCase() === code);
        const coupon = idx >= 0 ? memoryCoupons[idx] : await findCouponByCode(code);
        if (!coupon || !isCouponValid(coupon)) {
          return res.status(404).json({
            success: false,
            data: null,
            error: "Invalid, expired, or exhausted coupon code.",
            meta: {},
          });
        }
        if (coupon.discountPct < 100) {
          return res.status(400).json({
            success: false,
            data: null,
            error: `Coupon ${coupon.code} gives ${coupon.discountPct}% off at crypto checkout.`,
            meta: {},
          });
        }
        const nextUsed = coupon.usedCount + 1;
        if (idx >= 0) {
          memoryCoupons[idx] = { ...coupon, usedCount: nextUsed };
        }
        try {
          await ensureOffloadSchema();
          const db = getOffloadDb();
          if (db) {
            await db
              .update(crmCouponsOffload)
              .set({ usedCount: nextUsed })
              .where(eq(crmCouponsOffload.code, coupon.code));
          }
        } catch {
          // ignore if Turso offline
        }
        try {
          await supabaseAdmin
            .from("crm_coupons")
            .update({ used_count: nextUsed, updated_at: new Date().toISOString() })
            .eq("code", coupon.code);
        } catch {
          // ignore
        }
      }

      const productId = typeof body.product_id === "string"
        ? body.product_id.trim()
        : typeof body.productId === "string"
        ? body.productId.trim()
        : "tradebook_10_pass";
      const sub = await grant30DaySubscription(email, "coupon", code, { productId });
      const ctx = extractRequestContext(req);
      const visitorId = typeof body.visitor_id === "string" ? body.visitor_id : undefined;

      void captureLead({
        email,
        full_name: email.split("@")[0],
        lead_type: "manual_10_pass",
        source_channel: "coupon_redeem",
        notes: `Tradebook Pro unlocked via 100% CRM coupon ${code}`,
        metadata: {
          coupon_code: code,
          expires_at: sub.expiresAt,
          visitor_id: visitorId || null,
          ip: ctx.ip,
          ip_hash: ctx.ipHash,
          country: ctx.country,
          city: ctx.city,
          user_agent: ctx.userAgent,
        },
      });
      void recordServerTelemetry(req, [
        { visitor_id: visitorId, email, event_type: "coupon_redeem", cta_label: code, path: "/journal" },
      ]);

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

  listCoupons: async (req: Request, res: Response) => {
    const access = await verifyCrmEndpointAccess(req, { permission: "coupons" });
    if (!access.ok) {
      return res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
    }
    const coupons = await listAllCoupons();
    return res.json({ success: true, data: coupons, error: null, meta: {} });
  },

  upsertCoupon: async (req: Request, res: Response) => {
    const access = await verifyCrmEndpointAccess(req, { permission: "coupons" });
    if (!access.ok) {
      return res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const code = String(body.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const discountPct = Math.min(100, Math.max(1, Number(body.discountPct ?? body.discount_pct ?? 20)));
    const maxUses = Math.max(0, Number(body.maxUses ?? body.max_uses ?? 100));
    const active = body.active !== false;
    const expiresAt = typeof body.expiresAt === "string" && body.expiresAt.trim() ? body.expiresAt.trim() : null;

    if (!code || code.length < 3) {
      return res.status(400).json({ success: false, data: null, error: "Coupon code must be at least 3 characters.", meta: {} });
    }

    const existing = await findCouponByCode(code);
    const nowIso = new Date().toISOString();
    const nextItem: CouponRecord = {
      code,
      discountPct,
      maxUses,
      usedCount: existing?.usedCount ?? 0,
      active,
      expiresAt,
      createdAt: existing?.createdAt || nowIso,
    };

    try {
      await supabaseAdmin.from("crm_coupons").upsert(
        {
          code: nextItem.code,
          discount_pct: nextItem.discountPct,
          max_uses: nextItem.maxUses,
          used_count: nextItem.usedCount,
          active: nextItem.active,
          expires_at: nextItem.expiresAt,
          updated_at: nowIso,
        },
        { onConflict: "code" }
      );
    } catch {
      // ignore if table offline
    }

    try {
      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (db) {
        await db
          .insert(crmCouponsOffload)
          .values({
            code: nextItem.code,
            discountPct: nextItem.discountPct,
            maxUses: nextItem.maxUses,
            usedCount: nextItem.usedCount,
            active: nextItem.active,
            expiresAt: nextItem.expiresAt,
            createdAt: nextItem.createdAt,
          })
          .onConflictDoUpdate({
            target: crmCouponsOffload.code,
            set: {
              discountPct: nextItem.discountPct,
              maxUses: nextItem.maxUses,
              active: nextItem.active,
              expiresAt: nextItem.expiresAt,
            },
          });
      }
    } catch {
      // ignore
    }

    memoryCoupons = [nextItem, ...memoryCoupons.filter((c) => c.code !== code)];
    return res.json({ success: true, data: nextItem, error: null, meta: {} });
  },

  deleteCoupon: async (req: Request, res: Response) => {
    const access = await verifyCrmEndpointAccess(req, { permission: "coupons" });
    if (!access.ok) {
      return res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
    }
    const code = String(req.params.code || "").trim().toUpperCase();
    try {
      await supabaseAdmin.from("crm_coupons").delete().ilike("code", code);
    } catch {
      // non-fatal
    }
    try {
      const db = getOffloadDb();
      if (db) await db.delete(crmCouponsOffload).where(eq(crmCouponsOffload.code, code));
    } catch {
      // non-fatal
    }
    memoryCoupons = memoryCoupons.filter((c) => c.code !== code);
    return res.json({ success: true, data: { deleted: code }, error: null, meta: {} });
  },

  listSubscriptions: async (req: Request, res: Response) => {
    const access = await verifyCrmEndpointAccess(req, { permission: "coupons" });
    if (!access.ok) {
      return res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
    }
    const rowsMap = new Map<string, ProSubscriptionRecord>();
    for (const s of memorySubs) rowsMap.set(s.email.toLowerCase(), s);
    try {
      const client = await ensureTursoSubscriptionsTable();
      if (client) {
        const rs = await client.execute(`SELECT * FROM journal_subscriptions_offload ORDER BY updated_at DESC LIMIT 200`);
        for (const r of rs.rows as any[]) {
          const em = String(r.email || "").toLowerCase();
          if (!em) continue;
          rowsMap.set(em, {
            email: em,
            plan: String(r.plan || "tradebook_10_monthly"),
            source: (r.source || "admin_grant") as ProSubscriptionRecord["source"],
            couponCode: r.coupon_code ? String(r.coupon_code) : null,
            txHash: r.tx_hash ? String(r.tx_hash) : null,
            nowpaymentsPaymentId: r.nowpayments_payment_id ? String(r.nowpayments_payment_id) : null,
            startedAt: String(r.started_at || r.updated_at || ""),
            expiresAt: String(r.expires_at || ""),
            active: Number(r.active) === 1,
          });
        }
      }
    } catch {
      // non-fatal
    }
    try {
      const { data, error } = await supabaseAdmin
        .from("journal_subscriptions")
        .select("*")
        .order("updated_at", { ascending: false })
        .limit(200);
      if (!error && Array.isArray(data)) {
        for (const row of data as any[]) {
          const em = String(row.email || "").toLowerCase();
          if (!em) continue;
          rowsMap.set(em, {
            email: em,
            plan: String(row.plan || "tradebook_10_monthly"),
            source: (row.source || "crypto") as ProSubscriptionRecord["source"],
            couponCode: row.coupon_code || null,
            txHash: row.tx_hash || null,
            nowpaymentsPaymentId: row.nowpayments_payment_id || null,
            startedAt: String(row.started_at || row.updated_at || ""),
            expiresAt: String(row.expires_at || ""),
            active: row.status === "active",
          });
        }
      }
    } catch {
      // fall through
    }
    return res.json({ success: true, data: Array.from(rowsMap.values()), error: null, meta: {} });
  },

  manageSubscription: async (req: Request, res: Response) => {
    const access = await verifyCrmEndpointAccess(req, { permission: "coupons" });
    if (!access.ok) {
      return res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const email = String(body.email || "").trim().toLowerCase();
    const action = String(body.action || "grant_30d");
    if (!email || !email.includes("@")) {
      return res.status(400).json({ success: false, data: null, error: "Valid email required.", meta: {} });
    }

    if (action === "revoke") {
      try {
        const client = await ensureTursoSubscriptionsTable();
        if (client) {
          await client.execute({
            sql: `UPDATE journal_subscriptions_offload SET active = 0, updated_at = ? WHERE lower(email) = ?`,
            args: [new Date().toISOString(), email],
          });
        }
      } catch {
        // non-fatal
      }
      try {
        await supabaseAdmin
          .from("journal_subscriptions")
          .update({ status: "revoked", updated_at: new Date().toISOString() })
          .ilike("email", email);
        await supabaseAdmin
          .from("user_entitlements")
          .update({ active: false, updated_at: new Date().toISOString() })
          .ilike("email", email);
      } catch {
        // non-fatal
      }
      memorySubs = memorySubs.map((s) => (s.email.toLowerCase() === email ? { ...s, active: false } : s));
      return res.json({ success: true, data: { email, active: false }, error: null, meta: {} });
    }

    const sub = await grant30DaySubscription(email, "admin_grant", null, {
      lifetime: action === "grant_lifetime",
    });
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
