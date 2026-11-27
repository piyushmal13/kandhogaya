import React, { useState, useEffect } from "react";
import { ShieldCheck, ArrowRight, X } from "lucide-react";
import { Link } from "react-router-dom";

export interface PromoItem {
  id: string;
  title: string;
  badge_text: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  placement: "top_bar" | "dashboard_card" | "modal";
  target_segment: string;
  is_active: boolean;
  click_count?: number;
}

interface PromoBannerProps {
  placement?: "top_bar" | "dashboard_card" | "modal";
  className?: string;
}

export const PromoBanner: React.FC<PromoBannerProps> = ({ placement = "top_bar", className = "" }) => {
  const [promo, setPromo] = useState<PromoItem | null>(null);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    // Check session storage
    if (typeof window !== "undefined" && window.sessionStorage.getItem("ifx_promo_banner_dismissed") === "true") {
      setIsDismissed(true);
      return;
    }

    let active = true;
    const fetchPromo = async () => {
      try {
        const res = await fetch(`/api/promotions/active?placement=${placement}`);
        const json = await res.json();
        if (active && json.success && Array.isArray(json.data) && json.data.length > 0) {
          setPromo(json.data[0]);
        }
      } catch {
        // Fallback default
        if (active) {
          setPromo({
            id: "d1000000-0000-0000-0000-000000000001",
            title: "Institutional Execution Partner Sponsorship",
            badge_text: "BROKER SPONSORSHIP",
            offer_copy: "Trade with Raw 0.0 Pip ECN Spreads, Institutional Raw ECN Execution, and get a $0 Free Algorithmic Risk Auditor Pass.",
            cta_label: "View Partner Desk",
            cta_url: "/partners",
            placement: "top_bar",
            target_segment: "all",
            is_active: true
          });
        }
      }
    };

    void fetchPromo();
    return () => { active = false; };
  }, [placement]);

  const handleDismiss = () => {
    setIsDismissed(true);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("ifx_promo_banner_dismissed", "true");
    }
  };

  const handleClick = () => {
    if (promo?.id) {
      void fetch(`/api/promotions/${promo.id}/click`, { method: "POST" }).catch(() => {});
    }
  };

  if (!promo || isDismissed) return null;

  return (
    <div
      role="banner"
      aria-label="Institutional Promotion Banner"
      className={`relative z-40 bg-gradient-to-r from-[#06080D] via-[#0D121D] to-[#06080D] border-b border-[#D4AF37]/25 text-white py-2 px-4 text-xs font-mono transition-all ${className}`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <div className="flex-1 flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-center sm:text-left">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#D4AF37] font-bold text-[10px] tracking-widest uppercase">
            <ShieldCheck className="w-3 h-3 text-[#D4AF37]" />
            {promo.badge_text}
          </span>
          <span className="text-slate-300 font-sans text-xs">
            {promo.offer_copy}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {promo.cta_url.startsWith("http") ? (
            <a
              href={promo.cta_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleClick}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#D4AF37] text-[#06080D] font-bold text-[11px] uppercase tracking-wider hover:bg-[#e6c86e] transition-colors shadow-sm"
            >
              {promo.cta_label}
              <ArrowRight className="w-3 h-3" />
            </a>
          ) : (
            <Link
              to={promo.cta_url}
              onClick={handleClick}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#D4AF37] text-[#06080D] font-bold text-[11px] uppercase tracking-wider hover:bg-[#e6c86e] transition-colors shadow-sm"
            >
              {promo.cta_label}
              <ArrowRight className="w-3 h-3" />
            </Link>
          )}

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss banner"
            className="p-1 text-slate-500 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
