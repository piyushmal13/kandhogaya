import { describe, expect, it } from "vitest";
import { getAccess } from "./accessEngine";

describe("accessEngine — unified product & RBAC capabilities", () => {
  it("grants only baseline workspace to signed-out visitors", () => {
    const access = getAccess(null, []);
    expect(access.tradebook).toBe(true);
    expect(access.tradebookPro).toBe(false);
    expect(access.academyCohort).toBe(false);
    expect(access.admin).toBe(false);
  });

  it("keeps Free signed-in users strictly isolated from Pro & Admin", () => {
    const access = getAccess({ id: "u1", role: "user", isPro: false }, []);
    expect(access.tradebook).toBe(true);
    expect(access.tradebookPro).toBe(false);
    expect(access.academyCohort).toBe(false);
    expect(access.admin).toBe(false);
  });

  it("separates $10 Tradebook Pro pass from $99 Academy Cohort pass and ignores expired rows", () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const past = new Date(Date.now() - 86_400_000).toISOString();

    const tbAccess = getAccess(
      { id: "u1", role: "user", isPro: false },
      [{ feature: "tradebook_10_pass", active: true, expires_at: future }]
    );
    expect(tbAccess.tradebookPro).toBe(true);
    expect(tbAccess.academyCohort).toBe(false);

    const expiredAccess = getAccess(
      { id: "u1", role: "user", isPro: false },
      [{ feature: "academy_full_99", active: true, expires_at: past }]
    );
    expect(expiredAccess.academyCohort).toBe(false);
    expect(expiredAccess.tradebookPro).toBe(false);

    const cohortAccess = getAccess(
      { id: "u1", role: "user", isPro: false },
      [{ feature: "academy_full_99", active: true, expires_at: future }]
    );
    expect(cohortAccess.academyCohort).toBe(true);
    expect(cohortAccess.academy).toBe(true);
  });

  it("grants full workspace & CRM privileges to admin and owner roles", () => {
    const ownerAccess = getAccess({ id: "owner", role: "owner", isPro: true }, []);
    expect(ownerAccess.admin).toBe(true);
    expect(ownerAccess.tradebookPro).toBe(true);
    expect(ownerAccess.academyCohort).toBe(true);
    expect(ownerAccess.crm).toBe(true);
  });
});
