import { describe, expect, it } from "vitest";
import { filterVisibleCalendarEvents, type ResearchCalendarEvent } from "./calendarEvents";

const EVENTS: ResearchCalendarEvent[] = [
  {
    id: "ev-1",
    releaseTime: 100,
    currency: "USD",
    title: "FOMC Rate Decision",
    impact: "high",
    actual: "4.50%",
    forecast: "4.50%",
    previous: "4.75%",
    source: "Federal Reserve",
    classification: "HISTORICAL_MARKET",
  },
  {
    id: "ev-2",
    releaseTime: 300,
    currency: "EUR",
    title: "ECB CPI Flash",
    impact: "medium",
    actual: "2.2%",
    forecast: "2.3%",
    previous: "2.4%",
    source: "Eurostat",
    classification: "HISTORICAL_MARKET",
  },
  {
    id: "ev-3",
    releaseTime: 500,
    currency: "USD",
    title: "Non-Farm Payrolls",
    impact: "high",
    actual: "180K",
    forecast: "175K",
    previous: "165K",
    source: "BLS",
    classification: "HISTORICAL_MARKET",
  },
];

describe("Historical Economic Calendar Replay Isolation (B2)", () => {
  it("excludes future events beyond maxTime and filters by impact", () => {
    const visible = filterVisibleCalendarEvents(EVENTS, 100, 350, "all");
    expect(visible.map((e) => e.id)).toEqual(["ev-1", "ev-2"]);

    const highOnly = filterVisibleCalendarEvents(EVENTS, 100, 600, "high");
    expect(highOnly.map((e) => e.id)).toEqual(["ev-1", "ev-3"]);
  });

  it("blocks late publications and post-cutoff revisions (as-of safety)", () => {
    const withRevisions: ResearchCalendarEvent[] = [
      { ...EVENTS[0], publishedAt: 400 },
      { ...EVENTS[1], revisedAt: 450 },
      { ...EVENTS[2], releaseTime: 200, availableAt: 210 },
    ];
    const visible = filterVisibleCalendarEvents(withRevisions, 100, 350, "all");
    expect(visible.map((e) => e.id)).toEqual(["ev-3"]);
  });
});
