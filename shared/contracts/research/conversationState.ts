/**
 * IFX AI Multi-Turn Strategy Conversation State Machine & Canonical Handoff Contract
 * Single source of truth shared between Home LiveStrategyComposer, Studio StrategyCoach,
 * and ResearchStudio execution synchronization.
 */

export const STUDIO_HANDOFF_KEY = "ifx_studio_handoff_draft_v1";
export const STUDIO_HANDOFF_TTL_MS = 15 * 60 * 1000;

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

export interface MaSpec {
  kind: "ema" | "sma";
  period: number;
}

export interface ConversationalStrategyState {
  phase: ConversationPhase;
  instrument: string | null;
  timeframe: string | null;
  sessionFilter: "ALL" | "ASIA" | "LONDON" | "NEW_YORK" | "LDN_NY_OVERLAP" | null;
  riskPct: number | null;
  stopLossPct: number | null;
  takeProfitPct: number | null;
  trailingStopPct: number | null;
  excludeHighImpactNews: boolean;
  fastMa: MaSpec | null;
  slowMa: MaSpec | null;
  exitOnOppositeCross: boolean;
  entryIdea: string | null;
  confirmedFields: string[];
  missingQuestions: string[];
  revisionCount: number;
  lastChangeSummary: string | null;
}

export interface StudioHandoffPayload {
  version: 2;
  createdAt: number;
  instrument: string | null;
  timeframe: string | null;
  sessionFilter: ConversationalStrategyState["sessionFilter"];
  riskPct: number | null;
  stopLossPct: number | null;
  takeProfitPct: number | null;
  trailingStopPct: number | null;
  excludeHighImpactNews: boolean;
  fastMa: MaSpec | null;
  slowMa: MaSpec | null;
  exitOnOppositeCross: boolean;
  entryIdea: string | null;
  userMessages: string[];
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
    trailingStopPct: null,
    excludeHighImpactNews: false,
    fastMa: null,
    slowMa: null,
    exitOnOppositeCross: false,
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
  if (/\bhourly\b|\b1\s*hour\b/.test(low)) return "1h";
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

function detectMaCross(text: string): { fast?: MaSpec; slow?: MaSpec; onlyFast?: MaSpec; onlySlow?: MaSpec } {
  const low = text.toLowerCase();
  // Single-field revision: "change only the fast EMA to 12" / "fast SMA 10"
  const fastOnly = low.match(/\bfast\s+(ema|sma)\s*(?:to|=|:)?\s*(\d{1,3})\b/);
  if (fastOnly) {
    const p = Number(fastOnly[2]);
    if (p >= 2 && p <= 200) return { onlyFast: { kind: fastOnly[1] as "ema" | "sma", period: p } };
  }
  const slowOnly = low.match(/\bslow\s+(ema|sma)\s*(?:to|=|:)?\s*(\d{1,3})\b/);
  if (slowOnly) {
    const p = Number(slowOnly[2]);
    if (p >= 2 && p <= 200) return { onlySlow: { kind: slowOnly[1] as "ema" | "sma", period: p } };
  }

  // Full crossover: "EMA 9 crosses above EMA 21" OR "9 EMA crosses above 21 EMA"
  const m1 = low.match(/\b(ema|sma)\s*\(?\s*(\d{1,3})\s*\)?\s+(?:crosses\s+above|above|>)\s+(ema|sma)\s*\(?\s*(\d{1,3})\s*\)?/);
  if (m1) {
    const p1 = Number(m1[2]);
    const p2 = Number(m1[4]);
    if (p1 >= 2 && p2 >= 2 && p1 <= 200 && p2 <= 200) {
      return {
        fast: { kind: m1[1] as "ema" | "sma", period: p1 },
        slow: { kind: m1[3] as "ema" | "sma", period: p2 },
      };
    }
  }
  const m2 = low.match(/\b(\d{1,3})\s*(ema|sma)\s+(?:crosses\s+above|above|>)\s+(\d{1,3})\s*(ema|sma)\b/);
  if (m2) {
    const p1 = Number(m2[1]);
    const p2 = Number(m2[3]);
    if (p1 >= 2 && p2 >= 2 && p1 <= 200 && p2 <= 200) {
      return {
        fast: { kind: m2[2] as "ema" | "sma", period: p1 },
        slow: { kind: m2[4] as "ema" | "sma", period: p2 },
      };
    }
  }
  return {};
}

export function sessionFilterToUtcWindow(
  session: ConversationalStrategyState["sessionFilter"]
): { startHour: number; endHour: number } | undefined {
  switch (session) {
    case "ASIA":
      return { startHour: 0, endHour: 7 };
    case "LONDON":
      return { startHour: 7, endHour: 12 };
    case "LDN_NY_OVERLAP":
      return { startHour: 12, endHour: 16 };
    case "NEW_YORK":
      return { startHour: 16, endHour: 21 };
    default:
      return undefined;
  }
}

export function toStudioHandoffPayload(
  state: ConversationalStrategyState,
  userMessages: string[],
  now = Date.now()
): StudioHandoffPayload {
  return {
    version: 2,
    createdAt: now,
    instrument: state.instrument,
    timeframe: state.timeframe,
    sessionFilter: state.sessionFilter,
    riskPct: state.riskPct,
    stopLossPct: state.stopLossPct,
    takeProfitPct: state.takeProfitPct,
    trailingStopPct: state.trailingStopPct,
    excludeHighImpactNews: state.excludeHighImpactNews,
    fastMa: state.fastMa,
    slowMa: state.slowMa,
    exitOnOppositeCross: state.exitOnOppositeCross,
    entryIdea: state.entryIdea,
    userMessages,
  };
}

export function parseStudioHandoff(raw: string | null, now = Date.now()): StudioHandoffPayload | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StudioHandoffPayload>;
    if (!parsed || typeof parsed !== "object" || typeof parsed.createdAt !== "number") return null;
    if (now - parsed.createdAt > STUDIO_HANDOFF_TTL_MS) return null;
    const msgs = Array.isArray(parsed.userMessages)
      ? parsed.userMessages.filter((m): m is string => typeof m === "string" && m.trim().length > 0)
      : [];
    let state = createInitialConversationState();
    for (const m of msgs) state = applyConversationTurn(state, m);
    // Prefer explicit structured values saved by composer when present
    return {
      version: 2,
      createdAt: parsed.createdAt,
      instrument: parsed.instrument ?? state.instrument,
      timeframe: parsed.timeframe ?? state.timeframe,
      sessionFilter: parsed.sessionFilter ?? state.sessionFilter,
      riskPct: typeof parsed.riskPct === "number" ? parsed.riskPct : state.riskPct,
      stopLossPct: typeof parsed.stopLossPct === "number" ? parsed.stopLossPct : state.stopLossPct,
      takeProfitPct: typeof parsed.takeProfitPct === "number" ? parsed.takeProfitPct : state.takeProfitPct,
      trailingStopPct: typeof parsed.trailingStopPct === "number" ? parsed.trailingStopPct : state.trailingStopPct,
      excludeHighImpactNews: Boolean(parsed.excludeHighImpactNews ?? state.excludeHighImpactNews),
      fastMa: parsed.fastMa ?? state.fastMa,
      slowMa: parsed.slowMa ?? state.slowMa,
      exitOnOppositeCross: Boolean(parsed.exitOnOppositeCross ?? state.exitOnOppositeCross),
      entryIdea: parsed.entryIdea ?? state.entryIdea,
      userMessages: msgs,
    };
  } catch {
    return null;
  }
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

  const ma = detectMaCross(trimmed);
  if (ma.onlyFast) {
    next.fastMa = ma.onlyFast;
    mark("fastMa");
    changes.push(`fast MA -> ${ma.onlyFast.kind.toUpperCase()} ${ma.onlyFast.period}`);
  }
  if (ma.onlySlow) {
    next.slowMa = ma.onlySlow;
    mark("slowMa");
    changes.push(`slow MA -> ${ma.onlySlow.kind.toUpperCase()} ${ma.onlySlow.period}`);
  }
  if (ma.fast && ma.slow) {
    next.fastMa = ma.fast;
    next.slowMa = ma.slow;
    mark("fastMa");
    mark("slowMa");
    changes.push(`${ma.fast.kind.toUpperCase()} ${ma.fast.period} / ${ma.slow.kind.toUpperCase()} ${ma.slow.period}`);
  }

  if (/\b(?:opposite|inverse|reverse)\s+cross\b|\bcross(?:es)?\s+below\b/.test(low)) {
    next.exitOnOppositeCross = true;
    mark("exitOnOppositeCross");
    changes.push("exit -> opposite cross");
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

  const trailMatch = low.match(/trailing(?:\s+stop)?\s*(?:to|at|=|:)?\s*(\d+(?:\.\d+)?)\s*%/);
  if (trailMatch) {
    const val = Number(trailMatch[1]);
    if (Number.isFinite(val) && val > 0 && val <= 50) {
      next.trailingStopPct = val;
      mark("trailingStopPct");
      changes.push(`trailing stop -> ${val}%`);
    }
  }

  if (/exclude.*(?:news|announcements|events)|no news trading/.test(low)) {
    next.excludeHighImpactNews = true;
    mark("excludeHighImpactNews");
    changes.push("news filter -> enabled");
  }

  if (!next.entryIdea && /(enter|buy|sell|break|cross|rsi|ema|sma|macd)/.test(low)) {
    next.entryIdea = trimmed.slice(0, 260);
    mark("entryIdea");
    changes.push("entry idea captured");
  }

  // Only ask unanswered questions!
  if (!next.instrument) {
    next.missingQuestions.push("Which market instrument do you want to test (e.g., EURUSD, GBPUSD, XAUUSD)?");
  }
  if (!next.timeframe) {
    next.missingQuestions.push("Which timeframe should we use (15m, 1h, 4h, or 1d)?");
  }
  if (!next.entryIdea && (!next.fastMa || !next.slowMa)) {
    next.missingQuestions.push("What exact entry condition triggers a long trade?");
  }
  if (!next.exitOnOppositeCross && next.takeProfitPct === null && next.stopLossPct === null) {
    next.missingQuestions.push("How should trades exit (e.g., opposite cross, stop-loss %, or take-profit %)?");
  } else if (next.stopLossPct === null) {
    next.missingQuestions.push("What stop-loss % (or invalidation rule) should cap price risk per trade?");
  }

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
