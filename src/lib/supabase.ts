import { createClient } from '@supabase/supabase-js';
import { getApiBaseUrl } from './installApiBase';

const getSupabaseConfig = () => {
  const isNode = typeof globalThis.process !== 'undefined' && globalThis.process.env;
  const procEnv = isNode ? globalThis.process.env : {};

  // Literal import.meta.env.VITE_* property access is required so Vite statically
  // inlines Cloudflare Pages build-time environment variables into dist/assets/*.js.
  const viteUrl =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_SUPABASE_URL as string | undefined)
      : undefined;
  const viteAnonKey =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
      : undefined;

  const apiBase =
    (typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : undefined) || getApiBaseUrl();

  // In browser production (split-origin), route Supabase Auth & REST through our
  // first-party `/sb` reverse proxy (`https://api.ifxtrades.com/sb`) so the
  // upstream `*.supabase.co` origin is never exposed in client network traffic.
  const firstPartyProxyUrl =
    typeof window !== "undefined" && apiBase && apiBase.trim().startsWith("http")
      ? `${apiBase.trim().replace(/\/+$/, "")}/sb`
      : undefined;

  const injectedUrl =
    (globalThis as any)._SUPABASE_URL ||
    firstPartyProxyUrl ||
    viteUrl ||
    procEnv.VITE_SUPABASE_URL ||
    procEnv.SUPABASE_URL;

  const injectedKey =
    (globalThis as any)._SUPABASE_ANON_KEY ||
    viteAnonKey ||
    procEnv.VITE_SUPABASE_ANON_KEY ||
    procEnv.SUPABASE_ANON_KEY;

  if (typeof window !== "undefined") {
    // Client-side: Connect directly to Supabase
    // This resolves CORS and Vercel routing proxy issues in production.
    const isVercelOrProd =
      window.location.hostname === "ifxtrades.com" ||
      window.location.hostname === "www.ifxtrades.com" ||
      window.location.hostname.endsWith(".vercel.app");

    // We no longer route through /supabase-proxy because it causes 
    // network failures on the live deployment. Direct connection is the robust standard.
  }

  if (!injectedUrl || injectedUrl.includes('placeholder')) {
    console.warn("⚠️ [INSTITUTIONAL DIAGNOSTIC]: Supabase credentials missing. Running in RESILIENCE MODE.");
  }

  return {
    url: injectedUrl || 'https://placeholder.supabase.co',
    key: injectedKey || 'placeholder'
  };
};

const { url: supabaseUrl, key: supabaseAnonKey } = getSupabaseConfig();

const BROWSER_SUPABASE_TIMEOUT_MS = 8000;

const browserTimedFetch: typeof fetch = async (input, init) => {
  const urlStr = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  if (urlStr.includes("placeholder.supabase.co")) {
    return new Response(JSON.stringify({ message: "Supabase not configured", code: "SB_PLACEHOLDER" }), {
      status: 503,
      headers: { "content-type": "application/json" },
    });
  }
  const controller = new AbortController();
  const externalSignal = init?.signal;
  let onExternalAbort: (() => void) | null = null;
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort(externalSignal.reason);
    else {
      onExternalAbort = () => controller.abort(externalSignal.reason);
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timer = setTimeout(() => {
    controller.abort(new DOMException("Supabase browser request timeout", "TimeoutError"));
  }, BROWSER_SUPABASE_TIMEOUT_MS);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal && onExternalAbort) externalSignal.removeEventListener("abort", onExternalAbort);
  }
};

// Hardened Institutional Supabase Client v2.1
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  global: { fetch: browserTimedFetch },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

let isHealthy = true;

export const getSupabaseHealth = () => isHealthy;

const getFallbackData = <T>(query: any): T => {
  const urlStr = query?.url?.pathname || query?.url?.toString() || "";
  if (import.meta.env.DEV) {
    console.warn(`[Supabase Notice]: Empty dataset fallback for "${urlStr}".`);
  }
  return [] as unknown as T;
};

// Alias for public data usage (used for backwards compatibility in existing hooks)
export const publicSupabase = supabase;

/**
 * safeQuery - Institutional Data Error Boundary
 * Wraps Supabase query execution to ensure predictable return shapes. 
 * Prevents logic-level exceptions from ever reaching the UI layer.
 */
export const safeQuery = async <T>(query: any): Promise<T | []> => {
  try {
    const { data, error } = await query;
    if (error) {
      console.error(`[Institutional Data Error] [${new Date().toISOString()}]:`, {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
      });
      return getFallbackData<T>(query);
    }
    return (data || []) as T;
  } catch (err: unknown) {
    console.error("[Institutional Data Crash]: Exception trapped in safeQuery:", err);
    return getFallbackData<T>(query);
  }
};

export const getSupabasePublicUrl = (bucket: string, path: string): string => {
  if (!path) return "";
  if (path.startsWith("/")) return path;
  if (path.startsWith("http")) return path;
  const bakedUrl = import.meta.env.VITE_SUPABASE_URL || "https://fjvuzgkctuwmkhajmgeo.supabase.co";
  return `${bakedUrl}/storage/v1/object/public/${bucket}/${path.replace(/^\/+/, "")}`;
};

export const getAvatarUrl = (path: string) => getSupabasePublicUrl("avatars", path);
export const getProductUrl = (path: string) => getSupabasePublicUrl("products", path);
export const getWebinarUrl = (path: string) => getSupabasePublicUrl("webinars", path);

// HARD DEBUG LOG (Step 4 recovery)
// Initialized with high-fidelity resilience
