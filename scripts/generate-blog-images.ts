/**
 * Zero-API Automated Blog Cover Image Generator (`vercel/satori` + `@resvg/resvg-js` + `sharp`)
 * Scans `/content/blogs/*.mdx` and outputs crisp 1200x630 `.webp` cover images
 * into `/public/generated/blogs/` before build/deploy with ZERO external API cost.
 */

import fs from "node:fs";
import path from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import sharp from "sharp";
import { readServerMdxBlogs } from "../server-api/services/mdxRepository";

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, "public", "generated", "blogs");

function loadFont(relPath: string): Buffer {
  const full = path.join(ROOT, relPath);
  if (fs.existsSync(full)) return fs.readFileSync(full);
  throw new Error(`Required local font not found: ${full}`);
}

export async function renderInstitutionalCard(options: {
  title: string;
  subtitle?: string;
  category?: string;
  author?: string;
  readingTime?: string;
  slug?: string;
}): Promise<{ svg: string; png: Buffer; webp: Buffer }> {
  const interRegular = loadFont("node_modules/@fontsource/inter/files/inter-latin-400-normal.woff");
  const interBold = loadFont("node_modules/@fontsource/inter/files/inter-latin-700-normal.woff");
  const monoBold = loadFont("node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff");

  const title = (options.title || "IFXTrades Institutional Research Desk").slice(0, 110);
  const subtitle = (options.subtitle || "Quantitative Market Research, Central Bank Liquidity & Algorithmic Infrastructure").slice(0, 150);
  const category = (options.category || "Macro Research").toUpperCase();
  const author = options.author || "IFXTrades Desk";
  const readingTime = options.readingTime || "5 min read";

  const element = {
    type: "div",
    props: {
      style: {
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#06080D",
        backgroundImage:
          "radial-gradient(circle at 82% 18%, rgba(212, 175, 55, 0.16) 0%, rgba(14, 26, 43, 0.45) 42%, rgba(6, 8, 13, 1) 85%)",
        padding: "56px 64px",
        fontFamily: "Inter",
        color: "#F8FAFC",
        border: "1px solid rgba(212, 175, 55, 0.25)",
      },
      children: [
        // Top Header Bar
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
              paddingBottom: "24px",
            },
            children: [
              {
                type: "div",
                props: {
                  style: { display: "flex", alignItems: "center", gap: "16px" },
                  children: [
                    {
                      type: "div",
                      props: {
                        style: {
                          padding: "8px 16px",
                          backgroundColor: "#0E1A2B",
                          border: "1px solid #00A3FF",
                          borderRadius: "6px",
                          color: "#38BDF8",
                          fontFamily: "JetBrains Mono",
                          fontSize: "15px",
                          fontWeight: 700,
                          letterSpacing: "2px",
                        },
                        children: category,
                      },
                    },
                    {
                      type: "div",
                      props: {
                        style: {
                          color: "#CBD5E1",
                          fontFamily: "JetBrains Mono",
                          fontSize: "15px",
                        },
                        children: readingTime.toUpperCase(),
                      },
                    },
                  ],
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    color: "#D4AF37",
                    fontFamily: "JetBrains Mono",
                    fontSize: "18px",
                    fontWeight: 700,
                    letterSpacing: "3px",
                  },
                  children: "IFXTRADES.COM",
                },
              },
            ],
          },
        },
        // Main Title & Subtitle Block
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              flexDirection: "column",
              gap: "22px",
              marginTop: "12px",
              marginBottom: "12px",
            },
            children: [
              {
                type: "div",
                props: {
                  style: {
                    width: "72px",
                    height: "4px",
                    backgroundColor: "#D4AF37",
                  },
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    fontSize: title.length > 68 ? "46px" : "54px",
                    fontWeight: 700,
                    lineHeight: 1.12,
                    letterSpacing: "-1.5px",
                    color: "#F8FAFC",
                  },
                  children: title,
                },
              },
              {
                type: "div",
                props: {
                  style: {
                    fontSize: "24px",
                    fontWeight: 400,
                    lineHeight: 1.45,
                    color: "#CBD5E1",
                  },
                  children: subtitle,
                },
              },
            ],
          },
        },
        // Footer Telemetry Strip
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              paddingTop: "24px",
              borderTop: "1px solid rgba(255, 255, 255, 0.1)",
              fontFamily: "JetBrains Mono",
              fontSize: "15px",
              color: "#94A3B8",
            },
            children: [
              {
                type: "div",
                props: {
                  style: { display: "flex", alignItems: "center", gap: "10px" },
                  children: [
                    {
                      type: "span",
                      props: { style: { color: "#D4AF37", fontWeight: 700 }, children: "DESK" },
                    },
                    {
                      type: "span",
                      props: { style: { color: "#E2E8F0" }, children: author },
                    },
                  ],
                },
              },
              {
                type: "div",
                props: {
                  style: { display: "flex", alignItems: "center", gap: "20px" },
                  children: [
                    { type: "span", props: { children: "DUBAI · LONDON · SINGAPORE" } },
                    {
                      type: "span",
                      props: { style: { color: "#10B981", fontWeight: 700 }, children: "NON-CUSTODIAL RESEARCH" },
                    },
                  ],
                },
              },
            ],
          },
        },
      ],
    },
  };

  const svg = await satori(element as any, {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Inter", data: interRegular, weight: 400, style: "normal" },
      { name: "Inter", data: interBold, weight: 700, style: "normal" },
      { name: "JetBrains Mono", data: monoBold, weight: 700, style: "normal" },
    ],
  });

  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } });
  const png = Buffer.from(resvg.render().asPng());
  const webp = await sharp(png).webp({ quality: 88 }).toBuffer();

  return { svg, png, webp };
}

async function runCli() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const posts = readServerMdxBlogs();
  console.log(`[IFX OG Generator] Rendering ${posts.length} institutional MDX covers...`);

  for (const post of posts) {
    const outFile = path.join(OUT_DIR, `${post.slug}.webp`);
    const { webp } = await renderInstitutionalCard({
      title: post.title,
      subtitle: post.subtitle || post.excerpt,
      category: post.category,
      author: post.author,
      readingTime: post.reading_time,
      slug: post.slug,
    });
    fs.writeFileSync(outFile, webp);
    console.log(`  [OK] ${path.relative(ROOT, outFile)} (${(webp.length / 1024).toFixed(1)} KB)`);
  }
}

const isDirectExecution = process.argv[1] && process.argv[1].includes("generate-blog-images");
if (isDirectExecution) {
  runCli().catch((err) => {
    console.error("[IFX OG Generator] Failed:", err);
    process.exit(1);
  });
}
