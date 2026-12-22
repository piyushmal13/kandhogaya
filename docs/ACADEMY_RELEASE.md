# Academy release evidence

## Live course inventory

The public catalog returned `baseline_seed`, 5 tracks, 18 lessons, 18 lesson image fields, 13 worked-case fields and 54 quiz items on 23 December 2026 IST. These are course records, and the fetch does not verify teaching claims or individual enrollment. There were 20 distinct reference URLs. The range-request check returned 17 successful responses, 2 CME responses unavailable to the HTTP probe and one MQL5 404. The official CME market-data notice was independently readable in web research. The MQL5 reference path was corrected in the baseline curriculum.

| Existing record | Topics reviewed | Release handling |
| --- | --- | --- |
| FIN-101 / FIN-102 / FIN-103 | FX quotes and crypto products, session windows, venue clocks and liquidity claims | Existing IDs and case fields retained. Fixed claims of uniform rollover spread multiples. The new free lessons require quote, timezone and cost evidence. |
| FIN-104 / FIN-105 / FIN-106 | Risk budget, central banks and systematic execution | Existing study path retained. New work adds budget and gap arithmetic, point-in-time event data and execution checks. |
| FIN-201 / FIN-202 / FIN-203 | Real yields, rate spreads and futures positioning | Preserve titles and records. Treat rate expectations as estimates and teach bond duration and macro vintage separately. |
| FIN-301 / FIN-302 / FIN-303 | Liquidity hypotheses, price patterns and execution costs | Keep case values under “Illustrative example”. Use timestamp-aligned spread and fill studies for free practice. |
| FIN-401 / FIN-402 / FIN-403 | Fractional Kelly, loss gates and simulation | Removed fixed survival and drawdown-improvement claims from reviewed Kelly material. Live claims in CRM-managed overrides require separate editorial review. |
| FIN-501 / FIN-502 / FIN-503 | MQL5 event handling, journal sync and calendar controls | Repair the cited MQL5 URL. Free capstone works with a simulator or spreadsheet. Existing program retains its administered course settings. |

## Product and data flow

- English `/academy` and `/research` open the free course library. `?study=ID` opens a shareable lesson. Existing `?lesson=ID`, `#curriculum-tracks`, localized entry points and `?program=cohort` still select the existing workspace.
- The free program has eight tracks and 24 lessons, with original explanations, illustrative data tables, worked solutions, graded checks and an independent capstone. The survey figure compares April 2019 and April 2022 daily averages and selected instrument shares as printed in the [BIS 2022 release](https://www.bis.org/statistics/rpfx22_fx.htm). The generated cover has been removed. Numerical comparisons use the example values in curriculum data.
- Guests save completion and resume position in browser storage. Verified signed-in profiles use a separate device key. A verified Turso commit acknowledges synchronized completions and is idempotent. The Academy Learners CRM panel selects Global Markets and the existing cohort separately. Historical time remains recorded on older rows. Future page views do not synthesize elapsed study minutes.
- Both progress endpoints use existing session verification and private, uncached responses. Cohort rows are found by verified identity, with confirmed-email compatibility for historical keys. Free program writes are keyed by program and immutable user ID and transactionally merge valid lesson IDs in the existing telemetry table. A storage failure leaves device progress available and shows account sync as unavailable.
- Production enrollment, billing and partner workflows need a hosted acceptance pass with a non-owner identity. Verify the separate product access behavior for the signed-in cohort using approved sandbox records. The free curriculum's completion signal measures study progress and does not certify professional competency.

## Reference checkouts

Ten revision-pinned reference repositories were fetched in a scratch directory for documentation, pedagogy, accessibility and analytical methods. The app does not depend on their runtime, and their text and graphics were not copied into the lessons.

| Repository | Revision | Reviewed for |
| --- | --- | --- |
| OpenIntroStat/openintro | be3dc62 | Worked examples and practice structure |
| jupyter-book/jupyter-book | 580c5fc | Reader navigation and project organisation |
| quarto-dev/quarto-web | f5e71b1 | Cross-references and reader documentation |
| google/styleguide | c0dac57 | Direct instructions and accessible prose |
| w3c/wai-website | 5832e3e | Accessible navigation and focus guidance |
| plotly/plotly.py | 649f96d | Comparative figure concepts |
| matplotlib/matplotlib | f0f561f | Figure labelling and visible units |
| pandas-dev/pandas | 618119b | Timestamp alignment and as-of joins |
| scikit-learn/scikit-learn | f8b5af7 | Time-ordered evaluation |
| binance/binance-spot-api-docs | 2ec5e9c | Public order-book conventions |

Before promotion, confirm the historical chart and all lesson deep links on the hosted preview. Exercise verified account A completion, account B isolation, repeat submission, sign-out, storage failure and CRM program filters with isolated records. Compare the baseline and candidate at 360 and 390 CSS pixels and at desktop width. Check that no database update is accepted as successful unless the write is acknowledged. Roll back through review and rerun the compatible frontend/API pair checks if needed.

## Final assessment and release checks

Each track includes a portfolio project and a self-review rubric. The final uses eight separate numerical cases. A signed-in learner with a confirmed email, all 24 completion IDs in the server record and eight correct answers receives one IFXTrades completion certificate. Lesson completion is self-reported. The final is server-scored, repeatable and unproctored. It does not assess project quality, grant academic credit or provide a public verification service.

The existing learner payload stores the award ID, email at issuance, timestamp and score. The CRM view displays the ID under Global Markets. The learner can retrieve and print the award from the library. No historical enrollment or transaction is removed. No schema change is needed.

For hosted acceptance, confirm the Cloudflare preview targets an isolated Render API and separate authentication and storage before sign-in. Check a returning paid test learner in a clean browser, complete the course and final, reload and compare the certificate ID with CRM. Sign out and use a free test learner on the same device. Verify no paid access, progress or certificate carries over. Sign back into the paid account in a fresh profile and verify restoration. Check both mobile themes and print output. A local or CI fixture does not prove hosted account restoration.
