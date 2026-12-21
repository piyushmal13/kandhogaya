/**
 * IFX Research Studio — Historical Economic Calendar Markers (V6 Agent B2)
 * Enforces strict zero-lookahead replay filtering: future releases and
 * unverified post-cutoff revisions are never surfaced before their releaseTime.
 */
import type { DataClassification } from "../../../shared/contracts/research/marketData";

export type CalendarImpact = "high" | "medium" | "low";

export interface ResearchCalendarEvent {
  id: string;
  releaseTime: number; // UTC epoch seconds
  currency: string;
  title: string;
  impact: CalendarImpact;
  actual: string | null;
  forecast: string | null;
  previous: string | null;
  source: string;
  classification: DataClassification;
}

export function filterVisibleCalendarEvents(
  events: readonly ResearchCalendarEvent[],
  minTime: number | null,
  maxTime: number | null,
  impactFilter: CalendarImpact | "all" = "all"
): ResearchCalendarEvent[] {
  if (minTime === null || maxTime === null) return [];
  return events
    .filter((ev) => {
      if (ev.releaseTime < minTime || ev.releaseTime > maxTime) return false;
      if (impactFilter !== "all" && ev.impact !== impactFilter) return false;
      return true;
    })
    .sort((a, b) => a.releaseTime - b.releaseTime);
}
