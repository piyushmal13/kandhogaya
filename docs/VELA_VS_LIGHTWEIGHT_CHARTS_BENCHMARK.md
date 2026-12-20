# Chart Engine Benchmark: Lightweight Charts v5.3.0 vs. Vela v0.11.4

**Date:** 2026-12-20  
**Environment:** Headless Chromium (Playwright), isolated worktree `infinity/v6/vela-eval`, 10,000-bar OHLCV CSV dataset.  
**Pinned Sources:** `lightweight-charts@5.3.0` (Apache-2.0) vs `@luxalgo/vela@0.11.4` (Apache-2.0, commit `7486fe6bc1c99915ac10620d491eab029b211fbc`).

---

## 1. Measured Comparison

| Dimension | `lightweight-charts@5.3.0` | `@luxalgo/vela@0.11.4` |
|---|---:|---:|
| **Bundle Chunk (Raw / Gzip)** | `183.90 kB` / `59.50 kB` (`vendor-lwcharts`) | `1,564.06 kB` / `443.44 kB` (lazy chunk) |
| **Runtime Dependencies** | `0` external | `1` (`@luxalgo/vela-ui@^0.4.7`) |
| **1,000-Bar Render Latency (Chromium)** | `269 ms` | `851 ms` |
| **10,000-Bar Render Latency (Cold / Warm)** | `398 ms` / `404 ms` | `1,335 ms` / `387 ms` |
| **JS Heap (1k / 10k Bars)** | `28 MB` | `28 MB` |
| **50,000-Bar CSV Cap** | Rejected by `parseResearchCsv` 10,000-bar safety limit | Rejected by `parseResearchCsv` 10,000-bar safety limit |
| **Security Audit (`@luxalgo/vela`)** | `0` advisories | `0` advisories (`@luxalgo/vela` + `@luxalgo/vela-ui`; 24 repo advisories are pre-existing in unrelated transitive deps) |
| **Canvas Elements** | Standard Lightweight Charts layers | `7` canvas layers |
| **Desktop / Mobile Overflow** | `0 px` / `0 px` | `0 px` / `0 px` |
| **Page Errors** | `0` | `0` |
| **Built-in Drawing / Workspace Chrome** | Minimal (custom UI required) | Rich (`VelaWorkspace`, drawing toolbar, native studies) |
| **License & Attribution** | Apache-2.0 (TradingView attribution) | Apache-2.0 (`NOTICE` Section 4(d) visible Vela attribution required) |
| **Scripting Addon (`@luxalgo/vela-pinets`)** | N/A | **Not installed** (AGPL considerations; excluded per policy) |

---

## 2. Engineering Decision

- **Keep `lightweight-charts@5.3.0` as the default Research Studio chart engine** (`~7.45x` smaller gzipped bundle, `~3.35x` faster 10,000-bar cold render, already integrated with our trade markers, overlays, and RSI/ATR sub-pane).
- **Retain `VelaChartAdapter.tsx` strictly behind `research_vela_chart: false`** (lazy-loaded so it adds `0` bytes to the default bundle) for future opt-in multi-chart / drawing-heavy workspace evaluation, with full `THIRD_PARTY_NOTICES.md` and built-in Vela attribution preserved.
