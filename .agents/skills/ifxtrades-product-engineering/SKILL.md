---
name: ifxtrades-product-engineering
description: >
  Use when changing IFXTrades product flows, trading journal or risk calculations,
  market/news data, SEO, CRM/course workflows, integrations, or production readiness.
---

# IFXTrades product engineering workflow

Use this skill for code or product changes in this repository. Work in a small,
reviewable chunk with observable acceptance criteria.

## Start from current state

1. Read the affected route, its data/service path, nearby tests, and the current
   implementation record. Search only the call path needed for the change.
2. Check `AGENTS.md`, the package scripts, and recent CI before assuming an
   old feature description or issue is still current.
3. Keep terminology consistent: “Trading Journal” is the search category;
   “IFX Tradebook” is the product name. Do not create separate products or
   duplicate records for these names.

## Truth and financial integrity

- Never invent trades, balances, prices, event times, forecast values, user
  counts, verified outcomes, saved losses, broker coverage, webinar attendance,
  or feed freshness.
- For market and calendar content, retain provider/source, event timestamp,
  fetch/as-of time, and stale/unavailable state. If a provider fails, show a
  clear unavailable/last-updated state; do not substitute a plausible number.
- A risk result is valid only when every input is finite and positive, and the
  selected instrument has a supported, documented contract specification.
  Suppress result values and safety labels when invalid or unsupported.
- Clearly distinguish user-entered, broker-imported, provider-sourced, and
  model-estimated values. A persistence readback confirms storage only; it
  does not verify a market price, calculation, or trade.
- Use competitor research to identify jobs, capabilities, pricing, and
  learning loops. Build original UX and code; do not copy source code, branded
  layouts, or proprietary content.

## Route to existing skills

Read the most relevant existing repo skill instead of installing another copy:

- TypeScript / React changes: `typescript-pro`, `react-modernization`,
  `vercel-react-best-practices`, and `vercel-composition-patterns`.
- API, data, or Supabase changes: `api-design-principles`,
  `supabase-postgres-best-practices`, and `supabase`.
- Security or financial-account handling: `security-auditor`.
- UI, accessibility, and mobile QA: `better-accessibility`,
  `web-design-guidelines`, `interface-review`, and `e2e-testing-patterns`.
- Product/market research: `customer-research`, `competitor-profiling`,
  `pricing`, `product-marketing`, and `free-tools`.
- SEO and editorial workflows: `seo-audit`, `programmatic-seo`,
  `content-strategy`, and `schema`.

## Chunk, test, review

1. State the user-visible problem and measurable acceptance criteria before
   editing.
2. Keep one coherent concern per branch/PR. Add regression coverage for the
   behavior being changed and run relevant checks. Use repository CI for full
   cross-surface verification.
3. Review the resulting diff for dead sample data, unsupported financial
   claims, inaccessible labels, route aliases, API parity, privacy boundaries,
   and stale docs/SEO metadata.
4. Record what changed, verification results, known limits, and follow-up risks
   in the existing implementation log. Do not deploy or merge a draft PR.
5. For course/content edits, verify the saved lesson, its publication state,
   CRM attribution/audit event, and the learner-facing link as one workflow.
