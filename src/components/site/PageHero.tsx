import type { ReactNode } from "react";

import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";

import { cn } from "../../utils/cn";
import { Reveal } from "./Reveal";

interface HeroAction {
  label: string;
  to?: string;
  href?: string;
  icon?: ReactNode;
  variant?: "primary" | "secondary";
}

interface HeroMetric {
  label: string;
  value: string;
  helper?: string;
}

interface PageHeroProps {
  eyebrow: string;
  title: ReactNode;
  description: ReactNode;
  actions?: HeroAction[];
  metrics?: HeroMetric[];
  aside?: ReactNode;
  className?: string;
}

const ActionButton = ({ action }: { action: HeroAction }) => {
  const sharedClassName = cn(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#D6B46A]",
    action.variant === "secondary"
      ? "border border-white/15 bg-white/[0.03] text-white hover:border-white/30 hover:bg-white/[0.07]"
      : "bg-[#D6B46A] text-[#10151D] hover:bg-[#E6CA8B]",
  );

  const content = (
    <>
      <span>{action.label}</span>
      {action.icon ?? <ArrowRight className="h-4 w-4" />}
    </>
  );

  if (action.to) {
    return <Link to={action.to} className={sharedClassName}>{content}</Link>;
  }

  return <a href={action.href} className={sharedClassName}>{content}</a>;
};

export const PageHero = ({
  eyebrow,
  title,
  description,
  actions = [],
  metrics = [],
  aside,
  className,
}: PageHeroProps) => (
  <section className={cn("relative overflow-hidden border-b border-white/[0.08] bg-[#080B10] py-10 sm:py-14 md:py-16", className)}>
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(214,180,106,0.06),transparent_48%)]" />

    <div className="relative mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-10">
      <div className={cn("grid gap-8 lg:gap-12", aside ? "items-end lg:grid-cols-[minmax(0,1fr)_360px]" : "max-w-4xl")}>
        <div>
          <Reveal>
            <div className="mb-5 inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#D6B46A]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#D6B46A]" />
              {eyebrow}
            </div>
          </Reveal>

          <Reveal delay={0.04}>
            <h1 className="max-w-5xl text-3xl font-semibold leading-[1.04] tracking-[-0.045em] text-white sm:text-5xl lg:text-6xl">
              {title}
            </h1>
          </Reveal>

          <Reveal delay={0.08}>
            <p className="mt-5 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
              {description}
            </p>
          </Reveal>

          {actions.length > 0 && (
            <Reveal delay={0.12}>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                {actions.map((action) => <ActionButton key={action.label} action={action} />)}
              </div>
            </Reveal>
          )}
        </div>

        {aside && (
          <Reveal delay={0.16}>
            <div className="rounded-xl border border-white/10 bg-[#10151D] p-5 sm:p-6">{aside}</div>
          </Reveal>
        )}
      </div>

      {metrics.length > 0 && (
        <Reveal delay={0.2} className="mt-8 sm:mt-10">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {metrics.map((metric) => (
              <div key={metric.label} className="rounded-lg border border-white/10 bg-[#10151D] p-4 sm:p-5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{metric.label}</div>
                <div className="mt-2 text-2xl font-semibold tracking-tight text-white">{metric.value}</div>
                {metric.helper && <div className="mt-1.5 text-xs leading-5 text-slate-400">{metric.helper}</div>}
              </div>
            ))}
          </div>
        </Reveal>
      )}
    </div>
  </section>
);
