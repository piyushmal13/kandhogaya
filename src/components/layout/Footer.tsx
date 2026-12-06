import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { BRANDING } from "../../constants/branding";
import { getAttribution } from "../../lib/attribution";
import { useLanguage, type LanguageCode } from "../../contexts/LanguageContext";
import { useTheme, type ThemeMode } from "../../contexts/ThemeContext";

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

const LOCALE_OPTIONS: Array<{ code: LanguageCode; label: string; to: string }> = [
  { code: "en", label: "English", to: "/" },
  { code: "ar", label: "العربية MENA", to: "/ar" },
  { code: "zh-hans", label: "简体中文", to: "/zh-hans" },
  { code: "de", label: "Deutsch", to: "/de" },
  { code: "fr", label: "Français", to: "/fr" },
  { code: "es", label: "Español", to: "/es" },
  { code: "hi", label: "हिन्दी", to: "/hi" },
];

export const Footer: React.FC = () => {
  const [subEmail, setSubEmail] = useState("");
  const [subState, setSubState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const { language, setLanguage } = useLanguage();
  const { mode, setMode } = useTheme();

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
    <footer className="fi-footer border-t border-white/[0.08] bg-[#05070B] text-[#D1D5DB]">
      <div className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6 lg:px-10">
        <div className="grid gap-12 border-b border-white/[0.08] pb-12 lg:grid-cols-[1.35fr_2fr]">
          <div className="max-w-md space-y-4">
            <Link to="/" aria-label="IFXTrades home" className="inline-flex items-center">
              <span className="text-lg font-semibold tracking-[-0.02em] text-[#F8FAFC]">
                IFX<span className="text-[#D4AF37]">Trades</span>
              </span>
            </Link>

            <p className="text-sm leading-relaxed text-[#D1D5DB]">
              Independent financial technology software and market research publisher providing Crypto &amp; FX Tradebook analytics, custom MQL4/MQL5/Python engineering, quantitative risk calculators, and macro briefings.
            </p>

            <div className="text-xs text-[#9CA3AF] tabular-nums">
              Independent Market Intelligence &amp; Quant Tools · Est. 2018
            </div>

            <a
              href={`mailto:${BRANDING.supportEmail}`}
              className="inline-flex items-center gap-2 text-sm font-medium text-[#D4AF37] transition-colors duration-150 hover:text-[#E6C25A]"
            >
              <span>{BRANDING.supportEmail}</span>
              <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
            </a>

            <div className="pt-2">
              <div className="mb-2 text-sm font-medium text-[#F8FAFC]">
                Daily morning brief and catalyst alerts
              </div>
              {subState === "done" ? (
                <div className="inline-flex items-center gap-2 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-2 text-xs font-medium text-[#10B981]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>Subscribed. Check your inbox before London open</span>
                </div>
              ) : (
                <form onSubmit={handleFooterSubscribe} className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="email"
                    required
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    placeholder="name@company.com"
                    aria-label="Email for daily market brief"
                    className="h-9 flex-1 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={subState === "loading"}
                    className="fi-btn-gold h-9 shrink-0 rounded-lg bg-[#D4AF37] px-4 text-xs font-medium text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:opacity-60"
                  >
                    {subState === "loading" ? "Joining..." : "Subscribe"}
                  </button>
                </form>
              )}
              {subState === "error" && (
                <p className="mt-2 text-xs text-rose-400">Please enter a valid email address.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.title}>
                <h2 className="mb-4 text-sm font-medium text-[#F8FAFC]">{group.title}</h2>
                <ul className="space-y-2.5">
                  {group.links.map((link) => (
                    <li key={`${group.title}-${link.to}`}>
                      <Link
                        to={link.to}
                        className="text-sm text-[#D1D5DB] transition-colors duration-150 hover:text-[#E6C25A]"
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

        <div className="space-y-4 pt-6 text-xs leading-relaxed text-[#D1D5DB]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[#9CA3AF]">Languages</span>
              {LOCALE_OPTIONS.map((loc) => (
                <Link
                  key={loc.code}
                  to={loc.to}
                  onClick={() => setLanguage(loc.code)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                    language === loc.code
                      ? "border-[#D4AF37]/45 bg-[#D4AF37]/12 text-[#E6C25A]"
                      : "border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                  }`}
                >
                  {loc.label}
                </Link>
              ))}
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Color theme mode">
              <span className="text-xs font-medium text-[#9CA3AF] mr-1">Appearance</span>
              {(
                [
                  { id: "system", label: "Phone Auto" },
                  { id: "obsidian", label: "Dark" },
                  { id: "pearl", label: "Light" },
                ] as ReadonlyArray<{ id: ThemeMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer ${
                    mode === opt.id
                      ? "border-[#D4AF37]/45 bg-[#D4AF37]/12 text-[#E6C25A]"
                      : "border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[#9CA3AF] tabular-nums">
              &copy; {new Date().getFullYear()} IFXTrades · Financial technology &amp; research publisher (non-broker) · Est. 2018
            </span>
            <nav aria-label="Legal and compliance" className="flex flex-wrap gap-5 font-medium text-[#F8FAFC]">
              <a
                href="https://www.trustpilot.com/review/ifxtrades.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[#10B981] transition-colors duration-150 hover:text-[#E6C25A]"
              >
                <span>Trustpilot Reviews</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
              </a>
              <Link to="/privacy" className="transition-colors duration-150 hover:text-[#E6C25A]">
                Privacy
              </Link>
              <Link to="/terms" className="transition-colors duration-150 hover:text-[#E6C25A]">
                Terms
              </Link>
              <Link to="/risk" className="transition-colors duration-150 hover:text-[#E6C25A]">
                Risk Disclosure
              </Link>
              <Link to="/cookies" className="transition-colors duration-150 hover:text-[#E6C25A]">
                Cookie Policy
              </Link>
            </nav>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0B101B] p-4 space-y-2">
            <p className="text-xs leading-relaxed text-[#D1D5DB]">
              IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
            </p>
            <details className="text-xs text-[#9CA3AF]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 pt-1 font-medium text-[#F8FAFC] hover:text-[#E6C25A] transition-colors duration-150">
                <span>Affiliate &amp; risk disclosure</span>
                <span className="text-[#D4AF37]">View notice</span>
              </summary>
              <div className="mt-3 space-y-2 border-t border-white/[0.08] pt-3 leading-relaxed text-[#D1D5DB]">
                <p>
                  Trading foreign exchange, CFDs, and digital assets involves substantial risk and may result in loss of capital.
                </p>
                <p>
                  Broker directory listings, comparison placements, sponsored webinars, and outbound partner links may generate commercial sponsorship, affiliate, or Master-IB compensation. Commercial relationships never alter objective Tradebook analytics or risk formulas.{" "}
                  <Link
                    to="/terms#affiliate-disclosure"
                    className="font-medium text-[#E6C25A] underline hover:text-[#F8FAFC]"
                  >
                    Read full Terms &amp; Disclosures
                  </Link>
                </p>
              </div>
            </details>
          </div>
        </div>
      </div>
    </footer>
  );
};
