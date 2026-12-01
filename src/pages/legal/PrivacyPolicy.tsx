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

export const PrivacyPolicy = (): JSX.Element => (
  <LegalDocument
    title="Privacy Policy"
    description="How IFXTrades collects, uses, stores, and safeguards account, Tradebook statement, Risk Auditor, attribution, and non-custodial settlement verification data."
    path="/privacy"
    updated="November 2026"
  >
    <div className="space-y-8">
      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>1. Independent Digital Publisher &amp; Scope</h2>
        <p className={P_CLS}>
          IFXTrades (Est. 2018) operates as an independent digital financial software and market research publisher reachable at{" "}
          <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>
            support@ifxtrades.com
          </a>
          , without retail brokerage branches or client fund custody. This Privacy Policy describes how we process information across our web applications, including the{" "}
          <Link to="/journal" className={LINK_CLS}>
            $10 Tradebook &amp; Execution Diary
          </Link>
          ,{" "}
          <Link to="/algorithms" className={LINK_CLS}>
            Custom Trading Algorithm Development
          </Link>{" "}
          intake,{" "}
          <Link to="/auditor" className={LINK_CLS}>
            Strategy Risk Auditor
          </Link>
          ,{" "}
          <Link to="/calculators" className={LINK_CLS}>
            Quantitative Calculators
          </Link>
          ,{" "}
          <Link to="/webinars" className={LINK_CLS}>
            Sponsored Webinars
          </Link>
          , and{" "}
          <Link to="/brokers" className={LINK_CLS}>
            Broker Comparison Directory
          </Link>
          .
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>2. Information We Collect</h2>
        <p className={P_CLS}>We collect only the information needed to deliver requested tools, research updates, and software engagements:</p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Account, Inquiry &amp; Registration Details:</strong> Email address, display name, optional company or contact details, webinar registrations, newsletter subscriptions, and custom MQL4/MQL5/Python project scope notes you submit.
          </li>
          <li>
            <strong className={STRONG_CLS}>Tradebook Statement Imports, Webhook Sync &amp; Read-Only Investor Telemetry (Zero Trading Passwords):</strong> When you import MT4, MT5, HTML, XML, or CSV trade-history exports, use our webhook sync token (`IFXTradesGateway.mq5`), or optionally opt into our Read-Only Investor Cloud Bridge, credentials are strictly read-only investor tokens encrypted with AES-256-GCM. <strong className={STRONG_CLS}>IFXTrades never requests, collects, or stores master/trading passwords capable of placing or modifying brokerage orders.</strong>
          </li>
          <li>
            <strong className={STRONG_CLS}>Risk Auditor &amp; Calculator Inputs:</strong> Strategy rule descriptions, MQL4/MQL5/Python/Pine Script code snippets, and quantitative calculator parameters provided to run risk diagnostics and drawdown evaluations.
          </li>
          <li>
            <strong className={STRONG_CLS}>On-Chain Settlement Verification Metadata:</strong> For paid passes (such as the $10 Tradebook Pro Pass) or custom software milestones settled via non-custodial USDT or USDC transfers, we record the submitted public blockchain transaction hash (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">txHash</code>), selected network, and verification state. We do not collect or custody credit card numbers or fiat bank credentials.
          </li>
          <li>
            <strong className={STRONG_CLS}>Attribution, Clickstream &amp; 90-Day Security Forensics:</strong> Referral and campaign parameters (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">ref</code>, <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">campaign</code>, <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">channel</code>, <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">sponsor</code>), first-party visitor identifiers (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">ifx_vid</code> / <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">ifx_anon_id</code>), page/CTA navigation telemetry, client IP address (paired with non-reversible HMAC-SHA256 hashes), country/city region headers, device/browser headers, and rate-limit logs retained strictly up to 90 days for fraud prevention, abuse defense, and lead attribution.
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>3. How We Use Your Information</h2>
        <ul className={UL_CLS}>
          <li>To authenticate accounts, synchronize Tradebook analytics, and preserve your personal workspace preferences.</li>
          <li>To evaluate custom algorithm development requests, draft written scopes, and respond to technical support inquiries.</li>
          <li>To execute requested Strategy Risk Auditor scans and deterministic calculator computations.</li>
          <li>To verify on-chain USDT/USDC transaction hashes and provision purchased passes or milestones.</li>
          <li>To attribute sponsored webinars, partner referrals, and B2B inquiries accurately under our{" "}
            <Link to="/terms#affiliate-disclosure" className={LINK_CLS}>
              Sponsored Content &amp; Affiliate Disclosure
            </Link>
            .
          </li>
          <li>To prevent automated abuse, enforce API rate limits, and deliver requested market intelligence briefings or webinar notifications (you may unsubscribe from promotional messages at any time).</li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>4. Data Storage, Local Browser State &amp; Security</h2>
        <p className={P_CLS}>
          Server-side account, Tradebook sync, and inquiry records are persisted in managed cloud PostgreSQL databases (Supabase) encrypted in transit via TLS, encrypted at rest, and governed by Row-Level Security (RLS) access rules. Certain workspace preferences - such as unsynced Tradebook checklist entries, shopping cart state, locale preferences, and campaign attribution - are stored directly inside your browser&apos;s <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">localStorage</code> or <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">sessionStorage</code>.
        </p>
        <p className={P_CLS}>
          While we apply industry-standard technical safeguards, no internet transmission or storage infrastructure is completely immune from risk. Please avoid embedding unrelated sensitive financial credentials inside free-text forms or uploaded files.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>5. Sharing Data, Sub-Processors &amp; Third-Party Brokers</h2>
        <p className={P_CLS}>
          We do <strong className={STRONG_CLS}>not</strong> sell personal contact lists or Tradebook statement logs to third-party data brokers. Information may be processed solely in the following contexts:
        </p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Infrastructure &amp; Operational Sub-Processors:</strong> Hosting, database, authentication, transactional email, and AI inference providers strictly required to deliver platform features.
          </li>
          <li>
            <strong className={STRONG_CLS}>Commercial Broker, Sponsor &amp; Partner Links:</strong> Selecting an outbound link in our{" "}
            <Link to="/brokers" className={LINK_CLS}>
              Broker Comparison Directory
            </Link>
            ,{" "}
            <Link to="/webinars" className={LINK_CLS}>
              Sponsored Webinars
            </Link>
            , or{" "}
            <Link to="/partners" className={LINK_CLS}>
              Partner Portal
            </Link>{" "}
            may redirect you to an external third-party website. Any onboarding, KYC verification, or trading activity on an external broker&apos;s site is governed solely by that provider&apos;s privacy policy and regulatory obligations.
          </li>
          <li>
            <strong className={STRONG_CLS}>Legal &amp; Security Obligations:</strong> When required by valid legal process, fraud-prevention investigations, or enforcement of our{" "}
            <Link to="/terms" className={LINK_CLS}>
              Terms of Service
            </Link>
            .
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>6. Your Rights, 90-Day Auto-Pruning &amp; Erasure Contact</h2>
        <p className={P_CLS}>
          Clickstream and IP telemetry logs automatically expire and are permanently purged after 90 days. We retain account and inquiry records only as long as reasonably necessary to operate requested tools, maintain commercial settlement logs, and satisfy legal obligations. Subject to GDPR and applicable privacy law, you may request access to, export of, or complete permanent erasure of your personal records (including IP and telemetry logs) — and manage cookie or browser storage controls as described in our{" "}
          <Link to="/cookies" className={LINK_CLS}>
            Cookie Policy
          </Link>{" "}
          — by emailing{" "}
          <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>
            support@ifxtrades.com
          </a>
          .
        </p>
      </section>

      <section className="rounded-xl border border-red-500/25 bg-red-500/5 p-6">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-red-400">
          Non-Broker &amp; Non-Custody Notice
        </h3>
        <p className="font-mono text-xs leading-relaxed text-[#CBD5E1]">
          IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, collect broker investor passwords, execute retail orders, or act as a broker-dealer.
        </p>
      </section>
    </div>
  </LegalDocument>
);
