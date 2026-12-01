/**
 * Deterministic TypeScript port of `.tools/humanizer/SKILL.md` prose rules.
 * Removes common LLM structural tells ("not X but Y", dramatic one-line closers,
 * pseudo-deep aphorisms, inflated hype adjectives, and chat leftovers) while preserving
 * factual numbers, code snippets, markdown tables, links, and headings.
 */

export interface HumanizerResult {
  cleanedText: string;
  removedTellsCount: number;
  tellsFound: string[];
}

const EXACT_PHRASE_REPLACEMENTS: Array<[RegExp, string, string]> = [
  [/\bIn today's (?:fast-paced|rapidly evolving|ever-changing|complex) (?:world|landscape|markets|trading environment),?\s*/gi, "", "staged_opener"],
  [/\bIt(?:'s| is) important to note that\s+/gi, "", "filler_clause"],
  [/\bIt(?:'s| is) worth noting that\s+/gi, "", "filler_clause"],
  [/\bLet's delve into\s+/gi, "Reviewing ", "ai_stock_word"],
  [/\bdelve(?:s|d|ing)? into\b/gi, "examine", "ai_stock_word"],
  [/\ba rich tapestry of\b/gi, "a range of", "ai_stock_word"],
  [/\bis a testament to\b/gi, "shows", "ai_stock_word"],
  [/\bpivotal moment\b/gi, "key shift", "inflated_claim"],
  [/\bgame[- ]changer\b/gi, "meaningful shift", "inflated_claim"],
  [/\bdouble[- ]edged sword\b/gi, "tradeoff", "ai_cliche"],
  [/\bnavigate the complexities of\b/gi, "manage", "ai_cliche"],
  [/\bat the end of the day,?\s*/gi, "", "filler_phrase"],
  [/\bAt its core,?\s*/gi, "", "pseudo_deep_phrase"],
  [/\bWhat really matters is\b/gi, "The main factor is", "pseudo_deep_phrase"],
  [/\bThe real question is whether\b/gi, "Whether", "pseudo_deep_phrase"],
  [/\bThat(?:'s| is) the real win\.?\s*/gi, "", "one_line_closer"],
  [/\bThat distinction matters\.?\s*/gi, "", "one_line_closer"],
  [/\bRead that again\.?\s*/gi, "", "one_line_closer"],
  [/\bLet that sink in\.?\s*/gi, "", "one_line_closer"],
  [/\bHere(?:'s| is) the (?:kicker|catch|breakdown|truth):?\s*/gi, "", "chat_leftover"],
  [/\bHope this helps!?\s*/gi, "", "chat_leftover"],
];

export function applyHumanizerPass(markdown: string): HumanizerResult {
  if (!markdown || typeof markdown !== "string") {
    return { cleanedText: "", removedTellsCount: 0, tellsFound: [] };
  }

  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;
  let removedTellsCount = 0;
  const tellsSet = new Set<string>();

  const outLines = lines.map((line) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      return line;
    }
    if (inCodeFence || trimmed.startsWith("|") || trimmed.startsWith("#")) {
      return line;
    }

    let next = line;

    // 1. Rewrite "It's not just X; it's Y" / "not merely X, but Y"
    const contrastRe = /\b(?:It is|It's)?\s*not\s+(?:just|only|merely)\s+([^,.]+?)[,;]\s*(?:it is|it's|but also|but)\s+/gi;
    if (contrastRe.test(next)) {
      next = next.replace(contrastRe, (_m, _ignored) => "");
      removedTellsCount += 1;
      tellsSet.add("not_x_but_y");
    }

    // 2. Apply targeted phrase substitutions
    for (const [pattern, replacement, tag] of EXACT_PHRASE_REPLACEMENTS) {
      if (pattern.test(next)) {
        next = next.replace(pattern, replacement);
        removedTellsCount += 1;
        tellsSet.add(tag);
      }
    }

    // 3. Normalize repetitive em-dashes in a single line (max 1 per sentence)
    const emDashes = (next.match(/—/g) || []).length;
    if (emDashes > 1) {
      let seen = 0;
      next = next.replace(/\s*—\s*/g, () => {
        seen += 1;
        return seen === 1 ? ", " : ", ";
      });
      removedTellsCount += 1;
      tellsSet.add("excess_em_dash");
    }

    // Fix accidental leading lowercase after stripped prefix
    if (next.trim().length > 1 && /^[a-z]/.test(next.trim()) && line.trim() !== next.trim()) {
      const leadSpace = next.match(/^\s*/)?.[0] || "";
      const body = next.trim();
      next = `${leadSpace}${body[0].toUpperCase()}${body.slice(1)}`;
    }

    return next;
  });

  const cleanedText = outLines
    .filter((l, idx, arr) => {
      // Remove empty consecutive spacing caused by stripped one-line closers
      if (l.trim() === "" && idx > 0 && arr[idx - 1].trim() === "") return false;
      return true;
    })
    .join("\n")
    .trim();

  return {
    cleanedText,
    removedTellsCount,
    tellsFound: Array.from(tellsSet),
  };
}
