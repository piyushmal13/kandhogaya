# IFXTrades Technical Debt Register
*Continuous Remediation & Code Health Tracking*

---

| Item ID | Component | Description | Impact | Remediation Plan | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TD-01** | `api/index.ts` | Potential route drift between local `server.ts` and Vercel serverless `api/index.ts`. | High (404 on edge if routes diverge) | Standardize shared route controllers and enforce automated route parity testing. | **IN PROGRESS** |
| **TD-02** | Agent Instruction Sprawl | 10 separate IDE folders (`.claude`, `.codebuddy`, `.cursor`, `.trae`, etc.) holding duplicate agent rules. | Medium (Instruction drift across free LLMs) | Establish authoritative single source of truth in `AGENTS.md` and `.antigravity/rules.md`. | **RESOLVED** |
| **TD-03** | CSP Directives | Strict CSP previously blocked Supabase WebSockets and DoubleClick Analytics pings. | Medium (Console errors in browser QA) | Updated `vercel.json` with `wss://*.supabase.co` and `https://*.g.doubleclick.net`. | **RESOLVED** |
| **TD-04** | Deprecated Dependencies | Warnings during `npm install` on deprecated packages (`node-domexception`, old `glob`). | Low (Non-breaking build warnings) | Audit dependency tree with `npm audit` and bump non-breaking minor versions. | **SCHEDULED** |
| **TD-05** | JSDoc Documentation | Several server-api controllers lack comprehensive architectural JSDoc comments. | Low (Readability for free models) | Add TypeScript docstrings across all controllers in `server-api/controllers/`. | **SCHEDULED** |
