import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { BRANDING } from "../../constants/branding";

const FOOTER_GROUPS = [
  {
    title: "Custom algorithms",
    links: [
      { label: "Request a project review", to: "/solutions/custom" },
      { label: "Bespoke algo engineering", to: "/algorithms" },
      { label: "Risk auditor", to: "/auditor" },
      { label: "MT4 / MT5 integrations", to: "/solutions/bridge" },
    ],
  },
  {
    title: "Markets & research",
    links: [
      { label: "Economic calendar", to: "/calendar" },
      { label: "Market intelligence", to: "/intelligence" },
      { label: "Research & insights", to: "/research" },
      { label: "Market updates", to: "/blog" },
    ],
  },
  {
    title: "Trader tools",
    links: [
      { label: "Trading journal", to: "/journal" },
      { label: "Calculators", to: "/calculators" },
      { label: "Academy", to: "/academy" },
      { label: "Community", to: "/community" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About IFXTrades", to: "/about" },
      { label: "Broker services", to: "/brokers" },
      { label: "Partnerships", to: "/partners" },
      { label: "Contact", to: "/contact" },
    ],
  },
];

export const Footer: React.FC = () => (
  <footer className="border-t border-white/10 bg-[#06080D] text-slate-300">
    <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-10">
      <div className="grid gap-12 border-b border-white/10 pb-12 lg:grid-cols-[1.35fr_2fr]">
        <div className="max-w-md space-y-5">
          <Link to="/" aria-label="IFXTrades home" className="inline-flex items-center gap-3">
            <img src={BRANDING.logoUrl} alt="" className="h-10 w-auto max-w-[150px] object-contain" onError={(event) => { event.currentTarget.style.display = "none"; }} />
            <span className="text-xl font-semibold tracking-tight text-white">IFX<span className="text-[#D4AF37]">Trades</span></span>
          </Link>
          <p className="text-sm leading-7 text-slate-400">
            Institutional forex intelligence, quantitative market research, and broker growth technology infrastructure.
          </p>
          <div className="font-mono text-xs text-slate-500">
            Dubai • Bangkok • London • Singapore | Est. 2018
          </div>
          <a href={`mailto:${BRANDING.supportEmail}`} className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37] hover:text-white">
            {BRANDING.supportEmail}<ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-white">{group.title}</h2>
              <ul className="space-y-3">
                {group.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-sm text-slate-400 transition hover:text-[#D4AF37]">{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 border-b border-white/10 py-7 text-xs leading-6 text-slate-500 md:grid-cols-[1fr_1.4fr]">
        <p className="font-medium text-slate-300">Independent technology and research. Non-broker status.</p>
        <p>
          IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer. Trading foreign exchange, CFDs and digital assets involves substantial risk and may result in loss of capital. Research, tools and educational material are informational and are not investment advice.
        </p>
      </div>

      <div className="flex flex-col gap-4 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} IFXTrades. All rights reserved. Dubai • Bangkok • London • Singapore.</span>
        <div className="flex flex-wrap gap-5">
          <Link to="/privacy" className="hover:text-white">Privacy</Link>
          <Link to="/terms" className="hover:text-white">Terms</Link>
          <Link to="/risk" className="hover:text-white">Risk disclosure</Link>
          <Link to="/cookies" className="hover:text-white">Cookies</Link>
        </div>
      </div>
    </div>
  </footer>
);
