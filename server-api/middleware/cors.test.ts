import { describe, expect, it, vi } from "vitest";
import type { NextFunction, Request, Response } from "express";
import { applyCors, isOriginAllowed } from "./cors";

describe("cors middleware", () => {
  it("allows primary production origins, Cloudflare Pages previews, and localhost while blocking untrusted origins", () => {
    expect(isOriginAllowed("https://www.ifxtrades.com")).toBe(true);
    expect(isOriginAllowed("https://ifxtrades.com/")).toBe(true);
    expect(isOriginAllowed("https://api.ifxtrades.com")).toBe(true);
    expect(isOriginAllowed("https://preview-branch.ifxtrades.pages.dev")).toBe(true);
    expect(isOriginAllowed("http://localhost:4173")).toBe(true);
    expect(isOriginAllowed("http://127.0.0.1:3000")).toBe(true);

    expect(isOriginAllowed("http://evil.pages.dev")).toBe(false);
    expect(isOriginAllowed("https://evil.example.com")).toBe(false);
    expect(isOriginAllowed("")).toBe(false);
    expect(isOriginAllowed(undefined)).toBe(false);
  });

  it("handles preflight OPTIONS with 204 and attaches CORS headers only for allowed origins", () => {
    const headers: Record<string, string> = {};
    let statusCode = 0;
    let ended = false;

    const reqOptions = {
      method: "OPTIONS",
      headers: { origin: "https://www.ifxtrades.com" },
    } as unknown as Request;

    const resOptions = {
      setHeader(k: string, v: string) {
        headers[k] = v;
        return this;
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      end() {
        ended = true;
        return this;
      },
    } as unknown as Response;

    const next = vi.fn() as unknown as NextFunction;
    applyCors(reqOptions, resOptions, next);

    expect(headers["Access-Control-Allow-Origin"]).toBe("https://www.ifxtrades.com");
    expect(headers.Vary).toBe("Origin");
    expect(statusCode).toBe(204);
    expect(ended).toBe(true);
    expect(next).not.toHaveBeenCalled();

    const blockedHeaders: Record<string, string> = {};
    const reqBlocked = {
      method: "GET",
      headers: { origin: "https://attacker.invalid" },
    } as unknown as Request;
    const resBlocked = {
      setHeader(k: string, v: string) {
        blockedHeaders[k] = v;
        return this;
      },
    } as unknown as Response;
    const nextBlocked = vi.fn() as unknown as NextFunction;
    applyCors(reqBlocked, resBlocked, nextBlocked);

    expect(blockedHeaders["Access-Control-Allow-Origin"]).toBeUndefined();
    expect(nextBlocked).toHaveBeenCalledTimes(1);
  });
});
