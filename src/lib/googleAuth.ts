import { resolveApiUrl } from "./installApiBase";
import { supabase } from "./supabase";

/**
 * Initiates Google Sign-In via IFXTrades first-party OAuth (`api.ifxtrades.com/api/auth/google/start`)
 * whenever `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are active on the API server,
 * displaying "Sign in to continue to ifxtrades.com" without Supabase custom-domain add-on costs.
 * Falls back cleanly to standard Supabase OAuth if first-party env vars are not yet configured.
 */
export async function startGoogleAuth(nextPath = "/dashboard"): Promise<{ error?: string }> {
  try {
    const configResp = await fetch(resolveApiUrl("/api/auth/google/config"), {
      method: "GET",
      signal: AbortSignal.timeout(2500),
    });
    if (configResp.ok) {
      const payload = (await configResp.json().catch(() => null)) as
        | { data?: { enabled?: boolean } }
        | null;
      if (payload?.data?.enabled) {
        const origin = typeof window !== "undefined" ? window.location.origin : "https://www.ifxtrades.com";
        const startUrl = new URL(resolveApiUrl("/api/auth/google/start"), origin);
        startUrl.searchParams.set("origin", origin);
        startUrl.searchParams.set("next", nextPath);
        window.location.assign(startUrl.toString());
        return {};
      }
    }
  } catch {
    // Fall back transparently to Supabase OAuth if config probe times out
  }

  const origin = typeof window !== "undefined" ? window.location.origin : "https://www.ifxtrades.com";
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}${nextPath}`,
    },
  });
  return error ? { error: error.message } : {};
}
