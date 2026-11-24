import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { BRANDING } from "../../constants/branding";

const FOOTER_GROUPS = [
  {
    title: "Markets",
    links: [
      { label: "Market intelligence", to: "/intelligence" },
      { label: "Economic calendar", to: "/calendar" },
      { label: "Research", to: "/research" },
      { label: "Market commentary", to: "/blog" }
    ]
  },
  {
    title: "Trader tools",
    links: [
      { label: "Trading journal", to: "/journal" },
      { label: "Strategy auditor", to: "/auditor" },
      { label: "Calculators", to: "/calculators" },
      { label: "Trading platforms", to: "/platforms" }
    ]
  },
  {
    title: "Company",
    links: [
      { label: "About IFXTrades", to: "/about" },
      { label: "Education", to: "/academy" },
      { label: "Contact", to: "/contact" },
      { label: "Careers", to: "/careers" }
    ]
  },
  {
    title: "Business",
    links: [
      { label: "Broker solutions", to: "/brokers" },
      { label: "Technology solutions", to: "/solutions" },
      { label: "Partnerships", to: "/partners" },
      { label: "Institutional enquiries", to: "/contact" }
    ]
  }
];

export const Footer: React.FC = () => (
  <footer className="ifx-site-footer">
    <div className="ifx-footer-main">
      <div className="ifx-footer-intro">
        <Link to="/" className="ifx-wordmark ifx-wordmark-footer" aria-label={BRANDING.name + " home"}>
          <img src={BRANDING.logoUrl} alt="" />
          <span>TRADES</span>
        </Link>
        <p>
          Market information, practical trading tools, research and education for active traders.
          Separate pathways are available for brokers and financial businesses.
        </p>
        <a className="ifx-footer-email" href={"mailto:" + BRANDING.supportEmail}>{BRANDING.supportEmail}</a>
      </div>

      {FOOTER_GROUPS.map((group) => (
        <div className="ifx-footer-group" key={group.title}>
          <h2>{group.title}</h2>
          {group.links.map((link) => (
            <Link key={link.to + link.label} to={link.to}>
              {link.label}<ArrowUpRight size={12} />
            </Link>
          ))}
        </div>
      ))}
    </div>

    <div className="ifx-footer-legal">
      <p>
        Trading involves risk and may not be suitable for everyone. Market information is provided
        for general informational purposes and is not investment advice. Data availability, timing
        and coverage depend on the relevant provider.
      </p>
      <div className="ifx-footer-legal-links">
        <Link to="/risk">Risk disclosure</Link>
        <Link to="/terms">Terms</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/cookies">Cookies</Link>
      </div>
      <span>© {new Date().getFullYear()} IFXTrades. All rights reserved.</span>
    </div>
  </footer>
);

export default Footer;
