import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, X, User, LogOut } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { BRANDING } from "../../constants/branding";

const NAV_LINKS = [
  { name: "Markets", path: "/intelligence" },
  { name: "Calendar", path: "/calendar" },
  { name: "Trading tools", path: "/journal" },
  { name: "Research", path: "/research" },
  { name: "Education", path: "/academy" },
  { name: "Company", path: "/about" }
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();

  const isActivePath = (path: string) =>
    location.pathname === path || location.pathname.startsWith(path + "/");

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const openAuth = (mode: "signin" | "signup") => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ifx:open-auth", { detail: { mode } }));
    }
  };

  return (
    <header className="ifx-site-header">
      <div className="ifx-site-header-inner">
        <Link to="/" className="ifx-wordmark" aria-label={BRANDING.name + " home"}>
          <img src={BRANDING.logoUrl} alt="" />
          <span>TRADES</span>
        </Link>

        <nav className="ifx-primary-nav" aria-label="Primary navigation">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              aria-current={isActivePath(link.path) ? "page" : undefined}
              className={isActivePath(link.path) ? "is-active" : ""}
            >
              {link.name}
            </Link>
          ))}
        </nav>

        <div className="ifx-header-actions">
          {user ? (
            <>
              <Link to="/journal" className="ifx-header-account">
                <User size={15} />
                <span>Workspace</span>
              </Link>
              <button type="button" className="ifx-header-logout" onClick={() => void logout()} aria-label="Sign out">
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <>
              <button type="button" className="ifx-header-signin" onClick={() => openAuth("signin")}>Sign in</button>
              <Link to="/journal" className="ifx-header-cta">
                Open workspace <ArrowUpRight size={15} />
              </Link>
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
          {NAV_LINKS.map((link) => (
            <Link
              key={link.path}
              to={link.path}
              aria-current={isActivePath(link.path) ? "page" : undefined}
              className={isActivePath(link.path) ? "is-active" : ""}
            >
              {link.name}<ArrowUpRight size={14} />
            </Link>
          ))}
          <Link to="/solutions" className="ifx-mobile-business-link">For brokers and partners</Link>
          {!user && <button type="button" onClick={() => openAuth("signin")}>Sign in</button>}
        </nav>
      )}
    </header>
  );
};

export default Navbar;
