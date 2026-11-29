import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { BRANDING } from "../../constants/branding";

interface FooterLink {
  label: string;
  to: string;
}

interface FooterGroup {
  title: string;
  links: FooterLink[];
}

const FOOTER_GROUPS: FooterGroup[] = [
  {
    title: "Custom algorithms",
    links: [
      { label: "Request a project review", to: "/solutions/custom" },
      { label: "Bespoke algo engineering", to: "/algorithms" },
      { label: "Strategy risk auditor", to: "/auditor" },
      { label: "Pricing & $10 Pass", to: "/pricing" },
    ],
  },
  {
    title: "Markets & research",
    links: [
      { label: "Economic calendar", to: "/calendar" },
      { label: "Market intelligence", to: "/intelligence" },
      { label: "Research & Academy", to: "/academy" },
      { label: "Webinars", to: "/webinars" },
    ],
  },
  {
    title: "Trader tools",
    links: [
      { label: "Tradebook & diary", to: "/journal" },
      { label: "Calculators", to: "/calculators" },
      { label: "Risk auditor", to: "/auditor" },
      { label: "Community", to: "/community" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About IFXTrades", to: "/about" },
      { label: "Broker directory", to: "/brokers" },
      { label: "Partnerships", to: "/partners" },
      { label: "Contact", to: "/contact" },
    ],
  },
];

export const Footer: React.FC = () => (
  <footer className="border-t border-white/10 bg-[#06080D] text-[#CBD5E1]">
    <div className="mx-auto max-w-[1440px] px-5 py-16 sm:px-8 lg:px-10">
      <div className="grid gap-12 border-b border-white/10 pb-12 lg:grid-cols-[1.35fr_2fr]">
        <div className="max-w-md space-y-5">
          <Link to="/" aria-label="IFXTrades home" className="inline-flex items-center">
            <span className="text-xl font-bold tracking-tight text-[#F8FAFC]">
              IFX<span className="text-[#D4AF37]">Trades</span>
            </span>
          </Link>
          <p className="text-sm leading-7 text-[#CBD5E1]">
            Independent digital financial software and market research publisher providing Tradebook analytics, custom MQL4/MQL5/Python engineering, quantitative risk tools, and broker comparison infrastructure.
          </p>
          <div className="font-mono text-xs text-slate-300">
            Independent Market Intelligence &amp; Quant Tools | Est. 2018
          </div>
          <a
            href={`mailto:${BRANDING.supportEmail}`}
            className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37] transition-colors hover:text-[#F8FAFC]"
          >
            {BRANDING.supportEmail}
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#F8FAFC]">
                {group.title}
              </h2>
              <ul className="space-y-3">
                {group.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="text-sm text-[#CBD5E1] transition hover:text-[#D4AF37]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 pt-6 text-xs leading-6 text-slate-300">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-slate-400">
            &copy; {new Date().getFullYear()} IFXTrades | Independent financial software &amp; research publisher (non-broker). Est. 2018.
          </span>
          <nav aria-label="Legal and compliance" className="flex flex-wrap gap-5 text-[#CBD5E1]">
            <Link to="/privacy" className="transition-colors hover:text-[#D4AF37]">
              Privacy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-[#D4AF37]">
              Terms
            </Link>
            <Link to="/risk" className="transition-colors hover:text-[#D4AF37]">
              Risk Disclosure
            </Link>
            <Link to="/cookies" className="transition-colors hover:text-[#D4AF37]">
              Cookie Policy
            </Link>
          </nav>
        </div>

        <details className="border-t border-white/[0.06] pt-3 text-[11px] text-slate-400">
          <summary className="cursor-pointer select-none font-mono text-[10px] uppercase tracking-wider text-[#D4AF37] hover:text-[#F8FAFC]">
            Full Regulatory &amp; Affiliate Disclosure
          </summary>
          <div className="mt-2.5 space-y-2 leading-relaxed text-slate-400">
            <p>
              IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, store broker investor passwords, execute retail orders, or act as a broker-dealer. Trading foreign exchange, CFDs, and digital assets involves substantial risk and may result in loss of capital.
            </p>
            <p>
              Broker directory listings, comparison placements, sponsored webinars, and outbound partner links may generate commercial sponsorship, affiliate, or Master-IB compensation. Commercial relationships never alter objective Tradebook analytics or risk formulas.{" "}
              <Link to="/terms#affiliate-disclosure" className="text-[#D4AF37] underline">
                Full terms &amp; disclosures
              </Link>
            </p>
          </div>
        </details>
      </div>
    </div>
  </footer>
);

