# IFXTrades — Original Brand & Product Experience Mandate

**Status:** Discovery and design direction  
**Branch:** `feat/original-brand-ui-ux-redesign`  
**Scope:** Public website, customer product, and shared visual system  
**Rule:** This document is a design and engineering brief, not a claim that the redesign is complete.

## Why this work exists

The current experience has accumulated many competing visual languages and repeated claims: gold-on-black institutional styling, blue/purple/pink gradient tokens, glass panels, terminal motifs, oversized uppercase slogans, animated telemetry, and generic "AI-powered / sovereign / institutional" copy. The homepage also shows sample performance values and verification labels as if they were live evidence. These patterns make the brand feel assembled from templates rather than authored from a clear business point of view.

The goal is not to make the site more decorated. The goal is to make IFXTrades recognisable, credible, useful, commercially clear, and coherent from first visit through customer onboarding and support.

## Brand truth before visual polish

Before writing new marketing copy or showing proof points, the business owner must confirm:
- Exact legal/business identity, founding history, offices and jurisdictions.
- Products actually available today, their intended customers, pricing and eligibility.
- What is free, what is paid, and any usage limits.
- Which broker, exchange, data, execution, payment and platform integrations are live, in beta, planned or unavailable.
- Verified customer outcomes, performance evidence, testimonials and permissions to publish them.
- Support hours, contact channels, response commitments and refund/cancellation policies.

Until confirmed, use explicit neutral language such as "in development", "availability varies", "data unavailable" or "example interface". Never fabricate customers, returns, uptime, partnerships, licenses, certifications, performance, live status or security guarantees.

## Proposed creative direction: The IFX Market Atelier

Create an editorial fintech identity inspired by real market infrastructure and disciplined research—not a generic crypto dashboard.

### Visual character
- Calm, precise, human, editorial and technically literate.
- Warm mineral paper / chalk surfaces for explanatory and editorial pages; deep ink surfaces reserved for the actual trading workspace.
- A restrained signal-copper accent, graphite typography and one clear semantic data palette. Do not use gold, cyan, violet, pink and emerald as simultaneous brand accents.
- Typography with a distinctive editorial display face paired with a highly legible product sans and tabular mono for data. Self-host approved font files where licensing permits; otherwise use resilient system fallbacks.
- Original diagrams, product screenshots, market annotations and commissioned photography. No random stock-trader photos, decorative AI-generated dashboards, fake candlesticks or meaningless globe/network illustrations.
- Motion should explain state or guide attention. Respect reduced-motion preferences and never animate critical market values in ways that imply movement not received from a provider.

### Design principles
1. **Evidence over adjectives:** product capability is demonstrated, not announced.
2. **One hierarchy:** each page has one primary task and one primary action.
3. **Real interface over mock interface:** product previews must use safe, clearly labelled demo data or actual connected data.
4. **Editorial rhythm:** strong grid, generous whitespace, controlled density, readable line lengths and intentional asymmetry.
5. **Accessible by default:** WCAG 2.2 AA target, keyboard-complete interactions, visible focus, sufficient contrast, reduced motion and touch targets.
6. **Responsive as a first-class design:** mobile layouts are designed, not compressed desktop layouts.
7. **Performance is part of design:** fast first render, stable layout, optimised imagery, minimal third-party scripts and no decorative canvas on constrained devices.
8. **Consistency without sameness:** public marketing, research/editorial, customer terminal and admin operations share foundations but have distinct density and task patterns.

## Proposed information architecture

### Public discovery
- Home: what IFXTrades does, who it serves, what is available now, proof and next step.
- Products: separate pages for each real product with audience, workflow, compatibility, pricing and limitations.
- Research & Insights: authored analysis with named authors, dates, methodology, source links and corrections.
- Education: courses, webinars, calendar and community with clear registration and access states.
- Company: people, business identity, contact and policies.
- Pricing: transparent plans, entitlements, billing, cancellation and FAQs.

### Customer workspace
- Overview: account status and meaningful next action.
- Products: only entitled and available features.
- Trading journal: import, review, analytics and export.
- Research/calendar: source, timestamp, impact, timezone and freshness states.
- Billing: invoices, subscription, refunds and entitlements.
- Help: searchable support, ticket history and clear escalation.

### Internal operations
- CRM and sales pipeline.
- Customer onboarding and retention.
- Payments, reconciliation and entitlement exceptions.
- Content publishing and moderation.
- Support queue and service-level reporting.
- Platform health, security audit and incident log.

Public navigation should not expose internal operations concepts. Customer and staff navigation should be role-specific.

## Ten-discipline design and engineering review

Treat these as ten specialist review lenses. They are not a claim that ten human employees have been hired.

1. **Creative direction:** brand narrative, visual distinction, art direction and consistency.
2. **Brand design:** logo usage, colour, typography, iconography and graphic assets.
3. **Product UX research:** user interviews, jobs-to-be-done, journey maps and usability evidence.
4. **Information architecture:** navigation, taxonomy, page hierarchy and content models.
5. **Product UI design:** grids, responsive layouts, component states and interaction details.
6. **Motion and interaction:** purposeful transitions, feedback, loading and empty states.
7. **Frontend architecture:** reusable tokens/components, route boundaries, maintainability and performance.
8. **Backend/data engineering:** API contracts, persistence, source provenance and failure states.
9. **Accessibility and QA:** WCAG 2.2 AA, keyboard/screen-reader testing, responsive/browser coverage.
10. **Growth and analytics:** funnel instrumentation, experiment design, SEO, conversion and retention measurement.

Each significant page change should be reviewed through all relevant lenses, not just approved because it looks attractive in a screenshot.

## Homepage redesign brief

The existing homepage should be treated as a content and UX redesign, not a colour refresh.

Recommended story:
1. A plain-English opening that explains the actual IFXTrades offer and intended audience.
2. A real product demonstration using a labelled sandbox, with no invented profit, win-rate, drawdown or verification metrics.
3. A small number of clearly differentiated product pathways, each with a specific outcome and limitations.
4. Research/education content that demonstrates expertise through original writing and traceable sources.
5. Credibility section containing only verifiable business facts, named people and approved customer evidence.
6. Clear pricing/availability and a low-friction next step.
7. Useful FAQ, support access and complete legal/risk disclosures.

Do not use "100% free forever", "institutional", "cryptographically audited", "zero-password", "direct sync", "verified desk" or performance claims unless the exact statement is verified and approved.

## Shared design system deliverables

- Brand foundations: palette, typography, spacing, grid, radii, elevation, icon rules and imagery direction.
- Semantic tokens: text, surface, border, focus, success, warning, danger, data-positive, data-negative and unavailable.
- Components: buttons, links, navigation, cards, forms, dialogs, tables, tabs, badges, charts, tooltips, alerts, skeletons and empty/error states.
- Patterns: page headers, data tables, filters, onboarding, pricing, article layouts and responsive dashboards.
- Content system: voice/tone, claims policy, editorial metadata, disclaimers and error messages.
- QA: visual regression, interaction tests, accessibility checks and performance budgets.

## Delivery sequence and acceptance gates

### Phase 0 — Discovery and evidence
- Inventory all routes, page templates, shared components, visual assets and analytics events.
- Map current user journeys and identify duplicate, abandoned and misleading experiences.
- Interview representative customers and staff; do not invent personas.
- Build a claim register: every public factual/product/security/performance claim has an owner and evidence.
- Confirm the business facts listed above.

**Gate:** no high-fidelity redesign until the real product, audiences and proof points are agreed.

### Phase 1 — Foundations
- Approve the creative direction and brand system.
- Build tokens and accessible component primitives.
- Establish screenshot baselines and responsive/accessibility checks.

**Gate:** token and component examples pass design review, keyboard checks and visual QA.

### Phase 2 — Homepage and core conversion
- Redesign home, product discovery, pricing and contact.
- Replace sample performance figures with safe demo data or remove them.
- Validate mobile and desktop journeys with real users.

**Gate:** usability tasks complete without critical blockers; no unsupported claims remain.

### Phase 3 — Customer workspace
- Redesign high-usage customer journeys using real service contracts.
- Make empty, loading, stale, unavailable, permission and error states first-class.
- Keep market and financial data provenance visible.

**Gate:** end-to-end tests prove the interface reflects persisted and authorised business data.

### Phase 4 — Operations and growth
- Role-specific CRM, support, finance and content workflows.
- Instrument acquisition-to-retention events with privacy-aware analytics.
- Run measured experiments; do not optimise on vanity metrics.

**Gate:** business owners can reconcile funnel and revenue metrics to source records.

## Engineering guardrails

- Work on this feature branch; do not redesign directly on `main`.
- Do not touch the frozen community voice branch or its frozen commit.
- Do not merge PR #9 or change its market-data branch as part of this redesign.
- Do not change payment, entitlement, auth, database schema, market providers or production environment settings in a visual redesign PR.
- Avoid broad rewrites. Change one journey at a time with tests and reviewable diffs.
- Do not add dependencies for visual effects without a measured need.
- Preserve route behaviour, metadata, structured data, analytics consent and legal disclosures.
- Every data-bearing visualisation must have a defined source, unit, timestamp, timezone and unavailable state.

## First implementation target

After owner confirmation of the factual brand inputs, start with a design-system proof of concept and a homepage prototype on this branch. The prototype must include:
- Desktop and mobile layouts.
- One coherent type and colour system.
- Original art direction and real product screenshots or clearly labelled sandbox UI.
- Working primary navigation and calls to action.
- Accessible focus, keyboard, reduced-motion and responsive states.
- No invented business proof or performance metrics.

The goal is a recognisable IFXTrades experience—not a generic AI-generated fintech template.


## Owner-approved direction (2026-11-23)

The product owner has confirmed the following decisions for this initiative:

- **Primary brand:** IFXTrades.
- **Audience:** Both retail traders and institutional / B2B customers.
- **Creative direction:** Editorial luxury fintech.

This approval resolves the brand, audience and creative-direction choices. It does not approve unverified product, commercial, regulatory, performance or security claims. IFXTrades is the public-facing master brand; product pathways should make the retail and institutional offers distinct and understandable without fragmenting the identity.

## Phase 0 repository audit — first-pass findings

Reviewed the current route shell, homepage, global stylesheet, navigation, footer and brand constants on this branch.

- The global stylesheet defines multiple competing palettes and then applies later overrides. The page-level hard-coded colours further bypass the token layer. The redesign should consolidate foundations rather than append another override block.
- The public homepage currently contains claims and apparent proof points that require owner verification before they can be reused: "100% Free Forever", cryptographically audited journaling, direct MT4/MT5 sync, "Verified Desk", sample profit / win-rate / drawdown figures, live macro labels, raw-spread support, and comparative competitor pricing/features.
- The navbar and footer display only "TRADES" despite the primary brand being IFXTrades. The footer also includes execution latency, cross-connect, custody and market-telemetry assertions that need evidence review.
- The public navigation is currently product-tool heavy. Retail and B2B discovery need clear pathways, while customer and staff workflows should remain role-appropriate.
- The app already has established routing, auth, analytics, metadata, and shared layout behaviour. These must be preserved while redesigning presentation and information architecture.

### Immediate implementation sequence

1. Build a brand and claim inventory, distinguishing verified, owner-confirmed, demo-only, planned and unsupported content.
2. Define a single editorial design foundation with semantic tokens for editorial surfaces, product workspace surfaces, typography, spacing, borders, focus and data states.
3. Prototype the public site shell and homepage with two clear audience pathways (Retail and Institutional / B2B), using only verified capability statements and clearly labelled demonstration content.
4. Review representative product, research, education and B2B routes before expanding the system across the entire route tree.

### First-pass acceptance criteria

- The IFXTrades wordmark/name is consistently and correctly represented in navigation, footer, metadata and page identity.
- Retail and Institutional / B2B visitors can identify the relevant pathway without being forced through a single generic funnel.
- No fabricated metrics, testimonials, live statuses, provider coverage, integrations, execution claims or competitor comparisons appear as factual proof.
- Existing route destinations, authentication entry points, SEO metadata, legal disclosures and responsive behaviour remain intact.
- Design foundations are defined once; page-level exceptions are documented rather than patched with global CSS overrides.


## Phase 1 implementation and hardening update

The first public-facing slice is implemented on the feature branch:

- The homepage now uses an editorial paper / graphite / copper visual direction and gives retail traders and institutional / B2B visitors separate starting paths.
- The homepage exposes only neutral, non-performance marketing language and does not repeat the legacy sample profit, win-rate, drawdown or member-count display.
- Shared navigation uses the IFXTrades name and clearer audience-led destinations. Unverified "free" claims were removed from the primary CTA.
- The footer identity and introductory copy were aligned to IFXTrades; unsupported execution-infrastructure badges were removed.
- The homepage content wrapper avoids nesting a second `main` landmark inside the shared layout's main landmark.
- A keyboard-accessible skip link was added to the shared shell. The editorial header and mobile drawer receive responsive styles appropriate to the paper-based visual system.
- A focused homepage test suite covers the audience pathways, research / education destinations, and removal of retired sample proof points.

### Market ticker safety hold

The legacy `LiveMacroTicker` component on the current `main` baseline seeds hard-coded prices and marks them `LIVE`. The redesign branch intentionally stops rendering that shared widget rather than reimplementing provider logic or showing unverified financial data. It should be reconsidered only after the separate source-verification market-data repair is integrated and its source, timestamp, freshness and unavailable states are validated. No market provider, API contract or quote-processing logic was changed in this redesign branch.

### Verification still required

- Execute `npm run test`, production build, and `npm run qa:headless` against the PR preview.
- Check 390px, 834px and 1440px viewports for overflow and header/drawer behaviour.
- Confirm all navigation targets remain valid, including protected customer routes and B2B routes.
- Conduct keyboard, screen-reader, contrast and reduced-motion review.
- Keep PR #15 in draft until CI and browser QA evidence is available.


### Live market ticker restored — verified pipeline

The shared live ticker is part of the editorial shell again. It now uses the source-verified market service and server API implementation from the market-data repair work:

- No hard-coded default prices or synthetic percentage/spread/timestamp fallbacks.
- Provider requests stay server-side behind `/api/intelligence/market`.
- Quote status and source timestamp are carried into each ticker item; LIVE, DELAYED, LAST KNOWN, SETUP REQUIRED and UNAVAILABLE are distinct.
- Existing Twelve Data / Supabase market adapter remains the primary licensed-feed path and requires explicit public redistribution authorization.
- The public Binance fallback is limited to the approved BTC/USD quote. FX and metals must remain unavailable or last-known until their public redistribution rights and configured source are confirmed.
- The top ticker is restored below the editorial brand shell; navigation offsets and content spacing account for the ticker height.

The implementation is carried into this branch so the redesign can be reviewed as a coherent experience. PR #9 remains open as the original standalone market-data repair; coordinate review to avoid merging duplicate market-data changes twice.


## Refined visual target — brokerage-grade, distinctly IFXTrades

**Owner direction:** The experience should carry the confidence, structure and product depth people expect when visiting a major international brokerage website. Sites such as Vantage and Markets4you are quality benchmarks for clarity, navigation and customer journeys—not templates to copy.

### What the experience must communicate

- **A substantial financial technology company:** a clear corporate identity, deliberate page hierarchy, complete product catalogue, consistent navigation, considered disclosures and a real support / contact path.
- **A connected product ecosystem:** market information, platforms, trader tools, research, education, partnerships and institutional enquiries should be discoverable as distinct but related services.
- **Two deliberate customer journeys:** retail traders should find tools, market context, research and learning quickly; brokers and financial firms should find the relevant technology and institutional enquiry routes without being forced through a retail funnel.
- **A credible market experience:** keep the shared ticker visible. LIVE must mean a fresh, validated provider quote. Every figure needs source and timestamp context; stale or unavailable prices must never be replaced with decorative sample values.
- **A real product story:** use screenshots or interactions from working IFXTrades products. Any designed navigation preview must be labelled as a preview, never presented as a functioning trading terminal.
- **Trust through disclosure:** publish the verified legal entity, service perimeter, regulatory status (where applicable), product availability, fees and risk disclosures in a findable location. If IFXTrades is a technology or research provider rather than the customer's broker, state that clearly.

### Visual execution

- Use deep ink / navy surfaces for the corporate hero and real product workspace; use warm white / mineral paper for research, education and explanatory content.
- Keep copper as a restrained signature accent. Use clear semantic colors for price movement and system states rather than decorative neon.
- Use strong editorial typography, precise data typography, disciplined spacing, clean borders and responsive product cards. Avoid random gradients, glass effects, decorative telemetry and exaggerated performance claims.
- Make client access, product discovery, institutional enquiries and support actions visibly distinct. Avoid dead-end calls to action and route labels that do not describe the destination.
- Build every navigation, card, form and action for keyboard, touch, reduced-motion and mobile use.

### Non-negotiable boundary

A brokerage-grade design **does not** make IFXTrades a licensed broker, custodian, liquidity provider or execution venue. Do not add account types, leverage, spreads, commissions, deposit promises, execution metrics, regulatory badges, client-fund claims or broker relationships unless the exact legal entity and supporting evidence are confirmed. Never copy another broker's distinctive layouts, language, imagery or brand assets.
