import crypto from "node:crypto";
import { Request, Response } from "express";
import { logger } from "../config";
import { supabaseAdmin } from "../utils/supabase";
import { extractRequestContext, normalizeIp } from "../utils/requestContext";
import { verifyCrmEndpointAccess } from "../utils/crmAccess";
import { recordSocialCampaignEngagement } from "../services/socialMemoryService";
import {
  ensureOffloadSchema,
  getOffloadDb,
  telemetryEventsOffload,
} from "../../src/lib/db/client";
import { desc, eq } from "drizzle-orm";

const RETENTION_DAYS = 90;
const RETENTION_MS = RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface IncomingTelemetryEvent {
  visitor_id?: string;
  session_id?: string | null;
  email?: string | null;
  user_id?: string | null;
  person_id?: string | null;
  event_type: string;
  path?: string | null;
  referrer?: string | null;
  cta_label?: string | null;
  dwell_ms?: number | null;
  utm?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

function asStr(v: unknown, maxLen = 200): string | null {
  if (typeof v !== "string") return null;
  const trimmed = v.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function asInt(v: unknown, maxVal = 3600_000): number | null {
  if (typeof v === "number" && Number.isFinite(v) && v >= 0) {
    return Math.min(Math.round(v), maxVal);
  }
  return null;
}

function asObj(v: unknown): Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
}

export async function recordServerTelemetry(
  req: Request,
  events: IncomingTelemetryEvent[]
): Promise<{ accepted: number }> {
  if (!Array.isArray(events) || events.length === 0) return { accepted: 0 };

  const ctx = extractRequestContext(req);
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + RETENTION_MS).toISOString();

  const normalized = events.slice(0, 25).map((raw) => {
    const visitorId =
      asStr(raw.visitor_id, 120) ||
      asStr(req.headers["x-visitor-id"], 120) ||
      `anon_${ctx.ipHash?.slice(0, 12) || "guest"}`;
    const emailRaw = asStr(raw.email, 254);
    const email = emailRaw && emailRaw.includes("@") ? emailRaw.toLowerCase() : null;
    const eventType = (asStr(raw.event_type, 64) || "page_view").replace(/[^a-zA-Z0-9_.:-]/g, "_");
    const path = asStr(raw.path, 300) || "/";
    const ctaLabel = asStr(raw.cta_label, 140);
    const referrer = asStr(raw.referrer, 400) || ctx.referrer;
    const utm = asObj(raw.utm);
    const metadata = asObj(raw.metadata);

    return {
      id: crypto.randomUUID(),
      visitor_id: visitorId,
      session_id: asStr(raw.session_id, 120),
      user_id: asStr(raw.user_id, 80),
      person_id: asStr(raw.person_id, 80),
      email,
      event_type: eventType,
      path,
      referrer,
      cta_label: ctaLabel,
      dwell_ms: asInt(raw.dwell_ms),
      ip_address: ctx.ip,
      ip_hash: ctx.ipHash,
      country: ctx.country,
      region: ctx.region,
      city: ctx.city,
      latitude: ctx.latitude,
      longitude: ctx.longitude,
      timezone: ctx.timezone,
      user_agent: ctx.userAgent,
      device_type: ctx.deviceType,
      browser: ctx.browser,
      os: ctx.os,
      utm_json: utm,
      metadata,
      created_at: createdAt,
      expires_at: expiresAt,
    };
  });

  // 1. Primary durable write to Supabase telemetry_events
  try {
    await supabaseAdmin.from("telemetry_events").insert(normalized);
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[TelemetryController] supabase insert skipped");
  }

  // Feed back Telegram/WhatsApp campaign engagement into Social Memory cache
  for (const ev of normalized) {
    const campaignRaw =
      (typeof ev.utm_json?.campaign === "string" ? ev.utm_json.campaign : "") ||
      (typeof ev.utm_json?.utm_campaign === "string" ? ev.utm_json.utm_campaign : "");
    if (campaignRaw.startsWith("soc_")) {
      void recordSocialCampaignEngagement(campaignRaw).catch(() => {});
    }
  }

  // 2. Fallback low-latency mirror in Turso offload
  try {
    await ensureOffloadSchema();
    const db = getOffloadDb();
    if (db) {
      await db.insert(telemetryEventsOffload).values(
        normalized.map((ev) => ({
          id: ev.id,
          visitorId: ev.visitor_id,
          sessionId: ev.session_id,
          userId: ev.user_id,
          personId: ev.person_id,
          email: ev.email,
          eventType: ev.event_type,
          path: ev.path,
          referrer: ev.referrer,
          ctaLabel: ev.cta_label,
          dwellMs: ev.dwell_ms,
          ipAddress: ev.ip_address,
          ipHash: ev.ip_hash,
          country: ev.country,
          region: ev.region,
          city: ev.city,
          userAgent: ev.user_agent,
          deviceType: ev.device_type,
          browser: ev.browser,
          os: ev.os,
          utmJson: JSON.stringify(ev.utm_json),
          metadataJson: JSON.stringify(ev.metadata),
          createdAt: ev.created_at,
          expiresAt: ev.expires_at,
        }))
      );
    }
  } catch (tursoErr: any) {
    logger.warn({ err: tursoErr?.message }, "[TelemetryController] turso mirror skipped");
  }

  // 3. Keep latest forensic IP / Geo / Path snapshot fresh on matching crm_intake & crm_persons
  const latest = normalized[normalized.length - 1];
  if (latest) {
    const patch = {
      visitor_id: latest.visitor_id,
      last_ip: ctx.ip,
      last_ip_hash: ctx.ipHash,
      last_country: ctx.country,
      last_region: ctx.region,
      last_city: ctx.city,
      last_user_agent: ctx.userAgent,
      last_seen_path: latest.path,
    };
    try {
      if (latest.person_id) {
        await supabaseAdmin.from("crm_persons").update(patch).eq("id", latest.person_id);
      } else if (latest.email) {
        await supabaseAdmin.from("crm_persons").update(patch).eq("email_normalized", latest.email);
        await supabaseAdmin.from("crm_intake").update({ ...patch, session_id: latest.session_id }).eq("email_normalized", latest.email);
      } else if (latest.visitor_id) {
        await supabaseAdmin.from("crm_persons").update(patch).eq("visitor_id", latest.visitor_id);
        const { data: existingIntake } = await supabaseAdmin
          .from("crm_intake")
          .select("id, intent_score")
          .eq("visitor_id", latest.visitor_id)
          .limit(1)
          .maybeSingle();

        const isClickIntent = latest.event_type === "cta_click" || latest.event_type === "outbound_click";
        if (existingIntake?.id) {
          const boost = latest.event_type === "outbound_click" ? 15 : latest.event_type === "cta_click" ? 10 : 2;
          await supabaseAdmin
            .from("crm_intake")
            .update({
              ...patch,
              session_id: latest.session_id,
              intent_score: Math.min(100, Number(existingIntake.intent_score || 30) + boost),
              notes: latest.cta_label ? `Clicked: ${latest.cta_label} on ${latest.path}` : undefined,
            })
            .eq("id", existingIntake.id);
        } else if (isClickIntent) {
          const initialScore = latest.event_type === "outbound_click" ? 70 : 55;
          await supabaseAdmin.from("crm_intake").insert({
            id: `vis_${crypto.randomUUID()}`,
            visitor_id: latest.visitor_id,
            session_id: latest.session_id,
            lead_type: "visitor_click_intent",
            segment: "trader",
            status: "new",
            intent_score: initialScore,
            intent_tier: initialScore >= 70 ? "hot" : "warm",
            source_channel: typeof latest.utm_json?.channel === "string" ? latest.utm_json.channel : "organic_click",
            campaign_slug: typeof latest.utm_json?.campaign === "string" ? latest.utm_json.campaign : null,
            notes: `Auto-captured click: ${latest.cta_label || latest.path}`,
            metadata: {
              first_cta: latest.cta_label,
              device_type: ctx.deviceType,
              browser: ctx.browser,
              os: ctx.os,
              utm: latest.utm_json,
            },
            ...patch,
            created_at: createdAt,
          });
        }
      }
    } catch {
      // Non-fatal: columns may still be migrating on fresh setups
    }
  }

  return { accepted: normalized.length };
}

export async function stitchVisitorIdentity(opts: {
  visitorId: string;
  userId?: string | null;
  email?: string | null;
  personId?: string | null;
  req?: Request;
}): Promise<{ stitched: boolean; personId: string | null }> {
  const visitorId = asStr(opts.visitorId, 120);
  const userId = asStr(opts.userId, 80);
  const emailRaw = asStr(opts.email, 254);
  const email = emailRaw && emailRaw.includes("@") ? emailRaw.toLowerCase() : null;
  let personId = asStr(opts.personId, 80);

  if (!visitorId && !email) {
    return { stitched: false, personId: null };
  }

  try {
    if (!personId && email) {
      const { data: person } = await supabaseAdmin
        .from("crm_persons")
        .select("id")
        .eq("email_normalized", email)
        .maybeSingle();
      if (person?.id) personId = String(person.id);
    }

    const patch: Record<string, unknown> = {};
    if (userId) patch.user_id = userId;
    if (email) patch.email = email;
    if (personId) patch.person_id = personId;

    if (visitorId && Object.keys(patch).length > 0) {
      await supabaseAdmin.from("telemetry_events").update(patch).eq("visitor_id", visitorId);
      if (userId) {
        await supabaseAdmin
          .from("analytics_events")
          .update({ user_id: userId })
          .eq("anon_id", visitorId)
          .is("user_id", null);
      }
    }

    const ctx = opts.req ? extractRequestContext(opts.req) : null;
    if (personId) {
      await supabaseAdmin
        .from("crm_persons")
        .update({
          ...(visitorId ? { visitor_id: visitorId } : {}),
          ...(ctx?.ip ? { last_ip: ctx.ip, last_ip_hash: ctx.ipHash, last_country: ctx.country, last_region: ctx.region, last_city: ctx.city, last_user_agent: ctx.userAgent } : {}),
        })
        .eq("id", personId);
    }

    if (email && visitorId) {
      await supabaseAdmin
        .from("crm_intake")
        .update({
          visitor_id: visitorId,
          ...(ctx?.ip ? { last_ip: ctx.ip, last_ip_hash: ctx.ipHash, last_country: ctx.country, last_region: ctx.region, last_city: ctx.city, last_user_agent: ctx.userAgent } : {}),
        })
        .eq("email_normalized", email);
    }

    try {
      const db = getOffloadDb();
      if (db && visitorId && Object.keys(patch).length > 0) {
        await db
          .update(telemetryEventsOffload)
          .set({
            ...(userId ? { userId } : {}),
            ...(email ? { email } : {}),
            ...(personId ? { personId } : {}),
          })
          .where(eq(telemetryEventsOffload.visitorId, visitorId));
      }
    } catch {
      // ignore offload stitch errors
    }

    return { stitched: true, personId };
  } catch (err: any) {
    logger.warn({ err: err?.message }, "[TelemetryController.stitchVisitorIdentity] skipped");
    return { stitched: false, personId };
  }
}

export async function pruneExpiredTelemetryEvents(retentionDays = RETENTION_DAYS): Promise<number> {
  try {
    const { data, error } = await supabaseAdmin.rpc("prune_expired_telemetry_events", {
      p_retention_days: retentionDays,
    });
    if (!error && typeof data === "number") return data;
  } catch {
    // Fall back to direct range delete if RPC is not deployed yet
  }

  try {
    const cutoff = new Date(Date.now() - retentionDays * 86400_000).toISOString();
    await supabaseAdmin.from("telemetry_events").delete().lt("created_at", cutoff);
  } catch {
    // non-fatal
  }
  return 0;
}

export class TelemetryController {
  static async collect(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const batch = Array.isArray(body.events)
        ? (body.events as IncomingTelemetryEvent[])
        : [body as unknown as IncomingTelemetryEvent];

      const valid = batch.filter((ev) => ev && typeof ev === "object" && typeof ev.event_type === "string");
      if (valid.length === 0) {
        res.status(400).json({
          success: false,
          data: null,
          error: "At least one event with event_type is required.",
          meta: {},
        });
        return;
      }

      const result = await recordServerTelemetry(req, valid);
      res.status(202).json({
        success: true,
        data: result,
        error: null,
        meta: {},
      });
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[TelemetryController.collect] error");
      res.status(202).json({ success: true, data: { accepted: 0 }, error: null, meta: {} });
    }
  }

  static async identify(req: Request, res: Response): Promise<void> {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const visitorId = asStr(body.visitor_id || body.anon_id, 120) || "";
      let userId = asStr(body.user_id, 80);
      let email = asStr(body.email, 254);

      const authHeader = req.headers.authorization;
      if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
        try {
          const { data } = await supabaseAdmin.auth.getUser(authHeader.slice(7).trim());
          if (data?.user) {
            userId = data.user.id;
            email = data.user.email || email;
          }
        } catch {
          // non-fatal
        }
      }

      const result = await stitchVisitorIdentity({ visitorId, userId, email, req });
      res.status(200).json({ success: true, data: result, error: null, meta: {} });
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[TelemetryController.identify] error");
      res.status(200).json({ success: true, data: { stitched: false, personId: null }, error: null, meta: {} });
    }
  }

  static async getPersonTelemetry(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: "leads" });
    if (!access.ok) {
      res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
      return;
    }

    const personId = String(req.params.id || "").trim();
    if (!personId) {
      res.status(400).json({ success: false, data: null, error: "Person id is required.", meta: {} });
      return;
    }

    try {
      const isPrefixed = personId.startsWith("visitor:") || personId.startsWith("user:") || personId.startsWith("lead:");
      const rawKey = isPrefixed ? personId.slice(personId.indexOf(":") + 1) : personId;
      const { data: person } = !isPrefixed
        ? await supabaseAdmin
            .from("crm_persons")
            .select("id, email, email_normalized, visitor_id, last_ip, last_ip_hash, last_country, last_region, last_city, last_user_agent, last_seen_path")
            .eq("id", personId)
            .maybeSingle()
        : { data: null };

      const emailNorm = person?.email_normalized || (person?.email ? String(person.email).toLowerCase() : (rawKey.includes("@") ? rawKey.toLowerCase() : null));
      const visitorId = person?.visitor_id ? String(person.visitor_id) : (personId.startsWith("visitor:") ? rawKey : null);

      let rows: any[] = [];
      try {
        const filters: string[] = [`person_id.eq.${personId}`];
        if (emailNorm) filters.push(`email_normalized.eq.${emailNorm}`);
        if (visitorId) filters.push(`visitor_id.eq.${visitorId}`);
        const { data } = await supabaseAdmin
          .from("telemetry_events")
          .select("*")
          .or(filters.join(","))
          .order("created_at", { ascending: false })
          .limit(150);
        if (Array.isArray(data)) rows = data;
      } catch {
        // Fallback below
      }

      if (rows.length === 0 && (emailNorm || visitorId)) {
        try {
          const db = getOffloadDb();
          if (db) {
            const tursoRows = await db
              .select()
              .from(telemetryEventsOffload)
              .where(visitorId ? eq(telemetryEventsOffload.visitorId, visitorId) : eq(telemetryEventsOffload.personId, personId))
              .orderBy(desc(telemetryEventsOffload.createdAt))
              .limit(100);
            rows = tursoRows.map((r) => ({
              id: r.id,
              visitor_id: r.visitorId,
              session_id: r.sessionId,
              event_type: r.eventType,
              path: r.path,
              cta_label: r.ctaLabel,
              dwell_ms: r.dwellMs,
              ip_address: r.ipAddress,
              ip_hash: r.ipHash,
              country: r.country,
              region: r.region,
              city: r.city,
              user_agent: r.userAgent,
              device_type: r.deviceType,
              browser: r.browser,
              os: r.os,
              created_at: r.createdAt,
            }));
          }
        } catch {
          // ignore
        }
      }

      const ipMap = new Map<string, {
        ip: string;
        ip_hash: string | null;
        country: string | null;
        region: string | null;
        city: string | null;
        timezone: string | null;
        device_type: string | null;
        browser: string | null;
        os: string | null;
        hits: number;
        first_seen: string;
        last_seen: string;
      }>();

      for (const r of rows) {
        const ip = normalizeIp(r.ip_address) || (r.ip_hash ? `hash:${String(r.ip_hash).slice(0, 12)}` : "unknown");
        const existing = ipMap.get(ip);
        if (!existing) {
          ipMap.set(ip, {
            ip,
            ip_hash: r.ip_hash || null,
            country: r.country || null,
            region: r.region || null,
            city: r.city || null,
            timezone: r.timezone || null,
            device_type: r.device_type || null,
            browser: r.browser || null,
            os: r.os || null,
            hits: 1,
            first_seen: r.created_at,
            last_seen: r.created_at,
          });
        } else {
          existing.hits += 1;
          if (r.created_at < existing.first_seen) existing.first_seen = r.created_at;
          if (r.created_at > existing.last_seen) existing.last_seen = r.created_at;
        }
      }

      res.status(200).json({
        success: true,
        data: {
          person_id: personId,
          snapshot: person || null,
          ip_profiles: Array.from(ipMap.values()),
          timeline: rows,
        },
        error: null,
        meta: { count: rows.length, retention_days: RETENTION_DAYS },
      });
    } catch (err: any) {
      logger.error({ err: err?.message }, "[TelemetryController.getPersonTelemetry] failed");
      res.status(503).json({ success: false, data: null, error: "Telemetry store unavailable.", meta: {} });
    }
  }

  static async getTelemetryOverview(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: "leads" });
    if (!access.ok) {
      res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
      return;
    }

    try {
      const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data } = await supabaseAdmin
        .from("telemetry_events")
        .select("visitor_id, path, country, ip_hash, event_type, created_at")
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: false })
        .limit(500);

      const rows = Array.isArray(data) ? data : [];
      const visitors = new Set<string>();
      const paths = new Map<string, number>();
      const countries = new Map<string, number>();

      for (const r of rows) {
        if (r.visitor_id) visitors.add(String(r.visitor_id));
        if (r.path) paths.set(String(r.path), (paths.get(String(r.path)) || 0) + 1);
        if (r.country) countries.set(String(r.country), (countries.get(String(r.country)) || 0) + 1);
      }

      res.status(200).json({
        success: true,
        data: {
          events_24h: rows.length,
          unique_visitors_24h: visitors.size,
          top_paths: Array.from(paths.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([path, hits]) => ({ path, hits })),
          top_countries: Array.from(countries.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([country, hits]) => ({ country, hits })),
        },
        error: null,
        meta: { retention_days: RETENTION_DAYS },
      });
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[TelemetryController.getTelemetryOverview] fallback");
      res.status(200).json({
        success: true,
        data: { events_24h: 0, unique_visitors_24h: 0, top_paths: [], top_countries: [] },
        error: null,
        meta: { retention_days: RETENTION_DAYS },
      });
    }
  }

  static async getVisitorFeed(req: Request, res: Response): Promise<void> {
    const access = await verifyCrmEndpointAccess(req, { permission: "leads" });
    if (!access.ok) {
      res.status(access.status).json({ success: false, data: null, error: access.error, meta: {} });
      return;
    }

    const q = String(req.query.q || "").trim().toLowerCase();

    try {
      const mergedRows: Array<{
        id: string;
        visitor_id: string | null;
        person_id: string | null;
        email_normalized: string | null;
        event_type: string;
        path: string | null;
        cta_label: string | null;
        referrer: string | null;
        dwell_ms: number | null;
        ip_address: string | null;
        ip_hash: string | null;
        country: string | null;
        region: string | null;
        city: string | null;
        device_type: string | null;
        browser: string | null;
        os: string | null;
        created_at: string;
      }> = [];
      const seenEventIds = new Set<string>();

      try {
        const { data } = await supabaseAdmin
          .from("telemetry_events")
          .select(
            "id, visitor_id, person_id, email_normalized, event_type, path, cta_label, referrer, dwell_ms, ip_address, ip_hash, country, region, city, device_type, browser, os, created_at"
          )
          .order("created_at", { ascending: false })
          .limit(200);
        if (Array.isArray(data)) {
          for (const row of data) {
            const id = String(row.id || "");
            if (id && !seenEventIds.has(id)) {
              seenEventIds.add(id);
              mergedRows.push({
                id,
                visitor_id: row.visitor_id ? String(row.visitor_id) : null,
                person_id: row.person_id ? String(row.person_id) : null,
                email_normalized: row.email_normalized ? String(row.email_normalized) : null,
                event_type: String(row.event_type || "page_view"),
                path: row.path ? String(row.path) : null,
                cta_label: row.cta_label ? String(row.cta_label) : null,
                referrer: row.referrer ? String(row.referrer) : null,
                dwell_ms: typeof row.dwell_ms === "number" ? row.dwell_ms : null,
                ip_address: row.ip_address ? String(row.ip_address) : null,
                ip_hash: row.ip_hash ? String(row.ip_hash) : null,
                country: row.country ? String(row.country) : null,
                region: row.region ? String(row.region) : null,
                city: row.city ? String(row.city) : null,
                device_type: row.device_type ? String(row.device_type) : null,
                browser: row.browser ? String(row.browser) : null,
                os: row.os ? String(row.os) : null,
                created_at: String(row.created_at || new Date().toISOString()),
              });
            }
          }
        }
      } catch {
        // Fallback below
      }

      try {
        await ensureOffloadSchema();
        const db = getOffloadDb();
        if (db) {
          const tursoRows = await db
            .select()
            .from(telemetryEventsOffload)
            .orderBy(desc(telemetryEventsOffload.createdAt))
            .limit(200);
          for (const r of tursoRows) {
            if (!r.id || seenEventIds.has(r.id)) continue;
            seenEventIds.add(r.id);
            mergedRows.push({
              id: r.id,
              visitor_id: r.visitorId || null,
              person_id: r.personId || null,
              email_normalized: null,
              event_type: r.eventType,
              path: r.path || null,
              cta_label: r.ctaLabel || null,
              referrer: r.referrer || null,
              dwell_ms: r.dwellMs ?? null,
              ip_address: r.ipAddress || null,
              ip_hash: r.ipHash || null,
              country: r.country || null,
              region: r.region || null,
              city: r.city || null,
              device_type: r.deviceType || null,
              browser: r.browser || null,
              os: r.os || null,
              created_at: r.createdAt,
            });
          }
        }
      } catch {
        // Non-fatal
      }

      mergedRows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

      const filteredEvents = q
        ? mergedRows.filter((ev) =>
            [
              ev.visitor_id,
              ev.email_normalized,
              ev.path,
              ev.cta_label,
              ev.ip_address,
              ev.country,
              ev.city,
              ev.event_type,
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase()
              .includes(q)
          )
        : mergedRows;

      const visitorMap = new Map<
        string,
        {
          visitor_key: string;
          visitor_id: string | null;
          person_id: string | null;
          email: string | null;
          ip: string;
          country: string | null;
          city: string | null;
          device_type: string | null;
          browser: string | null;
          os: string | null;
          referrer: string | null;
          hits: number;
          pages: string[];
          ctas: string[];
          last_seen: string;
        }
      >();

      for (const ev of filteredEvents) {
        const ip =
          normalizeIp(ev.ip_address) ||
          (ev.ip_hash ? `hash:${ev.ip_hash.slice(0, 12)}` : "unknown");
        const vKey = ev.visitor_id || ev.person_id || ip;
        const existing = visitorMap.get(vKey);
        if (!existing) {
          visitorMap.set(vKey, {
            visitor_key: vKey,
            visitor_id: ev.visitor_id,
            person_id: ev.person_id,
            email: ev.email_normalized,
            ip,
            country: ev.country,
            city: ev.city,
            device_type: ev.device_type,
            browser: ev.browser,
            os: ev.os,
            referrer: ev.referrer,
            hits: 1,
            pages: ev.path ? [ev.path] : [],
            ctas: ev.cta_label ? [ev.cta_label] : [],
            last_seen: ev.created_at,
          });
        } else {
          existing.hits += 1;
          if (!existing.email && ev.email_normalized) existing.email = ev.email_normalized;
          if (!existing.person_id && ev.person_id) existing.person_id = ev.person_id;
          if (!existing.country && ev.country) existing.country = ev.country;
          if (!existing.city && ev.city) existing.city = ev.city;
          if (!existing.referrer && ev.referrer) existing.referrer = ev.referrer;
          if (ev.path && !existing.pages.includes(ev.path) && existing.pages.length < 8) {
            existing.pages.push(ev.path);
          }
          if (ev.cta_label && !existing.ctas.includes(ev.cta_label) && existing.ctas.length < 6) {
            existing.ctas.push(ev.cta_label);
          }
          if (ev.created_at > existing.last_seen) existing.last_seen = ev.created_at;
        }
      }

      const visitors = Array.from(visitorMap.values())
        .sort((a, b) => Date.parse(b.last_seen) - Date.parse(a.last_seen))
        .slice(0, 100);

      res.status(200).json({
        success: true,
        data: {
          visitors,
          events: filteredEvents.slice(0, 120),
          total_events: filteredEvents.length,
        },
        error: null,
        meta: { retention_days: RETENTION_DAYS },
      });
    } catch (err: any) {
      logger.warn({ err: err?.message }, "[TelemetryController.getVisitorFeed] fallback");
      res.status(200).json({
        success: true,
        data: { visitors: [], events: [], total_events: 0 },
        error: null,
        meta: { retention_days: RETENTION_DAYS },
      });
    }
  }
}
