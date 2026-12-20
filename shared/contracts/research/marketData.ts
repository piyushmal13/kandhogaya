import { z } from "zod";

export const AssetClassSchema = z.enum([
  "fx",
  "metal",
  "equity",
  "etf",
  "index",
  "crypto",
  "futures",
]);

export const InstrumentIdSchema = z.object({
  assetClass: AssetClassSchema,
  venue: z.string().min(1),
  symbol: z.string().min(1),
  currency: z.string().length(3),
  tickSize: z.string().regex(/^\d+(\.\d+)?$/),
  lotSize: z.string().regex(/^\d+(\.\d+)?$/),
  timezone: z.string().min(1),
  rightsId: z.string().min(1).nullable(),
});
export type InstrumentId = z.infer<typeof InstrumentIdSchema>;

export const LicenseStateSchema = z.enum([
  "unlicensed",
  "user_provided",
  "licensed",
]);

export const DataClassificationSchema = z.enum([
  "LIVE_MARKET",
  "DELAYED_MARKET",
  "HISTORICAL_MARKET",
  "ACTUAL_CUSTOMER_LEDGER",
  "HISTORICAL_SIMULATION",
  "PAPER_TRADING",
  "SYNTHETIC_DEMO",
  "UNAVAILABLE",
]);
export type DataClassification = z.infer<typeof DataClassificationSchema>;

export const DataProvenanceSchema = z.object({
  source: z.string().min(1),
  datasetVersion: z.string().min(1),
  delaySeconds: z.number().int().nonnegative(),
  asOf: z.string().datetime(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).nullable(),
  licenseState: LicenseStateSchema,
  classification: DataClassificationSchema.optional(),
  timezone: z.string().min(1).optional(),
  permittedUsage: z.string().min(1).optional(),
});
export type DataProvenance = z.infer<typeof DataProvenanceSchema>;

export type FreshnessStatus = "fresh" | "delayed" | "stale" | "unavailable";

export function classifyFreshness(
  provenance: DataProvenance | null | undefined,
  nowMs: number,
  maxFreshAgeSeconds = 60,
  maxDelayedAgeSeconds = 900
): FreshnessStatus {
  if (!provenance || provenance.licenseState === "unlicensed") return "unavailable";
  const asOfMs = Date.parse(provenance.asOf);
  if (!Number.isFinite(asOfMs)) return "unavailable";
  const ageSeconds = Math.max(0, (nowMs - asOfMs) / 1000);
  if (provenance.delaySeconds > 0 && ageSeconds <= maxDelayedAgeSeconds) return "delayed";
  if (ageSeconds <= maxFreshAgeSeconds) return "fresh";
  if (ageSeconds <= maxDelayedAgeSeconds) return "delayed";
  return "stale";
}
