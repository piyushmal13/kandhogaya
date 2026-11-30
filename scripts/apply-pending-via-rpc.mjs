#!/usr/bin/env node
/**
 * Applies the pending migrations through a temporary, service-role-only SQL
 * bridge function, then removes the bridge.
 *
 * Why: Supabase's publishable/secret keys can talk to PostgREST but cannot run
 * DDL, and this workspace has no Postgres password. The bridge is a single
 * `security definer` function that is revoked from public/anon/authenticated,
 * granted only to service_role, and dropped at the end of this script.
 *
 * Usage:
 *   node scripts/apply-pending-via-rpc.mjs            # apply + clean up
 *   node scripts/apply-pending-via-rpc.mjs --check    # report state only
 */

import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import "dotenv/config";

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "https://placeholder.supabase.co";
const SECRET =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY;

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");
const BRIDGE = "ifx_apply_sql";
const checkOnly = process.argv.includes("--check");

if (!SECRET) {
  console.error("Missing SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).");
  process.exit(1);
}

const headers = {
  apikey: SECRET,
  Authorization: `Bearer ${SECRET}`,
  "Content-Type": "application/json",
};

async function rpc(sql) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${BRIDGE}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ q: sql }),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`RPC ${res.status}: ${text.slice(0, 800)}`);
  }
  return text;
}

async function appliedVersions() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/schema_migrations?select=version&limit=500`, {
    headers,
  });
  if (!res.ok) throw new Error(`schema_migrations read failed: ${res.status} ${await res.text()}`);
  const rows = await res.json();
  return new Set(rows.map((r) => r.version));
}

async function bridgeExists() {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${BRIDGE}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ q: "select 1" }),
  });
  return res.status !== 404;
}

const files = fs
  .readdirSync(MIGRATIONS_DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const applied = await appliedVersions();
const pending = files.filter((f) => !applied.has(f));

console.log(`Project:  ${SUPABASE_URL}`);
console.log(`Applied:  ${applied.size} / ${files.length} migration files`);
console.log(`Pending:  ${pending.length}${pending.length ? " -> " + pending.join(", ") : ""}`);

if (checkOnly || pending.length === 0) process.exit(0);

if (!(await bridgeExists())) {
  console.error(
    `\nThe temporary bridge function public.${BRIDGE}(text) does not exist yet.\n` +
      "Create it once in the Supabase SQL editor (Supabase -> SQL Editor -> paste -> Run):\n"
  );
  console.error(`create or replace function public.${BRIDGE}(q text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
set statement_timeout = '180s'
as $$ begin execute q; end $$;

revoke all on function public.${BRIDGE}(text) from public;
revoke all on function public.${BRIDGE}(text) from anon, authenticated;
grant execute on function public.${BRIDGE}(text) to service_role;\n`);
  process.exit(2);
}

try {
  for (const file of pending) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
    const checksum = createHash("sha256").update(sql).digest("hex");
    console.log(`Applying ${file} (${sql.length} chars)...`);
    const body = sql.replace(/^\s*(begin|commit)\s*;\s*$/gim, "");
    await rpc(body);
    await rpc(
      `insert into public.schema_migrations (version, checksum) values ('${file}', '${checksum}') ` +
        `on conflict (version) do update set checksum = excluded.checksum;`
    );
    console.log(`  ok: ${file}`);
  }
} finally {
  // Always remove the bridge, even if a migration failed.
  try {
    await rpc(`drop function if exists public.${BRIDGE}(text);`);
    console.log("Bridge function dropped.");
  } catch (err) {
    console.error("Could NOT drop the bridge function — run this in the SQL editor:");
    console.error(`  drop function if exists public.${BRIDGE}(text);`);
    console.error(String(err).slice(0, 400));
  }
}

const after = await appliedVersions();
console.log(`\nDone. Applied ${after.size} / ${files.length} migration files.`);
