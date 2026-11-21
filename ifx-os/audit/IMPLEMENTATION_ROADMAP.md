# IFXTrades Master Implementation Roadmap
*Version 1.0 Milestone Schedule & Departmental Work Breakdown*

---

## Milestone 1: Environment & Registry Standardization (COMPLETED)
- [x] Full forensic repository audit and automated test verification (55 suites, 309 tests passing).
- [x] Complete inventory, architecture mapping, and security threat modeling.
- [x] Antigravity skills and MCP server registry documentation.
- [x] Elimination of all legacy bot terminology and personal identity leaks.

## Milestone 2: CI/CD & Automated Quality Gates (ACTIVE)
- [x] Strict linting (`tsc --noEmit`), image alt check (`altCheck.js`), and unit testing (`vitest run`).
- [ ] Upgrade `.github/workflows/ci.yml` to include Playwright headless browser smoke tests and Supabase RLS verification.
- [ ] Implement automated weekly security scan and dependency vulnerability alerting via GitHub Actions.

## Milestone 3: Core Forex Business Ecosystem Polish
- [x] **IFX Intelligence Wire (`/intelligence`):** Live macro news feed with automated sentiment and event impact badges.
- [x] **Automated Tradebook (`/tradebook`):** Systematic risk logging and Kelly/non-Gaussian position sizing formulas.
- [x] **Strategy Risk Auditor (`/auditor`):** Code upload and parsing for prop-firm drawdown rules (<4.5% limit).
- [x] **Bespoke Algo Engineering (`/algorithms`):** Custom white-box MQL5/MT4 client development intake.
- [x] **Partner & IB Network (`/partners`):** Vetted Tier-1 ECN broker listings with transparent rebate disclosures.
- [x] **Sunday Live Academy (`/academy`):** Co-branded institutional market webinars and sponsor profiles.

## Milestone 4: Operations & Self-Healing Telemetry
- [x] Operations audit log and authoritative kill switch architecture in `ifx-os`.
- [x] Real-time attribution tracking (`?ref=`, `?campaign=`) captured on landing and synced to CRM.
- [ ] Continuous headless health check daemon reporting response codes and console logs.
