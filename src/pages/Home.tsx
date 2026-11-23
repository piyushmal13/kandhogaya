import React from "react";
import { ArrowDownRight, ArrowRight, BookOpen, Building2, ChartNoAxesCombined, Compass, FileText, Layers3 } from "lucide-react";
import { Link } from "react-router-dom";
import { PageMeta } from "../components/site/PageMeta";
import { websiteSchema } from "../utils/structuredData";
import { WebinarHub } from "../components/events/WebinarHub";

const pathways = [
  {
    number: "01",
    title: "For active traders",
    description: "Explore the trading tools, market context and learning resources available across the IFXTrades workspace.",
    links: [
      { label: "Trading journal", to: "/journal" },
      { label: "Strategy auditor", to: "/auditor" },
      { label: "Economic calendar", to: "/calendar" },
    ],
    icon: ChartNoAxesCombined,
  },
  {
    number: "02",
    title: "For institutions & partners",
    description: "Review the business-facing pathways for broker relationships, liquidity enquiries and platform solutions.",
    links: [
      { label: "Liquidity solutions", to: "/b2b/liquidity" },
      { label: "White-label solutions", to: "/b2b/white-label" },
      { label: "Partner network", to: "/partners" },
    ],
    icon: Building2,
  },
];

const destinations = [
  { title: "Markets & intelligence", detail: "Market context, research and economic events.", to: "/intelligence", label: "Explore intelligence", icon: Compass },
  { title: "Technology & platforms", detail: "Explore platform and algorithm-related sections.", to: "/platforms", label: "Explore technology", icon: Layers3 },
  { title: "Research & insights", detail: "Read market research and editorial analysis.", to: "/research", label: "Read research", icon: FileText },
  { title: "Education", detail: "Browse courses, academy content and sessions.", to: "/academy", label: "Explore education", icon: BookOpen },
];

export const Home: React.FC = () => (
  <>
    <PageMeta
      title="IFXTrades — Market tools, research & trading technology"
      description="Explore IFXTrades market tools, research, education and business-facing technology pathways."
      path="/"
      keywords={["IFXTrades", "trading technology", "market research", "trading education"]}
      structuredData={[websiteSchema()]}
    />
    <main className="ifx-editorial min-h-screen">
      <section className="relative overflow-hidden border-b ifx-rule">
        <div className="mx-auto max-w-7xl px-5 pb-16 pt-16 sm:px-8 sm:pb-24 sm:pt-24 lg:pb-28">
          <div className="grid items-end gap-12 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="ifx-kicker mb-7 flex items-center gap-3"><span className="h-px w-9 bg-[#a66b45]" /> Independent thinking. Clearer market decisions.</p>
              <h1 className="ifx-display max-w-5xl text-6xl leading-[.94] sm:text-7xl lg:text-[6.6rem]">
                A more considered way to navigate <span className="italic text-[#895638]">the markets.</span>
              </h1>
              <p className="mt-8 max-w-2xl text-base leading-8 text-[#555d62] sm:text-lg">
                IFXTrades brings together market tools, research, education and technology pathways for traders and financial businesses.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link to="/journal" className="ifx-button-primary">Explore trader workspace <ArrowRight size={15} /></Link>
                <Link to="/contact" className="ifx-button-secondary">Speak with our team</Link>
              </div>
            </div>
            <div className="lg:col-span-4 lg:pb-2">
              <div className="border-y ifx-rule py-5">
                <p className="ifx-kicker">The IFXTrades perspective</p>
                <p className="ifx-display mt-4 text-3xl leading-tight">Clarity is built through context, discipline and evidence.</p>
                <div className="mt-6 flex items-center justify-between border-t ifx-rule pt-4 text-xs text-[#697076]">
                  <span>Retail & institutional audiences</span><ArrowDownRight size={17} />
                </div>
              </div>
            </div>
          </div>
          <div className="mt-16 flex items-center justify-between border-t ifx-rule pt-5 text-[10px] font-bold uppercase tracking-[.18em] text-[#697076]">
            <span>IFXTrades / Market Atelier</span><span>01 — A clearer starting point</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <div className="mb-10 grid gap-5 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <p className="ifx-kicker">Choose your path</p>
            <h2 className="ifx-display mt-4 text-5xl leading-[.98] sm:text-6xl">One identity. Different needs.</h2>
          </div>
          <p className="max-w-xl text-sm leading-7 text-[#697076] md:col-span-5 md:justify-self-end">Start with the experience that reflects your role. Each pathway leads to the relevant product and business information.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {pathways.map((pathway) => {
            const Icon = pathway.icon;
            return (
              <article key={pathway.number} className="ifx-panel flex min-h-[330px] flex-col p-7 sm:p-9">
                <div className="flex items-center justify-between">
                  <span className="ifx-kicker">{pathway.number} / Audience</span><Icon size={22} strokeWidth={1.4} className="text-[#895638]" />
                </div>
                <h3 className="ifx-display mt-12 text-4xl sm:text-5xl">{pathway.title}</h3>
                <p className="mt-4 max-w-lg text-sm leading-7 text-[#697076]">{pathway.description}</p>
                <div className="mt-auto flex flex-wrap gap-x-6 gap-y-3 border-t ifx-rule pt-6">
                  {pathway.links.map((item) => <Link key={item.to} to={item.to} className="ifx-link inline-flex items-center gap-2">{item.label}<ArrowRight size={13} /></Link>)}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="ifx-dark-panel">
        <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="ifx-kicker !text-[#c99a77]">Explore the ecosystem</p>
              <h2 className="ifx-display mt-5 text-5xl leading-[.98] sm:text-6xl">Built around the questions that matter.</h2>
              <p className="mt-6 max-w-md text-sm leading-7 text-white/60">Move from market context to research, technology and education through a connected set of destinations.</p>
            </div>
            <div className="grid gap-0 sm:grid-cols-2 lg:col-span-7">
              {destinations.map((item, index) => {
                const Icon = item.icon;
                return (
                  <Link key={item.to} to={item.to} className="group border-t border-white/15 py-6 sm:px-5">
                    <div className="flex items-center justify-between text-[#c99a77]"><span className="text-[10px] font-bold tracking-[.18em]">0{index + 1}</span><Icon size={19} strokeWidth={1.4} /></div>
                    <h3 className="mt-7 text-lg font-semibold text-white">{item.title}</h3>
                    <p className="mt-2 min-h-12 text-sm leading-6 text-white/55">{item.detail}</p>
                    <span className="mt-5 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.14em] text-[#d5b49b]">{item.label}<ArrowRight size={13} className="transition-transform group-hover:translate-x-1" /></span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="ifx-kicker">Ideas & learning</p>
            <h2 className="ifx-display mt-4 text-5xl leading-[.98] sm:text-6xl">Make room for better questions.</h2>
          </div>
          <p className="text-sm leading-7 text-[#697076] lg:col-span-5">Explore published research, educational material and scheduled sessions. Check each item for its date, source and availability.</p>
        </div>
        <div className="mt-10 border-y ifx-rule py-8"><WebinarHub /></div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/blog" className="ifx-button-secondary">Read the journal <ArrowRight size={14} /></Link>
          <Link to="/academy" className="ifx-button-primary">Visit the academy <ArrowRight size={14} /></Link>
        </div>
      </section>

      <section className="border-t ifx-rule bg-[#e9e4da]">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-14 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div><p className="ifx-kicker">Start a conversation</p><h2 className="ifx-display mt-3 text-4xl sm:text-5xl">Let’s find the right place to begin.</h2></div>
          <Link to="/contact" className="ifx-button-primary shrink-0">Contact IFXTrades <ArrowRight size={15} /></Link>
        </div>
      </section>
    </main>
  </>
);

export default Home;
