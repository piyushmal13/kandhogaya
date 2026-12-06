import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { BRANDING } from "../../constants/branding";
import { getAttribution } from "../../lib/attribution";
import { useLanguage, type LanguageCode } from "../../contexts/LanguageContext";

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
      { label: "Partnerships", to: "/partners" },
      { label: "Contact", to: "/contact" },
      { label: "Pricing & $10 Pass", to: "/pricing" },
    ],
  },
];

export const Footer: React.FC = () => {
  const [subEmail, setSubEmail] = useState("");
  const [subState, setSubState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const { language, setLanguage } = useLanguage();

  const handleFooterSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    setSubState("loading");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: subEmail.trim(),
          segment: "FX & Gold Desk",
          source_page: typeof window !== "undefined" ? window.location.pathname : "/",
          attribution: getAttribution(),
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSubState("done");
        setSubEmail("");
      } else {
        setSubState("error");
      }
    } catch {
      setSubState("error");
    }
  };

  return (
  <footer className="fi-footer border-t border-[#D4AF37]/20 bg-[#06080D] text-[#CBD5E1]">
    <div className="mx-auto max-w-[1440px] px-5 py-14 sm:px-8 lg:px-10">
      <div className="grid gap-10 border-b border-white/10 pb-10 lg:grid-cols-[1.35fr_2fr]">
        <div className="max-w-md space-y-4">
          <Link to="/" aria-label="IFXTrades home" className="inline-flex items-center">
            <span className="text-xl font-extrabold tracking-tight text-[#F8FAFC]">
              IFX<span className="text-[#D4AF37]">Trades</span>
            </span>
          </Link>
          <p className="text-sm leading-7 text-[#CBD5E1]">
            Independent digital financial software and market research publisher providing Crypto &amp; FX Tradebook analytics, custom MQL4/MQL5/Python engineering, quantitative risk calculators, and institutional macro research.
          </p>
          <div className="font-mono text-xs font-medium text-[#CBD5E1]">
            Independent Market Intelligence &amp; Quant Tools | Est. 2018
          </div>
          <a
            href={`mailto:${BRANDING.supportEmail}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#D4AF37] transition-colors hover:text-[#F8FAFC]"
          >
            {BRANDING.supportEmail}
            <ArrowUpRight className="h-4 w-4" />
          </a>
          <div className="pt-2">
            <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#F8FAFC] mb-2">
              Daily Morning Brief &amp; Catalyst Alerts — Free
            </div>
            {subState === "done" ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" /> Subscribed. Check your inbox before London open.
              </div>
            ) : (
              <form onSubmit={handleFooterSubscribe} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="email"
                  required
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="trader@desk.com"
                  aria-label="Email for daily market brief"
                  className="h-9 flex-1 rounded-lg border border-white/15 bg-[#0D121D] px-3 text-xs text-[#F8FAFC] placeholder:text-[#94A3B8] focus:border-[#D4AF37] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={subState === "loading"}
                  className="fi-btn-gold h-9 shrink-0 rounded-lg bg-[#D4AF37] px-4 text-xs font-bold text-[#06080D] hover:brightness-110 transition cursor-pointer disabled:opacity-60"
                >
                  {subState === "loading" ? "Joining..." : "Subscribe"}
                </button>
              </form>
            )}
            {subState === "error" && (
              <p className="mt-1.5 text-[11px] text-rose-400">Please enter a valid email address.</p>
            )}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {FOOTER_GROUPS.map((group) => (
            <div key={group.title}>
              <h2 className="mb-3.5 text-xs font-bold uppercase tracking-[0.16em] text-[#F8FAFC]">
                {group.title}
              </h2>
              <ul className="space-y-2.5">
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

      <div className="space-y-3 pt-5 text-xs leading-6 text-[#CBD5E1]">
        <div className="flex flex-wrap items-center gap-2 pb-2 text-[11px]">
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D4AF37]">Regions &amp; Languages:</span>
          {([
            { code: "en", label: "English", to: "/" },
            { code: "ar", label: "العربية MENA", to: "/ar" },
            { code: "zh-hans", label: "简体中文", to: "/zh-hans" },
            { code: "de", label: "Deutsch", to: "/de" },
            { code: "fr", label: "Français", to: "/fr" },
            { code: "es", label: "Español", to: "/es" },
            { code: "hi", label: "हिन्दी", to: "/hi" },
          ] as Array<{ code: LanguageCode; label: string; to: string }>).map((loc) => (
            <Link
              key={loc.code}
              to={loc.to}
              onClick={() => setLanguage(loc.code)}
              className={`rounded-md border px-2 py-0.5 font-medium transition-colors ${
                language === loc.code
                  ? "border-[#D4AF37] text-[#D4AF37] bg-[#D4AF37]/15"
                  : "border-white/15 text-[#CBD5E1] hover:border-[#D4AF37] hover:text-[#F8FAFC]"
              }`}
            >
              {loc.label}
            </Link>
          ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <span>
            &copy; {new Date().getFullYear()} IFXTrades | Financial technology &amp; research publisher (non-broker). Est. 2018.
          </span>
          <nav aria-label="Legal and compliance" className="flex flex-wrap gap-5 font-medium text-[#F8FAFC]">
            <a
              href="https://www.trustpilot.com/review/ifxtrades.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-emerald-400 font-semibold transition-colors hover:text-[#D4AF37]"
            >
              Trustpilot Reviews <ArrowUpRight className="h-3 w-3" />
            </a>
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

        {/* Compact Expandable Disclosure Key Bar */}
        <details className="rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] px-4 py-2.5 text-[11px] text-[#CBD5E1]">
          <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#F8FAFC]">
            <span>
              Regulatory &amp; Affiliate Disclosure · Zero Funds Held · Non-Custodial Infrastructure
            </span>
            <span className="text-[#D4AF37] underline">View / Expand Full Notice</span>
          </summary>
          <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-[#CBD5E1]">
            <p>
              IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer. Trading foreign exchange, CFDs, and digital assets involves substantial risk and may result in loss of capital.
            </p>
            <p>
              Broker directory listings, comparison placements, sponsored webinars, and outbound partner links may generate commercial sponsorship, affiliate, or Master-IB compensation. Commercial relationships never alter objective Tradebook analytics or risk formulas.{" "}
              <Link to="/terms#affiliate-disclosure" className="font-semibold text-[#D4AF37] underline hover:text-[#F8FAFC]">
                Read full Terms &amp; Disclosures on-site
              </Link>
            </p>
          </div>
        </details>
      </div>
    </div>
  </footer>
  );
};

