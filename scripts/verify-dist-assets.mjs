import fs from "node:fs";
import path from "node:path";

const distDir = path.resolve(process.cwd(), "dist");
const distIndexPath = path.join(distDir, "index.html");
const shellTsPath = path.resolve(process.cwd(), "server-api", "generated", "distHtmlShell.ts");

if (!fs.existsSync(distIndexPath)) {
  console.error("[verify-dist-assets] Missing dist/index.html");
  process.exit(1);
}

const distHtml = fs.readFileSync(distIndexPath, "utf8");
const extractAssets = (html) =>
  [...html.matchAll(/(?:src|href)=["'](\/assets\/[^"']+)["']/g)].map((m) => m[1]);

const distAssets = extractAssets(distHtml);
if (distAssets.length === 0) {
  console.error("[verify-dist-assets] No /assets/ references found in dist/index.html");
  process.exit(1);
}

for (const assetUrl of distAssets) {
  const filePath = path.join(distDir, assetUrl.replace(/^\//, ""));
  if (!fs.existsSync(filePath)) {
    console.error(`[verify-dist-assets] Missing built asset on disk: ${assetUrl}`);
    process.exit(1);
  }
}

if (fs.existsSync(shellTsPath)) {
  const shellTs = fs.readFileSync(shellTsPath, "utf8");
  const match = shellTs.match(/export const BUILT_INDEX_HTML = ([\s\S]+?);\s*$/);
  if (!match) {
    console.error("[verify-dist-assets] Could not parse BUILT_INDEX_HTML from distHtmlShell.ts");
    process.exit(1);
  }
  const embeddedHtml = JSON.parse(match[1]);
  const embeddedAssets = extractAssets(embeddedHtml);
  for (const assetUrl of embeddedAssets) {
    const filePath = path.join(distDir, assetUrl.replace(/^\//, ""));
    if (!fs.existsSync(filePath)) {
      console.error(`[verify-dist-assets] Stale asset in distHtmlShell.ts: ${assetUrl}`);
      process.exit(1);
    }
  }
}

console.log(`[verify-dist-assets] Verified ${distAssets.length} dist/index.html assets and distHtmlShell.ts parity.`);
