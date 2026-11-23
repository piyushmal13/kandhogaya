import React from "react";
import { motion } from "motion/react";
import { ArrowUpRight, ExternalLink } from "lucide-react";

interface BrokerAdProps {
  name: string;
  logoUrl?: string;
  referralUrl: string;
  tagline?: string;
  description?: string;
}

export const BrokerAdBanner: React.FC<BrokerAdProps> = ({
  name,
  logoUrl = "",
  referralUrl,
  tagline = "Sponsored placement",
  description = "Promotional information supplied by the advertiser."
}) => (
  <motion.aside
    initial={{ opacity: 0, y: 10 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    className="my-12 rounded-3xl border border-white/10 bg-white/[0.03] p-6 md:p-8"
    aria-label="Sponsored content"
  >
    <div className="flex flex-col md:flex-row items-start md:items-center gap-6">
      {logoUrl && (
        <div className="w-24 h-20 rounded-xl bg-white flex items-center justify-center p-3 shrink-0">
          <img src={logoUrl} alt={name + " logo"} className="w-full h-full object-contain" loading="lazy" />
        </div>
      )}
      <div className="flex-1">
        <span className="inline-block text-[10px] font-bold uppercase tracking-[0.18em] text-white/55 mb-3">{tagline || "Sponsored placement"}</span>
        <h3 className="text-xl md:text-2xl font-semibold text-white mb-2">{name}</h3>
        <p className="text-sm leading-6 text-white/65">{description}</p>
        <p className="text-[11px] leading-5 text-white/45 mt-3">Promotional placement. IFXTrades does not guarantee third-party products or services.</p>
      </div>
      <a href={referralUrl} target="_blank" rel="sponsored noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-4 py-3 text-xs font-semibold text-white hover:bg-white/10">
        Visit sponsor <ArrowUpRight size={14} />
      </a>
    </div>
  </motion.aside>
);
