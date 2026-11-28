const PROXY_HOSTS: ReadonlyArray<string> = [
  "content-media.investing.com",
  "trkd-images.reuters.com",
  "images.mktw.net",
  "static2.finnhub.io",
  "i.imgur.com",
];

/**
 * Routes external financial news publisher images through our first-party `/api/img-proxy`
 * endpoint so hotlink protection / referer rules never replace article photography with fallbacks.
 */
export function proxyNewsImage(url: string | undefined | null): string {
  const trimmed = typeof url === "string" ? url.trim() : "";
  if (!trimmed || trimmed.startsWith("/")) return trimmed;
  try {
    const hostname = new URL(trimmed).hostname.toLowerCase();
    if (PROXY_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`))) {
      return `/api/img-proxy?url=${encodeURIComponent(trimmed)}`;
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}
