export const homeContent = {
  hero: {
    badge: "IFX Trading Technology",
    titleLine1: "The Quantitative",
    titleLine2: "Architecture for",
    titleHighlight: "Elite Capital",
    description: "Institutional-grade macro research, bespoke white-box strategy engineering, and structured execution analytics built for disciplined traders.",
    primaryCta: { text: "Open Intelligence Feed", link: "/intelligence" },
    secondaryCta: { text: "Explore White-Box Algos", link: "/algorithms" }
  },
  stats: [
    { label: "Execution Architecture", value: "Zero-Custody" },
    { label: "Research Track Record", value: "Est. 2018" },
    { label: "Active Community", value: "12,000+" },
    { label: "Risk Coverage", value: "Multi-Asset" }
  ],
  terminal: {
    title: "Institutional Precision",
    description: "Built for transparent rule verification, session risk tracking, and custom execution engineering.",
    activeSignals: [
      { pair: "XAUUSD", type: "BUY", entry: "2650.45", tp: "2665.00", sl: "2640.00", time: "2m ago", profit: "London Open" },
      { pair: "EURUSD", type: "SELL", entry: "1.0845", tp: "1.0790", sl: "1.0880", time: "15m ago", profit: "NY Session" }
    ]
  },
  videoSection: {
    badge: "Engineering Architecture",
    title: "How Deterministic Execution Works",
    description: "Walk through our white-box specification flow, spread stress-testing, and prop-firm drawdown checks.",
    videoUrl: "https://www.w3schools.com/html/mov_bbb.mp4",
    posterUrl: "https://picsum.photos/seed/tradingchart/1920/1080",
    videoTitle: "The Quantitative Edge",
    videoDuration: "04:28 / 12:15"
  },
  reviews: [
    { 
      name: "Michael T.", 
      role: "Prop Account Operator", 
      text: "Completed my $100k evaluation in 12 trading days after implementing the hard daily drawdown guardrail in MQL5.", 
      rating: 5 
    },
    { 
      name: "Sarah L.", 
      role: "FX Swing Trader", 
      text: "Having custom code audited for spread spikes and high-impact macro release pauses saved my account during CPI week.", 
      rating: 5 
    },
    { 
      name: "David K.", 
      role: "Quantitative Analyst", 
      text: "Clean source handover and transparent execution rules make it straightforward to inspect and maintain every module.", 
      rating: 5 
    }
  ]
};
