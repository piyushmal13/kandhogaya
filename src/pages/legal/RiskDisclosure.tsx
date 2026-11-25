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

export const RiskDisclosure = (): JSX.Element => (
  <LegalDocument
    title="Risk Disclosure & Non-Advisory Notice"
    description="Mandatory risk disclosures covering leveraged FX and CFD markets, Tradebook analytics, Strategy Risk Auditor diagnostics, custom algorithm engineering, on-chain stablecoin settlement, and commercial broker sponsorships."
    path="/risk"
    updated="November 2026"
  >
    <div className="space-y-8">
      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>1. Independent Publisher Status &amp; Non-Advisory Notice</h2>
        <blockquote className="rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] px-5 py-4 text-sm leading-7 text-[#F8FAFC]">
          IFXTrades (Est. 2018) operates strictly as an independent digital financial software and market research publisher (
          <a href="mailto:support@ifxtrades.com" className={LINK_CLS}>
            support@ifxtrades.com
          </a>
          ) without retail brokerage branches or client fund custody. We do not hold client funds, accept trading deposits, execute retail orders, or act as a broker-dealer, asset manager, or investment advisor.
        </blockquote>
        <p className={P_CLS}>
          No market briefing, economic calendar note, webinar session, Tradebook metric, Risk Auditor report, calculator output, or custom software deliverable published on IFXTrades constitutes financial, legal, tax, or investment advice, nor does it create a fiduciary relationship.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>2. High-Risk Warning: Leveraged Foreign Exchange, CFDs &amp; Digital Assets</h2>
        <p className={P_CLS}>
          Trading foreign exchange (FX), Contracts for Difference (CFDs), commodities, indices, and digital assets on margin involves a high degree of financial risk and is not suitable for every market participant:
        </p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Magnified Losses via Leverage:</strong> Small adverse price movements or spread expansions around macroeconomic announcements can deplete margin equity rapidly and result in losses exceeding initial expectations.
          </li>
          <li>
            <strong className={STRONG_CLS}>Margin Calls &amp; Forced Liquidation:</strong> If account equity breaches a broker&apos;s maintenance margin threshold, open positions may be liquidated automatically without prior notice, crystallizing permanent capital loss.
          </li>
          <li>
            <strong className={STRONG_CLS}>No Profit or Drawdown Guarantees:</strong> Never allocate risk capital you cannot afford to lose. No quantitative indicator, automated script, or research framework can guarantee profits or protect against sudden market gaps.
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>3. Analytical, Simulation &amp; Tradebook Tool Limitations</h2>
        <p className={P_CLS}>
          Tools provided across IFXTrades are analytical aids subject to structural limitations:
        </p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Hypothetical Testing &amp; Strategy Risk Auditor:</strong> Audits, drawdown rules (such as 4.5% evaluation thresholds), and historical OHLCV simulations on{" "}
            <Link to="/auditor" className={LINK_CLS}>
              /auditor
            </Link>{" "}
            evaluate historical or rule-based patterns with the benefit of hindsight. Simulated or historical test metrics cannot replicate live order-book depth, variable spread widening, dealer requotes, overnight swap costs, or psychological execution factors. Past performance is never indicative of future results.
          </li>
          <li>
            <strong className={STRONG_CLS}>$10 Tradebook &amp; Execution Diary:</strong> Statement previews and analytics parsed from MT4, MT5, HTML, XML, or CSV uploads on{" "}
            <Link to="/journal" className={LINK_CLS}>
              /journal
            </Link>{" "}
            rely entirely on historical trade logs supplied by the user without brokerage custody or investor password storage. Missing tickets, partial broker exports, or mismatched account currencies directly affect computed statistics.
          </li>
          <li>
            <strong className={STRONG_CLS}>Quantitative Calculators &amp; Market Intelligence:</strong> Outputs from{" "}
            <Link to="/calculators" className={LINK_CLS}>
              /calculators
            </Link>
            ,{" "}
            <Link to="/intelligence" className={LINK_CLS}>
              /intelligence
            </Link>
            ,{" "}
            <Link to="/calendar" className={LINK_CLS}>
              /calendar
            </Link>
            , and{" "}
            <Link to="/webinars" className={LINK_CLS}>
              /webinars
            </Link>{" "}
            are informational and educational only; always verify contract specifications, tick values, and margin rates directly on your broker&apos;s terminal prior to trading.
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>4. Custom Algorithm Engineering &amp; Automated Execution Risks</h2>
        <p className={P_CLS}>
          Clients commissioning bespoke MQL4, MQL5, Python, or Pine Script software through{" "}
          <Link to="/algorithms" className={LINK_CLS}>
            /algorithms
          </Link>{" "}
          or{" "}
          <Link to="/solutions/custom" className={LINK_CLS}>
            /solutions/custom
          </Link>{" "}
          acknowledge that automated execution introduces distinct operational and technical hazards:
        </p>
        <ul className={UL_CLS}>
          <li>
            <strong className={STRONG_CLS}>Execution Latency &amp; Slippage:</strong> Volatile order flow, liquidity gaps, and broker routing latency can cause market or stop orders to execute at prices materially worse than modeled parameters.
          </li>
          <li>
            <strong className={STRONG_CLS}>Infrastructure &amp; Connectivity Interruptions:</strong> Local hardware failures, third-party hosting outages, broker API disconnections, or terminal restarts can delay order placement, prevent stop-loss modification, or leave positions unmanaged.
          </li>
          <li>
            <strong className={STRONG_CLS}>Specification &amp; Parameter Responsibility:</strong> Custom software executes deterministic logic specified by the client under a written scope. You remain 100% responsible for demo testing, validating lot-sizing and maximum-drawdown constraints, monitoring live operation, and adhering to your broker&apos;s or prop firm&apos;s rules.
          </li>
        </ul>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>5. Non-Custodial On-Chain Stablecoin Settlement Risks</h2>
        <p className={P_CLS}>
          Where IFXTrades accepts peer-to-peer on-chain stablecoin settlement (such as USDT on TRC20/BEP20 or USDC on Polygon) for software passes or agreed custom engineering milestones, transfers occur directly on public blockchains without custodial intermediaries. Digital asset transfers are irreversible once broadcast. Sending assets over an unsupported blockchain network, entering an inaccurate wallet address, or underpaying gas fees may result in permanent, unrecoverable loss of funds.
        </p>
      </section>

      <section className={SECTION_CLS}>
        <h2 className={H2_CLS}>6. Sponsored Content, Broker Directory &amp; Affiliate / Master-IB Disclosure</h2>
        <p className={P_CLS}>
          Consistent with FTC and FCA transparency standards, broker comparison entries on{" "}
          <Link to="/brokers" className={LINK_CLS}>
            /brokers
          </Link>
          , co-branded{" "}
          <Link to="/webinars" className={LINK_CLS}>
            /webinars
          </Link>{" "}
          sponsorships, and partner referrals on{" "}
          <Link to="/partners" className={LINK_CLS}>
            /partners
          </Link>{" "}
          may involve commercial sponsorships, marketing fees, affiliate commissions, or Introducing Broker (Master-IB) volume compensation. Commercial placements never alter objective calculator math, Risk Auditor diagnostics, or Tradebook analytics, and do not constitute an endorsement of any broker&apos;s solvency, execution quality, or regulatory eligibility in your jurisdiction. Conduct independent regulatory and counterparty due diligence before depositing funds with any third-party broker.
        </p>
      </section>

      <section className="rounded-xl border border-red-500/25 bg-red-500/5 p-6">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-red-400">
          Absolute Client Risk &amp; Non-Custody Statement
        </h3>
        <p className="font-mono text-xs leading-relaxed text-[#CBD5E1]">
          All market participation, margin allocation, prop-firm evaluation compliance, and automated software deployment decisions rest 100% at the user&apos;s sole risk. IFXTrades acts exclusively as an independent digital financial software and research publisher with zero brokerage custody and assumes no liability for trading losses, slippage, margin exhaustion, or third-party broker defaults.
        </p>
      </section>
    </div>
  </LegalDocument>
);
