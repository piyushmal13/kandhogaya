/**
 * IFX Code Intelligence — Deterministic Static Rule Engine & Secret Redactor
 * Pure, non-executing line-by-line analysis for MQL4, MQL5, Pine Script, and Python.
 * Never fabricates drawdown percentages or prop-firm pass guarantees.
 */

export type SupportedStrategyLang = "mql4" | "mql5" | "pinescript" | "python";

export interface SecretRedaction {
  kind: string;
  line: number;
  preview: string;
}

export interface StaticAuditFinding {
  ruleId: string;
  language: SupportedStrategyLang | "all";
  category: "risk" | "security" | "execution" | "repainting" | "reliability";
  severity: "CRITICAL" | "WARNING" | "NOTICE";
  confidence: "HIGH" | "MEDIUM";
  line: number;
  endLine?: number;
  title: string;
  description: string;
  evidence: string;
  fix: string;
  verificationSteps: string[];
  codeSnippet?: string;
}

const SECRET_PATTERNS: Array<{ kind: string; regex: RegExp; replacement: string }> = [
  {
    kind: "Telegram Bot Token",
    regex: /\b\d{8,12}:[A-Za-z0-9_-]{30,45}\b/g,
    replacement: "[REDACTED_TELEGRAM_TOKEN]",
  },
  {
    kind: "IFX Sync Token",
    regex: /\bifx_st_[A-Za-z0-9_-]{12,}\b/g,
    replacement: "[REDACTED_IFX_SYNC_TOKEN]",
  },
  {
    kind: "Bearer Token",
    regex: /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
    replacement: "Bearer [REDACTED_TOKEN]",
  },
  {
    kind: "AWS Access Key",
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
    replacement: "[REDACTED_AWS_KEY]",
  },
  {
    kind: "Provider API Key",
    regex: /\b(?:sk-|sk_|gsk_|ghp_|gho_|AIza)[A-Za-z0-9_-]{12,}\b/g,
    replacement: "[REDACTED_API_KEY]",
  },
  {
    kind: "JWT Token",
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{6,}\b/g,
    replacement: "[REDACTED_JWT]",
  },
  {
    kind: "PEM Private Key",
    regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g,
    replacement: "[REDACTED_PRIVATE_KEY]",
  },
  {
    kind: "Database URL Credential",
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s/]+:[^@\s]+@/gi,
    replacement: "db://[REDACTED_CREDENTIALS]@",
  },
  {
    kind: "API Key Assignment",
    regex: /\b(api[_-]?key|secret|token|password|investor[_-]?password|webhook[_-]?secret)\s*[:=]\s*["']?([^"'\s\n;]{6,})["']?/gi,
    replacement: '$1 = "[REDACTED_SECRET]"',
  },
  {
    kind: "Email Address",
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    replacement: "[REDACTED_EMAIL]",
  },
];

/**
 * Redacts credentials, tokens, passwords, and emails before external AI calls
 * or echoing source evidence back to clients.
 */
export function redactStrategySecrets(source: string): {
  redacted: string;
  findings: SecretRedaction[];
} {
  const lines = source.split(/\r?\n/);
  const findings: SecretRedaction[] = [];
  const redactedLines = lines.map((lineText, idx) => {
    let out = lineText;
    for (const pat of SECRET_PATTERNS) {
      pat.regex.lastIndex = 0;
      if (pat.regex.test(out)) {
        findings.push({
          kind: pat.kind,
          line: idx + 1,
          preview: `${pat.kind} masked on line ${idx + 1}`,
        });
        pat.regex.lastIndex = 0;
        out = out.replace(pat.regex, pat.replacement);
      }
    }
    return out;
  });
  return { redacted: redactedLines.join("\n"), findings };
}

function findFirstLine(lines: string[], predicate: (line: string) => boolean): number | null {
  let inBlockComment = false;
  for (let i = 0; i < lines.length; i += 1) {
    let raw = lines[i];
    if (inBlockComment) {
      const endIdx = raw.indexOf("*/");
      if (endIdx === -1) continue;
      raw = raw.slice(endIdx + 2);
      inBlockComment = false;
    }
    const startIdx = raw.indexOf("/*");
    if (startIdx !== -1) {
      const endIdx = raw.indexOf("*/", startIdx + 2);
      if (endIdx === -1) {
        raw = raw.slice(0, startIdx);
        inBlockComment = true;
      } else {
        raw = raw.slice(0, startIdx) + raw.slice(endIdx + 2);
      }
    }
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("#")) continue;
    if (predicate(raw)) return i + 1;
  }
  return null;
}

function clipEvidence(lineText: string | undefined): string {
  if (!lineText) return "(file-level absence check)";
  const trimmed = lineText.trim();
  return trimmed.length > 140 ? `${trimmed.slice(0, 137)}...` : trimmed;
}

/**
 * Scans strategy source code deterministically without executing it.
 */
export function scanStrategyCode(
  source: string,
  langInput: SupportedStrategyLang = "mql5"
): {
  redactedSource: string;
  redactions: SecretRedaction[];
  findings: StaticAuditFinding[];
} {
  const { redacted, findings: redactions } = redactStrategySecrets(source);
  const lines = redacted.split(/\r?\n/);
  const lowerAll = redacted.toLowerCase();
  const findings: StaticAuditFinding[] = [];

  // SEC-001: Hardcoded secrets detected
  for (const r of redactions) {
    findings.push({
      ruleId: "SEC-001",
      language: "all",
      category: "security",
      severity: "CRITICAL",
      confidence: "HIGH",
      line: r.line,
      title: `Hardcoded ${r.kind} Detected`,
      description: `Line ${r.line} appears to contain a literal credential or personal identifier. Remove it from source code and load it from environment/input settings at runtime.`,
      evidence: clipEvidence(lines[r.line - 1]),
      fix: "Replace hardcoded secrets with externalized runtime inputs or environment variables and rotate the exposed credential.",
      verificationSteps: [
        "Revoke and rotate the exposed token/password immediately.",
        "Confirm no literal credentials remain in git history or shared EA builds.",
      ],
    });
  }

  // RISK-001: Martingale / lot escalation / grid multiplier (avoids false positives on ATR/stdev multipliers)
  const martingaleLine = findFirstLine(lines, (l) => {
    const isBenignVolMult = /\b(?:atr|stdev|std|range|band|risk|tp|sl|stop)[_\s]*(?:mult|multiplier|\*)/i.test(l);
    if (isBenignVolMult && !/\b(lot|grid|martingale|orderlots|volume)\b/i.test(l)) return false;
    return /\b(martingale|grid_?mult|lot_?mult|lot_?multiplier)\b|\b(lot|lots|volume|orderlots\(\))\s*(?:\*=|=\s*(?:lot|lots|volume|base_?lot)\s*\*)\s*(?:1\.[2-9]|[2-9])/i.test(l);
  });
  if (martingaleLine !== null) {
    findings.push({
      ruleId: "RISK-001",
      language: langInput,
      category: "risk",
      severity: "CRITICAL",
      confidence: "HIGH",
      line: martingaleLine,
      title: "Martingale / Lot-Escalation Exposure Detected",
      description: `Exponential or grid position sizing detected near line ${martingaleLine}. Consecutive losing streaks can breach drawdown limits rapidly.`,
      evidence: clipEvidence(lines[martingaleLine - 1]),
      fix: "Replace geometric lot scaling with fixed-fractional equity risk sizing (e.g., 0.25%–1.0% per trade based on stop distance).",
      verificationSteps: [
        "Verify lot size stays bounded after 10 consecutive simulated losses.",
        "Run historical stress test with widened spreads and gap bars.",
      ],
    });
  }

  // RISK-002: Missing stop-loss logic
  const hasStopLoss =
    /(stoploss|stop_?loss|\bsl\b|strategy\.exit\s*\([^)]*loss|order_send.*sl|sl_pips|atr\s*\*)/i.test(lowerAll);
  const hasZeroSlOrder = findFirstLine(lines, (l) =>
    /OrderSend\s*\([^)]*,\s*0(?:\.0+)?\s*,\s*0(?:\.0+)?\s*[,)]/i.test(l)
  );
  if (!hasStopLoss || hasZeroSlOrder !== null) {
    const lineNum = hasZeroSlOrder ?? 1;
    findings.push({
      ruleId: "RISK-002",
      language: langInput,
      category: "risk",
      severity: "CRITICAL",
      confidence: hasZeroSlOrder !== null ? "HIGH" : "MEDIUM",
      line: lineNum,
      title: hasZeroSlOrder !== null ? "OrderSend Submits Zero Stop-Loss" : "No Explicit Stop-Loss Found",
      description:
        hasZeroSlOrder !== null
          ? `OrderSend on line ${lineNum} appears to pass 0 for stop-loss/take-profit parameters.`
          : "Static scan did not locate explicit stop-loss definitions (StopLoss/SL/strategy.exit). Unbounded positions risk catastrophic loss on macro spikes.",
      evidence: clipEvidence(hasZeroSlOrder !== null ? lines[lineNum - 1] : undefined),
      fix: "Attach a broker-side Stop-Loss on every order entry based on structural invalidation or ATR multiple.",
      verificationSteps: [
        "Confirm every entry execution path populates a non-zero stop-loss price.",
        "Verify broker stop-level constraints (SYMBOL_TRADE_STOPS_LEVEL) before sending orders.",
      ],
    });
  }

  // RISK-003: Missing spread / slippage protection
  const hasSpreadCheck = /(symbol_spread|maxspread|max_?spread|deviation|slippage|commission)/i.test(lowerAll);
  if (!hasSpreadCheck) {
    findings.push({
      ruleId: "RISK-003",
      language: langInput,
      category: "execution",
      severity: "WARNING",
      confidence: "MEDIUM",
      line: 1,
      title: "Missing Spread / Slippage Filter",
      description:
        "No spread threshold or slippage/deviation guard was detected. Rollover or news spread spikes can degrade live execution relative to backtests.",
      evidence: "(file-level absence check)",
      fix: "Check current symbol spread against a maximum threshold before entering and configure realistic fee/slippage stress tests.",
      verificationSteps: [
        "Test order rejection when simulated spread exceeds MaxSpread.",
        "Stress-test strategy with 2x–3x baseline spread and slippage.",
      ],
    });
  }

  // RISK-004: Missing news / macro session filter
  const hasNewsOrSession = /(calendar|news_?filter|session|trade_?hours|hour\(\)|dayofweek|timehour|in_session)/i.test(lowerAll);
  if (!hasNewsOrSession) {
    findings.push({
      ruleId: "RISK-004",
      language: langInput,
      category: "risk",
      severity: "WARNING",
      confidence: "MEDIUM",
      line: 1,
      title: "No Macro Event / Session Window Guard",
      description:
        "Strategy does not appear to restrict trading around rollover or high-impact economic announcements (e.g., CPI, NFP, central bank decisions).",
      evidence: "(file-level absence check)",
      fix: "Add an explicit session-hour filter and optional blackout window around scheduled high-impact releases.",
      verificationSteps: [
        "Confirm entries are blocked during configured news blackout windows.",
        "Verify timezone normalization is explicitly UTC.",
      ],
    });
  }

  // RISK-005: Missing daily drawdown / equity guard
  const hasEquityGuard = /(max_?drawdown|daily_?loss|equity_?stop|accountequity|account_equity|max_dd|drawdown_limit)/i.test(lowerAll);
  if (!hasEquityGuard) {
    findings.push({
      ruleId: "RISK-005",
      language: langInput,
      category: "risk",
      severity: "NOTICE",
      confidence: "MEDIUM",
      line: 1,
      title: "No Daily Drawdown / Equity Circuit Breaker",
      description:
        "No account-level daily loss limit or equity-stop routine was detected. Funded/prop and live accounts typically require automated kill-switches.",
      evidence: "(file-level absence check)",
      fix: "Track start-of-day equity and block new entries when realized + floating loss exceeds the configured daily cap.",
      verificationSteps: [
        "Simulate hitting the daily cap mid-session and confirm new entries halt.",
      ],
    });
  }

  // MQL4-001: Unchecked OrderSend return code
  if (langInput === "mql4") {
    const uncheckedMql4 = findFirstLine(
      lines,
      (l) => /^\s*OrderSend\s*\(/.test(l) && !/ticket\s*=|int\s+\w+\s*=|if\s*\(/i.test(l)
    );
    if (uncheckedMql4 !== null) {
      findings.push({
        ruleId: "MQL4-001",
        language: "mql4",
        category: "reliability",
        severity: "WARNING",
        confidence: "HIGH",
        line: uncheckedMql4,
        title: "Unchecked MQL4 OrderSend Return Ticket",
        description: `Line ${uncheckedMql4} invokes OrderSend without capturing its return ticket or inspecting GetLastError().`,
        evidence: clipEvidence(lines[uncheckedMql4 - 1]),
        fix: "Assign the return value to `int ticket = OrderSend(...)` and handle `ticket < 0` with `GetLastError()` logging and retry policy.",
        verificationSteps: ["Confirm requotes/margin rejections are logged and never trigger duplicate blind retries."],
      });
    }
  }

  // MQL5-001: Unchecked CTrade / OrderSend retcode
  if (langInput === "mql5") {
    const tradeCallLine = findFirstLine(lines, (l) => /\.(Buy|Sell|PositionOpen)\s*\(/i.test(l));
    if (tradeCallLine !== null && !/(ResultRetcode|TRADE_RETCODE_DONE|GetLastError)/i.test(lowerAll)) {
      findings.push({
        ruleId: "MQL5-001",
        language: "mql5",
        category: "reliability",
        severity: "WARNING",
        confidence: "HIGH",
        line: tradeCallLine,
        title: "Unchecked MQL5 CTrade Execution Retcode",
        description: `CTrade execution near line ${tradeCallLine} does not verify ResultRetcode() against TRADE_RETCODE_DONE.`,
        evidence: clipEvidence(lines[tradeCallLine - 1]),
        fix: "Inspect `trade.ResultRetcode()` after every order call and handle partial fills or broker rejections cleanly.",
        verificationSteps: ["Test order rejection handling in Strategy Tester with insufficient margin."],
      });
    }
  }

  // PINE-001 / PINE-002: Repainting & intrabar risk
  if (langInput === "pinescript") {
    const lookaheadLine = findFirstLine(lines, (l) => /lookahead_on/i.test(l));
    if (lookaheadLine !== null) {
      findings.push({
        ruleId: "PINE-001",
        language: "pinescript",
        category: "repainting",
        severity: "CRITICAL",
        confidence: "HIGH",
        line: lookaheadLine,
        title: "Pine Script Future-Data Lookahead (Repainting)",
        description: `Line ${lookaheadLine} uses barmerge.lookahead_on, which can expose future higher-timeframe data during historical backtests.`,
        evidence: clipEvidence(lines[lookaheadLine - 1]),
        fix: "Use `barmerge.lookahead_off` and reference confirmed closed higher-timeframe bars (`[1]`).",
        verificationSteps: ["Verify signals on historical bars match real-time bar-close alerts."],
      });
    }
    const tickLine = findFirstLine(lines, (l) => /calc_on_every_tick\s*=\s*true/i.test(l));
    if (tickLine !== null) {
      findings.push({
        ruleId: "PINE-002",
        language: "pinescript",
        category: "repainting",
        severity: "WARNING",
        confidence: "HIGH",
        line: tickLine,
        title: "calc_on_every_tick=true Intrabar Divergence",
        description: `Line ${tickLine} enables intrabar recalculation, which often causes live fills to diverge from OHLC bar-close backtests.`,
        evidence: clipEvidence(lines[tickLine - 1]),
        fix: "Default to `calc_on_every_tick=false` unless tick-level simulation is explicitly validated.",
        verificationSteps: ["Compare bar-close backtest trades against forward paper signals."],
      });
    }
  }

  // PY-001: Bare except around execution code
  if (langInput === "python") {
    const bareExceptLine = findFirstLine(lines, (l) => /^\s*except\s*:\s*$/.test(l));
    if (bareExceptLine !== null) {
      findings.push({
        ruleId: "PY-001",
        language: "python",
        category: "reliability",
        severity: "WARNING",
        confidence: "HIGH",
        line: bareExceptLine,
        title: "Bare Exception Handler Risks Silent Order Failures",
        description: `Line ${bareExceptLine} uses a bare \`except:\` clause that swallows KeyboardInterrupt and order errors silently.`,
        evidence: clipEvidence(lines[bareExceptLine - 1]),
        fix: "Catch specific exceptions, log structured error context, and halt new submissions on repeated execution failures.",
        verificationSteps: ["Confirm API timeouts trigger explicit alerts rather than silent skips."],
      });
    }
  }

  return {
    redactedSource: redacted,
    redactions,
    findings,
  };
}
