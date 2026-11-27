import fs from "node:fs";
import path from "node:path";

const ENV_SECRET_KEYS = [
  "E2E_ADMIN_KEY",
  "ADMIN_SECRET_KEY",
  "TINYFISH_API_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "GROQ_API_KEY",
  "RESEND_API_KEY",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "RAZORPAY_KEY_SECRET",
  "JWT_SECRET",
  "CRON_SECRET",
  "TELEGRAM_BOT_TOKEN",
  "CLOUDINARY_API_SECRET",
  "UNSPLASH_SECRET_KEY",
];

function collectSecrets(secretsToScrub = []) {
  const set = new Set();
  for (const s of secretsToScrub) {
    if (typeof s === "string" && s.trim().length >= 4) {
      set.add(s.trim());
    }
  }
  for (const envKey of ENV_SECRET_KEYS) {
    const val = process.env[envKey];
    if (typeof val === "string" && val.trim().length >= 6) {
      set.add(val.trim());
    }
  }
  // Scrub longest strings first to prevent partial prefix masking issues
  return [...set].sort((a, b) => b.length - a.length);
}

export function scrubSecrets(text, secrets = []) {
  if (text === null || text === undefined) return "";
  let out = String(text);
  const allSecrets = collectSecrets(secrets);
  for (const secret of allSecrets) {
    if (out.includes(secret)) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

function scrubDeep(value, secrets) {
  if (typeof value === "string") {
    return scrubSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubDeep(item, secrets));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = scrubDeep(v, secrets);
    }
    return out;
  }
  return value;
}

function escapeMdCell(value) {
  return String(value ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\r?\n/g, " ")
    .trim();
}

export function writeE2eReports({
  reportDir = path.join("scratch", "e2e-reports"),
  summary = {},
  results = [],
  secretsToScrub = [],
} = {}) {
  const resolvedDir = path.resolve(reportDir);
  fs.mkdirSync(resolvedDir, { recursive: true });

  const cleanSummary = scrubDeep(summary, secretsToScrub);
  const cleanResults = scrubDeep(results, secretsToScrub);

  const jsonPath = path.join(resolvedDir, "e2e-summary.json");
  const mdPath = path.join(resolvedDir, "e2e-summary.md");

  fs.writeFileSync(
    jsonPath,
    JSON.stringify({ summary: cleanSummary, results: cleanResults }, null, 2),
    "utf8"
  );

  const total = cleanResults.length;
  const passed = cleanResults.filter((r) => r.status === "PASS").length;
  const failed = cleanResults.filter((r) => r.status === "FAIL").length;
  const skipped = cleanResults.filter((r) => r.status === "SKIP").length;
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(1) : "0.0";

  const tierMap = new Map();
  for (const r of cleanResults) {
    const key = `Tier ${r.tier ?? "?"}`;
    if (!tierMap.has(key)) {
      tierMap.set(key, { total: 0, pass: 0, fail: 0, skip: 0 });
    }
    const bucket = tierMap.get(key);
    bucket.total += 1;
    if (r.status === "PASS") bucket.pass += 1;
    else if (r.status === "FAIL") bucket.fail += 1;
    else bucket.skip += 1;
  }

  const lines = [
    "# IFXTrades Opaque-Box E2E Test Report",
    "",
    `- **Run ID**: \`${cleanSummary.runId || "unknown"}\``,
    `- **Timestamp**: ${cleanSummary.timestamp || new Date().toISOString()}`,
    `- **Target Base URL**: ${cleanSummary.baseUrl || "N/A"}`,
    `- **Target API URL**: ${cleanSummary.apiUrl || "N/A"}`,
    `- **Server Mode**: ${cleanSummary.serverMode || "external"}`,
    `- **Duration**: ${cleanSummary.durationMs ?? 0} ms`,
    "",
    "## Summary",
    "",
    "| Total | Passed | Failed | Skipped | Pass Rate |",
    "|------:|-------:|-------:|--------:|----------:|",
    `| ${total} | ${passed} | ${failed} | ${skipped} | ${passRate}% |`,
    "",
    "## Tier Breakdown",
    "",
    "| Tier | Total | Passed | Failed | Skipped |",
    "|------|------:|-------:|-------:|--------:|",
  ];

  for (const [tierLabel, counts] of tierMap.entries()) {
    lines.push(
      `| ${tierLabel} | ${counts.total} | ${counts.pass} | ${counts.fail} | ${counts.skip} |`
    );
  }

  const failures = cleanResults.filter((r) => r.status === "FAIL");
  if (failures.length > 0) {
    lines.push("", "## Failures", "");
    for (const f of failures) {
      lines.push(`### ${f.id} — ${f.title || ""}`);
      lines.push(`- **Feature**: ${f.feature || "N/A"}`);
      lines.push(`- **Details**: ${f.details || "No details provided"}`);
      if (f.screenshot) {
        lines.push(`- **Screenshot**: \`${f.screenshot}\``);
      }
      lines.push("");
    }
  }

  lines.push("", "## All Test Results", "");
  lines.push("| ID | Tier | Feature | Status | Duration (ms) | Details |");
  lines.push("|----|------|---------|--------|--------------:|---------|");
  for (const r of cleanResults) {
    lines.push(
      `| ${escapeMdCell(r.id)} | ${escapeMdCell(r.tier)} | ${escapeMdCell(r.feature)} | ${escapeMdCell(r.status)} | ${r.durationMs ?? 0} | ${escapeMdCell((r.details || "").slice(0, 180))} |`
    );
  }
  lines.push("");

  const mdContent = scrubSecrets(lines.join("\n"), secretsToScrub);
  fs.writeFileSync(mdPath, mdContent, "utf8");

  return { jsonPath, mdPath };
}
