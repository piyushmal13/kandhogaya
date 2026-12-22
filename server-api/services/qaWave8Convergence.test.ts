import { describe, expect, it, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { aggregateTo4h, type OhlcvCandle } from "./liveOhlcvService";
import {
  isDuplicateSocialHeadline,
  type SocialDispatchMemoryRecord,
} from "./socialMemoryService";

const getLiveCandlesMock = vi.fn();

vi.mock("./liveOhlcvService", async () => {
  const actual = await vi.importActual<typeof import("./liveOhlcvService")>("./liveOhlcvService");
  return {
    ...actual,
    getLiveCandles: (...args: unknown[]) => getLiveCandlesMock(...args),
  };
});

import { IntelligenceController } from "../controllers/IntelligenceController";

function mockExpressRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    setHeader(name: string, val: string) {
      headers[name.toLowerCase()] = String(val);
      return res;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  } as unknown as Response;
  return {
    res,
    getHeaders: () => headers,
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

describe("Project Infinity V8 convergence regressions", () => {
  beforeEach(() => {
    getLiveCandlesMock.mockReset();
  });

  it("D-02-01: aggregateTo4h keeps only complete 4-hour buckets and drops partial gap/forming buckets", () => {
    const base = 1_700_006_400; // aligned to 4h boundary (divisible by 14400)
    const bars: OhlcvCandle[] = [
      // Full 4-hour bucket at base
      { time: base + 0, open: 1.1, high: 1.12, low: 1.09, close: 1.11, volume: 100 },
      { time: base + 3600, open: 1.11, high: 1.13, low: 1.105, close: 1.12, volume: 150 },
      { time: base + 7200, open: 1.12, high: 1.125, low: 1.08, close: 1.09, volume: 200 },
      { time: base + 10800, open: 1.09, high: 1.115, low: 1.085, close: 1.105, volume: 50 },
      // Partial 2-hour bucket (e.g. session close or forming window) — must be dropped
      { time: base + 14400, open: 1.105, high: 1.15, low: 1.07, close: 1.14, volume: 75 },
      { time: base + 18000, open: 1.14, high: 1.145, low: 1.13, close: 1.135, volume: 25 },
      // Duplicate timestamp within partial bucket — must NOT artificially count as 4 distinct hours
      { time: base + 18000, open: 1.14, high: 1.145, low: 1.13, close: 1.135, volume: 25 },
      { time: base + 18000, open: 1.14, high: 1.145, low: 1.13, close: 1.135, volume: 25 },
    ];

    const out = aggregateTo4h(bars);
    expect(out).toHaveLength(1);
    expect(out[0]).toEqual({
      time: base,
      open: 1.1,
      high: 1.13,
      low: 1.08,
      close: 1.105,
      volume: 500,
    });
  });

  it("D-02-03: IntelligenceController.getCandles sets Cache-Control: no-store on empty candles", async () => {
    getLiveCandlesMock.mockResolvedValueOnce({
      symbol: "GBPUSD",
      timeframe: "1h",
      source: "Yahoo Finance",
      candles: [],
      spot: null,
    });

    const emptyRes = mockExpressRes();
    await IntelligenceController.getCandles(
      { query: { symbol: "GBPUSD", tf: "1h", limit: "120" } } as unknown as Request,
      emptyRes.res
    );
    expect(emptyRes.getStatus()).toBe(200);
    expect(emptyRes.getHeaders()["cache-control"]).toBe("no-store");

    getLiveCandlesMock.mockResolvedValueOnce({
      symbol: "GBPUSD",
      timeframe: "1h",
      source: "Yahoo Finance",
      candles: [{ time: 1_700_006_400, open: 1.25, high: 1.26, low: 1.24, close: 1.255, volume: 1000 }],
      spot: null,
    });

    const okRes = mockExpressRes();
    await IntelligenceController.getCandles(
      { query: { symbol: "GBPUSD", tf: "1h", limit: "120" } } as unknown as Request,
      okRes.res
    );
    expect(okRes.getStatus()).toBe(200);
    expect(okRes.getHeaders()["cache-control"]).toBe("public, max-age=30, s-maxage=60");
  });

  it("D-08-04: isDuplicateSocialHeadline deduplicates LinkedIn-only sent records", () => {
    const nowIso = new Date().toISOString();
    const baseRec: SocialDispatchMemoryRecord = {
      id: "mem-1",
      campaign_tag: "daily",
      dedup_key: "linkedin_daily_blog:2026-12-23",
      normalized_headline: "fed policy outlook shapes dollar liquidity",
      headline: "Fed Policy Outlook Shapes Dollar Liquidity",
      excerpt: "Desk brief",
      role: "macro",
      asset_scope: "USD",
      hook_style: "level_forecast",
      promo_id: null,
      telegram_sent: false,
      telegram_message_id: null,
      whatsapp_sent: false,
      linkedin_sent: true,
      linkedin_post_id: "urn:li:share:1",
      member_count_snapshot: null,
      views: 1,
      clicks: 0,
      quality_score: 0,
      escalated: false,
      sent_at: nowIso,
      last_engagement_at: null,
    };

    expect(
      isDuplicateSocialHeadline([baseRec], "linkedin_daily_blog:2026-12-23", "Another headline").duplicate
    ).toBe(true);
    expect(
      isDuplicateSocialHeadline(
        [baseRec],
        "other-key",
        "Fed Policy Outlook Shapes Dollar Liquidity Today"
      ).duplicate
    ).toBe(true);

    const unsent: SocialDispatchMemoryRecord = { ...baseRec, linkedin_sent: false };
    expect(
      isDuplicateSocialHeadline([unsent], "linkedin_daily_blog:2026-12-23", "Fed Policy Outlook Shapes Dollar Liquidity").duplicate
    ).toBe(false);
  });

  it("D-06-01/D-06-02: TradingJournal purges session state on app:logout/user switch and guards async account switches", () => {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), "src/pages/TradingJournal.tsx"),
      "utf-8"
    );
    expect(src).toContain('window.addEventListener("app:logout", onAppLogout)');
    expect(src).toContain('window.addEventListener("storage", onStorageSync)');
    expect(src).toContain("accountSwitchSeqRef.current !== seq || activeUserIdRef.current !== reqUserId");
    expect(src).toContain("if (prevUserId !== currentUserId)");
    expect(src).toContain("setAccounts([buildDefaultGuestAccount(10000)])");
    expect(src).toContain('setAlertEmail("")');
    expect(src).not.toMatch(/removeItem\(["']ifx_tradebook_quarantined_drafts_v1["']\)/);
  });
});
