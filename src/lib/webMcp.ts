/**
 * WebMCP Browser Agent Interface (`navigator.modelContext`)
 * Exposes read-only IFXTrades desk tools to Chrome WebMCP and external bridges
 * such as `JustVugg/anybridge` with zero impact on standard browsers.
 */

interface ModelContextToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: Record<string, unknown>) => Promise<unknown>;
}

interface NavigatorWithModelContext extends Navigator {
  modelContext?: {
    registerTool?: (tool: ModelContextToolSpec) => void;
    provideContext?: (ctx: { tools: ModelContextToolSpec[] }) => void;
  };
}

let registered = false;

export function registerWebMcpTools(): void {
  if (registered || typeof navigator === "undefined") return;
  const nav = navigator as NavigatorWithModelContext;
  if (!nav.modelContext) return;
  registered = true;

  const tools: ModelContextToolSpec[] = [
    {
      name: "ifxtrades_get_micro_news",
      description: "Fetch live FX, Gold (XAUUSD), macro and central bank Market Intelligence briefings from IFXTrades.",
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Max headlines to return (1-20)" },
          category: { type: "string", description: "Filter by gold, majors, indices, commodities, crypto, central_banks" },
        },
      },
      execute: async (input) => {
        const limit = Math.min(20, Math.max(1, Number(input.limit) || 6));
        const category = typeof input.category === "string" && input.category ? `&category=${encodeURIComponent(input.category)}` : "";
        const res = await fetch(`/api/news?limit=${limit}${category}`);
        return res.ok ? await res.json() : { error: `HTTP ${res.status}` };
      },
    },
    {
      name: "ifxtrades_get_economic_calendar",
      description: "Fetch upcoming high-impact economic releases (CPI, FOMC, NFP, ECB) and consensus readings.",
      inputSchema: { type: "object", properties: {} },
      execute: async () => {
        const res = await fetch("/api/intelligence/calendar");
        return res.ok ? await res.json() : { error: `HTTP ${res.status}` };
      },
    },
    {
      name: "ifxtrades_calculate_lot_size",
      description: "Calculate prop-safe forex position lot size from account balance, risk percentage, and stop-loss pips.",
      inputSchema: {
        type: "object",
        properties: {
          balanceUsd: { type: "number" },
          riskPercent: { type: "number" },
          stopLossPips: { type: "number" },
          pipValueUsdPerLot: { type: "number" },
        },
        required: ["balanceUsd", "riskPercent", "stopLossPips"],
      },
      execute: async (input) => {
        const balance = Number(input.balanceUsd) || 10000;
        const riskPct = Number(input.riskPercent) || 1;
        const slPips = Math.max(1, Number(input.stopLossPips) || 20);
        const pipVal = Number(input.pipValueUsdPerLot) || 10;
        const riskUsd = balance * (riskPct / 100);
        const lots = Number((riskUsd / (slPips * pipVal)).toFixed(2));
        return { balanceUsd: balance, riskUsd, stopLossPips: slPips, recommendedLots: lots };
      },
    },
  ];

  try {
    if (typeof nav.modelContext.registerTool === "function") {
      tools.forEach((tool) => nav.modelContext?.registerTool?.(tool));
    } else if (typeof nav.modelContext.provideContext === "function") {
      nav.modelContext.provideContext({ tools });
    }
  } catch {
    // Non-blocking in experimental WebMCP implementations
  }
}
