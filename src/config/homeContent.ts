/**
 * Public homepage content defaults.
 *
 * This config intentionally contains no sample quotes, performance statistics,
 * testimonials, or implied live signals. Live market information is fetched
 * through the source-verified server adapter.
 */
export const homeContent = {
  hero: {
    badge: "IFXTrades",
    titleLine1: "Market research",
    titleLine2: "and trading",
    titleHighlight: "resources",
    description: "Market information, research, education and trading workflow resources. Product scope and availability are stated clearly.",
    primaryCta: { text: "Explore Research", link: "/research" },
    secondaryCta: { text: "View Platform Resources", link: "/platforms" }
  },
  stats: [],
  terminal: {
    title: "Market information and research",
    description: "Explore market information and product resources, with source and availability details shown where supplied.",
    activeSignals: []
  },
  videoSection: {
    badge: "Learning resources",
    title: "Understanding trading strategies",
    description: "Educational material about strategy design, testing assumptions and trading risk.",
    videoUrl: "",
    posterUrl: "",
    videoTitle: "Trading education",
    videoDuration: ""
  },
  reviews: []
};
