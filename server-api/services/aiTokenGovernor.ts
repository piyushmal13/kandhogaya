import crypto from "node:crypto";
import { supabaseAdmin } from "../utils/supabase";

export type GovernorAgentRole =
  | "coo_orchestrator"
  | "news_wire_editor"
  | "seo_editorial_desk"
  | "calendar_explainer"
  | "strategy_auditor"
  | "sales_crm_copilot"
  | "default_worker";

export interface AgentRoleBudget {
  role: GovernorAgentRole;
  label: string;
  maxTokensPerTask: number;
  usedTokens: number;
  savedTokens: number;
  zeroTokenHits: number;
  callsCount: number;
  lastTaskAt: string | null;
}

export interface TokenGovernorPolicy {
  dailyBudgetTokens: number;
  zeroTokenFirst: boolean;
  promptCompression: boolean;
  roleCaps: Record<GovernorAgentRole, number>;
}

const DEFAULT_ROLE_CAPS: Record<GovernorAgentRole, number> = {
  coo_orchestrator: 220,
  news_wire_editor: 220,
  seo_editorial_desk: 700,
  calendar_explainer: 260,
  strategy_auditor: 320,
  sales_crm_copilot: 180,
  default_worker: 350,
};

const ROLE_LABELS: Record<GovernorAgentRole, string> = {
  coo_orchestrator: "COO Orchestrator Agent",
  news_wire_editor: "Breaking Wire Editor",
  seo_editorial_desk: "SEO / GEO Research Desk",
  calendar_explainer: "Macro Calendar Explainer",
  strategy_auditor: "Quant Strategy Auditor",
  sales_crm_copilot: "CRM Follow-up Copilot",
  default_worker: "General Desk Worker",
};

interface CachedCompletion {
  text: string;
  provider: string;
  expiresAt: number;
}

const SETTINGS_KEY = "ifx_token_governor_v1";
const CACHE_LIMIT = 150;
const responseCache = new Map<string, CachedCompletion>();

let currentDay = new Date().toISOString().slice(0, 10);

const policyState: TokenGovernorPolicy = {
  dailyBudgetTokens: 250_000,
  zeroTokenFirst: true,
  promptCompression: true,
  roleCaps: { ...DEFAULT_ROLE_CAPS },
};

const roleStats = new Map<GovernorAgentRole, Omit<AgentRoleBudget, "role" | "label" | "maxTokensPerTask">>();

function ensureTodayBucket() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== currentDay) {
    currentDay = today;
    roleStats.clear();
  }
}

function getOrCreateRoleStat(role: GovernorAgentRole) {
  ensureTodayBucket();
  let stat = roleStats.get(role);
  if (!stat) {
    stat = {
      usedTokens: 0,
      savedTokens: 0,
      zeroTokenHits: 0,
      callsCount: 0,
      lastTaskAt: null,
    };
    roleStats.set(role, stat);
  }
  return stat;
}

export function estimateTokens(text: string): number {
  const trimmed = (text || "").trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 4));
}

/**
 * Strips redundant whitespace, duplicated empty lines, and boilerplate padding
 * so every worker operates on maximum signal with minimal prompt tokens.
 */
export function compactPromptText(raw: string, maxChars = 4200): string {
  const cleaned = (raw || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length <= maxChars) return cleaned;
  const suffix = "\n[TRIMMED_BUDGET]";
  if (maxChars <= suffix.length) return cleaned.slice(0, Math.max(0, maxChars));
  return `${cleaned.slice(0, maxChars - suffix.length).trim()}${suffix}`;
}

export function inferAgentRole(systemPrompt: string, explicitRole?: GovernorAgentRole): GovernorAgentRole {
  if (explicitRole && explicitRole in DEFAULT_ROLE_CAPS) return explicitRole;
  const low = (systemPrompt || "").toLowerCase();
  if (low.includes("seo") || low.includes("article") || low.includes("briefing")) return "seo_editorial_desk";
  if (low.includes("calendar") || low.includes("cpi") || low.includes("fomc")) return "calendar_explainer";
  if (low.includes("audit") || low.includes("drawdown") || low.includes("mql")) return "strategy_auditor";
  if (low.includes("headline") || low.includes("wire") || low.includes("telegram")) return "news_wire_editor";
  if (low.includes("lead") || low.includes("follow") || low.includes("crm")) return "sales_crm_copilot";
  return "default_worker";
}

export interface PreparedGovernedCall {
  role: GovernorAgentRole;
  fingerprint: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  rawInputTokens: number;
  compactedInputTokens: number;
  cachedHit: CachedCompletion | null;
  budgetExhausted: boolean;
  skipCacheWrite: boolean;
}

export function prepareGovernedCompletion(opts: {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  agentRole?: GovernorAgentRole;
  bypassZeroTokenCache?: boolean;
}): PreparedGovernedCall {
  ensureTodayBucket();
  const role = inferAgentRole(opts.systemPrompt, opts.agentRole);
  const cap = policyState.roleCaps[role] ?? DEFAULT_ROLE_CAPS.default_worker;

  const rawInputTokens = estimateTokens(opts.systemPrompt) + estimateTokens(opts.userPrompt);
  const sys = policyState.promptCompression ? compactPromptText(opts.systemPrompt, 1200) : opts.systemPrompt;
  const usr = policyState.promptCompression ? compactPromptText(opts.userPrompt, 3200) : opts.userPrompt;
  const compactedInputTokens = estimateTokens(sys) + estimateTokens(usr);

  const fingerprint = crypto
    .createHash("sha256")
    .update(`${role}|${sys}|${usr}`)
    .digest("hex")
    .slice(0, 24);

  let cachedHit: CachedCompletion | null = null;
  if (policyState.zeroTokenFirst && !opts.bypassZeroTokenCache) {
    const hit = responseCache.get(fingerprint);
    if (hit && hit.expiresAt > Date.now()) {
      cachedHit = hit;
      const stat = getOrCreateRoleStat(role);
      stat.zeroTokenHits += 1;
      stat.callsCount += 1;
      stat.savedTokens += rawInputTokens + cap;
      stat.lastTaskAt = new Date().toISOString();
    } else if (hit) {
      responseCache.delete(fingerprint);
    }
  }

  let totalUsedToday = 0;
  for (const s of roleStats.values()) totalUsedToday += s.usedTokens;
  const budgetExhausted = totalUsedToday >= policyState.dailyBudgetTokens;

  return {
    role,
    fingerprint,
    systemPrompt: sys,
    userPrompt: usr,
    maxTokens: Math.min(opts.maxTokens ?? cap, cap),
    rawInputTokens,
    compactedInputTokens,
    cachedHit,
    budgetExhausted,
    skipCacheWrite: Boolean(opts.bypassZeroTokenCache),
  };
}

export function recordGovernedCompletion(opts: {
  prepared: PreparedGovernedCall;
  outputText: string;
  provider: string;
  cacheTtlMs?: number;
  actualInputTokens?: number;
  actualOutputTokens?: number;
  actualTotalTokens?: number;
}): void {
  const { prepared, outputText, provider } = opts;
  const outTokens =
    typeof opts.actualOutputTokens === "number" && Number.isFinite(opts.actualOutputTokens) && opts.actualOutputTokens >= 0
      ? Math.round(opts.actualOutputTokens)
      : estimateTokens(outputText);
  const inTokens =
    typeof opts.actualInputTokens === "number" && Number.isFinite(opts.actualInputTokens) && opts.actualInputTokens >= 0
      ? Math.round(opts.actualInputTokens)
      : prepared.compactedInputTokens;
  const used =
    typeof opts.actualTotalTokens === "number" && Number.isFinite(opts.actualTotalTokens) && opts.actualTotalTokens >= 0
      ? Math.round(opts.actualTotalTokens)
      : inTokens + outTokens;
  const baselineSaved = Math.max(0, prepared.rawInputTokens - prepared.compactedInputTokens);

  const stat = getOrCreateRoleStat(prepared.role);
  stat.usedTokens += used;
  stat.savedTokens += baselineSaved;
  stat.callsCount += 1;
  stat.lastTaskAt = new Date().toISOString();

  // Zero-retention requests (bypassZeroTokenCache or cacheTtlMs <= 0) must never enter memory cache
  const ttlMs = opts.cacheTtlMs ?? 45 * 60 * 1000;
  if (prepared.skipCacheWrite || ttlMs <= 0) {
    return;
  }

  if (responseCache.size >= CACHE_LIMIT) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(prepared.fingerprint, {
    text: outputText,
    provider,
    expiresAt: Date.now() + ttlMs,
  });
}

export function getTokenGovernorReport() {
  ensureTodayBucket();
  let totalUsed = 0;
  let totalSaved = 0;
  let totalZeroHits = 0;
  let totalCalls = 0;

  const agents: AgentRoleBudget[] = (Object.keys(DEFAULT_ROLE_CAPS) as GovernorAgentRole[]).map((role) => {
    const stat = getOrCreateRoleStat(role);
    totalUsed += stat.usedTokens;
    totalSaved += stat.savedTokens;
    totalZeroHits += stat.zeroTokenHits;
    totalCalls += stat.callsCount;
    return {
      role,
      label: ROLE_LABELS[role],
      maxTokensPerTask: policyState.roleCaps[role] ?? DEFAULT_ROLE_CAPS[role],
      ...stat,
    };
  });

  const denom = totalUsed + totalSaved;
  const efficiencyPct = denom > 0 ? Math.round((totalSaved / denom) * 100) : 100;

  return {
    day: currentDay,
    dailyBudgetTokens: policyState.dailyBudgetTokens,
    remainingBudgetTokens: Math.max(0, policyState.dailyBudgetTokens - totalUsed),
    usedTokensToday: totalUsed,
    savedTokensToday: totalSaved,
    zeroTokenHitsToday: totalZeroHits,
    totalCallsToday: totalCalls,
    efficiencyPct,
    zeroTokenFirst: policyState.zeroTokenFirst,
    promptCompression: policyState.promptCompression,
    cacheEntries: responseCache.size,
    agents,
  };
}

export async function updateTokenGovernorPolicy(patch: {
  dailyBudgetTokens?: number;
  zeroTokenFirst?: boolean;
  promptCompression?: boolean;
  roleCaps?: Partial<Record<GovernorAgentRole, number>>;
}) {
  if (typeof patch.dailyBudgetTokens === "number" && Number.isFinite(patch.dailyBudgetTokens)) {
    policyState.dailyBudgetTokens = Math.max(5_000, Math.min(10_000_000, Math.round(patch.dailyBudgetTokens)));
  }
  if (typeof patch.zeroTokenFirst === "boolean") {
    policyState.zeroTokenFirst = patch.zeroTokenFirst;
  }
  if (typeof patch.promptCompression === "boolean") {
    policyState.promptCompression = patch.promptCompression;
  }
  if (patch.roleCaps && typeof patch.roleCaps === "object") {
    for (const [k, v] of Object.entries(patch.roleCaps)) {
      if (k in DEFAULT_ROLE_CAPS && typeof v === "number" && Number.isFinite(v)) {
        policyState.roleCaps[k as GovernorAgentRole] = Math.max(60, Math.min(2400, Math.round(v)));
      }
    }
  }
  try {
    await supabaseAdmin
      .from("site_settings")
      .upsert({ key: SETTINGS_KEY, value: policyState }, { onConflict: "key" });
  } catch {
    // Non-fatal settings mirror
  }
  return getTokenGovernorReport();
}
