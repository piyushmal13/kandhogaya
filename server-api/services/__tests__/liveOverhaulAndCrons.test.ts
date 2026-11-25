import { describe, it, expect } from "vitest";
import type { Request } from "express";
import {
  containsForbiddenBranding,
  sanitizeEditorialText,
  stripForbiddenTerms,
} from "../validationPipeline";
import {
  inferCalendarCategory,
  inferCountryFromCurrency,
} from "../liveCalendarService";
import { isCronOrAdminAuthorized } from "../../controllers/CronController";
import { validateImageUrl } from "../mediaAssetService";

describe("Overhaul Validation, Calendar & Security Gates", () => {
  it("sanitizes raw RSS HTML/CDATA and blocks fake branding claims", () => {
    const cleaned = sanitizeEditorialText(
      "<![CDATA[<script>alert(1)</script><p>Fed holds rates steady &amp; warns on inflation &#8217;26.</p>]]>"
    );
    expect(cleaned).not.toContain("<script>");
    expect(cleaned).toContain("Fed holds rates steady");
    expect(containsForbiddenBranding("Equinix NY4 Campus Secaucus")).toBe(true);
    expect(containsForbiddenBranding("DUBAI · LONDON · BANGKOK · SINGAPORE")).toBe(true);
    expect(containsForbiddenBranding("Guaranteed returns with CHIMERA EA")).toBe(true);
    expect(stripForbiddenTerms("Powered by CHIMERA EA today")).not.toContain("CHIMERA");
  });

  it("infers macro calendar category and country accurately", () => {
    expect(inferCalendarCategory("US Core CPI m/m")).toBe("inflation");
    expect(inferCalendarCategory("Non-Farm Employment Change")).toBe("employment");
    expect(inferCalendarCategory("FOMC Monetary Policy Statement")).toBe("central_bank");
    expect(inferCalendarCategory("Preliminary GDP q/q")).toBe("growth");
    expect(inferCountryFromCurrency("USD")).toBe("United States");
    expect(inferCountryFromCurrency("EUR")).toBe("Euro Area");
  });

  it("rejects unsafe or blocked hotlink image URLs safely", async () => {
    expect(await validateImageUrl("https://picsum.photos/800/450")).toBe(false);
    expect(await validateImageUrl("https://fjvuzgkctuwmkhajmgeo.supabase.co/storage/v1/object/public/banners/test.png")).toBe(false);
    expect(await validateImageUrl("http://insecure.example.com/chart.png")).toBe(false);
    expect(await validateImageUrl("//protocol-relative.example.com/img.jpg")).toBe(false);
  });

  it("enforces CRON_SECRET Bearer or x-admin-key on CronController", () => {
    const prevCron = process.env.CRON_SECRET;
    const prevAdmin = process.env.ADMIN_SECRET_KEY;
    const prevEnv = process.env.NODE_ENV;
    process.env.CRON_SECRET = "test-cron-secret-123456";
    process.env.ADMIN_SECRET_KEY = "test-admin-secret-123456";
    process.env.NODE_ENV = "production";

    const unauthReq = { headers: {}, query: {} } as unknown as Request;
    const validBearerReq = {
      headers: { authorization: "Bearer test-cron-secret-123456" },
      query: {},
    } as unknown as Request;
    const validAdminReq = {
      headers: { "x-admin-key": "test-admin-secret-123456" },
      query: {},
    } as unknown as Request;

    expect(isCronOrAdminAuthorized(unauthReq)).toBe(false);
    expect(isCronOrAdminAuthorized(validBearerReq)).toBe(true);
    expect(isCronOrAdminAuthorized(validAdminReq)).toBe(true);

    process.env.CRON_SECRET = prevCron;
    process.env.ADMIN_SECRET_KEY = prevAdmin;
    process.env.NODE_ENV = prevEnv;
  });
});
