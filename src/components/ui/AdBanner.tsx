import React, { useEffect, useState } from "react";
import { ArrowUpRight, Image as ImageIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { bannerService, Banner } from "../../services/bannerService";
import { getSupabasePublicUrl } from "../../lib/supabase";

export const AdBanner: React.FC<{ placement?: string; className?: string }> = ({ placement = "webinar", className = "" }) => {
  const [banner, setBanner] = useState<Banner | null>(null);
  useEffect(() => {
    let active = true;
    void bannerService.getBanners(placement).then(rows => {
      if (active) setBanner(rows[0] || null);
    });
    return () => { active = false; };
  }, [placement]);

  if (!banner) return null;
  const image = banner.image_url
    ? (banner.image_url.startsWith("http") ? banner.image_url : getSupabasePublicUrl("banners", banner.image_url))
    : null;
  const href = banner.link_url || "";
  const content = (
    <div className="grid min-h-32 overflow-hidden rounded-xl border border-white/10 bg-[#10151D] md:grid-cols-[minmax(0,1.4fr)_minmax(220px,.6fr)]">
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#D6B46A]">IFXTrades partner & campaign</div>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-white sm:text-2xl">{banner.title || banner.name}</h2>
        {banner.description && <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{banner.description}</p>}
        {href && <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#D6B46A]">Learn more <ArrowUpRight className="h-4 w-4" /></span>}
      </div>
      {image ? <img src={image} alt={banner.title || banner.name} loading="lazy" className="h-full min-h-32 max-h-56 w-full bg-[#0B1018] object-cover" /> : <div className="hidden items-center justify-center border-l border-white/10 bg-[#0B1018] text-[#D6B46A]/40 md:flex"><ImageIcon className="h-10 w-10" /></div>}
    </div>
  );
  return (
    <aside aria-label="Sponsored promotion" className={className}>
      {href.startsWith("http") ? <a href={href} target="_blank" rel="noopener noreferrer">{content}</a> : href ? <Link to={href}>{content}</Link> : content}
    </aside>
  );
};
