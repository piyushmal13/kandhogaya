/**
 * IFX AI Multi-Turn Strategy Conversation State Machine
 * Tracks confirmed parameters across turns, applies natural-language revisions
 * without wiping previously confirmed values, and asks only relevant missing questions.
 */

export type ConversationPhase =
  | "NEW_CONVERSATION"
  | "UNDERSTANDING_INTENT"
  | "COLLECTING_PARAMETERS"
  | "CLARIFYING_RULES"
  | "VALIDATING_MARKET"
  | "VALIDATING_DATA"
  | "PREPARING_DRAFT"
  | "AWAITING_REVIEW"
  | "READY_FOR_SIMULATION"
  | "RUNNING_BACKTEST"
  | "ANALYZING_RESULTS"
  | "REVISING_STRATEGY"
  | "COMPLETED"
  | "UNAVAILABLE";

export interface ConversationalStrategyState {
  phase: ConversationPhase;
  instrument: string | null;
  timeframe: string | null;
  sessionFilter: "ALL" | "ASIA" | "LONDON" | "NEW_YORK" | "LDN_NY_OVERLAP" | null;
  riskPct: number | null;
  stopLossPct: number | null;
  takeProfitPct: number | null;
  excludeHighImpactNews: boolean;
  entryIdea: string | null;
  confirmedFields: string[];
  missingQuestions: string[];
  revisionCount: number;
  lastChangeSummary: string | null;
}

export function createInitialConversationState(): ConversationalStrategyState {
  return {
    phase: "NEW_CONVERSATION",
    instrument: null,
    timeframe: null,
    sessionFilter: null,
    riskPct: null,
    stopLossPct: null,
    takeProfitPct: null,
    excludeHighImpactNews: false,
    entryIdea: null,
    confirmedFields: [],
    missingQuestions: [],
    revisionCount: 0,
    lastChangeSummary: null,
  };
}

const KNOWN_SYMBOLS = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "USDCAD", "USDCHF", "XAUUSD", "BTCUSDT", "ETHUSDT"];

function detectSymbol(text: string): string | null {
  const up = text.toUpperCase();
  if (/\bGOLD\b|\bXAU\/?USD\b|\bXAUUSD\b/.test(up)) return "XAUUSD";
  if (/\bBITCOIN\b|\bBTC\/?USDT?\b/.test(up)) return "BTCUSDT";
  if (/\bETHEREUM\b|\bETH\/?USDT?\b/.test(up)) return "ETHUSDT";
  for (const sym of KNOWN_SYMBOLS) {
    if (up.includes(sym) || up.includes(`${sym.slice(0, 3)}/${sym.slice(3)}`)) return sym;
  }
  return null;
}

function detectTimeframe(text: string): string | null {
  const low = text.toLowerCase();
  if (/\bhourly\b/.test(low)) return "1h";
  const match = low.match(/\b(1|5|15|30)[\s-]*(?:m|min|minute|minutes)\b|\b(1|4)[\s-]*(?:h|hr|hour|hours)\b|\b(1d|daily)\b/);
  if (!match) return null;
  if (match[1]) return `${match[1]}m`;
  if (match[2]) return `${match[2]}h`;
  return "1d";
}

function detectSession(text: string): ConversationalStrategyState["sessionFilter"] | undefined {
  const low = text.toLowerCase();
  if (/\boverlap\b|\blondon[\s-]*(?:new york|ny)\b/.test(low)) return "LDN_NY_OVERLAP";
  if (/\blondon\b/.test(low)) return "LONDON";
  if (/\bnew york\b|\bny session\b/.test(low)) return "NEW_YORK";
  if (/\basian?\b|\btokyo\b/.test(low)) return "ASIA";
  if (/\ball sessions\b|\b24h\b/.test(low)) return "ALL";
  return undefined;
}

/**
 * Applies a natural-language user turn incrementally while preserving confirmed fields.
 */
export function applyConversationTurn(
  prev: ConversationalStrategyState,
  userMessage: string
): ConversationalStrategyState {
  const trimmed = userMessage.trim();
  if (!trimmed) return prev;
  const low = trimmed.toLowerCase();
  const changes: string[] = [];

  const next: ConversationalStrategyState = {
    ...prev,
    confirmedFields: [...prev.confirmedFields],
    missingQuestions: [],
  };
  const mark = (field: string) => {
    if (!next.confirmedFields.includes(field)) next.confirmedFields.push(field);
  };

  const sym = detectSymbol(trimmed);
  if (sym && sym !== next.instrument) {
    next.instrument = sym;
    mark("instrument");
    changes.push(`instrument -> ${sym}`);
  }

  const tf = detectTimeframe(trimmed);
  if (tf && tf !== next.timeframe) {
    next.timeframe = tf;
    mark("timeframe");
    changes.push(`timeframe -> ${tf}`);
  }

  const sess = detectSession(trimmed);
  if (sess && sess !== next.sessionFilter) {
    next.sessionFilter = sess;
    mark("sessionFilter");
    changes.push(`session -> ${sess}`);
  }

  const riskMatch = low.match(/risk\s*(?:to|=|:)?\s*(\d+(?:\.\d+)?)\s*%/);
  if (riskMatch) {
    const val = Number(riskMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 10) {
      next.riskPct = val;
      mark("riskPct");
      changes.push(`risk -> ${val}%`);
    }
  }

  const slMatch =
    low.match(/(?:stop[\s-]*loss|sl)\s*(?:to|at|=|:)?\s*(\d+(?:\.\d+)?)\s*%/) ||
    low.match(/(\d+(?:\.\d+)?)\s*%\s*(?:price\s+)?stop\b/);
  if (slMatch) {
    const val = Number(slMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 50) {
      next.stopLossPct = val;
      mark("stopLossPct");
      changes.push(`stop-loss -> ${val}%`);
    }
  }

  const tpMatch = low.match(/(?:take[\s-]*profit|tp|target)\s*(?:to|at|=|:)?\s*(\d+(?:\.\d+)?)\s*%/);
  if (tpMatch) {
    const val = Number(tpMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 200) {
      next.takeProfitPct = val;
      mark("takeProfitPct");
      changes.push(`take-profit -> ${val}%`);
    }
  }

  if (/exclude.*(?:news|announcements|events)|no news trading/.test(low)) {
    next.excludeHighImpactNews = true;
    mark("excludeHighImpactNews");
    changes.push("news filter -> enabled");
  }

  if (!next.entryIdea && /(enter|buy|sell|break|cross|rsi|ema|sma|macd)/.test(low)) {
    next.entryIdea = trimmed.slice(0, 220);
    mark("entryIdea");
    changes.push("entry idea captured");
  }

  // Only ask unanswered questions!
  if (!next.instrument) next.missingQuestions.push("Which market instrument do you want to test (e.g., EURUSD, XAUUSD, BTCUSDT)?");
  if (!next.timeframe) next.missingQuestions.push("Which timeframe should we use (e.g., 5m, 15m, 1h, 4h, 1d)?");
  if (!next.entryIdea) next.missingQuestions.push("What exact condition triggers an entry?");
  if (next.stopLossPct === null) next.missingQuestions.push("What stop-loss % (or invalidation rule) should cap risk per trade?");

  const isRevision = prev.revisionCount > 0 || prev.phase === "READY_FOR_SIMULATION" || prev.phase === "AWAITING_REVIEW";
  next.revisionCount = prev.revisionCount + 1;
  next.lastChangeSummary = changes.length > 0 ? changes.join(", ") : "Turn noted without parameter change.";
  next.phase =
    next.missingQuestions.length === 0
      ? isRevision
        ? "REVISING_STRATEGY"
        : "READY_FOR_SIMULATION"
      : next.confirmedFields.length > 0
        ? "CLARIFYING_RULES"
        : "COLLECTING_PARAMETERS";

  return next;
}
