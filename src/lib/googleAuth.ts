import { resolveApiUrl } from "./installApiBase";
import { supabase } from "./supabase";

/**
 * Initiates Google Sign-In via IFXTrades first-party OAuth (`api.ifxtrades.com/api/auth/google/start`)
 * whenever `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are active on the API server,
 * displaying "Sign in to continue to ifxtrades.com" without Supabase custom-domain add-on costs.
 * Falls back cleanly to standard Supabase OAuth if first-party env vars are not yet configured.
 */
export async function startGoogleAuth(nextPath = "/dashboard"): Promise<{ error?: string }> {
  // Probe first-party OAuth config with generous timeout (handles Render cold starts)
  // so users see "Choose an account to continue to IFX Trades" instead of supabase.co.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const configResp = await fetch(resolveApiUrl("/api/auth/google/config"), {
        method: "GET",
        signal: AbortSignal.timeout(attempt === 0 ? 6000 : 4000),
      });
      if (configResp.ok) {
        const payload = (await configResp.json().catch(() => null)) as
          | { data?: { enabled?: boolean } }
          | null;
        if (payload?.data?.enabled) {
          const origin = typeof window !== "undefined" ? window.location.origin : "https://www.ifxtrades.com";
          // Always initiate on same-origin /api/auth/google/start so the ifx_oauth_nonce cookie
          // matches the www.ifxtrades.com/api/auth/google/callback origin.
          const startUrl = new URL("/api/auth/google/start", origin);
          startUrl.searchParams.set("origin", origin);
          startUrl.searchParams.set("next", nextPath);
          window.location.assign(startUrl.toString());
          return {};
        }
        break;
      }
    } catch {
      // Retry once on cold-start timeout before falling back
    }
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
