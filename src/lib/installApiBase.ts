/**
 * Global split-origin API router for Cloudflare Pages + Render API Origin.
 * Rewrites relative `/api/*` and `/go/*` fetch requests cleanly to `VITE_API_BASE_URL`
 * (e.g. `https://api.ifxtrades.com`) without modifying every component call site.
 */

const GLOBAL_FLAG = "__ifxApiFetchInstalled";

export function getApiBaseUrl(): string {
  const metaEnv =
    typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : undefined;
  const procEnv =
    typeof process !== "undefined" && process.env
      ? process.env.VITE_API_BASE_URL
      : undefined;
  const envBase = (metaEnv || procEnv || "").trim().replace(/\/+$/, "");
  if (envBase) return envBase;

  if (typeof window !== "undefined") {
    const h = window.location.hostname.toLowerCase();
    if (h === "www.ifxtrades.com" || h === "ifxtrades.com" || h.endsWith(".pages.dev")) {
      return "https://api.ifxtrades.com";
    }
  }
  return "";
}

export function resolveApiUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return pathOrUrl;
  const base = getApiBaseUrl();
  if (!base) return pathOrUrl;

  if (
    pathOrUrl === "/api" ||
    pathOrUrl.startsWith("/api/") ||
    pathOrUrl.startsWith("/api?") ||
    pathOrUrl.startsWith("/go/")
  ) {
    return `${base}${pathOrUrl}`;
  }

  if (typeof window !== "undefined" && pathOrUrl.startsWith(window.location.origin)) {
    const rel = pathOrUrl.slice(window.location.origin.length);
    if (
      rel === "/api" ||
      rel.startsWith("/api/") ||
      rel.startsWith("/api?") ||
      rel.startsWith("/go/")
    ) {
      return `${base}${rel}`;
    }
  }

  return pathOrUrl;
}

export function installApiBaseFetch(): void {
  if (typeof window === "undefined" || typeof window.fetch !== "function") return;
  const win = window as unknown as Record<string, unknown>;
  if (win[GLOBAL_FLAG]) return;

  const originalFetch = window.fetch.bind(window);
  win[GLOBAL_FLAG] = true;

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const base = getApiBaseUrl();
    if (!base) {
      return originalFetch(input, init);
    }

    let targetInput: RequestInfo | URL = input;
    if (typeof input === "string") {
      targetInput = resolveApiUrl(input);
    } else if (input instanceof URL) {
      targetInput = resolveApiUrl(input.toString());
    } else if (typeof Request !== "undefined" && input instanceof Request) {
      const rewritten = resolveApiUrl(input.url);
      if (rewritten !== input.url) {
        targetInput = new Request(rewritten, input);
      }
    }

    const method = (
      init?.method ||
      (typeof Request !== "undefined" && targetInput instanceof Request ? targetInput.method : "GET")
    ).toUpperCase();

    let response = await originalFetch(targetInput, init);

    // Progressive cold-start wake retries strictly for safe idempotent reads
    if (
      (method === "GET" || method === "HEAD") &&
      (response.status === 502 || response.status === 503) &&
      !init?.signal?.aborted
    ) {
      for (const delayMs of [2000, 5000]) {
        await new Promise((r) => setTimeout(r, delayMs));
        if (init?.signal?.aborted) break;
        response = await originalFetch(targetInput, init);
        if (response.status !== 502 && response.status !== 503) {
          break;
        }
      }
    }

    return response;
  };
}

installApiBaseFetch();
