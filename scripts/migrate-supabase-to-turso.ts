/**
 * Idempotent one-time migration helper copying legacy Supabase PostgreSQL records
 * into Turso LibSQL offload tables so Render Free + Cloudflare Pages can operate
 * with zero dependency on Supabase PostgreSQL REST.
 *
 * Run cleanly: npx tsx scripts/migrate-supabase-to-turso.ts [--dry-run]
 */

import "dotenv/config";
import { createClient } from "@supabase/supabase-js";
import { ensureOffloadSchema, getOffloadClient } from "../src/lib/db/client";

const DRY_RUN = process.argv.includes("--dry-run");

async function main() {
  const sbUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!sbUrl || sbUrl.includes("placeholder") || !sbKey) {
    console.error("[migrate] Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.");
    process.exit(1);
  }

  const client = getOffloadClient();
  if (!client) {
    console.error("[migrate] Missing TURSO_DATABASE_URL / TURSO_AUTH_TOKEN in environment.");
    process.exit(1);
  }

  await ensureOffloadSchema();

  const sb = createClient(sbUrl, sbKey, {
    global: {
      fetch: (u, init = {}) =>
        fetch(u, { ...init, signal: AbortSignal.timeout(8000) }),
    },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const stats: Record<string, number> = {};

  // 1. Site Config (site_settings -> crm_site_config)
  try {
    await client.execute(
      `CREATE TABLE IF NOT EXISTS crm_site_config (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )`
    );
    const { data } = await sb
      .from("site_settings")
      .select("key, value")
      .eq("key", "ifx_site_config_v1")
      .maybeSingle();
    if (data?.value) {
      const parsed = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
      const nowIso = new Date().toISOString();
      let count = 0;
      for (const section of ["homepage", "community", "pro_alerts", "emergency_banner", "analytics", "trustpilot"]) {
        if (parsed && typeof parsed === "object" && section in parsed) {
          if (!DRY_RUN) {
            await client.execute({
              sql: `INSERT INTO crm_site_config (key, value_json, updated_at)
                    VALUES (?, ?, ?)
                    ON CONFLICT(key) DO NOTHING`,
              args: [section, JSON.stringify((parsed as Record<string, unknown>)[section]), nowIso],
            });
          }
          count += 1;
        }
      }
      stats.crm_site_config_sections = count;
    }
  } catch (err) {
    console.warn("[migrate] site_settings skipped:", err instanceof Error ? err.message : err);
  }

  // 2. Active Subscriptions & Entitlements -> journal_subscriptions_offload
  try {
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
    const { data: subs } = await sb.from("journal_subscriptions").select("*").limit(500);
    let migratedSubs = 0;
    for (const row of subs || []) {
      const email = String(row.email || "").trim().toLowerCase();
      if (!email || !row.expires_at) continue;
      if (!DRY_RUN) {
        await client.execute({
          sql: `INSERT INTO journal_subscriptions_offload (
                  email, plan, source, coupon_code, tx_hash, nowpayments_payment_id,
                  started_at, expires_at, active, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(email) DO NOTHING`,
          args: [
            email,
            String(row.plan || "tradebook_10_monthly"),
            String(row.source || "crypto"),
            row.coupon_code || null,
            row.tx_hash || null,
            row.nowpayments_payment_id || null,
            String(row.started_at || row.updated_at || new Date().toISOString()),
            String(row.expires_at),
            row.status === "revoked" ? 0 : 1,
            String(row.updated_at || new Date().toISOString()),
          ],
        });
      }
      migratedSubs += 1;
    }
    stats.journal_subscriptions = migratedSubs;
  } catch (err) {
    console.warn("[migrate] journal_subscriptions skipped:", err instanceof Error ? err.message : err);
  }

  // 3. Coupons -> crm_coupons
  try {
    const { data: coupons } = await sb.from("crm_coupons").select("*").limit(200);
    let count = 0;
    for (const c of coupons || []) {
      if (!c.code) continue;
      if (!DRY_RUN) {
        await client.execute({
          sql: `INSERT INTO crm_coupons (code, discount_pct, max_uses, used_count, active, expires_at, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(code) DO NOTHING`,
          args: [
            String(c.code).trim().toUpperCase(),
            Number(c.discount_pct ?? 20),
            Number(c.max_uses ?? 100),
            Number(c.used_count ?? 0),
            c.active === false ? 0 : 1,
            c.expires_at || null,
            String(c.created_at || new Date().toISOString()),
          ],
        });
      }
      count += 1;
    }
    stats.crm_coupons = count;
  } catch (err) {
    console.warn("[migrate] crm_coupons skipped:", err instanceof Error ? err.message : err);
  }

  // 4. Custom Algo Projects -> custom_algo_projects_offload
  try {
    const { data: algos } = await sb.from("custom_algo_projects").select("*").limit(300);
    let count = 0;
    for (const p of algos || []) {
      if (!p.id || !p.client_submission_key) continue;
      if (!DRY_RUN) {
        await client.execute({
          sql: `INSERT INTO custom_algo_projects_offload (
                  id, reference_id, client_submission_key, payload_hash,
                  name, email, platform, market, project_summary, timeline,
                  stage, version, payload_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO NOTHING`,
          args: [
            String(p.id),
            String(p.reference_id || ""),
            String(p.client_submission_key),
            String(p.payload_hash || ""),
            String(p.name || ""),
            String(p.email || ""),
            String(p.platform || ""),
            String(p.market || ""),
            String(p.project_summary || ""),
            p.timeline ? String(p.timeline) : null,
            String(p.stage || "Enquiry Received"),
            Number(p.version || 1),
            JSON.stringify(p),
            String(p.created_at || new Date().toISOString()),
            String(p.updated_at || new Date().toISOString()),
          ],
        });
      }
      count += 1;
    }
    stats.custom_algo_projects = count;
  } catch (err) {
    console.warn("[migrate] custom_algo_projects skipped:", err instanceof Error ? err.message : err);
  }

  // 5. Campaigns & Execution Partners -> crm_campaigns_offload & crm_execution_partners_offload
  try {
    const { data: campaigns } = await sb.from("campaigns").select("*").limit(100);
    let cCount = 0;
    for (const c of campaigns || []) {
      if (!c.slug) continue;
      if (!DRY_RUN) {
        await client.execute({
          sql: `INSERT INTO crm_campaigns_offload (id, slug, destination_path, is_active, clicks, payload_json, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(slug) DO NOTHING`,
          args: [
            String(c.id || c.slug),
            String(c.slug),
            String(c.destination_path || "/academy"),
            c.is_active === false ? 0 : 1,
            Number(c.clicks || 0),
            JSON.stringify(c),
            String(c.created_at || new Date().toISOString()),
          ],
        });
      }
      cCount += 1;
    }
    stats.campaigns = cCount;

    const { data: partners } = await sb.from("execution_partners").select("*").limit(100);
    let pCount = 0;
    for (const p of partners || []) {
      if (!p.id && !p.name) continue;
      if (!DRY_RUN) {
        await client.execute({
          sql: `INSERT INTO crm_execution_partners_offload (id, name, is_active, display_order, payload_json, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(id) DO NOTHING`,
          args: [
            String(p.id || p.name),
            String(p.name || p.id),
            p.is_active === false ? 0 : 1,
            Number(p.display_order || 0),
            JSON.stringify(p),
            String(p.updated_at || new Date().toISOString()),
          ],
        });
      }
      pCount += 1;
    }
    stats.execution_partners = pCount;
  } catch (err) {
    console.warn("[migrate] campaigns/partners skipped:", err instanceof Error ? err.message : err);
  }

  // 6. Newsletter & Verified Trade Share Cards
  try {
    const { data: subs } = await sb.from("newsletter_subscribers").select("*").limit(500);
    let nCount = 0;
    for (const s of subs || []) {
      if (!s.email) continue;
      if (!DRY_RUN) {
        await client.execute({
          sql: `INSERT INTO newsletter_subscribers_offload (email, name, segment, source_page, status, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT(email) DO NOTHING`,
          args: [
            String(s.email).toLowerCase(),
            s.name ? String(s.name) : null,
            String(s.segment || "FX & Gold Desk"),
            String(s.source_page || "/"),
            String(s.status || "active"),
            String(s.updated_at || new Date().toISOString()),
          ],
        });
      }
      nCount += 1;
    }
    stats.newsletter_subscribers = nCount;

    const { data: cards } = await sb.from("shared_trade_cards").select("*").limit(300);
    let cardCount = 0;
    for (const c of cards || []) {
      if (!c.hash) continue;
      if (!DRY_RUN) {
        await client.execute({
          sql: `INSERT INTO shared_trade_cards_offload (
                  hash, symbol, direction, lots, entry_price, exit_price, pnl, pnl_pct,
                  win_rate, profit_factor, total_trades, badge, expires_at, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(hash) DO NOTHING`,
          args: [
            String(c.hash),
            String(c.symbol || "XAUUSD"),
            String(c.direction || "BUY"),
            c.lots != null ? Number(c.lots) : null,
            c.entry_price != null ? Number(c.entry_price) : null,
            c.exit_price != null ? Number(c.exit_price) : null,
            Number(c.pnl || 0),
            c.pnl_pct != null ? Number(c.pnl_pct) : null,
            Number(c.win_rate || 0),
            Number(c.profit_factor || 0),
            Number(c.total_trades || 1),
            String(c.badge || "Logged & Verified"),
            String(c.expires_at || new Date(Date.now() + 90 * 86400_000).toISOString()),
            String(c.created_at || new Date().toISOString()),
          ],
        });
      }
      cardCount += 1;
    }
    stats.shared_trade_cards = cardCount;
  } catch (err) {
    console.warn("[migrate] newsletter/cards skipped:", err instanceof Error ? err.message : err);
  }

  console.log(`[migrate] ${DRY_RUN ? "DRY-RUN" : "COMPLETE"} summary:`, JSON.stringify(stats, null, 2));
}

main().catch((err) => {
  console.error("[migrate] Fatal:", err);
  process.exit(1);
});
