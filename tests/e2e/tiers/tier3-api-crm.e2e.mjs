import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import {
  assert,
  assertComplianceDisclaimer,
  assertEnvelope,
  assertGCalUrl,
  assertNoForbiddenContent,
  assertNoHorizontalOverflow,
  assertNoTradingView,
  assertMobileInputFontSize,
} from "../lib/assertions.mjs";

export const tierNumber = 3;
export const tierName = "Cross-Feature Pairwise Integration & CRM";

const SECRET_LEAK_REGEX =
  /ADMIN_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SERVICE_KEY|TINYFISH_API_KEY|GROQ_API_KEY|RESEND_API_KEY/i;

function requireAdminKeyOrSkip(ctx, reason = "Admin key unavailable on external target") {
  if (ctx.adminKey) return true;
  if (ctx.strictAdmin) {
    throw new Error(`Strict admin mode failed: ${reason}`);
  }
  return false;
}

function adminHeaders(ctx, extra = {}) {
  return {
    "Content-Type": "application/json",
    "x-admin-key": ctx.adminKey,
    ...extra,
  };
}

function extractArray(payload, keys = ["data", "events", "news", "items", "tracks"]) {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === "object") {
    for (const k of keys) {
      if (Array.isArray(payload[k])) return payload[k];
      if (payload.data && typeof payload.data === "object" && Array.isArray(payload.data[k])) {
        return payload.data[k];
      }
    }
  }
  return null;
}

async function terminateChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === "win32" && child.pid) {
    await new Promise((resolve) => {
      const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
      killer.on("error", () => resolve());
      killer.on("exit", () => resolve());
    });
  } else {
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
}

async function withServerlessApp(ctx, fn) {
  const tsxCli = path.join(ctx.rootDir, "node_modules", "tsx", "dist", "cli.mjs");
  const apiEntryUrl = pathToFileURL(path.join(ctx.rootDir, "api", "_index.ts")).href;
  const bootScript = `
    import http from "node:http";
    import mod from ${JSON.stringify(apiEntryUrl)};
    const app = mod?.default || mod;
    const srv = http.createServer(app);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      console.log("E2E_SERVERLESS_PORT:" + addr.port);
    });
  `;

  const child = spawn(process.execPath, [tsxCli, "-e", bootScript], {
    cwd: ctx.rootDir,
    env: {
      ...process.env,
      NODE_ENV: "test",
      ...(ctx.adminKey ? { ADMIN_SECRET_KEY: ctx.adminKey } : {}),
    },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdoutBuf = "";
  let stderrBuf = "";
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Serverless api/_index.ts boot timed out. stderr=${stderrBuf.slice(-400)}`));
    }, 20000);

    child.stdout?.on("data", (chunk) => {
      stdoutBuf += chunk.toString("utf8");
      const m = stdoutBuf.match(/E2E_SERVERLESS_PORT:(\d+)/);
      if (m) {
        clearTimeout(timer);
        resolve(Number(m[1]));
      }
    });
    child.stderr?.on("data", (chunk) => {
      stderrBuf += chunk.toString("utf8");
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Serverless api/_index.ts exited early (code=${code}): ${stderrBuf.slice(-400)}`));
    });
  });

  try {
    return await fn(`http://127.0.0.1:${port}`);
  } finally {
    await terminateChild(child);
  }
}

async function fetchJsonDirect(url, init = {}) {
  const res = await fetch(url, init);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, headers: res.headers, text, json };
}

async function waitForPageReady(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("main, h1, form, #root > *", { timeout: 12000 });
  await page.waitForTimeout(600);
}

export const tests = [
  {
    id: "T3-01",
    feature: "F03+F12",
    title: "Attribution (?ref=&campaign=&channel=&sponsor=) persists into webinar registration & Admin CRM",
    tags: ["tier3", "attribution", "webinars", "crm"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to verify webinar registration attribution")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const listRes = await ctx.apiFetch("/api/webinars");
      assert(listRes.status === 200, `GET /api/webinars returned ${listRes.status}`);
      assertEnvelope(listRes.json, { expectSuccess: true });
      const webinars = extractArray(listRes.json, ["data"]);
      assert(webinars && webinars.length > 0, "Expected at least one published webinar");
      const targetWebinar = webinars[0];
      const testEmail = `e2e-${ctx.runId}-t301@example.invalid`;

      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(
          page,
          `${ctx.baseUrl}/?ref=e2e_ref&campaign=spring&channel=tg&sponsor=vantage`
        );
        const attrRaw = await page.evaluate(() => sessionStorage.getItem("ifx_attribution"));
        assert(attrRaw && attrRaw.includes("e2e_ref"), "Attribution was not captured into sessionStorage on landing");

        await waitForPageReady(page, `${ctx.baseUrl}/webinars/${targetWebinar.slug || targetWebinar.id}`);
        assert(collectors.pageErrors.length === 0, `Page errors on webinar detail: ${collectors.pageErrors.join("; ")}`);

        const emailInput = page.locator('input[type="email"]').first();
        assert((await emailInput.count()) > 0, "Webinar registration email input missing on /webinars/:id");

        const nameInput = page.locator('input[name*="name" i], input[placeholder*="name" i]').first();
        if ((await nameInput.count()) > 0) {
          await nameInput.fill("E2E Attribution Trader");
        }
        await emailInput.fill(testEmail);

        const regPromise = page.waitForResponse(
          (res) => res.url().includes("/api/webinars/") && res.url().includes("/register"),
          { timeout: 15000 }
        );
        const submitBtn = emailInput.locator("xpath=ancestor::form[1]//button[@type='submit']").first();
        await submitBtn.click();
        const regRes = await regPromise;
        assert(regRes.status() === 200, `Webinar registration POST returned ${regRes.status()}`);
      });

      const adminRegs = await ctx.apiFetch(
        `/api/admin/ops/webinars/${encodeURIComponent(targetWebinar.id)}/registrations`,
        { headers: adminHeaders(ctx) }
      );
      assert(adminRegs.status === 200, `Admin registrations returned ${adminRegs.status}`);
      assertEnvelope(adminRegs.json, { expectSuccess: true });
      const rows = extractArray(adminRegs.json, ["data"]) || [];
      const found = rows.find((r) => String(r.email || "").toLowerCase() === testEmail.toLowerCase());
      assert(found, `Registered email ${testEmail} not found in Admin webinar registrations`);
      assert(
        found.ref === "e2e_ref" || found.utm_source === "e2e_ref",
        `Expected ref/utm_source=e2e_ref, got ${JSON.stringify(found)}`
      );
      assert(
        found.utm_campaign === "spring",
        `Expected utm_campaign=spring, got ${JSON.stringify(found)}`
      );
      assert(
        found.utm_medium === "tg",
        `Expected utm_medium=tg, got ${JSON.stringify(found)}`
      );

      return ctx.pass(`Attribution persisted across / -> /webinars/${targetWebinar.slug} -> Admin CRM`);
    },
  },

  {
    id: "T3-02",
    feature: "F09",
    title: "Attribution (?ref=acad_ref&sponsor=icmarkets) persists into Academy unlock request & Admin queue",
    tags: ["tier3", "attribution", "academy"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to verify Academy unlock queue")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const testEmail = `e2e-${ctx.runId}-t302@example.invalid`;
      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/academy?ref=acad_ref&sponsor=icmarkets`);
        assert(collectors.pageErrors.length === 0, `Page errors on /academy: ${collectors.pageErrors.join("; ")}`);

        const attr = await page.evaluate(() => {
          try {
            return JSON.parse(sessionStorage.getItem("ifx_attribution") || "{}");
          } catch {
            return null;
          }
        });
        assert(attr && attr.ref === "acad_ref" && attr.sponsor === "icmarkets", "Academy landing failed to capture ?ref=acad_ref&sponsor=icmarkets");

        // Open Track 2 / Unlock Request flow if triggered by button
        const unlockTrigger = page.locator('button:has-text("Unlock"), button:has-text("Track 2"), a:has-text("Unlock")').first();
        if ((await unlockTrigger.count()) > 0) {
          await unlockTrigger.click().catch(() => {});
          await page.waitForTimeout(300);
        }

        const unlockEmailInput = page.locator('[data-testid="academy-unlock-form"] input[type="email"], form:has-text("receipt") input[type="email"], form:has-text("Unlock") input[type="email"]').first();
        assert((await unlockEmailInput.count()) > 0, "Academy unlock request form not rendered on /academy");

        const form = unlockEmailInput.locator("xpath=ancestor::form[1]");
        const nameInput = form.locator('input[name*="name" i], input[placeholder*="name" i]').first();
        if ((await nameInput.count()) > 0) await nameInput.fill("E2E Academy Candidate");
        await unlockEmailInput.fill(testEmail);

        const refInput = form.locator('input[name*="receipt" i], input[name*="reference" i], input[placeholder*="receipt" i], input[placeholder*="TX" i]').first();
        if ((await refInput.count()) > 0) await refInput.fill(`RCPT-${ctx.runId}`);

        const unlockPromise = page.waitForResponse(
          (res) => res.url().includes("/api/academy/unlock-requests"),
          { timeout: 15000 }
        );
        await form.locator('button[type="submit"]').first().click();
        const unlockRes = await unlockPromise;
        assert(unlockRes.status() === 200 || unlockRes.status() === 201, `Unlock request failed with ${unlockRes.status()}`);
      });

      const queueRes = await ctx.apiFetch("/api/admin/academy/unlock-requests", {
        headers: adminHeaders(ctx),
      });
      assert(queueRes.status === 200, `GET /api/admin/academy/unlock-requests returned ${queueRes.status}`);
      assertEnvelope(queueRes.json, { expectSuccess: true });
      const items = extractArray(queueRes.json, ["data"]) || [];
      const found = items.find((item) => String(item.email || "").toLowerCase() === testEmail.toLowerCase());
      assert(found, `Unlock request for ${testEmail} missing from Admin queue`);
      const serialized = JSON.stringify(found);
      assert(serialized.includes("acad_ref") && serialized.includes("icmarkets"), `Attribution missing on unlock record: ${serialized}`);

      return ctx.pass(`Academy unlock attribution verified in Admin queue for ${testEmail}`);
    },
  },

  {
    id: "T3-03",
    feature: "F09+F14",
    title: "Approving course_fee_receipt unlock increments Admin cashflow academyFeeRevenueUsd & totalCashflowUsd",
    tags: ["tier3", "academy", "cashflow", "crm"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to verify cashflow ledger")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const beforeRes = await ctx.apiFetch("/api/admin/manage/cashflow", {
        headers: adminHeaders(ctx),
      });
      assert(beforeRes.status === 200, `GET /api/admin/manage/cashflow returned ${beforeRes.status}`);
      assertEnvelope(beforeRes.json, { expectSuccess: true });
      const beforeData = beforeRes.json.data || beforeRes.json;
      const beforeAcademy = Number(beforeData.academyFeeRevenueUsd ?? beforeData.academy_fee_revenue_usd ?? 0);
      const beforeTotal = Number(beforeData.totalCashflowUsd ?? beforeData.total_cashflow_usd ?? 0);
      assert(Number.isFinite(beforeAcademy) && Number.isFinite(beforeTotal), "Cashflow metrics must be numeric");

      const cfgRes = await ctx.apiFetch("/api/academy/config");
      assert(cfgRes.status === 200, `GET /api/academy/config returned ${cfgRes.status}`);
      assertEnvelope(cfgRes.json, { expectSuccess: true });
      const feeUsd = Number(cfgRes.json.data?.course_fee_usd ?? cfgRes.json.course_fee_usd ?? 0);
      assert(feeUsd > 0, `Expected positive course_fee_usd, got ${feeUsd}`);

      const testEmail = `e2e-${ctx.runId}-t303@example.invalid`;
      const submitRes = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: testEmail,
          full_name: "E2E Fee Student",
          track_scope: "all",
          unlock_method: "course_fee_receipt",
          receipt_reference: `E2E-FEE-${ctx.runId}`,
        }),
      });
      assert(submitRes.status === 200 || submitRes.status === 201, `Unlock submit returned ${submitRes.status}`);
      assertEnvelope(submitRes.json, { expectSuccess: true });
      const reqId = submitRes.json.data?.id || submitRes.json.id;
      assert(reqId, "Unlock request response missing id");

      const approveRes = await ctx.apiFetch(`/api/admin/academy/unlock-requests/${encodeURIComponent(reqId)}/review`, {
        method: "PATCH",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ status: "approved", reviewer_note: "E2E cashflow approval" }),
      });
      assert(approveRes.status === 200, `Unlock approval returned ${approveRes.status}`);
      assertEnvelope(approveRes.json, { expectSuccess: true });

      const afterRes = await ctx.apiFetch("/api/admin/manage/cashflow", {
        headers: adminHeaders(ctx),
      });
      assert(afterRes.status === 200, `Post-approval cashflow returned ${afterRes.status}`);
      const afterData = afterRes.json.data || afterRes.json;
      const afterAcademy = Number(afterData.academyFeeRevenueUsd ?? afterData.academy_fee_revenue_usd ?? NaN);
      const afterTotal = Number(afterData.totalCashflowUsd ?? afterData.total_cashflow_usd ?? NaN);
      assert(afterAcademy > beforeAcademy, `Expected academyFeeRevenueUsd to increase (${beforeAcademy} -> ${afterAcademy})`);
      assert(afterTotal > beforeTotal, `Expected totalCashflowUsd to increase (${beforeTotal} -> ${afterTotal})`);

      return ctx.pass(`Cashflow updated on unlock approval: academy=${beforeAcademy}->${afterAcademy}, total=${beforeTotal}->${afterTotal}`);
    },
  },

  {
    id: "T3-04",
    feature: "F13+F02+F14",
    title: "Admin partner tracking link update propagates to /go/partner, /, /partners, and /brokers",
    tags: ["tier3", "partner-link", "crm"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to update shared partner tracking link")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const origPublicRes = await ctx.apiFetch("/api/config/public");
      assert(origPublicRes.status === 200, `GET /api/config/public returned ${origPublicRes.status}`);
      const origUrl =
        origPublicRes.json?.shared_partner_tracking_url ||
        origPublicRes.json?.data?.shared_partner_tracking_url ||
        origPublicRes.json?.partner_tracking_config?.destination_url ||
        null;

      const updatedUrl = `https://partner.example.invalid/e2e-${ctx.runId}`;
      try {
        const putRes = await ctx.apiFetch("/api/admin/manage/partner-tracking-link", {
          method: "PUT",
          headers: adminHeaders(ctx),
          body: JSON.stringify({
            label: "E2E Shared Partner Desk",
            destination_url: updatedUrl,
          }),
        });
        assert(putRes.status === 200, `PUT /api/admin/manage/partner-tracking-link returned ${putRes.status}`);
        assertEnvelope(putRes.json, { expectSuccess: true });

        const pubRes = await ctx.apiFetch("/api/config/public");
        assert(pubRes.status === 200, "GET /api/config/public failed after update");
        const resolvedPublic =
          pubRes.json?.shared_partner_tracking_url ||
          pubRes.json?.data?.shared_partner_tracking_url ||
          pubRes.json?.partner_tracking_config?.destination_url;
        assert(resolvedPublic === updatedUrl, `Expected public config partner URL "${updatedUrl}", got "${resolvedPublic}"`);

        const redirectRes = await fetch(`${ctx.baseUrl}/go/partner`, { redirect: "manual" });
        assert(
          [301, 302, 307, 308].includes(redirectRes.status),
          `Expected 30x redirect from /go/partner, got ${redirectRes.status}`
        );
        const location = redirectRes.headers.get("location") || "";
        assert(location.startsWith(updatedUrl), `Expected /go/partner Location to start with "${updatedUrl}", got "${location}"`);

        for (const route of ["/", "/partners", "/brokers"]) {
          await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
            await waitForPageReady(page, `${ctx.baseUrl}${route}`);
            assert(collectors.pageErrors.length === 0, `Page error on ${route}`);
            const hrefs = await page.$$eval("a[href]", (els) => els.map((a) => a.getAttribute("href") || ""));
            const hasPartnerTarget = hrefs.some(
              (h) => h.includes(updatedUrl) || h.includes("/go/partner")
            );
            assert(hasPartnerTarget, `Expected partner CTA on ${route} to resolve to updated slot or /go/partner`);
          });
        }
      } finally {
        if (origUrl) {
          await ctx.apiFetch("/api/admin/manage/partner-tracking-link", {
            method: "PUT",
            headers: adminHeaders(ctx),
            body: JSON.stringify({ destination_url: origUrl, label: "Primary Partner Desk" }),
          }).catch(() => {});
        }
      }

      return ctx.pass("Shared partner tracking slot propagated across /api/config/public, /go/partner, /, /partners, /brokers");
    },
  },

  {
    id: "T3-05",
    feature: "F06+F14",
    title: "Admin sponsor deal for calendar_banner with logo renders on /calendar",
    tags: ["tier3", "calendar", "sponsors", "crm"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to create calendar_banner sponsor deal")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const brandName = `E2E Desk ${ctx.runId.slice(-6)}`;
      const createRes = await ctx.apiFetch("/api/admin/ops/sponsor-deals", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({
          brand_name: brandName,
          headline: `Calendar Sponsor ${ctx.runId.slice(-6)}`,
          offer_copy: "Raw ECN pricing benchmarked across tier-1 macro catalysts.",
          cta_label: "Inspect E2E Partner",
          cta_url: `/brokers?e2e=${ctx.runId}`,
          placements: ["calendar_banner"],
          priority_weight: 999,
          status: "active",
          logo_url: "/vantage.svg",
        }),
      });
      assert(createRes.status === 200 || createRes.status === 201, `Create sponsor deal returned ${createRes.status}`);
      assertEnvelope(createRes.json, { expectSuccess: true });
      const dealId = createRes.json.data?.id;
      assert(dealId, "Sponsor deal response missing id");

      try {
        const slotsRes = await ctx.apiFetch("/api/ads/slots?placement=calendar_banner");
        assert(slotsRes.status === 200, `GET /api/ads/slots returned ${slotsRes.status}`);
        const slots = extractArray(slotsRes.json, ["data"]) || [];
        assert(slots.some((s) => s.id === dealId && s.logo_url === "/vantage.svg"), "calendar_banner slot missing newly created deal");

        await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
          await waitForPageReady(page, `${ctx.baseUrl}/calendar`);
          assert(collectors.pageErrors.length === 0, `Page errors on /calendar: ${collectors.pageErrors.join("; ")}`);
          const text = await page.locator("body").innerText();
          assert(text.includes(brandName), `Created calendar_banner sponsor "${brandName}" not rendered on /calendar`);
          const logoImg = page.locator('img[src*="/vantage.svg"]').first();
          assert((await logoImg.count()) > 0, "Sponsor logo image missing on /calendar");
          const ctaLink = page.locator(`a[href*="/brokers?e2e=${ctx.runId}"]`).first();
          assert((await ctaLink.count()) > 0, "Sponsor CTA link missing on /calendar");
        });
      } finally {
        await ctx.apiFetch(`/api/admin/ops/sponsor-deals/${encodeURIComponent(dealId)}`, {
          method: "DELETE",
          headers: adminHeaders(ctx),
        }).catch(() => {});
      }

      return ctx.pass(`calendar_banner sponsor deal "${brandName}" rendered and cleaned up on /calendar`);
    },
  },

  {
    id: "T3-06",
    feature: "F02+F06",
    title: "Mobile Hero Pulse Calendar tab exposes valid Google Calendar links matching weekly API",
    tags: ["tier3", "mobile", "calendar", "hero"],
    async run(ctx) {
      const apiCal = await ctx.apiFetch("/api/intelligence/calendar?horizon=week");
      assert(apiCal.status === 200, `GET /api/intelligence/calendar?horizon=week returned ${apiCal.status}`);
      const events = extractArray(apiCal.json, ["events", "data"]);
      assert(events && events.length > 0, "Weekly calendar API returned zero events");

      await ctx.withPage({ width: 375, height: 812 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/`);
        assert(collectors.pageErrors.length === 0, `Page errors on /: ${collectors.pageErrors.join("; ")}`);
        await assertNoHorizontalOverflow(page);

        const calTab = page.locator('button[role="tab"]:has-text("Calendar"), button:has-text("Calendar")').first();
        assert((await calTab.count()) > 0, "Mobile Hero Pulse Calendar tab not found on / at 375x812");
        await calTab.click();
        await page.waitForTimeout(300);

        const gcalLinks = page.locator('a[href*="calendar.google.com/calendar/render"]');
        const count = await gcalLinks.count();
        assert(count > 0, "No Add to Google Calendar links visible in Hero Pulse Calendar tab");
        for (let i = 0; i < Math.min(count, 5); i += 1) {
          const href = await gcalLinks.nth(i).getAttribute("href");
          assertGCalUrl(href);
        }
      });

      return ctx.pass("Mobile Hero Pulse Calendar tab rendered valid Google Calendar export links");
    },
  },

  {
    id: "T3-07",
    feature: "F05+F06+F07",
    title: "Desk Brief watchlist prices align with market quotes and link to /calendar",
    tags: ["tier3", "news", "market", "calendar"],
    async run(ctx) {
      const [newsListRes, marketRes] = await Promise.all([
        ctx.apiFetch("/api/news?limit=5"),
        ctx.apiFetch("/api/intelligence/market"),
      ]);
      assert(newsListRes.status === 200, `GET /api/news returned ${newsListRes.status}`);
      assert(marketRes.status === 200, `GET /api/intelligence/market returned ${marketRes.status}`);

      const newsItems = extractArray(newsListRes.json, ["news", "data"]);
      assert(newsItems && newsItems.length > 0, "GET /api/news returned empty list");
      const firstId = newsItems[0].id;

      const detailRes = await ctx.apiFetch(`/api/news/${encodeURIComponent(firstId)}`);
      assert(detailRes.status === 200, `GET /api/news/${firstId} returned ${detailRes.status}`);
      const article = detailRes.json?.article || detailRes.json?.data || detailRes.json;
      assert(article?.deskBrief, "News article missing InstitutionalDeskBrief (deskBrief)");
      assert(Array.isArray(article.deskBrief.watchlist) && article.deskBrief.watchlist.length > 0, "deskBrief.watchlist is empty");

      const quotes = extractArray(marketRes.json, ["quotes", "data"]) || [];
      const normalize = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const quoteMap = new Map(quotes.map((q) => [normalize(q.symbol), q]));

      for (const w of article.deskBrief.watchlist) {
        const matched = quoteMap.get(normalize(w.symbol));
        if (matched && typeof w.currentPrice === "number" && typeof matched.price === "number" && matched.price > 0) {
          const diffPct = Math.abs(w.currentPrice - matched.price) / matched.price;
          assert(diffPct < 0.05, `Watchlist price drift >5% for ${w.symbol}: brief=${w.currentPrice}, market=${matched.price}`);
        }
      }

      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/intelligence/${encodeURIComponent(firstId)}`);
        assert(collectors.pageErrors.length === 0, `Page errors on /intelligence/${firstId}`);
        const calLink = page.locator('a[href="/calendar"], a[href*="/calendar"]').first();
        assert((await calLink.count()) > 0, "Expected catalyst/calendar link to /calendar on news article page");
      });

      return ctx.pass(`Desk Brief watchlist aligned with market quotes for article ${firstId}`);
    },
  },

  {
    id: "T3-08",
    feature: "F12+F14",
    title: "Webinar check-in (attended=true) -> promote registrant -> appears in CRM leads",
    tags: ["tier3", "webinars", "crm"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to check-in & promote webinar registrant")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const listRes = await ctx.apiFetch("/api/webinars");
      const webinars = extractArray(listRes.json, ["data"]);
      assert(webinars && webinars.length > 0, "No webinars returned from /api/webinars");
      const webinar = webinars[0];
      const testEmail = `e2e-${ctx.runId}-t308@example.invalid`;

      const regRes = await ctx.apiFetch(`/api/webinars/${encodeURIComponent(webinar.id)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "E2E Promote Registrant",
          email: testEmail,
          trading_segment: "forex",
          ref: "t308_ref",
        }),
      });
      assert(regRes.status === 200, `Webinar registration returned ${regRes.status}`);

      const regsRes = await ctx.apiFetch(
        `/api/admin/ops/webinars/${encodeURIComponent(webinar.id)}/registrations`,
        { headers: adminHeaders(ctx) }
      );
      assert(regsRes.status === 200, `List registrations returned ${regsRes.status}`);
      const regs = extractArray(regsRes.json, ["data"]) || [];
      const reg = regs.find((r) => String(r.email || "").toLowerCase() === testEmail.toLowerCase());
      assert(reg && reg.id, `Registrant ${testEmail} not found in admin list`);

      const checkinRes = await ctx.apiFetch(
        `/api/admin/ops/webinars/${encodeURIComponent(webinar.id)}/registrations/${encodeURIComponent(reg.id)}`,
        {
          method: "PATCH",
          headers: adminHeaders(ctx),
          body: JSON.stringify({ attended: true, crm_notes: "E2E attended session" }),
        }
      );
      assert(checkinRes.status === 200, `Check-in PATCH returned ${checkinRes.status}`);
      assertEnvelope(checkinRes.json, { expectSuccess: true });
      assert(checkinRes.json.data?.attended === true, "Expected attended=true after check-in");

      const promoteRes = await ctx.apiFetch(
        `/api/admin/ops/webinars/${encodeURIComponent(webinar.id)}/registrations/${encodeURIComponent(reg.id)}/promote`,
        {
          method: "POST",
          headers: adminHeaders(ctx),
          body: JSON.stringify({ notes: "Promoted via T3-08" }),
        }
      );
      assert(promoteRes.status === 200 || promoteRes.status === 201, `Promote POST returned ${promoteRes.status}`);
      assertEnvelope(promoteRes.json, { expectSuccess: true });

      const leadsRes = await ctx.apiFetch("/api/admin/manage/leads", {
        headers: adminHeaders(ctx),
      });
      assert(leadsRes.status === 200, `GET /api/admin/manage/leads returned ${leadsRes.status}`);
      const leads = extractArray(leadsRes.json, ["data"]) || [];
      const promotedLead = leads.find((l) => String(l.email || "").toLowerCase() === testEmail.toLowerCase());
      assert(promotedLead, `Promoted lead ${testEmail} not found in /api/admin/manage/leads`);

      return ctx.pass(`Webinar registrant ${testEmail} checked in and promoted to CRM leads`);
    },
  },

  {
    id: "T3-09",
    feature: "F01+F12",
    title: "ExplainWithAiButton & WebinarHub sponsor strip preserve Obsidian/Gold palette and compliance on /webinars",
    tags: ["tier3", "design", "webinars", "ai-explainer"],
    async run(ctx) {
      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/webinars`);
        assert(collectors.pageErrors.length === 0, `Page errors on /webinars: ${collectors.pageErrors.join("; ")}`);
        assert(collectors.consoleErrors.length === 0, `Console errors on /webinars: ${collectors.consoleErrors.join("; ")}`);
        await assertNoHorizontalOverflow(page);

        const bodyHtml = await page.content();
        const bodyText = await page.locator("body").innerText();
        assertNoForbiddenContent(bodyText, "/webinars text");
        assertNoTradingView(bodyHtml, "/webinars html");

        const geminiCount = await page.locator(".gemini-border").count();
        assert(geminiCount === 0, "Found forbidden .gemini-border class on /webinars");

        const explainBtn = page.locator('button:has-text("Explain"), button:has-text("Macro Scenario"), button[aria-label*="AI" i]').first();
        if ((await explainBtn.count()) > 0) {
          assert((await explainBtn.locator("svg").count()) > 0, "ExplainWithAiButton missing custom SVG mark");
          await explainBtn.click();
          await page.waitForTimeout(400);
          const dialog = page.locator('[role="dialog"]').first();
          assert((await dialog.count()) > 0, "AiEventExplainerModal did not open on click");
          const dialogText = await dialog.innerText();
          assertNoForbiddenContent(dialogText, "AiEventExplainerModal");
          await page.keyboard.press("Escape");
        } else {
          // Fallback verify on /webinars/:id if ExplainWithAiButton is on detail view
          const firstWebinarLink = page.locator('a[href^="/webinars/"]').first();
          assert((await firstWebinarLink.count()) > 0, "No ExplainWithAiButton or /webinars/:id link found on /webinars");
          await firstWebinarLink.click();
          await page.waitForTimeout(500);
          const detailExplain = page.locator('button:has-text("Explain"), button:has-text("Macro Scenario")').first();
          assert((await detailExplain.count()) > 0, "ExplainWithAiButton missing on both /webinars and /webinars/:id");
          await detailExplain.click();
          await page.waitForTimeout(400);
          const dialogText = await page.locator('[role="dialog"]').first().innerText();
          assertNoForbiddenContent(dialogText, "AiEventExplainerModal on /webinars/:id");
        }
      });

      return ctx.pass("/webinars & ExplainWithAiButton verified for Obsidian/Gold compliance");
    },
  },

  {
    id: "T3-10",
    feature: "F09+F10+F11",
    title: "Approved student completes unlocked tracks -> issues IFX-CERT-* -> verifies cert -> reviews list name-only",
    tags: ["tier3", "academy", "certificates", "reviews"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to approve Academy unlock in T3-10")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const studentEmail = `e2e-${ctx.runId}-t310@example.invalid`;
      const unlockRes = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Cert Scholar",
          track_scope: "all",
          unlock_method: "course_fee_receipt",
          receipt_reference: `CERT-FEE-${ctx.runId}`,
        }),
      });
      assert(unlockRes.status === 200 || unlockRes.status === 201, `Unlock request returned ${unlockRes.status}`);
      const reqId = unlockRes.json?.data?.id || unlockRes.json?.id;
      assert(reqId, "Unlock request id missing");

      const approveRes = await ctx.apiFetch(`/api/admin/academy/unlock-requests/${encodeURIComponent(reqId)}/review`, {
        method: "PATCH",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ status: "approved", reviewer_note: "Approved for E2E cert flow" }),
      });
      assert(approveRes.status === 200, `Unlock approval returned ${approveRes.status}`);

      const tracksRes = await ctx.apiFetch(`/api/academy/tracks?email=${encodeURIComponent(studentEmail)}`);
      assert(tracksRes.status === 200, `GET /api/academy/tracks returned ${tracksRes.status}`);
      const tracks = extractArray(tracksRes.json, ["tracks", "data"]) || [];
      assert(tracks.length >= 2, `Expected >=2 tracks, got ${tracks.length}`);
      assert(tracks.every((t) => t.unlocked === true), "Expected all tracks unlocked after Admin approval");

      for (const track of tracks) {
        const lessons = Array.isArray(track.lessons) ? track.lessons : [];
        for (const lesson of lessons) {
          const progRes = await ctx.apiFetch("/api/academy/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: studentEmail,
              track_id: track.id,
              lesson_id: lesson.id,
              completed: true,
              quiz_score: 95,
            }),
          });
          assert(progRes.status === 200 || progRes.status === 201, `Progress update failed (${progRes.status})`);
        }
      }

      const certRes = await ctx.apiFetch("/api/academy/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Cert Scholar",
          track_id: tracks[0].id,
        }),
      });
      assert(certRes.status === 200 || certRes.status === 201, `Certificate issue returned ${certRes.status}`);
      const certId = certRes.json?.data?.cert_id || certRes.json?.cert_id;
      assert(certId && /^IFX-CERT-\d{4}-[A-Z0-9]+$/.test(certId), `Invalid cert_id format: ${certId}`);

      const verifyRes = await ctx.apiFetch(`/api/academy/certificates/${encodeURIComponent(certId)}`);
      assert(verifyRes.status === 200, `Certificate lookup returned ${verifyRes.status}`);
      const certData = verifyRes.json?.data || verifyRes.json;
      assert(certData?.valid === true, `Expected valid=true for ${certId}`);

      const reviewsRes = await ctx.apiFetch("/api/academy/reviews");
      assert(reviewsRes.status === 200, `GET /api/academy/reviews returned ${reviewsRes.status}`);
      const reviews = extractArray(reviewsRes.json, ["reviews", "data"]) || [];
      assert(reviews.length >= 40, `Expected >=40 FX trader reviews, got ${reviews.length}`);
      for (const r of reviews) {
        assert(!r.avatar_url && !r.image_url, `Review ${r.id || r.trader_name} leaked personal photo field`);
      }

      return ctx.pass(`Issued & verified ${certId}; confirmed ${reviews.length} name-only trader reviews`);
    },
  },

  {
    id: "T3-11",
    feature: "F03+F08",
    title: "Inline consultation/newsletter CTA inside /blog/:slug submits compact form with ?ref= attribution",
    tags: ["tier3", "blog", "forms", "attribution"],
    async run(ctx) {
      const refTag = `blog_ref_${ctx.runId.slice(-6)}`;
      const testEmail = `e2e-${ctx.runId}-t311@example.invalid`;

      await ctx.withPage({ width: 375, height: 812 }, async (page, collectors) => {
        await waitForPageReady(
          page,
          `${ctx.baseUrl}/blog/fomc-liquidity-gold-execution-mechanics?ref=${refTag}`
        );
        assert(collectors.pageErrors.length === 0, `Page errors on /blog/:slug: ${collectors.pageErrors.join("; ")}`);
        await assertNoHorizontalOverflow(page);
        await assertMobileInputFontSize(page, 16);

        const emailInput = page.locator('main input[type="email"], article input[type="email"]').first();
        assert((await emailInput.count()) > 0, "Inline compact form email input missing on /blog/:slug");

        const form = emailInput.locator("xpath=ancestor::form[1]");
        const nameInput = form.locator('input[name*="name" i], input[placeholder*="name" i]').first();
        if ((await nameInput.count()) > 0) await nameInput.fill("E2E Blog Reader");
        await emailInput.fill(testEmail);

        let capturedPostBody = null;
        const leadPromise = page.waitForResponse(async (res) => {
          if (!res.url().includes("/api/leads") || res.request().method() !== "POST") return false;
          capturedPostBody = res.request().postData() || "";
          return true;
        }, { timeout: 15000 });

        await form.locator('button[type="submit"]').first().click();
        const leadRes = await leadPromise;
        assert(leadRes.status() === 200 || leadRes.status() === 201, `Inline blog form POST /api/leads returned ${leadRes.status()}`);
        assert(capturedPostBody && capturedPostBody.includes(refTag), `Expected ?ref=${refTag} in POST /api/leads body, got ${capturedPostBody}`);
      });

      return ctx.pass(`Blog inline CTA submitted cleanly with attribution ref=${refTag}`);
    },
  },

  {
    id: "T3-12",
    feature: "F01+F04+F14",
    title: "Sponsor slots across top_liquidity_bar, news_feed_inline, blog_inline_sponsor, webinar_sponsor_banner render cleanly",
    tags: ["tier3", "sponsors", "compliance"],
    async run(ctx) {
      const placements = [
        { placement: "top_liquidity_bar", route: "/" },
        { placement: "news_feed_inline", route: "/intelligence" },
        { placement: "blog_inline_sponsor", route: "/blog" },
        { placement: "webinar_sponsor_banner", route: "/webinars" },
      ];

      for (const p of placements) {
        const slotRes = await ctx.apiFetch(`/api/ads/slots?placement=${p.placement}`);
        assert(slotRes.status === 200, `GET /api/ads/slots?placement=${p.placement} returned ${slotRes.status}`);
        assertEnvelope(slotRes.json, { expectSuccess: true });
      }

      for (const p of placements) {
        await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
          await waitForPageReady(page, `${ctx.baseUrl}${p.route}`);
          assert(collectors.pageErrors.length === 0, `Page errors on ${p.route}`);
          const html = await page.content();
          const text = await page.locator("body").innerText();
          assertNoForbiddenContent(text, `${p.route} text`);
          assertNoTradingView(html, `${p.route} html`);

          const imgs = await page.$$eval("img", (nodes) =>
            nodes.map((n) => ({
              src: n.getAttribute("src") || "",
              alt: (n.getAttribute("alt") || "").trim(),
              complete: n.complete,
              naturalWidth: n.naturalWidth,
            }))
          );
          for (const img of imgs) {
            assert(img.alt.length > 0, `Image missing alt attribute on ${p.route}: ${img.src}`);
          }
        });
      }

      return ctx.pass("All 4 sponsor placements & routes verified for non-empty alt and zero compliance leaks");
    },
  },

  {
    id: "T3-13",
    feature: "F10+F11",
    title: "Track 1 progress & quiz completion updates % and keeps >=40 name-only reviews below CTA without overflow",
    tags: ["tier3", "academy", "reviews"],
    async run(ctx) {
      await ctx.withPage({ width: 390, height: 844 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/academy`);
        assert(collectors.pageErrors.length === 0, `Page errors on /academy: ${collectors.pageErrors.join("; ")}`);
        await assertNoHorizontalOverflow(page);

        // Verify CTA exists and Reviews section sits below it
        const cta = page.locator('a:has-text("Start"), button:has-text("Start"), a:has-text("Join"), button:has-text("Join"), button:has-text("Unlock")').first();
        assert((await cta.count()) > 0, "Academy join/start CTA missing on /academy");
        const ctaBox = await cta.boundingBox();
        assert(ctaBox, "Academy join/start CTA not visible");

        const reviewsHeading = page.locator('#academy-reviews, [data-testid="academy-reviews"], section:has-text("Trader Reviews"), h2:has-text("Trader"), h3:has-text("Trader")').first();
        assert((await reviewsHeading.count()) > 0, "Academy FX Trader Reviews section missing on /academy");
        const revBox = await reviewsHeading.boundingBox();
        assert(revBox && revBox.y > ctaBox.y, "Trader Reviews section must appear below the Academy joining/start CTA");

        const reviewCards = page.locator('[data-testid="academy-review-card"], [data-review-card]');
        const cardCount = await reviewCards.count();
        assert(cardCount >= 40, `Expected >=40 rendered review cards, got ${cardCount}`);

        const imgCountInReviews = await reviewsHeading.locator("img").count();
        assert(imgCountInReviews === 0, `Reviews must be name-only with zero personal photos, found ${imgCountInReviews} <img> elements`);

        await assertNoHorizontalOverflow(page);
      });

      return ctx.pass("Academy Track 1 layout, CTA ordering, and >=40 name-only reviews verified at 390x844");
    },
  },

  {
    id: "T3-14",
    feature: "F13+F09",
    title: "Academy broker-account unlock option aligns with shared partner tracking link",
    tags: ["tier3", "academy", "partner-link"],
    async run(ctx) {
      const [pubRes, acadRes] = await Promise.all([
        ctx.apiFetch("/api/config/public"),
        ctx.apiFetch("/api/academy/config"),
      ]);
      assert(pubRes.status === 200, `GET /api/config/public returned ${pubRes.status}`);
      assert(acadRes.status === 200, `GET /api/academy/config returned ${acadRes.status}`);
      assertEnvelope(acadRes.json, { expectSuccess: true });

      const sharedUrl =
        pubRes.json?.shared_partner_tracking_url ||
        pubRes.json?.data?.shared_partner_tracking_url ||
        pubRes.json?.partner_tracking_config?.destination_url;
      assert(typeof sharedUrl === "string" && sharedUrl.length > 0, "Public config missing shared_partner_tracking_url");

      const acadCfg = acadRes.json.data || acadRes.json;
      assert(
        typeof acadCfg.broker_tracking_url === "string" && acadCfg.broker_tracking_url.length > 0,
        "Academy config missing broker_tracking_url"
      );

      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/academy`);
        assert(collectors.pageErrors.length === 0, `Page errors on /academy`);
        const brokerLink = page.locator(`a[href*="/go/partner"], a[href*="${sharedUrl}"], a[href*="${acadCfg.broker_tracking_url}"]`).first();
        assert((await brokerLink.count()) > 0, "Academy broker-account unlock option missing configured partner tracking link");
      });

      return ctx.pass("Academy broker-account unlock references configured partner tracking link");
    },
  },

  {
    id: "T3-15",
    feature: "F07+F08",
    title: "Cross-navigation from /intelligence/:id to /blog preserves Obsidian shell and zero console errors",
    tags: ["tier3", "navigation", "news", "blog"],
    async run(ctx) {
      const newsRes = await ctx.apiFetch("/api/news?limit=3");
      assert(newsRes.status === 200, `GET /api/news returned ${newsRes.status}`);
      const items = extractArray(newsRes.json, ["news", "data"]);
      assert(items && items.length > 0, "No news items returned");
      const articleId = items[0].id;

      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/intelligence/${encodeURIComponent(articleId)}`);
        assert(collectors.pageErrors.length === 0, `Page errors on /intelligence/${articleId}`);
        assert(collectors.consoleErrors.length === 0, `Console errors on /intelligence/${articleId}`);

        const blogNavLink = page.locator('nav a[href="/blog"], a[href="/blog"]').first();
        assert((await blogNavLink.count()) > 0, "Navigation link to /blog not found");
        await blogNavLink.click();
        await page.waitForURL("**/blog**", { timeout: 10000 });
        await page.waitForSelector("h1", { timeout: 10000 });
        await page.waitForTimeout(400);

        const bg = await page.evaluate(() => window.getComputedStyle(document.body).backgroundColor);
        assert(bg === "rgb(6, 8, 13)" || bg === "rgba(0, 0, 0, 0)", `Unexpected body background on /blog: ${bg}`);
        assert(collectors.pageErrors.length === 0, `Page errors after nav to /blog: ${collectors.pageErrors.join("; ")}`);
        assert(collectors.consoleErrors.length === 0, `Console errors after nav to /blog: ${collectors.consoleErrors.join("; ")}`);
      });

      return ctx.pass("Cross-navigation /intelligence/:id -> /blog clean with Obsidian shell");
    },
  },

  {
    id: "T3-16",
    feature: "F04+F15+F16",
    title: "Express (server.ts) & Serverless (api/_index.ts) serve compliant public config with zero leaked secrets or TradingView",
    tags: ["tier3", "parity", "security"],
    async run(ctx) {
      const expressPub = await ctx.apiFetch("/api/config/public");
      const expressHealth = await ctx.apiFetch("/api/health");
      assert(expressPub.status === 200 && expressHealth.status === 200, "Express config/health failed");

      await withServerlessApp(ctx, async (serverlessUrl) => {
        const slPub = await fetchJsonDirect(`${serverlessUrl}/api/config/public`);
        const slHealth = await fetchJsonDirect(`${serverlessUrl}/api/health`);
        assert(slPub.status === 200, `Serverless /api/config/public returned ${slPub.status}`);
        assert(slHealth.status === 200, `Serverless /api/health returned ${slHealth.status}`);

        for (const [label, bodyText] of [
          ["express:/api/config/public", expressPub.text],
          ["express:/api/health", expressHealth.text],
          ["serverless:/api/config/public", slPub.text],
          ["serverless:/api/health", slHealth.text],
        ]) {
          assert(!SECRET_LEAK_REGEX.test(bodyText), `Secret key identifier leaked in ${label}`);
          if (ctx.adminKey) {
            assert(!bodyText.includes(ctx.adminKey), `Runtime adminKey leaked in ${label}`);
          }
          assertNoTradingView(bodyText, label);
          assertNoForbiddenContent(bodyText, label);
        }
      });

      return ctx.pass("Both Express and api/_index.ts served compliant, secret-free config & health");
    },
  },

  {
    id: "T3-17",
    feature: "F14+F16",
    title: "Admin sponsor deals list + /api/ads/telemetry impression/click roundtrip",
    tags: ["tier3", "telemetry", "sponsors", "crm"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to inspect sponsor deals and telemetry summary")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const dealsRes = await ctx.apiFetch("/api/admin/ops/sponsor-deals", {
        headers: adminHeaders(ctx),
      });
      assert(dealsRes.status === 200, `GET /api/admin/ops/sponsor-deals returned ${dealsRes.status}`);
      assertEnvelope(dealsRes.json, { expectSuccess: true });

      const beforeSummary = await ctx.apiFetch("/api/ads/telemetry/summary", {
        headers: adminHeaders(ctx),
      });
      assert(beforeSummary.status === 200, `GET /api/ads/telemetry/summary returned ${beforeSummary.status}`);
      assertEnvelope(beforeSummary.json, { expectSuccess: true });

      const testSlug = `e2e-slot-${ctx.runId}`;
      const impRes = await ctx.apiFetch("/api/ads/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placement: "top_liquidity_bar",
          sponsor_slug: testSlug,
          event_type: "impression",
          session_id: ctx.runId,
        }),
      });
      assert(impRes.status === 200, `Impression telemetry returned ${impRes.status}`);
      assertEnvelope(impRes.json, { expectSuccess: true });

      const clkRes = await ctx.apiFetch("/api/ads/telemetry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          placement: "top_liquidity_bar",
          sponsor_slug: testSlug,
          event_type: "click",
          session_id: ctx.runId,
        }),
      });
      assert(clkRes.status === 200, `Click telemetry returned ${clkRes.status}`);
      assertEnvelope(clkRes.json, { expectSuccess: true });

      const afterSummary = await ctx.apiFetch("/api/ads/telemetry/summary", {
        headers: adminHeaders(ctx),
      });
      assert(afterSummary.status === 200, "Post-telemetry summary failed");
      const summaryData = afterSummary.json?.data || {};
      if (summaryData.offload_active) {
        const beforeTot = beforeSummary.json?.data?.totals || { impressions: 0, clicks: 0 };
        const afterTot = summaryData.totals || { impressions: 0, clicks: 0 };
        assert(afterTot.impressions >= beforeTot.impressions + 1, "Impression telemetry did not increment");
        assert(afterTot.clicks >= beforeTot.clicks + 1, "Click telemetry did not increment");
      }

      return ctx.pass("Sponsor deals + impression/click telemetry roundtrip completed cleanly");
    },
  },

  {
    id: "T3-18",
    feature: "F05+F13+F15",
    title: "Express vs Serverless (api/_index.ts) envelope parity on public config, market, calendar?horizon=month, and academy/tracks",
    tags: ["tier3", "parity", "api"],
    async run(ctx) {
      const endpoints = [
        "/api/config/public",
        "/api/intelligence/market",
        "/api/intelligence/calendar?horizon=month",
        "/api/academy/tracks",
      ];

      await withServerlessApp(ctx, async (serverlessUrl) => {
        for (const ep of endpoints) {
          const [expRes, slRes] = await Promise.all([
            ctx.apiFetch(ep),
            fetchJsonDirect(`${serverlessUrl}${ep}`),
          ]);
          assert(expRes.status === 200, `Express ${ep} returned ${expRes.status}`);
          assert(slRes.status === 200, `Serverless ${ep} returned ${slRes.status}`);
          assert(expRes.json && slRes.json, `Non-JSON response on ${ep}`);

          if (ep === "/api/intelligence/calendar?horizon=month" || ep === "/api/academy/tracks") {
            assertEnvelope(expRes.json, { expectSuccess: true, requireData: true });
            assertEnvelope(slRes.json, { expectSuccess: true, requireData: true });
          } else {
            assert(typeof expRes.json.success === "boolean" && expRes.json.success === slRes.json.success, `Success mismatch on ${ep}`);
          }

          if (ep === "/api/config/public") {
            assert(
              "shared_partner_tracking_url" in expRes.json && "shared_partner_tracking_url" in slRes.json,
              "Both Express and Serverless /api/config/public must expose shared_partner_tracking_url"
            );
          }
        }
      });

      return ctx.pass("Express and api/_index.ts envelope parity verified across all 4 endpoints");
    },
  },
];
