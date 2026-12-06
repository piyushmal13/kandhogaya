import React from "react";

export interface PageHeroProps {
  eyebrow: string;
  title: string;
  accentTitle?: string;
  description: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  bottomSlot?: React.ReactNode;
}

export const PageHero: React.FC<PageHeroProps> = ({
  eyebrow,
  title,
  accentTitle,
  description,
  badge,
  actions,
  bottomSlot,
}) => {
  return (
    <section className="fi-page-hero relative overflow-hidden border-b border-[#D4AF37]/20 bg-gradient-to-b from-[#0D121D] via-[#090D16] to-[#06080D]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top_left,rgba(212,175,55,0.12),transparent_60%),radial-gradient(ellipse_at_top_right,rgba(56,189,248,0.06),transparent_58%)]"
      />
      <div className="relative z-10 mx-auto max-w-[1440px] px-4 py-7 sm:px-6 sm:py-9 lg:px-10">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-3xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-[#D4AF37]">
                {eyebrow}
              </span>
              {badge}
            </div>
            <h1 className="text-2xl font-extrabold leading-[1.12] tracking-[-0.025em] text-[#F8FAFC] sm:text-4xl">
              {title}
              {accentTitle ? (
                <>
                  {" "}
                  <span className="bg-gradient-to-r from-[#F3DC8E] via-[#D4AF37] to-[#B99226] bg-clip-text text-transparent">{accentTitle}</span>
                </>
              ) : null}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#CBD5E1] sm:text-[15.5px]">
              {description}
            </p>
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
          ) : null}
        </div>
        {bottomSlot ? <div className="mt-5 border-t border-white/10 pt-4">{bottomSlot}</div> : null}
      </div>
    </section>
  );
};
