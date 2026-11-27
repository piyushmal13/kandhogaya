import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { attachPageCollectors, createContextWithGuards } from "./browser.mjs";

export const FORBIDDEN_TERMS_REGEX =
  /chimera|ifxbtcbot|guaranteed\s+returns|equinix|\bny4\b|\bld4\b|\bsg1\b|\bty3\b|founder-expo|ui-avatars\.com/i;

export const TRADINGVIEW_REGEX =
  /tradingview\.com\/tv\.js|tradingview-widget|tradingview\.svg/i;

export const DISCLAIMER_REGEX =
  /do\s+not\s+hold\s+client\s+funds.*broker-dealer/i;

export const ADMIN_LEAK_REGEX = /\/admin(\/crm)?\b/i;

export class AssertionError extends Error {
  constructor(message) {
    super(message);
    this.name = "AssertionError";
  }
}

export function assert(cond, message = "Assertion failed") {
  if (!cond) {
    throw new AssertionError(message);
  }
}

export function assertEnvelope(json, opts = {}) {
  const { expectSuccess, strict = false, requireData = strict, requireErrorKey = strict } = opts;

  assert(
    json !== null && typeof json === "object" && !Array.isArray(json),
    `Expected JSON object envelope, got ${json === null ? "null" : typeof json}`
  );
  assert(
    typeof json.success === "boolean",
    `Expected boolean "success" in API envelope, got ${typeof json.success}`
  );

  if (expectSuccess !== undefined) {
    assert(
      json.success === expectSuccess,
      `Expected envelope success=${expectSuccess}, got ${json.success} (error=${JSON.stringify(json.error)})`
    );
  }

  if (requireData) {
    assert("data" in json, 'Expected "data" property in API envelope.');
  }

  if (requireErrorKey) {
    assert("error" in json, 'Expected "error" property in API envelope.');
  }

  if (json.success === false) {
    assert(
      typeof json.error === "string" && json.error.trim().length > 0,
      `Expected non-empty "error" string when success=false, got ${JSON.stringify(json.error)}`
    );
  }
}

export async function assertNoHorizontalOverflow(page, tolerancePx = 2) {
  const layout = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: Math.max(
      document.documentElement.scrollWidth,
      document.body ? document.body.scrollWidth : 0
    ),
  }));

  assert(
    layout.documentWidth <= layout.viewportWidth + tolerancePx,
    `Horizontal overflow detected: documentWidth=${layout.documentWidth}px > viewportWidth=${layout.viewportWidth}px + ${tolerancePx}px`
  );
  return layout;
}

export async function assertMobileInputFontSize(page, minPx = 16) {
  const violations = await page.evaluate((minFontPx) => {
    const els = Array.from(document.querySelectorAll("input, select, textarea"));
    const bad = [];
    for (const el of els) {
      if (el instanceof HTMLInputElement) {
        const t = (el.type || "text").toLowerCase();
        if (["hidden", "checkbox", "radio", "file", "range", "color"].includes(t)) continue;
      }
      if (el.hasAttribute("disabled")) continue;
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        rect.width === 0 ||
        rect.height === 0
      ) {
        continue;
      }
      const fontSize = parseFloat(style.fontSize || "0");
      if (Number.isFinite(fontSize) && fontSize < minFontPx) {
        bad.push({
          tag: el.tagName.toLowerCase(),
          name: el.getAttribute("name") || el.getAttribute("id") || el.getAttribute("placeholder") || "unnamed",
          fontSize,
        });
      }
    }
    return bad;
  }, minPx);

  assert(
    violations.length === 0,
    `Mobile input font-size below ${minPx}px (iOS zoom risk): ${JSON.stringify(violations)}`
  );
}

export function assertTouchTargetSize(box, minPx = 44) {
  assert(box && typeof box === "object", "Touch target bounding box is missing.");
  assert(
    box.width >= minPx && box.height >= minPx,
    `Touch target too small: ${box.width}x${box.height}px (minimum ${minPx}x${minPx}px)`
  );
}

export function assertNoForbiddenContent(textOrHtml, contextLabel = "content") {
  const str = String(textOrHtml || "");
  const match = str.match(FORBIDDEN_TERMS_REGEX);
  assert(
    !match,
    `Forbidden brand/compliance term "${match?.[0]}" found in ${contextLabel}.`
  );
}

export function assertNoTradingView(htmlOrText, contextLabel = "content") {
  const str = String(htmlOrText || "");
  const match = str.match(TRADINGVIEW_REGEX);
  assert(
    !match,
    `TradingView third-party leak "${match?.[0]}" found in ${contextLabel}.`
  );
}

export function assertComplianceDisclaimer(text, contextLabel = "page") {
  const str = String(text || "");
  assert(
    DISCLAIMER_REGEX.test(str),
    `Permanent non-broker compliance disclaimer missing on ${contextLabel}.`
  );
}

export function assertGCalUrl(href) {
  assert(typeof href === "string" && href.trim().length > 0, "Google Calendar href is empty.");
  let url;
  try {
    url = new URL(href);
  } catch {
    throw new AssertionError(`Invalid Google Calendar URL: "${href}"`);
  }
  assert(
    url.hostname === "calendar.google.com",
    `Expected hostname calendar.google.com, got "${url.hostname}"`
  );
  assert(
    url.pathname === "/calendar/render",
    `Expected pathname /calendar/render, got "${url.pathname}"`
  );
  assert(
    url.searchParams.get("action") === "TEMPLATE",
    `Expected action=TEMPLATE, got "${url.searchParams.get("action")}"`
  );
  const textParam = url.searchParams.get("text");
  assert(
    textParam && textParam.trim().length > 0,
    "Google Calendar URL missing non-empty text parameter."
  );
  const datesParam = url.searchParams.get("dates");
  assert(
    datesParam && /^\d{8}(T\d{6}Z?)?\/\d{8}(T\d{6}Z?)?$/.test(datesParam),
    `Google Calendar URL has invalid dates parameter: "${datesParam}"`
  );
}

export function assertIcsContent(icsText) {
  const text = String(icsText || "");
  assert(text.includes("BEGIN:VCALENDAR"), "ICS missing BEGIN:VCALENDAR");
  assert(text.includes("END:VCALENDAR"), "ICS missing END:VCALENDAR");
  assert(text.includes("BEGIN:VEVENT"), "ICS missing BEGIN:VEVENT");
  assert(text.includes("END:VEVENT"), "ICS missing END:VEVENT");
  assert(/SUMMARY:/i.test(text), "ICS missing SUMMARY:");
  assert(/DTSTART/i.test(text), "ICS missing DTSTART");
  assert(/DTEND/i.test(text), "ICS missing DTEND");
}

export function makeTestContext({
  baseUrl,
  apiUrl,
  adminKey = null,
  strictAdmin = false,
  browser = null,
  reportDir = path.join("scratch", "e2e-reports"),
  runId = "e2e",
  rootDir = process.cwd(),
} = {}) {
  const resolvedApiBase = (apiUrl || baseUrl || "").replace(/\/+$/, "");
  const resolvedBase = (baseUrl || resolvedApiBase).replace(/\/+$/, "");

  async function apiFetch(pathOrUrl, init = {}) {
    const targetUrl = /^https?:\/\//i.test(pathOrUrl)
      ? pathOrUrl
      : `${resolvedApiBase}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;

    const res = await fetch(targetUrl, init);
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    return {
      url: targetUrl,
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      text,
      json,
    };
  }

  async function withPage(viewportOrOpts, fn) {
    assert(browser, "Browser instance is not available in test context.");
    let opts = {};
    if (typeof viewportOrOpts === "function") {
      fn = viewportOrOpts;
    } else if (viewportOrOpts && "width" in viewportOrOpts && "height" in viewportOrOpts) {
      opts = { viewport: viewportOrOpts };
    } else if (viewportOrOpts && typeof viewportOrOpts === "object") {
      opts = viewportOrOpts;
    }

    const context = await createContextWithGuards(browser, {
      viewport: opts.viewport || { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    const collectors = attachPageCollectors(page, {
      baseUrl: resolvedBase,
      allow404Urls: opts.allow404Urls || [],
    });

    try {
      return await fn(page, collectors, context);
    } finally {
      await context.close().catch(() => {});
    }
  }

  function runCommandSafe(cmd, args = [], opts = {}) {
    return new Promise((resolve, reject) => {
      const useShell =
        process.platform === "win32" && (cmd === "npm" || cmd === "npx");
      const child = spawn(cmd, args, {
        cwd: opts.cwd || rootDir,
        env: opts.env || process.env,
        shell: useShell,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });

      let stdout = "";
      let stderr = "";
      const timeoutMs = opts.timeoutMs || 180000;
      const timer = setTimeout(() => {
        try {
          child.kill("SIGKILL");
        } catch {
          // ignore
        }
        reject(new Error(`Command "${cmd} ${args.join(" ")}" timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      child.stdout?.on("data", (d) => {
        stdout += d.toString("utf8");
      });
      child.stderr?.on("data", (d) => {
        stderr += d.toString("utf8");
      });

      child.on("error", (err) => {
        clearTimeout(timer);
        reject(err);
      });

      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ code: code ?? 1, stdout, stderr });
      });
    });
  }

  async function captureFailureScreenshot(page, testId) {
    if (!page) return null;
    try {
      const screenshotsDir = path.resolve(reportDir, "screenshots");
      fs.mkdirSync(screenshotsDir, { recursive: true });
      const safeId = String(testId || "failure").replace(/[^a-zA-Z0-9_-]/g, "_");
      const filePath = path.join(screenshotsDir, `${safeId}.png`);
      await page.screenshot({ path: filePath, fullPage: true });
      return filePath;
    } catch {
      return null;
    }
  }

  return {
    baseUrl: resolvedBase,
    apiUrl: resolvedApiBase,
    adminKey,
    strictAdmin,
    browser,
    reportDir,
    runId,
    rootDir,
    apiFetch,
    withPage,
    runCommandSafe,
    captureFailureScreenshot,
    pass(details = "") {
      return { status: "PASS", details: String(details || "") };
    },
    fail(details = "") {
      return { status: "FAIL", details: String(details || "") };
    },
    skip(reason = "") {
      return { status: "SKIP", details: String(reason || "") };
    },
  };
}
