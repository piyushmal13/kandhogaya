import { describe, expect, it } from "vitest";
import {
  DEFAULT_PIPELINES,
  emailDomain,
  eventIdempotencyKey,
  findStage,
  isTransitionAllowed,
  legacyDealStageToKey,
  legacyRetailStageToKey,
  personMatchReason,
  slaDueAt,
  stageKeyToLegacyDealStage,
  weightedForecast,
  resolvePipeline,
} from "../../../server-api/services/crmUnifiedService";

const retail = DEFAULT_PIPELINES.find((p) => p.id === "retail")!;
const b2b = DEFAULT_PIPELINES.find((p) => p.id === "b2b_sponsor")!;

describe("stage catalog", () => {
  it("gives every pipeline a unique stage vocabulary inside 0–100", () => {
    for (const pipeline of DEFAULT_PIPELINES) {
      const keys = pipeline.stages.map((s) => s.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const stage of pipeline.stages) {
        expect(stage.probability).toBeGreaterThanOrEqual(0);
        expect(stage.probability).toBeLessThanOrEqual(100);
      }
      // Exactly the terminal stages may carry 0% or 100%.
      expect(pipeline.stages.some((s) => s.probability === 100)).toBe(true);
    }
  });

  it("resolves an unknown pipeline id to a real pipeline instead of throwing", () => {
    expect(resolvePipeline(DEFAULT_PIPELINES, "does_not_exist").id).toBe(DEFAULT_PIPELINES[0].id);
    expect(resolvePipeline(DEFAULT_PIPELINES, "b2b_sponsor").id).toBe("b2b_sponsor");
  });
});

describe("isTransitionAllowed", () => {
  it("allows forward moves and skips", () => {
    expect(isTransitionAllowed(retail, "new", "qualified").allowed).toBe(true);
    expect(isTransitionAllowed(b2b, "prospect", "contract_sent").allowed).toBe(true);
  });

  it("rejects a move to the same stage", () => {
    const result = isTransitionAllowed(retail, "proposal", "proposal");
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/already/i);
  });

  it("rejects unknown target stages", () => {
    expect(isTransitionAllowed(retail, "new", "invented").allowed).toBe(false);
  });

  it("locks a terminal stage unless the move is an explicit reopen", () => {
    expect(isTransitionAllowed(b2b, "live_sponsor", "prospect").allowed).toBe(false);
    expect(isTransitionAllowed(b2b, "live_sponsor", "prospect", { reopen: true }).allowed).toBe(true);
  });

  it("does not allow a won contact to be marked lost without a reopen", () => {
    expect(isTransitionAllowed(retail, "won", "lost").allowed).toBe(false);
  });
});

describe("legacy vocabulary mapping", () => {
  it("maps the five legacy deal stages onto the seeded catalog", () => {
    expect(legacyDealStageToKey("lead")).toBe("prospect");
    expect(legacyDealStageToKey("evaluation")).toBe("audited");
    expect(legacyDealStageToKey("closed_won")).toBe("live_sponsor");
    expect(legacyDealStageToKey("closed_lost")).toBe("churned");
  });

  it("round-trips a deal stage back to the legacy column", () => {
    expect(stageKeyToLegacyDealStage("audited")).toBe("evaluation");
    expect(stageKeyToLegacyDealStage("live_sponsor")).toBe("closed_won");
  });

  it("maps retail Kanban labels onto canonical contact stages", () => {
    expect(legacyRetailStageToKey("NEW")).toBe("new");
    expect(legacyRetailStageToKey("PAYMENT_PENDING")).toBe("negotiation");
    expect(legacyRetailStageToKey("CONVERTED")).toBe("won");
    expect(legacyRetailStageToKey("nonsense")).toBe("new");
  });
});

describe("weightedForecast", () => {
  it("weights value by probability and commits only at 65% or more", () => {
    const summary = weightedForecast([
      { id: "a", deal_value: 10000, probability: 100, expected_close: "2027-01-15", status: "open", pipeline_id: "b2b_sponsor" },
      { id: "b", deal_value: 10000, probability: 50, expected_close: null, status: "open", pipeline_id: "b2b_sponsor" },
      { id: "c", deal_value: 5000, probability: 20, status: "open", pipeline_id: "bespoke_algo" },
      { id: "d", deal_value: 99999, probability: 100, status: "lost", pipeline_id: "b2b_sponsor" },
    ]);
    expect(summary.open_count).toBe(3);
    expect(summary.best_case).toBe(25000);
    expect(summary.weighted).toBe(16000);
    expect(summary.commit).toBe(10000);
    expect(summary.missing_close_date).toBe(2);
  });

  it("treats a missing probability as zero rather than guessing", () => {
    const summary = weightedForecast([{ id: "x", deal_value: 8000, probability: null }]);
    expect(summary.weighted).toBe(0);
    expect(summary.best_case).toBe(8000);
    expect(summary.commit).toBe(0);
  });

  it("returns zeroes for an empty pipeline", () => {
    expect(weightedForecast([])).toMatchObject({ commit: 0, best_case: 0, weighted: 0, open_count: 0 });
  });
});

describe("identity helpers", () => {
  it("matches people on phone before name+domain", () => {
    expect(personMatchReason({ phone: "+91999", email: "a@x.com" }, { phone: "+91999", email: "b@y.com" })).toEqual({
      reason: "same_phone",
      confidence: 95,
    });
    expect(
      personMatchReason({ email: "a@broker.com", full_name: "Jane Doe" }, { email: "jane@broker.com", full_name: "jane doe" })
    ).toEqual({ reason: "same_name_domain", confidence: 70 });
    expect(personMatchReason({ email: "a@x.com", full_name: "A" }, { email: "b@y.com", full_name: "B" })).toBeNull();
  });

  it("extracts a normalized domain and rejects invalid emails", () => {
    expect(emailDomain("Jane@Broker.IO")).toBe("broker.io");
    expect(emailDomain("not-an-email")).toBeNull();
  });

  it("builds a stable, collision-resistant event key", () => {
    expect(eventIdempotencyKey(["Deal Stage Changed", " abc-1 ", "live_sponsor", 12])).toBe(
      "deal-stage-changed:abc-1:live_sponsor:12"
    );
  });
});

describe("slaDueAt", () => {
  it("returns null for terminal stages and a real deadline otherwise", () => {
    const won = findStage(retail, "won")!;
    const contacted = findStage(retail, "contacted")!;
    expect(slaDueAt(won)).toBeNull();
    const due = slaDueAt(contacted, new Date("2027-01-01T00:00:00.000Z"));
    expect(due).toBe("2027-01-03T00:00:00.000Z");
  });
});
