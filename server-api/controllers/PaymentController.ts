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

export const PaymentController = {
  /**
   * GET /api/payments/crypto-config
   */
  getCryptoConfig: async (_req: Request, res: Response) => {
    res.status(200).json({
      success: true,
      data: {
        mode: "NON_CUSTODIAL_CRYPTO_ONLY",
        fiat_enabled: false,
        networks: USDT_NETWORKS,
        products: {
          tradebook_10_pass: {
            id: "tradebook_10_pass",
            title: "IFX Sovereign Tradebook Pro Pass",
            amount_usd: 10,
            billing: "One-Time Pass",
          },
        },
      },
      error: null,
      meta: {},
    });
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
      await ensureOffloadSchema();
      const db = getOffloadDb();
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

      // 3. Persist checkout record in Turso offload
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

      // 4. Mirror lightweight settlement / lead record to Supabase (strictly wrapped in try/catch)
      try {
        await supabaseAdmin.from("leads").insert([{
          full_name: email.split("@")[0],
          email,
          lead_type: productId === "tradebook_10_pass" ? "manual_10_pass" : "external",
          source_channel: "crypto_checkout",
          tx_hash: txHash,
          status: result.verified ? "converted" : "payment_pending",
          metadata: {
            network: network.id,
            asset: network.asset,
            amount_usd: expectedAmount,
            verified_on_chain: result.verified,
            reason: result.reason,
          },
        }]);
      } catch {
        // Non-fatal mirror
      }

      if (result.verified && email) {
        await grant30DaySubscription(email, "crypto", null).catch(() => {});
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
      return res.status(500).json({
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
        return res.status(200).json({
          success: true,
          data: {
            unlocked: true,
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
};
