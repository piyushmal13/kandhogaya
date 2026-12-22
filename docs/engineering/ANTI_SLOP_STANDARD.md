# IFXTrades Anti-Slop Standard

- **Visual:** No generic AI dashboard templates, gratuitous gradients, glowing borders, fake charts, or non-functional buttons. Every interactive control must execute real behavior with loading, empty, error, stale, and permission-denied states.
- **Code:** Smallest cohesive change that solves the verified problem. No speculative abstractions, no duplicate financial math, no swallowed errors, no dead unsafe helpers, no hardcoded fake prices/scores.
- **Quantitative:** Every calculation (sizing, fees, gaps, SL/TP ordering, FX cross-rates) needs an independently derived numerical oracle test (`qaWave5Oracles.test.ts`, `forexMath.test.ts`, `qaWave8Convergence.test.ts`).
- **AI:** Never label deterministic local parsing as LLM inference. Surface rate limits (`429 Retry-After`) and stale cancellations honestly. Never lose confirmed strategy constraints silently.
- **Verification Honesty:**
  - Passing build ≠ passing customer journey.
  - Screenshot ≠ correct numerical math.
  - HTTP `200` ≠ functioning feature.
  - Mocked provider ≠ live provider.
  - Use explicit lifecycle states from `TASK_REGISTRY.json`.
