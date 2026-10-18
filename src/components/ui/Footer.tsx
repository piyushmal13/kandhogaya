import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ShieldCheck,
  TerminalSquare,
  Globe,
  Building,
  Users,
  Send,
} from "lucide-react";

import { BRANDING } from "../../constants/branding";
import { InstagramIcon, LinkedinIcon } from "./Icons";

// ── WhatsApp icon (not in lucide) ────────────────────────────────────────────
const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
    <path d="M12 0C5.373 0 0 5.373 0 12c0 2.125.554 4.118 1.523 5.847L.057 23.5l5.808-1.524A11.944 11.944 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.818 9.818 0 01-5.004-1.37l-.358-.213-3.447.904.92-3.36-.233-.373A9.818 9.818 0 1112 21.818z" />
  </svg>
);

// ── Telegram icon ─────────────────────────────────────────────────────────────
const TelegramIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
    <path d="M11.944 0A12 12 0 000 12a12 12 0 0012 12 12 12 0 0012-12A12 12 0 0012 0a12 12 0 00-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 01.171.325c.016.093.036.306.02.472-.18 1.898-.96 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
);

// ── Twitter/X icon ────────────────────────────────────────────────────────────
const XIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.747l7.73-8.835L1.254 2.25H8.08l4.259 5.633 5.905-5.633zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export const Footer = () => (
  <footer className="relative overflow-hidden border-t border-white/[0.03] pt-24 lg:pt-32 pb-0 bg-[#010203]">
    {/* Deep Void Ambient background */}
    <div className="absolute inset-0 pointer-events-none" aria-hidden>
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[1200px] h-[500px] bg-[radial-gradient(ellipse_at_bottom,rgba(0,163,255,0.03),transparent_70%)]" />
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/[0.05] to-transparent" />
    </div>

    <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-12">

      {/* Master Corporate Grid */}
      <div
        className="grid gap-16 lg:grid-cols-12 mb-20 md:mb-28"
        itemScope
        itemType="https://schema.org/Organization"
      >
        <meta itemProp="url" content="https://ifxtrades.com" />
        <meta itemProp="logo" content="https://ifxtrades.com/logo.png" />

        {/* --- Column 1: Brand Corporate Identity --- */}
        <div className="lg:col-span-4 pr-0 lg:pr-8">
          <Link to="/" className="flex items-center gap-4 group mb-8" aria-label="Go to Home">
            <div className="flex items-center justify-center transition-all duration-700 h-12 w-12 sm:h-14 sm:w-14 rounded-2xl overflow-hidden group-hover:scale-105">
              <img
                src={BRANDING.logoUrl}
                alt={BRANDING.name}
                className="h-full w-full object-contain rounded-2xl"
                itemProp="image"
              />
            </div>
            <div className="flex flex-col">
              <div className="text-[11px] font-black tracking-[0.45em] text-white uppercase leading-tight">IFX TRADES</div>
            </div>
          </Link>
          <p className="text-xs leading-[1.8] text-[#8A9AAB] font-medium max-w-sm mb-6" itemProp="description">
            The global standard for systematic CFD intelligence, sub-millisecond execution bridges, and quantitative multi-asset allocations. Engineered for sovereign capital and elite institutional desks.
          </p>

          {/* Office address */}
          <div className="mb-6 text-[10px] font-medium text-[#4F5A69] leading-relaxed">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/20 mb-1">Registered Office</p>
            <p>IFX Trades International Ltd.</p>
            <p>Equinix NY4 Campus, Secaucus, NJ, USA</p>
            <p>support@ifxtrades.com</p>
          </div>

          {/* Socials */}
          <div className="flex items-center gap-2">
            {[
              { Icon: TelegramIcon, url: `https://t.me/ifxtrades`, label: "Telegram" },
              { Icon: WhatsAppIcon, url: `https://wa.me/ifxtrades`, label: "WhatsApp" },
              { Icon: LinkedinIcon, url: `https://linkedin.com/company/ifxtrades`, label: "LinkedIn" },
              { Icon: XIcon, url: `https://x.com/ifxtrades`, label: "X (Twitter)" },
              { Icon: InstagramIcon, url: `https://instagram.com/ifxtrades`, label: "Instagram" },
            ].map((social) => (
              <a
                key={social.url}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 border border-white/[0.04] rounded-xl bg-white/[0.01] text-[#4F5A69] hover:text-[#00a3ff] hover:border-[#00a3ff]/30 hover:bg-[#00a3ff]/10 hover:scale-105 transition-all duration-300 shadow-md flex items-center justify-center shrink-0"
                itemProp="sameAs"
                aria-label={social.label}
              >
                <social.Icon />
              </a>
            ))}
          </div>
        </div>

        {/* --- Navigation Grid --- */}
        <div className="lg:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-8">

          {/* Column 1: Trading & Markets */}
          <div>
            <h4 className="mb-6 text-[10px] font-black uppercase tracking-[0.3em] text-white flex items-center gap-2">
              <TerminalSquare className="w-3.5 h-3.5 text-[#00a3ff]/50" /> Markets & Trade
            </h4>
            <ul className="space-y-4 text-xs text-[#8A9AAB] font-medium">
              <li><Link to="/markets" className="hover:text-[#00a3ff] transition-colors flex items-center gap-1.5 group">Live Spreads <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#00a3ff]" /></Link></li>
              <li><Link to="/accounts" className="hover:text-[#00a3ff] transition-colors flex items-center gap-1.5 group">Account Types <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#00a3ff]" /></Link></li>
              <li><Link to="/platforms" className="hover:text-[#00a3ff] transition-colors flex items-center gap-1.5 group">Platforms <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#00a3ff]" /></Link></li>
              <li><Link to="/marketplace" className="hover:text-[#00a3ff] transition-colors">Algorithms</Link></li>
              <li><Link to="/solutions/custom" className="hover:text-[#00a3ff] transition-colors">Custom Strategy</Link></li>
            </ul>
          </div>

          {/* Column 2: Intelligence & Research */}
          <div>
            <h4 className="mb-6 text-[10px] font-black uppercase tracking-[0.3em] text-white flex items-center gap-2">
              <Building className="w-3.5 h-3.5 text-[#00a3ff]/50" /> Intelligence
            </h4>
            <ul className="space-y-4 text-xs text-[#8A9AAB] font-medium">
              <li><Link to="/research" className="hover:text-[#00a3ff] transition-colors flex items-center gap-1.5 group">Research Desk <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#00a3ff]" /></Link></li>
              <li><Link to="/quantx" className="hover:text-[#00a3ff] transition-colors">QuantX Models</Link></li>
              <li><Link to="/academy" className="hover:text-[#00a3ff] transition-colors flex items-center gap-1.5 group">Academy <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#00a3ff]" /></Link></li>
              <li><Link to="/results" className="hover:text-[#00a3ff] transition-colors">Verified Results</Link></li>
              <li><Link to="/blog" className="hover:text-[#00a3ff] transition-colors">Macro Memos</Link></li>
            </ul>
          </div>

          {/* Column 3: B2B & Partners */}
          <div>
            <h4 className="mb-6 text-[10px] font-black uppercase tracking-[0.3em] text-white flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-[#00a3ff]/50" /> B2B & Partners
            </h4>
            <ul className="space-y-4 text-xs text-[#8A9AAB] font-medium">
              <li><Link to="/solutions/bridge" className="hover:text-[#00a3ff] transition-colors flex items-center gap-1.5 group">MT4/MT5 Bridge <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#00a3ff]" /></Link></li>
              <li><Link to="/b2b/liquidity" className="hover:text-[#00a3ff] transition-colors">Liquidity Integration</Link></li>
              <li><Link to="/b2b/white-label" className="hover:text-[#00a3ff] transition-colors">White Label</Link></li>
              <li><Link to="/affiliate" className="hover:text-[#00a3ff] transition-colors">Affiliate Desk</Link></li>
              <li><Link to="/pricing" className="hover:text-[#00a3ff] transition-colors">Pricing</Link></li>
            </ul>
          </div>

          {/* Column 4: Institutional Hub */}
          <div>
            <h4 className="mb-6 text-[10px] font-black uppercase tracking-[0.3em] text-white flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-[#00a3ff]/50" /> Institutional
            </h4>
            <ul className="space-y-4 text-xs text-[#8A9AAB] font-medium">
              <li><Link to="/about" className="hover:text-[#00a3ff] transition-colors">About Operations</Link></li>
              <li><Link to="/careers" className="hover:text-[#00a3ff] transition-colors">Careers</Link></li>
              <li><Link to="/contact" className="hover:text-[#00a3ff] transition-colors">Support Portal</Link></li>
              <li><Link to="/risk" className="hover:text-[#00a3ff] transition-colors">Risk Protocol</Link></li>
            </ul>
          </div>

        </div>
      </div>

      {/* --- A6: FCA-Style Risk Disclaimer --- */}
      <div className="border-t border-white/[0.04] py-6">
        <div className="flex items-start gap-3 rounded-2xl border border-red-500/10 bg-red-500/[0.03] px-5 py-4">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-red-400/60" aria-hidden />
          <p className="text-[9px] leading-relaxed text-[#4F5A69] font-medium">
            <strong className="text-red-400/80 font-black uppercase tracking-widest">Risk Warning:</strong>{" "}
            Trading CFDs, FX pairs, and other leveraged instruments carries a high level of risk and may not be suitable for all investors. You may lose more than your initial deposit. Leverage can work against you as well as for you. Past performance is not indicative of future results. Ensure you fully understand the risks involved before trading and seek independent financial advice if necessary.{" "}
            <strong className="text-white/30">IFX Trades is an education and research platform and does not accept client deposits or execute trades on behalf of clients.</strong>{" "}
            Please read our full{" "}
            <Link to="/risk" className="text-red-400/60 hover:text-red-400 underline transition-colors">Risk Disclosure</Link>{" "}
            and{" "}
            <Link to="/terms" className="text-red-400/60 hover:text-red-400 underline transition-colors">Terms of Service</Link>.
          </p>
        </div>
      </div>

      {/* --- Minimalist Master Base --- */}
      <div className="pt-6 pb-6 border-t border-white/[0.04] flex flex-col lg:flex-row items-center justify-between gap-8">
        <div className="text-[9px] font-black text-[#4F5A69] uppercase tracking-[0.3em] text-center lg:text-left">
          &copy; {new Date().getFullYear()} {BRANDING.name}. All Rights Reserved.
        </div>

        <div className="flex flex-wrap items-center justify-center gap-8 text-[9px] font-black text-[#4F5A69] uppercase tracking-[0.25em]">
          <Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link>
          <Link to="/terms" className="hover:text-white transition-colors">Terms of Service</Link>
          <Link to="/risk" className="hover:text-red-400/80 text-red-500/50 transition-colors">Risk Disclosure</Link>
        </div>
      </div>
    </div>
  </footer>
);
