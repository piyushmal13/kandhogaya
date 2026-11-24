import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, ChartNoAxesCombined,
  GraduationCap, Layers3, Newspaper, ShieldCheck, Users
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { MarketSnapshot } from "../components/site/MarketSnapshot";

const PRODUCTS = [
  {
    number: "01",
    icon: ChartNoAxesCombined,
    title: "Market intelligence",
    description: "Follow available market quotes and understand their source, freshness and status.",
    detail: "Markets",
    to: "/intelligence"
  },
  {
    number: "02",
    icon: CalendarDays,
    title: "Economic calendar",
    description: "Track scheduled macro releases with currency, impact and timezone filters.",
    detail: "Events",
    to: "/calendar"
  },
  {
    number: "03",
    icon: BookOpen,
    title: "Trading journal",
    description: "Record decisions, review execution and build a consistent trading process.",
    detail: "Workflow",
    to: "/journal"
  },
  {
    number: "04",
    icon: ShieldCheck,
    title: "Strategy auditor",
    description: "Examine strategy assumptions and review risk before putting a plan to work.",
    detail: "Analysis",
    to: "/auditor"
  },
  {
    number: "05",
    icon: Newspaper,
    title: "Research",
    description: "Read market commentary and research with context and clear limitations.",
    detail: "Insights",
    to: "/research"
  },
  {
    number: "06",
    icon: GraduationCap,
    title: "Education",
    description: "Explore learning resources and scheduled education sessions.",
    detail: "Learning",
    to: "/academy"
  }
];

export const Home: React.FC = () => (
  <>
    <PageMeta
      title="Markets, trading tools and research"
      description="IFXTrades brings together market information, economic events, trading tools, research and education for active traders, with dedicated pathways for brokers and financial businesses."
      path="/"
      keywords={["IFXTrades", "market intelligence", "economic calendar", "trading journal", "trading tools", "market research"]}
    />

    <div className="ifx-home-page">
      <section className="ifx-home-hero">
        <div className="ifx-home-hero-inner">
          <div className="ifx-home-copy">
            <p className="ifx-eyebrow">Markets · Technology · Research</p>
            <h1>Make every market decision with <em>more context.</em></h1>
            <p className="ifx-home-lede">
              IFXTrades brings market information, practical trading tools, research and education
              into one considered experience for active traders. Brokers and financial businesses
              have a separate route to explore technology and partnerships.
            </p>
            <div className="ifx-home-actions">
              <Link to="/journal" className="ifx-button-primary">Explore trader tools <ArrowRight size={16} /></Link>
              <Link to="/solutions" className="ifx-button-secondary">For brokers and businesses <ArrowUpRight size={15} /></Link>
            </div>
            <div className="ifx-home-principles">
              <span><ShieldCheck size={15} /> Source-aware market information</span>
              <span><Layers3 size={15} /> Connected trading workflows</span>
              <span><Users size={15} /> Separate business enquiries</span>
            </div>
          </div>

          <div className="ifx-home-market">
            <MarketSnapshot />
          </div>
        </div>
        <div className="ifx-home-bottomline">
          <span>IFXTrades</span>
          <span>Tools for preparation, market awareness and review</span>
          <span>Retail traders first · Business services alongside</span>
        </div>
      </section>

      <section className="ifx-section ifx-products-section">
        <div className="ifx-section-heading">
          <div>
            <p className="ifx-eyebrow">The trader workspace</p>
            <h2>Useful tools, clearly organised.</h2>
          </div>
          <p>Start with the task in front of you. Each product has its own focused workspace rather than another generic dashboard.</p>
        </div>
        <div className="ifx-product-grid">
          {PRODUCTS.map((product) => {
            const Icon = product.icon;
            return (
              <Link to={product.to} className="ifx-product-card" key={product.to}>
                <div className="ifx-product-card-top">
                  <span>{product.number}</span>
                  <Icon size={19} />
                </div>
                <p className="ifx-product-detail">{product.detail}</p>
                <h3>{product.title}</h3>
                <p className="ifx-product-description">{product.description}</p>
                <span className="ifx-product-link">Explore <ArrowUpRight size={14} /></span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="ifx-workflow-section">
        <div className="ifx-section ifx-workflow-inner">
          <div className="ifx-workflow-intro">
            <p className="ifx-eyebrow">A considered workflow</p>
            <h2>Before, during and after a trade.</h2>
            <p>Trading tools work best when each has a clear job. IFXTrades brings the preparation, market context and review process together without presenting indicative information as a live result.</p>
          </div>
          <div className="ifx-workflow-steps">
            <article>
              <span>01 / Prepare</span>
              <h3>Plan the approach</h3>
              <p>Use strategy review and risk tools to examine assumptions before taking a position.</p>
              <Link to="/auditor">Strategy auditor <ArrowUpRight size={13} /></Link>
            </article>
            <article>
              <span>02 / Understand</span>
              <h3>Follow the context</h3>
              <p>Review available quotes and scheduled events with their data status clearly identified.</p>
              <Link to="/calendar">Economic calendar <ArrowUpRight size={13} /></Link>
            </article>
            <article>
              <span>03 / Review</span>
              <h3>Learn from execution</h3>
              <p>Keep a structured record of decisions and review the process over time.</p>
              <Link to="/journal">Trading journal <ArrowUpRight size={13} /></Link>
            </article>
          </div>
        </div>
      </section>

      <section className="ifx-section ifx-business-section">
        <div className="ifx-business-panel">
          <div>
            <p className="ifx-eyebrow">For brokers and financial businesses</p>
            <h2>A separate conversation for your business.</h2>
            <p>Explore technology, platform and partnership discussions through a dedicated business pathway. Scope and availability are discussed directly rather than implied through generic promises.</p>
          </div>
          <div className="ifx-business-links">
            <Link to="/solutions">Business solutions <ArrowUpRight size={15} /></Link>
            <Link to="/brokers">Broker enquiries <ArrowUpRight size={15} /></Link>
            <Link to="/partners">Partnerships <ArrowUpRight size={15} /></Link>
          </div>
        </div>
      </section>

      <section className="ifx-section ifx-home-research">
        <div>
          <p className="ifx-eyebrow">Research and learning</p>
          <h2>Understand the forces behind the market.</h2>
          <p>Move beyond a price screen with dated commentary, scheduled events and educational material. Research content should show its publication date and source context.</p>
        </div>
        <div className="ifx-home-research-links">
          <Link to="/research"><Newspaper size={18} /> Research desk <ArrowUpRight size={14} /></Link>
          <Link to="/academy"><GraduationCap size={18} /> Academy <ArrowUpRight size={14} /></Link>
          <Link to="/platforms"><Layers3 size={18} /> Platforms <ArrowUpRight size={14} /></Link>
        </div>
      </section>
    </div>
  </>
);

export default Home;
