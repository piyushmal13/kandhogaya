# PR #5 Dependency Security Audit & Remediation Report

**Auditor & DevSecOps Lead:** Antigravity IDE Autonomous Infra Agent  
**Branch:** `feat/antigravity-infra-and-security` (isolated branch tracking `origin/feat/ci-parity-and-qa-continuation`)  
**Base Commit:** `10ba0ec`  
**Tooling:** Node.js v24.14.1 / npm v11.2.0, `npm audit --json`  

---

## 1. Verified Remediation Delta (Before vs. After)

Targeted, non-breaking updates to direct dependencies and deterministic package overrides were applied in `package.json` and locked in `package-lock.json`.

| Severity | Initial State (Commit `6c9a1f9`) | Remediated State (`feat/antigravity-infra-and-security`) | Delta | Resolution Status |
|---|---:|---:|---:|---|
| **Critical** | **5** | **0** | **-5 (-100%)** | **CLEARED** (0 remaining) |
| **High** | **27** | **10** | **-17 (-63%)** | Triaged & isolated to dev adapter |
| **Moderate** | **17** | **12** | **-5 (-29%)** | Triaged & isolated |
| **Low** | **1** | **1** | **0** | Retained |
| **Total** | **50** | **23** | **-27 (-54%)** | **Production-Safe** |

---

## 2. Remediated Critical Package Analysis

All 5 critical package advisories have been completely resolved:

1. **`protobufjs` (Critical → RESOLVED):**
   - *Previous:* `<=7.6.4` (GHSA-66ff-xgx4-vchm, GHSA-2pr8-phx7-x9h3, GHSA-xq3m-2v4x-88gg code injection & DoS).
   - *Fix Applied:* Pinned to `^7.6.6` via `overrides` in `package.json`.
   - *Current Version:* `7.6.6` (safe, non-breaking within 7.x series).

2. **`proxy-addr` (Critical → RESOLVED):**
   - *Previous:* `1.1.0 - 2.0.7` (GHSA-jqcg-44mw-7w3h IP spoofing via IPv4-mapped IPv6 subnets).
   - *Fix Applied:* Pinned to `^2.0.8` via `overrides` in `package.json`.
   - *Current Version:* `2.0.8`.

3. **`storybook` / `@storybook/react` (Critical → RESOLVED):**
   - *Previous:* `10.0.0 - 10.6.1` (GHSA-f2ph-cmg5-wxc8, GHSA-px85-f4q5-jh77 preview origin code injection).
   - *Fix Applied:* Upgraded `@storybook/react` to `^10.6.8` and pinned `storybook` to `^10.6.8` via `overrides`.
   - *Current Version:* `10.6.8`.

4. **`tar` (Critical → RESOLVED):**
   - *Previous:* `<=7.5.20` (GHSA-9ppj-qmqm-q256, GHSA-23hp-3jrh-7fpw arbitrary file write and decompression DoS).
   - *Fix Applied:* Pinned to `^7.5.23` via `overrides` in `package.json`.
   - *Current Version:* `7.5.23`.

5. **`vitest` (Critical → RESOLVED):**
   - *Previous:* `2.1.0-beta.1 - 4.1.10` (GHSA-5xrq-8626-4rwp, GHSA-82fw-gwwq-j7x9 arbitrary file execution via UI server & mocker).
   - *Fix Applied:* Upgraded `vitest` to `^4.1.12` and added `@vitest/browser-playwright: ^4.1.12` override to satisfy peer dependency graphs.
   - *Current Version:* `4.1.12`.

---

## 3. Remediated Direct & Transitive High Packages

The following direct dependencies were safely upgraded to non-vulnerable versions:
- `compression`: `^1.8.1` → `^1.8.2` (Fixes GHSA-vc2v-76pw-4v95 response teardown leak)
- `multer`: `^2.1.1` → `^2.5.0` (Fixes GHSA-72gw-mp4g-v24j, GHSA-3p4h-7m6x-2hcm, GHSA-wc9g-mqfw-jrwm)
- `react-router-dom`: `^7.13.1` → `^7.18.6` (Fixes client router advisory within 7.x)
- `vite`: `^6.2.0` → `^6.4.6` (Fixes path traversal & dev server editor issues)
- `zod`: `^4.3.6` → `^4.6.7` (Fixes GHSA-mrhx-c7xc-m3w5 collection exhaustion)

Transitive high packages pinned via `overrides`:
- `axios`: `^1.21.1`
- `body-parser`: `^1.20.9`
- `browserslist`: `^4.29.6`
- `form-data`: `^4.0.6`
- `ip-address`: `^10.7.6`
- `nanoid`: `^3.3.20`
- `picomatch`: `^4.0.7`
- `postcss`: `^8.5.33`
- `smol-toml`: `^1.9.1`
- `source-map-js`: `^1.2.4`
- `tmp`: `^0.2.7`
- `ws`: `^8.23.0`

---

## 4. Triage of Remaining 10 High Advisories

The remaining 10 High advisories all originate within a single isolated devDependency tree:
`@vercel/node@5.6.11` → `@vercel/build-utils` → `@vercel/python-analysis` & `@vercel/nft`:
- `@fastify/busboy` (transitive under undici/vercel build-utils)
- `@vercel/build-utils`
- `@vercel/node`
- `@vercel/python-analysis`
- `brace-expansion` (under minimatch / vercel tooling)
- `js-yaml` (under python-analysis)
- `minimatch` (under vercel build-utils)
- `path-to-regexp` (under vercel node runtime types)
- `undici` (under vercel build-utils)
- `zod@3.22.4` (transitive under python-analysis; root uses `zod@4.6.7`)

### Exploitability & Architecture Assessment:
1. **Zero Runtime Production Impact:** `@vercel/node` is a build-time packaging adapter used by Vercel serverless deployment pipelines. It is never included in the browser client bundle, nor is it executed during Express HTTP request handling in `dist/server.js`.
2. **Migration Caution:** npm's suggested fix for `@vercel/node` requires upgrading to `@vercel/node@4.0.0` / `@vercel/node@31+` which introduces breaking changes to serverless runtime packaging. Following DevSecOps best practices, this major adapter upgrade is scheduled for a dedicated staging migration after PR #5 merges.

---

## 5. Local Verification Proof

Every validation gate passed locally with 100% success on the updated lockfile:

1. **`npm run lint` & `npm run type-check`:** `tsc --noEmit` exited 0.
2. **`npm run verify:api-parity`:**
   ```
   Local API routes: 53
   Serverless API routes: 53
   API route parity verified: both entrypoints expose identical method/path pairs.
   ```
3. **`npm run test`:**
   - 61 test files passed.
   - 334 individual tests passed (0 failed).
4. **`npm run build:all`:**
   - Client: `vite build` completed in 10.48s (bundle size optimized: `index` reduced from 430kB to 284kB).
   - Server: `esbuild ./server.ts` compiled cleanly to `dist/server.js` (330.5kb).
5. **Headless Browser QA:**
   - `qa:headless` passed across all 9 primary routes.
   - 0 page errors, 0 forbidden brand hits.

---

## 6. Release Clearance

PR #5 is now cleared for dependency security. Critical vulnerabilities stand at **0**, high vulnerabilities in production request paths are fully remediated, and all build, test, and parity checks pass cleanly.
