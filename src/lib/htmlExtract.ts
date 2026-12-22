const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "'",
  lsquo: "'",
  rdquo: '"',
  ldquo: '"',
  mdash: "-",
  ndash: "-",
  hellip: "...",
};

export function decodeHtmlEntities(input: string): string {
  if (!input || !input.includes("&")) return input;
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (full, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith("#x")) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    if (lower.startsWith("#")) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    return NAMED_ENTITIES[lower] ?? full;
  });
}

export function parseHtmlAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (!attrText) return attrs;
  const re = /([a-zA-Z_:][\w:.-]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(attrText)) !== null) {
    const key = match[1].toLowerCase();
    const rawVal = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = decodeHtmlEntities(rawVal).trim();
  }
  return attrs;
}

export function stripHtmlContainers(html: string, tags: readonly string[]): string {
  if (!html) return "";
  let out = html.replace(/<!--[\s\S]*?-->/g, " ");
  for (const rawTag of tags) {
    const tag = rawTag.replace(/[^a-z0-9]/gi, "").toLowerCase();
    if (!tag) continue;
    const pairedRe = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, "gi");
    let prev = "";
    let guard = 0;
    while (out !== prev && guard < 8) {
      prev = out;
      out = out.replace(pairedRe, " ");
      guard += 1;
    }
    out = out.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*$`, "gi"), " ");
  }
  return out;
}

export function stripTagsToText(fragment: string): string {
  if (!fragment) return "";
  const withBreaks = fragment.replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/blockquote)\b[^>]*>/gi, "\n");
  const withoutTags = withBreaks.replace(/<[^>]*>/g, " ");
  return decodeHtmlEntities(withoutTags)
    .replace(/[ \t\r]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractMetaImageCandidates(html: string): string[] {
  if (!html) return [];
  const buckets: Record<"ogSecure" | "og" | "tw" | "twSrc" | "relImage", string[]> = {
    ogSecure: [],
    og: [],
    tw: [],
    twSrc: [],
    relImage: [],
  };

  const metaRe = /<meta\b([^>]*)>/gi;
  let m: RegExpExecArray | null;
  while ((m = metaRe.exec(html)) !== null) {
    const attrs = parseHtmlAttributes(m[1]);
    const content = attrs.content || "";
    if (!content) continue;
    const prop = (attrs.property || "").toLowerCase();
    const name = (attrs.name || "").toLowerCase();
    if (prop === "og:image:secure_url") buckets.ogSecure.push(content);
    else if (prop === "og:image") buckets.og.push(content);
    else if (name === "twitter:image" || prop === "twitter:image") buckets.tw.push(content);
    else if (name === "twitter:image:src" || prop === "twitter:image:src") buckets.twSrc.push(content);
  }

  const linkRe = /<link\b([^>]*)>/gi;
  while ((m = linkRe.exec(html)) !== null) {
    const attrs = parseHtmlAttributes(m[1]);
    const rel = (attrs.rel || "").toLowerCase().split(/\s+/);
    if (rel.includes("image_src") && attrs.href) {
      buckets.relImage.push(attrs.href);
    }
  }

  return [
    ...buckets.ogSecure,
    ...buckets.og,
    ...buckets.tw,
    ...buckets.twSrc,
    ...buckets.relImage,
  ];
}

export interface ExtractedImgInfo {
  src: string;
  width: number;
  height: number;
}

function collectImagesFromFragment(fragment: string): ExtractedImgInfo[] {
  const results: ExtractedImgInfo[] = [];
  const imgRe = /<img\b([^>]*)>/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(fragment)) !== null) {
    const attrs = parseHtmlAttributes(m[1]);
    const src = attrs.src || attrs["data-src"] || attrs["data-lazy-src"] || "";
    results.push({
      src,
      width: Number.parseInt(attrs.width || "", 10),
      height: Number.parseInt(attrs.height || "", 10),
    });
  }
  return results;
}

function findBalancedContainerBlocks(
  html: string,
  matcher: (tagName: string, attrs: Record<string, string>) => boolean
): string[] {
  const blocks: string[] = [];
  const openTagRe = /<([a-z][a-z0-9]*)\b([^>]*)>/gi;
  let m: RegExpExecArray | null;
  let scanFrom = 0;

  while (scanFrom < html.length) {
    openTagRe.lastIndex = scanFrom;
    m = openTagRe.exec(html);
    if (!m) break;
    const tagName = m[1].toLowerCase();
    const rawAttrs = m[2] || "";
    if (rawAttrs.trimEnd().endsWith("/")) {
      scanFrom = openTagRe.lastIndex;
      continue;
    }
    const attrs = parseHtmlAttributes(rawAttrs);
    if (!matcher(tagName, attrs)) {
      scanFrom = openTagRe.lastIndex;
      continue;
    }

    const startInner = openTagRe.lastIndex;
    const depthRe = new RegExp(`<(\\/)?${tagName}\\b[^>]*>`, "gi");
    depthRe.lastIndex = startInner;
    let depth = 1;
    let endInner = html.length;
    let endFull = html.length;
    let dm: RegExpExecArray | null;
    while ((dm = depthRe.exec(html)) !== null) {
      const fullTag = dm[0];
      if (dm[1]) {
        depth -= 1;
        if (depth === 0) {
          endInner = dm.index;
          endFull = depthRe.lastIndex;
          break;
        }
      } else if (!fullTag.trimEnd().endsWith("/>")) {
        depth += 1;
      }
    }
    blocks.push(html.slice(startInner, endInner));
    scanFrom = endFull;
  }

  return blocks;
}

function isArticleContainer(tagName: string, attrs: Record<string, string>): boolean {
  if (tagName === "article" || tagName === "main") return true;
  if ((attrs.itemprop || "").toLowerCase() === "articlebody") return true;
  if ((attrs.role || "").toLowerCase() === "main") return true;
  const cls = ` ${attrs.class || ""} `.toLowerCase();
  return (
    cls.includes(" article-body ") ||
    cls.includes(" article__body ") ||
    cls.includes(" post-content ") ||
    cls.includes(" entry-content ")
  );
}

export function extractImagesFromHtml(html: string, articleScoped = false): ExtractedImgInfo[] {
  if (!html) return [];
  if (!articleScoped) {
    return collectImagesFromFragment(html);
  }
  const blocks = findBalancedContainerBlocks(
    html,
    (tag, attrs) => tag === "article" || tag === "main" || (attrs.itemprop || "").toLowerCase() === "articlebody"
  );
  if (blocks.length === 0) return [];
  return blocks.flatMap((block) => collectImagesFromFragment(block));
}

function collectParagraphTexts(fragment: string): string[] {
  const out: string[] = [];
  const pRe = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let m: RegExpExecArray | null;
  while ((m = pRe.exec(fragment)) !== null) {
    const txt = stripTagsToText(m[1]).replace(/\s+/g, " ").trim();
    if (txt) out.push(txt);
  }
  return out;
}

export function extractParagraphsFromHtml(
  html: string,
  options: {
    stripTags?: readonly string[];
    preferArticleContainers?: boolean;
    minArticleParagraphs?: number;
  } = {}
): { paragraphs: string[]; cleanedHtml: string } {
  const stripTags = options.stripTags ?? [
    "script",
    "style",
    "noscript",
    "nav",
    "footer",
    "header",
    "aside",
    "form",
    "figure",
    "figcaption",
  ];
  const cleanedHtml = stripHtmlContainers(html, stripTags);
  if (options.preferArticleContainers) {
    const minCount = options.minArticleParagraphs ?? 3;
    const containerBlocks = findBalancedContainerBlocks(cleanedHtml, isArticleContainer);
    if (containerBlocks.length > 0) {
      const scoped = containerBlocks.flatMap((block) => collectParagraphTexts(block));
      if (scoped.length >= minCount) {
        return { paragraphs: scoped, cleanedHtml };
      }
    }
  }
  return { paragraphs: collectParagraphTexts(cleanedHtml), cleanedHtml };
}

export function extractFirstElementText(html: string, tagName: string): string {
  if (!html) return "";
  const safeTag = tagName.replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (!safeTag) return "";
  const re = new RegExp(`<${safeTag}\\b[^>]*>([\\s\\S]*?)<\\/${safeTag}>`, "i");
  const match = html.match(re);
  return match ? stripTagsToText(match[1]).replace(/\s+/g, " ").trim() : "";
}
