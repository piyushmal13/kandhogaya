import { chromium } from 'playwright';

const BASE_URL = (process.env.QA_BASE_URL || 'https://www.ifxtrades.com').replace(/\/$/, '');
const BASE_ORIGIN = new URL(BASE_URL).origin;
const ROUTES = [
  '/', '/intelligence', '/tradebook', '/auditor', '/algorithms', '/algorithms/studio',
  '/academy', '/partners', '/brokers', '/admin', '/blog', '/dashboard'
];
const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 834, height: 1112 },
  { name: 'desktop', width: 1440, height: 900 }
];

async function runQA() {
  console.log('Starting responsive browser QA across ' + ROUTES.length + ' routes and ' + VIEWPORTS.length + ' viewports on ' + BASE_URL + '...');
  const browser = await chromium.launch({ headless: true });
  const results = [];

  try {
    for (const viewport of VIEWPORTS) {
      for (const route of ROUTES) {
        const page = await browser.newPage({ viewport: { width: viewport.width, height: viewport.height } });
        const consoleErrors = [];
        const pageErrors = [];

        // The production CSP now permits the three Google Analytics collector hosts.
        // Fulfill telemetry requests locally so smoke tests never emit test page views.
        await page.route("https://analytics.google.com/**", route => route.fulfill({ status: 204, body: "" }));
        await page.route("https://stats.g.doubleclick.net/**", route => route.fulfill({ status: 204, body: "" }));
        await page.route("https://www.google.com/g/collect**", route => route.fulfill({ status: 204, body: "" }));

        // The CI preview intentionally has no live Supabase credentials. Return empty,
        // successful read responses for the external project host so UI resilience can
        // be tested deterministically without reaching or mutating a real workspace.
        await page.route("https://**.supabase.co/**", async route => {
          const request = route.request();
          const isRead = request.method() === "GET" || request.method() === "HEAD";
          await route.fulfill({
            status: isRead ? 200 : 201,
            contentType: "application/json",
            headers: { "content-range": "0-0/*", "access-control-allow-origin": "*" },
            body: "[]"
          });
        });
        page.routeWebSocket("wss://**.supabase.co/**", () => {
          // Realtime transport is external; this smoke suite verifies the UI without a live socket.
        });

        // When running against a local preview server (e.g. vite preview), mock /api/**
        // endpoints with standard envelopes so client-side queries do not 404 in static mode.
        if (BASE_URL.includes("127.0.0.1") || BASE_URL.includes("localhost")) {
          await page.route("**/api/**", async route => {
            const url = route.request().url();
            if (url.includes("/api/intelligence/candles?")) {
              const query = new URL(url).searchParams;
              const candles = Array.from({length:240}, (_,i) => {
                const open = 100 + Math.sin(i/5)*3;
                return {time:1700000000+i*3600,open,close:open,high:open+1,low:open-1,volume:0};
              });
              return route.fulfill({json:{success:true,data:{symbol:query.get("symbol"),timeframe:query.get("tf"),source:"Yahoo Finance",candles}}});
            }
            let body = { success: true, data: [] };
            if (url.includes("/api/admin/session")) {
              body = { success: true, data: { authorized: false, isOwner: false, role: "guest", permissions: [] } };
            } else if (url.includes("/api/news")) {
              body = { success: true, news: [], data: [] };
            } else if (url.includes("/api/public/")) {
              body = { success: true, data: {} };
            }
            await route.fulfill({
              status: 200,
              contentType: "application/json",
              headers: { "access-control-allow-origin": "*" },
              body: JSON.stringify(body)
            });
          });
        }
        const missingResources = [];
        const failedAssets = [];

        page.on('console', message => {
          if (message.type() === 'error' && !/Failed to load resource/i.test(message.text())) consoleErrors.push(message.text());
        });
        page.on('pageerror', error => pageErrors.push(error.message));
        page.on('response', response => {
          if (response.status() === 404) {
            missingResources.push({ url: response.url(), status: response.status(), resourceType: response.request().resourceType() });
          }
        });
        page.on('requestfailed', request => {
          let sameOrigin = false;
          try { sameOrigin = new URL(request.url()).origin === BASE_ORIGIN; } catch { sameOrigin = false; }
          const type = request.resourceType();
          if (sameOrigin && ['document','image','script','stylesheet','font'].includes(type)) {
            failedAssets.push({ url: request.url(), resourceType: type, reason: request.failure()?.errorText || 'request failed' });
          }
        });

        let response = null;
        let lastError = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            response = await page.goto(BASE_URL + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
            await page.waitForTimeout(300);
            lastError = null;
            break;
          } catch (e) {
            lastError = e;
            if (attempt === 1) await page.waitForTimeout(1000);
          }
        }

        if (lastError) {
          results.push({ route, viewport: viewport.name, status: 'CRASH', error: lastError.message, passed: false });
          console.error('[FAIL] ' + viewport.name + ' ' + route + ' -> ' + lastError.message);
          await page.close();
          continue;
        }

        try {
          if (route === "/" && ["localhost","127.0.0.1"].includes(new URL(BASE_URL).hostname)) {
            const input = page.getByLabel(/Describe your rule or request/);
            await input.fill("On GBPUSD hourly, go long when EMA 9 crosses above EMA 21. Use a 1.5% stop. Exit on the opposite cross.",{timeout:12000});
            await page.getByRole("button",{name:"Open in Algo Studio"}).click();
            await page.getByText(/GBPUSD · 1h · Yahoo Finance/).first().waitFor({timeout:12000});
            await page.getByRole("button",{name:"Check rules locally"}).click();
            await page.getByRole("button",{name:"Confirm & backtest"}).click({timeout:6000});
            const report=await page.locator("#ifx-run-report").innerText({timeout:6000});
            if (!report.includes("Price stop 1.5%") || !report.includes("GBPUSD · 1h") || !/[1-9]\d* closed trades/.test(report))
              throw Error("Draft or trades missing: "+report);
            console.log("[Wave4.1] fixture "+viewport.name+" "+report);
            await page.getByLabel("Market",{exact:true}).selectOption("EURUSD");
            if(await page.getByRole("button",{name:"Confirm & backtest"}).count())throw Error("Market mismatch allowed");
          }
          const status = response?.status() ?? 'no-response';
          const bodyText = (await page.locator('body').innerText().catch(() => '')).slice(0, 200000);
          const forbiddenHits = [...new Set(bodyText.match(/\b(CHIMERA|CHIMERA EA|ifxBTCBOT)\b/gi) || [])];
          const title = await page.title();
          const layout = await page.evaluate(() => ({
            viewportWidth: window.innerWidth,
            documentWidth: Math.max(document.documentElement.scrollWidth, document.body?.scrollWidth || 0)
          }));
          const horizontalOverflow = layout.documentWidth > layout.viewportWidth + 2;
          const result = {
            route, viewport: viewport.name, status, title, consoleErrors, pageErrors,
            missingResources, failedAssets,
            horizontalOverflow: horizontalOverflow ? layout : null,
            forbiddenHits,
            passed: status === 200 && consoleErrors.length === 0 && pageErrors.length === 0 &&
              missingResources.length === 0 && failedAssets.length === 0 &&
              !horizontalOverflow && forbiddenHits.length === 0
          };
          results.push(result);
          console.log('[' + (result.passed ? 'PASS' : 'FAIL') + '] ' + viewport.name + ' ' + route +
            ' -> ' + status + '; console: ' + consoleErrors.length + '; page errors: ' + pageErrors.length +
            '; 404s: ' + missingResources.length + '; failed assets: ' + failedAssets.length +
            '; horizontal overflow: ' + (horizontalOverflow ? 'yes' : 'no'));
        } catch (error) {
          results.push({ route, viewport: viewport.name, status: 'CRASH', error: error.message, passed: false });
          console.error('[FAIL] ' + viewport.name + ' ' + route + ' -> ' + error.message);
        } finally {
          await page.close();
        }
      }
    }
  } finally {
    await browser.close();
  }

  const failed = results.filter(result => !result.passed);
  console.log('\n--- RESPONSIVE BROWSER QA SUMMARY ---');
  console.log(JSON.stringify({ totalChecks: results.length, passed: results.length - failed.length, failed: failed.length, failedChecks: failed, results }, null, 2));
  if (failed.length) process.exit(1);
  console.log('All responsive browser smoke checks passed with zero 404 resources.');
}

runQA().catch(error => {
  console.error('Headless QA failed:', error);
  process.exit(1);
});
