import { createClient } from '@supabase/supabase-js';

const getSupabaseConfig = () => {
  const isNode = typeof globalThis.process !== 'undefined' && globalThis.process.env;
  const envObj = isNode ? globalThis.process.env : ((import.meta as any)?.env || {});

  const injectedUrl = 
    (globalThis as any)._SUPABASE_URL || 
    envObj.VITE_SUPABASE_URL || 
    envObj.SUPABASE_URL;

  const injectedKey = 
    (globalThis as any)._SUPABASE_ANON_KEY || 
    envObj.VITE_SUPABASE_ANON_KEY || 
    envObj.SUPABASE_ANON_KEY;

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

// Hardened Institutional Supabase Client v2.1
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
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
