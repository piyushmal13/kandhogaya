import crypto from "node:crypto";
import type { Request, Response } from "express";
import {
  RESEARCH_FEATURE_KEYS,
  ResearchCapabilitiesResponseSchema,
  type ResearchCapabilitiesData,
  type ResearchCapabilityState,
  type ResearchFeatureKey,
} from "../../shared/contracts/research/capabilities";

export interface CapabilityPolicyInput {
  authenticated: boolean;
  inferredTerritory: string | null;
  territoryReviewed?: boolean;
  serverFlags?: Partial<Record<"researchStudio" | "researchBacktests", boolean>>;
}

const LICENSE_GATED_FEATURES = new Set<ResearchFeatureKey>([
  "flow",
  "alerts",
  "copilot",
  "datasets",
]);

const LOCAL_SYNTHETIC_FEATURES = new Set<ResearchFeatureKey>([
  "studio",
  "chart",
  "indicators",
  "strategies",
  "backtests",
  "replay",
  "paper",
]);

/**
 * Default-deny server capability evaluator for IFXTrades Research Studio (V6 B07).
 * UI feature toggles and spoofed geo/territory headers never grant server capabilities.
 * Capability and quota payloads are advisory only and do NOT replace server-side
 * authorization, rights verification, or quota enforcement on individual endpoints.
 */
export function evaluateResearchCapabilities(
  input: CapabilityPolicyInput
): ResearchCapabilitiesData {
  const authenticated = Boolean(input.authenticated);
  const studioEnabled = authenticated && Boolean(input.serverFlags?.researchStudio);
  const backtestsEnabled = studioEnabled && Boolean(input.serverFlags?.researchBacktests);
  const territoryReviewed = Boolean(input.territoryReviewed);

  const features = {} as Record<ResearchFeatureKey, ResearchCapabilityState>;

  for (const key of RESEARCH_FEATURE_KEYS) {
    if (LICENSE_GATED_FEATURES.has(key)) {
      features[key] = { enabled: false, reasonCode: "RIGHTS_UNVERIFIED" };
      continue;
    }

    if (!authenticated) {
      features[key] = { enabled: false, reasonCode: "AUTH_REQUIRED" };
      continue;
    }

    if (!studioEnabled) {
      features[key] = { enabled: false, reasonCode: "FEATURE_FLAG_DISABLED" };
      continue;
    }

    if ((key === "backtests" || key === "replay" || key === "paper") && !backtestsEnabled) {
      features[key] = { enabled: false, reasonCode: "FEATURE_FLAG_DISABLED" };
      continue;
    }

    if (LOCAL_SYNTHETIC_FEATURES.has(key)) {
      features[key] = { enabled: true, reasonCode: "ENABLED" };
    } else {
      features[key] = { enabled: false, reasonCode: "FEATURE_FLAG_DISABLED" };
    }
  }

  return {
    tier: studioEnabled ? "synthetic_local" : "denied",
    authenticated,
    territory: {
      inferred: input.inferredTerritory,
      reviewed: territoryReviewed,
    },
    rightsState: "default_deny",
    quotas: studioEnabled
      ? {
          maxWorkspaces: 1,
          maxStrategies: 5,
          maxBacktestBars: backtestsEnabled ? 10000 : 0,
          maxAlerts: 0,
        }
      : {
          maxWorkspaces: 0,
          maxStrategies: 0,
          maxBacktestBars: 0,
          maxAlerts: 0,
        },
    features,
  };
}

function readBoolEnv(name: string): boolean {
  return (process.env[name] || "").trim().toLowerCase() === "true";
}

function resolveTerritoryHeader(req: Request): string | null {
  const raw =
    req.headers["cf-ipcountry"] ||
    req.headers["x-vercel-ip-country"] ||
    "";
  const val = Array.isArray(raw) ? raw[0] : raw;
  const clean = typeof val === "string" ? val.trim().toUpperCase() : "";
  return /^[A-Z]{2}$/.test(clean) && clean !== "XX" ? clean : null;
}

export const ResearchCapabilitiesController = {
  getCapabilities(req: Request, res: Response) {
    const reqWithUser = req as Request & { user?: { id?: string } };
    const authenticated = Boolean(reqWithUser.user?.id);
    const data = evaluateResearchCapabilities({
      authenticated,
      inferredTerritory: resolveTerritoryHeader(req),
      territoryReviewed: false,
      serverFlags: {
        researchStudio: readBoolEnv("IFX_RESEARCH_STUDIO_ENABLED"),
        researchBacktests: readBoolEnv("IFX_RESEARCH_BACKTESTS_ENABLED"),
      },
    });

    const payload = ResearchCapabilitiesResponseSchema.parse({
      success: true,
      data,
      error: null,
      meta: {
        requestId: crypto.randomUUID(),
        schemaVersion: "1",
        asOf: new Date().toISOString(),
      },
    });

    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).json(payload);
  },
};
