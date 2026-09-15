/**
 * iFXTrades OS — Prohibited Language & Editorial Policy Scanner
 * Location: /ifx-os/engine/editorial/policy/prohibitedLanguage.ts
 * 
 * Enforces institutional compliance: rejects hype, guaranteed certainty,
 * fake win-rate claims, financial advice framing, and speculative absolutes.
 */

export interface ProhibitedTermRule {
  pattern: RegExp;
  category: 'HYPE' | 'GUARANTEE' | 'FINANCIAL_ADVICE' | 'FAKE_CLAIMS' | 'SPECULATIVE_CERTAINTY';
  reason: string;
}

export const PROHIBITED_TERM_RULES: ProhibitedTermRule[] = [
  // 1. Hype & Sensationalism
  {
    pattern: /\b(?:skyrocketing|skyrockets?|explodes?|exploding|insane rally|bloodbath|epic collapse|to the moon|parabolic moon)\b/i,
    category: 'HYPE',
    reason: 'Sensationalist or hype terminology is strictly prohibited in institutional copy'
  },
  // 2. Guaranteed Certainty & Risk-Free Claims
  {
    pattern: /\b(?:guaranteed(?:\s+profits?)?|100%\s*(?:sure|certain|guaranteed)|risk[- ]free|certain\s+profit|can['’]t\s+lose|zero\s+risk)\b/i,
    category: 'GUARANTEE',
    reason: 'Guaranteed outcome, zero risk, or certainty claims are prohibited'
  },
  // 3. Fake Claims & Win Rates
  {
    pattern: /\b(?:\d+%\s*win\s*rate|doubled\s+(?:my|your)\s+account|easy\s+money|free\s+money|get\s+rich)\b/i,
    category: 'FAKE_CLAIMS',
    reason: 'Win-rate promises and get-rich phrasing violate institutional compliance'
  },
  // 4. Financial Advice / Imperative Trading Direction & Unsupported Targets
  {
    pattern: /\b(?:you\s+must\s+(?:buy|sell)|buy\s+now|sell\s+now|strong\s+buy\s+signal|trade\s+this\s+signal|buy\s+immediately|short\s+this\s+now|price\s+target\s+of|target\s+price\s+of|guaranteed\s+target|price\s+target:\s*\$?\d+|target:\s*\$?\d+)\b/i,
    category: 'FINANCIAL_ADVICE',
    reason: 'Direct trading directives, trade calls, or unsupported price targets violate regulatory editorial boundaries'
  },
  // 5. Speculative Certainty Disguised as Fact ("could" into "will")
  {
    pattern: /\b(?:will\s+definitely|will\s+(?:crash|rally|surge|plunge)\s+to|inevitable\s+(?:crash|surge|win)|without\s+(?:a\s+)?doubt\s+will|undeniably\s+will)\b/i,
    category: 'SPECULATIVE_CERTAINTY',
    reason: 'Future market moves cannot be presented as definitive facts or unconditional outcomes; use conditional phrasing'
  },
  // 6. Fake Quotes & Fabricated Insider Claims
  {
    pattern: /\b(?:an?\s+insider\s+(?:reveals?|confirms?|stated?|claims?)|anonymous\s+sources?\s+(?:claimed?|said)|confidential\s+sources?\s+(?:says?|revealed?))\b/i,
    category: 'FAKE_CLAIMS',
    reason: 'Fabricated, unverified insider, or anonymous source quotes are prohibited'
  },
  // 7. Fabricated Trading Performance & No-Loss Language
  {
    pattern: /\b(?:\+\d+\s*pips\s+guaranteed|track\s+record\s+of\s+\d+%|clients?\s+gained\s+\d+%|proven\s+\d+%\s*success|no[- ]loss)\b/i,
    category: 'FAKE_CLAIMS',
    reason: 'Fabricated performance claims or no-loss phrasing violate regulatory editorial standards'
  }
];

export interface PolicyScanResult {
  passed: boolean;
  violations: Array<{
    matched: string;
    category: ProhibitedTermRule['category'];
    reason: string;
  }>;
}

/**
 * Scans content against prohibited terms and compliance patterns
 */
export function scanForProhibitedLanguage(text: string): PolicyScanResult {
  const violations: PolicyScanResult['violations'] = [];

  if (!text || typeof text !== 'string') {
    return { passed: true, violations: [] };
  }

  for (const rule of PROHIBITED_TERM_RULES) {
    const match = text.match(rule.pattern);
    if (match) {
      violations.push({
        matched: match[0],
        category: rule.category,
        reason: rule.reason
      });
    }
  }

  return {
    passed: violations.length === 0,
    violations
  };
}
