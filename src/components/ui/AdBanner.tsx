import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, ShieldCheck, Users, Shield } from "lucide-react";
import { bannerService, Banner } from "../../services/bannerService";
import { getSupabasePublicUrl } from "../../lib/supabase";
import { cn } from "../../lib/utils";

export const AdBanner: React.FC<{
  placement?: string;
  randomize?: boolean;
  rotateIntervalMs?: number;
}> = ({ placement = "webinar", randomize, rotateIntervalMs }) => {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const prefersReducedMotion = useReducedMotion();
  const shouldRandomize =
    randomize ?? (placement === "intelligence" || placement === "market_intelligence");
  const banner = banners[activeIndex] ?? null;

  useEffect(() => {
    let mounted = true;
    const fetchBanner = async () => {
      const data = await bannerService.getBanners(placement, {
        randomize: shouldRandomize,
      });
      if (mounted && data && data.length) {
        setBanners(data);
        setActiveIndex(0);
        return;
      }

      // Unified fallback to Turso/CRM `/api/ads/slots` so Webinars & Intelligence never go blank
      try {
        const slotPlacement =
          placement === "webinars" || placement === "webinar"
            ? "webinar_sponsor_banner"
            : placement === "intelligence" || placement === "market_intelligence"
              ? "news_feed_inline"
              : "blog_inline_sponsor";
        const res = await fetch(`/api/ads/slots?placement=${encodeURIComponent(slotPlacement)}`);
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as {
          success?: boolean;
          data?: Array<Record<string, unknown>> | { slots?: Array<Record<string, unknown>> };
        } | null;
        const slots = Array.isArray(json?.data)
          ? json.data
          : json?.data?.slots;
        if (mounted && Array.isArray(slots) && slots.length > 0) {
          const mapped: Banner[] = slots.map((s, idx) => ({
            id: String(s.id || `crm-slot-${idx}`),
            title: String(s.headline || s.brand_name || "IFXTrades Desk Partner"),
            description: String(s.offer_copy || s.spread_benchmark || ""),
            image_url: typeof s.banner_desktop_url === "string" ? s.banner_desktop_url : null,
            link_url: typeof s.cta_url === "string" ? s.cta_url : "/brokers",
            is_active: true,
            placement,
            priority: 1,
            metadata: { type: "crm_sponsor_slot", cta_label: s.cta_label },
            created_at: new Date().toISOString(),
          }));
          setBanners(mapped);
          setActiveIndex(0);
        }
      } catch {
        // non-blocking fallback
      }
    };
    void fetchBanner();
    return () => {
      mounted = false;
    };
  }, [placement, shouldRandomize]);

  useEffect(() => {
    if (!rotateIntervalMs || banners.length <= 1 || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % banners.length);
    }, rotateIntervalMs);
    return () => window.clearInterval(timer);
  }, [banners.length, rotateIntervalMs, prefersReducedMotion]);

  const motionProps = prefersReducedMotion
    ? { initial: false, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.25 } };

  if (!banner) {
    if (placement === "webinar" || placement === "webinars") {
      return (
        <motion.div
          {...motionProps}
          className="group relative w-full rounded-3xl md:rounded-[2.5rem] overflow-hidden border border-white/10 bg-[#05070B] shadow-2xl transition-[border-color,background-color,box-shadow] duration-200 my-4 [[data-theme=pearl]_&]:border-[#0F172A]/12 [[data-theme=pearl]_&]:bg-white"
        >
          {/* Background Ambience */}
          <div className="absolute inset-0 z-0">
            <img
              src="/webinar_masterclass.png"
              alt="Session Partner and Execution Sponsorship"
              className="w-full h-full object-cover opacity-15 group-hover:scale-[1.03] transition-transform duration-300 motion-reduce:transform-none [[data-theme=pearl]_&]:opacity-10"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#05070B] via-[#05070B]/95 to-transparent [[data-theme=pearl]_&]:from-white [[data-theme=pearl]_&]:via-white/95 [[data-theme=pearl]_&]:to-white/75" />
          </div>

          <div className="relative z-10 p-6 md:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 md:gap-10">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-3 mb-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/12 border border-[#D4AF37]/30 text-[#E6C25A] text-[11px] font-semibold uppercase tracking-[0.14em] font-mono [[data-theme=pearl]_&]:bg-[#9A6F0C]/10 [[data-theme=pearl]_&]:border-[#9A6F0C]/30 [[data-theme=pearl]_&]:text-[#7C5806]">
                  <svg aria-hidden="true" className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                  </svg>
                  Institutional Desk
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-300 text-[11px] font-semibold uppercase tracking-[0.14em] font-mono [[data-theme=pearl]_&]:bg-emerald-700/10 [[data-theme=pearl]_&]:border-emerald-700/25 [[data-theme=pearl]_&]:text-[#047857]">
                  Sponsorship Open
                </div>
              </div>

              <h3 className="text-xl md:text-4xl font-black text-[#F8FAFC] uppercase tracking-tighter mb-3 leading-none [[data-theme=pearl]_&]:text-[#0F172A]">
                Session Partner &amp; <span className="text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">Execution Sponsorship</span>
              </h3>

              <p className="text-xs md:text-sm lg:text-base text-[#CBD5E1] leading-relaxed font-medium mb-6 max-w-xl [[data-theme=pearl]_&]:text-[#334155]">
                Partner with IFXTrades research briefings. Feature your regulated ECN venue, raw spread schedules, and liquidity depth directly to active systematic traders.
              </p>

              <div className="flex flex-wrap items-center gap-4 lg:gap-6">
                <a
                  href="/brokers?source=webinar_sponsor_banner"
                  className="inline-flex min-h-[44px] items-center gap-2 px-6 py-3 rounded-xl bg-[#D4AF37] text-[#05070B] font-bold text-xs uppercase tracking-wider hover:bg-[#E6C25A] transition-[background-color,transform] duration-200 shadow-sm active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                >
                  Explore Partner Slots <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>

                {/* Compliance & Zero Custody */}
                <div className="flex items-center gap-4 py-2 px-4 rounded-xl bg-white/[0.04] border border-white/10 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:border-[#0F172A]/12">
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold text-[#E6C25A] uppercase tracking-wider leading-none mb-1 font-mono [[data-theme=pearl]_&]:text-[#7C5806]">
                      Read-Only Software
                    </span>
                    <span className="text-[11px] text-[#CBD5E1] uppercase tracking-wider font-mono [[data-theme=pearl]_&]:text-[#475569]">
                      Zero Client Fund Custody
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Institutional Graphic Container */}
            <div className="hidden lg:flex items-center gap-8 shrink-0 relative">
              <div className="relative p-6 lg:p-8 rounded-[2rem] bg-[#0B101B]/90 border border-[#D4AF37]/25 flex flex-col items-center gap-4 shadow-xl [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:border-[#0F172A]/12">
                <div className="w-12 h-12 lg:w-16 lg:h-16 rounded-2xl bg-[#D4AF37]/12 border border-[#D4AF37]/30 flex items-center justify-center [[data-theme=pearl]_&]:bg-[#9A6F0C]/10 [[data-theme=pearl]_&]:border-[#9A6F0C]/25">
                  <svg aria-hidden="true" className="w-6 h-6 lg:w-8 lg:h-8 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                  </svg>
                </div>
                <div className="text-center">
                  <div className="text-sm font-black text-[#F8FAFC] tracking-tight uppercase font-mono [[data-theme=pearl]_&]:text-[#0F172A]">
                    Sponsor Vault
                  </div>
                  <div className="text-[11px] font-semibold text-[#E6C25A] uppercase tracking-[0.18em] mt-0.5 [[data-theme=pearl]_&]:text-[#7C5806]">
                    Integration Ingress
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-[#D4AF37]/20 via-[#D4AF37] to-[#D4AF37]/20"
          />
        </motion.div>
      );
    }
    return null;
  }

  const meta = banner.metadata || {};
  const isInstitutional = meta.type === "institutional_broadcast" || banner.title.includes("Institutional");

  return (
    <motion.div
      {...motionProps}
      className={cn(
        "group relative w-full rounded-3xl md:rounded-[2.5rem] overflow-hidden border shadow-2xl transition-[border-color,background-color,box-shadow] duration-200 my-4 [[data-theme=pearl]_&]:border-[#0F172A]/12 [[data-theme=pearl]_&]:bg-white",
        isInstitutional ? "border-[#D4AF37]/30 bg-[#05070B]" : "border-white/10 bg-[#080B12]"
      )}
    >
      {/* Background Ambience */}
      <div className="absolute inset-0 z-0">
        <img
          src={
            !banner.image_url || banner.image_url.includes("supabase.co/storage")
              ? "/webinar_masterclass.png"
              : banner.image_url.startsWith("/") || banner.image_url.startsWith("http")
                ? banner.image_url
                : getSupabasePublicUrl("banners", banner.image_url)
          }
          alt={banner.title}
          onError={(e) => {
            e.currentTarget.src = "/webinar_masterclass.png";
          }}
          className="w-full h-full object-cover opacity-20 group-hover:scale-[1.03] transition-transform duration-300 motion-reduce:transform-none [[data-theme=pearl]_&]:opacity-10"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#05070B] via-[#05070B]/95 to-transparent [[data-theme=pearl]_&]:from-white [[data-theme=pearl]_&]:via-white/95 [[data-theme=pearl]_&]:to-white/75" />
      </div>

      <div className="relative z-10 p-5 md:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 md:gap-8">
        <div className="max-w-2xl">
          <div className="flex items-center gap-4 mb-3 lg:mb-4">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/12 border border-[#D4AF37]/30 text-[#E6C25A] text-[11px] font-semibold uppercase tracking-[0.14em] [[data-theme=pearl]_&]:bg-[#9A6F0C]/10 [[data-theme=pearl]_&]:border-[#9A6F0C]/30 [[data-theme=pearl]_&]:text-[#7C5806]">
              <Shield className="w-3 h-3" aria-hidden="true" />
              {isInstitutional ? "Institutional Briefing" : "Partner Desk"}
            </div>
          </div>

          <h3 className="text-xl md:text-3xl lg:text-4xl font-black text-[#F8FAFC] uppercase tracking-tighter mb-2 leading-[0.95] [[data-theme=pearl]_&]:text-[#0F172A]">
            {banner.title}
          </h3>

          <p className="text-xs md:text-sm lg:text-base text-[#CBD5E1] leading-relaxed font-medium mb-4 lg:mb-6 max-w-xl [[data-theme=pearl]_&]:text-[#334155]">
            {banner.description}
          </p>

          <div className="flex flex-wrap items-center gap-4 lg:gap-6">
            {banner.link_url && (
              banner.link_url.startsWith('#') ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(banner.link_url.substring(1))?.scrollIntoView({
                      behavior: prefersReducedMotion ? 'auto' : 'smooth',
                    });
                  }}
                  className="inline-flex min-h-[44px] items-center gap-3 px-6 py-3 rounded-xl bg-[#D4AF37] text-[#05070B] font-bold text-xs uppercase tracking-wider hover:bg-[#E6C25A] transition-[background-color,transform] duration-200 shadow-sm active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                >
                  Secure Entry <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : (
                <a
                  href={banner.link_url}
                  target={banner.link_url.startsWith('http') ? "_blank" : undefined}
                  rel={banner.link_url.startsWith('http') ? "noopener noreferrer" : undefined}
                  className="inline-flex min-h-[44px] items-center gap-3 px-6 py-3 rounded-xl bg-[#D4AF37] text-[#05070B] font-bold text-xs uppercase tracking-wider hover:bg-[#E6C25A] transition-[background-color,transform] duration-200 shadow-sm active:scale-[0.98] motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37] [[data-theme=pearl]_&]:focus-visible:outline-[#9A6F0C]"
                >
                  Secure Entry <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </a>
              )
            )}

            {isInstitutional && (
              <div className="flex items-center gap-4 py-2.5 px-4 rounded-xl bg-white/[0.05] border border-white/10 [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:border-[#0F172A]/12">
                <div className="flex flex-col">
                  <span className="text-[11px] font-bold text-[#E6C25A] uppercase tracking-wider leading-none mb-1 [[data-theme=pearl]_&]:text-[#7C5806]">
                    Open Access
                  </span>
                  <span className="text-[11px] text-[#CBD5E1] uppercase tracking-wider [[data-theme=pearl]_&]:text-[#475569]">
                    Desk Briefing
                  </span>
                </div>
                <div className="w-px h-4 bg-white/15 [[data-theme=pearl]_&]:bg-[#0F172A]/15" />
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
                  <span className="text-[11px] font-bold text-[#F8FAFC] uppercase tracking-wider [[data-theme=pearl]_&]:text-[#0F172A]">
                    Est. 2018
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-8 shrink-0">
          <div className="relative">
            <div className="relative p-6 lg:p-8 rounded-[2.5rem] bg-[#0B101B]/90 border border-[#D4AF37]/25 flex flex-col items-center gap-4 shadow-xl [[data-theme=pearl]_&]:bg-[#F5F7FB] [[data-theme=pearl]_&]:border-[#0F172A]/12">
              <div className="w-12 h-12 lg:w-16 lg:h-16 rounded-2xl bg-[#D4AF37]/12 border border-[#D4AF37]/25 flex items-center justify-center [[data-theme=pearl]_&]:bg-[#9A6F0C]/10 [[data-theme=pearl]_&]:border-[#9A6F0C]/25">
                <Users className="w-6 h-6 lg:w-8 lg:h-8 text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]" aria-hidden="true" />
              </div>
              <div className="text-center">
                <div className="text-lg lg:text-xl font-black text-[#F8FAFC] tracking-tight uppercase [[data-theme=pearl]_&]:text-[#0F172A]">
                  Desk Access
                </div>
                <div className="text-[11px] font-semibold text-[#CBD5E1] uppercase tracking-[0.2em] [[data-theme=pearl]_&]:text-[#475569]">
                  Institutional Tier
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-[#D4AF37]/25 via-[#D4AF37] to-[#D4AF37]/25"
      />
    </motion.div>
  );
};
