import type { Request, Response } from "express";

export const missingAssetPath = /\.(?:m?js|css|json|map)$/i;

export function apiNotFound(_req: Request, res: Response): void {
  res.set("Cache-Control", "no-store").status(404).json({
    success: false,
    data: null,
    error: "API endpoint not found.",
    meta: {},
  });
}

export function assetNotFound(_req: Request, res: Response): void {
  res.set("Cache-Control", "no-store").status(404).type("text/plain").send("Asset not found");
}
