import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CliArgError, parseCliArgs, printCliUsage } from "./lib/cli.mjs";
import { resolveRuntimeAdminKey, startE2eServer } from "./lib/server-harness.mjs";
import { checkChromiumAvailable, launchE2eBrowser } from "./lib/browser.mjs";
import {
  assert,
  assertComplianceDisclaimer,
  assertEnvelope,
  assertGCalUrl,
  assertIcsContent,
  assertNoForbiddenContent,
  assertNoTradingView,
  assertTouchTargetSize,
  makeTestContext,
} from "./lib/assertions.mjs";
import { scrubSecrets, writeE2eReports } from "./lib/report.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..", "..");

const TIER_FILES = {
  1: "./tiers/tier1-smoke.e2e.mjs",
  2: "./tiers/tier2-journeys.e2e.mjs",
  3: "./tiers/tier3-api-crm.e2e.mjs",
  4: "./tiers/tier4-responsive-compliance.e2e.mjs",
};

async function loadTiers(tierNumbers, { allowMissing = false } = {}) {
  const loaded = [];
  const seenIds = new Set();

  for (const tierNum of tierNumbers) {
    const rel = TIER_FILES[tierNum];
    if (!rel) {
      throw new CliArgError(`Unsupported tier number: ${tierNum}`);
    }
    const moduleUrl = new URL(rel, import.meta.url);
    const modulePath = fileURLToPath(moduleUrl);

    if (!fs.existsSync(modulePath)) {
      if (allowMissing) {
        loaded.push({
          tierNumber: tierNum,
          tierName: `Tier ${tierNum} (not yet implemented)`,
          missing: true,
          tests: [],
        });
        continue;
      }
      throw new Error(
        `Tier ${tierNum} module not found at "${modulePath}".`
      );
    }

    const mod = await import(moduleUrl.href);
    assert(
      mod.tierNumber === tierNum,
      `Tier module "${rel}" exported tierNumber=${mod.tierNumber}, expected ${tierNum}.`
    );
    assert(
      typeof mod.tierName === "string" && mod.tierName.trim().length > 0,
      `Tier module "${rel}" missing tierName.`
    );
    assert(
      Array.isArray(mod.tests),
      `Tier module "${rel}" must export a tests array.`
    );

    for (const testCase of mod.tests) {
      assert(
        testCase && typeof testCase.id === "string" && testCase.id.trim().length > 0,
        `Tier ${tierNum} contains a test without a valid string id.`
      );
      assert(
        !seenIds.has(testCase.id),
        `Duplicate test ID detected across tiers: "${testCase.id}".`
      );
      assert(
        typeof testCase.run === "function",
        `Test "${testCase.id}" in Tier ${tierNum} is missing a run() function.`
      );
      seenIds.add(testCase.id);
    }

    loaded.push({
      tierNumber: mod.tierNumber,
      tierName: mod.tierName,
      missing: false,
      tests: mod.tests,
    });
  }

  return loaded;
}

async function runSelfTest() {
  const checks = [];

  // 1. CLI parser checks
  const parsedBoot = parseCliArgs(["--boot-server", "--tier=1,3", "--headed"]);
  assert(parsedBoot.bootServer === true && parsedBoot.headed === true);
  assert(JSON.stringify(parsedBoot.tiers) === JSON.stringify([1, 3]));

  let rejectedInvalidFlag = false;
  try {
    parseCliArgs(["--unknown-flag"]);
  } catch (err) {
    rejectedInvalidFlag = err instanceof CliArgError;
  }
  assert(rejectedInvalidFlag, "CLI parser failed to throw CliArgError on --unknown-flag");

  let rejectedMissingUrl = false;
  try {
    parseCliArgs(["--tier=1"]);
  } catch (err) {
    rejectedMissingUrl = err instanceof CliArgError;
  }
  assert(rejectedMissingUrl, "CLI parser failed to reject missing --base-url when !bootServer");
  checks.push({ name: "cliParser", ok: true });

  // 2. Assertion helpers checks
  assertEnvelope({ success: true, data: { ok: true }, error: null }, { expectSuccess: true, strict: true });
  assertGCalUrl(
    "https://calendar.google.com/calendar/render?action=TEMPLATE&text=US+CPI&dates=20261127T133000Z/20261127T143000Z"
  );
  assertIcsContent(
    "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:FOMC\r\nDTSTART:20261127T190000Z\r\nDTEND:20261127T200000Z\r\nEND:VEVENT\r\nEND:VCALENDAR"
  );
  assertNoForbiddenContent("IFXTrades Institutional Desk Telemetry");
  assertNoTradingView("<div>Lightweight Charts Canvas</div>");
  assertComplianceDisclaimer(
    "We do not hold client funds, execute retail orders, or act as a broker-dealer."
  );
  assertTouchTargetSize({ width: 44, height: 44 });
  checks.push({ name: "assertions", ok: true });

  // 3. Secret scrubbing check
  const fakeSecret = "super_secret_e2e_key_987654";
  const scrubbed = scrubSecrets(`Header x-admin-key=${fakeSecret}`, [fakeSecret]);
  assert(!scrubbed.includes(fakeSecret) && scrubbed.includes("[REDACTED]"), "Secret scrubber failed");
  checks.push({ name: "secretScrubber", ok: true });

  // 4. Tier registry discovery
  const tiers = await loadTiers([1, 2, 3, 4], { allowMissing: true });
  const totalDiscovered = tiers.reduce((acc, t) => acc + t.tests.length, 0);
  const missingTiers = tiers.filter((t) => t.missing).map((t) => t.tierNumber);
  checks.push({
    name: "tierRegistry",
    ok: true,
    loadedTiers: tiers.filter((t) => !t.missing).map((t) => t.tierNumber),
    pendingTiers: missingTiers,
    discoveredTests: totalDiscovered,
  });

  // 5. Playwright + Chromium availability check
  const chromiumStatus = await checkChromiumAvailable();
  checks.push({ name: "chromium", ...chromiumStatus });

  const allOk = checks.every((c) => c.ok);
  console.log(JSON.stringify({ selfTest: allOk ? "PASS" : "FAIL", checks }, null, 2));
  return allOk ? 0 : 1;
}

async function runList(tiersRequested) {
  const tiers = await loadTiers(tiersRequested, { allowMissing: true });
  const output = tiers.map((t) => ({
    tier: t.tierNumber,
    name: t.tierName,
    missing: t.missing,
    count: t.tests.length,
    tests: t.tests.map((tc) => ({
      id: tc.id,
      feature: tc.feature || "",
      title: tc.title || "",
    })),
  }));
  console.log(JSON.stringify({ tiers: output }, null, 2));
  return 0;
}

async function main() {
  let opts;
  try {
    opts = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    if (err instanceof CliArgError) {
      console.error(`[CLI ERROR] ${err.message}\n`);
      console.error(printCliUsage());
      return 2;
    }
    throw err;
  }

  if (opts.help) {
    console.log(printCliUsage());
    return 0;
  }

  if (opts.selfTest) {
    return await runSelfTest();
  }

  if (opts.list) {
    return await runList(opts.tiers);
  }

  let loadedTiers;
  try {
    loadedTiers = await loadTiers(opts.tiers, { allowMissing: false });
  } catch (err) {
    console.error(`[INIT ERROR] ${err.message}`);
    return 2;
  }

  const runId = `e2e_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
  const adminKey = resolveRuntimeAdminKey({
    rootDir: ROOT_DIR,
    allowEphemeral: opts.bootServer,
  });

  let bootedServer = null;
  let browser = null;
  let cleaningUp = false;

  const cleanup = async () => {
    if (cleaningUp) return;
    cleaningUp = true;
    if (browser) {
      await browser.close().catch(() => {});
      browser = null;
    }
    if (bootedServer) {
      await bootedServer.stop().catch(() => {});
      bootedServer = null;
    }
  };

  const onSignal = async (signal) => {
    console.error(`\n[E2E] Received ${signal}, shutting down cleanly...`);
    await cleanup();
    process.exit(1);
  };
  process.on("SIGINT", onSignal);
  process.on("SIGTERM", onSignal);

  const startedAt = Date.now();
  const secretsToScrub = adminKey ? [adminKey] : [];

  try {
    if (opts.bootServer) {
      try {
        bootedServer = await startE2eServer({
          prod: opts.prod,
          port: opts.port,
          adminKey,
          timeoutMs: opts.timeoutMs,
          rootDir: ROOT_DIR,
        });
      } catch (err) {
        console.error(`[SERVER BOOT FAILED] ${scrubSecrets(err.message, secretsToScrub)}`);
        return 1;
      }
    }

    const effectiveBaseUrl = bootedServer ? bootedServer.baseUrl : opts.baseUrl;
    const effectiveApiUrl = bootedServer ? bootedServer.apiUrl : opts.apiUrl;

    try {
      browser = await launchE2eBrowser({ headed: opts.headed });
    } catch (err) {
      console.error(`[BROWSER INIT FAILED] ${err?.message || String(err)}`);
      return 2;
    }

    const ctx = makeTestContext({
      baseUrl: effectiveBaseUrl,
      apiUrl: effectiveApiUrl,
      adminKey: bootedServer ? bootedServer.adminKey : adminKey,
      strictAdmin: opts.strictAdmin,
      browser,
      reportDir: opts.reportDir,
      runId,
      rootDir: ROOT_DIR,
    });

    const results = [];
    for (const tier of loadedTiers) {
      console.log(`\n=== Tier ${tier.tierNumber}: ${tier.tierName} (${tier.tests.length} tests) ===`);
      for (const testCase of tier.tests) {
        const t0 = Date.now();
        let outcome;
        try {
          outcome = await testCase.run(ctx);
          if (!outcome || !["PASS", "FAIL", "SKIP"].includes(outcome.status)) {
            outcome = {
              status: "FAIL",
              details: `Invalid test outcome returned: ${JSON.stringify(outcome)}`,
            };
          }
        } catch (err) {
          outcome = {
            status: "FAIL",
            details: err?.message || String(err),
          };
        }

        if (opts.strictAdmin && outcome.status === "SKIP" && /admin/i.test(outcome.details || "")) {
          outcome = {
            status: "FAIL",
            details: `Strict admin mode disallowed skip: ${outcome.details}`,
          };
        }

        const durationMs = outcome.durationMs ?? Date.now() - t0;
        const cleanDetails = scrubSecrets(outcome.details || "", secretsToScrub);
        const record = {
          id: testCase.id,
          tier: tier.tierNumber,
          feature: testCase.feature || "",
          title: testCase.title || "",
          status: outcome.status,
          durationMs,
          details: cleanDetails,
          screenshot: outcome.screenshot || null,
        };
        results.push(record);
        console.log(
          `[${record.status}] ${record.id} (${durationMs}ms)${cleanDetails ? ` - ${cleanDetails.slice(0, 140)}` : ""}`
        );
      }
    }

    const totalDuration = Date.now() - startedAt;
    const passed = results.filter((r) => r.status === "PASS").length;
    const failed = results.filter((r) => r.status === "FAIL").length;
    const skipped = results.filter((r) => r.status === "SKIP").length;

    const summary = {
      runId,
      timestamp: new Date().toISOString(),
      baseUrl: effectiveBaseUrl,
      apiUrl: effectiveApiUrl,
      serverMode: bootedServer ? bootedServer.mode : "external",
      durationMs: totalDuration,
      total: results.length,
      passed,
      failed,
      skipped,
    };

    const { jsonPath, mdPath } = writeE2eReports({
      reportDir: opts.reportDir,
      summary,
      results,
      secretsToScrub,
    });

    console.log(
      `\nE2E Complete: ${passed}/${results.length} PASS, ${failed} FAIL, ${skipped} SKIP (${totalDuration}ms)`
    );
    console.log(`Reports written to:\n  - ${jsonPath}\n  - ${mdPath}`);

    return failed > 0 ? 1 : 0;
  } finally {
    process.removeListener("SIGINT", onSignal);
    process.removeListener("SIGTERM", onSignal);
    await cleanup();
  }
}

main()
  .then((code) => {
    process.exit(code);
  })
  .catch((err) => {
    console.error("[E2E FATAL]", err?.message || err);
    process.exit(2);
  });
