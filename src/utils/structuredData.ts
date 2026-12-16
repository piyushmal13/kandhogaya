/**
 * JSON-LD Structured Data Generators
 * Provides schema.org markup for SEO-rich search results.
 */

import { BRANDING } from "../constants/branding";

const SITE_URL = "https://www.ifxtrades.com";

export const organizationSchema = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://www.ifxtrades.com/#organization",
  name: BRANDING.name,
  legalName: "IFXTrades",
  alternateName: ["IFX Trades", "IFX", "IFX Tradebook", "ifxtrades.com"],
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  image: "https://images.unsplash.com/photo-1624365169364-0640dd10e180?auto=format&fm=jpg&fit=crop&w=1200&q=85",
  foundingDate: "2018",
  description: BRANDING.description,
  knowsAbout: [
    "Forex Market Intelligence",
    "XAUUSD Liquidity Analysis",
    "MT5 Tradebook & Execution Analytics",
    "MQL5 Quantitative Engineering",
    "Prop Firm Drawdown Risk Management",
  ],
  contactPoint: {
    "@type": "ContactPoint",
    email: BRANDING.supportEmail,
    contactType: "customer support",
    availableLanguage: "English",
  },
  sameAs: [BRANDING.linkedInCompanyUrl, BRANDING.telegramChannelUrl, BRANDING.whatsappCommunityUrl].filter((u) => /^https?:\/\//i.test(u)),
});

export const educationalOrganizationSchema = () => ({
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  "@id": "https://www.ifxtrades.com/#organization",
  name: "IFXTrades",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: "Institutional trading intelligence, Tradebook Pro analytics, macro research briefings, and white-box algorithmic engineering platform.",
  sameAs: [BRANDING.linkedInCompanyUrl, BRANDING.telegramChannelUrl].filter((u) => /^https?:\/\//i.test(u)),
});

export const websiteSchema = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://www.ifxtrades.com/#website",
  name: BRANDING.name,
  alternateName: ["IFX", "IFX Trades"],
  url: SITE_URL,
  publisher: {
    "@id": "https://www.ifxtrades.com/#organization",
  },
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
});

export const siteNavigationSchema = () => ({
  "@context": "https://schema.org",
  "@type": "ItemList",
  "@id": `${SITE_URL}/#sitelinks`,
  name: "IFXTrades Core Platforms & Tools",
  itemListElement: [
    {
      "@type": "SiteNavigationElement",
      position: 1,
      name: "Tradebook Pro",
      description: "Automated MT5 execution journal, MAE/MFE forensics, AI execution debriefs, and pre-news risk guardrails.",
      url: `${SITE_URL}/journal`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 2,
      name: "Market Intelligence",
      description: "Live FX, Gold (XAUUSD), Crypto & central bank macro analysis with scenario levels and FAQ briefs.",
      url: `${SITE_URL}/intelligence`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 3,
      name: "Trading Academy",
      description: "Structured lesson-by-lesson quantitative FX & Gold curriculum free on Track 01.",
      url: `${SITE_URL}/academy`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 4,
      name: "Forex Calculators",
      description: "Live FX, Gold, Indices & Crypto Perpetuals position size, pip value, margin, and liquidation calculators.",
      url: `${SITE_URL}/calculators`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 5,
      name: "Economic Calendar",
      description: "Live CPI, FOMC, NFP, ECB, and BoJ high-impact release schedule with real-time countdowns.",
      url: `${SITE_URL}/calendar`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 6,
      name: "Live Webinars",
      description: "Weekly institutional briefings covering central bank policy shifts and systematic execution workshops.",
      url: `${SITE_URL}/webinars`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 7,
      name: "Research & Desk Blog",
      description: "Long-form institutional research reports covering liquidity regimes, drawdown math, and MT5 execution architecture.",
      url: `${SITE_URL}/blog`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 8,
      name: "Strategy Risk Auditor",
      description: "Free MQL4, MQL5, Python, and PineScript risk auditing for prop-firm drawdown compliance.",
      url: `${SITE_URL}/auditor`,
    },
    {
      "@type": "SiteNavigationElement",
      position: 9,
      name: "Custom Algo Engineering",
      description: "Bespoke client-specified MQL4, MQL5, Python, PineScript, and cTrader software engineering.",
      url: `${SITE_URL}/algorithms`,
    },
  ],
});

export const newsArticleSchema = (article: {
  id?: string;
  headline: string;
  description?: string;
  summary?: string;
  url?: string;
  imageUrl?: string;
  publishedAt: string;
  modifiedAt?: string;
  section?: string;
  category?: string;
}) => {
  const canonicalUrl =
    article.url ||
    (article.id ? `${SITE_URL}/intelligence/${encodeURIComponent(article.id)}` : `${SITE_URL}/intelligence`);
  const desc = (article.description || article.summary || article.headline).slice(0, 200);
  const rawImg = article.imageUrl || "https://images.unsplash.com/photo-1624365169364-0640dd10e180?auto=format&fm=jpg&fit=crop&w=1200&q=85";
  const img = rawImg.startsWith("http") ? rawImg : `${SITE_URL}${rawImg}`;

  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.headline.slice(0, 110),
    description: desc,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
    image: [img],
    datePublished: article.publishedAt,
    dateModified: article.modifiedAt || article.publishedAt,
    articleSection: article.section || article.category || "Forex & Macro Intelligence",
    author: {
      "@type": "Organization",
      name: "IFXTrades Quantitative Research Desk",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      "@id": "https://www.ifxtrades.com/#organization",
      name: BRANDING.name,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/logo.png`,
      },
    },
  };
};


export const breadcrumbSchema = (
  items: Array<{ name: string; path: string }>
) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: `${SITE_URL}${item.path}`,
  })),
});

export const courseSchema = (course: {
  title: string;
  description?: string;
  id: string;
  level?: string;
  duration?: string;
}) => ({
  "@context": "https://schema.org",
  "@type": "Course",
  name: course.title,
  description: course.description,
  url: `${SITE_URL}/academy/${course.id}`,
  provider: {
    "@type": "Organization",
    name: BRANDING.name,
    url: SITE_URL,
  },
  educationalLevel: course.level || "Beginner",
  timeRequired: course.duration || "Self-paced",
});

export const goldAlgoCourseSchema = () => ({
  "@context": "https://schema.org",
  "@type": "Course",
  name: "Gold Algo Masterclass",
  description: "Master institutional algorithmic trading for Gold. Advanced quantitative analysis, risk management, and Python-based execution infrastructure.",
  provider: {
    "@type": "EducationalOrganization",
    name: "IFXTrades",
    url: SITE_URL
  },
  educationalLevel: "Advanced",
  hasCourseInstance: {
    "@type": "CourseInstance",
    courseMode: "Online",
    location: {
      "@type": "VirtualLocation"
    }
  }
});

export const articleSchema = (article: {
  title: string;
  content: string;
  slug: string;
  published_at?: string;
  created_at?: string;
  author_name?: string;
  image_url?: string;
  featured_image?: string;
  metadata?: any;
}) => {
  const meta = article.metadata || {};
  const author = meta.author_name || article.author_name || BRANDING.name;
  
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: meta.bold_headline || article.content?.substring(0, 160),
    url: `${SITE_URL}/blog/${article.slug}`,
    image: meta.cover_image || meta.image || article.image_url || article.featured_image || "https://images.unsplash.com/photo-1624365169364-0640dd10e180?auto=format&fm=jpg&fit=crop&w=1200&q=85",
    datePublished: article.published_at || article.created_at,
    dateModified: article.published_at || article.created_at,
    author: {
      "@type": "Organization",
      "name": "IFXTrades Market Desk",
      "url": SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      "@id": "https://www.ifxtrades.com/#organization",
      "name": BRANDING.name,
      "logo": {
        "@type": "ImageObject",
        "url": `${SITE_URL}/logo.png`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}/blog/${article.slug}`
    }
  };
};

export const productSchema = (product: {
  name: string;
  description: string;
  id: string;
  price?: number;
  category?: string;
}) => ({
  "@context": "https://schema.org",
  "@type": "Product",
  name: product.name,
  description: product.description,
  url: `${SITE_URL}/journal`,
  category: product.category || "Quantitative Trading Software",
  brand: {
    "@type": "Brand",
    name: BRANDING.name,
  },
  offers: product.price
    ? {
        "@type": "Offer",
        price: product.price,
        priceCurrency: "USD",
        availability: "https://schema.org/InStock",
      }
    : undefined,
});

export const faqSchema = (
  faqs: Array<{ question: string; answer: string }>
) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: faq.answer,
    },
  })),
});

export const eventSchema = (webinar: {
  title: string;
  description?: string;
  id: string;
  date_time: string;
  speaker_name?: string;
  is_paid?: boolean;
  price?: number;
}) => ({
  "@context": "https://schema.org",
  "@type": "EducationEvent",
  name: webinar.title,
  description: webinar.description || "",
  url: `${SITE_URL}/webinars/${webinar.id}`,
  startDate: webinar.date_time,
  eventAttendanceMode: "https://schema.org/OnlineEventAttendanceMode",
  eventStatus: "https://schema.org/EventScheduled",
  location: {
    "@type": "VirtualLocation",
    url: `${SITE_URL}/webinars/${webinar.id}`,
  },
  organizer: {
    "@type": "Organization",
    name: BRANDING.name,
    url: SITE_URL,
  },
  performer: webinar.speaker_name
    ? { "@type": "Organization", name: webinar.speaker_name }
    : { "@type": "Organization", name: "IFXTrades Quantitative Research Desk" },
  offers: {
    "@type": "Offer",
    price: webinar.is_paid ? webinar.price : 0,
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
  },
});

export const softwareApplicationSchema = (app: {
  name: string;
  description: string;
  path: string;
  price?: number;
}) => ({
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: app.name,
  description: app.description,
  url: `${SITE_URL}${app.path}`,
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web, iOS, Android, MetaTrader 5",
  offers: {
    "@type": "Offer",
    price: app.price ?? 0,
    priceCurrency: "USD",
  },
});

export const tradebookVideoSchema = () => ({
  "@context": "https://schema.org",
  "@type": "VideoObject",
  name: "IFXTrades Tradebook Pro — Complete Platform Walkthrough",
  description:
    "Product walkthrough of IFX Tradebook Pro: read-only MT4/MT5 Investor Bridge & Gateway EA sync, sample cockpit equity & drawdown analytics, pre-trade lot risk calculator, and 30 AI execution debriefs.",
  thumbnailUrl: [`${SITE_URL}/videos/tradebook-explainer-poster.webp`],
  contentUrl: `${SITE_URL}/videos/tradebook-explainer.mp4`,
  embedUrl: `${SITE_URL}/journal`,
  uploadDate: "2026-12-16T00:00:00Z",
  duration: "PT33S",
  publisher: {
    "@id": `${SITE_URL}/#organization`,
  },
});

export const academyVideoSchema = () => ({
  "@context": "https://schema.org",
  "@type": "VideoObject",
  name: "IFXTrades Quantitative Trading Academy — Live Curriculum Walkthrough",
  description:
    "Tour inside IFXTrades' 5 structured cohort-ready tracks: Free Track 01 manual, quantitative sizing formulas, interactive quizzes, study streaks, and Tradebook execution labs.",
  thumbnailUrl: [`${SITE_URL}/videos/academy-explainer-poster.webp`],
  contentUrl: `${SITE_URL}/videos/academy-explainer.mp4`,
  embedUrl: `${SITE_URL}/academy`,
  uploadDate: "2026-12-16T00:00:00Z",
  duration: "PT33S",
  publisher: {
    "@id": `${SITE_URL}/#organization`,
  },
});
