import { z } from "zod";

/**
 * Advisory capability & quota contract for Research Studio (V6 B06).
 * Responses are client-facing capability hints only and never replace
 * server-side authorization, rights checks, or quota enforcement on mutations/queries.
 */
export const RESEARCH_FEATURE_KEYS = [
  "studio",
  "chart",
  "indicators",
  "strategies",
  "backtests",
  "replay",
  "paper",
  "alerts",
  "flow",
  "copilot",
  "datasets",
] as const;

export const ResearchFeatureKeySchema = z.enum(RESEARCH_FEATURE_KEYS);
export type ResearchFeatureKey = z.infer<typeof ResearchFeatureKeySchema>;

export const CapabilityReasonCodeSchema = z.enum([
  "FEATURE_FLAG_DISABLED",
  "RIGHTS_UNVERIFIED",
  "AUTH_REQUIRED",
  "TERRITORY_UNREVIEWED",
  "ENABLED",
]);
export type CapabilityReasonCode = z.infer<typeof CapabilityReasonCodeSchema>;

export const ResearchCapabilityStateSchema = z.object({
  enabled: z.boolean(),
  reasonCode: CapabilityReasonCodeSchema,
});
export type ResearchCapabilityState = z.infer<typeof ResearchCapabilityStateSchema>;

export const ResearchCapabilitiesDataSchema = z.object({
  tier: z.enum(["denied", "synthetic_local"]),
  authenticated: z.boolean(),
  territory: z.object({
    inferred: z.string().nullable(),
    reviewed: z.boolean(),
  }),
  rightsState: z.literal("default_deny"),
  quotas: z.object({
    maxWorkspaces: z.number().int().nonnegative(),
    maxStrategies: z.number().int().nonnegative(),
    maxBacktestBars: z.number().int().nonnegative(),
    maxAlerts: z.number().int().nonnegative(),
  }),
  features: z.record(ResearchFeatureKeySchema, ResearchCapabilityStateSchema),
});
export type ResearchCapabilitiesData = z.infer<typeof ResearchCapabilitiesDataSchema>;

export const ResearchEnvelopeMetaSchema = z.object({
  requestId: z.string().min(1),
  schemaVersion: z.literal("1"),
  asOf: z.string().datetime(),
});

export const ResearchCapabilitiesResponseSchema = z.object({
  success: z.literal(true),
  data: ResearchCapabilitiesDataSchema,
  error: z.null(),
  meta: ResearchEnvelopeMetaSchema,
});
export type ResearchCapabilitiesResponse = z.infer<typeof ResearchCapabilitiesResponseSchema>;
