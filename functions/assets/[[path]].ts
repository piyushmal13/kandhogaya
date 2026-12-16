interface AssetsEnv {
  ASSETS?: {
    fetch: (input: Request | string | URL, init?: RequestInit) => Promise<Response>;
  };
}

const STATIC_EXT_RE = /\.(?:js|mjs|css|woff2?|ttf|eot|svg|png|jpe?g|webp|avif|gif|ico|json|map)$/i;

/**
 * Prevents Cloudflare Pages SPA fallback (200 text/html) from being cached
 * as `immutable` under `/assets/*` during atomic deploy transitions.
 */
export const onRequest = async (context: {
  request: Request;
  env: AssetsEnv;
  next: () => Promise<Response>;
}): Promise<Response> => {
  const url = new URL(context.request.url);
  const res = context.env?.ASSETS
    ? await context.env.ASSETS.fetch(context.request)
    : await context.next();

  const ct = (res.headers.get("content-type") || "").toLowerCase();
  if (STATIC_EXT_RE.test(url.pathname) && ct.includes("text/html")) {
    return new Response("Asset unavailable", {
      status: 404,
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store, no-cache, must-revalidate",
      },
    });
  }

  return res;
};
