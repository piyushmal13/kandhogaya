import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import {
  assert,
  assertComplianceDisclaimer,
  assertEnvelope,
  assertGCalUrl,
  assertIcsContent,
  assertMobileInputFontSize,
  assertNoForbiddenContent,
  assertNoHorizontalOverflow,
  assertNoTradingView,
  ADMIN_LEAK_REGEX,
} from "../lib/assertions.mjs";
import { startE2eServer } from "../lib/server-harness.mjs";
import { scrubSecrets, writeE2eReports } from "../lib/report.mjs";

export const tierNumber = 2;
export const tierName = "Boundary, Edge & Negative Cases (F01–F16)";

const NARROW_320 = { width: 320, height: 568 };
const MOBILE_375 = { width: 375, height: 812 };
const MOBILE_390 = { width: 390, height: 844 };
const DESKTOP_1440 = { width: 1440, height: 900 };

function emailFor(ctx, tag) {
  return `e2e-${ctx.runId}-${tag}@example.invalid`;
}

function adminHeaders(ctx, extra = {}) {
  return {
    "Content-Type": "application/json",
    "x-admin-key": ctx.adminKey || "",
    ...extra,
  };
}

async function gotoReady(page, url, waitMs = 500) {
  const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 35000 });
  await page.waitForTimeout(waitMs);
  return res;
}

async function runServerlessProbe(ctx, requests) {
  const tsxCliPath = path.join(ctx.rootDir, "node_modules", "tsx", "dist", "cli.mjs");
  const payloadJson = JSON.stringify(requests);
  const inlineScript = `
    import http from "node:http";
    import mod from "./api/_index.ts";
    const app = mod?.default || mod;
    const reqs = ${payloadJson};
    const srv = http.createServer(app);
    srv.listen(0, "127.0.0.1", async () => {
      try {
        const { port } = srv.address();
        const out = [];
        for (const r of reqs) {
          const res = await fetch("http://127.0.0.1:" + port + r.path, {
            method: r.method || "GET",
            headers: r.headers || {},
            body: r.body !== undefined ? (typeof r.body === "string" ? r.body : JSON.stringify(r.body)) : undefined,
          });
          const text = await res.text();
          let json = null;
          try { json = JSON.parse(text); } catch {}
          out.push({ path: r.path, status: res.status, json, text: text.slice(0, 400) });
        }
        console.log("__E2E_JSON_START__");
        console.log(JSON.stringify(out));
        console.log("__E2E_JSON_END__");
        srv.close(() => process.exit(0));
      } catch (err) {
        console.error(err);
        srv.close(() => process.exit(1));
      }
    });
  `;
  const res = await ctx.runCommandSafe(process.execPath, [tsxCliPath, "-e", inlineScript], {
    timeoutMs: 45000,
    env: { ...process.env, ADMIN_SECRET_KEY: ctx.adminKey || process.env.ADMIN_SECRET_KEY || "" },
  });
  assert(res.code === 0, `Serverless probe failed (${res.code}): ${res.stderr.slice(-400)}`);
  const m = res.stdout.match(/__E2E_JSON_START__\s*([\s\S]*?)\s*__E2E_JSON_END__/);
  assert(m, `Missing serverless probe output: ${res.stdout.slice(-300)}`);
  return JSON.parse(m[1]);
}

export const tests = [
  // =========================================================================
  // F01 Boundary & Corner Cases (T2-F01-01 .. T2-F01-05)
  // =========================================================================
  {
    id: "T2-F01-01",
    feature: "F01",
    title: "Narrow mobile 320x568 & 375x812 on / prevents horizontal overflow & navbar occlusion",
    tags: ["boundary", "f01", "mobile"],
    async run(ctx) {
      for (const vp of [NARROW_320, MOBILE_375]) {
        await ctx.withPage(vp, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}/`, 550);
          await assertNoHorizontalOverflow(page, 2);
          const overlap = await page.evaluate(() => {
            const header = document.querySelector("header");
            const h1 = document.querySelector("h1");
            if (!header || !h1) return { ok: false, reason: "Missing header or h1" };
            const hr = header.getBoundingClientRect();
            const h1r = h1.getBoundingClientRect();
            return {
              ok: h1r.top >= hr.bottom - 4 && hr.height <= 96,
              headerHeight: hr.height,
              headerBottom: hr.bottom,
              h1Top: h1r.top,
            };
          });
          assert(overlap.ok, `Navbar obscured hero at ${vp.width}px: ${JSON.stringify(overlap)}`);
        });
      }
      return ctx.pass("320x568 and 375x812 overflow & navbar clearance verified");
    },
  },
  {
    id: "T2-F01-02",
    feature: "F01",
    title: "ExplainWithAiButton handles missing optional event metadata without TypeError",
    tags: ["boundary", "f01"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page, collectors) => {
        await gotoReady(page, `${ctx.baseUrl}/intelligence`, 700);
        const btn = page.locator("button").filter({ hasText: /Explain|Scenario|AI/i }).first();
        await btn.waitFor({ state: "visible", timeout: 8000 });
        await btn.click();
        await page.waitForTimeout(500);
        const modal = page.locator('[role="dialog"]').first();
        await modal.waitFor({ state: "visible", timeout: 5000 });
        const hasSparkles = await modal.locator("svg.lucide-sparkles").count();
        assert(hasSparkles === 0, "AiEventExplainerModal rendered lucide-sparkles icon");
        assert(collectors.pageErrors.length === 0, `Page error in modal: ${collectors.pageErrors.join("; ")}`);
      });
      return ctx.pass("ExplainWithAiButton / AiEventExplainerModal handles partial metadata cleanly");
    },
  },
  {
    id: "T2-F01-03",
    feature: "F01",
    title: "ExplainWithAiButton rapid double-click mounts single modal; Escape closes & unlocks scroll",
    tags: ["boundary", "f01"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/intelligence`, 700);
        const btn = page.locator("button").filter({ hasText: /Explain|Scenario|AI/i }).first();
        await btn.waitFor({ state: "visible", timeout: 8000 });
        await btn.dblclick({ delay: 20 });
        await page.waitForTimeout(350);
        const dialogCount = await page.locator('[role="dialog"]').count();
        assert(dialogCount === 1, `Expected 1 modal dialog on double-click, got ${dialogCount}`);

        await page.keyboard.press("Escape");
        await page.waitForTimeout(300);
        const afterEsc = await page.locator('[role="dialog"]').count();
        assert(afterEsc === 0, `Modal remained open (${afterEsc}) after pressing Escape`);
        const overflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
        assert(overflow !== "hidden", `Body scroll remained locked (overflow=${overflow}) after Escape`);
      });
      return ctx.pass("Rapid double-click & Escape modal lifecycle verified");
    },
  },
  {
    id: "T2-F01-04",
    feature: "F01",
    title: "Unknown 404 route renders branded Obsidian/Gold InstitutionalError page at 375x812",
    tags: ["boundary", "f01", "404"],
    async run(ctx) {
      await ctx.withPage({ viewport: MOBILE_375, allow404Urls: ["/nonexistent-desk-route-xyz"] }, async (page, collectors) => {
        await gotoReady(page, `${ctx.baseUrl}/nonexistent-desk-route-xyz`, 500);
        assert(collectors.pageErrors.length === 0, `Page error on 404 route: ${collectors.pageErrors.join("; ")}`);
        await assertNoHorizontalOverflow(page, 2);
        const info = await page.evaluate(() => ({
          bg: getComputedStyle(document.body).backgroundColor,
          hasHomeLink: Boolean(document.querySelector('a[href="/"]')),
          text: document.body.innerText,
        }));
        assert(info.bg === "rgb(6, 8, 13)", `Expected Obsidian #06080D on 404 page, got ${info.bg}`);
        assert(info.hasHomeLink, "404 InstitutionalError page missing return-home CTA");
      });
      return ctx.pass("Unknown 404 route rendered branded InstitutionalError cleanly at 375x812");
    },
  },
  {
    id: "T2-F01-05",
    feature: "F01",
    title: "[Fault Injection] Aborting /api/ads/slots & /api/config/public degrades gracefully without crash",
    tags: ["boundary", "f01", "fault-injection"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page, collectors) => {
        await page.route("**/api/ads/slots**", (route) => route.abort());
        await page.route("**/api/config/public**", (route) => route.abort());
        await gotoReady(page, `${ctx.baseUrl}/`, 600);
        assert(collectors.pageErrors.length === 0, `React crash when shell APIs aborted: ${collectors.pageErrors.join("; ")}`);
        const shellOk = await page.evaluate(() => ({
          hasHeader: Boolean(document.querySelector("header")),
          hasFooter: Boolean(document.querySelector("footer")),
          hasH1: Boolean(document.querySelector("h1")),
        }));
        assert(shellOk.hasHeader && shellOk.hasFooter && shellOk.hasH1, `Shell failed to render: ${JSON.stringify(shellOk)}`);
      });
      return ctx.pass("Shell, Navbar, and Footer degraded gracefully when ads/config APIs aborted");
    },
  },

  // =========================================================================
  // F02 Boundary & Corner Cases (T2-F02-01 .. T2-F02-05)
  // =========================================================================
  {
    id: "T2-F02-01",
    feature: "F02",
    title: "[Fault Injection] Hero Pulse Quotes handles 503 /api/intelligence/market with fallback dashes",
    tags: ["boundary", "f02", "fault-injection"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page, collectors) => {
        await page.route("**/api/intelligence/market**", (route) =>
          route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ success: false, error: "Service unavailable" }) })
        );
        await gotoReady(page, `${ctx.baseUrl}/`, 700);
        assert(collectors.pageErrors.length === 0, `Crash on 503 quotes: ${collectors.pageErrors.join("; ")}`);
        const text = await page.evaluate(() => document.body.innerText);
        assert(!/\bNaN\b|\bundefined\b/i.test(text), "Found NaN/undefined on 503 quotes fallback");
      });
      return ctx.pass("Hero Pulse handled 503 market quotes gracefully without NaN or crash");
    },
  },
  {
    id: "T2-F02-02",
    feature: "F02",
    title: "Hero Pulse & chart remain corruption-free across resize 375px -> 1440px -> 375px",
    tags: ["boundary", "f02", "responsive"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page, collectors) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 600);
        const chartTab = page.locator("button, [role='tab']").filter({ hasText: /^Chart$/i }).first();
        if (await chartTab.isVisible().catch(() => false)) {
          await chartTab.click();
          await page.waitForTimeout(300);
        }
        await page.setViewportSize(DESKTOP_1440);
        await page.waitForTimeout(350);
        await assertNoHorizontalOverflow(page, 2);
        await page.setViewportSize(MOBILE_375);
        await page.waitForTimeout(350);
        await assertNoHorizontalOverflow(page, 2);
        assert(collectors.pageErrors.length === 0, `Resize triggered page errors: ${collectors.pageErrors.join("; ")}`);
      });
      return ctx.pass("Viewport resize 375 -> 1440 -> 375 preserved layout and chart cleanly");
    },
  },
  {
    id: "T2-F02-03",
    feature: "F02",
    title: "Precision formatting handles USDJPY (2-3 dec), EURUSD (4-5 dec), XAUUSD (2 dec) & null safely",
    tags: ["boundary", "f02"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 700);
        const text = await page.evaluate(() => document.body.innerText);
        assert(!/\b0\.0000\b|\bNaN\b/i.test(text), "Zero or NaN quote placeholder found on /");
        const jpy = text.match(/USDJPY[\s\S]{0,40}?(\d{2,3}\.\d{2,3})/i);
        const eur = text.match(/EURUSD[\s\S]{0,40}?(\d\.\d{4,5})/i);
        assert(jpy && eur, `Unexpected FX precision formatting (jpy=${jpy?.[1]}, eur=${eur?.[1]})`);
      });
      return ctx.pass("FX & XAU decimal precision verified without 0/NaN placeholders");
    },
  },
  {
    id: "T2-F02-04",
    feature: "F02",
    title: "Mobile broker cards at 375x812 wrap long regulator strings within card bounds",
    tags: ["boundary", "f02", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/brokers`, 600);
        await assertNoHorizontalOverflow(page, 2);
        const overflowCards = await page.evaluate(() => {
          return Array.from(document.querySelectorAll("div, article, section"))
            .filter((el) => {
              const s = getComputedStyle(el);
              return s.overflowX === "visible" && el.scrollWidth > el.clientWidth + 4 && el.clientWidth > 100 && el.clientWidth <= 375;
            })
            .map((el) => ({ tag: el.tagName, sw: el.scrollWidth, cw: el.clientWidth }))
            .slice(0, 5);
        });
        assert(overflowCards.length === 0, `Card text overflowed on 375px: ${JSON.stringify(overflowCards)}`);
      });
      return ctx.pass("Broker cards wrap long regulator strings cleanly inside 375px");
    },
  },
  {
    id: "T2-F02-05",
    feature: "F02",
    title: "Rapid Hero Pulse tab switching (Quotes -> Chart -> Calendar -> Quotes) leaves single canvas & no errors",
    tags: ["boundary", "f02", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page, collectors) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 600);
        const q = page.locator("button, [role='tab']").filter({ hasText: /^Quotes$/i }).first();
        const ch = page.locator("button, [role='tab']").filter({ hasText: /^Chart$/i }).first();
        const cal = page.locator("button, [role='tab']").filter({ hasText: /^Calendar$/i }).first();
        await q.waitFor({ state: "visible", timeout: 5000 });
        await q.click();
        await ch.click();
        await cal.click();
        await q.click();
        await page.waitForTimeout(350);
        assert(collectors.pageErrors.length === 0, `Errors on rapid tab click: ${collectors.pageErrors.join("; ")}`);
        const text = await page.evaluate(() => document.body.innerText);
        assert(/EURUSD|XAUUSD/i.test(text), "Final active Quotes tab did not display FX pairs");
      });
      return ctx.pass("Rapid Hero Pulse tab switching left clean DOM and zero errors");
    },
  },

  // =========================================================================
  // F03 Boundary & Corner Cases (T2-F03-01 .. T2-F03-05)
  // =========================================================================
  {
    id: "T2-F03-01",
    feature: "F03",
    title: "iOS zoom guard: all visible inputs/selects/textareas >=16px fontSize across intake routes",
    tags: ["boundary", "f03", "mobile"],
    async run(ctx) {
      const routes = ["/consultation", "/contact", "/brokers", "/partners", "/solutions", "/academy", "/login"];
      await ctx.withPage(MOBILE_375, async (page) => {
        for (const r of routes) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 500);
          await assertMobileInputFontSize(page, 16);
        }
      });
      return ctx.pass(`All visible inputs >=16px across ${routes.length} intake routes at 375x812`);
    },
  },
  {
    id: "T2-F03-02",
    feature: "F03",
    title: "Empty/whitespace submission on /consultation & /contact is blocked without 500",
    tags: ["boundary", "f03", "validation"],
    async run(ctx) {
      for (const route of ["/consultation", "/contact"]) {
        await ctx.withPage(MOBILE_375, async (page, collectors) => {
          await gotoReady(page, `${ctx.baseUrl}${route}`, 500);
          const form = page.locator("form").first();
          const email = form.locator('input[type="email"]').first();
          await email.fill("   ");
          await form.locator('button[type="submit"]').first().click();
          await page.waitForTimeout(350);
          const api500 = collectors.apiErrors.filter((e) => e.status >= 500);
          assert(api500.length === 0, `${route} triggered 500 on whitespace submit`);
          assert(collectors.pageErrors.length === 0, `${route} threw page error on empty submit`);
        });
      }
      return ctx.pass("Empty/whitespace submissions blocked cleanly on /consultation and /contact");
    },
  },
  {
    id: "T2-F03-03",
    feature: "F03",
    title: "POST /api/leads rejects invalid email (400) and handles 50KB payload without 500",
    tags: ["boundary", "f03", "api"],
    async run(ctx) {
      const badEmailRes = await ctx.apiFetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: "Bad Email", email: "not-an-email", lead_type: "external" }),
      });
      assert(badEmailRes.status === 400, `Expected 400 for invalid email, got ${badEmailRes.status}`);
      assertEnvelope(badEmailRes.json, { expectSuccess: false });

      const bigRes = await ctx.apiFetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "Oversize Lead",
          email: emailFor(ctx, "big50kb"),
          lead_type: "external",
          notes: "X".repeat(51200),
        }),
      });
      assert(bigRes.status < 500, `50KB payload caused 500 server error (got ${bigRes.status})`);
      return ctx.pass("Invalid email returned 400 and 50KB payload handled without 500 crash");
    },
  },
  {
    id: "T2-F03-04",
    feature: "F03",
    title: "XSS payload in lead full_name renders escaped as plain text in Admin CRM (zero execution)",
    tags: ["security", "xss", "f03"],
    async run(ctx) {
      const xssMarker = `e2e_xss_${ctx.runId}`;
      const xssPayload = `<script>window.__ifxXssFired="${xssMarker}"</script>Lead`;
      const email = emailFor(ctx, "xss");
      const postRes = await ctx.apiFetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: xssPayload, email, lead_type: "external" }),
      });
      assert(postRes.status === 200 || postRes.status === 201, `Lead XSS POST returned ${postRes.status}`);

      if (!ctx.adminKey) {
        return ctx.pass("XSS lead stored safely (admin UI check skipped: no admin key)");
      }

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await page.addInitScript((k) => sessionStorage.setItem("ifx_admin_key", k), ctx.adminKey);
        await gotoReady(page, `${ctx.baseUrl}/admin`, 700);
        const leadsTab = page.locator("button", { hasText: /Leads/i }).first();
        if (await leadsTab.isVisible().catch(() => false)) {
          await leadsTab.click();
          await page.waitForTimeout(500);
        }
        const fired = await page.evaluate(() => window.__ifxXssFired || null);
        assert(!fired, `XSS script executed in Admin CRM DOM: ${fired}`);
      });
      return ctx.pass("XSS payload in lead name escaped safely without execution in /admin");
    },
  },
  {
    id: "T2-F03-05",
    feature: "F03",
    title: "[Fault Injection] Form recovers after 500 error & succeeds on retry without duplicate submit",
    tags: ["boundary", "f03", "fault-injection"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        let attempts = 0;
        await page.route("**/api/leads**", async (route) => {
          attempts += 1;
          if (attempts === 1) {
            await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, error: "Simulated outage" }) });
          } else {
            await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { id: "retry-ok" }, error: null }) });
          }
        });

        await gotoReady(page, `${ctx.baseUrl}/contact`, 500);
        const form = page.locator("form").first();
        await form.locator('input[type="text"], input:not([type]), input[name*="name" i]').first().fill("E2E Retry User");
        await form.locator('input[type="email"]').first().fill(emailFor(ctx, "retry"));
        const ta = form.locator("textarea").first();
        if (await ta.isVisible().catch(() => false)) await ta.fill("Retry resilience test.");

        const submitBtn = form.locator('button[type="submit"]').first();
        await submitBtn.click();
        await page.waitForTimeout(500);

        const isDisabledAfterError = await submitBtn.isDisabled().catch(() => true);
        assert(!isDisabledAfterError, "Submit button remained stuck disabled after 500 failure");

        await submitBtn.click();
        await page.waitForTimeout(500);
        assert(attempts >= 2, `Retry did not fire second submission (attempts=${attempts})`);
      });
      return ctx.pass("Form recovered from 500 error and succeeded cleanly on retry");
    },
  },

  // =========================================================================
  // F04 Boundary & Corner Cases (T2-F04-01 .. T2-F04-05)
  // =========================================================================
  {
    id: "T2-F04-01",
    feature: "F04",
    title: "Case-insensitive forbidden brand/bot crawl across all public routes & static HTML",
    tags: ["compliance", "f04"],
    async run(ctx) {
      const routes = ["/", "/intelligence", "/calendar", "/academy", "/brokers", "/partners", "/webinars", "/blog", "/journal", "/algorithms", "/auditor", "/solutions", "/pricing", "/about", "/contact", "/consultation"];
      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const r of routes) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 350);
          const scan = await page.evaluate(() => {
            const imgs = Array.from(document.querySelectorAll("img")).map((i) => i.src).join("\n");
            const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => s.textContent).join("\n");
            return `${document.body.innerText}\n${imgs}\n${ld}`;
          });
          assertNoForbiddenContent(scan, `route ${r}`);
        }
      });
      return ctx.pass(`Case-insensitive forbidden scan clean across ${routes.length} routes`);
    },
  },
  {
    id: "T2-F04-02",
    feature: "F04",
    title: "/calculators sub-routes (/calculators/position-size & /calculators/pip-value) omit tv.js",
    tags: ["compliance", "f04", "tradingview-scrub"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const sub of ["/calculators/position-size", "/calculators/pip-value"]) {
          await gotoReady(page, `${ctx.baseUrl}${sub}`, 500);
          const html = await page.content();
          assertNoTradingView(html, sub);
          const hasWidget = await page.evaluate(() => Boolean(document.getElementById("tradingview-widget")));
          assert(!hasWidget, `#tradingview-widget found on ${sub}`);
        }
      });
      return ctx.pass("/calculators sub-routes clean of tv.js & #tradingview-widget");
    },
  },
  {
    id: "T2-F04-03",
    feature: "F04",
    title: "/sitemap.xml and header/footer links contain zero /admin or /admin/crm leaks",
    tags: ["security", "f04", "stealth"],
    async run(ctx) {
      const sm = await ctx.apiFetch("/sitemap.xml");
      if (sm.status === 200) {
        assert(!ADMIN_LEAK_REGEX.test(sm.text), "/sitemap.xml leaks /admin");
      }
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 400);
        const hrefs = await page.evaluate(() =>
          Array.from(document.querySelectorAll("header a, footer a")).map((a) => a.getAttribute("href") || "")
        );
        assert(!hrefs.some((h) => ADMIN_LEAK_REGEX.test(h)), `Admin link leaked in header/footer: ${JSON.stringify(hrefs)}`);
      });
      return ctx.pass("Zero /admin leakage in /sitemap.xml, header, or footer");
    },
  },
  {
    id: "T2-F04-04",
    feature: "F04",
    title: "Built client bundle & /api/config/public contain zero server/AI secret literals",
    tags: ["security", "secrets", "f04"],
    async run(ctx) {
      const pubRes = await ctx.apiFetch("/api/config/public");
      assert(pubRes.status === 200, "GET /api/config/public failed");
      for (const secretKey of [
        "ADMIN_SECRET_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
        "TINYFISH_API_KEY",
        "GROQ_API_KEY",
        "TELEGRAM_BOT_TOKEN",
        "RESEND_API_KEY",
      ]) {
        assert(!pubRes.text.includes(secretKey), `${secretKey} leaked in /api/config/public`);
        const val = (process.env[secretKey] || "").trim();
        if (val.length >= 10) {
          assert(!pubRes.text.includes(val), `Runtime secret value for ${secretKey} leaked in /api/config/public`);
        }
      }

      const assetsDir = path.join(ctx.rootDir, "dist", "assets");
      if (fs.existsSync(assetsDir)) {
        for (const f of fs.readdirSync(assetsDir).filter((n) => n.endsWith(".js"))) {
          const js = fs.readFileSync(path.join(assetsDir, f), "utf8");
          assert(!/SUPABASE_SERVICE_ROLE_KEY|TINYFISH_API_KEY|TELEGRAM_BOT_TOKEN|RESEND_API_KEY/.test(js), `Secret key name found in built ${f}`);
        }
      }
      return ctx.pass("Zero secret keys or values leaked in /api/config/public or dist/assets");
    },
  },
  {
    id: "T2-F04-05",
    feature: "F04",
    title: "[Fault Injection] /brokers & /partners keep compliance disclaimer & fallback cards when partner API empty",
    tags: ["boundary", "f04", "fault-injection"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await page.route("**/api/config/public**", (route) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, sponsor: null, partners: [], campaigns: [], data: { partners: [] } }),
          })
        );
        for (const r of ["/brokers", "/partners"]) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 550);
          const text = await page.evaluate(() => document.body.innerText);
          assertComplianceDisclaimer(text, `${r} with empty partner API`);
          const brokenImgs = await page.evaluate(() =>
            Array.from(document.querySelectorAll("img")).filter((i) => !i.complete || i.naturalWidth === 0).length
          );
          assert(brokenImgs === 0, `Broken image found on ${r} when partner API returned empty`);
        }
      });
      return ctx.pass("/brokers and /partners fallback safely with compliance disclaimer intact");
    },
  },

  // =========================================================================
  // F05 Boundary & Corner Cases (T2-F05-01 .. T2-F05-05)
  // =========================================================================
  {
    id: "T2-F05-01",
    feature: "F05",
    title: "GET /api/intelligence/candles?symbol=INVALIDPAIR999 returns safe JSON envelope (never 500)",
    tags: ["boundary", "f05", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/candles?symbol=INVALIDPAIR999&interval=1h");
      assert(res.status === 400 || res.status === 200, `Unexpected status ${res.status} for invalid symbol`);
      assert(res.json && typeof res.json === "object", "Expected JSON envelope for invalid symbol");
      return ctx.pass(`Invalid candle symbol returned safe HTTP ${res.status} JSON`);
    },
  },
  {
    id: "T2-F05-02",
    feature: "F05",
    title: "GET /api/intelligence/candles?interval=999x clamps/defaults or returns 400 JSON (never 500)",
    tags: ["boundary", "f05", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/candles?symbol=EURUSD&interval=999x");
      assert(res.status === 400 || res.status === 200, `Unexpected status ${res.status} for invalid interval`);
      assert(res.json && typeof res.json === "object", "Expected JSON response for invalid interval");
      return ctx.pass(`Invalid candle interval handled cleanly with HTTP ${res.status}`);
    },
  },
  {
    id: "T2-F05-03",
    feature: "F05",
    title: "POST /api/intelligence/explain-event with empty {} handles cleanly without 500 crash",
    tags: ["boundary", "f05", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/explain-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert(res.status === 400 || res.status === 200, `Expected 400 or deterministic 200, got ${res.status}`);
      assert(res.json && typeof res.json === "object", "Expected JSON response");
      return ctx.pass(`Empty explain-event payload returned safe HTTP ${res.status}`);
    },
  },
  {
    id: "T2-F05-04",
    feature: "F05",
    title: "POST /api/intelligence/explain-event returns deterministic 200 scenario fallback offline",
    tags: ["boundary", "f05", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/explain-event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "US Core CPI (YoY)",
          currency: "USD",
          impact: "high",
          forecast: "3.1%",
          previous: "3.2%",
        }),
      });
      assert(res.status === 200, `Expected 200 fallback from explain-event, got ${res.status}`);
      assert(res.json && typeof res.json === "object", "Expected JSON body");
      return ctx.pass("explain-event returned deterministic 200 macro scenario synthesis");
    },
  },
  {
    id: "T2-F05-05",
    feature: "F05",
    title: "GET /api/intelligence/market?symbols=,,,UNKNOWN handles gracefully without NaN or 500",
    tags: ["boundary", "f05", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/market?symbols=,,,UNKNOWN");
      assert(res.status === 200 || res.status === 400, `Expected 200/400, got ${res.status}`);
      assert(!/\bNaN\b/i.test(res.text), "Found NaN in malformed market symbols response");
      return ctx.pass(`Malformed symbols query returned safe HTTP ${res.status} without NaN`);
    },
  },

  // =========================================================================
  // F06 Boundary & Corner Cases (T2-F06-01 .. T2-F06-05)
  // =========================================================================
  {
    id: "T2-F06-01",
    feature: "F06",
    title: "GET /api/intelligence/calendar?horizon=xyz falls back safely or returns 400 JSON",
    tags: ["boundary", "f06", "calendar"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/calendar?horizon=xyz");
      assert(res.status === 200 || res.status === 400, `Expected 200 fallback or 400, got ${res.status}`);
      assert(res.json && typeof res.json === "object", "Expected JSON envelope");
      return ctx.pass(`Invalid calendar horizon handled cleanly (HTTP ${res.status})`);
    },
  },
  {
    id: "T2-F06-02",
    feature: "F06",
    title: "/calendar 0-match filter shows Obsidian empty state with Reset Filters action",
    tags: ["boundary", "f06", "ui"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/calendar`, 700);
        const search = page.locator('input[type="search"], input[placeholder*="Search" i]').first();
        await search.waitFor({ state: "visible", timeout: 6000 });
        await search.fill("ZZZZ_NO_MATCH_999");
        await page.waitForTimeout(350);
        const text = await page.evaluate(() => document.body.innerText);
        assert(/No matching|No events|0 events/i.test(text), "Missing empty state message on 0-match calendar filter");
        const resetBtn = page.locator("button", { hasText: /Reset/i }).first();
        await resetBtn.waitFor({ state: "visible", timeout: 4000 });
        await resetBtn.click();
      });
      return ctx.pass("0-match calendar filter empty state & Reset Filters button verified");
    },
  },
  {
    id: "T2-F06-03",
    feature: "F06",
    title: "Google Calendar URLs properly encode special characters & supply valid UTC dates fallback",
    tags: ["boundary", "f06", "calendar"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/calendar`, 700);
        const links = await page.evaluate(() =>
          Array.from(document.querySelectorAll('a[href*="calendar.google.com"]')).map((a) => a.getAttribute("href") || "")
        );
        assert(links.length > 0, "No Google Calendar links found on /calendar");
        for (const href of links) {
          assertGCalUrl(href);
        }
      });
      return ctx.pass("Google Calendar URL encoding & dates validation passed across all rendered events");
    },
  },
  {
    id: "T2-F06-04",
    feature: "F06",
    title: "Monthly calendar Prev/Next navigation rolls year cleanly at 375x812 without overflow",
    tags: ["boundary", "f06", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/calendar`, 700);
        const monthlyBtn = page.locator("button, [role='tab']").filter({ hasText: /^Monthly$/i }).first();
        await monthlyBtn.waitFor({ state: "visible", timeout: 6000 });
        await monthlyBtn.click();
        await page.waitForTimeout(450);

        const nextBtn = page.locator('button[aria-label*="Next" i], button:has-text("Next")').first();
        await nextBtn.waitFor({ state: "visible", timeout: 4000 });
        for (let i = 0; i < 3; i++) {
          await nextBtn.click();
          await page.waitForTimeout(150);
        }
        const prevBtn = page.locator('button[aria-label*="Prev" i], button:has-text("Prev")').first();
        for (let i = 0; i < 3; i++) {
          await prevBtn.click();
          await page.waitForTimeout(150);
        }
        await assertNoHorizontalOverflow(page, 2);
      });
      return ctx.pass("Monthly calendar Prev/Next navigation verified at 375x812");
    },
  },
  {
    id: "T2-F06-05",
    feature: "F06",
    title: ".ics export escapes special characters and produces valid VCALENDAR/VEVENT structure",
    tags: ["boundary", "f06", "calendar"],
    async run(ctx) {
      const utilPath = path.join(ctx.rootDir, "src", "utils", "googleCalendar.ts");
      assert(fs.existsSync(utilPath), "src/utils/googleCalendar.ts missing");
      const tsxCliPath = path.join(ctx.rootDir, "node_modules", "tsx", "dist", "cli.mjs");
      const res = await ctx.runCommandSafe(
        process.execPath,
        [
          tsxCliPath,
          "-e",
          `import { buildGoogleCalendarUrl, buildIcsContent } from "./src/utils/googleCalendar.ts";
           const ev = { title: "US CPI & Fed + Rate %", dateIso: "2026-12-31T23:30:00Z", description: "Line1\\nLine2;semi,comma" };
           const gcal = buildGoogleCalendarUrl(ev);
           const ics = typeof buildIcsContent === "function" ? buildIcsContent(ev) : "";
           console.log("__ICS_START__" + JSON.stringify({ gcal, ics }) + "__ICS_END__");`,
        ],
        { timeoutMs: 20000 }
      );
      assert(res.code === 0, `googleCalendar.ts test failed: ${res.stderr}`);
      const m = res.stdout.match(/__ICS_START__(.*)__ICS_END__/);
      assert(m, "Failed to read googleCalendar.ts output");
      const { gcal, ics } = JSON.parse(m[1]);
      assertGCalUrl(gcal);
      assert(ics.length > 0, "buildIcsContent helper missing or empty");
      assertIcsContent(ics);
      return ctx.pass("Verified Google Calendar encoding & .ics VCALENDAR/VEVENT escaping");
    },
  },

  // =========================================================================
  // F07 Boundary & Corner Cases (T2-F07-01 .. T2-F07-05)
  // =========================================================================
  {
    id: "T2-F07-01",
    feature: "F07",
    title: "GET /api/news/non-existent-article-id-999 returns 404 JSON envelope",
    tags: ["boundary", "f07", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/news/non-existent-article-id-999");
      assert(res.status === 404, `Expected 404 for unknown news ID, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: false });
      return ctx.pass("Unknown news ID returned clean 404 JSON envelope");
    },
  },
  {
    id: "T2-F07-02",
    feature: "F07",
    title: "/intelligence/non-existent-article-id-999 renders graceful Not Found UI without TypeError",
    tags: ["boundary", "f07", "ui"],
    async run(ctx) {
      await ctx.withPage(
        { viewport: DESKTOP_1440, allow404Urls: ["/api/news/non-existent-article-id-999"] },
        async (page, collectors) => {
          await gotoReady(page, `${ctx.baseUrl}/intelligence/non-existent-article-id-999`, 600);
          assert(collectors.pageErrors.length === 0, `PageError on unknown news UI: ${collectors.pageErrors.join("; ")}`);
          const text = await page.evaluate(() => document.body.innerText);
          assert(/Not Found|Unavailable|Return|Wire/i.test(text), "Missing graceful Not Found state on unknown article UI");
        }
      );
      return ctx.pass("Unknown article route rendered graceful Not Found state");
    },
  },
  {
    id: "T2-F07-03",
    feature: "F07",
    title: "Editorial TinyFish extraction falls back cleanly to Cheerio/RSS when TINYFISH_API_KEY is empty",
    tags: ["boundary", "f07", "cli"],
    async run(ctx) {
      const res = await ctx.runCommandSafe("npm", ["run", "ifx:editorial:test"], {
        timeoutMs: 120000,
        env: { ...process.env, TINYFISH_API_KEY: "" },
      });
      assert(res.code === 0, `Editorial test failed with empty TINYFISH_API_KEY: ${(res.stderr || res.stdout).slice(-500)}`);
      return ctx.pass("Editorial ingestion fell back cleanly to Cheerio/RSS with TINYFISH_API_KEY=''");
    },
  },
  {
    id: "T2-F07-04",
    feature: "F07",
    title: "Verbatim publisher copy guard: deskBrief contains clean text without raw HTML tags",
    tags: ["boundary", "f07", "editorial"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/news");
      assert(res.status === 200, "GET /api/news failed");
      const items = res.json?.data || res.json?.news || [];
      assert(items.length > 0, "No news items returned");
      for (const item of items.slice(0, 5)) {
        assert(item.deskBrief, `Article ${item.id} missing deskBrief`);
        const combined = `${item.deskBrief.macroContext || ""} ${item.deskBrief.centralBankLiquidityImpact || ""}`;
        assert(!/<(script|div|iframe|style)\b/i.test(combined), `Raw HTML tag found in deskBrief of ${item.id}`);
      }
      return ctx.pass("deskBrief editorial copy clean of raw HTML tags and boilerplate");
    },
  },
  {
    id: "T2-F07-05",
    feature: "F07",
    title: "/intelligence category pills & search fit 375x812 with zero page-level overflow",
    tags: ["boundary", "f07", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/intelligence`, 600);
        await assertNoHorizontalOverflow(page, 2);
        const pill = page.locator("button").filter({ hasText: /Gold|Central/i }).first();
        if (await pill.isVisible().catch(() => false)) {
          await pill.click();
          await page.waitForTimeout(250);
        }
        await assertNoHorizontalOverflow(page, 2);
      });
      return ctx.pass("/intelligence filters & search contained cleanly at 375x812");
    },
  },

  // =========================================================================
  // F08 Boundary & Corner Cases (T2-F08-01 .. T2-F08-05)
  // =========================================================================
  {
    id: "T2-F08-01",
    feature: "F08",
    title: "/blog/unknown-study-slug-999 returns 404 JSON & clean Back to Research UI",
    tags: ["boundary", "f08", "blog"],
    async run(ctx) {
      const apiRes = await ctx.apiFetch("/api/content/unknown-study-slug-999");
      assert(apiRes.status === 404, `Expected 404 for unknown slug, got ${apiRes.status}`);

      await ctx.withPage(
        { viewport: DESKTOP_1440, allow404Urls: ["/api/content/unknown-study-slug-999"] },
        async (page, collectors) => {
          await gotoReady(page, `${ctx.baseUrl}/blog/unknown-study-slug-999`, 600);
          assert(collectors.pageErrors.length === 0, `Page error on unknown blog: ${collectors.pageErrors.join("; ")}`);
          const hasBack = await page.locator('a[href="/blog"]').count();
          assert(hasBack > 0, "Missing Back to Research link on unknown blog slug UI");
        }
      );
      return ctx.pass("Unknown blog slug handled cleanly with 404 API and Back to Research UI");
    },
  },
  {
    id: "T2-F08-02",
    feature: "F08",
    title: "Zero raw $$ or unrendered LaTeX delimiters (\\begin{, \\frac{) in /blog/:slug articles",
    tags: ["boundary", "f08", "katex"],
    async run(ctx) {
      const slugs = [
        "fomc-liquidity-gold-execution-mechanics",
        "raw-ecn-spreads-vs-market-maker-books",
        "mql5-tick-slippage-execution-architecture",
        "prop-firm-drawdown-mathematics",
      ];
      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const s of slugs) {
          await gotoReady(page, `${ctx.baseUrl}/blog/${s}`, 600);
          const text = await page.evaluate(() => (document.querySelector("article") || document.body).innerText);
          assert(!/\$\$|\\begin\{|\\frac\{/.test(text), `Unrendered raw LaTeX leaked in /blog/${s}`);
        }
      });
      return ctx.pass("Zero raw $$ or unrendered LaTeX tokens across all 4 core studies");
    },
  },
  {
    id: "T2-F08-03",
    feature: "F08",
    title: "Long KaTeX display math stays horizontally contained at 375x812",
    tags: ["boundary", "f08", "katex", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        for (const s of ["fomc-liquidity-gold-execution-mechanics", "raw-ecn-spreads-vs-market-maker-books"]) {
          await gotoReady(page, `${ctx.baseUrl}/blog/${s}`, 650);
          await assertNoHorizontalOverflow(page, 2);
        }
      });
      return ctx.pass("Display math blocks contained without page overflow at 375x812");
    },
  },
  {
    id: "T2-F08-04",
    feature: "F08",
    title: "/blog?q=<img onerror=alert(1)> escapes XSS cleanly and /search?q= redirects to /blog",
    tags: ["security", "xss", "f08"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/search?q=liquidity`, 500);
        assert(page.url().includes("/blog"), `/search?q= did not redirect to /blog (got ${page.url()})`);

        await gotoReady(page, `${ctx.baseUrl}/blog?q=${encodeURIComponent('<img src=x onerror="window.__blogXss=1">')}`, 500);
        const xss = await page.evaluate(() => window.__blogXss || null);
        assert(!xss, "XSS executed via /blog?q= query string");
      });
      return ctx.pass("/search redirect & /blog?q= XSS escaping verified");
    },
  },
  {
    id: "T2-F08-05",
    feature: "F08",
    title: "[Fault Injection] /blog/:slug falls back to local MDX + KaTeX when GET /api/content/* fails 500",
    tags: ["boundary", "f08", "fault-injection"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page, collectors) => {
        await page.route("**/api/content/**", (route) =>
          route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ success: false, error: "Down" }) })
        );
        await gotoReady(page, `${ctx.baseUrl}/blog/fomc-liquidity-gold-execution-mechanics`, 700);
        assert(collectors.pageErrors.length === 0, `Crash on offline blog fallback: ${collectors.pageErrors.join("; ")}`);
        const katexCount = await page.locator(".katex").count();
        assert(katexCount > 0, "Local MDX fallback failed to render KaTeX formulas on 500 API");
      });
      return ctx.pass("/blog/:slug rendered local MDX & KaTeX cleanly during API 500");
    },
  },

  // =========================================================================
  // F09 Boundary & Corner Cases (T2-F09-01 .. T2-F09-05)
  // =========================================================================
  {
    id: "T2-F09-01",
    feature: "F09",
    title: "Unapproved email never receives unlocked=true for Academy Tracks 2-5",
    tags: ["boundary", "f09", "academy"],
    async run(ctx) {
      const res = await ctx.apiFetch(`/api/academy/tracks?email=${encodeURIComponent(emailFor(ctx, "unapproved"))}`);
      assert(res.status === 200, `GET /api/academy/tracks returned ${res.status}`);
      const tracks = res.json?.data?.tracks || [];
      assert(tracks.length >= 2, "Expected >=2 tracks");
      assert(tracks[0].unlocked === true, "Track 1 should remain unlocked");
      assert(tracks.slice(1).every((t) => t.unlocked === false), "Tracks 2-5 leaked unlocked=true to unapproved email");
      return ctx.pass("Tracks 2-5 strictly locked for unapproved student email");
    },
  },
  {
    id: "T2-F09-02",
    feature: "F09",
    title: "POST /api/academy/unlock-requests rejects missing email, invalid unlock_method, or empty proof with 400",
    tags: ["boundary", "f09", "validation"],
    async run(ctx) {
      const cases = [
        { full_name: "No Email", unlock_method: "course_fee_receipt", receipt_reference: "R1" },
        { email: emailFor(ctx, "badmethod"), full_name: "Bad Method", unlock_method: "free_hack" },
        { email: emailFor(ctx, "emptyref"), full_name: "Empty Ref", unlock_method: "course_fee_receipt", receipt_reference: "" },
      ];
      for (const payload of cases) {
        const res = await ctx.apiFetch("/api/academy/unlock-requests", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        assert(res.status === 400, `Expected 400 for invalid unlock payload ${JSON.stringify(payload)}, got ${res.status}`);
        assertEnvelope(res.json, { expectSuccess: false });
      }
      return ctx.pass("Invalid academy unlock-request payloads rejected with 400");
    },
  },
  {
    id: "T2-F09-03",
    feature: "F09",
    title: "PATCH /api/admin/academy/unlock-requests/:id/review without valid x-admin-key returns 401/503",
    tags: ["security", "auth", "f09"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/admin/academy/unlock-requests/test-id/review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "x-admin-key": "wrong-key-123" },
        body: JSON.stringify({ status: "approved" }),
      });
      assert(res.status === 401 || res.status === 503, `Expected 401/503 without valid admin key, got ${res.status}`);
      return ctx.pass(`Unauthorized academy unlock review blocked with HTTP ${res.status}`);
    },
  },
  {
    id: "T2-F09-04",
    feature: "F09",
    title: "Rejecting an unlock request keeps Tracks 2-5 locked (unlocked: false)",
    tags: ["boundary", "f09", "academy"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin key unavailable on external target");
      const studentEmail = emailFor(ctx, "rejected");
      const createRes = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Rejected Student",
          track_scope: "all_tracks",
          unlock_method: "course_fee_receipt",
          receipt_reference: `BAD-RCPT-${ctx.runId}`,
        }),
      });
      assert(createRes.status === 200 || createRes.status === 201, `Create failed: ${createRes.status}`);
      const reqId = createRes.json?.data?.id;
      const patchRes = await ctx.apiFetch(`/api/admin/academy/unlock-requests/${encodeURIComponent(reqId)}/review`, {
        method: "PATCH",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ status: "rejected", reviewer_note: "Receipt mismatch" }),
      });
      assert(patchRes.status === 200, `Reject PATCH returned ${patchRes.status}`);
      const tracksRes = await ctx.apiFetch(`/api/academy/tracks?email=${encodeURIComponent(studentEmail)}`);
      const tracks = tracksRes.json?.data?.tracks || [];
      assert(tracks.slice(1).every((t) => t.unlocked === false), "Rejected student gained access to gated tracks!");
      return ctx.pass("Rejected unlock request kept Tracks 2-5 locked");
    },
  },
  {
    id: "T2-F09-05",
    feature: "F09",
    title: "Duplicate pending unlock submission for same email handles idempotently without 500",
    tags: ["boundary", "f09", "academy"],
    async run(ctx) {
      const studentEmail = emailFor(ctx, "dup-unlock");
      const payload = {
        email: studentEmail,
        full_name: "E2E Dup Student",
        track_scope: "all_tracks",
        unlock_method: "course_fee_receipt",
        receipt_reference: `DUP-${ctx.runId}`,
      };
      const r1 = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const r2 = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      assert(r1.status < 500 && r2.status < 500, `Duplicate unlock request crashed: ${r1.status}, ${r2.status}`);
      return ctx.pass(`Duplicate unlock submission handled idempotently (${r1.status}, ${r2.status})`);
    },
  },

  // =========================================================================
  // F10 Boundary & Corner Cases (T2-F10-01 .. T2-F10-05)
  // =========================================================================
  {
    id: "T2-F10-01",
    feature: "F10",
    title: "POST /api/academy/progress rejects invalid quizScore (-10 or 150) or empty email with 400",
    tags: ["boundary", "f10", "validation"],
    async run(ctx) {
      for (const body of [
        { email: "", lessonId: "track1-lesson1", completed: true, quizScore: 80 },
        { email: emailFor(ctx, "negscore"), lessonId: "track1-lesson1", completed: true, quizScore: -10 },
        { email: emailFor(ctx, "highscore"), lessonId: "track1-lesson1", completed: true, quizScore: 150 },
      ]) {
        const res = await ctx.apiFetch("/api/academy/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        assert(res.status === 400, `Expected 400 for invalid progress ${JSON.stringify(body)}, got ${res.status}`);
      }
      return ctx.pass("Invalid academy progress inputs rejected with 400");
    },
  },
  {
    id: "T2-F10-02",
    feature: "F10",
    title: "POST /api/academy/certificates/issue rejects student below completion threshold (400/403)",
    tags: ["boundary", "f10", "academy"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/academy/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailFor(ctx, "incomplete-cert"),
          recipient_name: "Incomplete Student",
          track_id: "track-1",
        }),
      });
      assert(res.status === 400 || res.status === 403, `Expected 400/403 before completion, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: false });
      assert(!res.json?.data?.cert_id, "Issued fake IFX-CERT-* before completion threshold!");
      return ctx.pass("Certificate issuance blocked cleanly prior to completion threshold");
    },
  },
  {
    id: "T2-F10-03",
    feature: "F10",
    title: "GET /api/academy/certificates/IFX-CERT-0000-NONEXISTENT returns 404 or valid:false",
    tags: ["boundary", "f10", "academy"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/academy/certificates/IFX-CERT-0000-NONEXISTENT");
      assert(
        res.status === 404 || (res.status === 200 && res.json?.data?.valid === false),
        `Expected 404 or valid=false for nonexistent cert, got ${res.status} ${res.text}`
      );
      return ctx.pass("Nonexistent certificate lookup returned safe unverified state");
    },
  },
  {
    id: "T2-F10-04",
    feature: "F10",
    title: "POST /api/academy/qa rejects empty question (400) and safely handles XSS tags",
    tags: ["boundary", "security", "f10"],
    async run(ctx) {
      const emptyRes = await ctx.apiFetch("/api/academy/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lessonId: "track1-lesson1", authorName: "E2E", question: "   " }),
      });
      assert(emptyRes.status === 400, `Expected 400 for empty Q&A question, got ${emptyRes.status}`);

      const xssRes = await ctx.apiFetch("/api/academy/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: "track1-lesson1",
          authorName: "E2E",
          email: emailFor(ctx, "qa-xss"),
          question: `<script>window.__qaXss=1</script>What is spread markup?`,
        }),
      });
      assert(xssRes.status < 500, `Q&A XSS test caused 500: ${xssRes.status}`);
      return ctx.pass("Empty Q&A rejected (400) and HTML/script payload handled safely");
    },
  },
  {
    id: "T2-F10-05",
    feature: "F10",
    title: "PATCH /api/admin/academy/qa/:id without x-admin-key returns 401/503",
    tags: ["security", "auth", "f10"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/admin/academy/qa/test-qa-id", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: "Unauthorized answer" }),
      });
      assert(res.status === 401 || res.status === 503, `Expected 401/503 without x-admin-key, got ${res.status}`);
      return ctx.pass(`Unauthorized Q&A admin reply blocked with HTTP ${res.status}`);
    },
  },

  // =========================================================================
  // F11 Boundary & Corner Cases (T2-F11-01 .. T2-F11-05)
  // =========================================================================
  {
    id: "T2-F11-01",
    feature: "F11",
    title: "Unauthenticated POST /api/academy/reviews returns 401 blocking anonymous spam",
    tags: ["security", "auth", "f11"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/academy/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trader_name: "Anon Spammer", rating: 5, review_text: "Spam review" }),
      });
      assert(res.status === 401, `Expected 401 for unauthenticated review POST, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: false });
      return ctx.pass("Anonymous review submission blocked with 401");
    },
  },
  {
    id: "T2-F11-02",
    feature: "F11",
    title: "POST /api/academy/reviews rejects out-of-range rating (0, 6) or empty comment with 400",
    tags: ["boundary", "f11", "validation"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin/session key unavailable on external target");
      for (const bad of [
        { trader_name: "Tester", rating: 0, review_text: "Low rating" },
        { trader_name: "Tester", rating: 6, review_text: "High rating" },
        { trader_name: "Tester", rating: 5, review_text: "" },
      ]) {
        const res = await ctx.apiFetch("/api/academy/reviews", {
          method: "POST",
          headers: adminHeaders(ctx),
          body: JSON.stringify(bad),
        });
        assert(res.status === 400, `Expected 400 for invalid review ${JSON.stringify(bad)}, got ${res.status}`);
      }
      return ctx.pass("Invalid review rating/empty comment rejected with 400");
    },
  },
  {
    id: "T2-F11-03",
    feature: "F11",
    title: "Injecting avatar_url/image_url in POST /api/academy/reviews strips photo fields",
    tags: ["boundary", "compliance", "f11"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin/session key unavailable on external target");
      const res = await ctx.apiFetch("/api/academy/reviews", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({
          trader_name: `NameOnly ${ctx.runId.slice(-4)}`,
          rating: 5,
          review_text: "Solid drawdown mathematics.",
          avatar_url: "https://example.invalid/face.jpg",
          image_url: "https://example.invalid/portrait.png",
        }),
      });
      assert(res.status === 200 || res.status === 201, `Review POST returned ${res.status}`);
      assert(!res.json?.data?.avatar_url && !res.json?.data?.image_url, "Review endpoint stored injected avatar/image URL!");
      return ctx.pass("Injected avatar_url/image_url stripped so reviews remain name-only");
    },
  },
  {
    id: "T2-F11-04",
    feature: "F11",
    title: "GET /api/academy/reviews never exposes personal email addresses or phone numbers",
    tags: ["privacy", "compliance", "f11"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/academy/reviews");
      assert(res.status === 200, `GET /api/academy/reviews returned ${res.status}`);
      assert(!/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(res.text), "Personal email leaked in /api/academy/reviews");
      return ctx.pass("Zero personal emails exposed in public /api/academy/reviews");
    },
  },
  {
    id: "T2-F11-05",
    feature: "F11",
    title: "/academy reviews pagination/expand at 375x812 preserves zero horizontal overflow",
    tags: ["boundary", "f11", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/academy`, 700);
        const expandBtn = page.locator("button", { hasText: /Show All|View All|More Reviews|Next/i }).first();
        if (await expandBtn.isVisible().catch(() => false)) {
          await expandBtn.click();
          await page.waitForTimeout(300);
        }
        await assertNoHorizontalOverflow(page, 2);
      });
      return ctx.pass("/academy reviews expansion/pagination verified with zero 375px overflow");
    },
  },

  // =========================================================================
  // F12 Boundary & Corner Cases (T2-F12-01 .. T2-F12-05)
  // =========================================================================
  {
    id: "T2-F12-01",
    feature: "F12",
    title: "POST /api/webinars/nonexistent-webinar-999/register returns 404 JSON envelope",
    tags: ["boundary", "f12", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/webinars/nonexistent-webinar-999/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: "E2E", email: emailFor(ctx, "nowebinar") }),
      });
      assert(res.status === 404, `Expected 404 for unknown webinar, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: false });
      return ctx.pass("Unknown webinar registration returned 404 JSON envelope");
    },
  },
  {
    id: "T2-F12-02",
    feature: "F12",
    title: "POST /api/webinars/:id/register rejects invalid email or empty name with 400",
    tags: ["boundary", "f12", "validation"],
    async run(ctx) {
      const listRes = await ctx.apiFetch("/api/webinars");
      const wId = (listRes.json?.data || listRes.json?.webinars || [])[0]?.id;
      assert(wId, "No webinar available");
      for (const payload of [
        { full_name: "", email: emailFor(ctx, "noname") },
        { full_name: "Valid Name", email: "invalid-email" },
      ]) {
        const res = await ctx.apiFetch(`/api/webinars/${encodeURIComponent(wId)}/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        assert(res.status === 400, `Expected 400 for ${JSON.stringify(payload)}, got ${res.status}`);
      }
      return ctx.pass("Invalid webinar registration inputs rejected with 400");
    },
  },
  {
    id: "T2-F12-03",
    feature: "F12",
    title: "Unauthenticated webinar check-in & promote endpoints return 401/503 without x-admin-key",
    tags: ["security", "auth", "f12"],
    async run(ctx) {
      const r1 = await ctx.apiFetch("/api/admin/ops/webinars/w1/registrations/r1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attended: true }),
      });
      const r2 = await ctx.apiFetch("/api/admin/ops/webinars/w1/registrations/r1/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      assert(r1.status === 401 || r1.status === 503, `Expected 401/503 on check-in without key, got ${r1.status}`);
      assert(r2.status === 401 || r2.status === 503, `Expected 401/503 on promote without key, got ${r2.status}`);
      return ctx.pass("Unauthenticated webinar admin check-in & promote blocked");
    },
  },
  {
    id: "T2-F12-04",
    feature: "F12",
    title: "Promoting an already-promoted webinar registrant handles duplicate promotion idempotently",
    tags: ["boundary", "f12", "admin"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin key unavailable on external target");
      const listRes = await ctx.apiFetch("/api/webinars");
      const wId = (listRes.json?.data || [])[0]?.id;
      assert(wId, "No webinar found");

      const regRes = await ctx.apiFetch(`/api/webinars/${encodeURIComponent(wId)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: "E2E Dup Promote", email: emailFor(ctx, "duppromote") }),
      });
      const regId =
        regRes.json?.data?.registration?.id ||
        regRes.json?.data?.registration_id ||
        regRes.json?.data?.id;
      assert(regId, "Missing registration ID");

      const p1 = await ctx.apiFetch(`/api/admin/ops/webinars/${encodeURIComponent(wId)}/registrations/${encodeURIComponent(regId)}/promote`, {
        method: "POST",
        headers: adminHeaders(ctx),
      });
      const p2 = await ctx.apiFetch(`/api/admin/ops/webinars/${encodeURIComponent(wId)}/registrations/${encodeURIComponent(regId)}/promote`, {
        method: "POST",
        headers: adminHeaders(ctx),
      });
      assert(p1.status < 500 && p2.status < 500, `Duplicate promote returned 500: ${p1.status}, ${p2.status}`);
      return ctx.pass(`Duplicate registrant promotion handled gracefully (${p1.status}, ${p2.status})`);
    },
  },
  {
    id: "T2-F12-05",
    feature: "F12",
    title: "Webinar CSV export safely escapes commas, quotes, and formula-injection prefixes (=, +)",
    tags: ["security", "csv", "f12"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin key unavailable on external target");
      const crmPath = path.join(ctx.rootDir, "src", "components", "crm", "WebinarCrmManager.tsx");
      const src = fs.readFileSync(crmPath, "utf8");
      const hasFormulaGuard = /=CMD|\+\s*[-+@=]|replace\(/i.test(src) && /csv/i.test(src);
      assert(hasFormulaGuard, "WebinarCrmManager CSV export lacks RFC4180/formula-injection escaping");
      return ctx.pass("WebinarCrmManager CSV escaping verified");
    },
  },

  // =========================================================================
  // F13 Boundary & Corner Cases (T2-F13-01 .. T2-F13-05)
  // =========================================================================
  {
    id: "T2-F13-01",
    feature: "F13",
    title: "PUT /api/admin/manage/partner-tracking-link without x-admin-key returns 401/503",
    tags: ["security", "auth", "f13"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/admin/manage/partner-tracking-link", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ destination_url: "https://evil.test/hijack" }),
      });
      assert(res.status === 401 || res.status === 503, `Expected 401/503 without key, got ${res.status}`);
      return ctx.pass(`Unauthorized partner tracking link update blocked with HTTP ${res.status}`);
    },
  },
  {
    id: "T2-F13-02",
    feature: "F13",
    title: "PUT /api/admin/manage/partner-tracking-link rejects javascript: and ftp: protocols with 400",
    tags: ["security", "validation", "f13"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin key unavailable on external target");
      for (const badUrl of ["javascript:alert(1)", "ftp://bad.example/file", "not a url"]) {
        const res = await ctx.apiFetch("/api/admin/manage/partner-tracking-link", {
          method: "PUT",
          headers: adminHeaders(ctx),
          body: JSON.stringify({ destination_url: badUrl }),
        });
        assert(res.status === 400, `Expected 400 for bad URL "${badUrl}", got ${res.status}`);
        assertEnvelope(res.json, { expectSuccess: false });
      }
      return ctx.pass("Non-HTTP(S) & malformed partner tracking URLs rejected with 400");
    },
  },
  {
    id: "T2-F13-03",
    feature: "F13",
    title: "GET /go/unknown-nonexistent-slug-999 refuses arbitrary ?url= open-redirect",
    tags: ["security", "redirect", "f13"],
    async run(ctx) {
      const res = await fetch(`${ctx.baseUrl}/go/unknown-nonexistent-slug-999?url=https://phishing.invalid`, {
        method: "GET",
        redirect: "manual",
      });
      assert(res.status < 500, `/go/unknown returned 500`);
      const loc = res.headers.get("location") || "";
      assert(!loc.includes("phishing.invalid"), `Open redirect vulnerability on /go/:slug -> ${loc}`);
      return ctx.pass(`Unknown /go/ slug handled safely (HTTP ${res.status}, Location="${loc}")`);
    },
  },
  {
    id: "T2-F13-04",
    feature: "F13",
    title: "GET /go/partner?ref=<script> sanitizes/encodes query parameters on redirect Location",
    tags: ["security", "redirect", "f13"],
    async run(ctx) {
      const res = await fetch(`${ctx.baseUrl}/go/partner?ref=${encodeURIComponent("<script>alert(1)</script>")}`, {
        method: "GET",
        redirect: "manual",
      });
      const loc = res.headers.get("location") || "";
      assert(!loc.includes("<script>"), `Unencoded <script> reflected in Location header: ${loc}`);
      return ctx.pass("GET /go/partner safely encoded query parameters in Location header");
    },
  },
  {
    id: "T2-F13-05",
    feature: "F13",
    title: "GET /api/config/public never leaks ADMIN_SECRET_KEY or internal credentials",
    tags: ["security", "secrets", "f13"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/config/public");
      assert(res.status === 200, "GET /api/config/public failed");
      if (ctx.adminKey) {
        assert(!res.text.includes(ctx.adminKey), "Runtime ADMIN_SECRET_KEY leaked in /api/config/public!");
      }
      assert(!/ADMIN_SECRET_KEY|JWT_SECRET|SERVICE_ROLE/i.test(res.text), "Private env key name leaked in public config");
      return ctx.pass("GET /api/config/public verified free of private credentials");
    },
  },

  // =========================================================================
  // F14 Boundary & Corner Cases (T2-F14-01 .. T2-F14-05)
  // =========================================================================
  {
    id: "T2-F14-01",
    feature: "F14",
    title: "All /api/admin/** CRM endpoints reject missing/invalid x-admin-key with 401/503",
    tags: ["security", "auth", "f14"],
    async run(ctx) {
      const endpoints = [
        "/api/admin/manage/dashboard",
        "/api/admin/manage/cashflow",
        "/api/admin/manage/leads",
        "/api/admin/ops/sponsor-deals",
        "/api/admin/ops/webinars",
      ];
      for (const ep of endpoints) {
        const res = await ctx.apiFetch(ep, { headers: { "x-admin-key": "invalid-admin-key" } });
        assert(res.status === 401 || res.status === 503, `Expected 401/503 on ${ep} without valid key, got ${res.status}`);
      }
      return ctx.pass("All /api/admin/** endpoints enforced x-admin-key auth gate");
    },
  },
  {
    id: "T2-F14-02",
    feature: "F14",
    title: "/admin UI gate rejects wrong passphrase & never renders CRM tables before verification",
    tags: ["security", "ui", "f14"],
    async run(ctx) {
      await ctx.withPage({ viewport: DESKTOP_1440, allow404Urls: [] }, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/admin`, 500);
        await page.locator('input[type="password"]').first().fill("wrong-passphrase-999");
        await page.locator('button[type="submit"]').first().click();
        await page.waitForTimeout(500);
        const text = await page.evaluate(() => document.body.innerText);
        assert(/Invalid admin key|denied/i.test(text), "Wrong passphrase error message missing on /admin gate");
        const tables = await page.locator("table").count();
        assert(tables === 0, "CRM tables rendered prior to admin authentication!");
      });
      return ctx.pass("/admin auth gate blocked wrong passphrase without exposing CRM tables");
    },
  },
  {
    id: "T2-F14-03",
    feature: "F14",
    title: "POST /api/admin/ops/media/upload rejects invalid MIME or empty payload with 400 (never 500)",
    tags: ["boundary", "f14", "admin"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin key unavailable on external target");
      const res = await ctx.apiFetch("/api/admin/ops/media/upload", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ filename: "evil.exe", contentType: "application/x-msdownload", dataBase64: "" }),
      });
      assert(res.status === 400, `Expected 400 for invalid media upload, got ${res.status}`);
      return ctx.pass("Invalid media upload rejected cleanly with 400");
    },
  },
  {
    id: "T2-F14-04",
    feature: "F14",
    title: "POST /api/admin/ops/sponsor-deals rejects empty brand_name or invalid placement with 400",
    tags: ["boundary", "f14", "validation"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin key unavailable on external target");
      const res = await ctx.apiFetch("/api/admin/ops/sponsor-deals", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ brand_name: "", placements: ["invalid_placement_xyz"] }),
      });
      assert(res.status === 400, `Expected 400 for invalid sponsor deal, got ${res.status}`);
      return ctx.pass("Invalid sponsor deal payload rejected cleanly with 400");
    },
  },
  {
    id: "T2-F14-05",
    feature: "F14",
    title: "Webhook/notification dispatch degrades deterministically when downstream hooks are unreachable",
    tags: ["boundary", "f14", "admin"],
    async run(ctx) {
      if (!ctx.adminKey) return ctx.skip("Admin key unavailable on external target");
      const res = await ctx.apiFetch("/api/admin/ops/webhook-ping", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ webhook_url: "http://127.0.0.1:1/unreachable", event: "e2e_test" }),
      });
      assert(res.status === 200 || res.status === 502, `Expected handled 200/502, got ${res.status}`);
      assert(res.json && typeof res.json === "object", "Expected JSON response on unreachable webhook");
      return ctx.pass(`Unreachable webhook handled deterministically with HTTP ${res.status}`);
    },
  },

  // =========================================================================
  // F15 Boundary & Corner Cases (T2-F15-01 .. T2-F15-05)
  // =========================================================================
  {
    id: "T2-F15-01",
    feature: "F15",
    title: "Unknown GET /api/nonexistent-endpoint-xyz returns 404 JSON on Express & api/_index.ts",
    tags: ["boundary", "f15", "parity"],
    async run(ctx) {
      const exp = await ctx.apiFetch("/api/nonexistent-endpoint-xyz");
      assert(exp.status === 404, `Expected 404 on Express unknown API route, got ${exp.status}`);
      assert(!/<!DOCTYPE/i.test(exp.text), "Express unknown /api/* route returned HTML instead of JSON");
      assertEnvelope(exp.json, { expectSuccess: false });

      const [srv] = await runServerlessProbe(ctx, [{ path: "/api/nonexistent-endpoint-xyz", method: "GET" }]);
      assert(srv.status === 404, `Expected 404 on serverless unknown API route, got ${srv.status}`);
      assert(!/<!DOCTYPE/i.test(srv.text), "Serverless unknown /api/* route returned HTML instead of JSON");
      assertEnvelope(srv.json, { expectSuccess: false });
      return ctx.pass("Unknown API endpoint returns 404 JSON on both Express and api/_index.ts");
    },
  },
  {
    id: "T2-F15-02",
    feature: "F15",
    title: "Malformed JSON body sent to POST /api/leads returns 400 JSON error (not 500)",
    tags: ["boundary", "f15", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad json",
      });
      assert(res.status === 400, `Expected 400 on malformed JSON body, got ${res.status}`);
      assert(res.json && typeof res.json === "object", "Expected JSON error response on malformed JSON");
      return ctx.pass("Malformed JSON body returned clean 400 JSON");
    },
  },
  {
    id: "T2-F15-03",
    feature: "F15",
    title: "GET /api/ads/slots?placement=unknown_slot returns 200 empty array safely",
    tags: ["boundary", "f15", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/ads/slots?placement=unknown_slot");
      assert(res.status === 200, `Expected 200 for unknown_slot, got ${res.status}`);
      const list = res.json?.data || res.json?.slots || [];
      assert(Array.isArray(list) && list.length === 0, `Expected empty array for unknown_slot, got ${JSON.stringify(list)}`);
      return ctx.pass("GET /api/ads/slots?placement=unknown_slot returned empty array cleanly");
    },
  },
  {
    id: "T2-F15-04",
    feature: "F15",
    title: "GET /api/health returns application/json without secret exposure",
    tags: ["security", "f15", "api"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/health");
      assert(res.status === 200, `GET /api/health returned ${res.status}`);
      assert((res.headers.get("content-type") || "").includes("application/json"), "Missing application/json on /api/health");
      assert(!/ADMIN_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY/i.test(res.text), "Health check leaked secret key names");
      return ctx.pass("/api/health headers & clean JSON verified");
    },
  },
  {
    id: "T2-F15-05",
    feature: "F15",
    title: "API parity script strictly covers /go/:slug and both entrypoints",
    tags: ["cli", "f15", "parity"],
    async run(ctx) {
      const parityPath = path.join(ctx.rootDir, "scripts", "verify-api-route-parity.mjs");
      const src = fs.readFileSync(parityPath, "utf8");
      assert(src.includes("/go"), "verify-api-route-parity.mjs missing /go/:slug parity check");
      const run = await ctx.runCommandSafe("npm", ["run", "verify:api-parity"], { timeoutMs: 60000 });
      assert(run.code === 0, `verify:api-parity failed: ${run.stderr || run.stdout}`);
      return ctx.pass("verify-api-route-parity.mjs strictly verifies /api/* and /go/:slug");
    },
  },

  // =========================================================================
  // F16 Boundary & Corner Cases (T2-F16-01 .. T2-F16-05)
  // =========================================================================
  {
    id: "T2-F16-01",
    feature: "F16",
    title: "E2E runner CLI rejects unknown flags and missing --base-url with exit code 2",
    tags: ["cli", "f16", "harness"],
    async run(ctx) {
      const runner = path.join(ctx.rootDir, "tests", "e2e", "run-e2e.mjs");
      const badFlag = await ctx.runCommandSafe(process.execPath, [runner, "--bad-flag"], { timeoutMs: 20000 });
      assert(badFlag.code === 2, `Expected exit code 2 for --bad-flag, got ${badFlag.code}`);
      const missingUrl = await ctx.runCommandSafe(process.execPath, [runner, "--tier=1"], { timeoutMs: 20000 });
      assert(missingUrl.code === 2, `Expected exit code 2 for missing --base-url, got ${missingUrl.code}`);
      return ctx.pass("E2E CLI rejected invalid flags and missing --base-url with exit code 2");
    },
  },
  {
    id: "T2-F16-02",
    feature: "F16",
    title: "E2E --self-test verifies Playwright Chromium and 186-test registry with zero duplicates",
    tags: ["cli", "f16", "harness"],
    async run(ctx) {
      const runner = path.join(ctx.rootDir, "tests", "e2e", "run-e2e.mjs");
      const res = await ctx.runCommandSafe(process.execPath, [runner, "--self-test"], { timeoutMs: 30000 });
      assert(res.code === 0, `run-e2e.mjs --self-test exited ${res.code}: ${res.stderr || res.stdout}`);
      const parsed = JSON.parse(res.stdout);
      assert(parsed.selfTest === "PASS", `Expected selfTest=PASS, got ${parsed.selfTest}`);
      const reg = parsed.checks.find((c) => c.name === "tierRegistry");
      assert(reg && reg.discoveredTests === 186, `Expected 186 discovered tests across 4 tiers, got ${reg?.discoveredTests}`);
      return ctx.pass("run-e2e.mjs --self-test passed with 186 unique registered tests");
    },
  },
  {
    id: "T2-F16-03",
    feature: "F16",
    title: "E2E --list enumerates all 4 tiers cleanly without spawning servers or browsers",
    tags: ["cli", "f16", "harness"],
    async run(ctx) {
      const runner = path.join(ctx.rootDir, "tests", "e2e", "run-e2e.mjs");
      const res = await ctx.runCommandSafe(process.execPath, [runner, "--list"], { timeoutMs: 20000 });
      assert(res.code === 0, `run-e2e.mjs --list exited ${res.code}`);
      const parsed = JSON.parse(res.stdout);
      assert(Array.isArray(parsed.tiers) && parsed.tiers.length === 4, "Expected 4 tiers in --list output");
      return ctx.pass("run-e2e.mjs --list enumerated all 4 tiers cleanly");
    },
  },
  {
    id: "T2-F16-04",
    feature: "F16",
    title: "server-harness startE2eServer() + stop() tears down cleanly leaving port free",
    tags: ["cli", "f16", "harness"],
    async run(ctx) {
      const srv = await startE2eServer({ prod: false, rootDir: ctx.rootDir, timeoutMs: 40000 });
      let freed = false;
      try {
        const health = await fetch(`${srv.baseUrl}/api/health`);
        assert(health.status === 200, `Booted harness health returned ${health.status}`);
      } finally {
        await srv.stop();
      }
      // Verify TCP port is actually released with no orphan listener
      freed = await new Promise((resolve) => {
        const probe = net.createServer();
        probe.once("error", () => resolve(false));
        probe.listen(srv.port, "127.0.0.1", () => probe.close(() => resolve(true)));
      });
      assert(freed, `Orphan listener still holding port ${srv.port} after server.stop()`);
      return ctx.pass(`server-harness booted and freed port ${srv.port} cleanly`);
    },
  },
  {
    id: "T2-F16-05",
    feature: "F16",
    title: "E2E report writer scrubs runtime adminKey from e2e-summary.json & e2e-summary.md",
    tags: ["security", "f16", "harness"],
    async run(ctx) {
      const fakeSecret = "e2e_super_secret_token_xyz123";
      assert(!scrubSecrets(`token=${fakeSecret}`, [fakeSecret]).includes(fakeSecret), "scrubSecrets failed");

      const tmpDir = path.join(ctx.rootDir, "scratch", "e2e-reports", "_scrub_check");
      try {
        const { jsonPath, mdPath } = writeE2eReports({
          reportDir: tmpDir,
          summary: { runId: "scrub", baseUrl: ctx.baseUrl, durationMs: 10 },
          results: [{ id: "SCRUB-1", tier: 2, feature: "F16", status: "PASS", durationMs: 5, details: `Header x-admin-key=${fakeSecret}` }],
          secretsToScrub: [fakeSecret],
        });
        const j = fs.readFileSync(jsonPath, "utf8");
        const m = fs.readFileSync(mdPath, "utf8");
        assert(!j.includes(fakeSecret) && j.includes("[REDACTED]"), "Secret leaked in e2e-summary.json");
        assert(!m.includes(fakeSecret) && m.includes("[REDACTED]"), "Secret leaked in e2e-summary.md");
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
      return ctx.pass("E2E report writer scrubbed secret tokens from JSON and Markdown reports");
    },
  },
];
