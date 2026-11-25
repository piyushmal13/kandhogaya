/**
 * Zero / Tiny-Credit Editorial Image Generator & Local WebP Cache
 * Tier 1: Zero-cost deterministic Satori -> Resvg -> Sharp WebP editorial card (0 credits forever).
 * Tier 2: Optional free-tier HuggingFace `FLUX.1-schnell` or Pollinations Flux fetched SERVER-SIDE,
 *         composited with subtle IFX branding, converted via `sharp` to cached static `.webp` inside
 *         `public/generated/blogs/`, so production `<img src>` tags never hotlink dynamic prompt URLs.
 */

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { renderInstitutionalCard } from "../../scripts/generate-blog-images";

const GENERATED_DIR = path.join(process.cwd(), "public", "generated", "blogs");

function safeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72) || `brief-${Date.now()}`;
}

export async function generateAutoEditorialWebp(opts: {
  slug: string;
  title: string;
  category: string;
  author?: string;
  mode?: "satori" | "flux_or_satori";
}): Promise<{ publicUrl: string; source: string; bytes: number }> {
  const slug = safeSlug(opts.slug || opts.title);
  fs.mkdirSync(GENERATED_DIR, { recursive: true });
  const outPath = path.join(GENERATED_DIR, `${slug}.webp`);

  // Attempt optional free-tier Hugging Face FLUX.1-schnell or Pollinations when explicitly requested
  if (opts.mode === "flux_or_satori") {
    const prompt = `Minimalist dark obsidian financial architecture visualization for "${opts.title}", champagne gold geometric lines, moody studio lighting, zero text, institutional finance editorial`;
    const hfToken = (process.env.HF_API_TOKEN || process.env.HUGGINGFACE_TOKEN || "").trim();

    if (hfToken) {
      try {
        const hfRes = await fetch(
          "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${hfToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ inputs: prompt }),
            signal: AbortSignal.timeout(9000),
          }
        );
        if (hfRes.ok && hfRes.headers.get("content-type")?.includes("image")) {
          const buf = Buffer.from(await hfRes.arrayBuffer());
          const webp = await sharp(buf).resize(1200, 630, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
          fs.writeFileSync(outPath, webp);
          return { publicUrl: `/generated/blogs/${slug}.webp`, source: "huggingface_flux_cached", bytes: webp.length };
        }
      } catch {
        // Fall through cleanly
      }
    }

    try {
      const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?model=flux&width=1200&height=630&nologo=true&seed=${slug.length * 137}`;
      const pRes = await fetch(pollUrl, { signal: AbortSignal.timeout(9000) });
      if (pRes.ok && pRes.headers.get("content-type")?.includes("image")) {
        const buf = Buffer.from(await pRes.arrayBuffer());
        const webp = await sharp(buf).resize(1200, 630, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
        fs.writeFileSync(outPath, webp);
        return { publicUrl: `/generated/blogs/${slug}.webp`, source: "pollinations_flux_cached", bytes: webp.length };
      }
    } catch {
      // Fall back deterministically to zero-credit Satori infographic
    }
  }

  const rendered = await renderInstitutionalCard({
    title: opts.title,
    category: opts.category || "Macro Research",
    author: opts.author || "IFXTrades Quantitative Desk",
    slug,
  });
  const webpBuf = rendered.webp;

  fs.writeFileSync(outPath, webpBuf);
  return {
    publicUrl: `/generated/blogs/${slug}.webp`,
    source: "satori_zero_credit_webp",
    bytes: webpBuf.length,
  };
}
