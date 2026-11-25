import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, BookOpen, CalendarDays, ChartNoAxesCombined, ShieldCheck } from "lucide-react";

const TOOLS = [
  {
    number: "01",
    title: "Economic calendar",
    description: "Review scheduled releases and the actual, forecast and previous readings when those fields are supplied by the data source.",
    to: "/calendar",
    action: "View calendar",
    icon: CalendarDays,
    features: ["Release schedule", "Source and time context"],
  },
  {
    number: "02",
    title: "Market intelligence",
    description: "Explore market coverage and source-attributed updates when verified publisher content is available.",
    to: "/intelligence",
    action: "Open intelligence",
    icon: BookOpen,
    features: ["Publisher attribution", "Publication timestamps"],
  },
  {
    number: "03",
    title: "Trading journal",
    description: "Import or record your trades, review performance and keep your own trading history organized.",
    to: "/journal",
    action: "Open journal",
    icon: ChartNoAxesCombined,
    features: ["Trade history", "Performance review"],
  },
  {
    number: "04",
    title: "Risk review",
    description: "Use position sizing and risk calculations to understand potential exposure before placing a trade.",
    to: "/auditor",
    action: "Review risk",
    icon: ShieldCheck,
    features: ["Position sizing", "Risk calculations"],
  },
];

export const TraderToolsBento: React.FC = () => (
  <section id="trader-tools" className="border-b border-white/[0.08] bg-[#080B10] py-16 sm:py-20">
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Tools for your process</div>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">The tools you need, in one place.</h2>
          <p className="mt-3 max-w-xl text-sm leading-7 text-slate-400">A focused set of tools for market context, trade records and risk awareness.</p>
        </div>
        <Link to="/journal" className="inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A] transition hover:text-white">Go to trader workspace <ArrowUpRight className="h-4 w-4" /></Link>
      </div>

      <div className="mt-9 grid gap-4 md:grid-cols-2">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link key={tool.number} to={tool.to} className="group flex min-h-[220px] flex-col justify-between rounded-xl border border-white/10 bg-[#10151D] p-6 transition-colors hover:border-[#D6B46A]/40 hover:bg-[#131A24] sm:p-7">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium tabular-nums text-slate-500">{tool.number}</span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/[0.05] text-[#D6B46A]"><Icon className="h-5 w-5" /></span>
                </div>
                <h3 className="mt-5 text-xl font-semibold text-white transition-colors group-hover:text-[#E6CA8B]">{tool.title}</h3>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">{tool.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {tool.features.map((feature) => <span key={feature} className="rounded-md bg-white/[0.045] px-2.5 py-1 text-[11px] text-slate-400">{feature}</span>)}
                </div>
              </div>
              <div className="mt-7 flex items-center justify-between border-t border-white/[0.08] pt-4 text-sm font-medium text-slate-200">
                {tool.action}<ArrowUpRight className="h-4 w-4 text-[#D6B46A] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  </section>
);

export default TraderToolsBento;
