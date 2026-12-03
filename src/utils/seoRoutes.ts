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
  "IFXTrades, institutional forex intelligence, Tradebook Pro, MT5 trading journal, forex macro analysis, XAUUSD forecast, prop firm drawdown compliance, custom MQL5 development";

export const routeMetaMap: Record<string, RouteMeta> = {
  "/": {
    title: "IFXTrades | Tradebook Pro ($10/mo), Macro Intelligence & Quant Software",
    h1: "Precision Tradebook Pro, Live Macro Intelligence & Custom Quant Engineering",
    description:
      "Log MT5 executions automatically, prevent No-SL tilt drawdowns, read full macro & XAUUSD research briefings, audit EA code free, and compare regulated raw ECN brokers.",
    keywords: `${BASE_KEYWORDS}, MT5 execution diary, prop firm risk calculator, live CPI FOMC coverage`,
  },
  "/journal": {
    title: "IFX Tradebook Pro | Quant Forensics, MAE/MFE & MT5 Risk Diary ($10/mo)",
    h1: "IFX Tradebook Pro — Quantitative Execution Forensics & MT5 Risk Guard",
    description:
      "Try 10 free trades or unlock the $10/month Tradebook Pro Pass: MAE/MFE Profit Optimizer, Killzone Leakage Matrix, 30 monthly quant debriefs, MT5 Risk Guard EA & verified share cards.",
    keywords: `${BASE_KEYWORDS}, trading journal, MT5 tradebook, MFE MAE optimizer, prop firm risk diary`,
  },
  "/intelligence": {
    title: "Institutional Market Intelligence & Macro Research Desk | IFXTrades",
    h1: "Market Intelligence — Central Bank Briefings, Gold & G10 FX Analysis",
    description:
      "Long-form institutional FX, XAUUSD Gold, indices, and central bank policy briefings with scenario levels, economic data tables, and execution risk context.",
    keywords: `${BASE_KEYWORDS}, forex macro news, XAUUSD analysis today, central bank research`,
  },
  "/calendar": {
    title: "Forex Economic Calendar & High-Impact Releases | IFXTrades",
    h1: "Global Economic Calendar — CPI, FOMC, NFP & Central Bank Catalysts",
    description:
      "Live macroeconomic calendar tracking CPI, FOMC, NFP, ECB, and BoJ release times, consensus forecasts, surprise deltas, and session volatility windows.",
    keywords: `${BASE_KEYWORDS}, forex economic calendar, high impact news calendar, NFP CPI schedule`,
  },
  "/brokers": {
    title: "Institutional Infrastructure & Pricing | IFXTrades",
    h1: "IFXTrades Quantitative Software & Infrastructure",
    description:
      "Explore Tradebook Pro ($10/mo), Economic Calendar, Calculators, Academy, and Custom Algo Engineering.",
    keywords: BASE_KEYWORDS,
    robots: "noindex,follow",
  },
  "/calculators": {
    title: "10 Institutional Forex Calculators — Position Size, Pip Value, Margin & Prop Risk | IFXTrades",
    h1: "10 Free Institutional Forex & Prop-Firm Calculators",
    description:
      "Compute exact lot sizes for XAUUSD, EURUSD, GBPUSD, USDJPY & BTCUSD with live rates, Kelly criterion expectancy, ATR stops, and <4.5% prop-firm drawdown thresholds.",
    keywords: `${BASE_KEYWORDS}, forex lot size calculator, XAUUSD position size calculator, pip calculator, prop drawdown calculator`,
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
    keywords: `${BASE_KEYWORDS}, trading academy, learn forex free, algo trading manual`,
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
    keywords: `${BASE_KEYWORDS}, trading webinars, live forex workshop`,
  },
  "/blog": {
    title: "Institutional Research & Quantitative Insights | IFXTrades",
    h1: "IFXTrades Research Library — Forex, Gold & Systematic Engineering",
    description:
      "Read deep-dive research articles on central bank liquidity, raw ECN market structure, MT5 tick execution, and prop drawdown survival math.",
    keywords: `${BASE_KEYWORDS}, trading blog, forex market analysis, gold market research`,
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

function resolveDynamicMeta(cleanPath: string): RouteMeta | null {
  if (routeMetaMap[cleanPath]) return routeMetaMap[cleanPath];
  if (cleanPath.startsWith("/calculators/")) return routeMetaMap["/calculators"];
  if (cleanPath.startsWith("/calendar/")) return routeMetaMap["/calendar"];
  if (cleanPath.startsWith("/brokers/compare/")) return routeMetaMap["/brokers"];
  return null;
}

const DEFAULT_PRE_RENDER_NAV = `
  <nav aria-label="Primary sections">
    <ul>
      <li><a href="/journal">Tradebook Pro ($10/mo)</a></li>
      <li><a href="/calculators">Trading Calculators</a></li>
      <li><a href="/calendar">Economic Calendar</a></li>
      <li><a href="/intelligence">Market Intelligence</a></li>
      <li><a href="/academy">Trading Academy</a></li>
      <li><a href="/webinars">Live Webinars</a></li>
      <li><a href="/auditor">Strategy Risk Auditor</a></li>
      <li><a href="/algorithms">Custom Algo Engineering</a></li>
      <li><a href="/pricing">Pricing</a></li>
      <li><a href="/search">Search</a></li>
    </ul>
  </nav>`;

/**
 * Injects per-route metadata, clean JSON-LD Sitelinks graph, canonical tags,
 * and semantic pre-render fallback HTML into the HTML document.
 */
export function injectMetaTags(
  html: string,
  reqPath: string,
  override?: DynamicSeoOverride
): string {
  const cleanPath = (override?.canonicalPath || reqPath).split("?")[0].replace(/\/$/, "") || "/";
  const baseMeta = resolveDynamicMeta(cleanPath);

  const title = override?.title || baseMeta?.title || "IFXTrades | Tradebook Pro, Macro Intelligence & Quant Software";
  const description =
    override?.description ||
    baseMeta?.description ||
    "Quantitative forex intelligence, Tradebook Pro analytics ($10/mo), economic calendar, free risk auditor, and bespoke algorithmic software.";
  const keywords = override?.keywords || baseMeta?.keywords || BASE_KEYWORDS;
  const robots = override?.robots || baseMeta?.robots;
  const ogType = override?.ogType || baseMeta?.ogType || "website";
  const imageUrl = override?.imageUrl || baseMeta?.imageUrl || `${SITE_URL}/logo.png`;
  const canonicalUrl = `${SITE_URL}${cleanPath === "/" ? "" : cleanPath}`;

  const crumbs = [{ name: "Home", path: "/" }];
  if (cleanPath !== "/") {
    const label = (override?.h1 || baseMeta?.h1 || title.split("|")[0]).trim().slice(0, 72);
    crumbs.push({ name: label, path: cleanPath });
  }

  const jsonLdGraph: Record<string, unknown>[] = [
    organizationSchema(),
    websiteSchema(),
    siteNavigationSchema(),
    breadcrumbSchema(crumbs),
    ...(override?.extraSchemas || []),
  ];

  // Replace any static JSON-LD script blocks cleanly so Googlebot sees route-specific Sitelinks & schemas
  const jsonLdScript = `<script type="application/ld+json">${JSON.stringify(jsonLdGraph)}</script>`;
  // Inject crisp SSR shell styles into <head> so unhydrated crawler/slow-network HTML stays styled
  const ssrCss = `<style>main[data-ssr-shell="1"]{max-width:1120px;margin:0 auto;padding:112px 24px 64px;font-family:Inter,ui-sans-serif,system-ui,sans-serif;color:#0f172a;line-height:1.6;}main[data-ssr-shell="1"] h1{font-size:28px;font-weight:800;letter-spacing:-0.02em;margin:0 0 12px;}main[data-ssr-shell="1"] p{color:#475569;max-width:720px;margin:0 0 24px;}main[data-ssr-shell="1"] footer{margin-top:32px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;}</style>`;
  html = html.replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, "");
  html = html.replace("</head>", `    ${jsonLdScript}\n    ${ssrCss}\n  </head>`);

  const safeTitle = escapeHtml(title);
  const safeAttrTitle = escapeAttr(title);
  const safeDesc = escapeAttr(description);
  const safeKeywords = escapeAttr(keywords);
  const safeImg = escapeAttr(imageUrl);

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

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
  const semanticShell =
    override?.semanticHtml ||
    `<main data-ssr-shell="1"><h1>${escapeHtml(h1Text)}</h1><p>${escapeHtml(description)}</p>${DEFAULT_PRE_RENDER_NAV}<footer><p>IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.</p></footer></main>`;

  html = html.replace(/<div id="root"><\/div>/i, `<div id="root">${semanticShell}</div>`);

  return html;
}
