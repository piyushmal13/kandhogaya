import { describe, expect, it } from "vitest";
import { classifyFreshness, DataClassificationSchema, DataProvenanceSchema, InstrumentIdSchema } from "./marketData";

describe("V6 Canonical Instrument & Data Provenance Contracts", () => {
  it("validates canonical InstrumentId and DataProvenance schemas", () => {
    const inst = InstrumentIdSchema.parse({
      assetClass: "fx",
      venue: "XNAS",
      symbol: "EURUSD",
      currency: "USD",
      tickSize: "0.00001",
      lotSize: "100000",
      timezone: "UTC",
      rightsId: null,
    });
    expect(inst.symbol).toBe("EURUSD");

    const prov = DataProvenanceSchema.parse({
      source: "user_csv",
      datasetVersion: "v1",
      delaySeconds: 0,
      asOf: "2026-12-20T12:00:00Z",
      sha256: "a".repeat(64),
      licenseState: "user_provided",
      classification: DataClassificationSchema.enum.HISTORICAL_SIMULATION,
      timezone: "UTC",
      permittedUsage: "offline_research_only",
    });
    expect(prov.licenseState).toBe("user_provided");
    expect(prov.classification).toBe("HISTORICAL_SIMULATION");
  });

  it("classifies unlicensed or missing provenance as unavailable and never fresh", () => {
    const now = Date.parse("2026-12-20T12:00:30Z");
    expect(classifyFreshness(null, now)).toBe("unavailable");
    expect(
      classifyFreshness(
        {
          source: "unknown",
          datasetVersion: "v1",
          delaySeconds: 0,
          asOf: "2026-12-20T12:00:25Z",
          sha256: null,
          licenseState: "unlicensed",
        },
        now
      )
    ).toBe("unavailable");
    expect(
      classifyFreshness(
        {
          source: "licensed_feed",
          datasetVersion: "v1",
          delaySeconds: 0,
          asOf: "2026-12-20T12:00:20Z",
          sha256: null,
          licenseState: "licensed",
        },
        now
      )
    ).toBe("fresh");
    expect(
      classifyFreshness(
        {
          source: "licensed_feed",
          datasetVersion: "v1",
          delaySeconds: 300,
          asOf: "2026-12-20T11:55:00Z",
          sha256: null,
          licenseState: "licensed",
        },
        now
      )
    ).toBe("delayed");
    expect(
      classifyFreshness(
        {
          source: "licensed_feed",
          datasetVersion: "v1",
          delaySeconds: 0,
          asOf: "2026-12-20T11:00:00Z",
          sha256: null,
          licenseState: "licensed",
        },
        now
      )
    ).toBe("stale");
  });
});
