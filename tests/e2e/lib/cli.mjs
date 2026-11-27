import path from "node:path";

export class CliArgError extends Error {
  constructor(message) {
    super(message);
    this.name = "CliArgError";
  }
}

const VALID_TIERS = [1, 2, 3, 4];

const VALUE_FLAGS = new Set([
  "tier",
  "base-url",
  "api-url",
  "report-dir",
  "port",
  "timeout-ms",
]);

const BOOLEAN_FLAGS = new Set([
  "boot-server",
  "prod",
  "headed",
  "list",
  "self-test",
  "strict-admin",
  "help",
]);

function normalizeUrlFlag(raw, flagName) {
  if (!raw || typeof raw !== "string") {
    throw new CliArgError(`Flag --${flagName} requires a non-empty URL value.`);
  }
  let parsed;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new CliArgError(`Invalid URL for --${flagName}: "${raw}"`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CliArgError(
      `Unsupported protocol for --${flagName}: "${parsed.protocol}". Expected http: or https:.`
    );
  }
  return parsed.toString().replace(/\/+$/, "");
}

function parseTierList(raw) {
  if (!raw || typeof raw !== "string") {
    throw new CliArgError("Flag --tier requires a value (1|2|3|4|all or comma-separated e.g. 1,3).");
  }
  const parts = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (parts.length === 0) {
    throw new CliArgError("Flag --tier cannot be empty.");
  }

  if (parts.includes("all")) {
    if (parts.length > 1) {
      throw new CliArgError(`Cannot combine "all" with specific tiers in --tier=${raw}.`);
    }
    return [...VALID_TIERS];
  }

  const parsedTiers = [];
  for (const part of parts) {
    if (!/^[1-4]$/.test(part)) {
      throw new CliArgError(
        `Invalid tier "${part}" in --tier=${raw}. Allowed values: 1, 2, 3, 4, all.`
      );
    }
    const num = Number(part);
    if (!parsedTiers.includes(num)) {
      parsedTiers.push(num);
    }
  }
  return parsedTiers;
}

function parsePositiveInt(raw, flagName, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (!raw || !/^\d+$/.test(String(raw).trim())) {
    throw new CliArgError(`Flag --${flagName} must be an integer (got "${raw}").`);
  }
  const num = Number(String(raw).trim());
  if (!Number.isSafeInteger(num) || num < min || num > max) {
    throw new CliArgError(
      `Flag --${flagName} must be between ${min} and ${max} (got "${raw}").`
    );
  }
  return num;
}

export function parseCliArgs(argv = process.argv.slice(2)) {
  const result = {
    tiers: [...VALID_TIERS],
    baseUrl: null,
    apiUrl: null,
    bootServer: false,
    prod: false,
    headed: false,
    list: false,
    selfTest: false,
    reportDir: path.join("scratch", "e2e-reports"),
    strictAdmin: false,
    port: null,
    timeoutMs: 40000,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === "-h" || arg === "--help") {
      result.help = true;
      continue;
    }

    if (!arg.startsWith("--")) {
      throw new CliArgError(`Unexpected positional argument: "${arg}".`);
    }

    const withoutPrefix = arg.slice(2);
    const eqIndex = withoutPrefix.indexOf("=");
    const key = eqIndex === -1 ? withoutPrefix : withoutPrefix.slice(0, eqIndex);
    const inlineValue = eqIndex === -1 ? null : withoutPrefix.slice(eqIndex + 1);

    if (BOOLEAN_FLAGS.has(key)) {
      if (inlineValue !== null) {
        if (inlineValue !== "true" && inlineValue !== "false") {
          throw new CliArgError(`Boolean flag --${key} does not accept value "${inlineValue}".`);
        }
        const boolVal = inlineValue === "true";
        if (key === "boot-server") result.bootServer = boolVal;
        else if (key === "prod") result.prod = boolVal;
        else if (key === "headed") result.headed = boolVal;
        else if (key === "list") result.list = boolVal;
        else if (key === "self-test") result.selfTest = boolVal;
        else if (key === "strict-admin") result.strictAdmin = boolVal;
        else if (key === "help") result.help = boolVal;
      } else {
        if (key === "boot-server") result.bootServer = true;
        else if (key === "prod") result.prod = true;
        else if (key === "headed") result.headed = true;
        else if (key === "list") result.list = true;
        else if (key === "self-test") result.selfTest = true;
        else if (key === "strict-admin") result.strictAdmin = true;
        else if (key === "help") result.help = true;
      }
      continue;
    }

    if (VALUE_FLAGS.has(key)) {
      let val = inlineValue;
      if (val === null) {
        const next = argv[i + 1];
        if (next === undefined || next.startsWith("-")) {
          throw new CliArgError(`Flag --${key} requires a value.`);
        }
        val = next;
        i += 1;
      }

      if (key === "tier") {
        result.tiers = parseTierList(val);
      } else if (key === "base-url") {
        result.baseUrl = normalizeUrlFlag(val, "base-url");
      } else if (key === "api-url") {
        result.apiUrl = normalizeUrlFlag(val, "api-url");
      } else if (key === "report-dir") {
        if (!val.trim()) {
          throw new CliArgError("Flag --report-dir cannot be empty.");
        }
        result.reportDir = val.trim();
      } else if (key === "port") {
        result.port = parsePositiveInt(val, "port", { min: 1, max: 65535 });
      } else if (key === "timeout-ms") {
        result.timeoutMs = parsePositiveInt(val, "timeout-ms", { min: 1000, max: 300000 });
      }
      continue;
    }

    throw new CliArgError(`Unknown CLI flag: "--${key}".`);
  }

  if (result.baseUrl && !result.apiUrl) {
    result.apiUrl = result.baseUrl;
  }

  if (!result.bootServer && !result.list && !result.selfTest && !result.help && !result.baseUrl) {
    throw new CliArgError(
      "Missing target URL: pass --base-url=<url> or use --boot-server (or --list / --self-test / --help)."
    );
  }

  return result;
}

export function printCliUsage() {
  return [
    "IFXTrades Opaque-Box E2E Test Runner",
    "",
    "Usage:",
    "  node tests/e2e/run-e2e.mjs [options]",
    "",
    "Options:",
    "  --tier=1|2|3|4|all   Comma-separated tier numbers or 'all' (default: all)",
    "  --base-url=<url>     Target frontend/API base URL (required unless --boot-server, --list, --self-test, or --help)",
    "  --api-url=<url>      Optional distinct API origin (defaults to --base-url)",
    "  --boot-server        Boot isolated server.ts on a free local port and tear down on exit",
    "  --prod               Run booted server in production mode (dist/server.js or NODE_ENV=production)",
    "  --port=<num>         Explicit port for --boot-server (default: OS-assigned free port)",
    "  --timeout-ms=<num>   Server startup health timeout in ms (default: 40000)",
    "  --headed             Run Chromium in headed mode (default: headless)",
    "  --strict-admin       Fail instead of skipping admin write checks if no admin key is available",
    "  --report-dir=<path>  Directory for e2e-summary.json/md & screenshots (default: scratch/e2e-reports)",
    "  --list               List registered tiers and test IDs without booting server or browser",
    "  --self-test          Verify CLI, assertions, secret scrubber, tier registry, and Chromium binary",
    "  -h, --help           Show this help message",
  ].join("\n");
}
