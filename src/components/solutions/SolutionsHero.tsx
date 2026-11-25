import { ArrowDown, ArrowRight } from "lucide-react";

export function SolutionsHero() {
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="relative overflow-hidden border-b border-white/[0.08] bg-[#080B10] py-12 sm:py-16">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(214,180,106,0.055),transparent_48%)]" />
      <div className="relative mx-auto max-w-[1280px] px-5 text-left sm:px-8 lg:px-10">
        <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#D6B46A]">Financial technology solutions</div>
        <h1 className="mt-4 max-w-4xl text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
          Technology projects with clear scope and accountable delivery.
        </h1>
        <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-400 sm:text-base">
          Explore software, workflow and integration requirements for your financial business. We start by defining the operating environment, dependencies and acceptance criteria before any delivery is agreed.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => scrollTo("configurator")}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#D6B46A] px-5 py-3 text-sm font-semibold text-[#10151D] transition hover:bg-[#E6CA8B] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#D6B46A]"
          >
            Start a project <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollTo("case-studies")}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/15 px-5 py-3 text-sm font-semibold text-white transition hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#D6B46A]"
          >
            View examples <ArrowDown className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
