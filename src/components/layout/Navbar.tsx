import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, ChevronDown, Menu, X, User, LogOut } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { BRANDING } from "../../constants/branding";

const NAV_GROUPS = [
  { name: "Markets", links: [
    { label: "Market intelligence", path: "/intelligence", description: "Market context and available quotes" },
    { label: "Broker research", path: "/broker-research", description: "Evidence-led profiles and factual comparisons" },
    { label: "Broker research", path: "/broker-research", description: "Evidence-led profiles and factual comparisons" },
    { label: "Economic calendar", path: "/calendar", description: "Scheduled macroeconomic events" },
    { label: "Research desk", path: "/research", description: "Research and market commentary" },
    { label: "Market updates", path: "/blog", description: "Latest published insights" },
    { label: "Broker directory", path: "/marketplace", description: "Provider listings and due-diligence tools" }
  ]},
  { name: "Trader tools", links: [
    { label: "Trading journal", path: "/journal", description: "Record and review trading decisions" },
    { label: "Strategy auditor", path: "/auditor", description: "Review strategy assumptions" },
    { label: "Calculators", path: "/calculators", description: "Position and risk calculations" },
    { label: "Trading platforms", path: "/platforms", description: "Platform and workflow information" }
  ]},
  { name: "Learn", links: [
    { label: "IFX Academy", path: "/academy", description: "Structured learning resources" },
    { label: "Courses", path: "/courses", description: "Browse available courses" },
    { label: "Webinars", path: "/webinars", description: "Sessions and event information" },
    { label: "Community", path: "/community", description: "Community and discussion" }
  ]},
  { name: "Business", links: [
    { label: "Business solutions", path: "/solutions", description: "Technology and service enquiries" },
    { label: "Broker services", path: "/brokers", description: "Broker-focused business pathways" },
    { label: "Partnerships", path: "/partners", description: "Explore partnership opportunities" },
    { label: "Liquidity", path: "/b2b/liquidity", description: "Liquidity-related enquiries" }
  ]},
  { name: "Company", links: [
    { label: "About IFXTrades", path: "/about", description: "Company information and approach" },
    { label: "Contact", path: "/contact", description: "Contact the team" },
    { label: "Careers", path: "/careers", description: "Career opportunities" }
  ]}
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const location = useLocation();

  const isActivePath = (path: string) =>
    location.pathname === path || location.pathname.startsWith(path + "/");
  const groupIsActive = (group: typeof NAV_GROUPS[number]) =>
    group.links.some((link) => isActivePath(link.path));

  useEffect(() => {
    setIsOpen(false);
    setActiveGroup(null);
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen && !activeGroup) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setActiveGroup(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, activeGroup]);

  const openAuth = (mode: "signin" | "signup") => {
    window.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
  };

  return (
    <header className="ifx-site-header">
      <div className="ifx-site-header-inner">
        <Link to="/" className="ifx-wordmark" aria-label={BRANDING.name + " home"}>
          <img src={BRANDING.logoUrl} alt="" />
          <span>TRADES</span>
        </Link>

        <nav className="ifx-primary-nav" aria-label="Primary navigation">
          {NAV_GROUPS.map((group) => (
            <div className="ifx-nav-group" key={group.name}>
              <button
                type="button"
                className={"ifx-nav-trigger" + (groupIsActive(group) ? " is-active" : "")}
                aria-expanded={activeGroup === group.name}
                aria-controls={"ifx-nav-" + group.name.toLowerCase().replace(/\s+/g, "-")}
                onClick={() => setActiveGroup((current) => current === group.name ? null : group.name)}
              >
                {group.name}<ChevronDown size={13} />
              </button>
              {activeGroup === group.name && (
                <div className="ifx-nav-dropdown" id={"ifx-nav-" + group.name.toLowerCase().replace(/\s+/g, "-")}>
                  {group.links.map((link) => (
                    <Link key={link.path} to={link.path} onClick={() => setActiveGroup(null)}>
                      <strong>{link.label}</strong><span>{link.description}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="ifx-header-actions">
          {user ? (
            <>
              <Link to="/journal" className="ifx-header-account"><User size={15} /><span>Workspace</span></Link>
              <button type="button" className="ifx-header-logout" onClick={() => void logout()} aria-label="Sign out"><LogOut size={15} /></button>
            </>
          ) : (
            <>
              <button type="button" className="ifx-header-signin" onClick={() => openAuth("signin")}>Sign in</button>
              <Link to="/journal" className="ifx-header-cta">Open workspace <ArrowUpRight size={15} /></Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="ifx-mobile-toggle"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={isOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={isOpen}
          aria-controls="ifx-mobile-navigation"
        >
          {isOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      {isOpen && (
        <nav id="ifx-mobile-navigation" className="ifx-mobile-navigation" aria-label="Mobile navigation">
          {NAV_GROUPS.map((group) => (
            <section className="ifx-mobile-nav-group" key={group.name}>
              <h2>{group.name}</h2>
              {group.links.map((link) => (
                <Link key={link.path} to={link.path} aria-current={isActivePath(link.path) ? "page" : undefined}>
                  {link.label}<ArrowUpRight size={14} />
                </Link>
              ))}
            </section>
          ))}
          {!user && <button type="button" onClick={() => openAuth("signin")}>Sign in</button>}
        </nav>
      )}
    </header>
  );
};

export default Navbar;
