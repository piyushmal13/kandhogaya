# Financial Calculator & Deterministic Math Validation Report
*Independent Mathematical Validation & Edge Case Audit*

---

## 1. Mathematical Formulation Audit

### A. Position Sizing & Lot Size Equation
$$\text{Risk Amount (\$) } = \text{Account Balance} \times \left(\frac{\text{Risk \%}}{100}\right)$$
$$\text{Calculated Lot Size} = \frac{\text{Risk Amount}}{\text{Stop Loss (pips)} \times \text{Pip Value per Standard Lot}}$$
- **Rounding Rule:** Rounded down to 2 decimal places using `Math.floor(rawLotSize * 100) / 100`.
- **Minimum Floor:** Clamped to `0.01` lots.
- **Validation Result:** **VERIFIED**.

### B. Currency & Commodity Contract Specifications
- **Forex Majors (EURUSD, GBPUSD, AUDUSD, NZDUSD):**
  - Contract Size: 100,000 base currency.
  - Tick Size: 0.0001 (0.00001 with fractional pips).
  - Pip Value (at 1.00 lot): Exactly **$10.00 USD**.
- **Forex Crosses (USDJPY):**
  - Contract Size: 100,000 USD.
  - Tick Size: 0.01.
  - Pip Value (at 1.00 lot): $\frac{100,000 \times 0.01}{\text{USDJPY Price}} = \frac{1000}{154.60} \approx \mathbf{\$6.47 \text{ USD}}$.
- **Gold Spot (XAUUSD):**
  - Contract Size: 100 troy ounces.
  - Tick Size: 0.01 / 0.10 point.
  - Valuation: A $1.00 price move in Gold at 1.00 lot = **$100.00 USD** ($10.00 per 0.10 point).
  - Validation: **VERIFIED**.

### C. Margin & Leverage Mathematics
$$\text{Required Margin} = \frac{\text{Volume (Lots)} \times \text{Contract Size}}{\text{Leverage}}$$
- **Test Case 1:** 1.00 lot EURUSD at 1:100 leverage $\rightarrow \frac{100,000}{100} = \mathbf{\$1,000.00 \text{ USD}}$.
- **Test Case 2:** 1.00 lot EURUSD at 1:30 leverage (European ESMA retail cap) $\rightarrow \frac{100,000}{30} = \mathbf{\$3,333.33 \text{ USD}}$.
- **Test Case 3:** 1.00 lot EURUSD at 1:500 leverage $\rightarrow \frac{100,000}{500} = \mathbf{\$200.00 \text{ USD}}$.
- Validation: **VERIFIED**.

---

## 2. Prop Firm Drawdown Simulation Validation

### A. Non-Universal Rules Compliance
- Rather than assuming all prop firms enforce identical parameters, `CalculatorsHub.tsx` exposes:
  - Account Size: Configurable dropdown ($25k, $50k, $100k, $200k).
  - Daily Drawdown Limit: Configurable input (Default: 5.0%).
  - Maximum Cumulative Drawdown Limit: Configurable input (Default: 10.0%).
- Real-time cutoffs dynamically output:
  - Max Daily Loss Cutoff Dollar: $-\text{Account Size} \times \left(\frac{\text{Daily DD \%}}{100}\right)$
  - Max Total Loss Ceiling Dollar: $-\text{Account Size} \times \left(\frac{\text{Overall DD \%}}{100}\right)$
- Validation: **VERIFIED**.
