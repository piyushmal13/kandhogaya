# Deterministic Financial Calculation Test Specification
*Mathematical Definitions, Verification Specs & Unit Test Test-Cases*

---

## 1. Authoritative Mathematical Formulas

All metrics must be calculated by the deterministic math engine (`src/lib/forexMath.ts`), strictly independent of AI prompt generation.

### A. Realized vs. Unrealized P&L
- **Realized P&L ($\text{PnL}_{\text{realized}}$):**
  $$\text{PnL}_{\text{realized}} = \sum_{i=1}^{N} (\text{Trade Profit}_i + \text{Commission}_i + \text{Swap}_i)$$
  *(Only calculated on closed trade executions where `close_time` is present).*
- **Unrealized P&L ($\text{PnL}_{\text{unrealized}}$):**
  Calculated only for currently open positions using live mark-to-market prices.
  *Realized and Unrealized P&L must never be commingled.*

### B. Win Rate ($W\%$)
$$\text{Win Rate} = \frac{N_{\text{wins}}}{N_{\text{total closed trades}}} \times 100$$
*(Trades with $\text{Net PnL} > 0$ count as wins. Break-even trades with $\text{Net PnL} = 0$ are recorded in total closed trades).*

### C. Profit Factor ($PF$)
$$PF = \frac{\sum \text{Gross Profit (all trades where PnL} > 0\text{)}}{\big|\sum \text{Gross Loss (all trades where PnL} < 0\text{)}\big|}$$
- If $\sum \text{Gross Loss} = 0$ and $\sum \text{Gross Profit} > 0$, return $\infty$ (rendered in UI as `N/A (100% Win)`).
- If both are $0$, return $0.00$.

### D. Mathematical Expectancy ($E$)
$$E = (W \times \overline{\text{Win}}) - (L \times |\overline{\text{Loss}}|)$$
*(Where $W = \text{win probability}$, $L = 1 - W$, $\overline{\text{Win}} = \text{average win amount in \$}$, and $\overline{\text{Loss}} = \text{average loss amount in \$}$).*

### E. Peak-to-Valley Maximum Drawdown ($MDD$)
Let the closed-trade equity curve at step $t$ be:
$$E_t = \text{Starting Balance} + \sum_{i=1}^{t} \text{Net PnL}_i$$
The historical running peak at step $t$ is:
$$P_t = \max_{0 \le k \le t} (E_k)$$
The dollar drawdown at step $t$ is:
$$DD_t = P_t - E_t$$
The percentage drawdown at step $t$ is:
$$DD\%_t = \frac{P_t - E_t}{P_t} \times 100$$
$$\text{Max Drawdown (\%)} = \max_{0 \le t \le N} (DD\%_t)$$

---

## 2. Test Case Suite: Known Sample Trade Sequence

### Test Input Dataset
- **Initial Account Balance:** \$10,000.00
- **Executed Closed Trades:**

| Trade # | Symbol | Direction | Lots | Realized Net PnL (\$) | Result Type |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 1 | EURUSD | BUY | 1.00 | +$500.00 | Win |
| 2 | GBPUSD | SELL | 1.00 | -$300.00 | Loss |
| 3 | XAUUSD | BUY | 0.50 | +$800.00 | Win |
| 4 | USDJPY | BUY | 1.00 | -$400.00 | Loss |
| 5 | EURUSD | SELL | 1.00 | -$200.00 | Loss |
| 6 | AUDUSD | BUY | 1.00 | +$600.00 | Win |

---

### Hand-Verified Expected Outputs (Ground Truth)

1. **Trade Counts:**
   - Total Trades: **6**
   - Winning Trades ($N_{\text{wins}}$): **3** (Trades 1, 3, 6)
   - Losing Trades ($N_{\text{losses}}$): **3** (Trades 2, 4, 5)
2. **Win Rate ($W\%$):**
   $$W = \frac{3}{6} \times 100 = 50.00\%$$
3. **P&L Aggregates:**
   - Total Gross Profit = $\$500 + \$800 + \$600 = +\$1,900.00$
   - Total Gross Loss = $|-\$300| + |-\$400| + |-\$200| = \$900.00$
   - Net Realized P&L = $\$1,900.00 - \$900.00 = +\$1,000.00$
   - Final Balance = $\$10,000.00 + \$1,000.00 = \$11,000.00$
4. **Profit Factor ($PF$):**
   $$PF = \frac{1900}{900} \approx 2.1111 \dots \implies 2.11$$
5. **Averages & Expectancy:**
   - $\overline{\text{Win}} = \frac{1900}{3} = \$633.33$
   - $\overline{\text{Loss}} = \frac{900}{3} = \$300.00$
   - Win/Loss Ratio ($R$) = $\frac{633.33}{300.00} \approx 2.11$
   - Expectancy ($E$) = $(0.50 \times 633.33) - (0.50 \times 300.00) = \$316.67 - \$150.00 = +\$166.67 \text{ per trade}$
6. **Equity Curve & Drawdown Tracking:**

| Step $t$ | Trade PnL | Equity $E_t$ | Running Peak $P_t$ | Dollar DD ($P_t - E_t$) | Percentage DD |
| :---: | :---: | :---: | :---: | :---: | :---: |
| 0 | — | \$10,000.00 | \$10,000.00 | \$0.00 | 0.00% |
| 1 | +\$500.00 | \$10,500.00 | \$10,500.00 | \$0.00 | 0.00% |
| 2 | -\$300.00 | \$10,200.00 | \$10,500.00 | \$300.00 | 2.857% |
| 3 | +\$800.00 | \$11,000.00 | \$11,000.00 | \$0.00 | 0.00% |
| 4 | -\$400.00 | \$10,600.00 | \$11,000.00 | \$400.00 | 3.636% |
| 5 | -\$200.00 | \$10,400.00 | \$11,000.00 | \$600.00 | **5.455%** |
| 6 | +\$600.00 | \$11,000.00 | \$11,000.00 | \$0.00 | 0.00% |

- **Maximum Dollar Drawdown:** **\$600.00** (occurs at Step 5 from peak \$11,000 to \$10,400).
- **Maximum Percentage Drawdown:**
  $$MDD\% = \frac{600}{11000} \times 100 = 5.4545 \dots\% \implies \mathbf{5.45\%}$$

---

## 3. Prop-Firm Rule Safety Check
- If evaluating for FTMO / Prop Firm standard ($5\%$ daily drawdown limit or $10\%$ overall):
  - At Step 5, the total drawdown reached **5.45%**.
  - If Trades 4 and 5 were executed on the same trading day: **Daily drawdown of \$600 on \$11,000 peak ($5.45\%$) breaches a strict 5.0% prop firm rule.**
  - The deterministic risk engine correctly triggers a prop-firm breach warning.
