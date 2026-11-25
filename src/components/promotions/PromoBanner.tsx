import React, { useEffect, useState } from "react";
import { ArrowRight, Megaphone, X } from "lucide-react";
import { Link } from "react-router-dom";
import { bannerService, Banner } from "../../services/bannerService";

export const PromoBanner: React.FC<{ placement?: string; className?: string }> = ({ placement = "global", className = "" }) => {
  const [banner, setBanner] = useState<Banner | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    void bannerService.getBanners(placement).then(rows => {
      if (active) setBanner(rows[0] || null);
    });
    return () => { active = false; };
  }, [placement]);

  if (!banner || dismissed) return null;
  const title = banner.title || banner.name || "IFXTrades update";
  const description = banner.description || "";
  const href = banner.link_url || "";
  const action = typeof banner.metadata?.cta_label === "string" ? banner.metadata.cta_label : "Explore";

  return <aside role="region" aria-label="IFXTrades promotion" className={`rounded-lg border border-[#D6B46A]/25 bg-[#10151D] px-3 py-2.5 text-white ${className}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#D6B46A]"><Megaphone className="h-3.5 w-3.5" />{title}</span>
        {description && <span className="text-xs leading-5 text-slate-300">{description}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {href && (href.startsWith("http")
          ? <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-md bg-[#D6B46A] px-3 py-1.5 text-[11px] font-semibold text-[#10151D]">{action}<ArrowRight className="h-3 w-3" /></a>
          : <Link to={href} className="inline-flex items-center gap-1.5 rounded-md bg-[#D6B46A] px-3 py-1.5 text-[11px] font-semibold text-[#10151D]">{action}<ArrowRight className="h-3 w-3" /></Link>)}
        <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss promotion" className="rounded p-1 text-slate-500 transition hover:text-white"><X className="h-3.5 w-3.5" /></button>
      </div>
    </div>
  </aside>;
};
