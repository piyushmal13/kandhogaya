import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { BRANDING } from "../../constants/branding";

const FOOTER_GROUPS = [
  { title: "Markets & research", links: [{ label: "Market overview", to: "/#market-desk" }, { label: "Economic calendar", to: "/calendar" }, { label: "Market intelligence", to: "/intelligence" }, { label: "Research", to: "/research" }, { label: "Blog & insights", to: "/blog" }] },
  { title: "Trader workspace", links: [{ label: "Traders Gym / Tradebook", to: "/journal" }, { label: "Trading journal", to: "/journal" }, { label: "Strategy auditor", to: "/auditor" }, { label: "Calculators", to: "/calculators" }, { label: "Community", to: "/community" }] },
  { title: "Academy", links: [{ label: "Academy home", to: "/academy" }, { label: "Courses", to: "/courses" }, { label: "Webinars & masterclasses", to: "/webinars" }, { label: "Pricing", to: "/pricing" }] },
  { title: "Brokers & technology", links: [{ label: "Broker marketplace", to: "/marketplace" }, { label: "Broker services", to: "/brokers" }, { label: "IB & partnerships", to: "/partners" }, { label: "Affiliate programme", to: "/affiliate" }, { label: "Platforms & algorithms", to: "/platforms" }, { label: "MT4 / MT5 bridge", to: "/solutions/bridge" }, { label: "Liquidity solutions", to: "/b2b/liquidity" }, { label: "White-label solutions", to: "/b2b/white-label" }] },
  { title: "Company", links: [{ label: "About IFXTrades", to: "/about" }, { label: "Contact", to: "/contact" }, { label: "Consultation", to: "/consultation" }, { label: "Careers", to: "/careers" }] },
];

export const Footer: React.FC = () => (
  <footer className="border-t border-white/10 bg-[#080B10] text-slate-300">
    <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
      <div className="grid gap-10 border-b border-white/10 pb-10 lg:grid-cols-[.8fr_2.2fr]">
        <div className="max-w-sm">
          <Link to="/" aria-label="IFXTrades home" className="inline-flex items-center gap-2.5">
            <img src={BRANDING.logoUrl} alt="" className="h-9 w-auto max-w-[136px] object-contain" onError={(event) => { event.currentTarget.style.display = "none"; }} />
            <span className="text-lg font-semibold tracking-tight text-white">IFX<span className="text-[#D6B46A]">Trades</span></span>
          </Link>
          <p className="mt-5 text-sm leading-7 text-slate-400">A connected forex and prop-trading technology ecosystem: market intelligence, trader tools, education, broker services and partner operations.</p>
          <a href={`mailto:${BRANDING.supportEmail}`} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[#D6B46A] transition hover:text-white">{BRANDING.supportEmail}<ArrowUpRight className="h-4 w-4" /></a>
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 xl:grid-cols-5">
          {FOOTER_GROUPS.map(group => <div key={group.title}>
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-white">{group.title}</h2>
            <ul className="space-y-3">{group.links.map(link => <li key={link.to + link.label}><Link to={link.to} className="text-sm text-slate-400 transition hover:text-[#E6CA8B]">{link.label}</Link></li>)}</ul>
          </div>)}
        </div>
      </div>
      <div className="grid gap-3 border-b border-white/10 py-6 text-xs leading-6 text-slate-500 md:grid-cols-[.8fr_1.6fr]">
        <p className="font-medium text-slate-300">Independent technology and research. Not a broker.</p>
        <p>IFXTrades provides financial technology, market research and educational tools. It does not hold client funds or execute retail trading orders. Trading foreign exchange, CFDs and digital assets involves substantial risk and may result in loss of capital. Content and tools are informational and are not investment advice.</p>
      </div>
      <div className="flex flex-col gap-4 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} IFXTrades. All rights reserved.</span>
        <div className="flex flex-wrap gap-x-5 gap-y-2"><Link to="/privacy" className="transition hover:text-white">Privacy</Link><Link to="/terms" className="transition hover:text-white">Terms</Link><Link to="/risk" className="transition hover:text-white">Risk disclosure</Link><Link to="/cookies" className="transition hover:text-white">Cookies</Link></div>
      </div>
    </div>
  </footer>
);
