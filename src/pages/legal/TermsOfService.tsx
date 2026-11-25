import type { JSX } from "react";
import { Link } from "react-router-dom";
import { LegalDocument } from "../../components/site/LegalDocument";

const SECTION_CLS = "space-y-4 border-b border-white/10 pb-8 last:border-b-0 last:pb-0";
const H2_CLS = "text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC] leading-snug";
const H3_CLS = "text-base font-semibold tracking-tight text-[#D4AF37] leading-snug pt-2";
const P_CLS = "text-sm sm:text-[15px] leading-7 text-[#CBD5E1]";
const UL_CLS = "list-disc pl-5 space-y-2.5 text-sm sm:text-[15px] leading-7 text-[#CBD5E1]";
const STRONG_CLS = "font-semibold text-[#F8FAFC]";
const LINK_CLS =
  "font-medium text-[#D4AF37] underline decoration-[#D4AF37]/40 underline-offset-4 transition-colors hover:text-[#F8FAFC]";

export const TermsOfService = (): JSX.Element => (
  <LegalDocument
    title="Terms of Service"
    description="Terms governing access to IFXTrades quantitative software tools, the $10 Tradebook & Execution Diary, custom MQL4/MQL5/Python development, market research, and commercial partnership disclosures."
    path="/terms"
    updated="November 2026"
  >
    <div className="space-y-8">
      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>1. Acceptance of Terms &amp; Independent Publisher Status</h2>
        <p className={P_CLS}>
          By accessing or using the IFXTrades website, web applications, calculators, research publications, or custom software engineering services, you agree to be bound by these Terms of Service. If you do not agree to these terms, you must discontinue use of the platform immediately.
        </p>
        <p className={P_CLS}>
          <strong className={STRONG_CLS}>Independent Digital Publisher (Est. 2018):</strong> IFXTrades operates strictly as an independent digital financial software and market research publisher reachable at{" "}
          <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>
            support@ifxtrades.com
          </a>
          . IFXTrades operates entirely digitally without retail brokerage branches, dealing desks, or client fund custody.
        </p>
        <p className={P_CLS}>
          <strong className={STRONG_CLS}>Non-Broker &amp; Non-Advisory Status:</strong> IFXTrades is not a registered broker-dealer, custodian, asset manager, fiduciary, or licensed investment advisor. We do not hold client trading funds, accept brokerage deposits, execute retail market orders, manage client accounts, or provide personalized financial advice.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>2. Scope of Platform Services &amp; Offerings</h2>
        <p className={P_CLS}>
          These Terms apply across the software utilities, research surfaces, and commercial programs published by IFXTrades:
        </p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>$10 Tradebook &amp; Execution Diary:</strong> Available via{" "}
            <Link to="/journal" className={LINK_CLS}>
              /journal
            </Link>
            , providing non-custodial personal trade analytics, risk-discipline tracking, and client-side or synced MT4, MT5, HTML, XML, and CSV trade-history statement preview and import. IFXTrades never requests, collects, or stores broker investor passwords or brokerage login credentials.
          </li>
          <li>
            <strong className={STRONG_CLS}>Custom Trading Algorithm Development:</strong> Available via{" "}
            <Link to="/algorithms" className={LINK_CLS}>
              /algorithms
            </Link>{" "}
            and{" "}
            <Link to="/solutions/custom" className={LINK_CLS}>
              /solutions/custom
            </Link>
            , offering bespoke, client-specified software engineering in MQL4, MQL5, Python, or Pine Script governed by a separate written technical scope, milestone schedule, and client-defined verification criteria. IFXTrades builds transparent, client-defined software and makes no assurances of profitability or fixed trading outcomes.
          </li>
          <li>
            <strong className={STRONG_CLS}>Strategy Risk Auditor &amp; Free Quantitative Calculators:</strong> Available via{" "}
            <Link to="/auditor" className={LINK_CLS}>
              /auditor
            </Link>{" "}
            and{" "}
            <Link to="/calculators" className={LINK_CLS}>
              /calculators
            </Link>
            , delivering automated code and rule diagnostics (including prop-firm drawdown checks under 4.5%, slippage sensitivity, and macro-event filtering) alongside deterministic position-sizing, margin, and pip-value calculators.
          </li>
          <li>
            <strong className={STRONG_CLS}>Live Market Intelligence, Economic Calendar, Sponsored Webinars &amp; Broker Directory:</strong> Available via{" "}
            <Link to="/intelligence" className={LINK_CLS}>
              /intelligence
            </Link>
            ,{" "}
            <Link to="/calendar" className={LINK_CLS}>
              /calendar
            </Link>
            ,{" "}
            <Link to="/webinars" className={LINK_CLS}>
              /webinars
            </Link>
            , and{" "}
            <Link to="/brokers" className={LINK_CLS}>
              /brokers
            </Link>
            , offering informational macro analysis, scheduled economic releases, educational webinars (some co-branded with commercial sponsors), and a third-party broker comparison directory.
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>3. Eligibility, Compliance &amp; Acceptable Use</h2>
        <p className={P_CLS}>
          By using the platform, you represent and warrant that:
        </p>
        <ul className={UL_CLS}>
          <li>You are at least 18 years old (or the legal age of majority in your jurisdiction) and possess legal capacity to enter binding agreements.</li>
          <li>You are solely responsible for ensuring that your access to third-party brokerages, leveraged derivatives, or automated trading software complies with all laws, exchange controls, and financial regulations applicable in your jurisdiction of residence.</li>
          <li>You will not attempt to scrape, reverse-engineer proprietary web infrastructure, bypass authentication or API rate limits, inject malicious payloads, or misrepresent IFXTrades publications as regulated financial advice.</li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>4. Software Access &amp; Bespoke Engineering Deliverables</h2>
        <p className={P_CLS}>
          <strong className={STRONG_CLS}>Web Platform Access:</strong> IFXTrades grants you a limited, non-exclusive, non-transferable, revocable right to access our web applications, calculators, and Tradebook tools for lawful personal or internal business analysis.
        </p>
        <p className={P_CLS}>
          <strong className={STRONG_CLS}>Custom Algorithm Scope &amp; Handover:</strong> All bespoke MQL4, MQL5, Python, or Pine Script engineering projects require a mutually approved written specification prior to build commencement. Deliverables are built strictly to your documented execution parameters and validated against agreed test criteria before final handover of source files, compiled outputs, and configuration notes.
        </p>
        <p className={P_CLS}>
          <strong className={STRONG_CLS}>No Turnkey Return Promises:</strong> Quantitative tools and custom software execute deterministic instructions supplied by the user. You remain solely responsible for parameter selection, demo testing, broker compatibility verification, and live risk controls.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>5. Non-Custodial On-Chain Settlement (USDT / USDC) &amp; Refunds</h2>
        <p className={P_CLS}>
          Paid platform passes (such as the $10 30-day Tradebook Pro Pass) and agreed custom development milestones may be settled via direct, non-custodial on-chain stablecoin transfers (such as USDT on Tron TRC20 or BNB Smart Chain BEP20, and USDC on Polygon PoS) verified by public transaction hash (<code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-[#38BDF8]">txHash</code>).
        </p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Zero Custodial Middlemen:</strong> Settlements move directly peer-to-peer from your wallet to the designated settlement address presented at checkout. IFXTrades does not custody client trading deposits or maintain fiat escrow accounts.
          </li>
          <li>
            <strong className={STRONG_CLS}>Irreversibility &amp; Network Accuracy:</strong> Blockchain transactions are irreversible once broadcast. You are solely responsible for confirming the exact destination wallet address, matching token standard and blockchain network, and paying network gas fees. Transfers sent over unsupported chains or to incorrect addresses cannot be recovered by IFXTrades.
          </li>
          <li>
            <strong className={STRONG_CLS}>Refund Policy:</strong> Because Tradebook passes and bespoke engineering deliverables provide immediate digital access or tailored labor, fees are non-refundable once access is provisioned or agreed work milestones are delivered, except where required by mandatory consumer law or explicitly stated in a signed written Statement of Work.
          </li>
        </ul>
      </section>

      <section id="affiliate-disclosure" className={SECTION_CLS}>
        <h2 className={H2_CLS}>6. Sponsored Content, Affiliate &amp; Master-IB Compensation Disclosure</h2>
        <p className={P_CLS}>
          In alignment with U.S. Federal Trade Commission (FTC 16 CFR Part 255) endorsement principles and UK Financial Conduct Authority (FCA) fair-communication standards, IFXTrades makes the following commercial transparency disclosures:
        </p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Commercial Broker &amp; Partner Compensation:</strong> Certain broker directory listings, comparison placements, outbound partner links, and co-branded webinar sessions featured on IFXTrades may involve paid sponsorships, marketing retainers, affiliate referral fees, or Introducing Broker (IB / Master-IB) volume-based compensation paid by third-party brokerages.
          </li>
          <li>
            <strong className={STRONG_CLS}>Objective Software Calculation Independence:</strong> Commercial sponsorships and affiliate arrangements never alter the mathematical outputs of IFXTrades software tools. Deterministic calculators, Strategy Risk Auditor evaluations, and Tradebook statement metrics execute strictly on user-supplied inputs and transparent formulas independent of any partner relationship.
          </li>
          <li>
            <strong className={STRONG_CLS}>Independent User Due Diligence:</strong> Sponsored placements and directory entries do not constitute an endorsement, regulatory warranty, or suitability recommendation. You are solely responsible for verifying a third-party broker&apos;s regulatory status, fee schedule, spreads, and legal terms directly with that entity before funding any account.
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>7. Disclaimers, Limitation of Liability &amp; Indemnification</h2>
        <h3 className={H3_CLS}>No Warranties</h3>
        <p className={P_CLS}>
          All software tools, code audits, macro commentary, webinars, and market data displays are provided &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; without warranties of merchantability, fitness for a particular trading objective, uninterrupted uptime, or profitable market outcomes.
        </p>
        <h3 className={H3_CLS}>Limitation of Liability</h3>
        <p className={P_CLS}>
          To the fullest extent permitted by applicable law, IFXTrades and its contributors shall not be liable for any trading losses, account drawdowns, prop-firm evaluation failures, broker execution slippage, price feed discrepancies, API outages, third-party brokerage insolvency, or indirect, incidental, or consequential damages arising from your use of the platform. In any event, IFXTrades&apos; maximum aggregate liability for claims arising under these Terms is strictly limited to the total fees you actually paid to IFXTrades during the twelve (12) months preceding the event giving rise to liability (or USD $100 if no paid fees apply).
        </p>
        <h3 className={H3_CLS}>Indemnification</h3>
        <p className={P_CLS}>
          You agree to indemnify and hold harmless IFXTrades from any third-party claims, regulatory inquiries, or losses resulting from your breach of these Terms, your deployment of trading software on live accounts, or your violation of applicable laws.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>8. Dispute Resolution, Amendments &amp; Contact</h2>
        <p className={P_CLS}>
          Before initiating any formal claim, both parties agree to attempt good-faith informal resolution for at least thirty (30) days by contacting{" "}
          <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>
            support@ifxtrades.com
          </a>
          . Nothing in these Terms limits mandatory consumer protections that cannot lawfully be waived in your jurisdiction of residence. For bespoke B2B or software engineering agreements governed by a signed Statement of Work, the dispute forum and governing law specified in that written contract shall control.
        </p>
        <p className={P_CLS}>
          We may update these Terms periodically to reflect platform updates or regulatory changes. Continued use after an update constitutes acceptance of the revised Terms. Please also review our{" "}
          <Link to="/privacy" className={LINK_CLS}>
            Privacy Policy
          </Link>
          ,{" "}
          <Link to="/risk" className={LINK_CLS}>
            Risk Disclosure
          </Link>
          , and{" "}
          <Link to="/cookies" className={LINK_CLS}>
            Cookie Policy
          </Link>
          .
        </p>
      </section>

      <section className="rounded-xl border border-red-500/25 bg-red-500/5 p-6">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-red-400">
          Non-Broker &amp; Sole Execution Responsibility Notice
        </h3>
        <p className="font-mono text-xs leading-relaxed text-[#CBD5E1]">
          IFXTrades is a financial technology, quantitative market research, and broker marketing infrastructure platform. We do not hold client funds, execute retail orders, or act as a broker-dealer. All trading decisions, capital allocation, and risk parameters remain 100% the responsibility of the account holder.
        </p>
      </section>
    </div>
  </LegalDocument>
);
