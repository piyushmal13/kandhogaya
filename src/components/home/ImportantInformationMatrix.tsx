import React from "react";
import { BookOpen, Database, UserRound } from "lucide-react";

const POINTS = [
  {
    icon: BookOpen,
    title: "Research and education",
    subtitle: "Information, not personal investment advice",
    description: "IFXTrades provides market research, educational material and software tools. Content is general information and should not be treated as a personal recommendation or a promise of trading results.",
  },
  {
    icon: Database,
    title: "Sources and timestamps",
    subtitle: "Check the origin and type of each data point",
    description: "Market and news information can be live, delayed, cached or reference-only. Source and timing details are shown where the connected provider supplies them.",
  },
  {
    icon: UserRound,
    title: "Your trading records",
    subtitle: "Private records remain under your control",
    description: "Journal entries and imported statements are records supplied by the account holder. A calculation or imported file is not, by itself, an independent audit or verification of trading performance.",
  },
];

export const ImportantInformationMatrix: React.FC = () => (
  <section className="border-b border-white/[0.08] bg-[#080B10] py-16 sm:py-20">
    <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
      <div className="max-w-2xl">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Important information</div>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Clarity matters when money is at risk.</h2>
        <p className="mt-3 text-sm leading-7 text-slate-400">Understand what the platform does, where information comes from and what remains your responsibility.</p>
      </div>
      <div className="mt-9 grid gap-4 lg:grid-cols-3">
        {POINTS.map((point) => {
          const Icon = point.icon;
          return (
            <article key={point.title} className="rounded-xl border border-white/10 bg-[#10151D] p-6 sm:p-7">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#D6B46A]/10 text-[#D6B46A]"><Icon className="h-5 w-5" /></div>
              <h3 className="mt-5 text-lg font-semibold text-white">{point.title}</h3>
              <div className="mt-1 text-xs text-slate-500">{point.subtitle}</div>
              <p className="mt-4 text-sm leading-6 text-slate-400">{point.description}</p>
            </article>
          );
        })}
      </div>
    </div>
  </section>
);

export default ImportantInformationMatrix;
