# IFXTrades Operations: Failure Log

*Zero active blocking failures at this time.*

---

| Incident ID | Date | Affected Component | Root Cause | Resolution | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **FAIL-001** | 2026-11-21 | `index.html` | Duplicate unclosed `twitter:description` string rendered in DOM body. | Removed stray tag from `index.html`. | **RESOLVED** |
| **FAIL-002** | 2026-11-21 | Client bundle | Uncaught `ReferenceError: process is not defined` in browser. | Injected `define: { 'process.env': JSON.stringify({}) }` into `vite.config.ts`. | **RESOLVED** |
| **FAIL-003** | 2026-11-21 | `webinars` table | Missing `speaker_role` column caused 400 error on PostgREST fetch. | Executed `ALTER TABLE webinars ADD COLUMN IF NOT EXISTS speaker_role TEXT;` via direct PostgreSQL. | **RESOLVED** |
| **FAIL-004** | 2026-11-21 | `performance_results` table | Multiple rows had `is_featured = true`, violating `.maybeSingle()` query requirement. | Executed SQL to keep only single most recent month featured. | **RESOLVED** |
