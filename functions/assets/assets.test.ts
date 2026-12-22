import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { onRequest } from "./[[path]]";

describe("Pages asset routing", () => {
  it("includes the asset guard and preserves the Supabase proxy", () => {
    const routes = JSON.parse(readFileSync("public/_routes.json", "utf8"));
    expect(routes.include).toEqual(expect.arrayContaining(["/assets/*", "/sb/*"]));
    expect(routes.exclude).not.toContain("/assets/*");
  });

  it.each(["GET", "HEAD"])("returns an uncached 404 for missing JS served as HTML (%s)", async (method) => {
    const response = await onRequest({
      request: new Request("https://www.ifxtrades.com/assets/missing.js", { method }),
      env: {},
      next: async () => new Response("<html>SPA fallback</html>", { headers: { "content-type": "text/html" } }),
    });
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe(method === "HEAD" ? "" : "Asset unavailable");
  });

  it("preserves a valid asset response and its content type", async () => {
    const asset = new Response("export {}", {
      headers: { "content-type": "application/javascript", "cache-control": "public, max-age=31536000, immutable" },
    });
    const next = vi.fn();
    const response = await onRequest({
      request: new Request("https://www.ifxtrades.com/assets/main.js"),
      env: { ASSETS: { fetch: async () => asset } },
      next,
    });
    expect(response).toBe(asset);
    expect(next).not.toHaveBeenCalled();
  });
});
