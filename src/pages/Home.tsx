import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  ChartNoAxesCombined,
  GraduationCap,
  Layers3,
  ShieldCheck,
  Users,
  Newspaper,
  Network,
  Sparkles,
} from "lucide-react";
import { PageMeta } from "../components/site/PageMeta";
import { BRANDING } from "../constants/branding";

const PRODUCTS = [
  {
    number: "01",
    icon: CalendarDays,
    title: "Economic calendar",
    description: "Keep scheduled macroeconomic releases and event context in one research view.",
    detail: "Markets & events",
    to: "/calendar",
  },
  {
    number: "02",
    icon: Newspaper,
    title: "Market intelligence",
    description: "Explore market updates, research notes and context for your own decision-making.",
    detail: "Research desk",
    to: "/intelligence",
  },
  {
    number: "03",
    icon: BookOpen,
    title: "Trading journal",
    description: "Review trading activity, organize trade records and build a more consistent process.",
    detail: "Trader workspace",
    to: "/journal",
  },
  {
    number: "04",
    icon: ShieldCheck,
    title: "Risk auditor",
    description: "Review trading risk and strategy assumptions with tools designed for disciplined analysis.",
    detail: "Risk & review",
    to: "/auditor",
  },
  {
    number: "05",
    icon: GraduationCap,
    title: "Academy",
    description: "Develop market knowledge through structured learning and educational sessions.",
    detail: "Learning",
    to: "/academy",
  },
  {
    number: "06",
    icon: Users,
    title: "Trader community",
    description: "Connect with other market participants and continue learning beyond the charts.",
    detail: "Community",
    to: "/community",
  },
];

const BUSINESS_SERVICES = [
  {
    icon: Network,
    title: "Broker technology",
    description: "Discuss platform integrations, MT4 / MT5 workflows and technology requirements.",
    to: "/solutions/bridge",
  },
  {
    icon: ChartNoAxesCombined,
    title: "Broker growth services",
    description: "Explore acquisition, partner operations and client engagement support.",
    to: "/brokers",
  },
  {
    icon: Layers3,
    title: "Liquidity & infrastructure advisory",
    description: "Scope provider evaluation, connectivity options and execution-quality measurement.",
    to: "/b2b/liquidity",
  },
];

export const Home: React.FC = () => (
  <>
    <PageMeta
      title="Financial Technology, Market Research & Trader Tools"
      description="IFXTrades brings together market research, economic tools, trading journals, risk analysis, education and technology services for financial businesses."
      path="/"
      keywords={["IFXTrades", "forex market research", "trading journal", "economic calendar", "broker technology"]}
    />

    <main className="overflow-hidden bg-[#07101D] text-white">
      <section className="relative isolate border-b border-white/[0.08]">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_72%_12%,rgba(192,151,75,0.17),transparent_38%),radial-gradient(ellipse_at_5%_75%,rgba(41,103,145,0.16),transparent_38%)]" />
        <div className="mx-auto grid min-h-[650px] max-w-[1440px] items-center gap-14 px-5 py-20 sm:px-8 lg:grid-cols-[1.05fr_.95fr] lg:px-10 lg:py-28">
          <div className="max-w-3xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#D6B46A]/30 bg-[#D6B46A]/[0.08] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#E8CC91]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D6B46A]" />
              Financial technology · Market research · Trading tools
            </div>
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-white sm:text-5xl lg:text-[64px]">
              Clarity for traders.
              <span className="mt-2 block font-serif font-normal italic text-[#D6B46A]">Technology for markets.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
              IFXTrades is a financial technology and market research company bringing together practical tools for retail traders and technology services for financial businesses.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/journal" className="inline-flex items-center justify-center gap-3 rounded-lg bg-[#D6B46A] px-6 py-4 text-sm font-semibold text-[#101827] transition hover:bg-[#E8CC91]">
                Explore trader tools <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/solutions" className="inline-flex items-center justify-center gap-3 rounded-lg border border-white/20 bg-white/[0.03] px-6 py-4 text-sm font-semibold text-white transition hover:border-[#D6B46A]/60 hover:bg-white/[0.07]">
                Institutional services <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/10 pt-6 text-xs text-slate-400">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#D6B46A]" /> Trader-controlled workflows</span>
              <span className="inline-flex items-center gap-2"><BarChart3 className="h-4 w-4 text-[#D6B46A]" /> Research and analysis</span>
              <span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4 text-[#D6B46A]" /> Business technology</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[570px]">
            <div className="absolute -inset-5 rounded-[2rem] bg-[#D6B46A]/[0.08] blur-3xl" />
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0B1727]/95 shadow-[0_32px_100px_rgba(0,0,0,.48)]">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">IFXTrades platform</div>
                  <div className="mt-1 text-sm font-medium text-white">One company. Connected capabilities.</div>
                </div>
                <Sparkles className="h-5 w-5 text-[#D6B46A]" />
              </div>
              <div className="grid grid-cols-2 gap-px bg-white/10">
                {[
                  { icon: CalendarDays, title: "Market events", subtitle: "Calendar & context", to: "/calendar" },
                  { icon: Newspaper, title: "Research", subtitle: "News & insights", to: "/intelligence" },
                  { icon: BookOpen, title: "Trader desk", subtitle: "Journal & review", to: "/journal" },
                  { icon: Network, title: "Business desk", subtitle: "Broker technology", to: "/solutions" },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link key={item.title} to={item.to} className="group min-h-[142px] bg-[#0B1727] p-5 transition hover:bg-[#12243A]">
                      <Icon className="h-5 w-5 text-[#D6B46A]" />
                      <div className="mt-7 text-sm font-semibold text-white">{item.title}</div>
                      <div className="mt-1 text-xs text-slate-400">{item.subtitle}</div>
                      <ArrowUpRight className="mt-3 h-4 w-4 text-slate-500 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#D6B46A]" />
                    </Link>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-white/10 bg-[#091321] px-5 py-4">
                <div className="text-xs leading-5 text-slate-400">Explore tools and services by what you need to do.</div>
                <Link to="/about" className="shrink-0 text-xs font-semibold text-[#E8CC91] hover:text-white">About us ↗</Link>
              </div>
            </div>
            <div className="relative mt-4 grid grid-cols-3 gap-3">
              {[
                { label: "For traders", to: "/journal" },
                { label: "For brokers", to: "/brokers" },
                { label: "For partners", to: "/partners" },
              ].map((item) => (
                <Link key={item.label} to={item.to} className="rounded-lg border border-white/10 bg-white/[0.035] px-3 py-3 text-center text-[11px] font-medium text-slate-300 transition hover:border-[#D6B46A]/40 hover:text-white">
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-white/[0.08] bg-[#0A1524]">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-14 sm:px-8 md:grid-cols-[.8fr_2fr] lg:px-10">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">What we do</div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">A connected ecosystem for market participants.</h2>
          </div>
          <p className="max-w-4xl text-sm leading-8 text-slate-300 sm:text-base">
            From market context and personal trading records to broker technology and education, IFXTrades organizes practical capabilities around the people who use financial markets. Each product has a distinct purpose, with clear routes into the relevant workspace or service team.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Trader ecosystem</div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Tools that support a better trading process.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-400">Explore the research, review and learning tools available across the IFXTrades platform.</p>
          </div>
          <Link to="/journal" className="inline-flex items-center gap-2 text-sm font-semibold text-[#E8CC91] hover:text-white">Open trader workspace <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {PRODUCTS.map((product) => {
            const Icon = product.icon;
            return (
              <Link key={product.number} to={product.to} className="group rounded-xl border border-white/10 bg-[#0B1727] p-6 transition duration-300 hover:-translate-y-1 hover:border-[#D6B46A]/40 hover:bg-[#102039]">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#D6B46A]/20 bg-[#D6B46A]/[0.08] text-[#E8CC91]"><Icon className="h-5 w-5" /></div>
                  <span className="text-xs font-mono text-slate-600">{product.number}</span>
                </div>
                <div className="mt-7 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">{product.detail}</div>
                <h3 className="mt-2 text-lg font-semibold text-white">{product.title}</h3>
                <p className="mt-2 min-h-[56px] text-sm leading-6 text-slate-400">{product.description}</p>
                <div className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-slate-300 group-hover:text-[#E8CC91]">Explore <ArrowUpRight className="h-4 w-4 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="border-y border-white/[0.08] bg-[#0A1524]">
        <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
          <div className="max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Business services</div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Technology and growth support for financial businesses.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-400">A separate business-facing path for brokers, platform operators and partners. Engagement scope is defined around your infrastructure, commercial model and operational requirements.</p>
          </div>
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {BUSINESS_SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <Link key={service.title} to={service.to} className="group rounded-xl border border-white/10 bg-[#07101D] p-6 transition hover:border-[#D6B46A]/40">
                  <Icon className="h-6 w-6 text-[#D6B46A]" />
                  <h3 className="mt-6 text-lg font-semibold text-white">{service.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-slate-400">{service.description}</p>
                  <span className="mt-6 inline-flex items-center gap-2 text-xs font-semibold text-[#E8CC91]">Discuss a project <ArrowRight className="h-4 w-4" /></span>
                </Link>
              );
            })}
          </div>
          <div className="mt-8 flex flex-col items-start justify-between gap-5 rounded-xl border border-[#D6B46A]/20 bg-[#D6B46A]/[0.05] p-6 sm:flex-row sm:items-center">
            <div>
              <div className="text-sm font-semibold text-white">Have a specific technology requirement?</div>
              <p className="mt-1 text-sm text-slate-400">Share your platform, integration or business objective with our team.</p>
            </div>
            <Link to="/contact" className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#101827] hover:bg-[#E8CC91]">Start a conversation <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
        <div className="grid gap-12 lg:grid-cols-[.9fr_1.1fr] lg:items-center">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">How we work</div>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Built around clarity, control and responsible use.</h2>
            <p className="mt-5 text-sm leading-7 text-slate-400">Financial markets demand careful decisions. Our public-facing products are designed to help users organize information and review activity, while business engagements are scoped against real technical and operational requirements.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: ShieldCheck, title: "Trader-controlled", text: "Tools support analysis and record keeping; users retain control of their own trading decisions and accounts." },
              { icon: Newspaper, title: "Evidence-led", text: "Market information should be understood in context, with source and timing considered before use." },
              { icon: Network, title: "Integration-aware", text: "Technology work is scoped around the platforms, access and infrastructure actually available." },
              { icon: GraduationCap, title: "Learning-focused", text: "Education and community resources support ongoing development, not promises of trading outcomes." },
            ].map((item) => {
              const Icon = item.icon;
              return <div key={item.title} className="rounded-xl border border-white/10 bg-[#0B1727] p-5"><Icon className="h-5 w-5 text-[#D6B46A]" /><h3 className="mt-4 text-sm font-semibold text-white">{item.title}</h3><p className="mt-2 text-xs leading-6 text-slate-400">{item.text}</p></div>;
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-white/[0.08] bg-[#091321]">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-8 px-5 py-16 sm:px-8 md:flex-row md:items-center lg:px-10">
          <div className="max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Connect with IFXTrades</div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Start with the part of the platform you need.</h2>
            <p className="mt-3 text-sm leading-7 text-slate-400">Explore trader tools, learn about our business services or speak with the team about an integration.</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link to="/about" className="rounded-lg border border-white/15 px-5 py-3 text-center text-sm font-medium text-white hover:border-[#D6B46A]/50">About the company</Link>
            <Link to="/contact" className="rounded-lg bg-[#D6B46A] px-5 py-3 text-center text-sm font-semibold text-[#101827] hover:bg-[#E8CC91]">Contact the team</Link>
          </div>
        </div>
      </section>
    </main>
  </>
);

export default Home;
