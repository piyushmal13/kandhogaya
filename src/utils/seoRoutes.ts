/**
 * Server-Side SEO Route Map & HTML Metadata/Schema Injector
 * Renders distinct per-route metadata, Sitelinks JSON-LD, OpenGraph, and semantic fallback markup
 * so search crawlers receive complete HTML even before client JS hydrates.
 */

import {
  organizationSchema,
  websiteSchema,
  siteNavigationSchema,
  breadcrumbSchema,
  softwareApplicationSchema,
} from "./structuredData";

export interface RouteMeta {
  title: string;
  description: string;
  keywords: string;
  h1?: string;
  robots?: string;
  ogType?: string;
  imageUrl?: string;
}

export interface DynamicSeoOverride {
  title?: string;
  description?: string;
  keywords?: string;
  canonicalPath?: string;
  robots?: string;
  ogType?: string;
  imageUrl?: string;
  h1?: string;
  semanticHtml?: string;
  extraSchemas?: Record<string, unknown>[];
}

const SITE_URL = "https://www.ifxtrades.com";

const BASE_KEYWORDS =
  "IFXTrades, Tradebook, Tradebook Pro, forex trading journal, how to trade forex & gold, MT5 trade analyzer, MT5 trading journal, prop firm drawdown tracker, forex macro analysis, XAUUSD forecast, India, Dubai, UAE, Thailand, Singapore, UK, US, Europe";

export const routeMetaMap: Record<string, RouteMeta> = {
  "/": {
    title: "IFXTrades | Tradebook Pro, Trading Journal, Macro News & Quant Tools",
    h1: "IFXTrades — Precision Tradebook Pro, Trading Journal & Macro Intelligence",
    description:
      "Log MT4/MT5 trades automatically in Tradebook Pro ($10/mo), learn how to trade Forex & Gold step by step, track live CPI/FOMC news, audit strategy risk free, and size lots accurately.",
    keywords: `${BASE_KEYWORDS}, MT5 execution diary, prop firm risk calculator, live CPI FOMC coverage, global forex trading platform India UAE Singapore UK US Europe`,
  },
  "/journal": {
    title: "Tradebook Pro | Best MT5 Trading Journal, Risk Diary & Quant Analytics ($10/mo)",
    h1: "IFX Tradebook Pro — Automated Trading Journal, Quant Forensics & Risk Guard",
    description:
      "Explore the interactive 20-trade Sample Cockpit & 5-ticket free sandbox, or unlock Tradebook Pro ($10/month): MT4/MT5/Python Sync, Prop-Firm Drawdown Scorecard, MAE/MFE Optimizer & AI Debriefs.",
    keywords: `${BASE_KEYWORDS}, best forex trading journal, online tradebook, MFE MAE optimizer, prop firm risk diary, MT5 trade analyzer India Dubai Singapore UK US Europe`,
  },
  "/intelligence": {
    title: "Institutional Market Intelligence & Macro Research Desk | IFXTrades",
    h1: "Market Intelligence — Central Bank Briefings, Gold & G10 FX Analysis",
    description:
      "Long-form institutional FX, XAUUSD Gold, indices, and central bank policy briefings with scenario levels, economic data tables, and execution risk context.",
    keywords: `${BASE_KEYWORDS}, forex macro news, XAUUSD analysis today, central bank research, global FX briefings Dubai London New York Singapore India`,
  },
  "/calendar": {
    title: "Forex Economic Calendar & High-Impact Releases | IFXTrades",
    h1: "Global Economic Calendar — CPI, FOMC, NFP & Central Bank Catalysts",
    description:
      "Live macroeconomic calendar tracking CPI, FOMC, NFP, ECB, and BoJ release times, consensus forecasts, surprise deltas, and session volatility windows.",
    keywords: `${BASE_KEYWORDS}, forex economic calendar, high impact news calendar, NFP CPI schedule`,
  },
  "/brokers": {
    title: "Vetted Tier-1 ECN Broker Spread & Regulatory Audits | IFXTrades",
    h1: "Tier-1 Regulated Broker Spreads & Execution Benchmarks",
    description:
      "Compare regulated ECN execution partners, raw XAUUSD/EURUSD spreads, swap-free Islamic accounts, and Tier-1 licensing across DFSA, SCA, ASIC, and FCA.",
    keywords: `${BASE_KEYWORDS}, ECN broker comparison, XAUUSD raw spread brokers, swap free halal forex broker, regulated forex brokers`,
  },
  "/calculators": {
    title: "10 Institutional Forex Calculators — Position Size, Pip Value, Margin & Prop Risk | IFXTrades",
    h1: "10 Free Institutional Forex & Prop-Firm Calculators",
    description:
      "Compute exact lot sizes for XAUUSD, EURUSD, GBPUSD, USDJPY & BTCUSD with live rates, Kelly criterion expectancy, ATR stops, and <4.5% prop-firm drawdown thresholds.",
    keywords: `${BASE_KEYWORDS}, forex lot size calculator, XAUUSD position size calculator, pip calculator, prop drawdown calculator, global FX risk tools`,
  },
  "/auditor": {
    title: "Free Prop-Firm Strategy Risk Auditor | MQL4, MQL5, Python & PineScript | IFXTrades",
    h1: "Free Quantitative Strategy Risk Auditor — Prop-Firm Compliance & Stress Tester",
    description:
      "Audit trading algorithm source code for <4.5% max drawdown survival, martingale exposure, news spike vulnerability, and spread sensitivity 100% free.",
    keywords: `${BASE_KEYWORDS}, strategy risk auditor, prop firm EA validator, MQL5 code audit`,
  },
  "/algorithms": {
    title: "Bespoke Trading Algorithm Engineering | MQL4, MQL5, Python, Pine & cTrader | IFXTrades",
    h1: "Custom White-Box Trading Algorithm Engineering & Source Handover",
    description:
      "Commission bespoke MQL4/MQL5 Expert Advisors, Python execution pipelines, TradingView PineScript, and cTrader bots built cleanly to your exact rules.",
    keywords: `${BASE_KEYWORDS}, bespoke algo development, MQL5 programming, PineScript custom indicator, cTrader developer`,
  },
  "/solutions/custom": {
    title: "Custom Strategy Specification Terminal | IFXTrades",
    h1: "Submit Custom Algorithm & Quantitative Software Specifications",
    description:
      "Scope milestone-based custom systematic execution software directly with the IFXTrades Quantitative Engineering Desk.",
    keywords: `${BASE_KEYWORDS}, custom strategy engineering, custom trading software`,
  },
  "/community": {
    title: "IFXTrades Trader Community, Forum & Desk Channels",
    h1: "Systematic Trader Forum & Macro Execution Discussions",
    description:
      "Join active FX & Gold systematic traders across moderated execution threads and official desk announcement channels.",
    keywords: `${BASE_KEYWORDS}, forex trading community, algorithmic trading forum`,
  },
  "/pricing": {
    title: "Transparent Pricing — Free Starter, $10/mo Tradebook Pro & Custom Builds | IFXTrades",
    h1: "Transparent Commercial Pricing — $10/mo Tradebook Pro & Bespoke Engineering",
    description:
      "Compare Free Tradebook Starter + Risk Auditor, recurring $10/30-day Tradebook Pro Pass (USDT/USDC), and milestone-based Custom Algo Engineering.",
    keywords: `${BASE_KEYWORDS}, tradebook pro pricing, $10 trading journal, custom algo quote`,
  },
  "/academy": {
    title: "Free Track 01 Trading Manual & Quantitative Academy | IFXTrades",
    h1: "IFXTrades Research & Academy — Structured FX & Gold Curriculum",
    description:
      "Complete zero-to-mastery Free Track 01 trading manual, prop-firm drawdown mathematics, and broker-sponsored live workshops.",
    keywords: `${BASE_KEYWORDS}, trading academy, learn forex free, algo trading manual, how to trade forex & gold India UAE Thailand Singapore UK US Europe`,
  },
  "/research": {
    title: "Quantitative Market Research & Free Trading Manual | IFXTrades",
    h1: "Quantitative Market Research Desk & Structured Trading Manual",
    description:
      "Explore IFXTrades quantitative research studies, liquidity microstructure whitepapers, and structured curriculum tracks.",
    keywords: `${BASE_KEYWORDS}, quantitative forex research, XAUUSD study`,
  },
  "/webinars": {
    title: "Live Broker-Sponsored Webinars & Macro Briefings | IFXTrades",
    h1: "Live Institutional Webinars & Macro Strategy Briefings",
    description:
      "Reserve your seat for broker-sponsored live sessions covering central bank policy shifts, MQL5 risk filters, and execution workshops.",
    keywords: `${BASE_KEYWORDS}, trading webinars, live forex workshop, global macro sessions Dubai London New York Singapore`,
  },
  "/blog": {
    title: "Institutional Research & Quantitative Insights | IFXTrades",
    h1: "IFXTrades Research Library — Forex, Gold & Systematic Engineering",
    description:
      "Read deep-dive research articles on central bank liquidity, raw ECN market structure, MT5 tick execution, and prop drawdown survival math.",
    keywords: `${BASE_KEYWORDS}, trading blog, forex market analysis, gold market research, institutional FX insights India UAE Thailand Singapore UK US Europe`,
  },
  "/partners": {
    title: "Global Master-IB & Institutional Broker Partner Portal | IFXTrades",
    h1: "Master-IB, Rebate & B2B Broker Growth Infrastructure",
    description:
      "Partner with IFXTrades to grow high-retention regulated trading volume with co-branded Tradebook guardrails and rebate telemetry.",
    keywords: `${BASE_KEYWORDS}, forex master IB program, broker growth infrastructure`,
  },
  "/search": {
    title: "Search Intelligence, Tools, Calculators & Brokers | IFXTrades",
    h1: "Search IFXTrades Knowledge Base, Macro News & Quantitative Tools",
    description:
      "Search across live macro briefings, quantitative research posts, 10 forex calculators, regulated brokers, and academy modules.",
    keywords: `${BASE_KEYWORDS}, site search`,
  },
  "/about": {
    title: "About IFXTrades | Institutional Trading Software & Research (Est. 2018)",
    h1: "About IFXTrades — Financial Technology & Quantitative Research Desk",
    description:
      "Learn how IFXTrades builds non-custodial trading analytics, quantitative code risk auditing, and institutional broker infrastructure since 2018.",
    keywords: `${BASE_KEYWORDS}, about IFXTrades, financial software firm`,
  },
  "/contact": {
    title: "Contact the IFXTrades Engineering & Partner Desk",
    h1: "Contact IFXTrades — Support, Partner & Engineering Inquiries",
    description:
      "Contact IFXTrades for Tradebook Pro assistance, B2B broker growth partnerships, or custom algorithm scoping inquiries.",
    keywords: `${BASE_KEYWORDS}, contact IFXTrades, trading software support`,
  },
  "/login": {
    title: "Client Access | IFXTrades",
    h1: "Sign In to IFXTrades",
    description: "Sign in to access your Tradebook Pro diary, saved calculators, and synced MT5 diagnostics.",
    keywords: BASE_KEYWORDS,
    robots: "noindex,follow",
  },
  "/privacy": {
    title: "Privacy Policy & IP Telemetry Disclosure | IFXTrades",
    h1: "Privacy Policy & Data Handling",
    description: "IFXTrades privacy policy covering account records, 90-day IP/clickstream security telemetry, and erasure rights.",
    keywords: BASE_KEYWORDS,
  },
  "/terms": {
    title: "Terms of Service & Affiliate Disclosure | IFXTrades",
    h1: "Terms of Service",
    description: "IFXTrades terms of service covering non-broker software use, Tradebook Pro licensing, custom engineering scopes, and affiliate disclosures.",
    keywords: BASE_KEYWORDS,
  },
  "/risk": {
    title: "Risk Disclosure | IFXTrades",
    h1: "Market & Quantitative Software Risk Disclosure",
    description: "IFXTrades risk disclosure for leveraged foreign exchange, CFDs, and automated software workflows.",
    keywords: BASE_KEYWORDS,
  },
  "/cookies": {
    title: "Cookie & First-Party Attribution Policy | IFXTrades",
    h1: "Cookie & Telemetry Policy",
    description: "IFXTrades cookie, first-party visitor attribution, and security telemetry disclosure.",
    keywords: BASE_KEYWORDS,
  },
};

function escapeAttr(val: string): string {
  return String(val || "")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeHtml(val: string): string {
  return String(val || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

const CALCULATOR_PAIR_LABELS: Record<string, { label: string; assetClass: string }> = {
  xauusd: { label: "XAU/USD (Gold)", assetClass: "Spot Gold" },
  xagusd: { label: "XAG/USD (Silver)", assetClass: "Precious Metals" },
  eurusd: { label: "EUR/USD", assetClass: "Major FX Pair" },
  gbpusd: { label: "GBP/USD", assetClass: "Major FX Pair" },
  usdjpy: { label: "USD/JPY", assetClass: "Major FX Pair" },
  gbpjpy: { label: "GBP/JPY", assetClass: "Cross FX Pair" },
  eurjpy: { label: "EUR/JPY", assetClass: "Cross FX Pair" },
  audusd: { label: "AUD/USD", assetClass: "Commodity FX Pair" },
  usdcad: { label: "USD/CAD", assetClass: "Commodity FX Pair" },
  usdchf: { label: "USD/CHF", assetClass: "Major FX Pair" },
  nzdusd: { label: "NZD/USD", assetClass: "Commodity FX Pair" },
  us30: { label: "US30 (Dow Jones)", assetClass: "Global Equity Index" },
  nas100: { label: "NAS100 (Nasdaq)", assetClass: "Global Equity Index" },
  btcusd: { label: "BTC/USD (Bitcoin)", assetClass: "Crypto Spot & Perp" },
  ethusd: { label: "ETH/USD (Ethereum)", assetClass: "Crypto Spot & Perp" },
  solusd: { label: "SOL/USD (Solana)", assetClass: "Crypto Spot & Perp" },
};

const CALCULATOR_TOOL_META: Record<string, { name: string; desc: string }> = {
  crypto: {
    name: "Crypto Perpetuals Leverage & Liquidation Calculator",
    desc: "Calculate exact BTC, ETH, and SOL perpetual futures liquidation distance, margin buffer, and fee-adjusted net ROE.",
  },
  pip: {
    name: "Forex Pip Value & Tick Sensitivity Calculator",
    desc: "Compute exact pip value per standard, mini, and micro lot across G10 FX, Gold, and Indices in your account currency.",
  },
  margin: {
    name: "Forex Leverage & Required Margin Calculator",
    desc: "Verify initial margin requirement and free-margin buffer before entering leveraged positions on 1:30 to 1:500 accounts.",
  },
  prop: {
    name: "Prop-Firm Drawdown Recovery & Survival Calculator",
    desc: "Model daily loss limits, max trailing drawdown compliance (<4.5% prop target), consecutive-loss survival, and recovery math.",
  },
  drawdown: {
    name: "Prop-Firm Drawdown Recovery & Survival Calculator",
    desc: "Model daily loss limits, max trailing drawdown compliance (<4.5% prop target), and exact recovery gain percentages.",
  },
  rr: {
    name: "Risk-to-Reward & Break-Even Win Rate Calculator",
    desc: "Calculate exact R-multiple payoff asymmetry and minimum win rate required for positive mathematical expectancy.",
  },
  hedge: {
    name: "Correlation & Multi-Pair Hedge Exposure Calculator",
    desc: "Measure aggregate USD/XAU correlation exposure across simultaneous forex, metals, and crypto positions.",
  },
  kelly: {
    name: "Kelly Criterion & Fractional Position Sizing Calculator",
    desc: "Optimize risk-per-trade percentage using empirical win rate, reward-to-risk expectancy, and half-Kelly variance control.",
  },
  atr: {
    name: "ATR Volatility Stop-Loss & Position Size Calculator",
    desc: "Calibrate dynamic ATR stop-loss multiples and volatility-normalized lot sizes for changing macro regimes.",
  },
  compound: {
    name: "Account Equity Compounding & Growth Calculator",
    desc: "Project multi-month compounding trajectories under consistent risk per trade and periodic payout schedules.",
  },
  swap: {
    name: "Overnight Forex Swap & Carry Cost Calculator",
    desc: "Estimate long and short overnight rollover interest across FX majors, Gold, and triple-swap Wednesday settlement.",
  },
  "risk-reward": {
    name: "Risk-to-Reward & Break-Even Win Rate Calculator",
    desc: "Calculate exact R-multiple payoff asymmetry and minimum win rate required for positive mathematical expectancy.",
  },
};

const CALENDAR_CURRENCY_LABELS: Record<string, string> = {
  usd: "USD (US Dollar — CPI, FOMC, NFP)",
  eur: "EUR (Eurozone — ECB, HICP, PMI)",
  gbp: "GBP (British Pound — BoE, UK CPI)",
  jpy: "JPY (Japanese Yen — BoJ, Tokyo CPI)",
  aud: "AUD (Australian Dollar — RBA, Employment)",
  cad: "CAD (Canadian Dollar — BoC, CPI)",
  chf: "CHF (Swiss Franc — SNB, CPI)",
  nzd: "NZD (New Zealand Dollar — RBNZ)",
  xau: "XAU/USD (Gold — Real Yields & Central Banks)",
};

function resolveDynamicMeta(cleanPath: string): RouteMeta | null {
  if (routeMetaMap[cleanPath]) return routeMetaMap[cleanPath];
  if (cleanPath.startsWith("/calculators/lot/")) {
    const rawPair = cleanPath.slice("/calculators/lot/".length).toLowerCase();
    const pairInfo = CALCULATOR_PAIR_LABELS[rawPair];
    if (pairInfo) {
      return {
        title: `${pairInfo.label} Lot Size & Position Risk Calculator | IFXTrades`,
        h1: `${pairInfo.label} Position Size & Lot Calculator`,
        description: `Calculate exact ${pairInfo.label} (${pairInfo.assetClass}) lot size, pip risk, and <4.5% prop-firm stop-loss sizing calibrated to live spreads.`,
        keywords: `${BASE_KEYWORDS}, ${rawPair} lot size calculator, ${rawPair} position size calculator, ${pairInfo.label} risk calculator`,
      };
    }
  }
  if (cleanPath.startsWith("/calculators/")) {
    const toolKey = cleanPath.slice("/calculators/".length).toLowerCase();
    const toolInfo = CALCULATOR_TOOL_META[toolKey];
    if (toolInfo) {
      return {
        title: `${toolInfo.name} | IFXTrades`,
        h1: toolInfo.name,
        description: toolInfo.desc,
        keywords: `${BASE_KEYWORDS}, ${toolKey} trading calculator, forex risk calculator`,
      };
    }
    return routeMetaMap["/calculators"];
  }
  if (cleanPath.startsWith("/calendar/")) {
    const curKey = cleanPath.slice("/calendar/".length).toLowerCase();
    const curLabel = CALENDAR_CURRENCY_LABELS[curKey];
    if (curLabel) {
      return {
        title: `${curKey.toUpperCase()} Forex Economic Calendar & Releases | IFXTrades`,
        h1: `${curLabel} Economic Catalyst Schedule`,
        description: `Live ${curLabel} high-impact economic release calendar, consensus forecasts, prior prints, and countdown risk alerts.`,
        keywords: `${BASE_KEYWORDS}, ${curKey} economic calendar, ${curKey} forex news schedule`,
      };
    }
    return routeMetaMap["/calendar"];
  }
  if (cleanPath.startsWith("/brokers/compare/")) return routeMetaMap["/brokers"];
  if (cleanPath.startsWith("/journal/verified/")) return routeMetaMap["/journal"];
  return null;
}

const DEFAULT_PRE_RENDER_NAV = `
  <nav aria-label="Primary sections">
    <a href="/journal">Tradebook Pro ($10/mo)</a>
    <a href="/calculators">Trading Calculators</a>
    <a href="/calendar">Economic Calendar</a>
    <a href="/intelligence">Market Intelligence</a>
    <a href="/webinars">Live Webinars</a>
    <a href="/auditor">Strategy Risk Auditor</a>
    <a href="/algorithms">Custom Algo Engineering</a>
    <a href="/pricing">Pricing</a>
    <a href="/partners">Master-IB Partners</a>
    <a href="/search">Search</a>
  </nav>`;

const ROUTE_SSR_BLOCKS: Record<string, string> = {
  "/": `<section><h2>IFXTrades — Tradebook Pro, Trading Journal, Live News &amp; Free Courses</h2><p>Welcome to IFXTrades, established in 2018. Log MT4/MT5 executions in Tradebook Pro, learn how to trade Forex and Gold with structured courses, track live CPI/FOMC releases, calculate exact XAUUSD and G10 lot sizes, and audit MQL4/MQL5/Pine strategy code free.</p></section>`,
  "/journal": `<section><h2>IFX Tradebook Pro — Automated Trading Journal &amp; MT4/MT5 Sync</h2><p>Track forex, gold, indices, crypto, and global equities in one institutional execution log. Free sandbox lets you test 5 tickets and custom Starting Capital; unlock the $10/30-day Pro Pass for automated MT4/MT5/Python Sync, Prop Readiness Scorecard, MAE/MFE Profit Optimizer, Killzone Matrix, and monthly debriefs.</p></section>`,
  "/calculators": `<section><h2>10 Precision Forex, Gold, Indices & Crypto Risk Calculators</h2><p>Live position sizing, pip values, leverage margin requirements, Kelly expectancy, ATR volatility stops, swap carry cost, and funded prop-firm drawdown buffers calibrated to live quotes.</p></section>`,
  "/calendar": `<section><h2>High-Impact Macro Catalyst Schedule</h2><p>Real-time USD, EUR, GBP, JPY, AUD, and XAUUSD central bank rate decisions, inflation prints, and payroll surprises with countdown timers and historical bias.</p></section>`,
  "/intelligence": `<section><h2>Pure Institutional FX, Gold & Central Bank Briefings</h2><p>Full-length macroeconomic desk notes covering yields, bullion flows, G10 central banks, equity indices, and energy liquidity without noise or fluff.</p></section>`,
  "/auditor": `<section><h2>Free MQL4, MQL5, Python & PineScript Strategy Risk Auditor</h2><p>Deterministic inspection of source algorithms for grid/martingale leverage escalation, spread expansion vulnerability, macro event blindness, and prop-firm daily loss violations.</p></section>`,
  "/algorithms": `<section><h2>White-Box Algorithmic Software Engineering</h2><p>Bespoke client-specified MetaTrader 5, MetaTrader 4, TradingView PineScript, Python, cTrader cBot, and FIX execution architecture with full source ownership.</p></section>`,
  "/webinars": `<section><h2>Sponsored Institutional Briefings & Live Workshops</h2><p>Reserve free seats for live central bank policy teardowns, risk engineering walkthroughs, and interactive Q&A sessions hosted with vetted execution sponsors.</p></section>`,
  "/pricing": `<section><h2>Simple Transparent Commercial Plans</h2><p>Free Tradebook Starter, free 10-tool Calculator Suite, free Strategy Risk Auditor, $10/30-day Tradebook Pro Pass, and fixed-milestone bespoke engineering.</p></section>`,
};

/**
 * Injects per-route metadata, clean JSON-LD Sitelinks graph, canonical tags,
 * dynamic hreflang tags, and styled semantic pre-render HTML into the HTML document.
 */
const LOCALIZED_PREFIX_MAP: Record<string, { htmlLang: string; dir: "ltr" | "rtl"; hreflang: string }> = {
  ar: { htmlLang: "ar", dir: "rtl", hreflang: "ar" },
  "zh-hans": { htmlLang: "zh-Hans", dir: "ltr", hreflang: "zh-Hans" },
  de: { htmlLang: "de", dir: "ltr", hreflang: "de" },
  fr: { htmlLang: "fr", dir: "ltr", hreflang: "fr" },
  es: { htmlLang: "es", dir: "ltr", hreflang: "es" },
  hi: { htmlLang: "hi", dir: "ltr", hreflang: "hi" },
};

const REGIONAL_CORE_PATHS = new Set(["/", "/intelligence", "/journal", "/calculators", "/academy", "/pricing", "/brokers"]);

export function injectMetaTags(
  html: string,
  reqPath: string,
  override?: DynamicSeoOverride
): string {
  const rawCleanPath = (override?.canonicalPath || reqPath).split("?")[0].replace(/\/$/, "") || "/";
  const pathSegs = rawCleanPath.split("/").filter(Boolean);
  const firstSeg = pathSegs[0]?.toLowerCase() || "";
  const localeConfig = LOCALIZED_PREFIX_MAP[firstSeg] || null;
  const unprefixedPath = localeConfig
    ? `/${pathSegs.slice(1).join("/")}`.replace(/\/+$/, "") || "/"
    : rawCleanPath;

  const cleanPath = unprefixedPath;
  const selfCanonicalPath = localeConfig ? rawCleanPath : cleanPath;
  const baseMeta = resolveDynamicMeta(cleanPath);
  const defaultHeroImage =
    "https://images.unsplash.com/photo-1624365169364-0640dd10e180?auto=format&fm=jpg&fit=crop&w=1200&q=85";

  const title = override?.title || baseMeta?.title || "IFXTrades | Tradebook Pro, Macro Intelligence & Quant Software";
  const description =
    override?.description ||
    baseMeta?.description ||
    "Quantitative forex intelligence, Tradebook Pro analytics ($10/mo), economic calendar, free risk auditor, and bespoke algorithmic software.";
  const keywords = override?.keywords || baseMeta?.keywords || BASE_KEYWORDS;
  const robots = override?.robots || baseMeta?.robots || (!override && !baseMeta ? "noindex,follow" : "index,follow");
  const ogType = override?.ogType || baseMeta?.ogType || "website";
  const imageUrl = override?.imageUrl || baseMeta?.imageUrl || defaultHeroImage;
  const canonicalUrl = `${SITE_URL}${selfCanonicalPath === "/" ? "" : selfCanonicalPath}`;
  const htmlLang = localeConfig?.htmlLang || "en";
  const htmlDir = localeConfig?.dir || "ltr";
  html = html.replace(/<html\b[^>]*>/i, `<html lang="${htmlLang}" dir="${htmlDir}">`);

  const crumbs = [{ name: "Home", path: "/" }];
  if (cleanPath !== "/") {
    const label = (override?.h1 || baseMeta?.h1 || title.split("|")[0]).trim().slice(0, 72);
    crumbs.push({ name: label, path: cleanPath });
  }

  const appSchemas: Record<string, unknown>[] = [];
  if (cleanPath === "/journal") {
    appSchemas.push(softwareApplicationSchema({ name: "IFX Tradebook Pro", description, path: "/journal", price: 10 }));
  } else if (cleanPath === "/calculators" || cleanPath.startsWith("/calculators/")) {
    appSchemas.push(softwareApplicationSchema({ name: "IFXTrades Institutional Forex Calculators", description, path: cleanPath, price: 0 }));
  } else if (cleanPath === "/auditor") {
    appSchemas.push(softwareApplicationSchema({ name: "IFXTrades Free Strategy Risk Auditor", description, path: "/auditor", price: 0 }));
  }

  const rawGraph: Record<string, unknown>[] = [
    organizationSchema(),
    websiteSchema(),
    siteNavigationSchema(),
    breadcrumbSchema(crumbs),
    ...appSchemas,
    ...(override?.extraSchemas || []),
  ];

  const unifiedGraph = {
    "@context": "https://schema.org",
    "@graph": rawGraph.map((node) => {
      const copy = { ...(node as Record<string, unknown>) };
      delete copy["@context"];
      return copy;
    }),
  };

  // Replace any static JSON-LD script blocks cleanly so Googlebot sees route-specific unified Sitelinks & schemas
  const jsonLdScript = `<script type="application/ld+json">${JSON.stringify(unifiedGraph)}</script>`;
  // Inject theme-aware SSR shell styles into <head> so unhydrated crawler/slow-network HTML stays styled cleanly
  const ssrCss = `<style>main[data-ssr-shell="1"]{max-width:1120px;margin:0 auto;padding:104px 24px 64px;font-family:Inter,"Plus Jakarta Sans",ui-sans-serif,system-ui,sans-serif;color:#0f172a;line-height:1.6;}html[data-theme="obsidian"] main[data-ssr-shell="1"]{color:#f8fafc;}main[data-ssr-shell="1"] h1{font-size:28px;font-weight:800;letter-spacing:-0.02em;margin:0 0 12px;}main[data-ssr-shell="1"] h2{font-size:18px;font-weight:700;margin:0 0 8px;}main[data-ssr-shell="1"] p{color:#475569;max-width:760px;margin:0 0 20px;}html[data-theme="obsidian"] main[data-ssr-shell="1"] p{color:#cbd5e1;}main[data-ssr-shell="1"] nav{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 24px;}main[data-ssr-shell="1"] nav a{padding:7px 13px;border-radius:10px;border:1px solid rgba(148,163,184,0.32);text-decoration:none;font-size:13px;font-weight:600;color:inherit;}main[data-ssr-shell="1"] footer{margin-top:32px;padding-top:16px;border-top:1px solid rgba(148,163,184,0.28);font-size:12px;color:#64748b;}</style>`;
  html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  html = html.replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\s*/gi, "");
  const isLocalizedHub = REGIONAL_CORE_PATHS.has(cleanPath);
  const basePathSuffix = cleanPath === "/" ? "" : cleanPath;
  const hreflangLines = isLocalizedHub
    ? [
        `<link rel="alternate" hreflang="en" href="${escapeAttr(`${SITE_URL}${basePathSuffix}`)}" />`,
        ...Object.entries(LOCALIZED_PREFIX_MAP).map(
          ([prefix, cfg]) =>
            `<link rel="alternate" hreflang="${cfg.hreflang}" href="${escapeAttr(`${SITE_URL}/${prefix}${basePathSuffix}`)}" />`
        ),
        `<link rel="alternate" hreflang="x-default" href="${escapeAttr(`${SITE_URL}${basePathSuffix}`)}" />`,
      ]
    : [
        `<link rel="alternate" hreflang="en" href="${escapeAttr(canonicalUrl)}" />`,
        `<link rel="alternate" hreflang="x-default" href="${escapeAttr(canonicalUrl)}" />`,
      ];
  const hreflangTags = hreflangLines.join("\n    ");
  const contentLangMeta = `<meta http-equiv="content-language" content="${htmlLang}" />`;
  html = html.replace("</head>", `    ${contentLangMeta}\n    ${hreflangTags}\n    ${jsonLdScript}\n    ${ssrCss}\n  </head>`);

  const safeTitle = escapeHtml(title);
  const safeAttrTitle = escapeAttr(title);
  const safeDesc = escapeAttr(description);
  const safeKeywords = escapeAttr(keywords);
  const safeImg = escapeAttr(imageUrl);

  html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

  const replaceOrAppendMeta = (attr: string, name: string, value: string) => {
    const regex = new RegExp(`<meta\\s+${attr}="${name}"\\s+content="[^"]*"\\s*\\/?>`, "i");
    const tag = `<meta ${attr}="${name}" content="${value}" />`;
    if (regex.test(html)) {
      html = html.replace(regex, tag);
    } else {
      html = html.replace("</head>", `    ${tag}\n  </head>`);
    }
  };

  replaceOrAppendMeta("name", "description", safeDesc);
  replaceOrAppendMeta("name", "keywords", safeKeywords);
  replaceOrAppendMeta("property", "og:title", safeAttrTitle);
  replaceOrAppendMeta("property", "og:description", safeDesc);
  replaceOrAppendMeta("property", "og:type", escapeAttr(ogType));
  replaceOrAppendMeta("property", "og:url", escapeAttr(canonicalUrl));
  replaceOrAppendMeta("property", "og:image", safeImg);
  replaceOrAppendMeta("name", "twitter:title", safeAttrTitle);
  replaceOrAppendMeta("name", "twitter:description", safeDesc);
  replaceOrAppendMeta("name", "twitter:image", safeImg);

  if (robots) {
    replaceOrAppendMeta("name", "robots", escapeAttr(robots));
  }

  if (/rel="canonical"/i.test(html)) {
    html = html.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`);
  } else {
    html = html.replace("</head>", `    <link rel="canonical" href="${escapeAttr(canonicalUrl)}" />\n  </head>`);
  }

  // Inject semantic HTML inside #root for Googlebot / AI crawlers before React hydration replaces #root
  const h1Text = override?.h1 || baseMeta?.h1 || title.split("|")[0].trim();
  const extraTopicBlock = ROUTE_SSR_BLOCKS[cleanPath] || "";
  const semanticShell =
    override?.semanticHtml ||
    `<main data-ssr-shell="1"><h1>${escapeHtml(h1Text)}</h1><p>${escapeHtml(description)}</p>${extraTopicBlock}${DEFAULT_PRE_RENDER_NAV}<footer><p>IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`;

  html = html.replace(/<div id="root"><\/div>/i, `<div id="root">${semanticShell}</div>`);

  return html;
}
