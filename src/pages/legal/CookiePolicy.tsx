import type { JSX } from "react";
import { Link } from "react-router-dom";
import { LegalDocument } from "../../components/site/LegalDocument";

const SECTION_CLS = "space-y-4 border-b border-white/10 pb-8 last:border-b-0 last:pb-0";
const H2_CLS = "text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC] leading-snug";
const P_CLS = "text-sm sm:text-[15px] leading-7 text-[#CBD5E1]";
const UL_CLS = "list-disc pl-5 space-y-2.5 text-sm sm:text-[15px] leading-7 text-[#CBD5E1]";
const STRONG_CLS = "font-semibold text-[#F8FAFC]";
const LINK_CLS =
  "font-medium text-[#D4AF37] underline decoration-[#D4AF37]/40 underline-offset-4 transition-colors hover:text-[#F8FAFC]";

export const CookiePolicy = (): JSX.Element => (
  <LegalDocument
    title="Cookie & Browser Storage Policy"
    description="How IFXTrades uses cookies, localStorage, and sessionStorage across the Tradebook workspace, quantitative calculators, attribution tracking, and research pages."
    path="/cookies"
    updated="November 2026"
  >
    <div className="space-y-8">
      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>1. Cookies &amp; Browser Storage Overview</h2>
        <p className={P_CLS}>
          IFXTrades (Est. 2018) operates as an independent digital financial software and market research publisher (
          <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>
            support@ifxtrades.com
          </a>
          ) without retail brokerage branches or client fund custody. Like most modern web applications, we use small browser cookies alongside standard browser storage technologies (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">localStorage</code> and <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">sessionStorage</code>) to keep the platform secure, fast, and stateful.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>2. Categories of Technologies We Use</h2>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Strictly Necessary &amp; Session State:</strong> Supports user authentication sessions, security protections, checkout cart persistence, and temporary file handoffs when previewing MT4/MT5/CSV statement exports in the{" "}
            <Link to="/journal" className={LINK_CLS}>
              $10 Tradebook &amp; Execution Diary
            </Link>
            . These entries never store broker investor passwords.
          </li>
          <li>
            <strong className={STRONG_CLS}>Workspace &amp; Preference Storage:</strong> Remembers interface settings such as selected language/locale, Tradebook discipline rules, checklist entries, and cached dashboard telemetry so tools remain responsive across page transitions.
          </li>
          <li>
            <strong className={STRONG_CLS}>Campaign &amp; Partner Attribution:</strong> Captures referral and campaign query parameters (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">ref</code>, <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">campaign</code>, <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">channel</code>, and <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">sponsor</code>) so inquiries submitted across webinars, custom algorithm requests, and partner pages are accurately credited under our{" "}
            <Link to="/terms#affiliate-disclosure" className={LINK_CLS}>
              Sponsored Content &amp; Affiliate Disclosure
            </Link>
            .
          </li>
          <li>
            <strong className={STRONG_CLS}>Performance, Clickstream &amp; 90-Day Security Telemetry:</strong> Sets a first-party pseudonymous visitor cookie (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">ifx_vid</code>) paired with 90-day server-side clickstream, client IP/HMAC hash, coarse region/city, and page-performance diagnostics to guard against automated abuse, support attribution, and optimize Tradebook, Risk Auditor, and calculator responsiveness. Telemetry entries auto-prune after 90 days and can be erased upon request via <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>support@ifxtrades.com</a>.
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>3. Third-Party Links, Sponsors &amp; Explorers</h2>
        <p className={P_CLS}>
          Clicking outbound links in our{" "}
          <Link to="/brokers" className={LINK_CLS}>
            Broker Comparison Directory
          </Link>
          ,{" "}
          <Link to="/webinars" className={LINK_CLS}>
            Sponsored Webinars
          </Link>
          , or blockchain transaction explorer links directs you to external domains operated by independent third parties. Those services apply their own cookie and privacy policies once you navigate away from IFXTrades.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>4. Managing Cookies &amp; Browser Storage</h2>
        <p className={P_CLS}>
          You can inspect, restrict, or clear cookies, <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">localStorage</code>, and <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">sessionStorage</code> at any time through your browser&apos;s privacy and developer settings, or use private browsing modes. Note that clearing site storage may sign you out of your account, empty your checkout cart, or reset locally saved Tradebook preferences.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>5. Updates &amp; Inquiries</h2>
        <p className={P_CLS}>
          We may update this policy as platform architecture, analytics tooling, or legal standards evolve. For more detail on personal data handling, see our{" "}
          <Link to="/privacy" className={LINK_CLS}>
            Privacy Policy
          </Link>
          , or contact{" "}
          <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>
            support@ifxtrades.com
          </a>
          .
        </p>
      </section>
    </div>
  </LegalDocument>
);
