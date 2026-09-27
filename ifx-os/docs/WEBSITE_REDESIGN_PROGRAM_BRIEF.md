# IFXTrades Institutional Website Redesign Program

## Status
Authoritative design-program brief. Planning/audit only. No production UI changes are implied by this document.

## Objective
Rebuild the public IFXTrades website into a clear, premium, fintech-grade digital experience with a strong information architecture, disciplined visual system, real-data integrity, conversion clarity, and a product ecosystem that can scale.

## Current architecture baseline
The repository uses React/Vite/Tailwind and already has website read-model/adaptor layers connecting canonical events, validated intelligence, and validated editorial content to the public website. The Phase 7 audit also identified historical theatrical/synthetic UI patterns that must not return.

## Program principles
1. Clarity before complexity.
2. Product truth before visual theatre.
3. Real data only where data is presented as live/real.
4. One coherent design system across marketing, product, research, and partner experiences.
5. Progressive disclosure: the homepage communicates the business first; depth lives in dedicated pages.
6. Separate public marketing from authenticated operations.
7. Design from information architecture and user journeys, not isolated components.
8. Preserve existing security, data, and distribution controls.
9. No unsupported performance, regulatory, customer, partner, revenue, or trading-result claims.
10. Mobile, accessibility, performance, SEO, and conversion are first-class requirements.

## Proposed top-level site architecture
- Home
- Markets / Intelligence
- Research / Insights
- Trading Technology
- QuantX / Algorithms
- Academy
- Trader's Gym
- Brokers / Broker Network
- Partners
- Institutional / Enterprise
- About
- Contact
- Legal / Risk / Disclosures

Authenticated products must remain separated from public marketing navigation:
- Trader dashboard
- Partner portal
- Operations command center
- Admin
- Agent/internal tools

## Primary homepage hierarchy
1. Clear positioning and primary CTA
2. Live market/intelligence proof using verified data
3. What IFXTrades does — expressed as a small number of understandable pillars
4. Product ecosystem
5. Research/intelligence experience
6. Technology / quantitative infrastructure
7. Broker/partner ecosystem
8. Education + trader development
9. Trust, disclosures, company information
10. Final conversion CTA

## Visual direction
- Institutional fintech rather than generic AI landing page.
- Deep neutral base with restrained metallic/gold accenting and high-quality typography.
- Strong grid, deliberate whitespace, clear hierarchy, subtle motion.
- Data visualisation used as evidence, not decoration.
- Avoid excessive glowing gradients, random cards, noisy dashboards, gratuitous 3D, and template-like AI visual patterns.
- Use real photography/brand imagery only where it improves credibility and has provenance.
- Build a reusable component library and token system before page-by-page styling.

## Reference-study dimensions
The redesign program should study, without copying, established patterns from:
- leading multi-asset/FX brokers: navigation, trust architecture, platform presentation, market access, account CTAs, disclosures
- broker/research information platforms: searchable data, broker profiles, comparison and evidence presentation
- AI trading products: product explanation, workflow storytelling, demos, onboarding
- institutional fintech: typography, information density, composure, credibility, enterprise positioning

Current external references reviewed during program definition include VT Markets, CPT Markets, WikiFX, and VibeTrader.

## Non-negotiable truth constraints
Do not fabricate:
- live market prices
- execution latency
- client counts
- success rates
- testimonials
- broker licences
- partnerships
- trading performance
- assets under management
- revenue
- awards
- regulatory status

Any market, regulatory, broker, partnership, or performance claim must be backed by a verifiable source and presented with the appropriate qualifier.

## Engineering program
Before implementation:
1. Inventory every public route and determine keep/rework/merge/remove.
2. Audit homepage components for redundancy, synthetic data, dead routes, and confusing copy.
3. Define the information architecture and navigation model.
4. Define design tokens and component primitives.
5. Define responsive layout system.
6. Define content model and ownership for every section.
7. Define data contracts for every dynamic section.
8. Define performance and accessibility budgets.
9. Define SEO/structured-data requirements.
10. Build representative page shells before full-page migration.
11. Perform visual QA at desktop/tablet/mobile.
12. Perform functional, accessibility, performance, and security regression testing.

## Delivery strategy
Use parallel specialist workstreams, but one canonical architecture owner and one design system. Parallel work must merge through explicit contracts and never create competing implementations.

Suggested workstreams:
- Program architecture
- UX / information architecture
- Design system
- Brand / art direction
- Homepage
- Product pages
- Intelligence / research
- QuantX / technology
- Academy / Trader's Gym
- Broker / partner ecosystem
- SEO / content
- Performance / accessibility
- QA / visual regression
- Security / trust / compliance content
- Analytics / conversion measurement
- Release / deployment

## Definition of done
The redesigned site is not complete merely because it looks better. It must:
- communicate the business in seconds
- make the product ecosystem understandable
- provide obvious next actions for different audiences
- use coherent institutional visual language
- expose only verified data/claims
- work across supported devices
- meet agreed accessibility/performance targets
- have no dead links or confusing route duplication
- preserve existing backend/data safety boundaries
- pass automated and visual regression checks
- be deployable through the existing production pipeline

## Phase rule
This document does not authorize autonomous visual implementation or destructive replacement of the existing site. The next action is a full repository and live-site UX/design audit, followed by an approved target information architecture and design-system specification.
