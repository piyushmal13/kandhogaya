import fs from "node:fs";
import { chromium } from "playwright";

const SILENCED_ANALYTICS_HOSTS = new Set([
  "analytics.google.com",
  "stats.g.doubleclick.net",
  "googletagmanager.com",
  "www.googletagmanager.com",
  "www.google-analytics.com",
]);

export function isSilencedAnalyticsUrl(urlInput) {
  try {
    const parsed = urlInput instanceof URL ? urlInput : new URL(String(urlInput));
    const host = parsed.hostname.toLowerCase();
    if (SILENCED_ANALYTICS_HOSTS.has(host) || host.endsWith(".googletagmanager.com")) {
      return true;
    }
    if (host === "www.google.com" && parsed.pathname.startsWith("/g/collect")) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function checkChromiumAvailable() {
  const executablePath = chromium.executablePath();
  if (!executablePath || !fs.existsSync(executablePath)) {
    return {
      ok: false,
      executablePath: executablePath || "",
      error: `Chromium executable not found at "${executablePath}".`,
    };
  }

  let browser = null;
  try {
    browser = await chromium.launch({ headless: true });
    const version = browser.version();
    return { ok: true, executablePath, version };
  } catch (err) {
    return {
      ok: false,
      executablePath,
      error: err?.message || String(err),
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}

export async function launchE2eBrowser({ headed = false } = {}) {
  return chromium.launch({ headless: !headed });
}

export async function createContextWithGuards(browser, { viewport } = {}) {
  const context = await browser.newContext({
    viewport: viewport || { width: 1440, height: 900 },
  });

  // Silence ONLY external analytics collectors; never mock /api/**, /go/**, or same-origin assets.
  await context.route(
    (url) => isSilencedAnalyticsUrl(url),
    (route) =>
      route.fulfill({
        status: 204,
        contentType: "text/plain",
        body: "",
      })
  );

  return context;
}

export function attachPageCollectors(page, { baseUrl = null, allow404Urls = [] } = {}) {
  let targetOrigin = null;
  if (baseUrl) {
    try {
      targetOrigin = new URL(baseUrl).origin;
    } catch {
      targetOrigin = null;
    }
  }

  const collectors = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
    badResponses: [],
    badStatusAssets: [],
    apiErrors: [],
    reset() {
      collectors.consoleErrors.length = 0;
      collectors.pageErrors.length = 0;
      collectors.failedRequests.length = 0;
      collectors.badResponses.length = 0;
      collectors.badStatusAssets.length = 0;
      collectors.apiErrors.length = 0;
    },
  };

  function isExpected404(urlStr) {
    return allow404Urls.some((pattern) =>
      pattern instanceof RegExp ? pattern.test(urlStr) : urlStr.includes(String(pattern))
    );
  }

  function isSameOrigin(urlStr) {
    if (!targetOrigin) return false;
    try {
      return new URL(urlStr).origin === targetOrigin;
    } catch {
      return false;
    }
  }

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      collectors.consoleErrors.push(msg.text());
    }
  });

  page.on("pageerror", (err) => {
    collectors.pageErrors.push(err?.message || String(err));
  });

  page.on("requestfailed", (request) => {
    const urlStr = request.url();
    if (isSilencedAnalyticsUrl(urlStr)) return;
    const reason = request.failure()?.errorText || "request_failed";
    // Ignore benign aborted analytics or SPA cancelled prefetch
    if (reason === "net::ERR_ABORTED" && !isSameOrigin(urlStr)) return;
    collectors.failedRequests.push({
      url: urlStr,
      method: request.method(),
      resourceType: request.resourceType(),
      reason,
    });
  });

  page.on("response", (response) => {
    const urlStr = response.url();
    const status = response.status();
    const request = response.request();
    const resourceType = request.resourceType();

    if (!targetOrigin && resourceType === "document") {
      try {
        targetOrigin = new URL(urlStr).origin;
      } catch {
        // ignore
      }
    }

    if (isSilencedAnalyticsUrl(urlStr)) return;
    if (status < 400) return;
    if (!isSameOrigin(urlStr)) return;
    if (status === 404 && isExpected404(urlStr)) return;

    let pathname = "";
    try {
      pathname = new URL(urlStr).pathname;
    } catch {
      pathname = "";
    }
    const isApi = pathname.startsWith("/api/");

    collectors.badResponses.push({
      url: urlStr,
      status,
      resourceType,
      isApi,
    });

    if (isApi) {
      collectors.apiErrors.push({
        url: urlStr,
        status,
        method: request.method(),
      });
    } else {
      collectors.badStatusAssets.push({
        url: urlStr,
        status,
        resourceType,
      });
    }
  });

  return collectors;
}
