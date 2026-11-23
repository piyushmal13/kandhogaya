# IFXTrades Public Claims & Route Audit

**Branch:** `feat/original-brand-ui-ux-redesign`  
**Audit date:** 2026-11-23  
**Status:** First-pass source review; business-owner evidence review required  
**Rule:** A claim is classified as unverified when the source presents it as fact but this review has not found adequate primary evidence. This is not a finding that the claim is false.

## Review method

Reviewed the public page source for high-risk commercial, infrastructure, performance, security, regulatory, personnel, pricing and proof statements. This is a source-code review, not an independent audit of IFXTrades' legal records, infrastructure, partner contracts, production services or customer records.

Every claim must be assigned an owner and evidence before it can be promoted in public copy. Evidence should be specific enough to verify the exact wording, relevant dates, limitations and the entity that provides the service.

## Priority register

| Priority | Route / source | Statements currently rendered | Evidence required | Interim treatment |
|---|---|---|---|---|
| P0 | `/about` — `src/pages/About.tsx` (around lines 112–117, 147–184, 226–251) | Model latency under 1.2ms; sub-millisecond fills; direct ECN execution; low-latency execution bridges; optimized C++/Python cores; guaranteed execution; named founding/technical personnel with detailed career and academic biographies | Measurement methodology and samples; broker/provider attribution; company and employment records; written consent and verified CVs; source/build evidence for technical claims | Remove precise metrics and guarantees until proved; publish biographies only after identity, credentials and permissions are confirmed |
| P0 | `/platforms` — `src/pages/Platforms.tsx` (around lines 31–40, 108–174, 205–251, 277–288, 349–435) | Bloomberg Command Console; proprietary Equinix NY4 matching engine; FIX 4.4/5.0 direct market access; proprietary Python/C++/Go SDKs; 0.82ms latency; live bid/ask/spread examples; physical NY4/LD4 co-location and bank cross-connects | Working product demonstrations and contracts; API/SDK repositories and access policy; infrastructure invoices/hosting agreements; independent measurement logs; data-provider provenance and timestamps; broker/provider attribution | Replace any non-live visual with labelled demonstration content; do not claim proprietary matching infrastructure or direct bank connections without evidence |
| P0 | `/b2b/liquidity` — `src/pages/B2BLiquidity.tsx` (around lines 73–102, 123–142, 164–165, 268) | Prime-of-Prime multi-asset liquidity; co-location adjacent to providers; operational history since 2019; 0.05ms latency; zero-pip raw spreads; 20+ Tier-1 liquidity nodes; direct feeds; 12-business-hour response commitment; successful institutional transmission language | Signed provider/PoP agreements; current service diagram; legally approved operating history; methodology for latency/spreads; node/provider list and proof; support SLA; end-to-end form persistence and dispatch logs | Do not imply the firm itself owns or operates a PoP, matching engine, co-location site or Tier-1 banking links unless verified; state enquiry receipt only when persistence succeeds |
| P0 | `/results` — `src/pages/Results.tsx` (around lines 48–55, 81–92, 155–182) | Verified strategy data; each point represents a verified outcome; proprietary verification protocol; institutional reporting and verified equity/risk trends | Underlying trade records; account ownership/permissions; calculation methodology; audit trail; sample size, date range, fees/slippage assumptions and selection rules; independent review where claimed | Do not label data “verified” until the provenance and verification process are demonstrable; distinguish hypothetical, simulated, backtested and live results |
| P0 | `/pricing` — `src/pages/Pricing.tsx` (around lines 43–50, 133–224, 258–349, 360–379) | Free and flagship research tiers; real-time order-flow telemetry; proprietary CFTC models; direct desk interaction; $990 software license; broker-sponsored access requiring funding/active trading; vetted Tier-1 broker sponsorship; co-located routing | Approved price/plan matrix; billing and entitlement tests; exact deliverables and service limits; model/data licences; partner contracts and remuneration disclosure; cancellation/refund terms; legal review of inducements | Keep checkout amounts aligned with backend entitlements; disclose sponsorship/referral economics; remove “real-time”, “proprietary”, “vetted” and “Tier-1” unless evidenced |
| P1 | `/research` — `src/pages/Research.tsx` (around lines 38–67, 114, 192–232, 272–278) | Verified primary-source releases; direct ingestion from central banks/statistical bureaus; deterministic impact scoring; institutional notes and real-time dispatch | Provider/source registry; ingestion logs; source URLs and timestamps; scoring methodology/version; named analyst/editor review; channel ownership and publication history | Every research item should expose source, publication time, timezone, author/editor, methodology and correction history; label generated or simulated examples |
| P0 | Shared footer — `src/components/layout/Footer.tsx` | IFXTrades is a financial technology, quantitative research and broker-growth firm; does not hold client funds, execute retail orders or act as a broker-dealer; algorithmic systems are deployed through user-controlled or third-party environments | Legal entity and jurisdiction; counsel-approved regulatory perimeter; product/service map; actual custody, order routing and deployment arrangements | Preserve legal notices pending counsel review; do not rewrite regulatory status as marketing copy |
| P1 | Shared navigation / footer / brand metadata | Naming and service taxonomy were inconsistent; some labels implied free products, vetted providers, live services or fixed commercial terms | Brand owner approval; current product inventory; route/functionality test results | Use consistent IFXTrades naming and neutral route labels; do not imply a feature is free or available merely because a route exists |
| P0 | Initial HTML and structured data — `index.html`, `src/utils/structuredData.ts` | Static SEO/JSON-LD previously asserted a 2018 founding date, Dubai address, fixed prices, zero-password gateway, sub-millisecond NY4 execution, institutional superiority, invented article-author job titles/LinkedIn profiles, automatic event scheduling and stock availability | Legal entity records; actual business address; approved plan/price source; real infrastructure and API evidence; author identity/permission; event/payment state; inventory/availability source | **Updated on this branch:** initial metadata now uses evidence-neutral IFXTrades copy; root JSON-LD only describes the Organization and WebSite; author, price and event offer data are emitted only when source fields exist |

## Cross-page requirements

1. **Evidence ledger:** each public claim has a stable ID, owner, evidence URL/reference, last-verified date, exact approved wording, scope and expiry/review date.
2. **Product availability:** distinguish live, beta, waitlist, planned, demo and unavailable. A route existing in the router is not proof that a service is operational.
3. **Financial results:** distinguish live verified, broker/account-statement sourced, backtested, simulated and illustrative data. Never combine them under one “verified” badge.
4. **Infrastructure:** distinguish IFXTrades-owned infrastructure from cloud hosting, broker/provider infrastructure, partner-provided facilities and target architecture.
5. **Commercial terms:** render plan, price, currency, billing interval, eligibility, renewal, cancellation, refund and sponsored relationship from an approved source of truth.
6. **People and credentials:** publish only verified identities, roles, credentials, work history and approved photographs/bios.
7. **Research:** each item should retain provenance, source timestamp, timezone, author/editor, methodology and correction record.
8. **Lead handling:** never report successful transmission or a guaranteed response time unless the request was persisted and the downstream queue/SLA supports that statement.
9. **Legal claims:** company identity, regulatory status, custody, execution and risk disclosures require owner and legal counsel approval.
10. **Visual integrity:** all dashboards, graphs and price examples must be connected to documented data or explicitly labelled as examples/demo data.

## Delivery order

### Gate A — Preserve live data without synthetic proof
- Keep the shared ticker visible and connected to the source-verified market-data service.
- Display LIVE only for fresh provider responses; use DELAYED / LAST KNOWN / UNAVAILABLE / SETUP REQUIRED for other states.
- Never seed sample prices or manufacture percentage changes, spreads or timestamps.
- Keep Twelve Data public display gated on commercial redistribution authorisation; use the approved public Binance fallback only for BTC/USD.
- Remove or relabel unsupported latency, infrastructure, customer-count and strategy-performance claims.
- Ensure demo figures are visibly marked as illustrative.

### Gate B — Establish commercial truth
- Confirm the product catalogue, pricing, partner relationships, eligibility and actual feature availability.
- Verify lead persistence and response commitments.
- Approve the legal identity and regulatory perimeter statements.

### Gate C — Rebuild page experiences
- About: people, legal entity, history, methodology and principles.
- Platforms: actual integrations, supported workflows, limitations and compatibility.
- B2B: precise service model, partners, delivery process and enquiry expectations.
- Results: provenance-first performance reporting and methodological disclosures.
- Pricing: accurate entitlements, payment terms and sponsorship disclosures.
- Research: source-led editorial design with methodology and corrections.

## What this audit does not do

- It does not establish that any listed statement is false.
- It does not independently validate contracts, personnel, pricing, account statements, infrastructure, or regulatory status.
- It does not authorise removal of legal disclosures or changes to payment/authentication systems.
- It does not authorise publication of new performance or commercial claims.

The goal is a premium IFXTrades experience whose credibility comes from traceable evidence and clear limitations, not from visual authority or institutional-sounding language.


## Brokerage-grade presentation guardrail

The site may adopt the clarity and polish of a mature brokerage website, but presentation must not imply a regulated brokerage service that the relevant IFXTrades legal entity has not established.

Before any public page describes accounts, execution, custody, liquidity, spreads, commissions, leverage, deposits, withdrawals, regulatory authorisation, client-money protection or broker partnerships, record:
- The exact contracting legal entity and its jurisdiction.
- The regulator, licence number and permission scope, where applicable.
- The party actually providing the account, custody, execution, liquidity or payment service.
- Current product eligibility, fees, risk warnings and regional restrictions.
- The primary evidence and approval owner for the exact public wording.

Until those facts are verified, use technology / research / partner-enquiry language that accurately describes the available service. Do not use another broker's regulatory badges, account labels, pricing tables, product screenshots or performance claims as visual filler.

The brand's premium appearance must come from clear product architecture, authentic working interfaces, reliable source-attributed market information, accessible interaction design and transparent commercial disclosures—not implied licences or fabricated brokerage proof.
