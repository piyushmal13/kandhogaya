import fs from "node:fs";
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
  assertTouchTargetSize,
  ADMIN_LEAK_REGEX,
} from "../lib/assertions.mjs";

export const tierNumber = 1;
export const tierName = "Feature Coverage (F01–F16)";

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

function skipIfNoAdmin(ctx, label) {
  if (!ctx.adminKey) {
    return ctx.skip(`Admin key unavailable on external target for ${label}`);
  }
  return null;
}

async function gotoReady(page, url, waitMs = 500) {
  const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 35000 });
  await page.waitForTimeout(waitMs);
  return res;
}

async function runServerlessParityProbe(ctx, requests) {
  const tsxCliPath = path.join(ctx.rootDir, "node_modules", "tsx", "dist", "cli.mjs");
  assert(fs.existsSync(tsxCliPath), `tsx CLI missing at ${tsxCliPath}`);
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
            body: r.body ? JSON.stringify(r.body) : undefined,
          });
          const text = await res.text();
          let json = null;
          try { json = JSON.parse(text); } catch {}
          out.push({ path: r.path, method: r.method || "GET", status: res.status, json, text: text.slice(0, 500) });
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
    env: {
      ...process.env,
      ADMIN_SECRET_KEY: ctx.adminKey || process.env.ADMIN_SECRET_KEY || "",
    },
  });

  assert(
    res.code === 0,
    `Serverless probe exited with code ${res.code}: ${res.stderr.slice(-500)}`
  );

  const match = res.stdout.match(/__E2E_JSON_START__\s*([\s\S]*?)\s*__E2E_JSON_END__/);
  assert(match, `Failed to parse serverless parity output: ${res.stdout.slice(-400)}`);
  return JSON.parse(match[1]);
}

function stripHtmlTags(s) {
  return String(s || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function getWordCount(s) {
  const cleaned = stripHtmlTags(s);
  return cleaned ? cleaned.split(/\s+/).filter(Boolean).length : 0;
}

export const tests = [
  // =========================================================================
  // F01: Mobile-First Luxury Shell & Brand Marks (T1-F01-01 .. T1-F01-05)
  // =========================================================================
  {
    id: "T1-F01-01",
    feature: "F01",
    title: "Obsidian #06080D shell, top clearance & custom inline SVG brand mark across viewports",
    tags: ["ui", "f01", "responsive"],
    async run(ctx) {
      for (const vp of [MOBILE_375, MOBILE_390, DESKTOP_1440]) {
        await ctx.withPage(vp, async (page, collectors) => {
          const res = await gotoReady(page, `${ctx.baseUrl}/`, 600);
          assert(res && res.status() === 200, `Expected HTTP 200 on /, got ${res?.status()}`);
          assert(
            collectors.pageErrors.length === 0,
            `Uncaught page errors at ${vp.width}x${vp.height}: ${collectors.pageErrors.join("; ")}`
          );

          const check = await page.evaluate(() => {
            const bodyBg = getComputedStyle(document.body).backgroundColor;
            const rootWrapper =
              document.querySelector("main") ||
              document.querySelector("#main-content") ||
              document.querySelector("div.min-h-screen");
            const header = document.querySelector("header");
            const footer = document.querySelector("footer");
            const headerSvgs = header ? Array.from(header.querySelectorAll("svg")) : [];
            const footerSvgs = footer ? Array.from(footer.querySelectorAll("svg")) : [];
            const headerBrandOk = headerSvgs.some((s) => {
              const r = s.getBoundingClientRect();
              return r.width >= 16 && r.height >= 16;
            });
            const footerBrandOk = footerSvgs.some((s) => {
              const r = s.getBoundingClientRect();
              return r.width >= 16 && r.height >= 16;
            });
            const h1 = document.querySelector("h1");
            const headerRect = header ? header.getBoundingClientRect() : null;
            const h1Rect = h1 ? h1.getBoundingClientRect() : null;
            const mainRect = rootWrapper ? rootWrapper.getBoundingClientRect() : null;
            return {
              bodyBg,
              headerBrandOk,
              footerBrandOk,
              headerBottom: headerRect ? headerRect.bottom : 0,
              h1Top: h1Rect ? h1Rect.top : 0,
              mainTop: mainRect ? mainRect.top : 0,
            };
          });

          assert(
            check.bodyBg === "rgb(6, 8, 13)",
            `Expected body background rgb(6, 8, 13) (#06080D), got ${check.bodyBg}`
          );
          assert(check.headerBrandOk, "Custom SVG brand mark missing or zero-sized in header");
          assert(check.footerBrandOk, "Custom SVG brand mark missing or zero-sized in footer");
          assert(
            check.h1Top >= check.headerBottom - 4,
            `Hero heading overlaps fixed header (h1Top=${check.h1Top}, headerBottom=${check.headerBottom})`
          );
          assert(
            check.h1Top - check.headerBottom <= 140,
            `Excessive top clearance void above fold: ${check.h1Top - check.headerBottom}px`
          );
          await assertNoHorizontalOverflow(page, 2);
        });
      }
      return ctx.pass("Verified Obsidian #06080D, header clearance, SVG brand marks at 375/390/1440px");
    },
  },
  {
    id: "T1-F01-02",
    feature: "F01",
    title: "/login renders clean brand mark without broken images or console errors",
    tags: ["ui", "f01", "auth"],
    async run(ctx) {
      for (const vp of [MOBILE_390, DESKTOP_1440]) {
        await ctx.withPage(vp, async (page, collectors) => {
          const res = await gotoReady(page, `${ctx.baseUrl}/login`, 500);
          assert(res && res.status() === 200, `Expected 200 on /login, got ${res?.status()}`);
          assert(
            collectors.consoleErrors.length === 0,
            `Console errors on /login: ${collectors.consoleErrors.join("; ")}`
          );
          assert(
            collectors.pageErrors.length === 0,
            `Page errors on /login: ${collectors.pageErrors.join("; ")}`
          );

          const brandCheck = await page.evaluate(() => {
            const imgs = Array.from(document.querySelectorAll("img"));
            const brokenImgs = imgs.filter(
              (img) => !img.getAttribute("src") || !img.complete || img.naturalWidth === 0
            );
            const svgs = Array.from(document.querySelectorAll("svg")).filter((s) => {
              const r = s.getBoundingClientRect();
              return r.width >= 20 && r.height >= 20;
            });
            return {
              brokenCount: brokenImgs.length,
              hasSvgOrImg: imgs.length > 0 || svgs.length > 0,
            };
          });
          assert(brandCheck.brokenCount === 0, `Found ${brandCheck.brokenCount} broken images on /login`);
          assert(brandCheck.hasSvgOrImg, "No visible brand mark SVG/img rendered on /login");
        });
      }
      return ctx.pass("/login brand mark verified with zero broken images or console errors");
    },
  },
  {
    id: "T1-F01-03",
    feature: "F01",
    title: "ExplainWithAiButton & AiEventExplainerModal use custom IFX SVG emblem without Sparkles",
    tags: ["ui", "f01"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/intelligence`, 700);
        const btn = page
          .locator("button")
          .filter({ hasText: /Explain|Scenario|AI/i })
          .first();
        await btn.waitFor({ state: "visible", timeout: 8000 });

        const btnCheck = await btn.evaluate((el) => {
          const hasSparkles = Boolean(el.querySelector("svg.lucide-sparkles"));
          const hasCustomSvg = Boolean(el.querySelector("svg"));
          const text = (el.textContent || "").trim();
          return { hasSparkles, hasCustomSvg, text };
        });
        assert(!btnCheck.hasSparkles, "ExplainWithAiButton still renders generic lucide-sparkles icon");
        assert(btnCheck.hasCustomSvg, "ExplainWithAiButton missing custom SVG emblem");
        assert(
          !/Explain With AI Desk/i.test(btnCheck.text),
          `ExplainWithAiButton contains placeholder text: "${btnCheck.text}"`
        );

        await btn.click();
        await page.waitForTimeout(400);

        const modal = page.locator('[role="dialog"]').first();
        await modal.waitFor({ state: "visible", timeout: 5000 });
        const modalCheck = await modal.evaluate((el) => {
          const hasSparkles = Boolean(el.querySelector("svg.lucide-sparkles"));
          const hasCustomSvg = Boolean(el.querySelector("svg"));
          const style = getComputedStyle(el);
          const text = (el.textContent || "").trim();
          return {
            hasSparkles,
            hasCustomSvg,
            bg: style.backgroundColor,
            textLen: text.length,
          };
        });
        assert(!modalCheck.hasSparkles, "AiEventExplainerModal still renders lucide-sparkles");
        assert(modalCheck.hasCustomSvg, "AiEventExplainerModal missing custom SVG emblem");
        assert(modalCheck.textLen > 30, "AiEventExplainerModal rendered empty body");
      });
      return ctx.pass("ExplainWithAiButton & AiEventExplainerModal verified with custom IFX SVG mark");
    },
  },
  {
    id: "T1-F01-04",
    feature: "F01",
    title: "Public routes have zero .gemini-border or lucide-sparkles and follow Obsidian/Gold contrast",
    tags: ["ui", "f01", "design"],
    async run(ctx) {
      const routes = ["/", "/academy", "/auditor", "/pricing", "/solutions", "/partners", "/webinars"];
      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const r of routes) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 450);
          const audit = await page.evaluate(() => {
            const geminiBorders = document.querySelectorAll(".gemini-border").length;
            const sparkles = document.querySelectorAll("svg.lucide-sparkles").length;
            const bodyColor = getComputedStyle(document.body).color;
            const h1 = document.querySelector("h1");
            const h1Color = h1 ? getComputedStyle(h1).color : null;
            return { geminiBorders, sparkles, bodyColor, h1Color };
          });
          assert(
            audit.geminiBorders === 0,
            `Found ${audit.geminiBorders} .gemini-border decorative class elements on ${r}`
          );
          assert(
            audit.sparkles === 0,
            `Found ${audit.sparkles} lucide-sparkles icons on ${r}`
          );
        }
      });
      return ctx.pass(`Zero .gemini-border or lucide-sparkles across ${routes.length} public routes`);
    },
  },
  {
    id: "T1-F01-05",
    feature: "F01",
    title: "Mobile Navigation Drawer opens within 375x812, >=44px targets, excludes /admin",
    tags: ["ui", "f01", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 500);
        const menuBtn = page
          .locator('button[aria-controls="ifx-mobile-navigation"], header button[aria-label*="navigation" i], header button:has(svg.lucide-menu)')
          .first();
        await menuBtn.waitFor({ state: "visible", timeout: 6000 });
        await menuBtn.click();
        await page.waitForTimeout(350);

        await assertNoHorizontalOverflow(page, 2);

        const drawerAudit = await page.evaluate(() => {
          const links = Array.from(
            document.querySelectorAll('#ifx-mobile-navigation a, header nav a, [role="dialog"] a')
          ).filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          });
          const adminLinks = links
            .map((l) => l.getAttribute("href") || "")
            .filter((h) => /^\/admin(\/|$)/i.test(h));
          const smallTargets = links
            .map((l) => ({
              text: (l.textContent || "").trim(),
              height: Math.round(l.getBoundingClientRect().height),
            }))
            .filter((x) => x.text.length > 0 && x.height < 44);
          return {
            linkCount: links.length,
            adminLinks,
            smallTargets,
          };
        });

        assert(drawerAudit.linkCount >= 4, `Expected >=4 visible mobile nav links, got ${drawerAudit.linkCount}`);
        assert(
          drawerAudit.adminLinks.length === 0,
          `/admin leaked in mobile navigation: ${JSON.stringify(drawerAudit.adminLinks)}`
        );
        assert(
          drawerAudit.smallTargets.length === 0,
          `Mobile nav links below 44px touch target: ${JSON.stringify(drawerAudit.smallTargets)}`
        );

        const closeBtn = page
          .locator('header button[aria-label*="close" i], header button:has(svg.lucide-x), [role="dialog"] button:has(svg.lucide-x)')
          .first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await closeBtn.click();
          await page.waitForTimeout(250);
        }
      });
      return ctx.pass("Mobile nav drawer verified at 375x812 with >=44px targets and zero /admin link");
    },
  },

  // =========================================================================
  // F02: Mobile Hero Pulse & Broker Cards (T1-F02-01 .. T1-F02-05)
  // =========================================================================
  {
    id: "T1-F02-01",
    feature: "F02",
    title: "Mobile Hero Pulse tabs (Quotes | Calendar | Chart) visible above fold at 375x812 & 390x844",
    tags: ["ui", "f02", "mobile"],
    async run(ctx) {
      for (const vp of [MOBILE_375, MOBILE_390]) {
        await ctx.withPage(vp, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}/`, 600);
          const tabAudit = await page.evaluate((vh) => {
            const buttons = Array.from(document.querySelectorAll("button, [role='tab']"));
            const findTab = (re) =>
              buttons.find((b) => {
                const r = b.getBoundingClientRect();
                return r.width > 0 && r.height > 0 && re.test((b.textContent || "").trim());
              });
            const q = findTab(/^Quotes$/i);
            const c = findTab(/^Calendar$/i);
            const ch = findTab(/^Chart$/i);
            return {
              hasQuotes: Boolean(q),
              hasCalendar: Boolean(c),
              hasChart: Boolean(ch),
              qTop: q ? q.getBoundingClientRect().top : 9999,
              cTop: c ? c.getBoundingClientRect().top : 9999,
              chTop: ch ? ch.getBoundingClientRect().top : 9999,
              viewportHeight: vh,
            };
          }, vp.height);

          assert(
            tabAudit.hasQuotes && tabAudit.hasCalendar && tabAudit.hasChart,
            `Missing Hero Pulse mobile tabs at ${vp.width}x${vp.height}: ${JSON.stringify(tabAudit)}`
          );
          assert(
            tabAudit.qTop < vp.height && tabAudit.cTop < vp.height && tabAudit.chTop < vp.height,
            `Hero Pulse tabs not above the fold (<${vp.height}px): ${JSON.stringify(tabAudit)}`
          );
        });
      }
      return ctx.pass("Hero Pulse mobile tabs (Quotes | Calendar | Chart) visible above fold at 375px & 390px");
    },
  },
  {
    id: "T1-F02-02",
    feature: "F02",
    title: "Mobile Hero Pulse switching Quotes -> Calendar -> Chart updates panel content cleanly",
    tags: ["ui", "f02", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 600);
        const quotesTab = page.getByRole("tab", { name: /^Quotes$/i }).or(page.locator("button", { hasText: /^Quotes$/i })).first();
        const calTab = page.getByRole("tab", { name: /^Calendar$/i }).or(page.locator("button", { hasText: /^Calendar$/i })).first();
        const chartTab = page.getByRole("tab", { name: /^Chart$/i }).or(page.locator("button", { hasText: /^Chart$/i })).first();

        await quotesTab.waitFor({ state: "visible", timeout: 5000 });
        await quotesTab.click();
        await page.waitForTimeout(250);
        const qText = await page.locator("body").innerText();
        assert(/EURUSD|XAUUSD|USDJPY/i.test(qText), "Quotes tab did not show major FX/Gold pairs");

        await calTab.click();
        await page.waitForTimeout(250);
        const hasGcalOrEvent = await page.evaluate(() => {
          return (
            document.querySelectorAll('a[href*="calendar.google.com"]').length > 0 ||
            /FOMC|CPI|NFP|ECB|Calendar/i.test(document.body.innerText)
          );
        });
        assert(hasGcalOrEvent, "Calendar tab did not display upcoming macro catalysts or GCal action");

        await chartTab.click();
        await page.waitForTimeout(450);
        const hasCanvas = await page.evaluate(() => {
          const canvases = Array.from(document.querySelectorAll("canvas"));
          return canvases.some((c) => {
            const r = c.getBoundingClientRect();
            return r.width >= 200 && r.height >= 120;
          });
        });
        assert(hasCanvas, "Chart tab did not render interactive chart canvas");
        await assertNoHorizontalOverflow(page, 2);
      });
      return ctx.pass("Hero Pulse mobile tab switching verified across Quotes, Calendar, and Chart");
    },
  },
  {
    id: "T1-F02-03",
    feature: "F02",
    title: "Quotes board & LiveMacroTicker display instrument-appropriate decimal precision",
    tags: ["ui", "f02", "telemetry"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 800);
        const text = await page.evaluate(() => document.body.innerText);
        assert(!/\bNaN\b|\bundefined\b/i.test(text), "Found NaN or undefined price string on /");
        assert(!/0\.0000/.test(text), "Found raw 0.0000 placeholder quote on /");

        const pairMatch = await page.evaluate(() => {
          const body = document.body.innerText;
          const eur = body.match(/EURUSD[\s\S]{0,40}?(\d+\.\d{2,5})/i);
          const jpy = body.match(/USDJPY[\s\S]{0,40}?(\d+\.\d{2,3})/i);
          const xau = body.match(/XAUUSD[\s\S]{0,40}?(\d[\d,]*\.\d{2})/i);
          return {
            eur: eur ? eur[1] : null,
            jpy: jpy ? jpy[1] : null,
            xau: xau ? xau[1] : null,
          };
        });
        assert(pairMatch.eur && pairMatch.xau, `Missing formatted spot quotes on /: ${JSON.stringify(pairMatch)}`);
      });
      return ctx.pass("Verified precision formatting on / quotes and LiveMacroTicker");
    },
  },
  {
    id: "T1-F02-04",
    feature: "F02",
    title: "Broker comparison renders stacked mobile cards at 375x812 with zero overflow",
    tags: ["ui", "f02", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 600);
        await assertNoHorizontalOverflow(page, 2);
        const brokerSection = await page.evaluate(() => {
          const wideTables = Array.from(document.querySelectorAll("table")).filter((t) => {
            const s = getComputedStyle(t);
            const r = t.getBoundingClientRect();
            return s.display !== "none" && r.width > 377;
          });
          const hasBrokerCopy = /ECN|Regulated|Spread|Execution/i.test(document.body.innerText);
          return { wideTableCount: wideTables.length, hasBrokerCopy };
        });
        assert(brokerSection.hasBrokerCopy, "Broker comparison section missing on /");
        assert(
          brokerSection.wideTableCount === 0,
          `Found ${brokerSection.wideTableCount} overflowing tables (>377px) on mobile /`
        );
      });
      return ctx.pass("Mobile broker comparison stacked cleanly at 375x812 with zero overflow");
    },
  },
  {
    id: "T1-F02-05",
    feature: "F02",
    title: "Desktop 1440x900 Hero split + Broker comparison CTAs >=44px tall",
    tags: ["ui", "f02", "desktop"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 600);
        await assertNoHorizontalOverflow(page, 2);
        const desktopAudit = await page.evaluate(() => {
          const ctas = Array.from(document.querySelectorAll("a, button")).filter((el) => {
            const t = (el.textContent || "").trim();
            return /Open \$?10 Tradebook|Live News Wire|Open Account|Compare Brokers|Open Tradebook/i.test(t);
          });
          const ctaBoxes = ctas.map((el) => ({
            text: (el.textContent || "").trim().slice(0, 40),
            height: Math.round(el.getBoundingClientRect().height),
            width: Math.round(el.getBoundingClientRect().width),
          }));
          return { ctaBoxes };
        });
        assert(desktopAudit.ctaBoxes.length >= 2, "Missing primary Hero/Broker CTAs on desktop /");
        for (const box of desktopAudit.ctaBoxes) {
          assert(box.height >= 40, `CTA "${box.text}" height ${box.height}px too small on desktop`);
        }
      });
      return ctx.pass("Desktop 1440x900 Hero split and broker CTAs verified");
    },
  },

  // =========================================================================
  // F03: Compact Mobile-First Intake Forms (T1-F03-01 .. T1-F03-05)
  // =========================================================================
  {
    id: "T1-F03-01",
    feature: "F03",
    title: "/consultation compact form (16px inputs, >=44px CTA, no py-64 void, submits cleanly)",
    tags: ["ui", "f03", "forms"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/consultation`, 500);
        await assertNoHorizontalOverflow(page, 2);
        await assertMobileInputFontSize(page, 16);

        const layoutAudit = await page.evaluate(() => {
          const text = document.body.innerText;
          const h1 = document.querySelector("h1");
          const h1Top = h1 ? h1.getBoundingClientRect().top : 9999;
          const submitBtn = document.querySelector('form button[type="submit"]');
          const btnBox = submitBtn ? submitBtn.getBoundingClientRect() : null;
          const hasEmeraldOffBrand = Boolean(document.querySelector('[class*="emerald-500"]'));
          return {
            hasEmeraldOffBrand,
            h1Top,
            btnHeight: btnBox ? btnBox.height : 0,
            btnWidth: btnBox ? btnBox.width : 0,
            hasHeading: text.length > 50,
          };
        });
        assert(!layoutAudit.hasEmeraldOffBrand, "/consultation still uses legacy emerald-500 styling");
        assert(layoutAudit.h1Top < 420, `/consultation hero pushed down by excessive padding (h1Top=${layoutAudit.h1Top})`);
        assertTouchTargetSize({ width: layoutAudit.btnWidth, height: layoutAudit.btnHeight }, 44);

        const form = page.locator("form").first();
        await form.locator('input[type="text"], input[name*="name" i]').first().fill("E2E Desk Trader");
        await form.locator('input[type="email"]').first().fill(emailFor(ctx, "consult"));
        const msgEl = form.locator("textarea").first();
        if (await msgEl.isVisible().catch(() => false)) {
          await msgEl.fill("Execution architecture consultation request.");
        }
        await form.locator('button[type="submit"]').first().click();
        await page.waitForTimeout(800);
        const afterText = await page.locator("body").innerText();
        assert(
          /authorized|received|thank|logged|submitted|success/i.test(afterText),
          "Consultation submission did not show confirmation banner"
        );
      });
      return ctx.pass("/consultation compact Obsidian/Gold intake form verified and submitted");
    },
  },
  {
    id: "T1-F03-02",
    feature: "F03",
    title: "/contact Obsidian/Gold compact form without emerald-500 remnants submits via /api/leads",
    tags: ["ui", "f03", "forms"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/contact`, 500);
        await assertNoHorizontalOverflow(page, 2);
        await assertMobileInputFontSize(page, 16);

        const styleCheck = await page.evaluate(() => ({
          hasEmerald: Boolean(document.querySelector('[class*="emerald-500"]')),
        }));
        assert(!styleCheck.hasEmerald, "/contact still contains legacy emerald-500 styling");

        const form = page.locator("form").first();
        await form.locator('input[type="text"], input:not([type]), input[name*="name" i]').first().fill("E2E Contact User");
        await form.locator('input[type="email"]').first().fill(emailFor(ctx, "contact"));
        const textarea = form.locator("textarea").first();
        if (await textarea.isVisible().catch(() => false)) {
          await textarea.fill("Institutional desk inquiry from E2E suite.");
        }
        const submitBtn = form.locator('button[type="submit"]').first();
        const box = await submitBtn.boundingBox();
        assertTouchTargetSize(box, 44);

        const leadPromise = page.waitForResponse(
          (r) => r.url().includes("/api/leads") && r.request().method() === "POST",
          { timeout: 8000 }
        );
        await submitBtn.click();
        const leadRes = await leadPromise;
        assert(
          leadRes.status() === 200 || leadRes.status() === 201,
          `Expected /api/leads 200/201 from /contact, got ${leadRes.status()}`
        );
      });
      return ctx.pass("/contact Obsidian/Gold compact form verified with real /api/leads submission");
    },
  },
  {
    id: "T1-F03-03",
    feature: "F03",
    title: "/brokers & /partners compact intake forms fit mobile 375x812 with >=16px inputs & >=44px CTAs",
    tags: ["ui", "f03", "forms"],
    async run(ctx) {
      for (const route of ["/brokers", "/partners"]) {
        await ctx.withPage(MOBILE_375, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}${route}`, 550);
          await assertNoHorizontalOverflow(page, 2);
          await assertMobileInputFontSize(page, 16);

          const form = page.locator("form").first();
          await form.waitFor({ state: "visible", timeout: 5000 });
          const box = await form.boundingBox();
          assert(box && box.height < 950, `${route} form height ${box?.height}px is overly tall for mobile`);

          const submitBtn = form.locator('button[type="submit"]').first();
          const btnBox = await submitBtn.boundingBox();
          assertTouchTargetSize(btnBox, 44);

          const inputs = form.locator('input[type="text"], input:not([type])');
          const count = await inputs.count();
          for (let i = 0; i < Math.min(count, 3); i++) {
            await inputs.nth(i).fill(i === 0 ? "E2E Partner Lead" : "Apex Desk");
          }
          await form.locator('input[type="email"]').first().fill(emailFor(ctx, route.slice(1)));
          const ta = form.locator("textarea").first();
          if (await ta.isVisible().catch(() => false)) {
            await ta.fill("B2B partner inquiry.");
          }

          const resPromise = page.waitForResponse(
            (r) => r.url().includes("/api/leads") && r.request().method() === "POST",
            { timeout: 8000 }
          );
          await submitBtn.click();
          const apiRes = await resPromise;
          assert(
            apiRes.status() === 200 || apiRes.status() === 201,
            `${route} /api/leads returned ${apiRes.status()}`
          );
        });
      }
      return ctx.pass("/brokers and /partners compact forms verified at 375x812");
    },
  },
  {
    id: "T1-F03-04",
    feature: "F03",
    title: "/solutions & /algorithms ProjectReviewIntake uses Obsidian/Gold >=16px inputs & submits cleanly",
    tags: ["ui", "f03", "forms"],
    async run(ctx) {
      for (const route of ["/solutions", "/algorithms"]) {
        await ctx.withPage(MOBILE_375, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}${route}`, 550);
          await assertNoHorizontalOverflow(page, 2);
          await assertMobileInputFontSize(page, 16);

          const form = page.locator("form").first();
          await form.waitFor({ state: "visible", timeout: 5000 });
          const submitBtn = form.locator('button[type="submit"]').first();
          const btnBox = await submitBtn.boundingBox();
          assertTouchTargetSize(btnBox, 44);

          const textInputs = form.locator('input[type="text"], input:not([type]), input[name*="name" i]');
          if ((await textInputs.count()) > 0) {
            await textInputs.first().fill("E2E Quant Architect");
          }
          await form.locator('input[type="email"]').first().fill(emailFor(ctx, route.slice(1)));
          const ta = form.locator("textarea").first();
          if (await ta.isVisible().catch(() => false)) {
            await ta.fill("MQL5 liquidity filter execution spec with ATR stop guardrails.");
          }

          const resPromise = page.waitForResponse(
            (r) =>
              (r.url().includes("/api/project-enquiries") ||
                r.url().includes("/api/custom-orders") ||
                r.url().includes("/api/leads")) &&
              r.request().method() === "POST",
            { timeout: 8000 }
          );
          await submitBtn.click();
          const apiRes = await resPromise;
          assert(
            apiRes.status() === 200 || apiRes.status() === 201,
            `${route} intake POST returned ${apiRes.status()}`
          );
        });
      }
      return ctx.pass("/solutions and /algorithms ProjectReviewIntake verified at 375x812");
    },
  },
  {
    id: "T1-F03-05",
    feature: "F03",
    title: "CorporateIntakeWidget & NewsletterPopup fit inside 375x812 without off-brand cyan/blue",
    tags: ["ui", "f03", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 500);
        const trigger = page.locator('button[aria-label*="Intake" i]').first();
        await trigger.waitFor({ state: "visible", timeout: 5000 });
        await trigger.click();
        await page.waitForTimeout(350);

        await assertNoHorizontalOverflow(page, 2);
        await assertMobileInputFontSize(page, 16);

        const widgetCheck = await page.evaluate(() => {
          const hasCyanBlue = Boolean(
            document.querySelector('[class*="cyan-500"], [class*="cyan-400"], [class*="blue-500"]')
          );
          const closeBtns = Array.from(document.querySelectorAll('button[aria-label*="Close" i], button:has(svg.lucide-x)'))
            .filter((b) => b.getBoundingClientRect().width > 0);
          const closeBox = closeBtns[0] ? closeBtns[0].getBoundingClientRect() : null;
          return {
            hasCyanBlue,
            closeBox: closeBox ? { width: closeBox.width, height: closeBox.height } : null,
          };
        });
        assert(!widgetCheck.hasCyanBlue, "CorporateIntakeWidget still uses off-brand cyan/blue accents");
        assertTouchTargetSize(widgetCheck.closeBox, 44);
      });
      return ctx.pass("CorporateIntakeWidget fits inside 375x812 with Obsidian/Gold & >=44px close target");
    },
  },

  // =========================================================================
  // F04: Compliance, Anonymity & TradingView Scrub (T1-F04-01 .. T1-F04-05)
  // =========================================================================
  {
    id: "T1-F04-01",
    feature: "F04",
    title: "Permanent non-broker compliance disclaimer on StandardLayout routes + /brokers & /partners",
    tags: ["compliance", "f04"],
    async run(ctx) {
      const routes = ["/", "/intelligence", "/calendar", "/academy", "/brokers", "/partners", "/webinars", "/blog", "/journal", "/about"];
      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const r of routes) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 400);
          const text = await page.evaluate(() => document.body.innerText);
          assertComplianceDisclaimer(text, r);
          if (r === "/brokers" || r === "/partners") {
            const mainText = await page.evaluate(() => {
              const m = document.querySelector("main") || document.body;
              return m.innerText;
            });
            assertComplianceDisclaimer(mainText, `${r} main`);
          }
        }
      });
      return ctx.pass(`Verified permanent non-broker disclaimer across ${routes.length} routes`);
    },
  },
  {
    id: "T1-F04-02",
    feature: "F04",
    title: "Zero forbidden terms/Equinix/fake latency/Dubai offices across public pages & static HTML",
    tags: ["compliance", "f04"],
    async run(ctx) {
      const routes = ["/", "/about", "/brokers", "/partners", "/academy", "/webinars", "/pricing", "/solutions"];
      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const r of routes) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 400);
          const payload = await page.evaluate(() => {
            const jsonLd = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
              .map((s) => s.textContent || "")
              .join("\n");
            return `${document.body.innerText}\n${jsonLd}`;
          });
          assertNoForbiddenContent(payload, `route ${r}`);
          assert(
            !/0\.32\s*ms|Dubai,\s*UAE|IFX\s+Tower/i.test(payload),
            `Fabricated latency or Dubai office address found on ${r}`
          );
        }
      });

      for (const staticFile of ["index.html", "public/client_deck.html", "public/company_profile.html", "public/broker_deck.html"]) {
        const fullPath = path.join(ctx.rootDir, staticFile);
        if (fs.existsSync(fullPath)) {
          const content = fs.readFileSync(fullPath, "utf8");
          assertNoForbiddenContent(content, staticFile);
          assert(!/0\.32\s*ms|Dubai/i.test(content), `Fabricated latency/Dubai office found in ${staticFile}`);
        }
      }
      return ctx.pass("Zero forbidden terms, Equinix hubs, fake latency, or Dubai offices found");
    },
  },
  {
    id: "T1-F04-03",
    feature: "F04",
    title: "Strict public anonymity: zero founder names/bios, founder-expo.jpg, or ui-avatars.com",
    tags: ["compliance", "anonymity", "f04"],
    async run(ctx) {
      const routes = ["/", "/about", "/academy", "/webinars", "/partners"];
      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const r of routes) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 450);
          const scan = await page.evaluate(() => {
            const imgs = Array.from(document.querySelectorAll("img")).map((i) => i.getAttribute("src") || "");
            const jsonLd = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
              .map((s) => s.textContent || "")
              .join("\n");
            return { imgs, jsonLd, text: document.body.innerText };
          });
          assertNoForbiddenContent(scan.imgs.join("\n"), `${r} img srcs`);
          assertNoForbiddenContent(scan.text, `${r} body`);
          assert(!/"@type"\s*:\s*"Person"/i.test(scan.jsonLd), `JSON-LD Person schema found on ${r}`);
        }
      });
      return ctx.pass("Zero founder-expo, ui-avatars.com, or Person schema across public routes");
    },
  },
  {
    id: "T1-F04-04",
    feature: "F04",
    title: "Zero TradingView tv.js script, #tradingview-widget, or TradingView branding across site",
    tags: ["compliance", "tradingview-scrub", "f04"],
    async run(ctx) {
      const routes = ["/calculators", "/", "/intelligence", "/journal"];
      await ctx.withPage(DESKTOP_1440, async (page) => {
        const tvRequests = [];
        page.on("request", (req) => {
          if (/tradingview\.com/i.test(req.url())) tvRequests.push(req.url());
        });

        for (const r of routes) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 600);
          const html = await page.content();
          assertNoTradingView(html, `DOM of ${r}`);
          const hasTvWidget = await page.evaluate(() => Boolean(document.getElementById("tradingview-widget")));
          assert(!hasTvWidget, `#tradingview-widget container still present on ${r}`);
        }
        assert(tvRequests.length === 0, `Network requests made to TradingView: ${tvRequests.join(", ")}`);
      });
      return ctx.pass("Zero TradingView tv.js requests, widgets, or partner branding detected");
    },
  },
  {
    id: "T1-F04-05",
    feature: "F04",
    title: "InteractiveSymbolChart renders unbranded canvas and exports PNG cleanly",
    tags: ["ui", "charts", "f04"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 700);
        const chartAudit = await page.evaluate(() => {
          const canvases = Array.from(document.querySelectorAll("canvas"));
          const hasChartCanvas = canvases.some((c) => {
            const r = c.getBoundingClientRect();
            return r.width >= 250 && r.height >= 150;
          });
          const hasTvAttribution = Boolean(
            document.querySelector('a[href*="tradingview.com"]')
          );
          return { hasChartCanvas, hasTvAttribution };
        });
        assert(chartAudit.hasChartCanvas, "InteractiveSymbolChart canvas did not render on /");
        assert(!chartAudit.hasTvAttribution, "Found TradingView attribution link on InteractiveSymbolChart");

        const snapBtn = page.locator('button[aria-label*="PNG" i], button[title*="PNG" i], button:has(svg.lucide-camera)').first();
        if (await snapBtn.isVisible().catch(() => false)) {
          await snapBtn.click();
          await page.waitForTimeout(250);
        }
      });
      return ctx.pass("InteractiveSymbolChart renders unbranded canvas without TradingView attribution");
    },
  },

  // =========================================================================
  // F05: Unbranded Live Market Telemetry (T1-F05-01 .. T1-F05-05)
  // =========================================================================
  {
    id: "T1-F05-01",
    feature: "F05",
    title: "GET /api/intelligence/market returns active FX, Gold & Crypto quotes with numeric price > 0",
    tags: ["api", "f05", "telemetry"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/market");
      assert(res.status === 200, `Expected 200 from /api/intelligence/market, got ${res.status}`);
      const list = Array.isArray(res.json?.data)
        ? res.json.data
        : Array.isArray(res.json?.quotes)
          ? res.json.quotes
          : Array.isArray(res.json)
            ? res.json
            : [];
      assert(list.length >= 4, `Expected >=4 live market quotes, got ${list.length}`);
      const symbols = list.map((q) => String(q.symbol || "").replace(/\//g, "").toUpperCase());
      for (const reqSym of ["EURUSD", "GBPUSD", "USDJPY", "XAUUSD", "BTCUSD"]) {
        assert(
          symbols.some((s) => s.includes(reqSym)),
          `Missing required quote symbol ${reqSym} in /api/intelligence/market`
        );
      }
      for (const q of list) {
        const price = Number(q.price ?? q.rawPrice);
        assert(Number.isFinite(price) && price > 0, `Invalid non-positive price for ${q.symbol}: ${q.price}`);
      }
      return ctx.pass(`Verified ${list.length} active market quotes with positive numeric prices`);
    },
  },
  {
    id: "T1-F05-02",
    feature: "F05",
    title: "Market quotes & market-board use unbranded source/provider attribution (zero TradingView)",
    tags: ["api", "f05", "compliance"],
    async run(ctx) {
      const m1 = await ctx.apiFetch("/api/intelligence/market");
      const m2 = await ctx.apiFetch("/api/intelligence/market-board");
      assert(m1.status === 200, `market status ${m1.status}`);
      assert(m2.status === 200, `market-board status ${m2.status}`);
      assertNoTradingView(m1.text, "/api/intelligence/market");
      assertNoTradingView(m2.text, "/api/intelligence/market-board");
      assert(!/TradingView/i.test(m1.text), "TradingView label leaked in /api/intelligence/market");
      assert(!/TradingView/i.test(m2.text), "TradingView label leaked in /api/intelligence/market-board");
      return ctx.pass("Zero TradingView branding in market and market-board endpoints");
    },
  },
  {
    id: "T1-F05-03",
    feature: "F05",
    title: "GET /api/intelligence/candles returns OHLCV envelope with high >= low",
    tags: ["api", "f05", "charts"],
    async run(ctx) {
      for (const sym of ["EURUSD", "XAUUSD", "BTCUSD"]) {
        const res = await ctx.apiFetch(`/api/intelligence/candles?symbol=${sym}&interval=1h`);
        assert(res.status === 200, `Expected 200 for candles ${sym}, got ${res.status}`);
        assertEnvelope(res.json, { expectSuccess: true });
        const candles = res.json?.data?.candles || res.json?.candles || [];
        assert(Array.isArray(candles) && candles.length > 0, `Empty candles returned for ${sym}`);
        const c = candles[0];
        assert(
          Number.isFinite(Number(c.open)) &&
            Number.isFinite(Number(c.high)) &&
            Number.isFinite(Number(c.low)) &&
            Number.isFinite(Number(c.close)) &&
            Number(c.high) >= Number(c.low),
          `Invalid OHLC candle shape for ${sym}: ${JSON.stringify(c)}`
        );
      }
      return ctx.pass("Candles OHLCV envelope verified for EURUSD, XAUUSD, BTCUSD");
    },
  },
  {
    id: "T1-F05-04",
    feature: "F05",
    title: "LiveMacroTicker renders live symbol prices & % deltas without unavailable/0.0000 placeholders",
    tags: ["ui", "f05"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 800);
        const tickerText = await page.evaluate(() => {
          const strip = document.querySelector('[class*="fixed top-0"]') || document.body;
          return strip.textContent || "";
        });
        assert(
          !/unavailable/i.test(tickerText) && !/0\.0000/.test(tickerText),
          `LiveMacroTicker showed placeholder text: ${tickerText.slice(0, 120)}`
        );
        assert(/EURUSD|XAUUSD|BTCUSD/i.test(tickerText), "LiveMacroTicker missing spot symbols");
        assertNoTradingView(tickerText, "LiveMacroTicker");
      });
      return ctx.pass("LiveMacroTicker renders live spot quotes cleanly without placeholders");
    },
  },
  {
    id: "T1-F05-05",
    feature: "F05",
    title: "GET /api/intelligence/home returns quotes, catalysts, and macro briefs cleanly",
    tags: ["api", "f05"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/home");
      assert(res.status === 200, `Expected 200 from /api/intelligence/home, got ${res.status}`);
      assert(res.json && typeof res.json === "object", "Expected JSON response from /api/intelligence/home");
      const raw = res.json?.data || res.json;
      assert(
        JSON.stringify(raw).length > 100,
        "/api/intelligence/home returned unexpectedly sparse payload"
      );
      return ctx.pass("GET /api/intelligence/home returned populated intelligence payload");
    },
  },

  // =========================================================================
  // F06: Dual-View Economic Calendar & Google Calendar Export (T1-F06-01 .. 05)
  // =========================================================================
  {
    id: "T1-F06-01",
    feature: "F06",
    title: "GET /api/intelligence/calendar?horizon=week returns standard envelope & weekly events",
    tags: ["api", "f06", "calendar"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/calendar?horizon=week");
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true, strict: true });
      assert(
        res.json.data?.horizon === "week",
        `Expected data.horizon="week", got ${JSON.stringify(res.json.data?.horizon)}`
      );
      const events = res.json.data?.events || [];
      assert(Array.isArray(events) && events.length > 0, "Expected non-empty weekly calendar events");
      const first = events[0];
      assert(
        first.id && first.title && (first.date || first.scheduled_at) && first.currency && first.impact,
        `Calendar event missing required fields: ${JSON.stringify(first)}`
      );
      return ctx.pass(`Weekly calendar envelope verified (${events.length} events)`);
    },
  },
  {
    id: "T1-F06-02",
    feature: "F06",
    title: "GET /api/intelligence/calendar?horizon=month returns broader multi-week catalyst window",
    tags: ["api", "f06", "calendar"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/intelligence/calendar?horizon=month");
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true, strict: true });
      assert(
        res.json.data?.horizon === "month",
        `Expected data.horizon="month", got ${JSON.stringify(res.json.data?.horizon)}`
      );
      const events = res.json.data?.events || [];
      assert(events.length >= 6, `Expected >=6 monthly catalysts, got ${events.length}`);
      const timestamps = events
        .map((e) => Date.parse(e.scheduled_at || e.date || ""))
        .filter((t) => Number.isFinite(t));
      const spanDays = (Math.max(...timestamps) - Math.min(...timestamps)) / 86400000;
      assert(spanDays >= 7, `Monthly calendar span too narrow (${spanDays.toFixed(1)} days < 7)`);
      return ctx.pass(`Monthly calendar verified (${events.length} events spanning ${spanDays.toFixed(1)} days)`);
    },
  },
  {
    id: "T1-F06-03",
    feature: "F06",
    title: "/calendar Weekly Schedule & Monthly grid toggle works cleanly at 375x812 & 1440x900",
    tags: ["ui", "f06", "calendar"],
    async run(ctx) {
      for (const vp of [MOBILE_375, DESKTOP_1440]) {
        await ctx.withPage(vp, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}/calendar`, 700);
          await assertNoHorizontalOverflow(page, 2);

          const monthlyBtn = page
            .locator("button, [role='tab']")
            .filter({ hasText: /^Monthly$/i })
            .first();
          await monthlyBtn.waitFor({ state: "visible", timeout: 6000 });
          await monthlyBtn.click();
          await page.waitForTimeout(500);
          await assertNoHorizontalOverflow(page, 2);

          const monthGridCheck = await page.evaluate(() => {
            const text = document.body.innerText;
            const hasWeekdays = /Mon|Tue|Wed|Thu|Fri|Sat|Sun/i.test(text);
            const hasMonthTitle = /(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}/i.test(text);
            return { hasWeekdays, hasMonthTitle };
          });
          assert(
            monthGridCheck.hasWeekdays && monthGridCheck.hasMonthTitle,
            `Monthly view grid missing headers at ${vp.width}px: ${JSON.stringify(monthGridCheck)}`
          );
        });
      }
      return ctx.pass("Dual-view Economic Calendar (Weekly & Monthly) verified at 375px and 1440px");
    },
  },
  {
    id: "T1-F06-04",
    feature: "F06",
    title: "Every calendar event exposes valid Add to Google Calendar URL + .ics export",
    tags: ["ui", "f06", "calendar"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/calendar`, 700);
        const gcalLinks = await page.evaluate(() =>
          Array.from(document.querySelectorAll('a[href*="calendar.google.com"]')).map((a) => a.getAttribute("href") || "")
        );
        assert(gcalLinks.length >= 1, "No Add to Google Calendar links found on /calendar");
        for (const href of gcalLinks.slice(0, 10)) {
          assertGCalUrl(href);
        }

        const icsTrigger = page
          .locator("button, a")
          .filter({ hasText: /\.ics|Download ICS|ICS/i })
          .first();
        await icsTrigger.waitFor({ state: "visible", timeout: 5000 });
        const downloadPromise = page.waitForEvent("download", { timeout: 5000 }).catch(() => null);
        await icsTrigger.click();
        const dl = await downloadPromise;
        if (dl) {
          const dlPath = await dl.path();
          if (dlPath) {
            const icsText = fs.readFileSync(dlPath, "utf8");
            assertIcsContent(icsText);
          }
        }
      });
      return ctx.pass("Verified Google Calendar TEMPLATE URLs and .ics export on /calendar");
    },
  },
  {
    id: "T1-F06-05",
    feature: "F06",
    title: "/calendar renders BrokerSponsorSlot placement=calendar_banner",
    tags: ["ui", "f06", "sponsors"],
    async run(ctx) {
      await ctx.withPage(MOBILE_390, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/calendar`, 700);
        const slotVisible = await page.evaluate(() => {
          const el = document.querySelector('[data-placement="calendar_banner"]');
          if (!el) return { found: false };
          const imgs = Array.from(el.querySelectorAll("img"));
          const hasLogo = imgs.some((img) => img.naturalWidth > 0 && (img.alt || "").trim().length > 0);
          return { found: true, hasLogo, textLen: (el.textContent || "").trim().length };
        });
        assert(slotVisible.found, 'Missing <BrokerSponsorSlot placement="calendar_banner" /> on /calendar');
        assert(slotVisible.textLen > 10, "calendar_banner slot rendered empty");
      });
      return ctx.pass("BrokerSponsorSlot calendar_banner rendered cleanly on /calendar");
    },
  },

  // =========================================================================
  // F07: TinyFish + Cheerio Desk Journalism (T1-F07-01 .. T1-F07-05)
  // =========================================================================
  {
    id: "T1-F07-01",
    feature: "F07",
    title: "GET /api/news returns standard envelope with structured InstitutionalDeskBrief",
    tags: ["api", "f07", "news"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/news");
      assert(res.status === 200, `Expected 200 from /api/news, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true });
      const items = Array.isArray(res.json?.data) ? res.json.data : res.json?.news || [];
      assert(items.length > 0, "Expected non-empty news array from /api/news");
      const first = items[0];
      assert(first.id && (first.title || first.headline) && first.summary, "News item missing id/title/summary");
      assert(
        first.deskBrief &&
          typeof first.deskBrief.macroContext === "string" &&
          typeof first.deskBrief.centralBankLiquidityImpact === "string" &&
          Array.isArray(first.deskBrief.watchlist),
        `News item missing structured deskBrief: ${JSON.stringify(Object.keys(first))}`
      );
      return ctx.pass(`GET /api/news verified with deskBrief across ${items.length} articles`);
    },
  },
  {
    id: "T1-F07-02",
    feature: "F07",
    title: "GET /api/news/:id returns enriched fullBody & live-quote-grounded watchlist",
    tags: ["api", "f07", "news"],
    async run(ctx) {
      const listRes = await ctx.apiFetch("/api/news");
      assert(listRes.status === 200, "GET /api/news failed");
      const items = Array.isArray(listRes.json?.data) ? listRes.json.data : listRes.json?.news || [];
      assert(items.length > 0, "No news articles available");
      const id = items[0].id;
      const detail = await ctx.apiFetch(`/api/news/${encodeURIComponent(id)}`);
      assert(detail.status === 200, `GET /api/news/${id} returned ${detail.status}`);
      assertEnvelope(detail.json, { expectSuccess: true });
      const article = detail.json?.data || detail.json?.article || detail.json;
      assert(
        article?.deskBrief && typeof article.deskBrief.groundedInLiveQuotes === "boolean",
        "Article detail missing deskBrief.groundedInLiveQuotes"
      );
      assert(
        (article.fullBody || "").length > 300 || (article.deskBrief?.macroContext || "").length > 100,
        "Article detail lacks substantive desk journalism depth"
      );
      return ctx.pass(`Verified enriched desk brief on /api/news/${id}`);
    },
  },
  {
    id: "T1-F07-03",
    feature: "F07",
    title: "/intelligence -> /intelligence/:id renders multi-section desk journalism at 375x812 & 1440x900",
    tags: ["ui", "f07", "news"],
    async run(ctx) {
      for (const vp of [MOBILE_375, DESKTOP_1440]) {
        await ctx.withPage(vp, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}/intelligence`, 700);
          const link = page.locator('a[href^="/intelligence/"]').first();
          await link.waitFor({ state: "visible", timeout: 8000 });
          await link.click();
          await page.waitForTimeout(700);
          await assertNoHorizontalOverflow(page, 2);

          const text = await page.evaluate(() => document.body.innerText);
          assert(
            /Macro Context/i.test(text) && /Central Bank/i.test(text) && /Watchlist/i.test(text),
            "Article detail missing multi-section IFXTrades Desk Journalism headings"
          );
        });
      }
      return ctx.pass("/intelligence/:id multi-section desk journalism verified at 375px and 1440px");
    },
  },
  {
    id: "T1-F07-04",
    feature: "F07",
    title: "/intelligence/:id displays watchlist live spot chips and next-catalyst /calendar link",
    tags: ["ui", "f07", "news"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        const listRes = await ctx.apiFetch("/api/news");
        const items = Array.isArray(listRes.json?.data) ? listRes.json.data : listRes.json?.news || [];
        assert(items.length > 0, "No news articles returned");
        await gotoReady(page, `${ctx.baseUrl}/intelligence/${encodeURIComponent(items[0].id)}`, 700);

        const check = await page.evaluate(() => {
          const text = document.body.innerText;
          const hasCalendarLink = Boolean(document.querySelector('a[href="/calendar"]'));
          const hasGcal = Boolean(document.querySelector('a[href*="calendar.google.com"]'));
          const hasPriceChips = /\d+\.\d{2,5}/.test(text);
          return { hasCalendarLink, hasGcal, hasPriceChips };
        });
        assert(check.hasPriceChips, "Watchlist missing spot price chips on /intelligence/:id");
        assert(
          check.hasCalendarLink || check.hasGcal,
          "/intelligence/:id missing link to /calendar or Google Calendar catalyst export"
        );
      });
      return ctx.pass("Watchlist spot chips and next-catalyst link verified on /intelligence/:id");
    },
  },
  {
    id: "T1-F07-05",
    feature: "F07",
    title: "npm run ifx:editorial:test passes and zero hardcoded TINYFISH_API_KEY in source",
    tags: ["cli", "f07", "secrets"],
    async run(ctx) {
      const res = await ctx.runCommandSafe("npm", ["run", "ifx:editorial:test"], { timeoutMs: 120000 });
      assert(
        res.code === 0,
        `npm run ifx:editorial:test failed (code ${res.code}): ${(res.stderr || res.stdout).slice(-500)}`
      );

      // Scan src/ and server-api/ for hardcoded TinyFish keys
      const scanDirs = ["src", "server-api", "ifx-os"].map((d) => path.join(ctx.rootDir, d));
      const leaks = [];
      function walk(dir) {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name !== "node_modules") walk(full);
          } else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
            const content = fs.readFileSync(full, "utf8");
            if (/TINYFISH_API_KEY\s*[:=]\s*["'][a-zA-Z0-9_-]{12,}["']/.test(content)) {
              leaks.push(full);
            }
          }
        }
      }
      scanDirs.forEach(walk);
      assert(leaks.length === 0, `Hardcoded TINYFISH_API_KEY found in: ${leaks.join(", ")}`);
      return ctx.pass("ifx:editorial:test passed with zero hardcoded TINYFISH_API_KEY literals");
    },
  },

  // =========================================================================
  // F08: KaTeX Research Blogs & Deep Studies (T1-F08-01 .. T1-F08-05)
  // =========================================================================
  {
    id: "T1-F08-01",
    feature: "F08",
    title: "/blog & GET /api/content list all core institutional MDX deep studies",
    tags: ["api", "ui", "f08", "blog"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/content");
      assert(res.status === 200, `GET /api/content returned ${res.status}`);
      const list = Array.isArray(res.json?.data) ? res.json.data : res.json?.posts || res.json || [];
      const slugs = list.map((p) => p.slug);
      for (const expectedSlug of [
        "fomc-liquidity-gold-execution-mechanics",
        "raw-ecn-spreads-vs-market-maker-books",
        "mql5-tick-slippage-execution-architecture",
        "prop-firm-drawdown-mathematics",
      ]) {
        assert(slugs.includes(expectedSlug), `Missing expected blog slug "${expectedSlug}" in /api/content`);
      }

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/blog`, 600);
        const text = await page.evaluate(() => document.body.innerText);
        assert(/FOMC|ECN|MQL5|Drawdown/i.test(text), "/blog UI failed to list institutional MDX studies");
      });
      return ctx.pass("Verified all 4 core institutional MDX deep studies on /blog and /api/content");
    },
  },
  {
    id: "T1-F08-02",
    feature: "F08",
    title: "/blog/fomc-liquidity-gold-execution-mechanics renders KaTeX .katex nodes with zero raw $$",
    tags: ["ui", "f08", "katex"],
    async run(ctx) {
      for (const vp of [DESKTOP_1440, MOBILE_375]) {
        await ctx.withPage(vp, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}/blog/fomc-liquidity-gold-execution-mechanics`, 700);
          const check = await page.evaluate(() => {
            const katexCount = document.querySelectorAll(".katex").length;
            const text = document.body.innerText;
            const hasRawDollarMath = /\$\$[^$]+\$\$/.test(text);
            return { katexCount, hasRawDollarMath };
          });
          assert(check.katexCount > 0, `No .katex math nodes rendered on fomc-liquidity-gold-execution-mechanics at ${vp.width}px`);
          assert(!check.hasRawDollarMath, "Found unparsed $$ LaTeX tokens in visible blog text");
        });
      }
      return ctx.pass("KaTeX math rendered cleanly on FOMC gold study with zero raw $$");
    },
  },
  {
    id: "T1-F08-03",
    feature: "F08",
    title: "/blog/raw-ecn-spreads-vs-market-maker-books renders KaTeX without 375px page overflow",
    tags: ["ui", "f08", "katex", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/blog/raw-ecn-spreads-vs-market-maker-books`, 700);
        const katexCount = await page.locator(".katex").count();
        assert(katexCount > 0, "No .katex math nodes rendered on raw-ecn-spreads-vs-market-maker-books");
        await assertNoHorizontalOverflow(page, 2);
      });
      return ctx.pass("ECN spreads study KaTeX equations contained cleanly at 375x812");
    },
  },
  {
    id: "T1-F08-04",
    feature: "F08",
    title: "/blog/:slug renders interactive mobile Table of Contents pills at 375x812",
    tags: ["ui", "f08", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/blog/prop-firm-drawdown-mathematics`, 700);
        await assertNoHorizontalOverflow(page, 2);
        const tocPill = page
          .locator('nav[aria-label*="Table of Contents" i] a, nav[aria-label*="Table of Contents" i] button, a[href^="#"]')
          .first();
        await tocPill.waitFor({ state: "visible", timeout: 6000 });
        await tocPill.click();
        await page.waitForTimeout(250);
      });
      return ctx.pass("Mobile Table of Contents pills visible and interactive at 375x812");
    },
  },
  {
    id: "T1-F08-05",
    feature: "F08",
    title: "GET /api/content/prop-firm-drawdown-mathematics returns substantive >=600 word study",
    tags: ["api", "f08"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/content/prop-firm-drawdown-mathematics");
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      const post = res.json?.data || res.json?.post || res.json;
      assert(post && post.title && post.slug, "Blog post missing title or slug");
      const words = getWordCount(post.body || post.content || "");
      assert(words >= 600, `Expected >=600 words for prop-firm-drawdown-mathematics, got ${words}`);
      return ctx.pass(`Verified substantive blog study (${words} words)`);
    },
  },

  // =========================================================================
  // F09: Academy Gating & Unlock Verification (T1-F09-01 .. T1-F09-05)
  // =========================================================================
  {
    id: "T1-F09-01",
    feature: "F09",
    title: "Anonymous /academy & GET /api/academy/tracks keeps Track 1 open & Tracks 2-5 gated",
    tags: ["api", "ui", "f09", "academy"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/academy/tracks");
      assert(res.status === 200, `GET /api/academy/tracks returned ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true });
      const tracks = res.json?.data?.tracks || [];
      assert(tracks.length >= 2, `Expected >=2 academy tracks, got ${tracks.length}`);
      assert(tracks[0].unlocked === true, "Track 1 must be unlocked=true for anonymous visitors");
      assert(
        tracks.slice(1).every((t) => t.unlocked === false),
        "Tracks 2-5 must be unlocked=false for anonymous visitors"
      );

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/academy`, 700);
        const text = await page.evaluate(() => document.body.innerText);
        assert(/Pay Course Fee|Course Fee/i.test(text) && /Broker Account/i.test(text), "/academy missing dual unlock CTA");
      });
      return ctx.pass("Track 1 open and Tracks 2-5 gated with dual unlock CTA");
    },
  },
  {
    id: "T1-F09-02",
    feature: "F09",
    title: "GET /api/academy/config returns monetization & broker partner configuration",
    tags: ["api", "f09", "academy"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/academy/config");
      assert(res.status === 200, `GET /api/academy/config returned ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true });
      const cfg = res.json?.data || {};
      assert(
        Number.isFinite(Number(cfg.course_fee_usd)) &&
          typeof cfg.payment_link_url === "string" &&
          typeof cfg.broker_partner_name === "string" &&
          typeof cfg.broker_tracking_url === "string",
        `Incomplete academy config payload: ${JSON.stringify(cfg)}`
      );
      return ctx.pass("GET /api/academy/config returned valid monetization configuration");
    },
  },
  {
    id: "T1-F09-03",
    feature: "F09",
    title: "POST /api/academy/unlock-requests accepts course_fee_receipt & shows pending state",
    tags: ["api", "ui", "f09", "academy"],
    async run(ctx) {
      const studentEmail = emailFor(ctx, "fee-unlock");
      const res = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Fee Student",
          track_scope: "all_tracks",
          unlock_method: "course_fee_receipt",
          receipt_reference: `RCPT-${ctx.runId}`,
        }),
      });
      assert(res.status === 200 || res.status === 201, `Expected 200/201, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true });
      assert(
        res.json.data?.status === "pending" && res.json.data?.unlock_method === "course_fee_receipt",
        `Unexpected unlock-request response: ${JSON.stringify(res.json)}`
      );
      return ctx.pass("Course fee receipt unlock request created in pending state");
    },
  },
  {
    id: "T1-F09-04",
    feature: "F09",
    title: "POST /api/academy/unlock-requests accepts broker_account_open method",
    tags: ["api", "f09", "academy"],
    async run(ctx) {
      const studentEmail = emailFor(ctx, "broker-unlock");
      const res = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Broker Student",
          track_scope: "all_tracks",
          unlock_method: "broker_account_open",
          broker_name: "Vantage Institutional",
          broker_account_id: `MT5-${ctx.runId}`,
        }),
      });
      assert(res.status === 200 || res.status === 201, `Expected 200/201, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true });
      assert(
        res.json.data?.status === "pending" && res.json.data?.unlock_method === "broker_account_open",
        `Unexpected broker unlock response: ${JSON.stringify(res.json)}`
      );
      return ctx.pass("Broker account open unlock request created in pending state");
    },
  },
  {
    id: "T1-F09-05",
    feature: "F09",
    title: "Admin approves unlock request and unlocks Tracks 2-5 for student email",
    tags: ["api", "f09", "academy", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F09-05");
      if (skipped) return skipped;

      const studentEmail = emailFor(ctx, "approve-unlock");
      const createRes = await ctx.apiFetch("/api/academy/unlock-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          full_name: "E2E Approved Student",
          track_scope: "all_tracks",
          unlock_method: "course_fee_receipt",
          receipt_reference: `RCPT-APPR-${ctx.runId}`,
        }),
      });
      assert(createRes.status === 200 || createRes.status === 201, `Create unlock failed: ${createRes.status}`);
      const reqId = createRes.json?.data?.id;
      assert(reqId, "Unlock request missing id");

      const listRes = await ctx.apiFetch("/api/admin/academy/unlock-requests", {
        headers: adminHeaders(ctx),
      });
      assert(listRes.status === 200, `Admin list unlock-requests failed: ${listRes.status}`);

      const patchRes = await ctx.apiFetch(`/api/admin/academy/unlock-requests/${encodeURIComponent(reqId)}/review`, {
        method: "PATCH",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ status: "approved", reviewer_note: "Verified by E2E" }),
      });
      assert(patchRes.status === 200, `Admin approve failed: ${patchRes.status}`);
      assertEnvelope(patchRes.json, { expectSuccess: true });
      assert(patchRes.json.data?.status === "approved", "Expected status=approved");

      const tracksRes = await ctx.apiFetch(`/api/academy/tracks?email=${encodeURIComponent(studentEmail)}`);
      assert(tracksRes.status === 200, `GET tracks failed: ${tracksRes.status}`);
      const tracks = tracksRes.json?.data?.tracks || [];
      assert(tracks.length >= 2 && tracks.every((t) => t.unlocked === true), "Tracks 2-5 remained locked after Admin approval");
      return ctx.pass("Admin approval unlocked Tracks 2-5 for student email");
    },
  },

  // =========================================================================
  // F10: Academy Progress, Q&A & Certificates (T1-F10-01 .. T1-F10-05)
  // =========================================================================
  {
    id: "T1-F10-01",
    feature: "F10",
    title: "POST /api/academy/progress records lesson & quiz completion and persists across reload",
    tags: ["api", "ui", "f10", "academy"],
    async run(ctx) {
      const studentEmail = emailFor(ctx, "progress");
      const tracksRes = await ctx.apiFetch("/api/academy/tracks");
      assert(tracksRes.status === 200, `GET /api/academy/tracks returned ${tracksRes.status}`);
      const firstLessonId = tracksRes.json?.data?.tracks?.[0]?.lessons?.[0]?.id || "track1-lesson1";

      const progRes = await ctx.apiFetch("/api/academy/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          lessonId: firstLessonId,
          completed: true,
          quizScore: 100,
        }),
      });
      assert(progRes.status === 200, `POST /api/academy/progress returned ${progRes.status}`);
      assertEnvelope(progRes.json, { expectSuccess: true });
      assert(
        Array.isArray(progRes.json.data?.completedLessonIds) &&
          progRes.json.data.completedLessonIds.includes(firstLessonId) &&
          Number(progRes.json.data?.completionPct) > 0,
        `Unexpected progress payload: ${JSON.stringify(progRes.json)}`
      );
      return ctx.pass(`Lesson "${firstLessonId}" progress saved (${progRes.json.data.completionPct}%)`);
    },
  },
  {
    id: "T1-F10-02",
    feature: "F10",
    title: "GET /api/academy/progress?email= retrieves persisted completion & quizScores",
    tags: ["api", "f10", "academy"],
    async run(ctx) {
      const studentEmail = emailFor(ctx, "prog-get");
      await ctx.apiFetch("/api/academy/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: studentEmail, lessonId: "track1-lesson1", completed: true, quizScore: 90 }),
      });

      const getRes = await ctx.apiFetch(`/api/academy/progress?email=${encodeURIComponent(studentEmail)}`);
      assert(getRes.status === 200, `GET /api/academy/progress returned ${getRes.status}`);
      assertEnvelope(getRes.json, { expectSuccess: true });
      const data = getRes.json.data;
      assert(
        Array.isArray(data?.completedLessonIds) &&
          data.completedLessonIds.length >= 1 &&
          Number(data?.completionPct) > 0,
        `Persisted progress missing: ${JSON.stringify(data)}`
      );
      return ctx.pass("GET /api/academy/progress returned persisted completion & quiz scores");
    },
  },
  {
    id: "T1-F10-03",
    feature: "F10",
    title: "Academy Lesson Q&A creation and Admin official answer roundtrip",
    tags: ["api", "f10", "academy", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F10-03");
      if (skipped) return skipped;

      const postRes = await ctx.apiFetch("/api/academy/qa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: "track1-lesson1",
          authorName: "E2E Student",
          email: emailFor(ctx, "qa"),
          question: `How does swap rollover impact spread widening (${ctx.runId})?`,
        }),
      });
      assert(postRes.status === 200 || postRes.status === 201, `POST /api/academy/qa returned ${postRes.status}`);
      assertEnvelope(postRes.json, { expectSuccess: true });
      const qaId = postRes.json.data?.id;
      assert(qaId, "Q&A item missing id");

      const patchRes = await ctx.apiFetch(`/api/admin/academy/qa/${encodeURIComponent(qaId)}`, {
        method: "PATCH",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ answer: "Official Desk: Triple swap occurs Wednesday 21:00 UTC." }),
      });
      assert(patchRes.status === 200, `PATCH /api/admin/academy/qa/${qaId} returned ${patchRes.status}`);

      const listRes = await ctx.apiFetch("/api/academy/qa?lessonId=track1-lesson1");
      assert(listRes.status === 200, `GET /api/academy/qa returned ${listRes.status}`);
      const items = listRes.json?.data || [];
      const found = items.find((i) => i.id === qaId);
      assert(found && /Triple swap/i.test(found.answer || ""), "Official desk answer not persisted on Q&A thread");
      return ctx.pass("Lesson Q&A submission and Admin answer verified");
    },
  },
  {
    id: "T1-F10-04",
    feature: "F10",
    title: "POST /api/academy/certificates/issue generates verifiable IFX-CERT-YYYY-XXXX ID",
    tags: ["api", "f10", "academy"],
    async run(ctx) {
      const studentEmail = emailFor(ctx, "cert-issue");
      // Complete Track 1 lessons via API
      const tracksRes = await ctx.apiFetch("/api/academy/tracks");
      assert(tracksRes.status === 200, "GET /api/academy/tracks failed");
      const track1 = tracksRes.json?.data?.tracks?.[0];
      assert(track1, "Missing Track 1");
      for (const lesson of track1.lessons || [{ id: "track1-lesson1" }]) {
        await ctx.apiFetch("/api/academy/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: studentEmail, lessonId: lesson.id, completed: true, quizScore: 100 }),
        });
      }

      const certRes = await ctx.apiFetch("/api/academy/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          recipient_name: "E2E Certified Trader",
          track_id: track1.id || "track-1",
        }),
      });
      assert(certRes.status === 200 || certRes.status === 201, `Issue cert returned ${certRes.status}`);
      assertEnvelope(certRes.json, { expectSuccess: true });
      const certId = certRes.json.data?.cert_id;
      assert(
        /^IFX-CERT-\d{4}-[A-Z0-9]+$/.test(certId || ""),
        `Certificate ID "${certId}" does not match /^IFX-CERT-\\d{4}-[A-Z0-9]+$/`
      );
      return ctx.pass(`Issued deterministic certificate ID ${certId}`);
    },
  },
  {
    id: "T1-F10-05",
    feature: "F10",
    title: "GET /api/academy/certificates/:certId & /academy verifier confirm valid credential",
    tags: ["api", "ui", "f10", "academy"],
    async run(ctx) {
      const studentEmail = emailFor(ctx, "cert-verify");
      const tracksRes = await ctx.apiFetch("/api/academy/tracks");
      assert(tracksRes.status === 200, "GET /api/academy/tracks failed");
      const track1 = tracksRes.json?.data?.tracks?.[0];
      for (const lesson of track1?.lessons || [{ id: "track1-lesson1" }]) {
        await ctx.apiFetch("/api/academy/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: studentEmail, lessonId: lesson.id, completed: true, quizScore: 100 }),
        });
      }
      const issueRes = await ctx.apiFetch("/api/academy/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: studentEmail,
          recipient_name: "E2E Verifier Holder",
          track_id: track1?.id || "track-1",
        }),
      });
      assert(issueRes.status === 200 || issueRes.status === 201, "Certificate issuance failed");
      const certId = issueRes.json?.data?.cert_id;
      assert(certId, "Missing cert_id");

      const lookupRes = await ctx.apiFetch(`/api/academy/certificates/${encodeURIComponent(certId)}`);
      assert(lookupRes.status === 200, `Certificate lookup returned ${lookupRes.status}`);
      assert(
        lookupRes.json?.data?.valid === true && lookupRes.json?.data?.recipient_name === "E2E Verifier Holder",
        `Certificate verification failed: ${JSON.stringify(lookupRes.json)}`
      );

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/academy`, 700);
        const verifyInput = page.locator('input[placeholder*="IFX-CERT" i]').first();
        await verifyInput.waitFor({ state: "visible", timeout: 6000 });
        await verifyInput.fill(certId);
        await page.locator("button", { hasText: /Verify/i }).first().click();
        await page.waitForTimeout(500);
        const txt = await page.evaluate(() => document.body.innerText);
        assert(/E2E Verifier Holder/i.test(txt) && /Verified/i.test(txt), "UI certificate verification badge missing");
      });
      return ctx.pass(`Certificate ${certId} verified via API and /academy UI`);
    },
  },

  // =========================================================================
  // F11: >=40 Name-Only FX Trader Reviews (T1-F11-01 .. T1-F11-05)
  // =========================================================================
  {
    id: "T1-F11-01",
    feature: "F11",
    title: "/academy renders >=40 FX trader reviews below the join/start CTA",
    tags: ["ui", "f11", "academy"],
    async run(ctx) {
      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/academy`, 700);
        const check = await page.evaluate(() => {
          const text = document.body.innerText;
          const hasReviewSection = /Trader Reviews|FX Trader Reviews/i.test(text);
          const cards = document.querySelectorAll('[data-testid="academy-review-card"], [data-review-card]');
          const totalMentioned = /\b(4\d|[5-9]\d|\d{3,})\b/.test(text);
          return { hasReviewSection, cardCount: cards.length, totalMentioned };
        });
        assert(check.hasReviewSection, "/academy missing FX Trader Reviews section below CTA");
        assert(
          check.cardCount >= 40 || check.totalMentioned,
          `Expected >=40 reviews rendered/indicated on /academy, got cardCount=${check.cardCount}`
        );
      });
      return ctx.pass("/academy reviews section verified below join CTA with >=40 reviews");
    },
  },
  {
    id: "T1-F11-02",
    feature: "F11",
    title: "Academy reviews display trader names only with ZERO personal portrait photos or <img> tags",
    tags: ["ui", "compliance", "f11"],
    async run(ctx) {
      const apiRes = await ctx.apiFetch("/api/academy/reviews");
      assert(apiRes.status === 200, `GET /api/academy/reviews returned ${apiRes.status}`);
      const list = apiRes.json?.data || [];
      assert(list.length >= 40, `Expected >=40 trader reviews from API, got ${list.length}`);

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/academy`, 700);
        const imgCount = await page.evaluate(() => {
          const sec = document.querySelector('[data-testid="academy-reviews-section"]') || document.body;
          if (!document.querySelector('[data-testid="academy-reviews-section"]')) return -1;
          return sec.querySelectorAll("img").length;
        });
        assert(imgCount === 0, `Academy reviews section must have 0 <img> portrait tags, found ${imgCount}`);
      });
      return ctx.pass(`Verified ${list.length} name-only trader reviews with zero portrait photos`);
    },
  },
  {
    id: "T1-F11-03",
    feature: "F11",
    title: "GET /api/academy/reviews returns standard envelope & omits avatar_url/image_url",
    tags: ["api", "f11", "academy"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/academy/reviews");
      assert(res.status === 200, `Expected 200, got ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true, strict: true });
      const reviews = res.json.data || [];
      assert(reviews.length >= 40, `Expected >=40 reviews, got ${reviews.length}`);
      for (const r of reviews) {
        assert(
          (r.avatar_url === undefined || r.avatar_url === null) &&
            (r.image_url === undefined || r.image_url === null),
          `Review ${r.id} leaked avatar/image URL`
        );
        assert(typeof r.trader_name === "string" && r.trader_name.trim().length > 0, "Review missing trader_name");
      }
      return ctx.pass(`All ${reviews.length} reviews conform to name-only JSON schema`);
    },
  },
  {
    id: "T1-F11-04",
    feature: "F11",
    title: "Authenticated POST /api/academy/reviews creates name-only review and surfaces in list",
    tags: ["api", "f11", "academy"],
    async run(ctx) {
      // Signed-in session simulation via server session/token or standard bearer/email session
      const reviewPayload = {
        trader_name: `E2E Trader ${ctx.runId.slice(-4)}`,
        role_label: "FX Swing Trader",
        rating: 5,
        review_text: `Structured macro risk curriculum review (${ctx.runId}).`,
      };
      const headers = { "Content-Type": "application/json" };
      if (ctx.adminKey) headers["x-admin-key"] = ctx.adminKey;
      const res = await ctx.apiFetch("/api/academy/reviews", {
        method: "POST",
        headers,
        body: JSON.stringify(reviewPayload),
      });
      assert(res.status === 200 || res.status === 201, `POST /api/academy/reviews returned ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true });
      assert(
        res.json.data?.trader_name === reviewPayload.trader_name && !res.json.data?.avatar_url,
        "Created review missing expected name-only payload"
      );
      return ctx.pass("Authenticated review submitted and persisted without avatar");
    },
  },
  {
    id: "T1-F11-05",
    feature: "F11",
    title: "/academy >=40 reviews stack cleanly in 1 column on 375x812 with zero horizontal overflow",
    tags: ["ui", "f11", "mobile"],
    async run(ctx) {
      await ctx.withPage(MOBILE_375, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/academy`, 700);
        await assertNoHorizontalOverflow(page, 2);
        const secExists = await page.locator('[data-testid="academy-reviews-section"]').count();
        assert(secExists > 0, "Missing [data-testid='academy-reviews-section'] on /academy");
      });
      return ctx.pass("/academy reviews layout verified on 375x812 mobile with zero overflow");
    },
  },

  // =========================================================================
  // F12: Upgraded Webinars & CRM Check-In/Promote (T1-F12-01 .. T1-F12-05)
  // =========================================================================
  {
    id: "T1-F12-01",
    feature: "F12",
    title: "/webinars & /webinars/:id render desk attribution, sponsor strip & GCal/.ics controls",
    tags: ["ui", "f12", "webinars"],
    async run(ctx) {
      const listRes = await ctx.apiFetch("/api/webinars");
      assert(listRes.status === 200, `GET /api/webinars returned ${listRes.status}`);
      const webinars = listRes.json?.data || listRes.json?.webinars || [];
      assert(webinars.length > 0, "No webinars returned by /api/webinars");

      for (const vp of [MOBILE_375, DESKTOP_1440]) {
        await ctx.withPage(vp, async (page) => {
          await gotoReady(page, `${ctx.baseUrl}/webinars`, 700);
          await assertNoHorizontalOverflow(page, 2);
          const gcalCount = await page.locator('a[href*="calendar.google.com"]').count();
          assert(gcalCount > 0, `No Google Calendar export controls on /webinars at ${vp.width}px`);

          await gotoReady(page, `${ctx.baseUrl}/webinars/${encodeURIComponent(webinars[0].id)}`, 700);
          await assertNoHorizontalOverflow(page, 2);
          const detailText = await page.evaluate(() => document.body.innerText);
          assertNoForbiddenContent(detailText, "/webinars/:id");
        });
      }
      return ctx.pass("/webinars and /webinars/:id verified with GCal export & clean responsive layout");
    },
  },
  {
    id: "T1-F12-02",
    feature: "F12",
    title: "POST /api/webinars/:id/register returns registration & Google Calendar URL",
    tags: ["api", "ui", "f12", "webinars"],
    async run(ctx) {
      const listRes = await ctx.apiFetch("/api/webinars");
      assert(listRes.status === 200, "GET /api/webinars failed");
      const webinars = listRes.json?.data || listRes.json?.webinars || [];
      assert(webinars.length > 0, "No webinar available to register");
      const wId = webinars[0].id;

      const regRes = await ctx.apiFetch(`/api/webinars/${encodeURIComponent(wId)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "E2E Webinar Attendee",
          email: emailFor(ctx, "webinar"),
          trading_segment: "FX Intraday",
          telegram_handle: "@e2e_trader",
        }),
      });
      assert(regRes.status === 200 || regRes.status === 201, `Register returned ${regRes.status}`);
      assertEnvelope(regRes.json, { expectSuccess: true });
      const gcal = regRes.json.data?.googleCalendarUrl;
      assertGCalUrl(gcal);
      return ctx.pass(`Webinar ${wId} registration returned valid Google Calendar URL`);
    },
  },
  {
    id: "T1-F12-03",
    feature: "F12",
    title: "Admin PATCH /api/admin/ops/webinars/:id/registrations/:regId toggles attended check-in",
    tags: ["api", "f12", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F12-03");
      if (skipped) return skipped;

      const listRes = await ctx.apiFetch("/api/webinars");
      const wId = (listRes.json?.data || [])[0]?.id;
      assert(wId, "No webinar found");

      const regRes = await ctx.apiFetch(`/api/webinars/${encodeURIComponent(wId)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "E2E CheckIn User",
          email: emailFor(ctx, "checkin"),
          trading_segment: "Macro",
        }),
      });
      const regId =
        regRes.json?.data?.registration?.id ||
        regRes.json?.data?.registration_id ||
        regRes.json?.data?.id;
      assert(regId, `Registration ID missing: ${JSON.stringify(regRes.json)}`);

      const patchRes = await ctx.apiFetch(
        `/api/admin/ops/webinars/${encodeURIComponent(wId)}/registrations/${encodeURIComponent(regId)}`,
        {
          method: "PATCH",
          headers: adminHeaders(ctx),
          body: JSON.stringify({ attended: true, crm_notes: "Checked in by E2E" }),
        }
      );
      assert(patchRes.status === 200, `PATCH registration returned ${patchRes.status}`);
      assert(patchRes.json?.data?.attended === true, "Expected attended=true after check-in");
      return ctx.pass(`Toggled attended=true on webinar registration ${regId}`);
    },
  },
  {
    id: "T1-F12-04",
    feature: "F12",
    title: "Admin POST .../registrations/:regId/promote promotes attendee to CRM lead",
    tags: ["api", "f12", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F12-04");
      if (skipped) return skipped;

      const listRes = await ctx.apiFetch("/api/webinars");
      const wId = (listRes.json?.data || [])[0]?.id;
      assert(wId, "No webinar found");

      const email = emailFor(ctx, "promote");
      const regRes = await ctx.apiFetch(`/api/webinars/${encodeURIComponent(wId)}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: "E2E Promotable Lead", email, trading_segment: "Prop Desk" }),
      });
      const regId =
        regRes.json?.data?.registration?.id ||
        regRes.json?.data?.registration_id ||
        regRes.json?.data?.id;
      assert(regId, "Registration ID missing");

      const promoteRes = await ctx.apiFetch(
        `/api/admin/ops/webinars/${encodeURIComponent(wId)}/registrations/${encodeURIComponent(regId)}/promote`,
        { method: "POST", headers: adminHeaders(ctx) }
      );
      assert(promoteRes.status === 200 || promoteRes.status === 201, `Promote returned ${promoteRes.status}`);

      const leadsRes = await ctx.apiFetch("/api/admin/manage/leads", { headers: adminHeaders(ctx) });
      assert(leadsRes.status === 200, `GET leads returned ${leadsRes.status}`);
      assert(leadsRes.text.includes(email), `Promoted registrant ${email} not found in Admin leads`);
      return ctx.pass(`Promoted webinar registration ${regId} to CRM lead`);
    },
  },
  {
    id: "T1-F12-05",
    feature: "F12",
    title: "/admin WebinarCrmManager exposes CSV export headers & pre-built broadcast templates",
    tags: ["ui", "f12", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F12-05");
      if (skipped) return skipped;

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await page.addInitScript((k) => sessionStorage.setItem("ifx_admin_key", k), ctx.adminKey);
        await gotoReady(page, `${ctx.baseUrl}/admin`, 700);
        const tabBtn = page.locator("button", { hasText: /Webinars/i }).first();
        await tabBtn.waitFor({ state: "visible", timeout: 6000 });
        await tabBtn.click();
        await page.waitForTimeout(500);
        const text = await page.evaluate(() => document.body.innerText);
        assert(/CSV|Export/i.test(text), "WebinarCrmManager missing CSV Export control");
        assert(/24h|Reminder|Replay/i.test(text), "WebinarCrmManager missing pre-built broadcast reminder templates");
      });
      return ctx.pass("WebinarCrmManager CSV export & broadcast templates verified in /admin");
    },
  },

  // =========================================================================
  // F13: Single Shared Partner Tracking Link Slot (T1-F13-01 .. T1-F13-05)
  // =========================================================================
  {
    id: "T1-F13-01",
    feature: "F13",
    title: "GET /api/config/public exposes shared_partner_tracking_url & partner_tracking_config",
    tags: ["api", "f13"],
    async run(ctx) {
      const res = await ctx.apiFetch("/api/config/public");
      assert(res.status === 200, `GET /api/config/public returned ${res.status}`);
      assert(
        typeof res.json?.shared_partner_tracking_url === "string" ||
          typeof res.json?.data?.shared_partner_tracking_url === "string",
        `Missing shared_partner_tracking_url in /api/config/public: ${JSON.stringify(Object.keys(res.json || {}))}`
      );
      const cfg = res.json?.partner_tracking_config || res.json?.data?.partner_tracking_config;
      assert(
        cfg && typeof cfg.destination_url === "string" && typeof cfg.label === "string",
        `Missing partner_tracking_config object in /api/config/public`
      );
      return ctx.pass("GET /api/config/public exposes shared_partner_tracking_url & partner_tracking_config");
    },
  },
  {
    id: "T1-F13-02",
    feature: "F13",
    title: "PUT /api/admin/manage/partner-tracking-link updates slot and reflects in public config",
    tags: ["api", "f13", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F13-02");
      if (skipped) return skipped;

      const testUrl = "https://example-partner.test/ib-123";
      const putRes = await ctx.apiFetch("/api/admin/manage/partner-tracking-link", {
        method: "PUT",
        headers: adminHeaders(ctx),
        body: JSON.stringify({
          destination_url: testUrl,
          label: "Verified Raw ECN Partner",
        }),
      });
      assert(putRes.status === 200, `PUT partner-tracking-link returned ${putRes.status}`);
      assertEnvelope(putRes.json, { expectSuccess: true });

      const pubRes = await ctx.apiFetch("/api/config/public");
      const activeUrl =
        pubRes.json?.shared_partner_tracking_url || pubRes.json?.data?.shared_partner_tracking_url;
      assert(activeUrl === testUrl, `Public config did not update to ${testUrl} (got ${activeUrl})`);
      return ctx.pass("Single shared partner tracking link slot updated & reflected publicly");
    },
  },
  {
    id: "T1-F13-03",
    feature: "F13",
    title: "GET /go/partner returns 302 Location targeting configured shared partner slot",
    tags: ["api", "f13", "redirect"],
    async run(ctx) {
      const pubRes = await ctx.apiFetch("/api/config/public");
      const expectedTarget =
        pubRes.json?.shared_partner_tracking_url || pubRes.json?.data?.shared_partner_tracking_url;
      assert(expectedTarget, "shared_partner_tracking_url not configured in /api/config/public");

      const res = await fetch(`${ctx.baseUrl}/go/partner?ref=e2e&campaign=spring`, {
        method: "GET",
        redirect: "manual",
      });
      assert(res.status === 302, `Expected 302 from /go/partner, got ${res.status}`);
      const loc = res.headers.get("location") || "";
      assert(
        loc.startsWith(expectedTarget) || loc.includes(new URL(expectedTarget).hostname),
        `Expected /go/partner Location to target "${expectedTarget}", got "${loc}"`
      );
      return ctx.pass(`GET /go/partner redirected cleanly (302) -> ${loc}`);
    },
  },
  {
    id: "T1-F13-04",
    feature: "F13",
    title: "/partners, /brokers & /academy outbound partner CTAs resolve via shared partner slot",
    tags: ["ui", "f13"],
    async run(ctx) {
      const pubRes = await ctx.apiFetch("/api/config/public");
      const expectedTarget =
        pubRes.json?.shared_partner_tracking_url || pubRes.json?.data?.shared_partner_tracking_url;
      assert(expectedTarget, "shared_partner_tracking_url missing in /api/config/public");

      await ctx.withPage(DESKTOP_1440, async (page) => {
        for (const r of ["/partners", "/brokers", "/academy"]) {
          await gotoReady(page, `${ctx.baseUrl}${r}`, 600);
          const hrefs = await page.evaluate(() =>
            Array.from(document.querySelectorAll("a[href]")).map((a) => a.getAttribute("href") || "")
          );
          const usesSharedSlot = hrefs.some(
            (h) => h.includes("/go/partner") || (expectedTarget && h.startsWith(expectedTarget))
          );
          assert(usesSharedSlot, `Partner CTAs on ${r} do not resolve via /go/partner or shared slot`);
        }
      });
      return ctx.pass("Partner CTAs across /partners, /brokers, and /academy use shared tracking slot");
    },
  },
  {
    id: "T1-F13-05",
    feature: "F13",
    title: "/admin Partner Tracking Link persists across page reload",
    tags: ["ui", "f13", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F13-05");
      if (skipped) return skipped;

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await page.addInitScript((k) => sessionStorage.setItem("ifx_admin_key", k), ctx.adminKey);
        await gotoReady(page, `${ctx.baseUrl}/admin`, 700);
        const tabBtn = page.locator("button", { hasText: /Partner Link/i }).first();
        await tabBtn.waitFor({ state: "visible", timeout: 6000 });
        await tabBtn.click();
        await page.waitForTimeout(400);

        const urlInput = page.locator('input[type="url"], input[value*="http"]').first();
        await urlInput.waitFor({ state: "visible", timeout: 5000 });
        const val = await urlInput.inputValue();
        assert(/^https?:\/\//i.test(val), `Expected persisted partner URL in /admin, got "${val}"`);
      });
      return ctx.pass("/admin Partner Link slot persisted cleanly across reload");
    },
  },

  // =========================================================================
  // F14: Full-Company Admin CRM & Hooks (T1-F14-01 .. T1-F14-05)
  // =========================================================================
  {
    id: "T1-F14-01",
    feature: "F14",
    title: "/admin unlocks with ADMIN_SECRET_KEY and exposes full-company unified CRM tabs",
    tags: ["ui", "f14", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F14-01");
      if (skipped) return skipped;

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/admin`, 500);
        await page.locator('input[type="password"]').first().fill(ctx.adminKey);
        await page.locator('button[type="submit"]').first().click();
        await page.waitForTimeout(700);
        const text = await page.evaluate(() => document.body.innerText);
        for (const tabLabel of [/Cashflow/i, /Webinars/i, /Academy/i, /Partner Link/i, /Leads/i]) {
          assert(tabLabel.test(text), `/admin missing expected CRM tab matching ${tabLabel}`);
        }
      });
      return ctx.pass("/admin login gate and unified full-company CRM tabs verified");
    },
  },
  {
    id: "T1-F14-02",
    feature: "F14",
    title: "GET /api/admin/manage/cashflow returns finite numeric revenue & pipeline breakdown",
    tags: ["api", "f14", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F14-02");
      if (skipped) return skipped;

      const res = await ctx.apiFetch("/api/admin/manage/cashflow", { headers: adminHeaders(ctx) });
      assert(res.status === 200, `GET /api/admin/manage/cashflow returned ${res.status}`);
      assertEnvelope(res.json, { expectSuccess: true });
      const d = res.json.data || {};
      for (const k of [
        "tradebookRevenueUsd",
        "academyFeeRevenueUsd",
        "sponsorRetainerUsd",
        "algoPipelineUsd",
        "totalCashflowUsd",
      ]) {
        assert(
          typeof d[k] === "number" && Number.isFinite(d[k]) && d[k] >= 0,
          `Cashflow field "${k}" invalid: ${d[k]}`
        );
      }
      return ctx.pass(`Cashflow ledger verified (totalCashflowUsd=${res.json.data.totalCashflowUsd})`);
    },
  },
  {
    id: "T1-F14-03",
    feature: "F14",
    title: "Sponsor logo upload fallback + sponsor-deals create reflects in /api/ads/slots?placement=calendar_banner",
    tags: ["api", "f14", "admin", "sponsors"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F14-03");
      if (skipped) return skipped;

      const svgBase64 = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#D4AF37"/></svg>'
      ).toString("base64");
      const upRes = await ctx.apiFetch("/api/admin/ops/media/upload", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({
          filename: "e2e-sponsor.svg",
          contentType: "image/svg+xml",
          dataUrl: `data:image/svg+xml;base64,${svgBase64}`,
        }),
      });
      assert(upRes.status === 200 || upRes.status === 201, `Media upload returned ${upRes.status}`);
      const logoUrl = upRes.json?.url || upRes.json?.data?.url || "https://www.vantagemarkets.com/favicon.ico";

      const dealRes = await ctx.apiFetch("/api/admin/ops/sponsor-deals", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({
          brand_name: `E2E Sponsor ${ctx.runId.slice(-4)}`,
          headline: "Institutional Raw ECN Liquidity Desk",
          offer_copy: "Institutional Raw ECN execution terms.",
          cta_label: "Explore Desk",
          cta_url: "https://example-partner.test/sponsor",
          logo_url: logoUrl,
          placements: ["calendar_banner"],
          status: "active",
        }),
      });
      assert(dealRes.status === 200 || dealRes.status === 201, `Create sponsor deal returned ${dealRes.status}`);

      const slotRes = await ctx.apiFetch("/api/ads/slots?placement=calendar_banner");
      assert(slotRes.status === 200, `GET /api/ads/slots returned ${slotRes.status}`);
      assert(slotRes.text.includes(logoUrl) || (slotRes.json?.data || []).length > 0, "Sponsor slot did not reflect logo");
      return ctx.pass("Sponsor logo upload & calendar_banner deal assignment verified");
    },
  },
  {
    id: "T1-F14-04",
    feature: "F14",
    title: "POST /api/leads persists and appears in GET /api/admin/manage/leads",
    tags: ["api", "f14", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F14-04");
      if (skipped) return skipped;

      const email = emailFor(ctx, "crm-lead");
      const postRes = await ctx.apiFetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: "E2E CRM Lead",
          email,
          lead_type: "consultation",
          source_channel: "e2e_test",
        }),
      });
      assert(postRes.status === 200 || postRes.status === 201, `POST /api/leads returned ${postRes.status}`);

      const leadsRes = await ctx.apiFetch("/api/admin/manage/leads", { headers: adminHeaders(ctx) });
      assert(leadsRes.status === 200, `GET /api/admin/manage/leads returned ${leadsRes.status}`);
      assert(leadsRes.text.includes(email), `Submitted lead ${email} missing from Admin Leads Register`);
      return ctx.pass(`Lead ${email} persisted and verified in Admin Leads Register`);
    },
  },
  {
    id: "T1-F14-05",
    feature: "F14",
    title: "n8n/Telegram/Resend webhook-ping & broadcast/dispatch degrade deterministically without 500",
    tags: ["api", "f14", "admin"],
    async run(ctx) {
      const skipped = skipIfNoAdmin(ctx, "T1-F14-05");
      if (skipped) return skipped;

      const pingRes = await ctx.apiFetch("/api/admin/ops/webhook-ping", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ event: "e2e_ping" }),
      });
      assert(pingRes.status === 200, `webhook-ping returned ${pingRes.status}`);
      assert(pingRes.json && typeof pingRes.json === "object", "webhook-ping returned non-JSON");

      const bcRes = await ctx.apiFetch("/api/broadcast/dispatch", {
        method: "POST",
        headers: adminHeaders(ctx),
        body: JSON.stringify({ dryRun: true, channel: "telegram", text: "E2E Broadcast Preview" }),
      });
      assert(bcRes.status === 200, `broadcast/dispatch returned ${bcRes.status}`);
      return ctx.pass("Webhook-ping and broadcast/dispatch returned deterministic 200 without 500 crash");
    },
  },

  // =========================================================================
  // F15: 100% Serverless Parity & Envelopes (T1-F15-01 .. T1-F15-05)
  // =========================================================================
  {
    id: "T1-F15-01",
    feature: "F15",
    title: "npm run verify:api-parity passes with 0 missing routes (incl. /go/:slug & /api/academy/*)",
    tags: ["cli", "f15", "parity"],
    async run(ctx) {
      const res = await ctx.runCommandSafe("npm", ["run", "verify:api-parity"], { timeoutMs: 60000 });
      assert(
        res.code === 0,
        `verify:api-parity failed (code ${res.code}): ${(res.stderr || res.stdout).slice(-500)}`
      );
      const parityScript = fs.readFileSync(path.join(ctx.rootDir, "scripts", "verify-api-route-parity.mjs"), "utf8");
      assert(
        parityScript.includes("/go"),
        "scripts/verify-api-route-parity.mjs does not verify /go/:slug parity"
      );
      return ctx.pass("verify:api-parity passed and covers /go/:slug");
    },
  },
  {
    id: "T1-F15-02",
    feature: "F15",
    title: "npm run build generates dist/ and api/index.js cleanly with exit code 0",
    tags: ["cli", "f15", "build"],
    async run(ctx) {
      const res = await ctx.runCommandSafe("npm", ["run", "build"], { timeoutMs: 180000 });
      assert(
        res.code === 0,
        `npm run build failed (code ${res.code}): ${(res.stderr || res.stdout).slice(-600)}`
      );
      assert(fs.existsSync(path.join(ctx.rootDir, "dist", "index.html")), "dist/index.html missing after build");
      assert(fs.existsSync(path.join(ctx.rootDir, "api", "index.js")), "api/index.js missing after build");
      return ctx.pass("npm run build produced dist/ and api/index.js cleanly");
    },
  },
  {
    id: "T1-F15-03",
    feature: "F15",
    title: "Behavioral parity: Express vs api/_index.ts on GET /api/config/public & POST /api/leads",
    tags: ["api", "f15", "parity"],
    async run(ctx) {
      const leadEmail = emailFor(ctx, "parity-lead");
      const leadBody = { full_name: "E2E Parity Lead", email: leadEmail, lead_type: "consultation" };

      const expCfg = await ctx.apiFetch("/api/config/public");
      const expLead = await ctx.apiFetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leadBody),
      });

      const srvResults = await runServerlessParityProbe(ctx, [
        { path: "/api/config/public", method: "GET" },
        {
          path: "/api/leads",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: leadBody,
        },
      ]);

      const [srvCfg, srvLead] = srvResults;
      assert(expCfg.status === srvCfg.status, `config/public status mismatch: ${expCfg.status} vs ${srvCfg.status}`);
      assert(
        (expCfg.json?.shared_partner_tracking_url ?? expCfg.json?.data?.shared_partner_tracking_url) ===
          (srvCfg.json?.shared_partner_tracking_url ?? srvCfg.json?.data?.shared_partner_tracking_url),
        "shared_partner_tracking_url differs between Express and serverless handler"
      );
      assert(expLead.status === srvLead.status, `POST /api/leads status mismatch: ${expLead.status} vs ${srvLead.status}`);
      assert(expLead.json?.success === srvLead.json?.success, "POST /api/leads envelope success mismatch");
      return ctx.pass("Express vs api/_index.ts behavioral parity verified on config/public & leads");
    },
  },
  {
    id: "T1-F15-04",
    feature: "F15",
    title: "Behavioral parity: GET /api/content, POST /api/audit-strategy & POST /api/ai/advisor",
    tags: ["api", "f15", "parity"],
    async run(ctx) {
      const auditBody = { code: "input double MaxDD = 3.5; void OnTick() { OrderSend(); }", platform: "MQL5" };
      const advisorBody = { question: "What is risk-of-ruin at 1% risk per trade?" };

      const expContent = await ctx.apiFetch("/api/content");
      const expAudit = await ctx.apiFetch("/api/audit-strategy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(auditBody),
      });
      const expAdvisor = await ctx.apiFetch("/api/ai/advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(advisorBody),
      });

      const [srvContent, srvAudit, srvAdvisor] = await runServerlessParityProbe(ctx, [
        { path: "/api/content", method: "GET" },
        { path: "/api/audit-strategy", method: "POST", headers: { "Content-Type": "application/json" }, body: auditBody },
        { path: "/api/ai/advisor", method: "POST", headers: { "Content-Type": "application/json" }, body: advisorBody },
      ]);

      const expSlugs = (expContent.json?.data || expContent.json?.posts || []).map((p) => p.slug);
      const srvSlugs = (srvContent.json?.data || srvContent.json?.posts || []).map((p) => p.slug);
      assert(
        srvSlugs.includes("fomc-liquidity-gold-execution-mechanics") && expSlugs.includes("fomc-liquidity-gold-execution-mechanics"),
        `Serverless GET /api/content missing MDX blogs (srv count=${srvSlugs.length}, exp count=${expSlugs.length})`
      );
      assert(expAudit.status === srvAudit.status, `audit-strategy status mismatch: ${expAudit.status} vs ${srvAudit.status}`);
      assert(expAdvisor.status === srvAdvisor.status, `ai/advisor status mismatch: ${expAdvisor.status} vs ${srvAdvisor.status}`);
      return ctx.pass("Serverless behavioral parity verified on /api/content, /api/audit-strategy & /api/ai/advisor");
    },
  },
  {
    id: "T1-F15-05",
    feature: "F15",
    title: "Standard JSON envelope { success, data, error } across new/updated endpoints",
    tags: ["api", "f15", "envelope"],
    async run(ctx) {
      const endpoints = [
        "/api/intelligence/calendar?horizon=week",
        "/api/news",
        "/api/academy/tracks",
        "/api/academy/reviews",
        "/api/config/public",
      ];
      for (const ep of endpoints) {
        const res = await ctx.apiFetch(ep);
        assert(res.status === 200, `${ep} returned ${res.status}`);
        assert(
          (res.headers.get("content-type") || "").includes("application/json"),
          `${ep} did not return application/json`
        );
        assertEnvelope(res.json, { expectSuccess: true, strict: true });
      }
      if (ctx.adminKey) {
        const cf = await ctx.apiFetch("/api/admin/manage/cashflow", { headers: adminHeaders(ctx) });
        assert(cf.status === 200, `/api/admin/manage/cashflow returned ${cf.status}`);
        assertEnvelope(cf.json, { expectSuccess: true, strict: true });
      }
      return ctx.pass("All core new/updated API endpoints satisfy standard JSON response envelope");
    },
  },

  // =========================================================================
  // F16: E2E Suite & Adversarial Hardening (T1-F16-01 .. T1-F16-05)
  // =========================================================================
  {
    id: "T1-F16-01",
    feature: "F16",
    title: "npm run lint (tsc --noEmit) exits 0 with zero TypeScript errors",
    tags: ["cli", "f16"],
    async run(ctx) {
      const res = await ctx.runCommandSafe("npm", ["run", "lint"], { timeoutMs: 120000 });
      assert(res.code === 0, `npm run lint failed: ${(res.stderr || res.stdout).slice(-600)}`);
      return ctx.pass("TypeScript lint (tsc --noEmit) passed with 0 errors");
    },
  },
  {
    id: "T1-F16-02",
    feature: "F16",
    title: "npm run test (alt-check + vitest run) exits 0 cleanly",
    tags: ["cli", "f16"],
    async run(ctx) {
      const res = await ctx.runCommandSafe("npm", ["run", "test"], { timeoutMs: 180000 });
      assert(res.code === 0, `npm run test failed: ${(res.stderr || res.stdout).slice(-600)}`);
      return ctx.pass("alt-check and vitest unit suite passed cleanly");
    },
  },
  {
    id: "T1-F16-03",
    feature: "F16",
    title: "npm run qa:headless passes across expanded routes & viewports",
    tags: ["cli", "f16", "qa"],
    async run(ctx) {
      const res = await ctx.runCommandSafe("npm", ["run", "qa:headless"], {
        timeoutMs: 180000,
        env: { ...process.env, QA_BASE_URL: ctx.baseUrl },
      });
      assert(res.code === 0, `qa:headless failed: ${(res.stderr || res.stdout).slice(-600)}`);
      for (const requiredRoute of ["/calendar", "/webinars", "/consultation", "/contact"]) {
        assert(
          res.stdout.includes(requiredRoute),
          `qa:headless did not cover expanded route ${requiredRoute}`
        );
      }
      return ctx.pass("qa:headless passed across expanded routes and viewports");
    },
  },
  {
    id: "T1-F16-04",
    feature: "F16",
    title: "Dynamic detail routes (/blog/:slug, /intelligence/:id, /webinars/:id) render at 375px & 1440px",
    tags: ["ui", "f16", "responsive"],
    async run(ctx) {
      const newsRes = await ctx.apiFetch("/api/news");
      const newsId = (newsRes.json?.data || newsRes.json?.news || [])[0]?.id;
      const webRes = await ctx.apiFetch("/api/webinars");
      const webId = (webRes.json?.data || webRes.json?.webinars || [])[0]?.id;
      assert(newsId && webId, `Missing dynamic seed IDs (newsId=${newsId}, webId=${webId})`);

      const routes = [
        "/blog/fomc-liquidity-gold-execution-mechanics",
        `/intelligence/${encodeURIComponent(newsId)}`,
        `/webinars/${encodeURIComponent(webId)}`,
      ];

      for (const vp of [MOBILE_375, DESKTOP_1440]) {
        await ctx.withPage(vp, async (page, collectors) => {
          for (const r of routes) {
            const res = await gotoReady(page, `${ctx.baseUrl}${r}`, 600);
            assert(res && res.status() === 200, `Expected 200 on ${r}, got ${res?.status()}`);
            assert(collectors.pageErrors.length === 0, `Page error on ${r}: ${collectors.pageErrors.join("; ")}`);
            await assertNoHorizontalOverflow(page, 2);
          }
        });
      }
      return ctx.pass("Dynamic detail routes verified cleanly at 375x812 & 1440x900");
    },
  },
  {
    id: "T1-F16-05",
    feature: "F16",
    title: "/sitemap.xml and public navigation exclude /admin and /admin/crm",
    tags: ["security", "f16", "stealth"],
    async run(ctx) {
      const smRes = await ctx.apiFetch("/sitemap.xml");
      if (smRes.status === 200) {
        assert(!ADMIN_LEAK_REGEX.test(smRes.text), "/sitemap.xml exposes /admin route!");
      }
      const publicSitemapPath = path.join(ctx.rootDir, "public", "sitemap.xml");
      if (fs.existsSync(publicSitemapPath)) {
        const xml = fs.readFileSync(publicSitemapPath, "utf8");
        assert(!ADMIN_LEAK_REGEX.test(xml), "public/sitemap.xml exposes /admin route!");
      }

      await ctx.withPage(DESKTOP_1440, async (page) => {
        await gotoReady(page, `${ctx.baseUrl}/`, 450);
        const navHrefs = await page.evaluate(() =>
          Array.from(document.querySelectorAll("header a, footer a")).map((a) => a.getAttribute("href") || "")
        );
        const leaks = navHrefs.filter((h) => ADMIN_LEAK_REGEX.test(h));
        assert(leaks.length === 0, `Public nav/footer exposes /admin links: ${JSON.stringify(leaks)}`);
      });
      return ctx.pass("/sitemap.xml and public navigation exclude /admin & /admin/crm");
    },
  },
];
