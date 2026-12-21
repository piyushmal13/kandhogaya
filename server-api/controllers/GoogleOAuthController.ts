import crypto from "node:crypto";
import type { Request, Response } from "express";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin, supabaseTimedFetch } from "../utils/supabase";

const STATE_TTL_MS = 10 * 60 * 1000;
const DEV_FALLBACK_STATE_SECRET = crypto.randomBytes(32).toString("hex");
const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/(www\.)?ifxtrades\.com$/i,
  /^https:\/\/api\.ifxtrades\.com$/i,
  /^https:\/\/[a-z0-9-]+\.ifxtrades\.pages\.dev$/i,
  /^http:\/\/localhost:\d+$/i,
  /^http:\/\/127\.0\.0\.1:\d+$/i,
];

function getEnv(name: string): string {
  return (process.env[name] || "").trim();
}

function getGoogleCredentials() {
  const clientId = getEnv("GOOGLE_CLIENT_ID") || getEnv("GOOGLE_OAUTH_CLIENT_ID");
  const clientSecret = getEnv("GOOGLE_CLIENT_SECRET") || getEnv("GOOGLE_OAUTH_CLIENT_SECRET");
  return {
    clientId,
    clientSecret,
    enabled: Boolean(clientId && clientSecret),
  };
}

function getConfiguredStateSecret(): string {
  return (
    getEnv("GOOGLE_OAUTH_STATE_SECRET") ||
    getEnv("JWT_SECRET") ||
    getEnv("SUPABASE_JWT_SECRET") ||
    getEnv("ADMIN_SECRET_KEY")
  );
}

function getStateSecret(): string | null {
  const configured = getConfiguredStateSecret();
  if (configured) return configured;
  if (getEnv("NODE_ENV") === "production") return null;
  return DEV_FALLBACK_STATE_SECRET;
}

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  return ALLOWED_ORIGIN_PATTERNS.some((re) => re.test(origin));
}

function resolveRequestOrigin(req: Request): string {
  const protoHeader = (req.headers["x-forwarded-proto"] as string | undefined)?.split(",")[0]?.trim();
  const hostHeader = (req.headers["x-forwarded-host"] as string | undefined)?.split(",")[0]?.trim() || req.get("host") || "";
  const proto = protoHeader || req.protocol || "https";
  if (!hostHeader) return "https://www.ifxtrades.com";
  return `${proto}://${hostHeader}`.replace(/\/+$/, "");
}

function resolveCallbackUrl(req: Request): string {
  const explicit = getEnv("GOOGLE_OAUTH_REDIRECT_URI");
  if (explicit) return explicit;
  return `${resolveRequestOrigin(req)}/api/auth/google/callback`;
}

function sanitizeFrontendOrigin(rawOrigin: unknown, req: Request): string {
  const candidate = typeof rawOrigin === "string" ? rawOrigin.trim().replace(/\/+$/, "") : "";
  if (candidate && isAllowedOrigin(candidate)) return candidate;
  const referer = req.get("origin") || "";
  if (referer && isAllowedOrigin(referer)) return referer;
  const envUrl = getEnv("PUBLIC_APP_URL") || getEnv("VITE_PUBLIC_SITE_URL");
  if (envUrl && isAllowedOrigin(envUrl.replace(/\/+$/, ""))) return envUrl.replace(/\/+$/, "");
  const reqOrigin = resolveRequestOrigin(req);
  if (reqOrigin.includes("localhost") || reqOrigin.includes("127.0.0.1")) return reqOrigin;
  return "https://www.ifxtrades.com";
}

function sanitizeNextPath(rawNext: unknown): string {
  if (typeof rawNext !== "string") return "/dashboard";
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "/dashboard";
  }
  return trimmed;
}

interface SignedStatePayload {
  nonce: string;
  next: string;
  origin: string;
  exp: number;
}

function signState(payload: SignedStatePayload): string | null {
  const secret = getStateSecret();
  if (!secret) return null;
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyState(token: string): SignedStatePayload | null {
  const secret = getStateSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = crypto.createHmac("sha256", secret).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SignedStatePayload;
    if (!parsed || typeof parsed.exp !== "number" || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx === -1) continue;
    const k = part.slice(0, eqIdx).trim();
    const v = part.slice(eqIdx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function getSupabasePublicConfig() {
  const url =
    getEnv("VITE_SUPABASE_URL") ||
    getEnv("SUPABASE_URL") ||
    getEnv("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey =
    getEnv("VITE_SUPABASE_ANON_KEY") ||
    getEnv("VITE_SUPABASE_PUBLISHABLE_KEY") ||
    getEnv("SUPABASE_ANON_KEY") ||
    getEnv("SUPABASE_PUBLISHABLE_KEY") ||
    getEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  return { url, anonKey };
}

export const GoogleOAuthController = {
  /**
   * Public capability probe so Login UI uses first-party OAuth on ifxtrades.com
   * whenever GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET are configured in env.
   */
  getConfig(req: Request, res: Response) {
    const { enabled } = getGoogleCredentials();
    const hasSecret = Boolean(getStateSecret());
    return res.json({
      success: true,
      data: {
        enabled: enabled && hasSecret,
        callbackUrl: resolveCallbackUrl(req),
      },
      error: null,
      meta: {},
    });
  },

  /**
   * Starts first-party Google OAuth flow under ifxtrades.com so users see
   * "Sign in to continue to ifxtrades.com" without Supabase custom domain fees.
   */
  start(req: Request, res: Response) {
    const { clientId, enabled } = getGoogleCredentials();
    const frontendOrigin = sanitizeFrontendOrigin(req.query.origin, req);
    const nextPath = sanitizeNextPath(req.query.next);

    if (!enabled) {
      return res.redirect(302, `${frontendOrigin}/login?error=google_oauth_unconfigured`);
    }

    const nonce = crypto.randomBytes(16).toString("hex");
    const state = signState({
      nonce,
      next: nextPath,
      origin: frontendOrigin,
      exp: Date.now() + STATE_TTL_MS,
    });
    if (!state) {
      return res.redirect(302, `${frontendOrigin}/login?error=google_oauth_unconfigured`);
    }

    const isHttps =
      resolveRequestOrigin(req).startsWith("https://") ||
      frontendOrigin.startsWith("https://");
    res.cookie("ifx_oauth_nonce", nonce, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      maxAge: STATE_TTL_MS,
      path: "/",
    });

    const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", resolveCallbackUrl(req));
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid email profile");
    authUrl.searchParams.set("access_type", "online");
    authUrl.searchParams.set("prompt", "select_account");
    authUrl.searchParams.set("state", state);

    return res.redirect(302, authUrl.toString());
  },

  /**
   * Completes Google OAuth callback, creates/syncs Supabase user via Admin API,
   * exchanges the internal magiclink token_hash server-side, and returns tokens to the frontend hash.
   */
  async callback(req: Request, res: Response) {
    const { clientId, clientSecret, enabled } = getGoogleCredentials();
    const rawState = typeof req.query.state === "string" ? req.query.state : "";
    const statePayload = verifyState(rawState);
    const fallbackOrigin = statePayload?.origin && isAllowedOrigin(statePayload.origin)
      ? statePayload.origin
      : sanitizeFrontendOrigin(undefined, req);

    res.clearCookie("ifx_oauth_nonce", { path: "/" });

    if (!enabled) {
      return res.redirect(302, `${fallbackOrigin}/login?error=google_oauth_unconfigured`);
    }

    if (typeof req.query.error === "string" && req.query.error) {
      return res.redirect(
        302,
        `${fallbackOrigin}/login?error=${encodeURIComponent(req.query.error)}`
      );
    }

    if (!statePayload) {
      return res.redirect(302, `${fallbackOrigin}/login?error=invalid_oauth_state`);
    }

    const cookies = parseCookies(req.headers.cookie);
    if (!cookies.ifx_oauth_nonce || cookies.ifx_oauth_nonce !== statePayload.nonce) {
      return res.redirect(302, `${fallbackOrigin}/login?error=oauth_nonce_mismatch`);
    }

    const code = typeof req.query.code === "string" ? req.query.code.trim() : "";
    if (!code) {
      return res.redirect(302, `${fallbackOrigin}/login?error=missing_oauth_code`);
    }

    try {
      const tokenBody = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: resolveCallbackUrl(req),
        grant_type: "authorization_code",
      });

      const tokenResp = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: tokenBody.toString(),
        signal: AbortSignal.timeout(8000),
      });

      const tokenJson = (await tokenResp.json().catch(() => null)) as
        | { access_token?: string; error?: string }
        | null;

      if (!tokenResp.ok || !tokenJson?.access_token) {
        return res.redirect(302, `${fallbackOrigin}/login?error=google_token_exchange_failed`);
      }

      const profileResp = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
        signal: AbortSignal.timeout(8000),
      });

      const profile = (await profileResp.json().catch(() => null)) as
        | { email?: string; email_verified?: boolean; name?: string; picture?: string; sub?: string }
        | null;

      const email = profile?.email?.trim().toLowerCase();
      if (!profileResp.ok || !email || profile?.email_verified !== true) {
        return res.redirect(302, `${fallbackOrigin}/login?error=google_email_unverified`);
      }

      let { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
        type: "magiclink",
        email,
      });

      if (linkErr || !linkData?.properties?.hashed_token) {
        const { error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email,
          email_confirm: true,
          user_metadata: {
            full_name: profile?.name || email.split("@")[0],
            avatar_url: profile?.picture || undefined,
            provider: "google",
            google_sub: profile?.sub,
          },
        });
        if (createErr && !/already|exists|registered/i.test(createErr.message || "")) {
          return res.redirect(302, `${fallbackOrigin}/login?error=account_provision_failed`);
        }

        const retry = await supabaseAdmin.auth.admin.generateLink({
          type: "magiclink",
          email,
        });
        linkData = retry.data;
        linkErr = retry.error;
      }

      const hashedToken = linkData?.properties?.hashed_token;
      if (linkErr || !hashedToken) {
        return res.redirect(302, `${fallbackOrigin}/login?error=session_mint_failed`);
      }

      const sbCfg = getSupabasePublicConfig();
      if (!sbCfg.url || !sbCfg.anonKey) {
        return res.redirect(302, `${fallbackOrigin}/login?error=auth_origin_unconfigured`);
      }

      const ephemeralAuthClient = createClient(sbCfg.url, sbCfg.anonKey, {
        global: { fetch: supabaseTimedFetch },
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const { data: verified, error: verifyErr } = await ephemeralAuthClient.auth.verifyOtp({
        token_hash: hashedToken,
        type: "magiclink",
      });

      const session = verified?.session;
      if (verifyErr || !session?.access_token || !session?.refresh_token) {
        return res.redirect(302, `${fallbackOrigin}/login?error=session_verify_failed`);
      }

      const nextPath = sanitizeNextPath(statePayload.next);
      const hashParams = new URLSearchParams({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: String(session.expires_in || 3600),
        token_type: "bearer",
        type: "magiclink",
      });

      return res.redirect(302, `${fallbackOrigin}${nextPath}#${hashParams.toString()}`);
    } catch {
      return res.redirect(302, `${fallbackOrigin}/login?error=google_oauth_exception`);
    }
  },
};
