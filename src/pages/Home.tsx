import React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  ChartNoAxesCombined,
  Compass,
  FileText,
  Layers3,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { websiteSchema } from "../utils/structuredData";
import { WebinarHub } from "../components/events/WebinarHub";

const pathways = [
  {
    number: "01",
    title: "For traders",
    description:
      "Bring market context, research and practical trading workflows into one connected workspace.",
    links: [
      { label: "Trading journal", to: "/journal" },
      { label: "Strategy auditor", to: "/auditor" },
      { label: "Economic calendar", to: "/calendar" },
    ],
    icon: ChartNoAxesCombined,
  },
  {
    number: "02",
    title: "For brokers & financial firms",
    description:
      "Explore business-facing technology, liquidity discussions and partnership pathways with IFXTrades.",
    links: [
      { label: "Business solutions", to: "/solutions" },
      { label: "Broker enquiries", to: "/brokers" },
      { label: "Partner network", to: "/partners" },
    ],
    icon: Building2,
  },
];

const products = [
  {
    number: "01",
    title: "Markets & intelligence",
    description:
      "Market information, economic events and research context in one place.",
    to: "/intelligence",
    label: "Explore markets",
    icon: Compass,
  },
  {
    number: "02",
    title: "Trading platforms",
    description:
      "Platform resources and guidance for connected trading workflows.",
    to: "/platforms",
    label: "Explore platforms",
    icon: Layers3,
  },
  {
    number: "03",
    title: "Strategy & risk tools",
    description:
      "Review strategy logic and understand the risks in a trading approach.",
    to: "/auditor",
    label: "Explore the auditor",
    icon: ChartNoAxesCombined,
  },
  {
    number: "04",
    title: "Trader workspace",
    description:
      "Organise trading decisions and keep a structured journal of activity.",
    to: "/journal",
    label: "Open the workspace",
    icon: FileText,
  },
  {
    number: "05",
    title: "Research & insights",
    description:
      "Read dated market commentary with sources, context and stated limitations.",
    to: "/research",
    label: "Read research",
    icon: Compass,
  },
  {
    number: "06",
    title: "Education & events",
    description:
      "Explore learning resources, courses and scheduled sessions.",
    to: "/academy",
    label: "Explore education",
    icon: BookOpen,
  },
];

export const Home: React.FC = () => (
  <>
    <PageMeta
      title="IFXTrades — Markets, trading technology & research"
      description="Explore IFXTrades market intelligence, trading tools, research, education and technology pathways for traders, brokers and financial businesses."
      path="/"
      keywords={[
        "IFXTrades",
        "market intelligence",
        "trading technology",
        "trading tools",
        "broker technology",
        "market research",
      ]}
      structuredData={[websiteSchema()]}
    />

    <div className="ifx-editorial ifx-broker-home min-h-screen">
      <section className="ifx-broker-hero relative overflow-hidden">
        <div className="ifx-broker-hero-grid" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-16 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-12 lg:gap-10 lg:pb-24 lg:pt-24">
          <div className="relative z-10 lg:col-span-7">
            <div className="ifx-broker-eyebrow mb-7">
              <span className="ifx-broker-eyebrow-mark" aria-hidden="true" />
              FINANCIAL TECHNOLOGY · MARKET RESEARCH · BUSINESS SOLUTIONS
            </div>
            <h1 className="ifx-broker-title max-w-4xl text-5xl leading-[.98] sm:text-6xl lg:text-[5.25rem]">
              A clearer view of the markets. <em>A more considered way to trade.</em>
            </h1>
            <p className="mt-7 max-w-2xl text-base leading-8 text-white/70 sm:text-lg">
              Start with market quotes with visible source and freshness, scheduled economic releases, research and practical trading tools. IFXTrades brings market context and structured workflows together for active retail traders, with separate technology pathways for brokers and financial firms.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/journal" className="ifx-broker-button-primary">
                Open your trading journal <ArrowRight size={15} />
              </Link>
              <Link to="/solutions" className="ifx-broker-button-secondary">
                For brokers & financial firms <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="mt-12 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/15 pt-5 text-[10px] font-semibold uppercase tracking-[.16em] text-white/50">
              <span>For active traders</span>
              <span>For brokers & partners</span>
              <span>For financial businesses</span>
            </div>
          </div>

          <div className="relative z-10 lg:col-span-5">
            <div className="ifx-broker-suite">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4 sm:px-6">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[.2em] text-[#d7aa88]">
                    The IFXTrades ecosystem
                  </p>
                  <p className="mt-1 text-sm font-semibold text-white">
                    One connected market workspace
                  </p>
                </div>
                <span className="ifx-broker-suite-index">IFX / 01</span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-white/10">
                {[
                  { label: "Market intelligence", note: "Context & events", to: "/intelligence", mark: "M" },
                  { label: "Trading platforms", note: "Tools & workflows", to: "/platforms", mark: "T" },
                  { label: "Strategy & risk", note: "Review & analysis", to: "/auditor", mark: "R" },
                  { label: "Research & learning", note: "Ideas & education", to: "/research", mark: "E" },
                ].map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className="ifx-broker-suite-item group"
                  >
                    <span className="ifx-broker-suite-mark">{item.mark}</span>
                    <span className="mt-7 block text-sm font-semibold text-white">
                      {item.label}
                    </span>
                    <span className="mt-1 block text-xs text-white/45">
                      {item.note}
                    </span>
                    <ArrowUpRight
                      size={15}
                      className="mt-5 text-[#d7aa88] transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
                    />
                  </Link>
                ))}
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6">
                <span className="text-[9px] font-semibold uppercase tracking-[.16em] text-white/45">
                  Explore the product suite
                </span>
                <Link
                  to="/platforms"
                  className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#e0b99d] hover:text-white"
                >
                  View platforms <ArrowRight size={13} />
                </Link>
              </div>
            </div>
            <p className="mt-3 text-right text-[9px] uppercase tracking-[.14em] text-white/35">
              Product navigation preview · Not a live trading screen
            </p>
          </div>
        </div>
      </section>

      <section className="ifx-broker-ribbon" aria-label="IFXTrades service areas">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-5 sm:px-8">
          <span>Market intelligence</span>
          <span>Trading technology</span>
          <span>Research & education</span>
          <span>Broker solutions</span>
          <span>Partner services</span>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="mb-10 grid gap-6 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="ifx-kicker">Choose your experience</p>
            <h2 className="ifx-display mt-4 max-w-3xl text-5xl leading-[.98] sm:text-6xl">
              Different objectives. One considered standard.
            </h2>
          </div>
          <p className="max-w-xl text-sm leading-7 text-[#697076] md:col-span-5 md:justify-self-end">
            Start with the pathway that reflects your role. Each route leads to
            the relevant IFXTrades tools, information and enquiry process.
          </p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {pathways.map((pathway) => {
            const Icon = pathway.icon;
            return (
              <article
                key={pathway.number}
                className="ifx-broker-pathway flex min-h-[330px] flex-col p-7 sm:p-9"
              >
                <div className="flex items-center justify-between">
                  <span className="ifx-kicker">{pathway.number} / Audience</span>
                  <Icon size={23} strokeWidth={1.4} className="text-[#895638]" />
                </div>
                <h3 className="ifx-display mt-12 text-4xl sm:text-5xl">
                  {pathway.title}
                </h3>
                <p className="mt-4 max-w-lg text-sm leading-7 text-[#697076]">
                  {pathway.description}
                </p>
                <div className="mt-auto flex flex-wrap gap-x-6 gap-y-3 border-t border-[var(--ifx-editorial-line)] pt-6">
                  {pathway.links.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      className="ifx-link inline-flex items-center gap-2"
                    >
                      {item.label} <ArrowRight size={13} />
                    </Link>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-8 lg:pb-28">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="ifx-kicker">The IFXTrades product suite</p>
            <h2 className="ifx-display mt-4 max-w-3xl text-5xl leading-[.98] sm:text-6xl">
              The tools behind a more informed trading day.
            </h2>
          </div>
          <p className="text-sm leading-7 text-[#697076] lg:col-span-5">
            Move from market context to planning, analysis and learning. Explore
            each area to understand its features and availability.
          </p>
        </div>
        <div className="ifx-broker-product-grid mt-10">
          {products.map((product) => {
            const Icon = product.icon;
            return (
              <Link
                key={product.to}
                to={product.to}
                className="ifx-broker-product group"
              >
                <div className="flex items-center justify-between">
                  <span className="ifx-broker-product-number">{product.number}</span>
                  <Icon size={20} strokeWidth={1.5} className="text-[#895638]" />
                </div>
                <h3 className="mt-8 text-xl font-semibold tracking-tight text-[#171a1d]">
                  {product.title}
                </h3>
                <p className="mt-3 min-h-[4.5rem] text-sm leading-7 text-[#697076]">
                  {product.description}
                </p>
                <span className="mt-6 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#77472e]">
                  {product.label}
                  <ArrowRight
                    size={13}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="ifx-broker-institutional">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="ifx-kicker !text-[#d7aa88]">Business & institutional</p>
              <h2 className="ifx-display mt-5 text-5xl leading-[.98] text-white sm:text-6xl">
                Built for conversations beyond the trading screen.
              </h2>
              <p className="mt-6 max-w-md text-sm leading-7 text-white/60">
                Explore business solutions, broker technology discussions and partner pathways. Every potential engagement is assessed for scope, feasibility, third-party dependencies and availability.
              </p>
              <Link to="/solutions" className="ifx-broker-button-light mt-8">
                Explore business solutions <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              {[
                {
                  title: "Broker & connectivity enquiries",
                  description: "Discuss platform, market-data, routing and reporting requirements. Any connection depends on feasibility and third-party access.",
                  to: "/brokers",
                },
                {
                  title: "Business technology scope",
                  description: "Explore workflow, platform and implementation requirements through a documented discovery process.",
                  to: "/solutions",
                },
                {
                  title: "Partner programmes",
                  description: "Discuss potential education, content, technology and business collaborations.",
                  to: "/partners",
                },
                {
                  title: "Company enquiries",
                  description: "Share a business requirement and find the appropriate contact pathway.",
                  to: "/contact",
                },
              ].map((item, index) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="ifx-broker-institutional-card group"
                >
                  <span className="text-[10px] font-bold tracking-[.18em] text-[#d7aa88]">
                    0{index + 1} / BUSINESS
                  </span>
                  <h3 className="mt-8 text-lg font-semibold text-white">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-white/55">
                    {item.description}
                  </p>
                  <ArrowUpRight
                    size={16}
                    className="mt-6 text-[#d7aa88] transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="ifx-kicker">Research, ideas & learning</p>
            <h2 className="ifx-display mt-4 max-w-3xl text-5xl leading-[.98] sm:text-6xl">
              Keep learning. Keep asking better questions.
            </h2>
          </div>
          <p className="text-sm leading-7 text-[#697076] lg:col-span-5">
            Explore research, educational material and scheduled sessions. Check
            each item for its publication date, source and availability.
          </p>
        </div>
        <div className="mt-10 border-y border-[var(--ifx-editorial-line)] py-8">
          <WebinarHub />
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/research" className="ifx-button-secondary">
            Browse the research library <ArrowRight size={14} />
          </Link>
          <Link to="/academy" className="ifx-button-primary">
            Visit the academy <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      <section className="ifx-broker-close">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-16 sm:px-8 md:flex-row md:items-center md:justify-between lg:py-20">
          <div>
            <p className="ifx-kicker">Start a conversation</p>
            <h2 className="ifx-display mt-3 max-w-3xl text-4xl sm:text-5xl">
              Find the right starting point with IFXTrades.
            </h2>
          </div>
          <Link to="/contact" className="ifx-broker-button-primary shrink-0">
            Contact IFXTrades <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  </>
);

export default Home;
