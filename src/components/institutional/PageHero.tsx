import React from "react";

export interface PageHeroMetric {
  label: string;
  value: string;
  tone?: "default" | "gold" | "emerald" | "sky";
}

export interface PageHeroProps {
  eyebrow: string;
  title: string;
  accentTitle?: string;
  description: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  metrics?: PageHeroMetric[];
}

export const PageHero: React.FC<PageHeroProps> = ({
  eyebrow,
  title,
  accentTitle,
  description,
  badge,
  actions,
  bottomSlot,
  metrics,
}) => {
  return (
    <section className="fi-page-hero relative overflow-hidden border-b border-white/[0.08] bg-gradient-to-b from-[#0B101B] via-[#070A12] to-[#05070B]">
      {/* Subtle top satin champagne hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#D4AF37]/45 to-transparent"
      />
      {/* Soft institutional radial depth (zero noisy grid clutter) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top_left,rgba(212,175,55,0.09),transparent_60%),radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.045),transparent_58%)]"
      />

      <div className="relative z-10 mx-auto max-w-[1440px] px-4 py-7 sm:px-6 sm:py-9 lg:px-10">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="fi-hero-eyebrow inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#D4AF37]">
                <span aria-hidden="true" className="inline-block h-[1.5px] w-4 bg-[#D4AF37]/80" />
                {eyebrow}
              </span>
              {badge}
            </div>

            <h1 className="fi-hero-title text-balance text-2xl font-extrabold leading-[1.1] tracking-[-0.025em] text-[#F8FAFC] sm:text-4xl">
              {title}
              {accentTitle ? (
                <>
                  {" "}
                  <span className="fi-hero-accent bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#E6C25A] bg-clip-text text-transparent">
                    {accentTitle}
                  </span>
                </>
              ) : null}
            </h1>

            <p className="fi-hero-desc max-w-2xl text-sm leading-relaxed text-[#D1D5DB] sm:text-[15.5px]">
              {description}
            </p>
          </div>

          {actions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
          ) : null}
        </div>

        {metrics && metrics.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-5 sm:grid-cols-4">
            {metrics.map((metric) => {
              const toneClass =
                metric.tone === "gold"
                  ? "text-[#D4AF37]"
                  : metric.tone === "emerald"
                  ? "text-[#10B981]"
                  : metric.tone === "sky"
                  ? "text-[#38BDF8]"
                  : "text-[#F8FAFC]";
              return (
                <div
                  key={metric.label}
                  className="fi-hero-metric rounded-xl border border-white/[0.08] bg-[#05070B]/70 px-3.5 py-2.5"
                >
                  <div className="fi-hero-metric-label text-[11px] font-medium text-[#9CA3AF]">{metric.label}</div>
                  <div className={`mt-0.5 text-sm font-bold tabular-nums sm:text-base ${toneClass}`}>
                    {metric.value}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {bottomSlot ? (
          <div className="mt-5 border-t border-white/[0.08] pt-4">{bottomSlot}</div>
        ) : null}
      </div>
    </section>
  );
};
