import crypto from "node:crypto";
import { logger } from "../config";
import { supabaseAdmin } from "../utils/supabase";
import { captureLead } from "./leadIntakeService";
import { grant30DaySubscription } from "../controllers/SubscriptionController";

export type DodoEnv = "test" | "live";

export interface DodoStoredSettings {
  enabled: boolean;
  env: DodoEnv;
  tradebook_product_id: string;
  academy_product_id: string;
  updated_at?: string;
}

export interface DodoResolvedConfig extends DodoStoredSettings {
  api_key_configured: boolean;
  webhook_secret_configured: boolean;
  api_base_url: string;
}

export interface DodoOrderRecord {
  order_id: string;
  session_id: string | null;
  payment_id: string | null;
  subscription_id: string | null;
  email: string;
  full_name: string | null;
  product_id: string;
  dodo_product_id: string;
  amount_usd: number;
  coupon_code: string | null;
  env: DodoEnv;
  status: "pending" | "paid" | "failed" | "cancelled";
  checkout_url: string | null;
  created_at: string;
  updated_at: string;
}

const DODO_SETTINGS_KEY = "ifx_dodo_payments_v1";
const DODO_ORDERS_KEY = "ifx_dodo_orders_v1";

let memoryDodoSettings: DodoStoredSettings | null = null;
let memoryDodoOrders: DodoOrderRecord[] = [];

function detectEnvFromKey(apiKey: string): DodoEnv {
  const rawEnv = (process.env.DODO_PAYMENTS_ENV || "").trim().toLowerCase();
  if (rawEnv === "live" || rawEnv === "production") return "live";
  if (rawEnv === "test" || rawEnv === "sandbox") return "test";
  if (apiKey.startsWith("dodo_live_")) return "live";
  return "test";
}

export async function readDodoSettings(): Promise<DodoResolvedConfig> {
  const apiKey = (process.env.DODO_PAYMENTS_API_KEY || "").trim();
  const webhookSecret = (process.env.DODO_PAYMENTS_WEBHOOK_SECRET || "").trim();
  const defaultEnv = detectEnvFromKey(apiKey);
  const envTradebookId = (process.env.DODO_TRADEBOOK_PRODUCT_ID || "").trim();
  const envAcademyId = (process.env.DODO_ACADEMY_PRODUCT_ID || "").trim();

  let stored: Partial<DodoStoredSettings> = memoryDodoSettings || {};
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", DODO_SETTINGS_KEY)
      .maybeSingle();
    if (data?.value && typeof data.value === "object") {
      stored = data.value as Partial<DodoStoredSettings>;
      memoryDodoSettings = {
        enabled: stored.enabled !== false,
        env: stored.env === "live" ? "live" : stored.env === "test" ? "test" : defaultEnv,
        tradebook_product_id: String(stored.tradebook_product_id || envTradebookId).trim(),
        academy_product_id: String(stored.academy_product_id || envAcademyId).trim(),
        updated_at: stored.updated_at,
      };
    }
  } catch {
    // non-fatal fallback to env/memory
  }

  const resolvedEnv: DodoEnv =
    stored.env === "live" || stored.env === "test" ? stored.env : defaultEnv;
  const tradebookId = String(stored.tradebook_product_id || envTradebookId).trim();
  const academyId = String(stored.academy_product_id || envAcademyId).trim();
  const enabled = stored.enabled !== undefined ? Boolean(stored.enabled) : Boolean(apiKey);

  return {
    enabled,
    env: resolvedEnv,
    tradebook_product_id: tradebookId,
    academy_product_id: academyId,
    updated_at: stored.updated_at,
    api_key_configured: Boolean(apiKey),
    webhook_secret_configured: Boolean(webhookSecret),
    api_base_url:
      resolvedEnv === "live" ? "https://live.dodopayments.com" : "https://test.dodopayments.com",
  };
}

export async function saveDodoSettings(
  patch: Partial<DodoStoredSettings>
): Promise<DodoResolvedConfig> {
  const current = await readDodoSettings();
  const next: DodoStoredSettings = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : current.enabled,
    env: patch.env === "live" || patch.env === "test" ? patch.env : current.env,
    tradebook_product_id:
      typeof patch.tradebook_product_id === "string"
        ? patch.tradebook_product_id.trim()
        : current.tradebook_product_id,
    academy_product_id:
      typeof patch.academy_product_id === "string"
        ? patch.academy_product_id.trim()
        : current.academy_product_id,
    updated_at: new Date().toISOString(),
  };

  memoryDodoSettings = next;
  try {
    await supabaseAdmin
      .from("site_settings")
      .upsert(
        { key: DODO_SETTINGS_KEY, value: next, updated_at: next.updated_at },
        { onConflict: "key" }
      );
  } catch (err) {
    logger.warn({ err }, "Failed persisting Dodo settings to site_settings");
  }

  return readDodoSettings();
}

export async function listDodoOrders(): Promise<DodoOrderRecord[]> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("value")
      .eq("key", DODO_ORDERS_KEY)
      .maybeSingle();
    if (Array.isArray(data?.value)) {
      memoryDodoOrders = data.value as DodoOrderRecord[];
      return memoryDodoOrders;
    }
  } catch {
    // ignore
  }
  return memoryDodoOrders;
}

async function upsertDodoOrder(record: DodoOrderRecord): Promise<void> {
  const existing = await listDodoOrders();
  const filtered = existing.filter(
    (o) =>
      o.order_id !== record.order_id &&
      !(record.session_id && o.session_id === record.session_id)
  );
  const next = [record, ...filtered].slice(0, 100);
  memoryDodoOrders = next;

  try {
    await supabaseAdmin
      .from("site_settings")
      .upsert(
        { key: DODO_ORDERS_KEY, value: next, updated_at: new Date().toISOString() },
        { onConflict: "key" }
      );
  } catch (err) {
    logger.warn({ err }, "Failed persisting Dodo orders to site_settings");
  }
}

export async function createDodoCheckoutSession(opts: {
  email: string;
  fullName?: string;
  productId?: string;
  amountUsd?: number;
  couponCode?: string | null;
  returnBaseUrl: string;
  ref?: string | null;
  campaign?: string | null;
  channel?: string | null;
  sponsor?: string | null;
}): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  data?: {
    session_id: string;
    checkout_url: string;
    order_id: string;
    env: DodoEnv;
  };
}> {
  const apiKey = (process.env.DODO_PAYMENTS_API_KEY || "").trim();
  const cfg = await readDodoSettings();

  if (!apiKey) {
    return {
      ok: false,
      status: 503,
      error: "Dodo Payments API key (DODO_PAYMENTS_API_KEY) is not configured yet.",
    };
  }
  if (!cfg.enabled) {
    return {
      ok: false,
      status: 400,
      error: "Dodo Payments checkout is currently paused in CRM settings.",
    };
  }

  const normalizedProduct = (opts.productId || "tradebook_10_pass").trim();
  const dodoProductId =
    normalizedProduct === "academy_full_99"
      ? cfg.academy_product_id || cfg.tradebook_product_id
      : cfg.tradebook_product_id;

  if (!dodoProductId) {
    return {
      ok: false,
      status: 400,
      error: "Dodo Product ID (pdt_...) is not configured yet. Set it in CRM Payments or DODO_TRADEBOOK_PRODUCT_ID.",
    };
  }

  const orderId = `DODO-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const cleanEmail = opts.email.trim().toLowerCase();
  const returnPath = normalizedProduct === "academy_full_99" ? "/academy" : "/journal";
  const returnUrl = `${opts.returnBaseUrl}${returnPath}?dodo_status=success&order_id=${encodeURIComponent(orderId)}`;

  const payload: Record<string, unknown> = {
    product_cart: [{ product_id: dodoProductId, quantity: 1 }],
    customer: {
      email: cleanEmail,
      name: (opts.fullName || cleanEmail.split("@")[0] || "IFX Trader").slice(0, 80),
    },
    return_url: returnUrl,
    metadata: {
      order_id: orderId,
      product_id: normalizedProduct,
      email: cleanEmail,
      coupon_code: opts.couponCode || "",
      source: "ifxtrades_web",
      ref: opts.ref || "",
      campaign: opts.campaign || "",
      channel: opts.channel || "",
      sponsor: opts.sponsor || "",
    },
  };

  if (opts.couponCode) {
    payload.discount_code = opts.couponCode;
  }

  try {
    const resp = await fetch(`${cfg.api_base_url}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });

    const json: any = await resp.json().catch(() => null);
    if (!resp.ok || !json?.checkout_url || !json?.session_id) {
      const msg =
        json?.message ||
        json?.error ||
        `Dodo Payments checkout creation failed (${resp.status})`;
      return { ok: false, status: resp.status >= 400 ? resp.status : 502, error: msg };
    }

    const nowIso = new Date().toISOString();
    await upsertDodoOrder({
      order_id: orderId,
      session_id: String(json.session_id),
      payment_id: null,
      subscription_id: null,
      email: cleanEmail,
      full_name: opts.fullName || null,
      product_id: normalizedProduct,
      dodo_product_id: dodoProductId,
      amount_usd: Number(opts.amountUsd || (normalizedProduct === "academy_full_99" ? 99 : 10)),
      coupon_code: opts.couponCode || null,
      env: cfg.env,
      status: "pending",
      checkout_url: String(json.checkout_url),
      created_at: nowIso,
      updated_at: nowIso,
    });

    void captureLead({
      email: cleanEmail,
      full_name: opts.fullName || cleanEmail.split("@")[0],
      lead_type: "manual_10_pass",
      source_channel: opts.channel || "dodo_checkout",
      campaign_slug: opts.campaign || undefined,
      sponsor_id: opts.sponsor || undefined,
      ref: opts.ref || undefined,
      notes: `Initiated Dodo Payments (${cfg.env}) checkout ${orderId} [${json.session_id}]`,
      metadata: {
        order_id: orderId,
        session_id: json.session_id,
        product_id: normalizedProduct,
        ref: opts.ref || null,
        campaign: opts.campaign || null,
        channel: opts.channel || null,
        sponsor: opts.sponsor || null,
      },
    }).catch(() => {});

    return {
      ok: true,
      status: 200,
      data: {
        session_id: String(json.session_id),
        checkout_url: String(json.checkout_url),
        order_id: orderId,
        env: cfg.env,
      },
    };
  } catch (err: any) {
    logger.error({ err: err?.message }, "Dodo Payments checkout session request failed");
    return {
      ok: false,
      status: 502,
      error: err?.message || "Unable to reach Dodo Payments gateway.",
    };
  }
}

export function verifyDodoWebhookSignature(opts: {
  rawBody: string;
  webhookId: string;
  webhookTimestamp: string;
  webhookSignature: string;
  secret: string;
}): boolean {
  if (!opts.rawBody || !opts.webhookId || !opts.webhookTimestamp || !opts.webhookSignature || !opts.secret) {
    return false;
  }

  const tsNum = Number(opts.webhookTimestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }

  const rawSecret = opts.secret.startsWith("whsec_")
    ? opts.secret.slice("whsec_".length)
    : opts.secret;
  const keyBytes = Buffer.from(rawSecret, "base64");
  const signedPayload = `${opts.webhookId}.${opts.webhookTimestamp}.${opts.rawBody}`;
  const expectedB64 = crypto.createHmac("sha256", keyBytes).update(signedPayload).digest("base64");
  const expectedBuf = Buffer.from(expectedB64, "utf8");

  const candidates = opts.webhookSignature
    .split(" ")
    .map((part) => part.trim())
    .filter(Boolean);

  for (const candidate of candidates) {
    const [, sigValue] = candidate.split(",");
    if (!sigValue) continue;
    const actualBuf = Buffer.from(sigValue, "utf8");
    if (actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}

export async function processDodoWebhookEvent(event: Record<string, any>): Promise<{
  handled: boolean;
  event_type: string;
  status_updated: string;
}> {
  const eventType = String(event.type || event.event_type || "").trim().toLowerCase();
  const data = (event.data && typeof event.data === "object" ? event.data : {}) as Record<string, any>;
  const metadata = (data.metadata && typeof data.metadata === "object" ? data.metadata : {}) as Record<string, any>;

  const customer = (data.customer && typeof data.customer === "object" ? data.customer : {}) as Record<string, any>;
  const email = String(customer.email || metadata.email || "").trim().toLowerCase();
  const fullName = typeof customer.name === "string" ? customer.name : null;
  const paymentId = String(data.payment_id || "").trim() || null;
  const subscriptionId = String(data.subscription_id || "").trim() || null;
  const sessionId = String(data.checkout_session_id || metadata.session_id || "").trim() || null;
  const orderId = String(metadata.order_id || paymentId || subscriptionId || `DODO-WH-${Date.now()}`).trim();
  const productId = String(metadata.product_id || "tradebook_10_pass").trim();
  const totalAmountCents = Number(data.total_amount || data.recurring_pre_tax_amount || 0);
  const amountUsd = totalAmountCents > 0 ? Number((totalAmountCents / 100).toFixed(2)) : productId === "academy_full_99" ? 99 : 10;

  const isSuccess =
    eventType === "payment.succeeded" ||
    eventType === "subscription.active" ||
    eventType === "subscription.renewed";
  const isFailure = eventType === "payment.failed";
  const isCancel = eventType === "subscription.cancelled" || eventType === "subscription.expired";

  const status: DodoOrderRecord["status"] = isSuccess
    ? "paid"
    : isFailure
    ? "failed"
    : isCancel
    ? "cancelled"
    : "pending";

  const existing = await listDodoOrders();
  const prior = existing.find((o) => o.order_id === orderId || (sessionId && o.session_id === sessionId));
  const nowIso = new Date().toISOString();

  await upsertDodoOrder({
    order_id: prior?.order_id || orderId,
    session_id: prior?.session_id || sessionId,
    payment_id: paymentId || prior?.payment_id || null,
    subscription_id: subscriptionId || prior?.subscription_id || null,
    email: email || prior?.email || "",
    full_name: fullName || prior?.full_name || null,
    product_id: prior?.product_id || productId,
    dodo_product_id: String(data.product_id || prior?.dodo_product_id || ""),
    amount_usd: amountUsd || prior?.amount_usd || 10,
    coupon_code: (metadata.coupon_code as string) || prior?.coupon_code || null,
    env: prior?.env || "live",
    status,
    checkout_url: prior?.checkout_url || null,
    created_at: prior?.created_at || nowIso,
    updated_at: nowIso,
  });

  if (isSuccess && (email || prior?.email)) {
    const targetEmail = email || prior?.email || "";
    await grant30DaySubscription(targetEmail, "dodo", null, {
      dodoPaymentId: paymentId,
      dodoSubscriptionId: subscriptionId,
      productId,
      lifetime: productId === "academy_full_99",
    }).catch((err) => logger.warn({ err }, "Failed granting subscription from Dodo webhook"));

    void captureLead({
      email: targetEmail,
      full_name: fullName || targetEmail.split("@")[0],
      lead_type: "manual_10_pass",
      source_channel: (typeof metadata.channel === "string" && metadata.channel) || "dodo_webhook",
      campaign_slug: (typeof metadata.campaign === "string" && metadata.campaign) || undefined,
      sponsor_id: (typeof metadata.sponsor === "string" && metadata.sponsor) || undefined,
      ref: (typeof metadata.ref === "string" && metadata.ref) || undefined,
      tx_hash: paymentId || subscriptionId || orderId,
      notes: `Dodo Payments ${eventType} confirmed ($${amountUsd})`,
      metadata: {
        order_id: orderId,
        payment_id: paymentId,
        subscription_id: subscriptionId,
        event_type: eventType,
        ref: (typeof metadata.ref === "string" && metadata.ref) || null,
        campaign: (typeof metadata.campaign === "string" && metadata.campaign) || null,
        channel: (typeof metadata.channel === "string" && metadata.channel) || null,
        sponsor: (typeof metadata.sponsor === "string" && metadata.sponsor) || null,
      },
    }).catch(() => {});
  }

  return { handled: isSuccess || isFailure || isCancel, event_type: eventType, status_updated: status };
}
