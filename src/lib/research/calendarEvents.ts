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
  /** Optional UTC epoch seconds when the release value was actually published. */
  publishedAt?: number | null;
  /** Optional UTC epoch seconds when a revision became publicly known. */
  revisedAt?: number | null;
  /** Optional explicit as-of availability cutoff (defaults to publishedAt ?? releaseTime). */
  availableAt?: number | null;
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
      if (!Number.isFinite(ev.releaseTime) || ev.releaseTime < minTime || ev.releaseTime > maxTime) return false;
      // Revision-safe as-of check: reject non-finite timestamps, late publications, and post-cutoff revisions
      const knownAt = ev.availableAt ?? ev.publishedAt ?? ev.releaseTime;
      if (!Number.isFinite(knownAt) || knownAt > maxTime) return false;
      if (ev.revisedAt !== undefined && ev.revisedAt !== null && (!Number.isFinite(ev.revisedAt) || ev.revisedAt > maxTime)) {
        return false;
      }
      if (impactFilter !== "all" && ev.impact !== impactFilter) return false;
      return true;
    })
    .sort((a, b) => a.releaseTime - b.releaseTime);
}
