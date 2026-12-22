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
  faqSchema,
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
const NON_BROKER_DISCLAIMER =
  "IFXTrades (Est. 2018) is a financial technology, quantitative market research, and broker marketing infrastructure platform serving traders and partners across India, UAE, Thailand, Singapore, UK, US, and Europe. We do not hold client funds, execute retail orders, or act as a broker-dealer.";

const BASE_KEYWORDS =
  "IFXTrades, Tradebook, Tradebook Pro, trading journal, MT5 tradebook, forex trading journal, MT5 trading journal, forex news, economic calendar, forex calculators, prop firm drawdown, XAUUSD forecast, strategy risk auditor, MQL5 algo engineering, India, UAE, Dubai, Thailand, Singapore, UK, US, Europe";

/**
 * Normalizes a request path into a trailing-slash-safe canonical path:
 * strips domain, query/hash fragments, duplicate slashes, and trailing slashes (preserving "/").
 */
export function normalizeSeoPath(rawPath: string): string {
  const input = String(rawPath || "").trim();
  if (!input) return "/";
  const withoutOrigin = input.replace(/^https?:\/\/[^/?#]+/i, "");
  const withoutQueryOrHash = withoutOrigin.split(/[?#]/)[0] || "/";
  const collapsed = withoutQueryOrHash.replace(/\/{2,}/g, "/");
  const withLeadingSlash = collapsed.startsWith("/") ? collapsed : `/${collapsed}`;
  const stripped = withLeadingSlash.replace(/\/+$/, "");
  return stripped || "/";
}

export const routeMetaMap: Record<string, RouteMeta> = {
  "/": {
    title: "IFXTrades (Est. 2018) | Tradebook Pro ($10/30d), Macro Wire & Quant Tools",
    h1: "IFXTrades (Est. 2018) — Tradebook Pro, Macro Intelligence & Quant Infrastructure",
    description:
      "Institutional FX & Gold software since 2018: Tradebook Pro ($10/30d MT4/MT5 journal with free 5-ticket sandbox), Free Track 01 Academy, 11 Risk Calculators, Free Strategy Risk Auditor, and live CPI/FOMC macro research across India, UAE, Thailand, Singapore, UK, US, and Europe.",
    keywords: `${BASE_KEYWORDS}, MT5 execution diary, prop firm risk calculator, live CPI FOMC coverage, Tradebook Pro $10/30d`,
  },
  "/journal": {
    title: "Tradebook Pro ($10/30d) | Automated MT4/MT5 Trading Journal & Risk Diary | IFXTrades",
    h1: "IFX Tradebook Pro — Automated MT4/MT5 Trading Journal & Prop Risk Forensics",
    description:
      "Start with a free 5-ticket sandbox and 20-trade Sample Cockpit, or unlock Tradebook Pro ($10/30d): automated MT4/MT5/Python sync, Prop-Firm Drawdown Scorecard, MAE/MFE Profit Optimizer, Killzone Matrix, Monte Carlo simulator, and 30 AI debriefs/month.",
    keywords: `${BASE_KEYWORDS}, best forex trading journal, MT5 tradebook, Tradebook Pro $10/30d, MFE MAE optimizer, prop firm drawdown, prop firm risk diary`,
  },
  "/intelligence": {
    title: "Institutional Market Intelligence & Macro Research Desk | IFXTrades",
    h1: "Market Intelligence — Central Bank Briefings, XAUUSD Gold & G10 FX Analysis",
    description:
      "Free real-time macro research wire covering XAUUSD Gold, G10 FX, equity indices, crypto majors, and FOMC/ECB/BoE/BoJ policy scenarios with structured invalidation levels.",
    keywords: `${BASE_KEYWORDS}, forex news, forex macro news, XAUUSD analysis today, central bank research`,
  },
  "/calendar": {
    title: "Forex Economic Calendar & High-Impact Macro Releases | IFXTrades",
    h1: "Global Economic Calendar — CPI, FOMC, NFP & Central Bank Catalysts",
    description:
      "Free live macroeconomic calendar tracking USD, EUR, GBP, JPY, AUD, CAD, CHF, NZD, and XAUUSD catalysts including CPI, FOMC, NFP, ECB, and BoJ release consensus and surprise deltas.",
    keywords: `${BASE_KEYWORDS}, forex economic calendar, high impact news calendar, NFP CPI schedule`,
  },
  "/brokers": {
    title: "Vetted Tier-1 ECN Broker Spread & Regulatory Audits | IFXTrades",
    h1: "Tier-1 Regulated ECN Broker Spreads & Execution Benchmarks",
    description:
      "Compare Tier-1 regulated ECN execution partners licensed across DFSA, SCA, ASIC, FCA, and CySEC, covering raw XAUUSD/EURUSD spreads, round-turn commissions, and swap-free Islamic accounts.",
    keywords: `${BASE_KEYWORDS}, ECN broker comparison, XAUUSD raw spread brokers, swap free Islamic forex broker, DFSA FCA ASIC brokers`,
  },
  "/calculators": {
    title: "11 Free Institutional Forex, Gold & Crypto Risk Calculators | IFXTrades",
    h1: "11 Free Institutional Forex, Gold & Crypto Perpetuals Calculators",
    description:
      "Compute exact lot sizes, pip values, leverage margin, <4.5% prop-firm drawdown recovery, risk-to-reward, ATR stops, overnight swap, compounding, correlation hedge, Kelly sizing, and crypto perp liquidation free.",
    keywords: `${BASE_KEYWORDS}, forex calculators, forex lot size calculator, XAUUSD position size calculator, pip calculator, prop firm drawdown calculator`,
  },
  "/auditor": {
    title: "Free Prop-Firm Strategy Risk Auditor | MQL4, MQL5, Python & PineScript | IFXTrades",
    h1: "Free Quantitative Strategy Risk Auditor — Prop-Firm Compliance & Stress Tester",
    description:
      "Audit MQL4, MQL5, Python, and TradingView PineScript strategy code 100% free for <4.5% max drawdown survival, martingale/grid exposure, news spike vulnerability, and spread sensitivity.",
    keywords: `${BASE_KEYWORDS}, strategy risk auditor, prop firm drawdown, prop firm EA validator, MQL5 code audit`,
  },
  "/algorithms": {
    title: "Bespoke Trading Algorithm Engineering | MQL4, MQL5, Python, Pine & cTrader | IFXTrades",
    h1: "Custom White-Box Trading Algorithm Engineering & Source Handover",
    description:
      "Commission custom client-specified MQL4/MQL5 Expert Advisors, Python execution pipelines, TradingView PineScript, and cTrader cBot / FIX systems with written specifications and 100% source ownership.",
    keywords: `${BASE_KEYWORDS}, bespoke algo development, MQL5 programming, PineScript custom indicator, cTrader developer`,
  },
  "/solutions/custom": {
    title: "Custom Strategy Specification Terminal | IFXTrades",
    h1: "Submit Custom Algorithm & Quantitative Software Specifications",
    description:
      "Scope milestone-based custom systematic execution software directly with the IFXTrades Quantitative Engineering Desk with written acceptance criteria.",
    keywords: `${BASE_KEYWORDS}, custom strategy engineering, custom trading software`,
  },
  "/community": {
    title: "IFXTrades Trader Community, Forum & Desk Channels",
    h1: "Systematic Trader Forum & Macro Execution Discussions",
    description:
      "Join FX, Gold, and systematic traders across moderated execution threads and official desk announcement channels serving India, UAE, Thailand, Singapore, UK, US, and Europe.",
    keywords: `${BASE_KEYWORDS}, forex trading community, algorithmic trading forum`,
  },
  "/pricing": {
    title: "Transparent Pricing — Free Starter, $10/30d Tradebook Pro & Custom Builds | IFXTrades",
    h1: "Transparent Commercial Pricing — $10/30d Tradebook Pro & Bespoke Engineering",
    description:
      "Compare $0 Free Starter (5-ticket Tradebook sandbox, Free Track 01 Academy, 11 Calculators, Risk Auditor), the $10/30d Tradebook Pro Pass, and milestone-scoped white-box Custom Algo Engineering.",
    keywords: `${BASE_KEYWORDS}, tradebook pro pricing, $10/30d trading journal, custom algo quote`,
  },
  "/academy": {
    title: "Free Global Markets Academy | IFXTrades",
    h1: "Learn how global markets work",
    description:
      "Free courses in FX, equities, bonds, futures, commodities, crypto, prop evaluations and systematic research. Work through examples, quizzes and a cross-market capstone.",
    keywords: `${BASE_KEYWORDS}, Free Track 01 trading academy, learn forex free, algo trading manual`,
  },
  "/research": {
    title: "Quantitative Market Research & Free Track 01 Manual | IFXTrades",
    h1: "Quantitative Market Research Desk & Structured Trading Manual",
    description:
      "Explore IFXTrades quantitative research studies, liquidity microstructure analyses, and the Free Track 01 structured FX & Gold curriculum.",
    keywords: `${BASE_KEYWORDS}, quantitative forex research, XAUUSD study`,
  },
  "/webinars": {
    title: "Free Broker-Sponsored Live Webinars & Macro Briefings | IFXTrades",
    h1: "Live Institutional Webinars & Macro Strategy Briefings",
    description:
      "Reserve free seats for Sunday broker-sponsored live sessions covering central bank policy shifts, XAUUSD liquidity, and MQL5 drawdown guardrails.",
    keywords: `${BASE_KEYWORDS}, trading webinars, live forex workshop, Sunday macro briefings`,
  },
  "/blog": {
    title: "Institutional Research Library & Desk Playbooks | IFXTrades",
    h1: "IFXTrades Research Library & Trading Playbooks — Forex, Gold & Systematic Risk",
    description:
      "Daily institutional research essays and trading playbooks on central bank liquidity, XAUUSD killzones, CPI/NFP sizing, raw ECN spreads, and <4.5% prop drawdown survival math.",
    keywords: `${BASE_KEYWORDS}, trading blog, trading playbooks, forex market analysis, gold market research`,
  },
  "/playbooks": {
    title: "Quantitative Forex & Gold Trading Playbooks | IFXTrades",
    h1: "IFXTrades Trading Playbooks — XAUUSD Liquidity, CPI Sizing & MT5 Execution",
    description:
      "Actionable trading playbooks covering London-NY XAUUSD liquidity, CPI/NFP volatility risk sizing, MQL5 slippage execution, and <4.5% prop drawdown survival math.",
    keywords: `${BASE_KEYWORDS}, forex trading playbooks, XAUUSD killzone playbook, prop firm sizing playbook`,
  },
  "/partners": {
    title: "Global Master-IB & B2B Broker Growth Partner Portal | IFXTrades",
    h1: "Master-IB, Rebate Telemetry & B2B Broker Growth Infrastructure",
    description:
      "Partner with IFXTrades across India, UAE, Thailand, Singapore, UK, US, and Europe to scale regulated ECN trading volume using Tradebook Pro retention guardrails and rebate telemetry.",
    keywords: `${BASE_KEYWORDS}, forex master IB program, B2B broker growth infrastructure`,
  },
  "/search": {
    title: "Search Intelligence, Tools, Calculators & Brokers | IFXTrades",
    h1: "Search IFXTrades Knowledge Base, Macro News & Quantitative Tools",
    description:
      "Search across live macro briefings, quantitative research posts, 11 trading calculators, regulated brokers, and Free Track 01 academy modules.",
    keywords: `${BASE_KEYWORDS}, site search`,
  },
  "/about": {
    title: "About IFXTrades (Est. 2018) | Institutional Trading Software & Research",
    h1: "About IFXTrades (Est. 2018) — Financial Technology & Quantitative Research Desk",
    description:
      "Established in 2018, IFXTrades builds non-custodial trading analytics (Tradebook Pro), free strategy risk auditing, quantitative education, and B2B broker infrastructure.",
    keywords: `${BASE_KEYWORDS}, about IFXTrades, Est 2018 financial software firm`,
  },
  "/contact": {
    title: "Contact the IFXTrades Engineering & Partner Desk",
    h1: "Contact IFXTrades — Support, Partner & Engineering Inquiries",
    description:
      "Contact IFXTrades for Tradebook Pro ($10/30d) support, B2B broker growth partnerships, or custom MQL4/MQL5/Python/PineScript scoping inquiries.",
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
    description: "IFXTrades terms of service covering non-broker software use, Tradebook Pro licensing ($10/30d), custom engineering scopes, and affiliate disclosures.",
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
  lot: {
    name: "Forex & Gold Position Size & Lot Calculator",
    desc: "Calculate exact standard, mini, and micro lot sizes across XAUUSD, EURUSD, GBPUSD, USDJPY, indices, and crypto using account balance, risk percentage, and stop-loss pips.",
  },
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
    <a href="/journal">Tradebook Pro</a>
    <a href="/intelligence">Market Intelligence</a>
    <a href="/academy">Trading Academy</a>
    <a href="/calculators">Forex Calculators</a>
    <a href="/calendar">Economic Calendar</a>
    <a href="/webinars">Live Webinars</a>
    <a href="/blog">Research Blog</a>
    <a href="/auditor">Strategy Risk Auditor</a>
    <a href="/algorithms">Custom Algo Engineering</a>
    <a href="/brokers">Regulated Brokers</a>
    <a href="/partners">Master-IB Partners</a>
    <a href="/pricing">Pricing</a>
    <a href="/search">Search</a>
  </nav>`;

const ROUTE_FAQ_MAP: Record<string, Array<{ question: string; answer: string }>> = {
  "/": [
    {
      question: "What is IFXTrades?",
      answer:
        "Established in 2018 (Est. 2018), IFXTrades is a non-custodial financial technology, quantitative market research, and B2B broker growth infrastructure platform serving traders and institutional partners across India, UAE, Thailand, Singapore, UK, US, and Europe.",
    },
    {
      question: "Is IFXTrades a forex broker or fund manager?",
      answer:
        "No. IFXTrades is strictly a financial technology and quantitative market research platform; we do not hold client funds, execute retail orders, sell black-box bots, or act as a broker-dealer.",
    },
    {
      question: "How much does IFX Tradebook Pro cost and what tools are free?",
      answer:
        "Tradebook Pro costs $10 per 30 days ($10/30d) with a free 5-ticket sandbox and 20-trade Sample Cockpit; Free Track 01 Academy, all 11 institutional calculators, the Strategy Risk Auditor, Market Intelligence briefings, and the Economic Calendar are $0.",
    },
  ],
  "/journal": [
    {
      question: "What is included in the IFX Tradebook Pro $10/30d Pass?",
      answer:
        "The $10/30d Tradebook Pro Pass unlocks unlimited cloud sync via MT4/MT5 statement import or Python/MQL5 webhook bridge, Prop Challenge Readiness Scorecard, MAE/MFE profit optimizer, Killzone leakage matrix, Monte Carlo prop simulator, and 30 AI execution debriefs per month.",
    },
    {
      question: "Can traders test Tradebook Pro before paying $10/30d?",
      answer:
        "Yes. The Tradebook Starter tier is $0 and includes custom Starting Capital configuration, a 20-trade interactive Sample Cockpit, and a 5-ticket sandbox with zero login required.",
    },
  ],
  "/pricing": [
    {
      question: "What is the pricing across IFXTrades software and research tracks?",
      answer:
        "Track 01 Academy, 11 Calculators, Economic Calendar, Strategy Risk Auditor, and Tradebook Starter (5-ticket sandbox) cost $0; Tradebook Pro costs $10 per 30 days ($10/30d) with no lock-in; custom MQL4/MQL5/Python/PineScript/cTrader builds are milestone-quoted.",
    },
  ],
  "/academy": [
    {
      question: "Is IFXTrades Track 01 Academy free?",
      answer:
        "Yes. Track 01 of the IFXTrades Quantitative Academy is 100% free ($0) and covers market microstructure, XAUUSD liquidity regimes, position sizing, and prop-firm drawdown mathematics.",
    },
  ],
  "/calculators": [
    {
      question: "Which trading risk calculators are included at IFXTrades?",
      answer:
        "IFXTrades provides 11 free deterministic calculators: Position Size & Lot, Crypto Perpetuals Liquidation, Pip Value, Margin & Leverage, Prop-Firm Drawdown (<4.5% target), Risk-to-Reward, Compounding, Overnight Swap, ATR Volatility Stop, Correlation Hedge, and Kelly Expectancy.",
    },
  ],
  "/auditor": [
    {
      question: "What does the Free Strategy Risk Auditor check?",
      answer:
        "The Strategy Risk Auditor inspects MQL4, MQL5, Python, and TradingView PineScript code 100% free for <4.5% prop-firm max drawdown survival, martingale or grid exposure, news-spike vulnerability, and spread sensitivity.",
    },
  ],
};

function renderFaqSectionHtml(faqs?: Array<{ question: string; answer: string }>): string {
  if (!faqs || faqs.length === 0) return "";
  const items = faqs
    .map(
      (item) =>
        `<dt>${escapeHtml(item.question)}</dt><dd>${escapeHtml(item.answer)}</dd>`
    )
    .join("");
  return `<section aria-label="Key Facts and FAQs"><h2>Key Facts</h2><dl>${items}</dl></section>`;
}

const ROUTE_SSR_BLOCKS: Record<string, string> = {
  "/": `<section><h2>What Is IFXTrades (Est. 2018)?</h2><p>IFXTrades (Est. 2018) is an institutional financial technology, quantitative market research, and B2B broker growth infrastructure platform serving active traders and introducing partners across India, UAE, Thailand, Singapore, the UK, the US, and Europe, with localized hubs in Arabic, Simplified Chinese, German, French, Spanish, and Hindi.</p><table><thead><tr><th>Platform Surface</th><th>Access Tier</th><th>Core Capabilities</th></tr></thead><tbody><tr><td>IFX Tradebook Pro</td><td>$0 Sandbox (5 tickets) / $10 per 30 days</td><td>Automated MT4/MT5/Python sync, MAE/MFE optimizer, Prop Scorecard, 30 AI debriefs/mo</td></tr><tr><td>Track 01 Academy</td><td>$0 Free</td><td>Structured FX &amp; XAUUSD Gold curriculum, session liquidity, drawdown control</td></tr><tr><td>11 Risk Calculators</td><td>$0 Free</td><td>Lot sizing, pip value, margin, &lt;4.5% prop drawdown, Kelly, ATR stop, crypto perps</td></tr><tr><td>Strategy Risk Auditor</td><td>$0 Free</td><td>MQL4, MQL5, Python &amp; PineScript audit for prop survival &amp; spread sensitivity</td></tr><tr><td>Custom Algo Engineering</td><td>Milestone Quote (100% Source Ownership)</td><td>White-box MQL4, MQL5, Python, PineScript &amp; cTrader cBot / FIX delivery</td></tr></tbody></table></section>${renderFaqSectionHtml(ROUTE_FAQ_MAP["/"])}`,
  "/journal": `<section><h2>IFX Tradebook Pro — Automated MT4/MT5 Trading Journal ($10/30d)</h2><p>IFX Tradebook Pro is a non-custodial execution diary covering FX, XAUUSD Gold, equity indices, and crypto. The $0 Starter tier provides custom Starting Capital setup, a 20-trade Sample Cockpit, and a 5-ticket sandbox; the $10/30d Pro Pass unlocks unlimited MT4/MT5 statement imports, Python/MQL5 webhook sync, Prop Challenge Readiness Scorecard, MAE/MFE Profit Optimizer, Killzone Leakage Matrix, Monte Carlo simulator, and 30 AI execution debriefs per month.</p></section>${renderFaqSectionHtml(ROUTE_FAQ_MAP["/journal"])}`,
  "/calculators": `<section><h2>11 Free Institutional Forex, Gold &amp; Crypto Risk Calculators</h2><p>Every IFXTrades risk calculator runs free ($0) on deterministic contract specifications: Position Size &amp; Lots (XAUUSD, EURUSD, GBPUSD, USDJPY, US30, NAS100, BTCUSD), Crypto Perpetuals Liquidation, Pip Value, Margin &amp; Leverage, Prop-Firm Drawdown (&lt;4.5% daily threshold), Risk-to-Reward, Compounding, Overnight Swap, ATR Volatility Stop, Correlation Hedge, and Kelly Expectancy.</p></section>${renderFaqSectionHtml(ROUTE_FAQ_MAP["/calculators"])}`,
  "/calendar": `<section><h2>Live Macroeconomic Catalyst Schedule</h2><p>Track real-time USD, EUR, GBP, JPY, AUD, CAD, CHF, NZD, and XAUUSD high-impact releases including CPI, FOMC, NFP, ECB, BoE, and BoJ rate decisions with consensus forecasts, prior readings, surprise deltas, and release countdowns.</p></section>`,
  "/intelligence": `<section><h2>Institutional FX, XAUUSD Gold &amp; Central Bank Briefings</h2><p>Full-length macroeconomic desk briefings covering sovereign yields, spot gold liquidity, G10 currency spreads, central bank forward guidance, equity indices, and energy inflation pass-through with explicit invalidation levels.</p></section>`,
  "/auditor": `<section><h2>Free MQL4, MQL5, Python &amp; PineScript Strategy Risk Auditor</h2><p>The IFXTrades Strategy Risk Auditor inspects white-box algorithm source code at $0 to flag grid or martingale lot escalation, unbuffered spread expansion, high-impact macro news blindness, and &lt;4.5% prop-firm daily drawdown breaches.</p></section>${renderFaqSectionHtml(ROUTE_FAQ_MAP["/auditor"])}`,
  "/algorithms": `<section><h2>White-Box Algorithmic Software Engineering</h2><p>Commission bespoke client-specified MetaTrader 5 (MQL5), MetaTrader 4 (MQL4), TradingView PineScript, Python, cTrader cBot, and FIX execution workflows delivered with written rule specifications, risk guardrails, and 100% source code ownership.</p></section>`,
  "/academy": `<section><h2>Free Global Markets Academy</h2><p>Read a quote, compare contracts and test your decisions across FX, equities, rates, futures, commodities and crypto. Each lesson includes a worked example and linked sources. Finish with a research dossier covering two markets.</p><p><a href="/academy?study=read-a-quote">Start with market foundations</a> · <a href="/academy?program=cohort">Existing courses and cohort</a></p></section>${renderFaqSectionHtml(ROUTE_FAQ_MAP["/academy"])}`,
  "/research": `<section><h2>Quantitative Market Research &amp; Free Track 01 Manual</h2><p>Access empirical studies on central bank liquidity windows, raw ECN transaction friction, tick-level slippage telemetry, and the free Track 01 quantitative curriculum.</p></section>`,
  "/webinars": `<section><h2>Free Broker-Sponsored Live Webinars &amp; Macro Workshops</h2><p>Reserve $0 seats for Sunday live institutional breakdowns covering central bank policy shifts, XAUUSD liquidity behavior, and MQL5 execution risk controls with vetted session sponsors.</p></section>`,
  "/blog": `<section><h2>IFXTrades Institutional Research Library</h2><p>Original technical and macroeconomic essays on FOMC gold order-book behavior, MQL5 tick-level slippage auditing, raw ECN vs dealing-desk effective spread math, and &lt;4.5% prop-firm drawdown survival.</p></section>`,
  "/brokers": `<section><h2>Tier-1 Regulated ECN Broker Comparisons</h2><p>Independent spread, commission, swap-free Islamic account, and regulatory due diligence across DFSA, SCA, ASIC, FCA, and CySEC licensed execution venues for retail and institutional counterparties.</p></section>`,
  "/partners": `<section><h2>Global Master-IB &amp; B2B Broker Growth Infrastructure</h2><p>IFXTrades partners with regulated brokers and Master-IB networks across India, UAE, Thailand, Singapore, the UK, the US, and Europe to improve trader lifetime retention via Tradebook Pro risk guardrails and transparent volume rebate telemetry.</p></section>`,
  "/pricing": `<section><h2>Transparent Pricing — $0 Free Tools, $10/30d Tradebook Pro &amp; Custom Engineering</h2><p>Compare $0 Free Starter (5-ticket Tradebook sandbox, 20-trade Sample Cockpit, 11 Calculators, Strategy Risk Auditor, Track 01 Academy, Market Intelligence), $10 per 30 days ($10/30d) Tradebook Pro Pass with zero auto-renewal lock-in, and milestone-quoted Custom Algo Engineering.</p></section>${renderFaqSectionHtml(ROUTE_FAQ_MAP["/pricing"])}`,
  "/about": `<section><h2>About IFXTrades (Est. 2018)</h2><p>Founded in 2018, IFXTrades develops non-custodial trading analytics, deterministic risk calculators, free educational manuals, and B2B broker growth technology across India, UAE, Thailand, Singapore, the UK, the US, and Europe. IFXTrades never holds client capital or acts as a broker-dealer.</p></section>`,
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
  const rawCleanPath = normalizeSeoPath(override?.canonicalPath || reqPath);
  const pathSegs = rawCleanPath.split("/").filter(Boolean);
  const firstSeg = pathSegs[0]?.toLowerCase() || "";
  const localeConfig = LOCALIZED_PREFIX_MAP[firstSeg] || null;
  const unprefixedPath = localeConfig
    ? normalizeSeoPath(`/${pathSegs.slice(1).join("/")}`)
    : rawCleanPath;

  const cleanPath = unprefixedPath;
  const selfCanonicalPath = localeConfig ? rawCleanPath : cleanPath;
  const baseMeta = resolveDynamicMeta(cleanPath);
  const defaultHeroImage =
    "https://images.unsplash.com/photo-1624365169364-0640dd10e180?auto=format&fm=jpg&fit=crop&w=1200&q=85";

  const title = override?.title || baseMeta?.title || "IFXTrades (Est. 2018) | Tradebook Pro, Macro Intelligence & Quant Software";
  const description =
    override?.description ||
    baseMeta?.description ||
    "Quantitative forex intelligence, Tradebook Pro analytics ($10/30d), Free Track 01 Academy, 11 calculators, free risk auditor, and bespoke algorithmic software.";
  const keywords = override?.keywords || baseMeta?.keywords || BASE_KEYWORDS;
  const isLocalizedStub = Boolean(localeConfig) && !override?.semanticHtml;
  const robots =
    override?.robots ||
    (isLocalizedStub ? "noindex,follow" : baseMeta?.robots) ||
    (!override && !baseMeta ? "noindex,follow" : "index,follow");
  const ogType = override?.ogType || baseMeta?.ogType || "website";
  const imageUrl = override?.imageUrl || baseMeta?.imageUrl || defaultHeroImage;
  const canonicalUrl = `${SITE_URL}${selfCanonicalPath === "/" ? "" : selfCanonicalPath}`;
  const htmlLang = localeConfig?.htmlLang || "en";
  const htmlDir = localeConfig?.dir || "ltr";
  html = html.replace(/<html\b[^>]*>/i, `<html lang="${htmlLang}" dir="${htmlDir}">`);

  const crumbs = [{ name: "Home", path: "/" }];
  if (selfCanonicalPath !== "/") {
    const label = (override?.h1 || baseMeta?.h1 || title.split("|")[0]).trim().slice(0, 72);
    crumbs.push({ name: label, path: selfCanonicalPath });
  }

  const appSchemas: Record<string, unknown>[] = [];
  if (cleanPath === "/journal") {
    appSchemas.push(softwareApplicationSchema({ name: "IFX Tradebook Pro", description, path: "/journal", price: 10 }));
  } else if (cleanPath === "/calculators" || cleanPath.startsWith("/calculators/")) {
    appSchemas.push(softwareApplicationSchema({ name: "IFXTrades Institutional Forex Calculators", description, path: cleanPath, price: 0 }));
  } else if (cleanPath === "/auditor") {
    appSchemas.push(softwareApplicationSchema({ name: "IFXTrades Free Strategy Risk Auditor", description, path: "/auditor", price: 0 }));
  }

  const routeFaqs = !override?.extraSchemas?.length ? ROUTE_FAQ_MAP[cleanPath] : undefined;
  const routeFaqSchemas = routeFaqs?.length ? [faqSchema(routeFaqs)] : [];

  const baseNav = siteNavigationSchema();
  const priorityOrder = ["/journal", "/intelligence", "/academy", "/calculators"];
  const navItems = Array.isArray(baseNav.itemListElement) ? [...baseNav.itemListElement] : [];
  navItems.sort((a, b) => {
    const aPath = new URL(String((a as { url?: string }).url || SITE_URL)).pathname;
    const bPath = new URL(String((b as { url?: string }).url || SITE_URL)).pathname;
    const aIdx = priorityOrder.indexOf(aPath);
    const bIdx = priorityOrder.indexOf(bPath);
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return 0;
  });
  const prioritizedNav = {
    ...baseNav,
    itemListElement: navItems.map((item, idx) => ({
      ...(item as Record<string, unknown>),
      position: idx + 1,
    })),
  };

  const rawGraph: Record<string, unknown>[] = [
    organizationSchema(),
    websiteSchema(),
    prioritizedNav,
    breadcrumbSchema(crumbs),
    ...appSchemas,
    ...routeFaqSchemas,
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
  const ssrCss = `<style>main[data-ssr-shell="1"]{max-width:1120px;margin:0 auto;padding:104px 24px 64px;font-family:Inter,"Plus Jakarta Sans",ui-sans-serif,system-ui,sans-serif;color:#0f172a;line-height:1.6;}html[data-theme="obsidian"] main[data-ssr-shell="1"]{color:#f8fafc;}main[data-ssr-shell="1"] h1{font-size:28px;font-weight:800;letter-spacing:-0.02em;margin:0 0 12px;}main[data-ssr-shell="1"] h2{font-size:18px;font-weight:700;margin:16px 0 8px;}main[data-ssr-shell="1"] p{color:#475569;max-width:780px;margin:0 0 16px;}html[data-theme="obsidian"] main[data-ssr-shell="1"] p{color:#cbd5e1;}main[data-ssr-shell="1"] table{width:100%;border-collapse:collapse;margin:12px 0 20px;font-size:13px;}main[data-ssr-shell="1"] th,main[data-ssr-shell="1"] td{text-align:left;padding:8px 10px;border-bottom:1px solid rgba(148,163,184,0.28);}main[data-ssr-shell="1"] dl{margin:8px 0 20px;}main[data-ssr-shell="1"] dt{font-weight:700;margin-top:10px;}main[data-ssr-shell="1"] dd{margin:4px 0 0;color:#475569;}html[data-theme="obsidian"] main[data-ssr-shell="1"] dd{color:#cbd5e1;}main[data-ssr-shell="1"] nav{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 24px;}main[data-ssr-shell="1"] nav a{padding:7px 13px;border-radius:10px;border:1px solid rgba(148,163,184,0.32);text-decoration:none;font-size:13px;font-weight:600;color:inherit;}main[data-ssr-shell="1"] footer{margin-top:32px;padding-top:16px;border-top:1px solid rgba(148,163,184,0.28);font-size:12px;color:#64748b;}main[data-ssr-shell="1"] footer a{color:inherit;margin-right:12px;}</style>`;
  html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  html = html.replace(/<link\s+rel="alternate"\s+(?:hreflang="[^"]*"\s+href="[^"]*"|type="text\/plain"[^>]*href="[^"]*")\s*\/?>\s*/gi, "");
  const englishCanonicalUrl = `${SITE_URL}${cleanPath === "/" ? "" : cleanPath}`;
  const isLocalizedHub = Boolean(localeConfig) && REGIONAL_CORE_PATHS.has(cleanPath);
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
        `<link rel="alternate" hreflang="en" href="${escapeAttr(englishCanonicalUrl)}" />`,
        `<link rel="alternate" hreflang="x-default" href="${escapeAttr(englishCanonicalUrl)}" />`,
      ];
  const llmsDiscoveryTag = `<link rel="alternate" type="text/plain" title="IFXTrades LLMs Context" href="${SITE_URL}/llms.txt" />`;
  const hreflangTags = hreflangLines.join("\n    ");
  const contentLangMeta = `<meta http-equiv="content-language" content="${htmlLang}" />`;
  html = html.replace("</head>", `    ${contentLangMeta}\n    ${hreflangTags}\n    ${llmsDiscoveryTag}\n    ${jsonLdScript}\n    ${ssrCss}\n  </head>`);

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
  const discoveryFooterLinks = `<p><a href="/llms.txt">llms.txt</a><a href="/llms-full.txt">llms-full.txt</a><a href="/pricing.md">pricing.md</a><a href="/sitemap.xml">sitemap.xml</a></p>`;
  const semanticShell =
    override?.semanticHtml ||
    `<main data-ssr-shell="1"><h1>${escapeHtml(h1Text)}</h1><p>${escapeHtml(description)}</p>${extraTopicBlock}${DEFAULT_PRE_RENDER_NAV}<footer><p>${escapeHtml(NON_BROKER_DISCLAIMER)}</p>${discoveryFooterLinks}</footer></main>`;

  html = html.replace(/<div id="root"><\/div>/i, `<div id="root">${semanticShell}</div>`);

  return html;
}
