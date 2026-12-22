interface AssetsEnv {
  ASSETS?: {
    fetch: (input: Request | string | URL, init?: RequestInit) => Promise<Response>;
  };
}

/**
 * Prevents Cloudflare Pages SPA fallback (200 text/html) from being cached
 * as `immutable` under `/assets/*` during atomic deploy transitions.
 */
export const onRequest = async (context: {
  request: Request;
  env: AssetsEnv;
  next: () => Promise<Response>;
}): Promise<Response> => {
  const res = context.env?.ASSETS
    ? await context.env.ASSETS.fetch(context.request)
    : await context.next();

  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (res.status === 404 || (res.ok && ct.includes("text/html"))) {
    return new Response(context.request.method === "HEAD" ? null : "Asset unavailable", {
      status: 404,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  }

  return res;
};
