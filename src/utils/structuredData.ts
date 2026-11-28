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
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: BRANDING.description,
  contactPoint: {
    "@type": "ContactPoint",
    email: BRANDING.supportEmail,
    contactType: "customer support",
    availableLanguage: "English",
  },
  sameAs: [BRANDING.whatsappUrl],
});

export const educationalOrganizationSchema = () => ({
  "@context": "https://schema.org",
  "@type": "EducationalOrganization",
  "@id": "https://www.ifxtrades.com/#organization",
  name: "IFXTrades",
  url: SITE_URL,
  logo: `${SITE_URL}/logo.png`,
  description: "Quantitative trading infrastructure, Tradebook Pro analytics, Micro News research, and custom MQL5 engineering platform.",
  sameAs: [BRANDING.whatsappUrl],
});

export const websiteSchema = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://www.ifxtrades.com/#website",
  name: BRANDING.name,
  url: SITE_URL,
  publisher: {
    "@id": "https://www.ifxtrades.com/#organization",
  },
});

export const siteNavigationSchema = () => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SiteNavigationElement",
      "name": "Algorithm Marketplace",
      "description": "Explore institutional-grade MT5 trading systems and quantitative expert advisors (EAs).",
      "url": `${SITE_URL}/marketplace`
    },
    {
      "@type": "SiteNavigationElement",
      "name": "Institutional Research",
      "description": "Read deep-dive forex research, gold market structures, and systematic trading briefings.",
      "url": `${SITE_URL}/blog`
    },
    {
      "@type": "SiteNavigationElement",
      "name": "Custom Algorithm Engineering",
      "description": "Commission bespoke client-specified MT4/MT5 and Python execution algorithms with transparent test criteria.",
      "url": `${SITE_URL}/algorithms`
    },
    {
      "@type": "SiteNavigationElement",
      "name": "Contact Support Portal",
      "description": "Establish direct channels with quantitative analysts and licensing representatives.",
      "url": `${SITE_URL}/contact`
    }
  ]
});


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
    name: "IFX Trades",
    url: "https://ifxtrades.com"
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
    image: meta.cover_image || meta.image || article.image_url || article.featured_image || `${SITE_URL}/logo.png`,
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
  url: `${SITE_URL}/marketplace`,
  category: product.category || "Trading Algorithm",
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
    ? { "@type": "Person", name: webinar.speaker_name }
    : undefined,
  offers: {
    "@type": "Offer",
    price: webinar.is_paid ? webinar.price : 0,
    priceCurrency: "USD",
    availability: "https://schema.org/InStock",
  },
});

export const newsArticleSchema = (item: {
  id: string;
  headline: string;
  summary: string;
  imageUrl: string;
  publishedAt: string;
  category?: string;
}) => ({
  "@context": "https://schema.org",
  "@type": "NewsArticle",
  mainEntityOfPage: {
    "@type": "WebPage",
    "@id": `${SITE_URL}/intelligence/${encodeURIComponent(item.id)}`,
  },
  headline: item.headline,
  description: item.summary.slice(0, 200),
  image: [item.imageUrl.startsWith("http") ? item.imageUrl : `${SITE_URL}${item.imageUrl}`],
  datePublished: item.publishedAt,
  dateModified: item.publishedAt,
  articleSection: item.category || "Forex & Gold Markets",
  author: {
    "@type": "Organization",
    name: "IFXTrades Market Desk",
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
