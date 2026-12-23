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
    title: "Markets & Research",
    links: [
      { label: "Markets", to: "/intelligence" },
      { label: "Calendar", to: "/calendar" },
      { label: "Research & Desk Blog", to: "/blog" },
      { label: "Academy library", to: "/academy" },
    ],
  },
  {
    title: "Tradebook & Tools",
    links: [
      { label: "Tradebook", to: "/journal" },
      { label: "Calculators", to: "/calculators" },
      { label: "Strategy Risk Auditor", to: "/auditor" },
      { label: "Webinars", to: "/webinars" },
    ],
  },
  {
    title: "Strategy Research",
    links: [
      { label: "Algo Studio", to: "/algorithms/studio" },
      { label: "Developer & MCP", to: "/developer" },
      { label: "Request a Project Review", to: "/algorithms#project-review" },
      { label: "Pricing", to: "/pricing" },
      { label: "Trader Community", to: "/community" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About IFXTrades", to: "/about" },
      { label: "Broker Partnerships", to: "/partners" },
      { label: "Search Archive", to: "/search" },
      { label: "Contact", to: "/contact" },
    ],
  },
];

const LOCALE_OPTIONS: Array<{ code: LanguageCode; short: string; label: string; to: string }> = [
  { code: "en", short: "EN", label: "English", to: "/" },
  { code: "ar", short: "AR", label: "العربية MENA", to: "/ar" },
  { code: "zh-hans", short: "ZH", label: "简体中文", to: "/zh-hans" },
  { code: "de", short: "DE", label: "Deutsch", to: "/de" },
  { code: "fr", short: "FR", label: "Français", to: "/fr" },
  { code: "es", short: "ES", label: "Español", to: "/es" },
  { code: "hi", short: "HI", label: "हिन्दी", to: "/hi" },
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
    <footer className="fi-footer border-t border-white/[0.08] bg-[#05070B] text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:bg-[#EBF0F7] [[data-theme=pearl]_&]:text-[#334155]">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
        <div className="grid gap-12 border-b border-white/[0.08] pb-12 lg:grid-cols-[1.35fr_2fr] [[data-theme=pearl]_&]:border-slate-900/10">
          <div className="min-w-0 max-w-md space-y-4">
            <Link to="/" aria-label="IFXTrades home" className="inline-flex min-h-[40px] items-center gap-2 py-1">
              <img
                src={BRANDING.logoUrl}
                alt="IFX"
                width={32}
                height={32}
                decoding="async"
                className="h-8 w-8 shrink-0 rounded-lg object-contain"
              />
              <span className="text-[19px] font-semibold leading-none tracking-[-0.02em] text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">
                Trades
              </span>
            </Link>

            <p className="text-sm leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">
              Independent financial technology software and market research publisher providing Crypto &amp; FX Tradebook analytics, custom MQL4/MQL5/Python engineering, quantitative risk calculators, and macro briefings.
            </p>

            <div className="text-xs text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-[#475569]">
              Independent Market Intelligence &amp; Quant Tools · Est. 2018
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={`mailto:${BRANDING.supportEmail}`}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-medium text-[#D4AF37] transition-colors duration-150 hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
              >
                <span>{BRANDING.supportEmail}</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
              </a>
              <a
                href={BRANDING.whatsappCommunityUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 py-2 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
              >
                <span>WhatsApp Community</span>
                <ArrowUpRight className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]" strokeWidth={1.5} />
              </a>
              <a
                href={BRANDING.telegramChannelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 py-2 text-xs font-medium text-[#D1D5DB] transition-colors duration-150 hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
              >
                <span>Telegram Channel</span>
                <ArrowUpRight className="h-4 w-4 text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]" strokeWidth={1.5} />
              </a>
            </div>

            <div className="pt-2">
              <div className="mb-2 text-sm font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
                Daily morning brief and catalyst alerts
              </div>
              {subState === "done" ? (
                <div className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#10B981]/35 bg-[#10B981]/10 px-3 py-2 text-xs font-medium text-[#10B981] [[data-theme=pearl]_&]:border-[#047857]/35 [[data-theme=pearl]_&]:text-[#047857]">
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
                    className="h-10 flex-1 rounded-lg border border-white/[0.08] bg-[#0B101B] px-3 text-base sm:text-xs text-[#F8FAFC] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none [[data-theme=pearl]_&]:border-slate-900/18 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:placeholder:text-[#475569]"
                  />
                  <button
                    type="submit"
                    disabled={subState === "loading"}
                    className="fi-btn-gold h-10 shrink-0 rounded-lg bg-[#D4AF37] px-4 text-xs font-semibold text-[#05070B] transition-colors duration-150 hover:bg-[#E6C25A] cursor-pointer disabled:opacity-60"
                  >
                    {subState === "loading" ? "Subscribing" : "Subscribe"}
                  </button>
                </form>
              )}
              {subState === "error" && (
                <p role="alert" className="mt-2 text-xs text-rose-400 [[data-theme=pearl]_&]:text-[#BE123C]">
                  Please enter a valid email address.
                </p>
              )}
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-6 sm:grid-cols-4 sm:gap-8">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.title} className="min-w-0">
                <h2 className="mb-2 text-sm font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">{group.title}</h2>
                <ul className="space-y-0.5">
                  {group.links.map((link) => (
                    <li key={`${group.title}-${link.to}`}>
                      <Link
                        to={link.to}
                        className="inline-flex min-h-[40px] items-center py-1 text-sm text-[#D1D5DB] transition-colors duration-150 hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#7C5806]"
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

        <div className="space-y-4 pt-6 text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">
          <details className="w-fit"><summary className="cursor-pointer py-1 text-xs font-medium">Language · {LOCALE_OPTIONS.find(loc => loc.code === language)?.label}</summary><nav aria-label="Language selector" className="flex flex-wrap items-center gap-1 py-1">

            {LOCALE_OPTIONS.map((loc) => {
              const active = language === loc.code;
              return (
                <Link
                  key={loc.code}
                  to={loc.to}
                  aria-current={active ? "true" : undefined}
                  onClick={() => setLanguage(loc.code)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors duration-150 ${
                    active
                      ? "border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#E6C25A] [[data-theme=pearl]_&]:border-[#9A6F0C]/50 [[data-theme=pearl]_&]:text-[#7C5806]"
                      : "border-white/[0.08] bg-[#0B101B] text-[#D1D5DB] hover:border-[#D4AF37]/45 hover:text-[#F8FAFC] [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:text-[#334155] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                  }`}
                >
                  <span className="font-mono text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]">
                    {loc.short}
                  </span>
                  <span>{loc.label}</span>
                </Link>
              );
            })}
          </nav></details>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[#9CA3AF] tabular-nums [[data-theme=pearl]_&]:text-[#475569]">
              &copy; {new Date().getFullYear()} IFXTrades · Financial technology &amp; research publisher (non-broker) · Est. 2018
            </span>
            <nav aria-label="Legal and compliance" className="flex flex-wrap gap-x-5 gap-y-1 font-medium text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#0F172A]">
              <a
                href="https://www.trustpilot.com/review/ifxtrades.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 text-[#10B981] transition-colors duration-150 hover:text-[#E6C25A] [[data-theme=pearl]_&]:text-[#047857] [[data-theme=pearl]_&]:hover:text-[#7C5806]"
              >
                <span>Trustpilot Reviews</span>
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
              </a>
              <Link to="/privacy" className="inline-flex min-h-[40px] items-center transition-colors duration-150 hover:text-[#E6C25A] [[data-theme=pearl]_&]:hover:text-[#7C5806]">
                Privacy
              </Link>
              <Link to="/terms" className="inline-flex min-h-[40px] items-center transition-colors duration-150 hover:text-[#E6C25A] [[data-theme=pearl]_&]:hover:text-[#7C5806]">
                Terms
              </Link>
              <Link to="/risk" className="inline-flex min-h-[40px] items-center transition-colors duration-150 hover:text-[#E6C25A] [[data-theme=pearl]_&]:hover:text-[#7C5806]">
                Risk Disclosure
              </Link>
              <Link to="/cookies" className="inline-flex min-h-[40px] items-center transition-colors duration-150 hover:text-[#E6C25A] [[data-theme=pearl]_&]:hover:text-[#7C5806]">
                Cookie Policy
              </Link>
            </nav>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0B101B] p-4 space-y-2 [[data-theme=pearl]_&]:border-slate-900/12 [[data-theme=pearl]_&]:bg-white">
            <p className="text-xs leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:text-[#334155]">
              IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer.
            </p>
            <details className="text-xs text-[#9CA3AF] [[data-theme=pearl]_&]:text-[#475569]">
              <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-2 font-medium text-[#F8FAFC] hover:text-[#E6C25A] transition-colors duration-150 [[data-theme=pearl]_&]:text-[#0F172A] [[data-theme=pearl]_&]:hover:text-[#7C5806]">
                <span>Affiliate &amp; risk disclosure</span>
                <span className="text-[#D4AF37] [[data-theme=pearl]_&]:text-[#7C5806]">View notice</span>
              </summary>
              <div className="mt-2 space-y-2 border-t border-white/[0.08] pt-3 leading-relaxed text-[#D1D5DB] [[data-theme=pearl]_&]:border-slate-900/10 [[data-theme=pearl]_&]:text-[#334155]">
                <p>
                  Trading foreign exchange, CFDs, and digital assets involves substantial risk and may result in loss of capital.
                </p>
                <p>
                  Broker directory listings, comparison placements, sponsored webinars, and outbound partner links may generate commercial sponsorship, affiliate, or Master-IB compensation. Commercial relationships never alter objective Tradebook analytics or risk formulas.{" "}
                  <Link
                    to="/terms#affiliate-disclosure"
                    className="font-medium text-[#E6C25A] underline hover:text-[#F8FAFC] [[data-theme=pearl]_&]:text-[#7C5806] [[data-theme=pearl]_&]:hover:text-[#0F172A]"
                  >
                    Read full terms and disclosures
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
