import { proxyToApiOrigin, type PagesProxyEnv } from "./_shared/proxyOrigin";

export interface SitemapPagesEnv extends PagesProxyEnv {
  ASSETS?: {
    fetch: (input: Request | string | URL, init?: RequestInit) => Promise<Response>;
  };
}

const XML_CONTENT_TYPE = "application/xml; charset=utf-8";

const FALLBACK_SITEMAP_XML = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://www.ifxtrades.com</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;

export const onRequest = async (context: {
  request: Request;
  env: SitemapPagesEnv;
}): Promise<Response> => {
  const method = context.request.method.toUpperCase();
  const isHead = method === "HEAD";

  // 1. Primary path: proxy dynamic live sitemap from API origin (api.ifxtrades.com/sitemap.xml)
  try {
    const upstream = await proxyToApiOrigin(context.request, context.env);
    const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
    const isXmlType = contentType.includes("xml") || contentType.includes("text/plain");

    if (upstream.ok) {
      if (isHead && isXmlType) {
        const headers = new Headers(upstream.headers);
        headers.set("Content-Type", XML_CONTENT_TYPE);
        if (!headers.has("Cache-Control")) {
          headers.set("Cache-Control", "public, max-age=300, s-maxage=900");
        }
        return new Response(null, { status: 200, headers });
      }

      if (!isHead) {
        const bodyText = await upstream.text();
        if (
          (isXmlType || bodyText.trimStart().startsWith("<?xml")) &&
          (bodyText.includes("<urlset") || bodyText.includes("<sitemapindex"))
        ) {
          const headers = new Headers(upstream.headers);
          headers.set("Content-Type", XML_CONTENT_TYPE);
          headers.delete("content-length");
          headers.delete("content-encoding");
          if (!headers.has("Cache-Control")) {
            headers.set("Cache-Control", "public, max-age=300, s-maxage=900");
          }
          return new Response(bodyText, { status: 200, headers });
        }
      }
    }
  } catch {
    // Fall through to static asset fallback
  }

  // 2. Fallback path: static pre-generated public/sitemap.xml from Pages ASSETS binding
  if (context.env?.ASSETS) {
    try {
      const staticSitemapUrl = new URL("/sitemap.xml", context.request.url).toString();
      const assetRequest = new Request(staticSitemapUrl, { method: "GET" });
      const assetResponse = await context.env.ASSETS.fetch(assetRequest);
      if (assetResponse.ok) {
        const headers = new Headers(assetResponse.headers);
        headers.set("Content-Type", XML_CONTENT_TYPE);
        headers.set("X-Sitemap-Source", "static-fallback");
        if (!headers.has("Cache-Control")) {
          headers.set("Cache-Control", "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600");
        }
        return new Response(isHead ? null : assetResponse.body, {
          status: 200,
          headers,
        });
      }
    } catch {
      // Fall through to minimal XML safety net
    }
  }

  // 3. Emergency fallback: always return 200 OK + application/xml; charset=utf-8
  return new Response(isHead ? null : FALLBACK_SITEMAP_XML, {
    status: 200,
    headers: {
      "Content-Type": XML_CONTENT_TYPE,
      "Cache-Control": "public, max-age=60",
      "X-Sitemap-Source": "emergency-fallback",
    },
  });
};
