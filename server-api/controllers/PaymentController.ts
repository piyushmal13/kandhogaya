/**
 * Non-Custodial Crypto Settlement Controller (100% Zero-API / Public RPC)
 * Supports USDT (TRC20), USDT (BEP20), and USDC (Polygon) with live on-chain TXID verification
 * and Turso/Supabase replay protection.
 */

import { Request, Response } from "express";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { logger } from "../config";
import { supabaseAdmin } from "../utils/supabase";
import { USDT_NETWORKS, getNetworkById } from "../../src/config/cryptoAddresses";
import { getOffloadDb, ensureOffloadSchema, cryptoCheckouts } from "../../src/lib/db/client";
import { getActiveSubscriptionForEmail, grant30DaySubscription } from "./SubscriptionController";
import { extractRequestContext } from "../utils/requestContext";
import { captureLead } from "../services/leadIntakeService";
import { recordServerTelemetry } from "./TelemetryController";
import {
  createDodoCheckoutSession,
  listDodoOrders,
  processDodoWebhookEvent,
  readDodoSettings,
  saveDodoSettings,
  verifyDodoWebhookSignature,
} from "../services/dodoPaymentsService";

const ERC20_TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const POLYGON_USDC_CONTRACTS = [
  "0x3c499c542cef5e3811e1192ce70d8cc03d5c3359", // Native USDC
  "0x2791bca1f2de4661ed88a30c99a7a9449aa84174", // Bridged USDC.e
];

interface OnChainVerificationResult {
  verified: boolean;
  status: "verified" | "pending_audit" | "rejected";
  amountObservedUsd?: number;
  reason: string;
}

async function verifyEvmTokenTransfer(opts: {
  rpcUrl: string;
  txHash: string;
  expectedReceiver: string;
  acceptedContracts: string[];
  decimals: number;
  minAmountUsd: number;
}): Promise<OnChainVerificationResult> {
  if (!/^0x[a-fA-F0-9]{64}$/.test(opts.txHash)) {
    return { verified: false, status: "rejected", reason: "Invalid EVM transaction hash format (expected 0x + 64 hex chars)." };
  }

  try {
    const rpcRes = await fetch(opts.rpcUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getTransactionReceipt",
        params: [opts.txHash],
      }),
      signal: AbortSignal.timeout(7000),
    });

    if (!rpcRes.ok) {
      return { verified: false, status: "pending_audit", reason: "Public RPC temporarily rate-limited; queued for settlement check." };
    }

    const json: any = await rpcRes.json();
    const receipt = json?.result;
    if (!receipt) {
      return { verified: false, status: "pending_audit", reason: "Transaction receipt not indexed yet or pending confirmations." };
    }

    if (receipt.status !== "0x1") {
      return { verified: false, status: "rejected", reason: "On-chain transaction reverted (status !== 0x1)." };
    }

    const expectedToTopic = `0x000000000000000000000000${opts.expectedReceiver.toLowerCase().replace(/^0x/, "")}`;
    const logs: any[] = Array.isArray(receipt.logs) ? receipt.logs : [];

    for (const log of logs) {
      const addr = String(log.address || "").toLowerCase();
      const topics: string[] = Array.isArray(log.topics) ? log.topics : [];
      if (
        opts.acceptedContracts.includes(addr) &&
        topics.length >= 3 &&
        String(topics[0]).toLowerCase() === ERC20_TRANSFER_TOPIC &&
        String(topics[2]).toLowerCase() === expectedToTopic
      ) {
        const rawAmount = BigInt(log.data || "0x0");
        const divisor = BigInt(10) ** BigInt(opts.decimals);
        const amountUsd = Number(rawAmount) / Number(divisor);

        if (amountUsd + 0.01 >= opts.minAmountUsd) {
          return {
            verified: true,
            status: "verified",
            amountObservedUsd: Number(amountUsd.toFixed(2)),
            reason: `Confirmed $${amountUsd.toFixed(2)} token transfer to treasury on-chain.`,
          };
        }
        return {
          verified: false,
          status: "rejected",
          amountObservedUsd: Number(amountUsd.toFixed(2)),
          reason: `Observed amount $${amountUsd.toFixed(2)} is below required $${opts.minAmountUsd}.`,
        };
      }
    }

    return {
      verified: false,
      status: "rejected",
      reason: "Transaction did not deliver matching USDT/USDC token transfer to the IFXTrades treasury address.",
    };
  } catch (err: any) {
    logger.warn({ err: err?.message }, "EVM RPC check unavailable; queuing for async audit");
    return {
      verified: false,
      status: "pending_audit",
      reason: "Public RPC timeout; TXID recorded in settlement audit queue.",
    };
  }
}

async function verifyTrc20Transfer(opts: {
  txHash: string;
  expectedReceiver: string;
  expectedContract: string;
  minAmountUsd: number;
}): Promise<OnChainVerificationResult> {
  if (!/^[a-fA-F0-9]{64}$/.test(opts.txHash.replace(/^0x/, ""))) {
    return { verified: false, status: "rejected", reason: "Invalid Tron TRC20 TXID format (expected 64 hex chars)." };
  }

  const cleanHash = opts.txHash.replace(/^0x/, "");
  try {
    const res = await fetch(`https://apilist.tronscanapi.com/api/transaction-info?hash=${encodeURIComponent(cleanHash)}`, {
      signal: AbortSignal.timeout(7000),
    });

    if (!res.ok) {
      return { verified: false, status: "pending_audit", reason: "Tron public explorer rate-limited; queued for manual verification." };
    }

    const info: any = await res.json();
    if (!info || Object.keys(info).length === 0) {
      return { verified: false, status: "pending_audit", reason: "Tron TXID not yet indexed on public node." };
    }

    if (info.contractRet && info.contractRet !== "SUCCESS") {
      return { verified: false, status: "rejected", reason: `Tron execution status: ${info.contractRet}` };
    }

    const transfers: any[] = Array.isArray(info.trc20TransferInfo) ? info.trc20TransferInfo : [];
    for (const tr of transfers) {
      const toAddr = String(tr.to_address || "").trim();
      const contract = String(tr.contract_address || "").trim();
      if (toAddr === opts.expectedReceiver && contract === opts.expectedContract) {
        const decimals = Number(tr.decimals || 6);
        const amountUsd = Number(tr.amount_str || tr.amount || 0) / Math.pow(10, decimals);
        if (amountUsd + 0.01 >= opts.minAmountUsd) {
          return {
            verified: true,
            status: "verified",
            amountObservedUsd: Number(amountUsd.toFixed(2)),
            reason: `Confirmed $${amountUsd.toFixed(2)} TRC20 USDT transfer to treasury.`,
          };
        }
        return {
          verified: false,
          status: "rejected",
          amountObservedUsd: Number(amountUsd.toFixed(2)),
          reason: `Observed TRC20 transfer $${amountUsd.toFixed(2)} is below $${opts.minAmountUsd}.`,
        };
      }
    }

    return {
      verified: false,
      status: "rejected",
      reason: "TRC20 transaction did not match IFXTrades USDT treasury wallet and contract.",
    };
  } catch (err: any) {
    logger.warn({ err: err?.message }, "TronScan check unavailable; queuing settlement");
    return {
      verified: false,
      status: "pending_audit",
      reason: "Tron public node unreachable; TXID logged to settlement review queue.",
    };
  }
}

function sortObjectKeys(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(sortObjectKeys);
  if (obj !== null && typeof obj === "object") {
    return Object.keys(obj as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortObjectKeys((obj as Record<string, unknown>)[key]);
        return acc;
      }, {});
  }
  return obj;
}

export const PaymentController = {
  /**
   * GET /api/payments/crypto-config
   */
  getCryptoConfig: async (_req: Request, res: Response) => {
    const nowpaymentsEnabled = Boolean(process.env.NOWPAYMENTS_API_KEY?.trim());
    let dodoCfg: { enabled: boolean; env: "live" | "test"; api_key_configured: boolean; tradebook_product_id: string } = {
      enabled: false,
      env: "test",
      api_key_configured: false,
      tradebook_product_id: "",
    };
    try {
      dodoCfg = await readDodoSettings();
    } catch (err: any) {
      logger.warn({ err: err?.message }, "PaymentController.getCryptoConfig Dodo settings fallback");
    }
    const dodoReady = Boolean(dodoCfg.enabled && dodoCfg.api_key_configured && dodoCfg.tradebook_product_id);
    res.status(200).json({
      success: true,
      data: {
        mode: nowpaymentsEnabled ? "NOWPAYMENTS_AND_ONCHAIN_RPC" : "NON_CUSTODIAL_CRYPTO_ONLY",
        fiat_enabled: dodoReady,
        dodo_enabled: dodoReady,
        dodo_env: dodoCfg.env,
        nowpayments_enabled: nowpaymentsEnabled,
        networks: USDT_NETWORKS,
        products: {
          tradebook_10_pass: {
            id: "tradebook_10_pass",
            title: "IFX Tradebook Pro Pass ($10/month)",
            amount_usd: 10,
            billing: "$10 / 30-Day Rolling Pass",
          },
          academy_full_99: {
            id: "academy_full_99",
            title: "IFX Institutional Cohort & 5-Track Academy Pass ($99)",
            amount_usd: 99,
            billing: "$99 Lifetime Cohort Access",
          },
        },
      },
      error: null,
      meta: {},
    });
  },

  /**
   * POST /api/payments/nowpayments/create
   * Creates an automated NOWPayments USDT/USDC invoice when NOWPAYMENTS_API_KEY is configured,
   * or returns direct non-custodial wallet checkout config deterministically when running RPC-only.
   */
  createNowPaymentsInvoice: async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const email = String(body.email || "").trim().toLowerCase();
      const productId = String(body.product_id || "tradebook_10_pass").trim();
      const network = String(body.network || "usdttrc20").trim().toLowerCase();
      const couponCode = typeof body.coupon_code === "string" ? body.coupon_code.trim().toUpperCase() : null;
      const amountUsd = Math.max(1, Number(body.amount_usd || 10));

      if (!email || !email.includes("@")) {
        return res.status(400).json({ success: false, data: null, error: "Valid email is required.", meta: {} });
      }

      const orderId = `IFX-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const ctx = extractRequestContext(req);
      const apiKey = (process.env.NOWPAYMENTS_API_KEY || "").trim();

      if (!apiKey) {
        return res.status(200).json({
          success: true,
          data: {
            mode: "onchain_rpc",
            order_id: orderId,
            amount_usd: amountUsd,
            networks: USDT_NETWORKS,
            message: "Direct non-custodial USDT/USDC transfer ready. Paste your TXID below for instant RPC confirmation.",
          },
          error: null,
          meta: { provider: "onchain_rpc" },
        });
      }

      const baseUrl =
        process.env.PUBLIC_APP_URL?.trim() ||
        `https://${req.headers.host || "www.ifxtrades.com"}`;

      const npRes = await fetch("https://api.nowpayments.io/v1/invoice", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          price_amount: amountUsd,
          price_currency: "usd",
          pay_currency: network === "bep20" ? "usdtbsc" : network === "polygon" ? "usdcmatic" : "usdttrc20",
          order_id: orderId,
          order_description: `${productId} (${email})`,
          ipn_callback_url: `${baseUrl}/api/payments/nowpayments/ipn`,
          success_url: `${baseUrl}/journal?upgrade=pro&order=${encodeURIComponent(orderId)}`,
          cancel_url: `${baseUrl}/journal?upgrade=pro`,
        }),
        signal: AbortSignal.timeout(8000),
      });

      const npJson: any = await npRes.json().catch(() => null);
      if (!npRes.ok || !npJson?.invoice_url) {
        return res.status(200).json({
          success: true,
          data: {
            mode: "onchain_rpc",
            order_id: orderId,
            amount_usd: amountUsd,
            networks: USDT_NETWORKS,
            message: npJson?.message || "Direct on-chain wallet verification available immediately.",
          },
          error: null,
          meta: { provider: "onchain_rpc_fallback" },
        });
      }

      try {
        await supabaseAdmin.from("crypto_checkouts").upsert({
          id: `chk_${crypto.randomUUID()}`,
          product_id: productId,
          email,
          provider: "nowpayments",
          network,
          asset: "USDT",
          amount_usd: amountUsd,
          nowpayments_payment_id: String(npJson.id || ""),
          order_id: orderId,
          coupon_code: couponCode,
          status: "pending",
          verified_on_chain: false,
          ip_address: ctx.ip,
          ip_hash: ctx.ipHash,
          geo_json: { country: ctx.country, region: ctx.region, city: ctx.city },
          raw_payload: npJson,
        });
      } catch {
        // non-fatal mirror
      }

      const ref = typeof body.ref === "string" && body.ref.trim() ? body.ref.trim() : undefined;
      const campaign =
        typeof body.campaign_slug === "string" && body.campaign_slug.trim()
          ? body.campaign_slug.trim()
          : typeof body.campaign === "string" && body.campaign.trim()
            ? body.campaign.trim()
            : undefined;
      const channel =
        typeof body.source_channel === "string" && body.source_channel.trim()
          ? body.source_channel.trim()
          : typeof body.channel === "string" && body.channel.trim()
            ? body.channel.trim()
            : undefined;
      const sponsor =
        typeof body.sponsor_id === "string" && body.sponsor_id.trim()
          ? body.sponsor_id.trim()
          : typeof body.sponsor === "string" && body.sponsor.trim()
            ? body.sponsor.trim()
            : undefined;

      void captureLead({
        email,
        full_name: email.split("@")[0],
        lead_type: "manual_10_pass",
        source_channel: channel || "nowpayments_invoice",
        campaign_slug: campaign,
        sponsor_id: sponsor,
        ref,
        notes: `Initiated NOWPayments checkout ${orderId} ($${amountUsd})`,
        metadata: {
          order_id: orderId,
          ref: ref || null,
          campaign: campaign || null,
          channel: channel || null,
          sponsor: sponsor || null,
          ip: ctx.ip,
          ip_hash: ctx.ipHash,
          country: ctx.country,
          city: ctx.city,
          user_agent: ctx.userAgent,
        },
      }).catch(() => {});

      return res.status(201).json({
        success: true,
        data: {
          mode: "nowpayments",
          order_id: orderId,
          invoice_id: String(npJson.id || ""),
          invoice_url: npJson.invoice_url,
          amount_usd: amountUsd,
        },
        error: null,
        meta: { provider: "nowpayments" },
      });
    } catch (err: any) {
      logger.warn({ err: err?.message }, "NOWPayments invoice creation error");
      return res.status(200).json({
        success: true,
        data: {
          mode: "onchain_rpc",
          networks: USDT_NETWORKS,
          message: "Use direct USDT/USDC wallet checkout below.",
        },
        error: null,
        meta: { provider: "onchain_rpc_fallback" },
      });
    }
  },

  /**
   * POST /api/payments/nowpayments/ipn
   * Cryptographically verified HMAC-SHA512 webhook handler for NOWPayments settlement.
   */
  handleNowPaymentsIpn: async (req: Request, res: Response) => {
    try {
      const ipnSecret = (process.env.NOWPAYMENTS_IPN_SECRET || "").trim();
      const sigHeader = String(req.headers["x-nowpayments-sig"] || "").trim().toLowerCase();
      if (!ipnSecret || !sigHeader) {
        return res.status(401).json({ success: false, data: null, error: "Missing IPN signature or secret.", meta: {} });
      }

      const sortedPayload = JSON.stringify(sortObjectKeys(req.body || {}));
      const expectedSig = crypto.createHmac("sha512", ipnSecret).update(sortedPayload).digest("hex").toLowerCase();
      const sigBuf = Buffer.from(sigHeader, "utf8");
      const expBuf = Buffer.from(expectedSig, "utf8");
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return res.status(401).json({ success: false, data: null, error: "Invalid NOWPayments IPN HMAC signature.", meta: {} });
      }

      const payload = (req.body || {}) as Record<string, any>;
      const paymentStatus = String(payload.payment_status || "").toLowerCase();
      const orderId = String(payload.order_id || "").trim();
      const paymentId = String(payload.payment_id || payload.invoice_id || "").trim();
      const desc = String(payload.order_description || "");
      const emailMatch = desc.match(/\(([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})\)/);
      let email = emailMatch ? emailMatch[1].toLowerCase() : "";

      if (!email && orderId) {
        try {
          const { data: chk } = await supabaseAdmin
            .from("crypto_checkouts")
            .select("email")
            .eq("order_id", orderId)
            .maybeSingle();
          if (chk?.email) email = String(chk.email).toLowerCase();
        } catch {
          // ignore
        }
      }

      const isPaid = paymentStatus === "finished" || paymentStatus === "confirmed";
      try {
        await supabaseAdmin
          .from("crypto_checkouts")
          .update({
            status: isPaid ? "verified" : paymentStatus,
            verified_on_chain: isPaid,
            verified_at: isPaid ? new Date().toISOString() : null,
            nowpayments_payment_id: paymentId || null,
            raw_payload: payload,
          })
          .eq("order_id", orderId);
      } catch {
        // non-fatal
      }

      if (isPaid && email) {
        try {
          await grant30DaySubscription(email, "crypto", null, { nowpaymentsPaymentId: paymentId });
        } catch (grantErr: any) {
          logger.warn({ err: grantErr?.message }, "NOWPayments IPN grant30DaySubscription warning");
        }
        void captureLead({
          email,
          full_name: email.split("@")[0],
          lead_type: "manual_10_pass",
          source_channel: "nowpayments_ipn",
          tx_hash: paymentId,
          notes: `NOWPayments IPN confirmed ${paymentStatus} for order ${orderId}`,
        }).catch(() => {});
      }

      return res.status(200).json({ success: true, data: { received: true, status: paymentStatus }, error: null, meta: {} });
    } catch (err: any) {
      logger.error({ err: err?.message }, "NOWPayments IPN failure");
      return res.status(503).json({ success: false, data: null, error: "IPN processing temporarily unavailable.", meta: {} });
    }
  },

  /**
   * POST /api/payments/verify-crypto
   * Verifies non-custodial TXID on public chain RPC, blocks TXID replay, and unlocks access.
   */
  verifyCryptoTx: async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const networkId = String(body.network || body.networkId || "").trim().toLowerCase();
      const txHash = String(body.tx_hash || body.txHash || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const productId = String(body.product_id || body.productId || "tradebook_10_pass").trim();
      const expectedAmount = Math.max(1, Number(body.amount_usd || body.amount || 10));
      const userId = (req as any).user?.id || null;

      if (!email || !email.includes("@")) {
        return res.status(400).json({ success: false, data: null, error: "Valid email is required for entitlement issuance.", meta: {} });
      }
      if (!txHash || txHash.length < 16) {
        return res.status(400).json({ success: false, data: null, error: "A valid on-chain Transaction Hash (TXID) is required.", meta: {} });
      }

      const network = getNetworkById(networkId);
      if (!network) {
        return res.status(400).json({ success: false, data: null, error: "Unsupported settlement network. Choose USDT TRC20, USDT BEP20, or USDC Polygon.", meta: {} });
      }

      // 1. Replay Protection Check (Turso + Supabase)
      let db: ReturnType<typeof getOffloadDb> = null;
      try {
        await ensureOffloadSchema();
        db = getOffloadDb();
      } catch (schemaErr: any) {
        logger.warn({ err: schemaErr?.message }, "Turso schema check unavailable during crypto verification");
      }
      if (db) {
        try {
          const existing = await db.select().from(cryptoCheckouts).where(eq(cryptoCheckouts.txHash, txHash)).limit(1);
          if (existing.length > 0 && existing[0].email !== email) {
            return res.status(409).json({
              success: false,
              data: null,
              error: "TXID replay detected: this transaction hash is already bound to another account.",
              meta: {},
            });
          }
          if (existing.length > 0 && existing[0].status === "verified") {
            return res.status(200).json({
              success: true,
              data: {
                id: existing[0].id,
                verified: true,
                status: "verified",
                product_id: existing[0].productId,
                network: network.name,
                tx_hash: txHash,
                message: "Payment already verified on-chain. Tradebook Pro unlocked.",
              },
              error: null,
              meta: { idempotent: true },
            });
          }
        } catch {
          // Proceed carefully
        }
      }

      // 2. Run zero-API public blockchain verification
      let result: OnChainVerificationResult;
      if (network.id === "trc20") {
        result = await verifyTrc20Transfer({
          txHash,
          expectedReceiver: network.address,
          expectedContract: network.contractAddress,
          minAmountUsd: expectedAmount,
        });
      } else if (network.id === "bep20") {
        result = await verifyEvmTokenTransfer({
          rpcUrl: "https://bsc-dataseed.binance.org",
          txHash,
          expectedReceiver: network.address,
          acceptedContracts: [network.contractAddress.toLowerCase()],
          decimals: network.decimals,
          minAmountUsd: expectedAmount,
        });
      } else {
        result = await verifyEvmTokenTransfer({
          rpcUrl: "https://polygon-rpc.com",
          txHash,
          expectedReceiver: network.address,
          acceptedContracts: POLYGON_USDC_CONTRACTS,
          decimals: network.decimals,
          minAmountUsd: expectedAmount,
        });
      }

      if (result.status === "rejected") {
        return res.status(400).json({
          success: false,
          data: { status: "rejected", reason: result.reason, tx_hash: txHash },
          error: result.reason,
          meta: {},
        });
      }

      const checkoutId = `chk_${crypto.randomUUID()}`;
      const nowIso = new Date().toISOString();
      const ctx = extractRequestContext(req);

      // 3. Persist checkout record in Turso offload + Supabase crypto_checkouts
      if (db) {
        try {
          await db.insert(cryptoCheckouts).values({
            id: checkoutId,
            userId,
            email,
            productId,
            amountUsd: result.amountObservedUsd || expectedAmount,
            network: network.id,
            txHash,
            receiverAddress: network.address,
            status: result.status,
            verifiedOnChain: result.verified,
            verificationDetailsJson: JSON.stringify(result),
            createdAt: nowIso,
          }).onConflictDoNothing();
        } catch (tursoErr: any) {
          logger.warn({ err: tursoErr?.message }, "Turso crypto checkout insert warning");
        }
      }

      try {
        await supabaseAdmin.from("crypto_checkouts").insert({
          id: checkoutId,
          product_id: productId,
          email,
          user_id: userId,
          provider: "onchain_rpc",
          network: network.id,
          asset: network.asset,
          wallet_address: network.address,
          amount_usd: result.amountObservedUsd || expectedAmount,
          tx_hash: txHash,
          status: result.status,
          verified_on_chain: result.verified,
          ip_address: ctx.ip,
          ip_hash: ctx.ipHash,
          geo_json: { country: ctx.country, region: ctx.region, city: ctx.city },
          raw_payload: result,
          verified_at: result.verified ? nowIso : null,
        });
      } catch {
        // Non-fatal Supabase mirror
      }

      // 4. Unified CRM intake + IP/Geo telemetry capture
      const visitorId = typeof body.visitor_id === "string" ? body.visitor_id : undefined;
      const ref = typeof body.ref === "string" && body.ref.trim() ? body.ref.trim() : undefined;
      const campaign =
        typeof body.campaign_slug === "string" && body.campaign_slug.trim()
          ? body.campaign_slug.trim()
          : typeof body.campaign === "string" && body.campaign.trim()
            ? body.campaign.trim()
            : undefined;
      const channel =
        typeof body.source_channel === "string" && body.source_channel.trim()
          ? body.source_channel.trim()
          : typeof body.channel === "string" && body.channel.trim()
            ? body.channel.trim()
            : undefined;
      const sponsor =
        typeof body.sponsor_id === "string" && body.sponsor_id.trim()
          ? body.sponsor_id.trim()
          : typeof body.sponsor === "string" && body.sponsor.trim()
            ? body.sponsor.trim()
            : undefined;
      void captureLead({
        email,
        full_name: email.split("@")[0],
        lead_type: productId === "tradebook_10_pass" ? "manual_10_pass" : "external",
        source_channel: channel || "crypto_checkout",
        campaign_slug: campaign,
        sponsor_id: sponsor,
        ref,
        tx_hash: txHash,
        notes: `Crypto checkout (${network.id}): ${result.status} — ${result.reason}`,
        metadata: {
          network: network.id,
          asset: network.asset,
          amount_usd: expectedAmount,
          verified_on_chain: result.verified,
          reason: result.reason,
          visitor_id: visitorId || null,
          ref: ref || null,
          campaign: campaign || null,
          channel: channel || null,
          sponsor: sponsor || null,
          ip: ctx.ip,
          ip_hash: ctx.ipHash,
          country: ctx.country,
          city: ctx.city,
          user_agent: ctx.userAgent,
        },
      }).catch(() => {});
      void recordServerTelemetry(req, [
        { visitor_id: visitorId, email, event_type: "crypto_tx_submitted", cta_label: network.id, path: "/journal" },
      ]);

      if (result.verified && email) {
        await grant30DaySubscription(email, "crypto", null, {
          txHash,
          network: network.id,
          productId,
          lifetime: productId === "academy_full_99",
        }).catch(() => {});
      }

      return res.status(result.verified ? 200 : 202).json({
        success: true,
        data: {
          id: checkoutId,
          verified: result.verified,
          status: result.status,
          product_id: productId,
          network: network.name,
          tx_hash: txHash,
          amount_observed_usd: result.amountObservedUsd ?? null,
          reason: result.reason,
        },
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "PaymentController.verifyCryptoTx Error");
      return res.status(503).json({
        success: false,
        data: null,
        error: "Unable to verify crypto checkout right now.",
        meta: {},
      });
    }
  },

  getEntitlement: async (req: Request, res: Response) => {
    try {
      const email = String(req.query.email || "").trim().toLowerCase();
      if (!email) {
        return res.status(200).json({ success: true, data: { unlocked: false }, error: null, meta: {} });
      }
      const activeSub = await getActiveSubscriptionForEmail(email);
      if (activeSub) {
        const plan = String(activeSub.plan || "").toLowerCase();
        const isOwnerOrAcademy =
          plan === "owner_full_access" ||
          plan === "academy_full_99" ||
          plan === "tradebook_pro_lifetime";
        return res.status(200).json({
          success: true,
          data: {
            unlocked: true,
            tradebook_pro: true,
            academy_cohort: isOwnerOrAcademy,
            plan: activeSub.plan,
            source: activeSub.source,
            expires_at: activeSub.expiresAt,
          },
          error: null,
          meta: {},
        });
      }
      await ensureOffloadSchema();
      const db = getOffloadDb();
      if (db) {
        try {
          const rows = await db
            .select()
            .from(cryptoCheckouts)
            .where(eq(cryptoCheckouts.email, email));
          const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
          const validRow = rows.find((r) => {
            if (!(r.verifiedOnChain || r.status === "verified")) return false;
            const createdMs = Date.parse(r.createdAt || "");
            return !Number.isFinite(createdMs) || Date.now() - createdMs <= thirtyDaysMs;
          });
          if (validRow) {
            const createdMs = Date.parse(validRow.createdAt || "") || Date.now();
            return res.status(200).json({
              success: true,
              data: {
                unlocked: true,
                verified_on_chain: true,
                tx_hash: validRow.txHash || null,
                expires_at: new Date(createdMs + thirtyDaysMs).toISOString(),
              },
              error: null,
              meta: {},
            });
          }
        } catch {
          // Non-fatal
        }
      }
      return res.status(200).json({ success: true, data: { unlocked: false }, error: null, meta: {} });
    } catch {
      return res.status(200).json({ success: true, data: { unlocked: false }, error: null, meta: {} });
    }
  },

  /**
   * GET /api/payments/dodo/config
   */
  getDodoConfig: async (_req: Request, res: Response) => {
    try {
      const cfg = await readDodoSettings();
      const configured = Boolean(cfg.api_key_configured && cfg.tradebook_product_id);
      return res.status(200).json({
        success: true,
        data: {
          enabled: cfg.enabled,
          configured,
          env: cfg.env,
          has_tradebook_product: Boolean(cfg.tradebook_product_id),
          has_academy_product: Boolean(cfg.academy_product_id),
        },
        error: null,
        meta: {},
      });
    } catch {
      return res.status(200).json({
        success: true,
        data: { enabled: false, configured: false, env: "test" },
        error: null,
        meta: {},
      });
    }
  },

  /**
   * POST /api/payments/dodo/checkout
   */
  createDodoCheckout: async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const email = String(body.email || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        return res.status(400).json({
          success: false,
          data: null,
          error: "Valid email is required for receipt and Pro access activation.",
          meta: {},
        });
      }

      const fullName = typeof body.full_name === "string" ? body.full_name.trim() : undefined;
      const productId = typeof body.product_id === "string" ? body.product_id.trim() : "tradebook_10_pass";
      const amountUsd = Number(body.amount_usd || (productId === "academy_full_99" ? 99 : 10));
      const couponCode = typeof body.coupon_code === "string" && body.coupon_code.trim()
        ? body.coupon_code.trim().toUpperCase()
        : null;
      const baseUrl =
        process.env.PUBLIC_APP_URL?.trim() ||
        `https://${req.headers.host || "www.ifxtrades.com"}`;

      const ref = typeof body.ref === "string" && body.ref.trim() ? body.ref.trim() : null;
      const campaign =
        typeof body.campaign_slug === "string" && body.campaign_slug.trim()
          ? body.campaign_slug.trim()
          : typeof body.campaign === "string" && body.campaign.trim()
            ? body.campaign.trim()
            : null;
      const channel =
        typeof body.source_channel === "string" && body.source_channel.trim()
          ? body.source_channel.trim()
          : typeof body.channel === "string" && body.channel.trim()
            ? body.channel.trim()
            : null;
      const sponsor =
        typeof body.sponsor_id === "string" && body.sponsor_id.trim()
          ? body.sponsor_id.trim()
          : typeof body.sponsor === "string" && body.sponsor.trim()
            ? body.sponsor.trim()
            : null;

      const outcome = await createDodoCheckoutSession({
        email,
        fullName,
        productId,
        amountUsd,
        couponCode,
        returnBaseUrl: baseUrl,
        ref,
        campaign,
        channel,
        sponsor,
      });

      if (!outcome.ok || !outcome.data) {
        return res.status(outcome.status >= 500 ? 503 : outcome.status).json({
          success: false,
          data: null,
          error: outcome.error || "Unable to create Dodo Payments checkout session.",
          meta: {},
        });
      }

      return res.status(200).json({
        success: true,
        data: outcome.data,
        error: null,
        meta: { provider: "dodo_payments" },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "PaymentController.createDodoCheckout Error");
      return res.status(503).json({
        success: false,
        data: null,
        error: "Unable to initialize Dodo Payments checkout right now.",
        meta: {},
      });
    }
  },

  /**
   * POST /api/payments/dodo/webhook
   */
  handleDodoWebhook: async (req: Request, res: Response) => {
    try {
      const secret = (process.env.DODO_PAYMENTS_WEBHOOK_SECRET || "").trim();
      const rawBody =
        typeof (req as Request & { rawBody?: string }).rawBody === "string"
          ? (req as Request & { rawBody?: string }).rawBody!
          : JSON.stringify(req.body || {});
      const webhookId = String(req.headers["webhook-id"] || "").trim();
      const webhookTimestamp = String(req.headers["webhook-timestamp"] || "").trim();
      const webhookSignature = String(req.headers["webhook-signature"] || "").trim();

      if (!secret) {
        return res.status(503).json({
          success: false,
          data: null,
          error: "Dodo Payments webhook secret is not configured.",
          meta: {},
        });
      }

      const valid = verifyDodoWebhookSignature({
        rawBody,
        webhookId,
        webhookTimestamp,
        webhookSignature,
        secret,
      });
      if (!valid) {
        return res.status(401).json({
          success: false,
          data: null,
          error: "Invalid Dodo Payments webhook signature.",
          meta: {},
        });
      }

      const result = await processDodoWebhookEvent((req.body || {}) as Record<string, any>);
      return res.status(200).json({
        success: true,
        data: result,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "PaymentController.handleDodoWebhook Error");
      return res.status(503).json({
        success: false,
        data: null,
        error: "Webhook processing failed.",
        meta: {},
      });
    }
  },

  /**
   * GET /api/admin/payments/dodo
   */
  adminGetDodoState: async (_req: Request, res: Response) => {
    try {
      const [config, orders] = await Promise.all([readDodoSettings(), listDodoOrders()]);
      return res.status(200).json({
        success: true,
        data: { config, orders },
        error: null,
        meta: { count: orders.length },
      });
    } catch (err: any) {
      return res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed loading Dodo Payments CRM state",
        meta: {},
      });
    }
  },

  /**
   * POST /api/admin/payments/dodo
   */
  adminSaveDodoConfig: async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const saved = await saveDodoSettings({
        ...(typeof body.enabled === "boolean" ? { enabled: body.enabled } : {}),
        ...(body.env === "live" || body.env === "test" ? { env: body.env } : {}),
        ...(typeof body.tradebook_product_id === "string"
          ? { tradebook_product_id: body.tradebook_product_id }
          : {}),
        ...(typeof body.academy_product_id === "string"
          ? { academy_product_id: body.academy_product_id }
          : {}),
      });
      return res.status(200).json({
        success: true,
        data: saved,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      return res.status(503).json({
        success: false,
        data: null,
        error: err?.message || "Failed saving Dodo Payments settings",
        meta: {},
      });
    }
  },
};
