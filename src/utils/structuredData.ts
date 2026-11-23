/**
 * JSON-LD Structured Data Generators
 * Provides schema.org markup for SEO-rich search results.
 */

import { BRANDING } from "../constants/branding";

const SITE_URL = "https://ifxtrades.com";

export const organizationSchema = () => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://ifxtrades.com/#organization",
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
  "@id": "https://ifxtrades.com/#organization",
  name: "IFX Trades",
  url: "https://ifxtrades.com",
  logo: "https://ifxtrades.com/logo.png",
  description: "IFXTrades publishes trading education and market research alongside information about its technology products.",
  sameAs: [BRANDING.whatsappUrl]
});

export const websiteSchema = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://ifxtrades.com/#website",
  name: BRANDING.name,
  url: SITE_URL,
  publisher: {
    "@id": "https://ifxtrades.com/#organization"
  },
  potentialAction: {
    "@type": "SearchAction",
    target: `${SITE_URL}/search?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
});

export const siteNavigationSchema = () => ({
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SiteNavigationElement",
      "name": "Marketplace",
      "description": "Explore the products and services currently listed by IFXTrades.",
      "url": `${SITE_URL}/marketplace`
    },
    {
      "@type": "SiteNavigationElement",
      "name": "Research and insights",
      "description": "Read published research and market commentary from IFXTrades.",
      "url": `${SITE_URL}/blog`
    },
    {
      "@type": "SiteNavigationElement",
      "name": "Platform solutions",
      "description": "Review platform-related information, compatibility details and availability on the service page.",
      "url": `${SITE_URL}/solutions/bridge`
    },
    {
      "@type": "SiteNavigationElement",
      "name": "Contact IFXTrades",
      "description": "Contact IFXTrades with questions about products, services and availability.",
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
  educationalLevel: course.level,
  timeRequired: course.duration,
});

export const goldAlgoCourseSchema = () => ({
  "@context": "https://schema.org",
  "@type": "Course",
  name: "Gold Algo Masterclass",
  description: "Course information covering gold market analysis, systematic trading concepts and risk management.",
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
  const author = meta.author_name || article.author_name;
  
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
      "@type": "Person",
      "name": author,
      "jobTitle": "Quantitative Strategy Desk Analyst",
      "worksFor": {
        "@id": "https://ifxtrades.com/#organization"
      },
      "sameAs": [
        "https://www.linkedin.com/company/ifxtrades",
        `https://linkedin.com/in/${author.toLowerCase().replace(/\s+/g, "")}`
      ]
    },
    publisher: {
      "@type": "Organization",
      "@id": "https://ifxtrades.com/#organization",
      "name": BRANDING.name,
      "logo": {
        "@type": "ImageObject",
        "url": `${SITE_URL}/logo.png`
      }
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
  category: product.category,
  brand: {
    "@type": "Brand",
    name: BRANDING.name,
  },
  offers: product.price
    ? {
        "@type": "Offer",
        price: product.price,
        priceCurrency: "USD",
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
  offers: webinar.is_paid === false
    ? { "@type": "Offer", price: 0, priceCurrency: "USD" }
    : webinar.is_paid === true && typeof webinar.price === "number"
      ? { "@type": "Offer", price: webinar.price, priceCurrency: "USD" }
      : undefined,
});
