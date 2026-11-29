/**
 * Server-Side SEO Route Map
 * Maps routes to their meta tags for server-side injection.
 * This ensures crawlers see proper meta tags without JavaScript.
 */

export interface RouteMeta {
  title: string;
  description: string;
  keywords: string;
  robots?: string;
  ogType?: string;
}

const BASE_KEYWORDS =
  "IFX Trades, IFX, FX, IFX trading, ifx trading, MT4 MT5 bridging, FX algorithmic trading, algo trading, algorithmic trading, forex signals, gold trading, market intelligence";

export const routeMetaMap: Record<string, RouteMeta> = {
  "/": {
    title: "IFXTrades | Tradebook Pro, Micro News & Quantitative Infrastructure",
    description:
      "Log MT5 executions in one click with IFX Tradebook Pro ($10/mo), read live Micro News with Desk Scenario Briefs, track CPI/FOMC catalysts, compare raw ECN brokers, or commission custom algos.",
    keywords: `${BASE_KEYWORDS}, MT5 trading journal, Tradebook Pro, forex micro news, XAUUSD lot calculator`,
  },
  "/journal": {
    title: "IFX Tradebook Pro | Thumb-First MT5 Journal & Risk Diary",
    description:
      "Try 10 free MT5 trades in your Tradebook or unlock the $10/30-day Pro Pass with behavioral no-SL guardrails, 15m pre-news WhatsApp/Telegram alerts & automated monthly tear-sheets.",
    keywords: `${BASE_KEYWORDS}, trading journal, MT5 tradebook, prop firm risk diary`,
  },
  "/tradebook": {
    title: "IFX Tradebook Pro | Thumb-First MT5 Journal & Risk Diary",
    description:
      "Thumb-first MT5 execution ticket, real-time behavioral SL guardrails, and $10/mo Pro alerts for CPI, FOMC & NFP.",
    keywords: `${BASE_KEYWORDS}, tradebook app, MT5 execution diary`,
  },
  "/intelligence": {
    title: "Market Micro News & Desk Scenario Briefings | IFXTrades",
    description:
      "Real-time FX, Gold (XAU/USD), oil, equity & central bank Micro News wire with Desk Scenario Briefs.",
    keywords: `${BASE_KEYWORDS}, forex micro news, XAUUSD news, central bank briefings`,
  },
  "/calendar": {
    title: "Forex Economic Calendar & High-Impact Releases | IFXTrades",
    description:
      "Weekly & monthly macroeconomic calendar tracking CPI, FOMC, NFP, ECB & BoJ release times, consensus forecasts, and countdowns.",
    keywords: `${BASE_KEYWORDS}, forex economic calendar, high impact news calendar, NFP CPI schedule`,
  },
  "/brokers": {
    title: "Verified Broker Audit Directory & Raw ECN Spread Benchmarks | IFXTrades",
    description:
      "Compare ASIC, FCA, DFSA & CySEC regulated brokers side-by-side on raw EUR/USD spreads, XAU/USD pricing, commissions & execution speed.",
    keywords: `${BASE_KEYWORDS}, regulated forex brokers, raw ECN spread comparison`,
  },
  "/calculators": {
    title: "10 Forex Calculators  -  Position Size, Pip Value, Margin & Prop Risk | IFXTrades",
    description:
      "Calculate exact lot sizes for XAUUSD, EURUSD, GBPUSD, USDJPY & BTCUSD with live rates, Kelly criterion & prop-firm drawdown thresholds.",
    keywords: `${BASE_KEYWORDS}, forex lot size calculator, XAUUSD position size calculator, pip calculator`,
  },
  "/auditor": {
    title: "Free Prop-Firm Strategy Risk Auditor | MQL5, Python & Pine | IFXTrades",
    description:
      "Audit trading bot source code for <4.5% max drawdown survival, news slippage vulnerability & spread sensitivity.",
    keywords: `${BASE_KEYWORDS}, strategy risk auditor, prop firm EA validator`,
  },
  "/algorithms": {
    title: "Bespoke Trading Algorithm Engineering | MQL4, MQL5, Python & Pine | IFXTrades",
    description:
      "Commission white-box custom MT4/MT5 Expert Advisors, PineScript indicators, and Python systems with full source handover.",
    keywords: `${BASE_KEYWORDS}, bespoke algo development, MQL5 programming`,
  },
  "/community": {
    title: "IFXTrades Trader Community, Forum & WhatsApp/Telegram Desks",
    description:
      "Join active FX & Gold systematic traders across moderated community threads, official WhatsApp desk & Telegram channels.",
    keywords: `${BASE_KEYWORDS}, forex trading community, telegram trading desk`,
  },
  "/pricing": {
    title: "Transparent Pricing  -  Tradebook Pro ($10/mo) & Custom Algos | IFXTrades",
    description:
      "Compare Free Tradebook Starter, $10/30-day Tradebook Pro Pass, and milestone-based Custom Algo Engineering.",
    keywords: `${BASE_KEYWORDS}, tradebook pro pricing, custom algo quote`,
  },
  "/solutions": {
    title: "Institutional Solutions | Bespoke Algorithmic Engineering | IFXTrades",
    description: "Custom algorithmic development, systematic software engineering, and B2B broker growth infrastructure.",
    keywords: `${BASE_KEYWORDS}, custom algorithmic trading bot, MT5 expert advisor development`,
  },
  "/solutions/bridge": {
    title: "MT4/MT5 Custom Algo Engineering & Bridge Integration | IFXTrades",
    description: "Custom MQL4/MQL5 and Python execution systems built to client specifications with automated drawdown and slippage guardrails.",
    keywords: "IFXTrades, MT4 MT5 custom coding, MQL5 engineering, execution diagnostics, custom algorithm development",
  },
  "/solutions/custom": {
    title: "Custom Strategy Engineering | IFXTrades",
    description: "Submit custom systematic execution specifications to the IFXTrades Quantitative Engineering Desk.",
    keywords: `${BASE_KEYWORDS}, custom strategy engineering, custom trading software`,
  },
  "/academy": {
    title: "Free Track 01 Trading Manual & Research Academy | IFXTrades",
    description:
      "Structured 6-lesson zero-to-mastery forex and gold trading curriculum free forever, paired with quantitative research briefings.",
    keywords: `${BASE_KEYWORDS}, trading academy, learn forex free, algo trading course`,
  },
  "/research": {
    title: "Quantitative Market Research & Free Trading Manual | IFXTrades",
    description:
      "Explore IFXTrades quantitative research briefings and structured FX & Gold curriculum.",
    keywords: `${BASE_KEYWORDS}, quantitative forex research, XAUUSD study`,
  },
  "/webinars": {
    title: "Live Webinars | IFXTrades",
    description:
      "Register for IFXTrades webinars covering market structure, live analysis, algorithmic workflows, and trader education.",
    keywords: `${BASE_KEYWORDS}, trading webinars, live market analysis, forex webinar`,
  },
  "/blog": {
    title: "Market Insights | IFXTrades",
    description:
      "Read IFXTrades research on forex, gold, macro structure, and execution workflows from the institutional analysis desk.",
    keywords: `${BASE_KEYWORDS}, trading blog, forex market analysis, gold market insights, trading research`,
  },
  "/about": {
    title: "About IFXTrades | Institutional Trading DNA",
    description:
      "Learn how IFXTrades combines institutional market structure, trader education, and algorithmic systems into one execution-focused platform.",
    keywords: `${BASE_KEYWORDS}, about IFXTrades, institutional trading team, algorithmic trading firm`,
  },
  "/contact": {
    title: "Contact | IFXTrades",
    description:
      "Contact IFXTrades for support, partnership inquiries, algorithm licensing, or signal access questions.",
    keywords: `${BASE_KEYWORDS}, contact IFXTrades, trading support, algo licensing`,
  },
  "/hiring": {
    title: "Careers | IFXTrades",
    description:
      "Join the IFXTrades team. Explore careers in quantitative trading, development, market research, and operations.",
    keywords: `${BASE_KEYWORDS}, trading careers, fintech jobs, quantitative analyst`,
  },
  "/careers": {
    title: "Careers | IFXTrades",
    description:
      "Join the IFXTrades team. Explore careers in quantitative trading, development, market research, and operations.",
    keywords: `${BASE_KEYWORDS}, trading careers, fintech jobs, quantitative analyst`,
  },
  "/broker-talent": {
    title: "Broker Talent Sourcing & HR Services | IFXTrades",
    description:
      "Global outsourced recruitment, margin education, and system developer staffing for broker partners.",
    keywords: `${BASE_KEYWORDS}, broker talent sourcing, brokerage HR support, training programs`,
  },
  "/login": {
    title: "Client Access | IFXTrades",
    description:
      "Sign in to IFXTrades to access dashboards, trading products, and client workflows.",
    keywords: BASE_KEYWORDS,
    robots: "noindex,follow",
  },
  "/privacy": {
    title: "Privacy Policy | IFXTrades",
    description:
      "IFXTrades privacy policy covering data handling, cookies, and user rights.",
    keywords: BASE_KEYWORDS,
  },
  "/terms": {
    title: "Terms of Service | IFXTrades",
    description:
      "IFXTrades terms of service for platform usage, signal subscriptions, and algorithm licensing.",
    keywords: BASE_KEYWORDS,
  },
  "/risk": {
    title: "Risk Disclosure | IFXTrades",
    description:
      "IFXTrades risk disclosure for leveraged trading products including forex, CFDs, and algorithmic strategies.",
    keywords: BASE_KEYWORDS,
  },
  "/cookies": {
    title: "Cookie Policy | IFXTrades",
    description:
      "IFXTrades cookie policy and consent management.",
    keywords: BASE_KEYWORDS,
  },
};

import { organizationSchema, websiteSchema, siteNavigationSchema } from "./structuredData";

/**
 * Injects per-route meta tags into the HTML template for SSR.
 */
export function injectMetaTags(html: string, path: string): string {
  // Normalize path: strip query strings and trailing slashes
  const cleanPath = path.split("?")[0].replace(/\/$/, "") || "/";
  const meta = routeMetaMap[cleanPath];

  // Inject Base Structured JSON-LD Data for Enterprise SEO
  const jsonLd = [
    organizationSchema(),
    websiteSchema(),
    siteNavigationSchema()
  ];
  
  const scriptTag = `<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>`;
  if (!html.includes('application/ld+json')) {
    html = html.replace("</head>", `  ${scriptTag}\n  </head>`);
  }

  if (!meta) return html;

  // Replace <title>
  html = html.replace(
    /<title>[^<]*<\/title>/,
    `<title>${meta.title}</title>`
  );

  // Replace meta description
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${meta.description}" />`
  );

  // Replace meta keywords
  html = html.replace(
    /<meta\s+name="keywords"\s+content="[^"]*"\s*\/?>/,
    `<meta name="keywords" content="${meta.keywords}" />`
  );

  // Replace OG title
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${meta.title}" />`
  );

  // Replace OG description
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${meta.description}" />`
  );

  // Replace Twitter title
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${meta.title}" />`
  );

  // Replace Twitter description
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${meta.description}" />`
  );

  // Add robots meta if specified
  if (meta.robots) {
    const robotsTag = `<meta name="robots" content="${meta.robots}" />`;
    if (html.includes('name="robots"')) {
      html = html.replace(
        /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/,
        robotsTag
      );
    } else {
      html = html.replace("</head>", `    ${robotsTag}\n  </head>`);
    }
  }

  // Add canonical link
  const canonicalUrl = `https://www.ifxtrades.com${cleanPath === "/" ? "" : cleanPath}`;
  if (html.includes('rel="canonical"')) {
    html = html.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/,
      `<link rel="canonical" href="${canonicalUrl}" />`
    );
  } else {
    html = html.replace(
      "</head>",
      `    <link rel="canonical" href="${canonicalUrl}" />\n  </head>`
    );
  }

  return html;
}
