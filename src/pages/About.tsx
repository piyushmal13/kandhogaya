import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, ChartNoAxesCombined, Code2, ShieldCheck } from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";

const focusAreas = [
  { number: "01", icon: ChartNoAxesCombined, title: "Market information", body: "Market quotes and economic context are shown with source and availability limits where supplied. Data can be delayed, incomplete or unavailable; a missing quote is never replaced with a made-up value.", href: "/intelligence", link: "Explore market tools" },
  { number: "02", icon: BookOpen, title: "Research and learning", body: "Read market commentary, practical trading education and research notes. Each item should be assessed on its sources, date, assumptions and stated limitations.", href: "/blog", link: "Read the research archive" },
  { number: "03", icon: Code2, title: "Trading workflows", body: "Explore platform resources, software information and workflow tools. Product access, broker compatibility and third-party integrations are confirmed individually.", href: "/platforms", link: "View platform resources" },
];

export const About = () => (
  <div className="ifx-editorial min-h-screen pb-24">
    <PageMeta
      title="About IFXTrades | Trading technology, tools and research"
      description="Learn about IFXTrades and explore its market information, research, education and trading workflow resources. Product availability and integrations vary."
      path="/about"
    />
    <section className="px-6 sm:px-10 pt-16 md:pt-24 pb-16 border-b ifx-rule">
      <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.15fr_.85fr] gap-12 lg:gap-20 items-end">
        <div>
          <p className="ifx-kicker mb-6">About IFXTrades</p>
          <h1 className="ifx-display text-5xl sm:text-6xl lg:text-8xl leading-[.96] mb-8">Tools for a more <em>considered</em> approach to markets.</h1>
          <p className="text-base sm:text-lg leading-relaxed max-w-2xl" style={{ color: "var(--ifx-editorial-muted)" }}>
            IFXTrades brings market information, research, trading education and workflow resources together in one place. The aim is clarity: explain what a tool does, show where information comes from, and be direct about what is and is not available.
          </p>
          <div className="flex flex-wrap gap-3 mt-9">
            <Link className="ifx-button-primary" to="/research">Explore research <ArrowUpRight size={15} /></Link>
            <Link className="ifx-button-secondary" to="/contact">Contact the team</Link>
          </div>
        </div>
        <div className="ifx-dark-panel p-8 sm:p-10">
          <p className="ifx-kicker !text-[#d29a70] mb-5">A practical standard</p>
          <h2 className="ifx-display text-3xl sm:text-4xl mb-5">Evidence before assertion.</h2>
          <p className="text-sm leading-7 text-white/70">
            We do not treat sample values as live data, a technical enquiry as a confirmed integration, or a backtest as a real-world result. Provider, product and account constraints should be visible wherever they matter.
          </p>
        </div>
      </div>
    </section>
    <section className="px-6 sm:px-10 py-16 md:py-24">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="ifx-kicker mb-3">Areas of focus</p>
          <h2 className="ifx-display text-4xl sm:text-5xl">One ecosystem. Clear boundaries.</h2>
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {focusAreas.map((area) => {
            const Icon = area.icon;
            return (
              <article key={area.number} className="ifx-panel p-7 sm:p-8 flex flex-col min-h-[285px]">
                <div className="flex items-center justify-between mb-10">
                  <Icon size={22} strokeWidth={1.5} />
                  <span className="font-mono text-xs" style={{ color: "var(--ifx-editorial-muted)" }}>{area.number}</span>
                </div>
                <h3 className="text-xl font-semibold mb-3">{area.title}</h3>
                <p className="text-sm leading-7 flex-1" style={{ color: "var(--ifx-editorial-muted)" }}>{area.body}</p>
                <Link to={area.href} className="ifx-link mt-7 inline-flex items-center gap-2">{area.link} <ArrowUpRight size={14} /></Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
    <section className="px-6 sm:px-10 pb-8">
      <div className="max-w-7xl mx-auto border-t ifx-rule pt-12 grid md:grid-cols-[1fr_1fr] gap-10">
        <div>
          <p className="ifx-kicker mb-3">How to evaluate our work</p>
          <h2 className="ifx-display text-3xl sm:text-4xl">Specifics matter more than superlatives.</h2>
        </div>
        <div className="space-y-5 text-sm leading-7" style={{ color: "var(--ifx-editorial-muted)" }}>
          <p className="flex gap-3"><ShieldCheck className="shrink-0 mt-1" size={18} /> Look for the source, timestamp and status behind market information.</p>
          <p>Check product scope, supported platforms, eligibility, pricing and terms before relying on or purchasing a service.</p>
          <p>Trading involves risk. Software, education and research do not remove the possibility of loss or guarantee an outcome.</p>
          <p className="pt-2"><Link to="/risk" className="ifx-link">Read the risk disclosure <ArrowUpRight className="inline" size={14} /></Link></p>
        </div>
      </div>
    </section>
  </div>
);
