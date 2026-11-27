import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import {
  ADMIN_LEAK_REGEX,
  assert,
  assertComplianceDisclaimer,
  assertEnvelope,
  assertGCalUrl,
  assertIcsContent,
  assertMobileInputFontSize,
  assertNoForbiddenContent,
  assertNoHorizontalOverflow,
  assertNoTradingView,
  assertTouchTargetSize,
} from "../lib/assertions.mjs";

export const tierNumber = 4;
export const tierName = "Real-World End-to-End Journeys & Compliance Audit";

const BUNDLE_SECRET_REGEX =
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

async function waitForPageReady(page, url) {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("main, h1, form, #root > *", { timeout: 12000 });
  await page.waitForTimeout(550);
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

export const tests = [
  {
    id: "T4-01",
    feature: "F01+F02+F03+F04+F05",
    title: "Retail FX Trader Discovery & Compact Consultation Journey (375x812, 390x844)",
    tags: ["tier4", "journey", "mobile", "consultation"],
    async run(ctx) {
      const testEmail = `e2e-${ctx.runId}-t401@example.invalid`;

      // Step 1: Mobile landing with attribution + Hero Pulse tabs + Broker cards (375x812)
      await ctx.withPage({ width: 375, height: 812 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/?ref=google&campaign=q4`);
        assert(collectors.pageErrors.length === 0, `Page errors on /: ${collectors.pageErrors.join("; ")}`);
        await assertNoHorizontalOverflow(page);

        const bodyText = await page.locator("body").innerText();
        assertNoForbiddenContent(bodyText, "/ mobile text");
        assertComplianceDisclaimer(bodyText, "/ mobile footer");

        // Exercise Mobile Hero Pulse tabs (Quotes | Calendar | Chart)
        for (const tabLabel of ["Quotes", "Calendar", "Chart"]) {
          const tabBtn = page.locator(`button[role="tab"]:has-text("${tabLabel}"), button:has-text("${tabLabel}")`).first();
          assert((await tabBtn.count()) > 0, `Mobile Hero Pulse "${tabLabel}" tab missing on / at 375x812`);
          await tabBtn.click();
          await page.waitForTimeout(250);
          await assertNoHorizontalOverflow(page);
        }

        // Verify mobile broker cards section renders cleanly without horizontal overflow
        const brokerCard = page.locator('[data-testid="mobile-broker-card"], a[href*="/brokers"]').first();
        assert((await brokerCard.count()) > 0, "Broker cards/links missing on mobile homepage");
      });

      // Step 2: Compact consultation intake at 390x844
      await ctx.withPage({ width: 390, height: 844 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/consultation?ref=google&campaign=q4`);
        assert(collectors.pageErrors.length === 0, `Page errors on /consultation: ${collectors.pageErrors.join("; ")}`);
        await assertNoHorizontalOverflow(page);
        await assertMobileInputFontSize(page, 16);

        const emailInput = page.locator('input[type="email"]').first();
        assert((await emailInput.count()) > 0, "Email input missing on /consultation");
        const form = emailInput.locator("xpath=ancestor::form[1]");
        const submitBtn = form.locator('button[type="submit"]').first();
        const btnBox = await submitBtn.boundingBox();
        assertTouchTargetSize(btnBox, 44);

        const nameInput = form.locator('input[name*="name" i], input[placeholder*="name" i], input[type="text"]').first();
        if ((await nameInput.count()) > 0) await nameInput.fill("E2E Retail Trader");
        await emailInput.fill(testEmail);
        const notesInput = form.locator("textarea").first();
        if ((await notesInput.count()) > 0) await notesInput.fill("Prop firm risk calibration and Tradebook setup");

        const leadPromise = page.waitForResponse(
          (res) => res.url().includes("/api/leads") && res.request().method() === "POST",
          { timeout: 15000 }
        );
        await submitBtn.click();
        const leadRes = await leadPromise;
        assert(leadRes.status() === 200 || leadRes.status() === 201, `Consultation POST /api/leads returned ${leadRes.status()}`);
        await page.waitForTimeout(400);
        await assertNoHorizontalOverflow(page);
      });

      if (ctx.adminKey) {
        const leadsRes = await ctx.apiFetch("/api/admin/manage/leads", {
          headers: adminHeaders(ctx),
        });
        assert(leadsRes.status === 200, `GET /api/admin/manage/leads returned ${leadsRes.status}`);
        const rows = extractArray(leadsRes.json, ["data"]) || [];
        const matched = rows.find((r) => String(r.email || "").toLowerCase() === testEmail.toLowerCase());
        assert(matched, `Consultation lead ${testEmail} missing in Admin CRM leads`);
      }

      return ctx.pass("T4-01 retail discovery & mobile consultation journey passed");
    },
  },

  {
    id: "T4-02",
    feature: "F05+F06+F07+F08",
    title: "Institutional Analyst Morning Workflow (/intelligence -> /intelligence/:id -> /calendar -> /blog/:slug)",
    tags: ["tier4", "journey", "intelligence", "calendar", "blog"],
    async run(ctx) {
      // Step 1: /intelligence -> /intelligence/:id at 1440x900
      let articlePath = "";
      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/intelligence`);
        assert(collectors.pageErrors.length === 0, `Page errors on /intelligence`);
        const html = await page.content();
        assertNoTradingView(html, "/intelligence");
        assertNoForbiddenContent(await page.locator("body").innerText(), "/intelligence");

        const articleLink = page.locator('a[href^="/intelligence/"]').first();
        assert((await articleLink.count()) > 0, "No news article link found on /intelligence");
        articlePath = (await articleLink.getAttribute("href")) || "";
        await articleLink.click();
        await page.waitForURL("**/intelligence/**", { timeout: 10000 });
        await page.waitForSelector("h1", { timeout: 10000 });
        await page.waitForTimeout(500);

        const detailText = await page.locator("body").innerText();
        assert(/Macro Context/i.test(detailText), "Desk Brief missing 'Macro Context' section");
        assert(/Central Bank|Liquidity Impact/i.test(detailText), "Desk Brief missing 'Central Bank / Liquidity Impact' section");
        assert(/Watchlist/i.test(detailText), "Desk Brief missing 'Watchlist' section");
        assert(collectors.pageErrors.length === 0, `Page errors on ${articlePath}`);
      });

      // Step 2: /calendar Weekly & Monthly views + GCal + .ics at 375x812
      await ctx.withPage({ width: 375, height: 812 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/calendar`);
        assert(collectors.pageErrors.length === 0, `Page errors on /calendar`);
        await assertNoHorizontalOverflow(page);

        const monthlyBtn = page.locator('button:has-text("Monthly"), [role="tab"]:has-text("Monthly")').first();
        const weeklyBtn = page.locator('button:has-text("Weekly"), [role="tab"]:has-text("Weekly")').first();
        assert((await weeklyBtn.count()) > 0 && (await monthlyBtn.count()) > 0, "Calendar Weekly/Monthly toggle missing on /calendar");

        await monthlyBtn.click();
        await page.waitForTimeout(500);
        await assertNoHorizontalOverflow(page);

        await weeklyBtn.click();
        await page.waitForTimeout(400);
        const gcalLinks = page.locator('a[href*="calendar.google.com/calendar/render"]');
        assert((await gcalLinks.count()) > 0, "Add to Google Calendar links missing on /calendar");
        assertGCalUrl(await gcalLinks.first().getAttribute("href"));

        // Verify .ics download if an ICS trigger exists
        const icsTrigger = page.locator('button:has-text(".ics"), button:has-text("ICS"), a[href*=".ics"], button[aria-label*="ICS" i]').first();
        assert((await icsTrigger.count()) > 0, "ICS calendar export button/link missing on /calendar");
        const href = await icsTrigger.getAttribute("href");
        if (href && href.startsWith("data:")) {
          const decoded = decodeURIComponent(href.split(",")[1] || "");
          assertIcsContent(decoded);
        } else {
          const dlPromise = page.waitForEvent("download", { timeout: 6000 }).catch(() => null);
          await icsTrigger.click();
          const dl = await dlPromise;
          if (dl) {
            const p = await dl.path();
            if (p) assertIcsContent(fs.readFileSync(p, "utf8"));
          }
        }
      });

      // Step 3: /blog/fomc-liquidity-gold-execution-mechanics KaTeX + mobile TOC at 375x812
      await ctx.withPage({ width: 375, height: 812 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/blog/fomc-liquidity-gold-execution-mechanics`);
        assert(collectors.pageErrors.length === 0, `Page errors on KaTeX blog detail`);
        await assertNoHorizontalOverflow(page);

        const katexCount = await page.locator(".katex").count();
        assert(katexCount > 0, "Expected rendered .katex math formulas on fomc-liquidity-gold-execution-mechanics");
        const tocEl = page.locator('[data-testid="mobile-toc"], nav[aria-label*="Table of Contents" i], a[href^="#"]').first();
        assert((await tocEl.count()) > 0, "Mobile Table of Contents pills missing on /blog/:slug");
      });

      return ctx.pass(`Analyst morning workflow passed across ${articlePath}, /calendar, and KaTeX blog`);
    },
  },

  {
    id: "T4-03",
    feature: "F09+F10+F11+F14",
    title: "Academy Student End-to-End Monetization, Unlock, Completion, Certificate & >=40 Reviews (390x844, 1440x900)",
    tags: ["tier4", "journey", "academy", "certificates", "reviews"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required to approve Academy unlock request")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const studentEmail = `e2e-${ctx.runId}-t403@example.invalid`;

      // Step 1: Mobile /academy check (Track 1 open, Track 2+ gated, >=40 name-only reviews)
      await ctx.withPage({ width: 390, height: 844 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/academy`);
        assert(collectors.pageErrors.length === 0, `Page errors on /academy`);
        await assertNoHorizontalOverflow(page);

        const reviewCards = page.locator('[data-testid="academy-review-card"], [data-review-card]');
        const reviewCount = await reviewCards.count();
        assert(reviewCount >= 40, `Expected >=40 FX trader reviews on /academy, got ${reviewCount}`);

        const reviewsSection = page.locator('#academy-reviews, [data-testid="academy-reviews"], section:has-text("Trader Reviews")').first();
        assert((await reviewsSection.locator("img").count()) === 0, "Reviews must not contain personal photos (<img>)");
      });

      // Step 2: Track 1 progress, unlock submission, Admin approval, Track 2 completion, cert issue & UI verification
      const tracksBefore = await ctx.apiFetch(`/api/academy/tracks?email=${encodeURIComponent(studentEmail)}`);
      assert(tracksBefore.status === 200, `GET /api/academy/tracks returned ${tracksBefore.status}`);
      const trackListBefore = extractArray(tracksBefore.json, ["tracks", "data"]) || [];
      assert(trackListBefore.length >= 2, "Expected >=2 curriculum tracks");
      assert(trackListBefore[0].unlocked === true, "Track 1 must be unlocked for anonymous/new students");
      assert(trackListBefore[1].unlocked === false, "Track 2 must be gated before unlock approval");

      const unlockRes = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Journey Student",
          track_scope: "all",
          unlock_method: "course_fee_receipt",
          receipt_reference: `T403-RECEIPT-${ctx.runId}`,
        }),
      });
      assert(unlockRes.status === 200 || unlockRes.status === 201, `Unlock request failed (${unlockRes.status})`);
      const reqId = unlockRes.json?.data?.id || unlockRes.json?.id;
      assert(reqId, "Missing unlock request id");

      const approveRes = await ctx.apiFetch(`/api/admin/academy/unlock-requests/${encodeURIComponent(reqId)}/review`, {
        method: "PATCH",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ status: "approved", reviewer_note: "T4-03 verified" }),
      });
      assert(approveRes.status === 200, `Admin unlock approval failed (${approveRes.status})`);

      const tracksAfter = await ctx.apiFetch(`/api/academy/tracks?email=${encodeURIComponent(studentEmail)}`);
      const trackListAfter = extractArray(tracksAfter.json, ["tracks", "data"]) || [];
      assert(trackListAfter.every((t) => t.unlocked === true), "Expected all tracks unlocked after approval");

      for (const track of trackListAfter.slice(0, 2)) {
        for (const lesson of track.lessons || []) {
          const p = await ctx.apiFetch("/api/academy/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: studentEmail,
              track_id: track.id,
              lesson_id: lesson.id,
              completed: true,
              quiz_score: 92,
            }),
          });
          assert(p.status === 200 || p.status === 201, `Progress update failed (${p.status})`);
        }
      }

      const certRes = await ctx.apiFetch("/api/academy/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Journey Student",
          track_id: trackListAfter[1].id,
        }),
      });
      assert(certRes.status === 200 || certRes.status === 201, `Certificate issue failed (${certRes.status})`);
      const certId = certRes.json?.data?.cert_id || certRes.json?.cert_id;
      assert(certId && /^IFX-CERT-\d{4}-[A-Z0-9]+$/.test(certId), `Unexpected cert ID: ${certId}`);

      await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/academy`);
        assert(collectors.pageErrors.length === 0, `Page errors on /academy desktop`);
        const certInput = page.locator('input[placeholder*="IFX-CERT" i], input[name*="cert" i]').first();
        assert((await certInput.count()) > 0, "Certificate verifier input missing on /academy");
        await certInput.fill(certId);
        const verifyBtn = certInput.locator("xpath=ancestor::form[1]//button[@type='submit'], xpath=following::button[1]").first();
        await verifyBtn.click();
        await page.waitForTimeout(600);
        const bodyText = await page.locator("body").innerText();
        assert(bodyText.includes(certId) && /E2E Journey Student|Verified/i.test(bodyText), `Certificate ${certId} verification did not render verified state`);
      });

      return ctx.pass(`Academy full monetization & certificate journey verified (${certId})`);
    },
  },

  {
    id: "T4-04",
    feature: "F12+F13+F14",
    title: "Webinar Funnel -> Admin Check-In -> Lead Promotion -> Shared Partner Redirect (390x844, 1440x900)",
    tags: ["tier4", "journey", "webinars", "crm", "partner-link"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required for webinar CRM & partner link journey")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      const listRes = await ctx.apiFetch("/api/webinars");
      const webinars = extractArray(listRes.json, ["data"]);
      assert(webinars && webinars.length > 0, "No webinars available");
      const webinar = webinars[0];
      const testEmail = `e2e-${ctx.runId}-t404@example.invalid`;

      // Snapshot partner tracking URL for restoration
      const origPub = await ctx.apiFetch("/api/config/public");
      const origPartnerUrl =
        origPub.json?.shared_partner_tracking_url ||
        origPub.json?.data?.shared_partner_tracking_url ||
        origPub.json?.partner_tracking_config?.destination_url ||
        null;

      // Step 1: Mobile webinar registration at 390x844
      await ctx.withPage({ width: 390, height: 844 }, async (page, collectors) => {
        await waitForPageReady(page, `${ctx.baseUrl}/webinars/${webinar.slug || webinar.id}?ref=yt_live`);
        assert(collectors.pageErrors.length === 0, `Page errors on /webinars/:id`);
        await assertNoHorizontalOverflow(page);

        const gcalOnPage = page.locator('a[href*="calendar.google.com/calendar/render"]').first();
        assert((await gcalOnPage.count()) > 0, "Google Calendar invite link missing on /webinars/:id");
        assertGCalUrl(await gcalOnPage.getAttribute("href"));

        const emailInput = page.locator('input[type="email"]').first();
        assert((await emailInput.count()) > 0, "Webinar registration email input missing");
        const form = emailInput.locator("xpath=ancestor::form[1]");
        const nameInput = form.locator('input[name*="name" i], input[placeholder*="name" i]').first();
        if ((await nameInput.count()) > 0) await nameInput.fill("E2E Webinar Funnel");
        await emailInput.fill(testEmail);

        const regPromise = page.waitForResponse(
          (res) => res.url().includes("/api/webinars/") && res.url().includes("/register"),
          { timeout: 15000 }
        );
        await form.locator('button[type="submit"]').first().click();
        const regRes = await regPromise;
        assert(regRes.status() === 200, `Webinar registration failed (${regRes.status()})`);
      });

      // Step 2: Admin UI login + Webinars check-in & promote + Partner tracking update
      const updatedPartnerUrl = `https://partner.example.invalid/t404-${ctx.runId}`;
      try {
        await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
          await waitForPageReady(page, `${ctx.baseUrl}/admin`);
          assert(collectors.pageErrors.length === 0, `Page errors on /admin`);
          const pwd = page.locator('input[type="password"]').first();
          assert((await pwd.count()) > 0, "Admin password gate missing on /admin");
          await pwd.fill(ctx.adminKey);
          await page.locator('button[type="submit"]:has-text("Authenticate")').first().click();
          await page.waitForTimeout(800);

          const webinarsTab = page.locator('button:has-text("Webinar")').first();
          assert((await webinarsTab.count()) > 0, "Webinars CRM tab missing in /admin");
          await webinarsTab.click();
          await page.waitForTimeout(500);
        });

        // Verify check-in + promote API persistence
        const regsRes = await ctx.apiFetch(
          `/api/admin/ops/webinars/${encodeURIComponent(webinar.id)}/registrations`,
          { headers: adminHeaders(ctx) }
        );
        const regs = extractArray(regsRes.json, ["data"]) || [];
        const reg = regs.find((r) => String(r.email || "").toLowerCase() === testEmail.toLowerCase());
        assert(reg, `Registrant ${testEmail} not found in Admin registrations`);

        const checkinRes = await ctx.apiFetch(
          `/api/admin/ops/webinars/${encodeURIComponent(webinar.id)}/registrations/${encodeURIComponent(reg.id)}`,
          {
            method: "PATCH",
            headers: adminHeaders(ctx),
            body: JSON.stringify({ attended: true }),
          }
        );
        assert(checkinRes.status === 200, `Admin check-in failed (${checkinRes.status})`);

        const promoteRes = await ctx.apiFetch(
          `/api/admin/ops/webinars/${encodeURIComponent(webinar.id)}/registrations/${encodeURIComponent(reg.id)}/promote`,
          { method: "POST", headers: adminHeaders(ctx), body: JSON.stringify({}) }
        );
        assert(promoteRes.status === 200 || promoteRes.status === 201, `Promote failed (${promoteRes.status})`);

        const leadsRes = await ctx.apiFetch("/api/admin/manage/leads", { headers: adminHeaders(ctx) });
        const leads = extractArray(leadsRes.json, ["data"]) || [];
        assert(
          leads.some((l) => String(l.email || "").toLowerCase() === testEmail.toLowerCase()),
          "Promoted registrant missing in /api/admin/manage/leads"
        );

        const putLinkRes = await ctx.apiFetch("/api/admin/manage/partner-tracking-link", {
          method: "PUT",
          headers: adminHeaders(ctx),
          body: JSON.stringify({ destination_url: updatedPartnerUrl, label: "T4-04 Partner" }),
        });
        assert(putLinkRes.status === 200, `Partner link PUT returned ${putLinkRes.status}`);

        const goRes = await fetch(`${ctx.baseUrl}/go/partner?ref=yt_live`, { redirect: "manual" });
        assert([301, 302, 307, 308].includes(goRes.status), `Expected 30x from /go/partner, got ${goRes.status}`);
        assert((goRes.headers.get("location") || "").startsWith(updatedPartnerUrl), "Partner redirect Location mismatch");
      } finally {
        if (origPartnerUrl) {
          await ctx.apiFetch("/api/admin/manage/partner-tracking-link", {
            method: "PUT",
            headers: adminHeaders(ctx),
            body: JSON.stringify({ destination_url: origPartnerUrl, label: "Primary Partner Desk" }),
          }).catch(() => {});
        }
      }

      return ctx.pass("Webinar funnel -> Admin check-in -> Lead promotion -> Partner redirect passed");
    },
  },

  {
    id: "T4-05",
    feature: "F14+F06",
    title: "Full-Company Admin CRM Operations, Sponsor Logo Upload & Deterministic Hooks (1440x900)",
    tags: ["tier4", "journey", "admin", "crm", "hooks"],
    async run(ctx) {
      if (!requireAdminKeyOrSkip(ctx, "Admin key required for full Admin CRM operations journey")) {
        return ctx.skip("ADMIN_SECRET_KEY unavailable");
      }

      // 1. Cashflow API check
      const cashRes = await ctx.apiFetch("/api/admin/manage/cashflow", { headers: adminHeaders(ctx) });
      assert(cashRes.status === 200, `GET /api/admin/manage/cashflow returned ${cashRes.status}`);
      assertEnvelope(cashRes.json, { expectSuccess: true });

      // 2. Media upload fallback (1x1 transparent PNG data URL — must return 200 without Cloudinary crash)
      const tinyPng =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
      const uploadRes = await ctx.apiFetch("/api/admin/ops/media/upload", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ dataUrl: tinyPng, folder: "ifxtrades/sponsors" }),
      });
      assert(uploadRes.status === 200, `Media upload returned ${uploadRes.status}: ${uploadRes.text}`);
      assertEnvelope(uploadRes.json, { expectSuccess: true });
      const uploadedUrl = uploadRes.json.data?.url || uploadRes.json.data?.secure_url;
      assert(typeof uploadedUrl === "string" && uploadedUrl.length > 0, "Media upload missing returned url");

      // 3. Assign logo to calendar_banner sponsor deal & verify on /calendar
      const brandName = `E2E Ops Sponsor ${ctx.runId.slice(-5)}`;
      const dealRes = await ctx.apiFetch("/api/admin/ops/sponsor-deals", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({
          brand_name: brandName,
          headline: "T4-05 Admin CRM Sponsor Verification",
          offer_copy: "Institutional execution benchmarks.",
          cta_label: "Verify Venue",
          cta_url: "/brokers",
          placements: ["calendar_banner"],
          priority_weight: 998,
          status: "active",
          logo_url: uploadedUrl,
        }),
      });
      assert(dealRes.status === 200 || dealRes.status === 201, `Create deal failed (${dealRes.status})`);
      const dealId = dealRes.json?.data?.id;
      assert(dealId, "Sponsor deal id missing");

      try {
        await ctx.withPage({ width: 1440, height: 900 }, async (page, collectors) => {
          // Verify /admin UI renders unified CRM + Cashflow
          await waitForPageReady(page, `${ctx.baseUrl}/admin`);
          await page.locator('input[type="password"]').first().fill(ctx.adminKey);
          await page.locator('button[type="submit"]:has-text("Authenticate")').first().click();
          await page.waitForTimeout(800);
          assert(collectors.pageErrors.length === 0, `Page errors in /admin`);

          // Verify /calendar renders sponsor deal
          await waitForPageReady(page, `${ctx.baseUrl}/calendar`);
          const calText = await page.locator("body").innerText();
          assert(calText.includes(brandName), `Sponsor deal "${brandName}" not visible on /calendar`);
        });
      } finally {
        await ctx.apiFetch(`/api/admin/ops/sponsor-deals/${encodeURIComponent(dealId)}`, {
          method: "DELETE",
          headers: adminHeaders(ctx),
        }).catch(() => {});
      }

      // 4. Deterministic Webhook ping & Broadcast preview/dispatch without 500 crash
      const pingRes = await ctx.apiFetch("/api/admin/ops/webhook-ping", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ webhook_url: "http://127.0.0.1:9/nonexistent-e2e-hook" }),
      });
      assert(pingRes.status === 200, `Webhook ping returned ${pingRes.status} (expected deterministic 200)`);
      assertEnvelope(pingRes.json, { expectSuccess: true });

      const previewRes = await ctx.apiFetch("/api/broadcast/preview?type=daily_brief");
      assert(previewRes.status === 200, `GET /api/broadcast/preview returned ${previewRes.status}`);

      const dispatchRes = await ctx.apiFetch("/api/broadcast/dispatch", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({
          channel: "ALL",
          type: "daily_brief",
          headline: "E2E Deterministic Hook Check",
          body: "Verifying deterministic fallback without external hook credentials.",
        }),
      });
      assert(dispatchRes.status !== 500, `Broadcast dispatch crashed with 500: ${dispatchRes.text}`);

      return ctx.pass("Admin CRM, logo upload fallback, calendar sponsor sync, and deterministic hooks verified");
    },
  },

  {
    id: "T4-06",
    feature: "F03+F01",
    title: "Multi-Route Compact Mobile Intake & Tradebook/Auditor Funnel (375x812)",
    tags: ["tier4", "journey", "mobile", "forms"],
    async run(ctx) {
      const routes = ["/contact", "/brokers", "/partners", "/solutions", "/auditor", "/tradebook"];

      await ctx.withPage({ width: 375, height: 812 }, async (page, collectors) => {
        for (const route of routes) {
          collectors.reset();
          await waitForPageReady(page, `${ctx.baseUrl}${route}`);
          assert(collectors.pageErrors.length === 0, `Page errors on ${route}: ${collectors.pageErrors.join("; ")}`);
          assert(collectors.badStatusAssets.length === 0, `Bad asset status on ${route}: ${JSON.stringify(collectors.badStatusAssets)}`);
          await assertNoHorizontalOverflow(page);
          await assertMobileInputFontSize(page, 16);

          const submitBtn = page.locator('form button[type="submit"], main button:has-text("Audit"), main button:has-text("Submit")').first();
          if ((await submitBtn.count()) > 0) {
            const box = await submitBtn.boundingBox();
            if (box) assertTouchTargetSize(box, 44);
          }
        }

        // Exercise live /contact form submission at 375x812
        await waitForPageReady(page, `${ctx.baseUrl}/contact`);
        const form = page.locator("form").first();
        const nameInput = form.locator('input[name*="name" i], input[placeholder*="name" i], input[placeholder*="identity" i]').first();
        if ((await nameInput.count()) > 0) await nameInput.fill("E2E Mobile Contact");
        await form.locator('input[type="email"]').first().fill(`e2e-${ctx.runId}-t406@example.invalid`);
        const msgInput = form.locator("textarea").first();
        if ((await msgInput.count()) > 0) await msgInput.fill("Compact mobile intake E2E check.");

        const contactPromise = page.waitForResponse(
          (res) => res.url().includes("/api/leads") && res.request().method() === "POST",
          { timeout: 15000 }
        );
        await form.locator('button[type="submit"]').first().click();
        const contactRes = await contactPromise;
        assert(contactRes.status() === 200 || contactRes.status() === 201, `/contact submission failed (${contactRes.status()})`);

        // Exercise live /auditor risk audit at 375x812
        await waitForPageReady(page, `${ctx.baseUrl}/auditor`);
        const codeArea = page.locator("textarea").first();
        assert((await codeArea.count()) > 0, "Strategy code textarea missing on /auditor");
        await codeArea.fill("input double RiskPct = 0.5; void OnTick() { double sl = 250; }");
        const auditPromise = page.waitForResponse(
          (res) => res.url().includes("/api/audit-strategy") && res.request().method() === "POST",
          { timeout: 20000 }
        );
        const auditBtn = page.locator('button[type="submit"], button:has-text("Audit")').first();
        await auditBtn.click();
        const auditRes = await auditPromise;
        assert(auditRes.status() === 200, `/auditor POST returned ${auditRes.status()}`);
        await page.waitForTimeout(400);
        await assertNoHorizontalOverflow(page);
      });

      return ctx.pass("All 6 compact mobile intake & Tradebook/Auditor routes passed at 375x812");
    },
  },

  {
    id: "T4-07",
    feature: "F01+F04+F16",
    title: "Site-Wide Compliance, Anonymity & TradingView Zero-Leak Audit across 18+ routes & static HTML",
    tags: ["tier4", "compliance", "audit", "responsive"],
    async run(ctx) {
      const publicRoutes = [
        "/",
        "/intelligence",
        "/calendar",
        "/blog",
        "/blog/fomc-liquidity-gold-execution-mechanics",
        "/journal",
        "/calculators",
        "/webinars",
        "/academy",
        "/brokers",
        "/partners",
        "/algorithms",
        "/auditor",
        "/solutions",
        "/pricing",
        "/about",
        "/contact",
        "/privacy",
        "/terms",
        "/risk",
      ];

      // 1. Static HTML & sitemap audit
      const staticFiles = [
        path.join(ctx.rootDir, "index.html"),
        path.join(ctx.rootDir, "public", "broker_deck.html"),
        path.join(ctx.rootDir, "public", "client_deck.html"),
        path.join(ctx.rootDir, "public", "company_profile.html"),
        path.join(ctx.rootDir, "public", "strategy_specifications.html"),
      ];
      for (const filePath of staticFiles) {
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, "utf8");
          assertNoForbiddenContent(content, path.relative(ctx.rootDir, filePath));
          assertNoTradingView(content, path.relative(ctx.rootDir, filePath));
        }
      }

      const sitemapRes = await ctx.apiFetch("/sitemap.xml");
      assert(sitemapRes.status === 200, `GET /sitemap.xml returned ${sitemapRes.status}`);
      assert(!ADMIN_LEAK_REGEX.test(sitemapRes.text), "/sitemap.xml exposed /admin route");

      // 2. Crawl all public routes across 375x812 & 1440x900 (plus 390x844 on core hubs)
      for (const viewport of [
        { width: 375, height: 812 },
        { width: 1440, height: 900 },
      ]) {
        await ctx.withPage(viewport, async (page, collectors) => {
          for (const route of publicRoutes) {
            collectors.reset();
            await waitForPageReady(page, `${ctx.baseUrl}${route}`);
            assert(collectors.pageErrors.length === 0, `PageError on ${route} (${viewport.width}x${viewport.height}): ${collectors.pageErrors.join("; ")}`);
            assert(collectors.badStatusAssets.length === 0, `Broken assets on ${route}: ${JSON.stringify(collectors.badStatusAssets)}`);
            await assertNoHorizontalOverflow(page);

            const html = await page.content();
            const text = await page.locator("body").innerText();
            assertNoForbiddenContent(text, `${route} text`);
            assertNoForbiddenContent(html, `${route} html`);
            assertNoTradingView(html, `${route} html`);

            if (["/", "/brokers", "/partners", "/academy", "/calendar"].includes(route)) {
              assertComplianceDisclaimer(text, route);
            }

            if (route === "/" && viewport.width === 1440) {
              const navHtml = await page.locator("header, nav").first().innerHTML().catch(() => "");
              assert(!ADMIN_LEAK_REGEX.test(navHtml), "Public navbar must never link to /admin");
            }
          }
        });
      }

      // 3. Core routes at 390x844
      await ctx.withPage({ width: 390, height: 844 }, async (page, collectors) => {
        for (const route of ["/", "/academy", "/calendar", "/webinars", "/brokers"]) {
          collectors.reset();
          await waitForPageReady(page, `${ctx.baseUrl}${route}`);
          assert(collectors.pageErrors.length === 0, `PageError on ${route} (390x844)`);
          await assertNoHorizontalOverflow(page);
        }
      });

      return ctx.pass(`Compliance, anonymity, and TradingView audit passed across ${publicRoutes.length} routes & static HTML`);
    },
  },

  {
    id: "T4-08",
    feature: "F15+F16",
    title: "Serverless Parity, Production Bundle & Full Repo Verification Suite",
    tags: ["tier4", "parity", "build", "lint", "test"],
    async run(ctx) {
      // 1. Run repo verification commands
      for (const script of ["lint", "test", "verify:api-parity", "build"]) {
        const res = await ctx.runCommandSafe("npm", ["run", script], { timeoutMs: 240000 });
        assert(
          res.code === 0,
          `npm run ${script} failed (exit=${res.code}):\n${(res.stderr || res.stdout).slice(-800)}`
        );
      }

      // 2. Verify build artifacts & scan client bundle for secret/TradingView/forbidden leaks
      const distIndex = path.join(ctx.rootDir, "dist", "index.html");
      const apiBundle = path.join(ctx.rootDir, "api", "index.js");
      assert(fs.existsSync(distIndex), "dist/index.html missing after npm run build");
      assert(fs.existsSync(apiBundle), "api/index.js missing after npm run build");

      const assetsDir = path.join(ctx.rootDir, "dist", "assets");
      if (fs.existsSync(assetsDir)) {
        for (const file of fs.readdirSync(assetsDir)) {
          if (!file.endsWith(".js")) continue;
          const content = fs.readFileSync(path.join(assetsDir, file), "utf8");
          assert(!BUNDLE_SECRET_REGEX.test(content), `Secret env identifier leaked into client bundle ${file}`);
          assertNoTradingView(content, `client bundle ${file}`);
          assertNoForbiddenContent(content, `client bundle ${file}`);
        }
      }

      // 3. Live HTTP parity check between Express (server.ts) and Serverless (api/_index.ts)
      await withServerlessApp(ctx, async (serverlessUrl) => {
        const checks = [
          { path: "/api/health", status: 200 },
          { path: "/api/config/public", status: 200 },
          { path: "/api/intelligence/market", status: 200 },
          { path: "/api/intelligence/calendar?horizon=month", status: 200, strictEnvelope: true },
          { path: "/api/academy/tracks", status: 200, strictEnvelope: true },
          { path: "/api/nonexistent-e2e-parity-check", status: 404 },
        ];

        for (const c of checks) {
          const [expRes, slRes] = await Promise.all([
            ctx.apiFetch(c.path),
            fetchJsonDirect(`${serverlessUrl}${c.path}`),
          ]);
          assert(expRes.status === c.status, `Express ${c.path} returned ${expRes.status}, expected ${c.status}`);
          assert(slRes.status === c.status, `Serverless ${c.path} returned ${slRes.status}, expected ${c.status}`);
          assert(expRes.json && slRes.json, `Expected JSON response from both handlers on ${c.path}`);
          if (c.status === 404) {
            assertEnvelope(expRes.json, { expectSuccess: false });
            assertEnvelope(slRes.json, { expectSuccess: false });
          } else if (c.strictEnvelope) {
            assertEnvelope(expRes.json, { expectSuccess: true, requireData: true });
            assertEnvelope(slRes.json, { expectSuccess: true, requireData: true });
          }
        }
      });

      return ctx.pass("lint, test, verify:api-parity, build, bundle scan, and live Express vs api/_index.ts parity passed");
    },
  },
];
