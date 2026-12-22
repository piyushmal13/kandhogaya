/**
 * IFX MCP Approved Tool Registry
 * Public, read-only & deterministic research tools ONLY.
 * Never exposes service-role keys, SQL, shell execution, credentials, or cross-user records.
 */

import { z } from "zod";
import type { McpToolDescriptor, McpToolCallResult } from "../../shared/contracts/mcp/protocol";
import { INDICATOR_REGISTRY } from "../../src/lib/research/indicators";
import { EXTENDED_INDICATOR_REGISTRY } from "../../src/lib/research/indicatorsExtended";
import { scanStrategyCode } from "../services/strategyStaticRules";
import { runBacktest } from "../../src/lib/research/backtest";
import { getLiveEconomicCalendar } from "../services/liveCalendarService";
import { CANONICAL_INSTRUMENTS as SHARED_CANONICAL_INSTRUMENTS } from "../../shared/contracts/research/marketData";

const CANONICAL_INSTRUMENTS = Object.values(SHARED_CANONICAL_INSTRUMENTS).map((inst) => ({
  symbol: inst.canonical,
  providerSymbol: inst.providerSymbol,
  assetClass: inst.assetClass,
  contractType: inst.contractType,
  underlyingAsset: inst.underlyingAsset,
  isProxy: inst.isProxy,
  provenanceLabel: inst.provenanceLabel,
  provider: inst.provider === "binance" ? "Binance Spot" : "Yahoo Finance",
  timeframes: inst.timeframes,
}));

export interface McpToolImpl {
  descriptor: McpToolDescriptor;
  execute: (args: Record<string, unknown>, context: { userId?: string }) => Promise<McpToolCallResult>;
}

function okResult(tool: string, version: string, source: string, t0: number, data: unknown): McpToolCallResult {
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
    isError: false,
    meta: { tool, version, source, latencyMs: Date.now() - t0 },
  };
}

function errResult(tool: string, version: string, t0: number, message: string): McpToolCallResult {
  return {
    content: [{ type: "text", text: JSON.stringify({ error: message }) }],
    isError: true,
    meta: { tool, version, source: "ifx-mcp", latencyMs: Date.now() - t0 },
  };
}

function allIndicators() {
  const core = INDICATOR_REGISTRY.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    version: i.version,
    pane: i.overlay ? "overlay" : "oscillator",
    repainting: "non_repainting",
    description: i.formula,
    warmupRule: i.warmupDescription,
    outputUnit: i.units,
  }));
  const ext = EXTENDED_INDICATOR_REGISTRY.map((i) => ({
    id: i.id,
    name: i.name,
    category: i.category,
    version: i.version,
    pane: i.pane,
    repainting: i.repainting,
    description: i.formulaSummary,
    warmupRule: i.warmupRule,
    outputUnit: i.outputUnit,
  }));
  return [...core, ...ext];
}

const searchSchema = z.object({
  query: z.string().max(40).optional(),
  assetClass: z.enum(["forex", "commodity", "index", "crypto"]).optional(),
});

const indDocSchema = z.object({
  id: z.string().min(1).max(32),
});

const calendarSchema = z.object({
  currency: z.string().max(8).optional(),
  impact: z.enum(["high", "medium", "low"]).optional(),
  limit: z.number().int().min(1).max(50).optional(),
});

const lotSchema = z.object({
  accountBalanceUsd: z.number().positive().max(100_000_000),
  riskPct: z.number().positive().max(25),
  stopLossPips: z.number().positive().max(10_000),
  pipValuePerStandardLotUsd: z.number().positive().max(1000).default(10),
});

const auditSchema = z.object({
  code: z.string().min(5).max(30_000),
  language: z.enum(["mql4", "mql5", "pinescript", "python"]).default("mql5"),
});

const backtestSchema = z.object({
  candles: z
    .array(
      z.object({
        time: z.number().finite(),
        open: z.number().positive().finite(),
        high: z.number().positive().finite(),
        low: z.number().positive().finite(),
        close: z.number().positive().finite(),
        volume: z.number().nonnegative().finite().optional(),
      })
    )
    .min(10)
    .max(2000),
  fastPeriod: z.number().int().min(2).max(50).default(5),
  slowPeriod: z.number().int().min(3).max(200).default(12),
  initialCapital: z.number().positive().max(100_000_000).default(10_000),
  feeBps: z.number().nonnegative().max(200).default(1),
  slippageBps: z.number().nonnegative().max(200).default(1),
});

export const IFX_MCP_TOOLS: McpToolImpl[] = [
  {
    descriptor: {
      name: "ifx.search_instruments",
      version: "1.0.0",
      description: "Search canonical IFXTrades instruments, provider provenance, and supported timeframes.",
      access: "public",
      scopes: ["market:read"],
      timeoutMs: 2000,
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional symbol substring, e.g. EUR or BTC." },
          assetClass: { type: "string", enum: ["forex", "commodity", "index", "crypto"] },
        },
      },
    },
    execute: async (rawArgs) => {
      const t0 = Date.now();
      const parsed = searchSchema.safeParse(rawArgs);
      if (!parsed.success) return errResult("ifx.search_instruments", "1.0.0", t0, "Invalid search parameters.");
      const q = (parsed.data.query || "").trim().toUpperCase();
      const items = CANONICAL_INSTRUMENTS.filter(
        (i) =>
          (!q || i.symbol.includes(q)) &&
          (!parsed.data.assetClass || i.assetClass === parsed.data.assetClass)
      );
      return okResult("ifx.search_instruments", "1.0.0", "ifx-canonical-registry", t0, {
        count: items.length,
        instruments: items,
      });
    },
  },
  {
    descriptor: {
      name: "ifx.list_indicators",
      version: "1.0.0",
      description: "List all verified non-repainting indicators currently implemented in IFXTrades (30 total).",
      access: "public",
      scopes: ["research:read"],
      timeoutMs: 2000,
      inputSchema: { type: "object", properties: {} },
    },
    execute: async () => {
      const t0 = Date.now();
      const list = allIndicators();
      return okResult("ifx.list_indicators", "1.0.0", "ifx-indicator-registry", t0, {
        count: list.length,
        indicators: list,
      });
    },
  },
  {
    descriptor: {
      name: "ifx.get_indicator_documentation",
      version: "1.0.0",
      description: "Retrieve mathematical methodology, warmup rule, and repainting status for a specific IFX indicator.",
      access: "public",
      scopes: ["research:read"],
      timeoutMs: 2000,
      inputSchema: {
        type: "object",
        required: ["id"],
        properties: { id: { type: "string", description: "Indicator id, e.g. sma, rsi, hma, adx." } },
      },
    },
    execute: async (rawArgs) => {
      const t0 = Date.now();
      const parsed = indDocSchema.safeParse(rawArgs);
      if (!parsed.success) return errResult("ifx.get_indicator_documentation", "1.0.0", t0, "Valid indicator id required.");
      const id = parsed.data.id.trim().toLowerCase();
      const hit = allIndicators().find((i) => i.id === id);
      if (!hit) return errResult("ifx.get_indicator_documentation", "1.0.0", t0, `Unknown indicator '${id}'.`);
      return okResult("ifx.get_indicator_documentation", "1.0.0", "ifx-indicator-registry", t0, hit);
    },
  },
  {
    descriptor: {
      name: "ifx.get_economic_calendar",
      version: "1.0.0",
      description: "Fetch upcoming macroeconomic releases with optional currency and impact filtering.",
      access: "public",
      scopes: ["calendar:read"],
      timeoutMs: 5000,
      inputSchema: {
        type: "object",
        properties: {
          currency: { type: "string" },
          impact: { type: "string", enum: ["high", "medium", "low"] },
          limit: { type: "number", minimum: 1, maximum: 50 },
        },
      },
    },
    execute: async (rawArgs) => {
      const t0 = Date.now();
      const parsed = calendarSchema.safeParse(rawArgs);
      if (!parsed.success) return errResult("ifx.get_economic_calendar", "1.0.0", t0, "Invalid calendar filters.");
      try {
        const events = await getLiveEconomicCalendar();
        const cur = parsed.data.currency?.trim().toUpperCase();
        const imp = parsed.data.impact;
        const limit = parsed.data.limit ?? 20;
        const filtered = (Array.isArray(events) ? events : [])
          .filter((e: any) => (!cur || String(e.currency || "").toUpperCase() === cur))
          .filter((e: any) => (!imp || String(e.impact || "").toLowerCase() === imp))
          .slice(0, limit);
        return okResult("ifx.get_economic_calendar", "1.0.0", "ifx-calendar-service", t0, {
          count: filtered.length,
          events: filtered,
        });
      } catch {
        return okResult("ifx.get_economic_calendar", "1.0.0", "unavailable", t0, {
          count: 0,
          status: "UNAVAILABLE",
          events: [],
        });
      }
    },
  },
  {
    descriptor: {
      name: "ifx.calculate_position_size",
      version: "1.0.0",
      description: "Deterministic FX lot-size and dollar risk calculation from balance, risk %, and stop-loss pips.",
      access: "public",
      scopes: ["tools:calculate"],
      timeoutMs: 1000,
      inputSchema: {
        type: "object",
        required: ["accountBalanceUsd", "riskPct", "stopLossPips"],
        properties: {
          accountBalanceUsd: { type: "number" },
          riskPct: { type: "number" },
          stopLossPips: { type: "number" },
          pipValuePerStandardLotUsd: { type: "number", default: 10 },
        },
      },
    },
    execute: async (rawArgs) => {
      const t0 = Date.now();
      const parsed = lotSchema.safeParse(rawArgs);
      if (!parsed.success) return errResult("ifx.calculate_position_size", "1.0.0", t0, "Invalid numeric sizing inputs.");
      const { accountBalanceUsd, riskPct, stopLossPips, pipValuePerStandardLotUsd } = parsed.data;
      const riskAmountUsd = Number(((accountBalanceUsd * riskPct) / 100).toFixed(2));
      const standardLots = Number((riskAmountUsd / (stopLossPips * pipValuePerStandardLotUsd)).toFixed(2));
      return okResult("ifx.calculate_position_size", "1.0.0", "ifx-deterministic-math", t0, {
        riskAmountUsd,
        standardLots,
        miniLots: Number((standardLots * 10).toFixed(1)),
        microLots: Number((standardLots * 100).toFixed(0)),
        assumption: `$${pipValuePerStandardLotUsd}/pip per standard lot`,
      });
    },
  },
  {
    descriptor: {
      name: "ifx.audit_strategy",
      version: "1.0.0",
      description: "Static non-executing security & risk rule scan for MQL4, MQL5, Pine Script, or Python with automatic secret redaction.",
      access: "public",
      scopes: ["auditor:read"],
      timeoutMs: 4000,
      inputSchema: {
        type: "object",
        required: ["code"],
        properties: {
          code: { type: "string" },
          language: { type: "string", enum: ["mql4", "mql5", "pinescript", "python"] },
        },
      },
    },
    execute: async (rawArgs) => {
      const t0 = Date.now();
      const parsed = auditSchema.safeParse(rawArgs);
      if (!parsed.success) return errResult("ifx.audit_strategy", "1.0.0", t0, "Provide 5-30,000 chars of source code.");
      const scan = scanStrategyCode(parsed.data.code, parsed.data.language);
      return okResult("ifx.audit_strategy", "1.0.0", "ifx-static-rules-v1", t0, {
        analysisStatus: "STATIC_ANALYSIS",
        propFirmSurvivalScore: null,
        redactionsApplied: scan.redactions.length,
        findingsCount: scan.findings.length,
        findings: scan.findings,
        note: "Static code scan only; no code was executed and no drawdown percentage was estimated.",
      });
    },
  },
  {
    descriptor: {
      name: "ifx.run_backtest",
      version: "1.0.0",
      description: "Run a deterministic next-bar-fill SMA crossover simulation on caller-supplied bounded candles (10–2000 bars).",
      access: "public",
      scopes: ["research:simulate"],
      timeoutMs: 5000,
      inputSchema: {
        type: "object",
        required: ["candles"],
        properties: {
          candles: {
            type: "array",
            minItems: 10,
            maxItems: 2000,
            description: "Ascending UTC Unix seconds OHLCV bars (max 2000).",
            items: {
              type: "object",
              required: ["time", "open", "high", "low", "close"],
              properties: {
                time: { type: "integer" },
                open: { type: "number" },
                high: { type: "number" },
                low: { type: "number" },
                close: { type: "number" },
                volume: { type: "number" },
              },
            },
          },
          fastPeriod: { type: "integer", minimum: 2, maximum: 50, default: 5 },
          slowPeriod: { type: "integer", minimum: 3, maximum: 200, default: 12 },
          initialCapital: { type: "number", default: 10000 },
          feeBps: { type: "number", minimum: 0, maximum: 200, default: 1 },
          slippageBps: { type: "number", minimum: 0, maximum: 200, default: 1 },
        },
      },
    },
    execute: async (rawArgs) => {
      const t0 = Date.now();
      const parsed = backtestSchema.safeParse(rawArgs);
      if (!parsed.success) return errResult("ifx.run_backtest", "1.0.0", t0, "Invalid candles or backtest parameters.");
      if (parsed.data.fastPeriod >= parsed.data.slowPeriod) {
        return errResult("ifx.run_backtest", "1.0.0", t0, "fastPeriod must be strictly less than slowPeriod.");
      }
      try {
        const result = runBacktest(parsed.data.candles, {
          fastPeriod: parsed.data.fastPeriod,
          slowPeriod: parsed.data.slowPeriod,
          initialCapital: parsed.data.initialCapital,
          feeBps: parsed.data.feeBps,
          slippageBps: parsed.data.slippageBps,
        });
        return okResult("ifx.run_backtest", "1.0.0", "ifx-deterministic-sma-engine", t0, {
          classification: "HISTORICAL_SIMULATION",
          metrics: result.metrics,
          tradeCount: result.trades.length,
          assumptions: result.assumptions,
        });
      } catch (err: unknown) {
        return errResult(
          "ifx.run_backtest",
          "1.0.0",
          t0,
          err instanceof Error ? err.message : "Backtest validation error."
        );
      }
    },
  },
];
