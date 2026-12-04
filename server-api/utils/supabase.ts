import dotenv from "dotenv";
dotenv.config();
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import pino from "pino";

const logger = pino({
  transport: {
    target: "pino-pretty",
    options: { colorize: true }
  }
});

const supabaseUrl = 
  process.env.VITE_SUPABASE_URL || 
  process.env.SUPABASE_URL || 
  process.env.NEXT_PUBLIC_SUPABASE_URL || 
  "https://placeholder.supabase.co";
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SERVICE_KEY ||
  process.env.SUPABASE_SECRET_KEY;
const supabaseAnonKey = 
  process.env.VITE_SUPABASE_ANON_KEY || 
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY || 
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 
  "placeholder";

if (!process.env.VITE_SUPABASE_URL && !process.env.SUPABASE_URL) {
  logger.warn("Running in Supabase resilience mode: URL not configured in environment.");
}

const SUPABASE_REQUEST_TIMEOUT_MS = Number(process.env.SUPABASE_TIMEOUT_MS || 2400);
const SUPABASE_CIRCUIT_COOLDOWN_MS = Number(process.env.SUPABASE_CIRCUIT_COOLDOWN_MS || 25000);

let supabaseCircuitOpenUntil = 0;
let lastCircuitWarnAt = 0;

export const isSupabaseCircuitOpen = (): boolean => Date.now() < supabaseCircuitOpenUntil;

export const resetSupabaseCircuitForTests = (): void => {
  supabaseCircuitOpenUntil = 0;
  lastCircuitWarnAt = 0;
};

function createCircuitOpenResponse(reason: string): Response {
  return new Response(
    JSON.stringify({
      message: reason,
      code: "SB_CIRCUIT_OPEN",
      details: reason,
      hint: "Fast-failover active; serving Turso or fallback store",
    }),
    {
      status: 503,
      headers: { "content-type": "application/json" },
    }
  );
}

/**
 * Bounded-latency fetch wrapper for all server-side Supabase clients.
 * Prevents Node/undici's 300s HeadersTimeoutError from cascading into 504 timeouts
 * across Express & Vercel Serverless endpoints.
 */
export async function supabaseTimedFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (urlStr.includes("placeholder.supabase.co")) {
    return createCircuitOpenResponse("Supabase placeholder URL configured");
  }
  if (isSupabaseCircuitOpen()) {
    return createCircuitOpenResponse("Supabase circuit breaker active");
  }

  const controller = new AbortController();
  const externalSignal = init?.signal;
  let onExternalAbort: (() => void) | null = null;
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      onExternalAbort = () => controller.abort(externalSignal.reason);
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    controller.abort(
      new DOMException(`Supabase request timed out after ${SUPABASE_REQUEST_TIMEOUT_MS}ms`, "TimeoutError")
    );
  }, SUPABASE_REQUEST_TIMEOUT_MS);

  try {
    const res = await globalThis.fetch(input, { ...init, signal: controller.signal });
    if (res.status >= 502 && res.status <= 526) {
      supabaseCircuitOpenUntil = Date.now() + SUPABASE_CIRCUIT_COOLDOWN_MS;
      if (Date.now() - lastCircuitWarnAt > 15_000) {
        lastCircuitWarnAt = Date.now();
        logger.warn({ status: res.status }, "Supabase upstream gateway error; opening 25s circuit breaker");
      }
    } else {
      supabaseCircuitOpenUntil = 0;
    }
    return res;
  } catch (err: any) {
    if (externalSignal?.aborted) {
      throw err;
    }
    supabaseCircuitOpenUntil = Date.now() + SUPABASE_CIRCUIT_COOLDOWN_MS;
    if (Date.now() - lastCircuitWarnAt > 15_000) {
      lastCircuitWarnAt = Date.now();
      logger.warn(
        { error: err?.message || "timeout" },
        "Supabase REST unreachable or timed out; opening 25s circuit breaker"
      );
    }
    return createCircuitOpenResponse(err?.message || "Supabase upstream timeout");
  } finally {
    clearTimeout(timer);
    if (externalSignal && onExternalAbort) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey || supabaseAnonKey,
  {
    global: { fetch: supabaseTimedFetch },
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  }
);

export const createAuthedClient = (token: string) => createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    global: {
      headers: { Authorization: `Bearer ${token}` },
      fetch: supabaseTimedFetch,
    },
    auth: { persistSession: false, autoRefreshToken: false }
  }
);

/**
 * Executes a Supabase query with built-in retry logic and structured logging.
 * Fails fast on timeouts or open circuit breaker to keep Serverless latency bounded.
 */
export async function safeQuery<T>(
  queryFn: () => any,
  context: string,
  retries = 3
): Promise<T> {
  let lastError: any;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const result = await queryFn();
      const data = result?.data;
      const error = result?.error;
      
      if (error) {
        lastError = error;
        if (error.code === "SB_CIRCUIT_OPEN") {
          break;
        }
        // Only retry on potential transient errors (e.g. 5xx, network)
        if (error.code && !error.code.startsWith('5') && error.code !== 'PGRST116') {
          break; 
        }
        logger.warn({ attempt, context, error: error.message }, "Supabase query attempt failed");
        if (attempt < retries) await new Promise(r => setTimeout(r, 100 * attempt));
        continue;
      }

      return data as T;
    } catch (err: any) {
      lastError = err;
      logger.error({ attempt, context, err: err.message }, "Supabase query exception");
      if (err?.name === "TimeoutError" || err?.name === "AbortError") {
        break;
      }
      if (attempt < retries) await new Promise(r => setTimeout(r, 200 * attempt));
    }
  }

  logger.error({ context, lastError }, "Supabase query failed all attempts");
  throw lastError || new Error(`Query failed: ${context}`);
}
