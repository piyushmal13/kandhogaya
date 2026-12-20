import { afterEach, describe, expect, it } from "vitest";
import { CANONICAL_BOSS_EMAIL, getOwnerEmail, isBossEmail } from "./crmAccess";

describe("crmAccess owner rotation & fail-closed boundaries (P0-C)", () => {
  const origOwner = process.env.CRM_OWNER_EMAIL;

  afterEach(() => {
    if (origOwner === undefined) delete process.env.CRM_OWNER_EMAIL;
    else process.env.CRM_OWNER_EMAIL = origOwner;
  });

  it("revokes hardcoded CANONICAL_BOSS_EMAIL when CRM_OWNER_EMAIL is rotated", () => {
    process.env.CRM_OWNER_EMAIL = "rotated-owner@ifxtrades.com";

    expect(getOwnerEmail()).toBe("rotated-owner@ifxtrades.com");
    expect(isBossEmail("rotated-owner@ifxtrades.com")).toBe(true);
    expect(isBossEmail("ROTATED-OWNER@IFXTRADES.COM")).toBe(true);
    expect(isBossEmail(CANONICAL_BOSS_EMAIL)).toBe(false);
    expect(isBossEmail("outsider@example.com")).toBe(false);
    expect(isBossEmail(null)).toBe(false);
  });

  it("falls back to CANONICAL_BOSS_EMAIL only when CRM_OWNER_EMAIL is unset", () => {
    delete process.env.CRM_OWNER_EMAIL;
    expect(getOwnerEmail()).toBe(CANONICAL_BOSS_EMAIL);
    expect(isBossEmail(CANONICAL_BOSS_EMAIL)).toBe(true);
  });
});
