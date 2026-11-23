import { describe, expect, it } from "vitest";
import {
  filterEconomicCalendarEvents,
  getISTDateKey,
  getMarketSessionSnapshot,
  getNextHighImpactEvent
} from "../economicCalendar";

const now = new Date("2026-11-23T07:30:00.000Z");
const events = [
  { id: "cpi", event_name: "US CPI", currency: "USD", scheduled_time: "2026-11-23T12:30:00.000Z", impact: "high" },
  { id: "ecb", event_name: "ECB Rate Decision", currency: "EUR", scheduled_time: "2026-11-24T12:15:00.000Z", impact: "high" },
  { id: "boj", event_name: "BoJ Summary", currency: "JPY", scheduled_time: "2026-11-25T03:00:00.000Z", impact: "medium" },
  { id: "gold", event_name: "Gold inventory report", currency: "XAU", scheduled_time: "2026-11-26T09:00:00.000Z", impact: "low" },
  { id: "crypto", event_name: "Bitcoin ETF flows", currency: "CRYPTO", scheduled_time: "2026-11-27T10:00:00.000Z", impact: "medium" }
];

describe("economic calendar filters", () => {
  it("uses the Indian trading date for the Today range", () => {
    expect(getISTDateKey(now)).toBe("2026-11-23");
    expect(filterEconomicCalendarEvents(events, { impact: "all", currency: "all", dateRange: "today" }, now).map((event) => event.id)).toEqual(["cpi"]);
  });

  it("filters tomorrow and this week in IST", () => {
    expect(filterEconomicCalendarEvents(events, { impact: "all", currency: "all", dateRange: "tomorrow" }, now).map((event) => event.id)).toEqual(["ecb"]);
    expect(filterEconomicCalendarEvents(events, { impact: "all", currency: "all", dateRange: "this_week" }, now).map((event) => event.id)).toEqual(["cpi", "ecb", "boj", "gold", "crypto"]);
  });

  it("matches high impact and the XAU / CRYPTO currency aliases", () => {
    expect(filterEconomicCalendarEvents(events, { impact: "high", currency: "USD", dateRange: "this_week" }, now).map((event) => event.id)).toEqual(["cpi"]);
    expect(filterEconomicCalendarEvents(events, { impact: "all", currency: "XAU", dateRange: "this_week" }, now).map((event) => event.id)).toEqual(["gold"]);
    expect(filterEconomicCalendarEvents(events, { impact: "all", currency: "CRYPTO", dateRange: "this_week" }, now).map((event) => event.id)).toEqual(["crypto"]);
  });

  it("does not invent a next event when the feed has no future high-impact release", () => {
    expect(getNextHighImpactEvent([], now)).toBeNull();
    expect(getNextHighImpactEvent(events, now)?.id).toBe("cpi");
  });
});

describe("FX session clock", () => {
  it("shows IST and UTC clocks and the London/New York overlap", () => {
    const snapshot = getMarketSessionSnapshot(new Date("2026-11-23T13:00:00.000Z"));
    expect(snapshot.istTime).toBe("18:30");
    expect(snapshot.utcTime).toBe("13:00");
    expect(snapshot.activeSessions).toEqual(["London", "New York"]);
    expect(snapshot.hasOverlap).toBe(true);
  });

  it("marks the Tokyo/London overlap at the UTC session boundary", () => {
    const snapshot = getMarketSessionSnapshot(new Date("2026-11-23T08:30:00.000Z"));
    expect(snapshot.activeSessions).toEqual(["Tokyo", "London"]);
    expect(snapshot.hasOverlap).toBe(true);
  });

  it("marks the early UTC Sydney window as active", () => {
    const snapshot = getMarketSessionSnapshot(new Date("2026-11-23T02:00:00.000Z"));
    expect(snapshot.activeSessions).toEqual(["Sydney", "Tokyo"]);
    expect(snapshot.hasOverlap).toBe(true);
  });

  it("adjusts session UTC windows for regional daylight saving time", () => {
    const summer = getMarketSessionSnapshot(new Date("2026-07-06T07:30:00.000Z"));
    const winter = getMarketSessionSnapshot(new Date("2026-11-23T08:30:00.000Z"));
    const summerLondon = summer.sessions.find((session) => session.name === "London");
    const winterLondon = winter.sessions.find((session) => session.name === "London");
    expect(summerLondon?.utcWindow).toBe("07:00–16:00 UTC");
    expect(winterLondon?.utcWindow).toBe("08:00–17:00 UTC");
    expect(summerLondon?.active).toBe(true);
    expect(winterLondon?.active).toBe(true);
  });
});
