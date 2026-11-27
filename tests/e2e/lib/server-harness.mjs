import crypto from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import dotenv from "dotenv";
import { scrubSecrets } from "./report.mjs";

function readEnvFileInMemory(rootDir) {
  const envPath = path.join(rootDir, ".env");
  if (!fs.existsSync(envPath)) return {};
  try {
    const raw = fs.readFileSync(envPath, "utf8");
    return dotenv.parse(raw);
  } catch {
    return {};
  }
}

export function resolveRuntimeAdminKey({ rootDir = process.cwd(), allowEphemeral = false } = {}) {
  const fromEnv = (process.env.E2E_ADMIN_KEY || process.env.ADMIN_SECRET_KEY || "").trim();
  if (fromEnv.length >= 8) {
    return fromEnv;
  }

  const parsedEnv = readEnvFileInMemory(rootDir);
  const fromFile = (parsedEnv.E2E_ADMIN_KEY || parsedEnv.ADMIN_SECRET_KEY || "").trim();
  if (fromFile.length >= 8) {
    return fromFile;
  }

  if (allowEphemeral) {
    return crypto.randomBytes(16).toString("hex");
  }

  return null;
}

export async function findFreePort(host = "127.0.0.1") {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, host, () => {
      const addr = srv.address();
      if (!addr || typeof addr === "string") {
        srv.close(() => reject(new Error("Failed to determine ephemeral TCP port.")));
        return;
      }
      const { port } = addr;
      srv.close((closeErr) => {
        if (closeErr) reject(closeErr);
        else resolve(port);
      });
    });
  });
}

async function terminateProcessTree(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  const pid = child.pid;
  const waitForExit = (ms) =>
    new Promise((resolve) => {
      if (child.exitCode !== null || child.signalCode !== null) {
        resolve(true);
        return;
      }
      const timer = setTimeout(() => {
        child.removeListener("exit", onExit);
        resolve(false);
      }, ms);
      function onExit() {
        clearTimeout(timer);
        resolve(true);
      }
      child.once("exit", onExit);
    });

  if (process.platform === "win32" && pid) {
    await new Promise((resolve) => {
      const killer = spawn("taskkill", ["/PID", String(pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
      killer.on("error", () => resolve());
      killer.on("exit", () => resolve());
    });
    const exited = await waitForExit(3000);
    if (!exited) {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
      await waitForExit(1500);
    }
  } else {
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
    const exited = await waitForExit(3000);
    if (!exited) {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
      await waitForExit(1500);
    }
  }

  child.stdout?.destroy();
  child.stderr?.destroy();
}

export async function startE2eServer({
  prod = false,
  port = null,
  adminKey = null,
  timeoutMs = 40000,
  rootDir = process.cwd(),
} = {}) {
  const resolvedPort = port ?? (await findFreePort("127.0.0.1"));
  const resolvedAdminKey =
    (adminKey && String(adminKey).trim().length >= 8 ? String(adminKey).trim() : null) ||
    resolveRuntimeAdminKey({ rootDir, allowEphemeral: true });

  const distServerPath = path.join(rootDir, "dist", "server.js");
  const tsxCliPath = path.join(rootDir, "node_modules", "tsx", "dist", "cli.mjs");
  const serverTsPath = path.join(rootDir, "server.ts");

  let entryArgs;
  if (prod && fs.existsSync(distServerPath)) {
    entryArgs = [distServerPath];
  } else {
    if (!fs.existsSync(tsxCliPath)) {
      throw new Error(`tsx CLI not found at "${tsxCliPath}". Run npm install first.`);
    }
    entryArgs = [tsxCliPath, serverTsPath];
  }

  const childEnv = {
    ...process.env,
    PORT: String(resolvedPort),
    NODE_ENV: prod ? "production" : "development",
    ADMIN_SECRET_KEY: resolvedAdminKey,
  };

  const child = spawn(process.execPath, entryArgs, {
    cwd: rootDir,
    env: childEnv,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });

  const logs = [];
  const MAX_LOG_LINES = 80;
  const pushChunk = (streamName, chunk) => {
    const text = scrubSecrets(chunk.toString("utf8"), [resolvedAdminKey]);
    for (const line of text.split(/\r?\n/)) {
      if (line.trim()) {
        logs.push(`[${streamName}] ${line}`);
        if (logs.length > MAX_LOG_LINES) logs.shift();
      }
    }
  };

  child.stdout?.on("data", (chunk) => pushChunk("stdout", chunk));
  child.stderr?.on("data", (chunk) => pushChunk("stderr", chunk));

  let earlyExitError = null;
  const onEarlyExit = (code, signal) => {
    earlyExitError = new Error(
      `Booted server exited prematurely (code=${code}, signal=${signal}).`
    );
  };
  child.once("exit", onEarlyExit);

  const baseUrl = `http://127.0.0.1:${resolvedPort}`;
  const healthUrl = `${baseUrl}/api/health`;
  const deadline = Date.now() + timeoutMs;
  let lastPollError = null;

  try {
    while (Date.now() < deadline) {
      if (earlyExitError) {
        throw earlyExitError;
      }
      try {
        const res = await fetch(healthUrl, {
          method: "GET",
          signal: AbortSignal.timeout(2000),
        });
        if (res.status === 200) {
          child.removeListener("exit", onEarlyExit);
          let stopped = false;
          return {
            baseUrl,
            apiUrl: baseUrl,
            port: resolvedPort,
            adminKey: resolvedAdminKey,
            pid: child.pid,
            mode: prod ? "production" : "development",
            async stop() {
              if (stopped) return;
              stopped = true;
              await terminateProcessTree(child);
            },
          };
        }
        lastPollError = `HTTP ${res.status}`;
      } catch (err) {
        lastPollError = err?.message || String(err);
      }

      await new Promise((r) => setTimeout(r, 250));
    }

    throw new Error(
      `Timed out waiting for ${healthUrl} to return HTTP 200 within ${timeoutMs}ms (last error: ${lastPollError}).`
    );
  } catch (err) {
    await terminateProcessTree(child);
    const tail = logs.length > 0 ? `\nServer output tail:\n${logs.join("\n")}` : "";
    throw new Error(`${err.message}${tail}`);
  }
}
