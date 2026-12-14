/**
 * Deterministic TypeScript port of `.agents/skills/humanizer/SKILL.md` prose rules.
 * Removes common LLM structural tells ("not X but Y", dramatic one-line closers,
 * pseudo-deep aphorisms, inflated hype adjectives, overused stock words, excessive
 * em-dashes, and chat leftovers) while strictly preserving code fences, inline code,
 * markdown tables, headings, URLs, and numerical figures.
 */

export interface HumanizerResult {
  cleanedText: string;
  removedTellsCount: number;
  tellsFound: string[];
}

const TOKEN_OPEN = "\uE000HP";
const TOKEN_CLOSE = "\uE001";
const TOKEN_GLOBAL_RE = /\uE000HP(\d+)\uE001/g;

const TABLE_SEPARATOR_RE = /^\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?$/;
const CLAUSE_DASH_RE = /(?<=\S)\s*(?:—|\s+--\s+|\s+–\s+)\s*(?=\S)/g;

const LEVERAGE_VERBS: Record<string, string> = {
  leverage: "use",
  leverages: "uses",
  leveraged: "used",
  leveraging: "using",
};

function preserveCase(source: string, target: string): string {
  if (!source || !target) return target;
  if (source.length > 1 && source === source.toUpperCase() && /[A-Z]/.test(source)) {
    return target.toUpperCase();
  }
  if (/^[A-Z]/.test(source)) {
    return target.charAt(0).toUpperCase() + target.slice(1);
  }
  return target.toLowerCase();
}

function capitalizeIfLower(ch: string): string {
  return /^[a-z]$/.test(ch) ? ch.toUpperCase() : ch;
}

function detectProtectedTableLines(lines: string[]): boolean[] {
  const isTable = lines.map((line) => {
    const trimmed = line.trim();
    return trimmed.startsWith("|") || TABLE_SEPARATOR_RE.test(trimmed);
  });

  // Also protect borderless pipe tables (`Col A | Col B` + `--- | ---`)
  for (let i = 0; i < lines.length; i += 1) {
    if (!TABLE_SEPARATOR_RE.test(lines[i].trim())) continue;
    isTable[i] = true;
    if (i > 0 && lines[i - 1].includes("|")) {
      isTable[i - 1] = true;
    }
    let j = i + 1;
    while (j < lines.length && lines[j].trim() !== "" && lines[j].includes("|")) {
      isTable[j] = true;
      j += 1;
    }
  }

  return isTable;
}

const SINGLE_PASS_MASK_RE =
  /`[^`\n]+`|\]\(([^)\s]+)\)|(\b(?:https?:\/\/|www\.)[^\s<>()[\]"']+)|((?:(?<![A-Za-z])[+\-])?[$€£¥]?\d[\d,]*(?:\.\d+)?(?:[%xX]|[mMhHdDyY]\b)?(?:\s*[–—:/-]\s*[+\-$€£¥]?\d[\d,]*(?:\.\d+)?%?)*)/g;

function maskProtectedSpans(line: string, store: string[]): string {
  const hold = (raw: string): string => {
    const idx = store.length;
    store.push(raw);
    return `${TOKEN_OPEN}${idx}${TOKEN_CLOSE}`;
  };

  return line.replace(
    SINGLE_PASS_MASK_RE,
    (fullMatch: string, mdLinkTarget?: string, bareUrl?: string, numericSpan?: string): string => {
      if (mdLinkTarget !== undefined) {
        return `](${hold(mdLinkTarget)})`;
      }
      if (bareUrl !== undefined) {
        const trimmed = bareUrl.replace(/[.,;:!?]+$/, "");
        const suffix = bareUrl.slice(trimmed.length);
        return `${hold(trimmed)}${suffix}`;
      }
      if (numericSpan !== undefined) {
        return hold(numericSpan);
      }
      return hold(fullMatch);
    }
  );
}

function unmaskProtectedSpans(line: string, store: string[]): string {
  return line.replace(TOKEN_GLOBAL_RE, (_m, idxStr) => store[Number(idxStr)] ?? "");
}

const SENTENCE_PREFIX_RULES: Array<[RegExp, string]> = [
  [/(^|[.!?]\s+)In today's (?:fast-paced|rapidly evolving|ever-changing|complex) (?:world|landscape|markets|trading environment),?\s+([a-zA-Z\uE000])/gi, "staged_opener"],
  [/(^|[.!?]\s+)It(?:'s| is) (?:important|worth) (?:to note|noting) that\s+([a-zA-Z\uE000])/gi, "filler_clause"],
  [/(^|[.!?]\s+)(?:Moreover|Additionally|Furthermore),?\s+([a-zA-Z\uE000])/gi, "ai_stock_word"],
  [/(^|[.!?]\s+)More than ever(?:\s+before)?,\s+([a-zA-Z\uE000])/gi, "inflated_claim"],
  [/(^|[.!?]\s+)At its core,?\s+([a-zA-Z\uE000])/gi, "pseudo_deep_phrase"],
  [/(^|[.!?]\s+)In reality,\s+([a-zA-Z\uE000])/gi, "pseudo_deep_phrase"],
  [/(^|[.!?]\s+)Fundamentally,\s+([a-zA-Z\uE000])/gi, "pseudo_deep_phrase"],
  [/(^|[.!?]\s+)At the end of the day,?\s+([a-zA-Z\uE000])/gi, "filler_phrase"],
  [/(^|[.!?]\s+)(?:In conclusion|To summarize|To sum up|All things considered),?\s+([a-zA-Z\uE000])/gi, "one_line_closer"],
  [/(^|[.!?]\s+)(?:Overall|Ultimately),\s+([a-zA-Z\uE000])/gi, "one_line_closer"],
  [/(^|[.!?]\s+)Without further ado,?\s+([a-zA-Z\uE000])/gi, "staged_opener"],
  [/(^|[.!?]\s+)Let(?:'s| us) be honest[,.]?\s+([a-zA-Z\uE000])/gi, "staged_opener"],
  [/(^|[.!?]\s+)Real talk[:,]?\s+([a-zA-Z\uE000])/gi, "staged_opener"],
  [/(^|[.!?]\s+)Here(?:'s| is) (?:the (?:kicker|catch|breakdown|truth)|what you need to know):?\s+([a-zA-Z\uE000])/gi, "chat_leftover"],
  [/(^|[.!?]\s+)(?:The )?(?:bottom line|takeaway is simple|takeaway is clear):?\s+([a-zA-Z\uE000])/gi, "one_line_closer"],
  [/^()(?:Certainly|Of course|Great question|You(?:'re| are) absolutely right)[!.]\s+([a-zA-Z\uE000])/gi, "chat_leftover"],
];

const EXACT_PHRASE_RULES: Array<{
  pattern: RegExp;
  tag: string;
  replace: string | ((match: string, ...groups: string[]) => string);
}> = [
  { pattern: /\bLet(?:'s| us) delve into\s+/gi, replace: "Reviewing ", tag: "ai_stock_word" },
  { pattern: /\bLet(?:'s| us) explore\s+/gi, replace: "Reviewing ", tag: "staged_opener" },
  { pattern: /\bLet(?:'s| us) break (?:this|it) down\.?\s*/gi, replace: "", tag: "staged_opener" },
  { pattern: /\bdelving into\b/gi, replace: (m) => preserveCase(m, "examining"), tag: "ai_stock_word" },
  { pattern: /\bdelved into\b/gi, replace: (m) => preserveCase(m, "examined"), tag: "ai_stock_word" },
  { pattern: /\bdelves into\b/gi, replace: (m) => preserveCase(m, "examines"), tag: "ai_stock_word" },
  { pattern: /\bdelve into\b/gi, replace: (m) => preserveCase(m, "examine"), tag: "ai_stock_word" },
  { pattern: /\bdelving\b/gi, replace: (m) => preserveCase(m, "examining"), tag: "ai_stock_word" },
  { pattern: /\bdelved\b/gi, replace: (m) => preserveCase(m, "examined"), tag: "ai_stock_word" },
  { pattern: /\bdelves\b/gi, replace: (m) => preserveCase(m, "examines"), tag: "ai_stock_word" },
  { pattern: /\bdelve\b/gi, replace: (m) => preserveCase(m, "examine"), tag: "ai_stock_word" },

  { pattern: /,\s*moreover,?\s+/gi, replace: " also ", tag: "ai_stock_word" },
  { pattern: /\bmoreover\b/gi, replace: (m) => preserveCase(m, "also"), tag: "ai_stock_word" },

  { pattern: /\bplays a crucial role in\b/gi, replace: "is central to", tag: "ai_stock_word" },
  { pattern: /\bplays a crucial role\b/gi, replace: "is a major factor", tag: "ai_stock_word" },
  {
    pattern: /\b(is|are|was|were|be|remains?|becomes?)\s+crucial\b/gi,
    replace: (_m, verb) => `${verb} important`,
    tag: "ai_stock_word",
  },
  { pattern: /\bcrucially\b/gi, replace: (m) => preserveCase(m, "importantly"), tag: "ai_stock_word" },
  { pattern: /\bcrucial\b/gi, replace: (m) => preserveCase(m, "critical"), tag: "ai_stock_word" },

  // Replace buzzword verb uses of "leverage", while leaving financial noun uses ("1:100 leverage", "leverage ratio") intact
  {
    pattern: /\b(leverag(?:e|es|ed|ing))\b(?=\s+(?:this|these|that|those|our|your|their|its|the|a|an)?\s*(?:ai|artificial intelligence|llm|automation|data|analytics|technology|tech|tools?|platforms?|systems?|frameworks?|infrastructure|workflows?|insights?|models?|indicators?|capabilities|features|apis?|webhooks?|scripts?|code|solution|solutions|approach|software|processes?|metrics?|telemetry|ecosystem|network|channels?)\b)/gi,
    replace: (m) => preserveCase(m, LEVERAGE_VERBS[m.toLowerCase()] || "use"),
    tag: "ai_stock_word",
  },
  {
    pattern: /\b(leverag(?:e|es|ed|ing))\b(?=\s+(?:this|these|that|those|our|your|their)\b)/gi,
    replace: (m) => preserveCase(m, LEVERAGE_VERBS[m.toLowerCase()] || "use"),
    tag: "ai_stock_word",
  },

  // Replace abstract uses of "landscape", keeping orientation/layout/visual uses intact
  { pattern: /\bregulatory\s+landscape\b/gi, replace: (m) => preserveCase(m, "regulatory environment"), tag: "ai_stock_word" },
  { pattern: /\bcompetitive\s+landscape\b/gi, replace: (m) => preserveCase(m, "competitive field"), tag: "ai_stock_word" },
  {
    pattern: /\b(?:ever[- ]changing|rapidly[- ]evolving|evolving|shifting|changing)\s+landscape\b/gi,
    replace: (m) => preserveCase(m, "changing conditions"),
    tag: "ai_stock_word",
  },
  {
    pattern: /\b(?:broader|wider|overall)\s+landscape\b/gi,
    replace: (m) => preserveCase(m, "broader picture"),
    tag: "ai_stock_word",
  },
  {
    pattern: /\b(market|trading|macro|macroeconomic|financial|industry|brokerage|liquidity|digital|crypto|fx)\s+landscape\b/gi,
    replace: (_m, domain) => `${domain} environment`,
    tag: "ai_stock_word",
  },
  {
    pattern: /\ba\s+landscape\b(?!\s+(?:mode|orientation|layout|view|format|image|photo|print|design))/gi,
    replace: (m) => preserveCase(m, "a field"),
    tag: "ai_stock_word",
  },
  {
    pattern: /\blandscape\b(?!\s+(?:mode|orientation|layout|view|format|image|photo|print|design))/gi,
    replace: (m) => preserveCase(m, "environment"),
    tag: "ai_stock_word",
  },

  // Replace figurative "robust", keeping statistical uses ("robust standard errors", "robust regression") intact
  {
    pattern: /\brobust\s+(demand|growth|gains|hiring|earnings|support|momentum|reading|print|data)\b/gi,
    replace: (m, noun) => `${preserveCase(m.split(/\s+/)[0] || m, "firm")} ${noun}`,
    tag: "ai_stock_word",
  },
  {
    pattern: /\brobust\b(?!\s+(?:standard errors?|regression|estimators?|statistics|estimation|inference|covariance|variance))/gi,
    replace: (m) => preserveCase(m, "solid"),
    tag: "ai_stock_word",
  },

  { pattern: /\bseamlessly\b/gi, replace: (m) => preserveCase(m, "cleanly"), tag: "ai_stock_word" },
  { pattern: /\bseamless\b/gi, replace: (m) => preserveCase(m, "smooth"), tag: "ai_stock_word" },

  { pattern: /\b(?:is|stands\s+as|serves\s+as)\s+a\s+testament\s+to\b/gi, replace: "shows", tag: "ai_stock_word" },
  { pattern: /\b(?:are|stand\s+as|serve\s+as)\s+a\s+testament\s+to\b/gi, replace: "show", tag: "ai_stock_word" },
  { pattern: /\bwas\s+a\s+testament\s+to\b/gi, replace: "showed", tag: "ai_stock_word" },
  { pattern: /(?<!(?:Old|New|Last Will and)\s+)\btestament\s+to\b/gi, replace: "evidence of", tag: "ai_stock_word" },
  { pattern: /(?<!(?:Old|New|Last Will and)\s+)\btestament\b/gi, replace: "evidence", tag: "ai_stock_word" },

  { pattern: /,\s*more than ever(?:\s+before)?,\s*/gi, replace: " ", tag: "inflated_claim" },
  { pattern: /\bnow more than ever(?:\s+before)?\b/gi, replace: (m) => preserveCase(m, "now"), tag: "inflated_claim" },
  { pattern: /\s*,?\s*\bmore than ever(?:\s+before)?\b/gi, replace: "", tag: "inflated_claim" },

  { pattern: /\ba rich tapestry of\b/gi, replace: (m) => preserveCase(m, "a range of"), tag: "ai_stock_word" },
  { pattern: /\bpivotal moment\b/gi, replace: (m) => preserveCase(m, "key shift"), tag: "inflated_claim" },
  { pattern: /\bpivotal\b/gi, replace: (m) => preserveCase(m, "central"), tag: "inflated_claim" },
  { pattern: /\bgame[- ]changer\b/gi, replace: (m) => preserveCase(m, "meaningful shift"), tag: "inflated_claim" },
  { pattern: /\bdouble[- ]edged sword\b/gi, replace: (m) => preserveCase(m, "tradeoff"), tag: "ai_cliche" },
  { pattern: /\bnavigate the complexities of\b/gi, replace: (m) => preserveCase(m, "manage"), tag: "ai_cliche" },
  { pattern: /\bmeticulously\b/gi, replace: (m) => preserveCase(m, "carefully"), tag: "ai_stock_word" },
  { pattern: /\bmeticulous\b/gi, replace: (m) => preserveCase(m, "careful"), tag: "ai_stock_word" },
  { pattern: /\bunderscores\s+(?:the\s+)?importance\s+of\b/gi, replace: "shows the importance of", tag: "inflated_claim" },
  { pattern: /\bunderscore\s+(?:the\s+)?importance\s+of\b/gi, replace: "show the importance of", tag: "inflated_claim" },
  { pattern: /\bWhat really matters is\b/gi, replace: "The main factor is", tag: "pseudo_deep_phrase" },
  { pattern: /\bThe real question is whether\b/gi, replace: "Whether", tag: "pseudo_deep_phrase" },
  { pattern: /\bThe deeper issue is\b/gi, replace: "The issue is", tag: "pseudo_deep_phrase" },
  { pattern: /\bThe heart of the matter is\b/gi, replace: "The main point is", tag: "pseudo_deep_phrase" },
  { pattern: /\bat the end of the day,?\s*/gi, replace: "", tag: "filler_phrase" },
  { pattern: /\b(?:I )?Hope this helps!?\s*/gi, replace: "", tag: "chat_leftover" },
  { pattern: /\bLet me know if you(?:'d like| want| need)[^.!?\n]*\.?\s*/gi, replace: "", tag: "chat_leftover" },
];

const ONE_LINE_CLOSER_RE =
  /(^|[.!?]\s+)(?:That(?:'s| is) the (?:real )?(?:win|difference|point|takeaway)|(?:That|This) distinction matters|Read (?:that|this|it) again|Let that sink in|Think about (?:that|it)|(?:And )?(?:that|it|this) makes all the difference|(?:Only )?Time will tell|This is just the beginning|The future looks bright[^.!?\n]*|Exciting times (?:lie )?ahead[^.!?\n]*)\.?/gi;

const STANDALONE_FRAGMENT_CLOSER_RE =
  /(^|[.!?]\s+)(?:Full stop|Period|No guesswork|No exceptions)\.?\s*$/gi;

interface LineWork {
  raw: string;
  skip: boolean;
  wasNonEmpty: boolean;
  masked: string;
  store: string[];
  changed: boolean;
  dashCount: number;
}

export function applyHumanizerPass(markdown: string): HumanizerResult {
  if (!markdown || typeof markdown !== "string") {
    return { cleanedText: "", removedTellsCount: 0, tellsFound: [] };
  }

  const lines = markdown.split(/\r?\n/);
  const tableFlags = detectProtectedTableLines(lines);

  let activeFence: { char: string; len: number } | null = null;
  let removedTellsCount = 0;
  const tellsSet = new Set<string>();

  const prepared: LineWork[] = lines.map((line, idx) => {
    const trimmed = line.trim();
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})(.*)$/);
    if (fenceMatch) {
      const char = fenceMatch[1][0];
      const len = fenceMatch[1].length;
      if (!activeFence) {
        activeFence = { char, len };
        return { raw: line, skip: true, wasNonEmpty: trimmed.length > 0, masked: line, store: [], changed: false, dashCount: 0 };
      }
      if (activeFence.char === char && len >= activeFence.len && fenceMatch[2].trim() === "") {
        activeFence = null;
        return { raw: line, skip: true, wasNonEmpty: trimmed.length > 0, masked: line, store: [], changed: false, dashCount: 0 };
      }
    }

    if (activeFence || tableFlags[idx] || trimmed.startsWith("#")) {
      return { raw: line, skip: true, wasNonEmpty: trimmed.length > 0, masked: line, store: [], changed: false, dashCount: 0 };
    }

    const store: string[] = [];
    const masked = maskProtectedSpans(line, store);
    let next = masked;
    let changed = false;

    // 1. Strip stacked sentence-start AI openers and filler prefixes
    for (let pass = 0; pass < 4; pass += 1) {
      let passChanged = false;
      for (const [pattern, tag] of SENTENCE_PREFIX_RULES) {
        pattern.lastIndex = 0;
        if (pattern.test(next)) {
          pattern.lastIndex = 0;
          next = next.replace(pattern, (_m, prefix: string, firstChar: string) => {
            return `${prefix}${capitalizeIfLower(firstChar)}`;
          });
          removedTellsCount += 1;
          tellsSet.add(tag);
          changed = true;
          passChanged = true;
        }
      }
      if (!passChanged) break;
    }

    // 2. Rewrite "not X, but Y" contrasts only when negative half holds no protected tokens
    const contrastRe =
      /(^|[.!?]\s+|\s+)(?:(?:It(?:'s| is)|This(?:'s| is)|That(?:'s| is))\s+not\s+(?:just|only|merely)|not\s+(?:just|merely))\s+(?:about\s+)?([^,.!?]+?)[,;]\s*(?:it(?:'s| is)|that(?:'s| is)|but(?:\s+also)?)\s+([a-zA-Z\uE000])/gi;
    next = next.replace(contrastRe, (fullMatch, lead: string, negPart: string, nextChar: string) => {
      if (negPart.includes(TOKEN_OPEN)) {
        return fullMatch;
      }
      removedTellsCount += 1;
      tellsSet.add("not_x_but_y");
      changed = true;
      const shouldCap = lead === "" || /[.!?]\s+$/.test(lead);
      return `${lead}${shouldCap ? capitalizeIfLower(nextChar) : nextChar}`;
    });

    // 3. Strip forced one-line closers and trailing dramatic fragments
    ONE_LINE_CLOSER_RE.lastIndex = 0;
    if (ONE_LINE_CLOSER_RE.test(next)) {
      ONE_LINE_CLOSER_RE.lastIndex = 0;
      next = next.replace(ONE_LINE_CLOSER_RE, (_m, prefix: string) => (prefix.trim() ? prefix[0] : ""));
      removedTellsCount += 1;
      tellsSet.add("one_line_closer");
      changed = true;
    }

    STANDALONE_FRAGMENT_CLOSER_RE.lastIndex = 0;
    if (STANDALONE_FRAGMENT_CLOSER_RE.test(next)) {
      STANDALONE_FRAGMENT_CLOSER_RE.lastIndex = 0;
      next = next.replace(STANDALONE_FRAGMENT_CLOSER_RE, (_m, prefix: string) => (prefix.trim() ? prefix[0] : ""));
      removedTellsCount += 1;
      tellsSet.add("one_line_closer");
      changed = true;
    }

    // 4. Apply exact phrase and stock-word substitutions
    for (const rule of EXACT_PHRASE_RULES) {
      rule.pattern.lastIndex = 0;
      if (rule.pattern.test(next)) {
        rule.pattern.lastIndex = 0;
        next =
          typeof rule.replace === "string"
            ? next.replace(rule.pattern, rule.replace)
            : next.replace(rule.pattern, rule.replace);
        removedTellsCount += 1;
        tellsSet.add(rule.tag);
        changed = true;
      }
    }

    CLAUSE_DASH_RE.lastIndex = 0;
    const dashCount = (next.match(CLAUSE_DASH_RE) || []).length;

    return {
      raw: line,
      skip: false,
      wasNonEmpty: trimmed.length > 0,
      masked: next,
      store,
      changed,
      dashCount,
    };
  });

  // 5. Normalize excessive clause dashes (2+ on one line, or 3+ across the entire document)
  const totalDocDashes = prepared.reduce((acc, item) => acc + (item.skip ? 0 : item.dashCount), 0);
  let docDashesSeen = 0;

  const outLines: string[] = [];
  for (const item of prepared) {
    if (item.skip) {
      outLines.push(item.raw);
      continue;
    }

    let next = item.masked;
    let changed = item.changed;

    if (item.dashCount > 1) {
      CLAUSE_DASH_RE.lastIndex = 0;
      next = next.replace(CLAUSE_DASH_RE, ", ");
      removedTellsCount += 1;
      tellsSet.add("excess_em_dash");
      changed = true;
    } else if (item.dashCount === 1 && totalDocDashes > 2) {
      docDashesSeen += 1;
      if (docDashesSeen > 1) {
        CLAUSE_DASH_RE.lastIndex = 0;
        next = next.replace(CLAUSE_DASH_RE, ", ");
        removedTellsCount += 1;
        tellsSet.add("excess_em_dash");
        changed = true;
      }
    }

    if (!changed) {
      outLines.push(item.raw);
      continue;
    }

    // Clean punctuation/spacing artifacts only on lines we modified
    const leadSpace = next.match(/^\s*/)?.[0] || "";
    let body = next.trim();
    body = body
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\s+([,.;:!?])/g, "$1")
      .replace(/,\s*,+/g, ",")
      .replace(/([.!?])\s*,+/g, "$1")
      .trim();

    if (body.length > 0 && /^[a-z]/.test(body) && item.raw.trim() !== body) {
      body = `${body[0].toUpperCase()}${body.slice(1)}`;
    }

    const restored = unmaskProtectedSpans(body ? `${leadSpace}${body}` : "", item.store);
    if (item.wasNonEmpty && restored.trim() === "") {
      continue;
    }
    outLines.push(restored);
  }

  const cleanedText = outLines
    .filter((l, idx, arr) => !(l.trim() === "" && idx > 0 && arr[idx - 1].trim() === ""))
    .join("\n")
    .trim();

  return {
    cleanedText,
    removedTellsCount,
    tellsFound: Array.from(tellsSet),
  };
}

