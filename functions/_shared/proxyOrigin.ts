export interface PagesProxyEnv {
  API_ORIGIN?: string;
}

const DEFAULT_API_ORIGIN = "https://api.ifxtrades.com";

export async function proxyToApiOrigin(
  request: Request,
  env: PagesProxyEnv
): Promise<Response> {
  const apiOrigin = (env?.API_ORIGIN || DEFAULT_API_ORIGIN).trim().replace(/\/$/, "");
  const incomingUrl = new URL(request.url);
  const targetUrl = `${apiOrigin}${incomingUrl.pathname}${incomingUrl.search}`;

  const method = request.method.toUpperCase();
  const hasAuthHeader =
    request.headers.has("authorization") ||
    request.headers.has("cookie") ||
    request.headers.has("x-admin-key") ||
    request.headers.has("x-cron-secret");

  const isAuthOrSbPath =
    incomingUrl.pathname.startsWith("/api/auth") ||
    incomingUrl.pathname === "/sb" ||
    incomingUrl.pathname.startsWith("/sb/");

  const isAcademyProgress = /^\/api\/academy\/(?:global-progress|progress|certificate)\/?$/i.test(incomingUrl.pathname);
  const cacheableGet =
    (method === "GET" || method === "HEAD") &&
    !hasAuthHeader &&
    !isAuthOrSbPath &&
    !isAcademyProgress &&
    !incomingUrl.pathname.startsWith("/api/admin") &&
    !incomingUrl.pathname.startsWith("/api/crm") &&
    !incomingUrl.pathname.startsWith("/api/journal") &&
    !incomingUrl.pathname.startsWith("/api/payments/entitlement");

  const cfCache =
    typeof caches !== "undefined" && "default" in caches
      ? (caches as unknown as { default: Cache }).default
      : null;

  const cacheKey = new Request(targetUrl, { method: "GET" });
  if (cacheableGet && cfCache) {
    const hit = await cfCache.match(cacheKey);
    if (hit) {
      const headers = new Headers(hit.headers);
      headers.set("x-ifx-edge-cache", "HIT");
      return new Response(hit.body, { status: hit.status, headers });
    }
  }

  const outboundHeaders = new Headers(request.headers);
  outboundHeaders.delete("host");
  outboundHeaders.delete("cf-connecting-ip");
  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp) {
    outboundHeaders.set("x-forwarded-for", clientIp);
  }

  const init: RequestInit = {
    method,
    headers: outboundHeaders,
    redirect: "manual",
  };

  if (method !== "GET" && method !== "HEAD") {
    init.body = await request.arrayBuffer();
  }

  let upstream: Response;
  try {
    upstream = await fetch(targetUrl, init);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Origin temporarily waking";
    return new Response(
      JSON.stringify({
        success: false,
        data: null,
        error: `Origin unreachable: ${message}`,
        meta: { origin_waking: true },
      }),
      {
        status: 503,
        headers: {
          "content-type": "application/json",
          "retry-after": "5",
        },
      }
    );
  }

  if (cacheableGet && cfCache && upstream.ok) {
    const cc = upstream.headers.get("cache-control") || "";
    if (/public|s-maxage/i.test(cc) && !/no-store|private/i.test(cc)) {
      const cloneForCache = upstream.clone();
      const cacheHeaders = new Headers(cloneForCache.headers);
      cacheHeaders.delete("set-cookie");
      const cachedResp = new Response(cloneForCache.body, {
        status: cloneForCache.status,
        headers: cacheHeaders,
      });
      await cfCache.put(cacheKey, cachedResp);
    }
  }

  if (isAuthOrSbPath || isAcademyProgress || hasAuthHeader) {
    const headers = new Headers(upstream.headers);
    headers.set("cache-control", "private, no-store");
    headers.delete("cdn-cache-control");
    headers.delete("cloudflare-cdn-cache-control");
    headers.delete("surrogate-control");
    headers.delete("expires");
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers,
    });
  }

  return upstream;
}
