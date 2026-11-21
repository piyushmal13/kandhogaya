# Milestone 2: Trading Journal Validation Report
*MT4/MT5 Statement Parsing, Normalization, Duplicate Protection & Auditability*

---

## 1. Supported Statement File Formats

The IFXTrades Advanced Trading Journal will support three primary industry-standard export formats:

### A. MetaTrader 4 (MT4) HTML Detailed Statement
- **Format:** `.htm` / `.html` containing table markup generated via MT4 Terminal (`Save as Detailed Report`).
- **Structure:**
  - Header: Account Number, Name, Currency, Leverage, Broker Server.
  - Table: `Closed Transactions` with columns:
    `Ticket` • `Open Time` • `Type` (buy/sell) • `Size` (lots) • `Item` (symbol) • `Price` (open) • `S / L` • `T / P` • `Close Time` • `Price` (close) • `Commission` • `Taxes` • `Swap` • `Profit`.
  - Footer: `Summary` table containing Gross Profit, Gross Loss, Total Net Profit, Profit Factor, Expected Payoff, Absolute Drawdown, Maximal Drawdown.

### B. MetaTrader 5 (MT5) HTML & XML Statement
- **Format:** Modern MT5 Reports exported as `.html` or `.xlsx` / `.csv`.
- **Structure:**
  - MT5 distinguishes between **Orders**, **Deals**, and **Positions**.
  - Section `Deals` provides the exact fill:
    `Deal` • `Order` • `Time` • `Position` • `Symbol` • `Type` (buy/sell) • `Direction` (in/out/in-out) • `Volume` • `Price` • `Commission` • `Swap` • `Profit`.
  - Section `Summary`: Balance, Equity, Margin, Free Margin.

### C. Universal CSV Format
- Standardized CSV template for manual entry or exports from cTrader, TradingView, or proprietary prop-firm dashboards:
  `Ticket,Symbol,Direction,Lots,OpenTime,CloseTime,OpenPrice,ClosePrice,StopLoss,TakeProfit,PnL,Commission,Swap,Notes,Tag`

---

## 2. Execution Edge Cases & Normalization Rules

### A. Partial Closes & Multiple Executions
- **The Problem:** In MT4/MT5, if a trader enters 1.00 lot of EURUSD and closes 0.50 lots at Target 1 and 0.50 lots at Target 2, MT4 generates a new closing ticket and splits the position into multiple lines.
- **Normalization Rule:**
  - In MT4: Each closed ticket row is treated as a discrete closed execution leg with its own realized P&L, volume, and duration.
  - In MT5: Deals with `Direction = out` or `in-out` are mapped directly to their parent `Position ID`.
  - Total realized P&L is the exact sum of all closed legs.

### B. Non-Trade Cash Transactions
- **Deposits, Withdrawals, Credit, Balance Adjustments:**
  - MT4 records deposits and adjustments in the `Type` column as `deposit`, `withdrawal`, or `credit`.
  - **Rule:** Cash deposits and withdrawals modify the `account_balance` but are **STRICTLY EXCLUDED** from trading performance metrics (Win Rate, Profit Factor, Expectancy, Trading P&L).

### C. Currency Conversion
- **The Problem:** If an account is denominated in EUR or GBP, but trades USDJPY or XAUUSD:
  - MT4 and MT5 statements **already output realized profit/loss in the account's deposit currency** in the `Profit` column.
  - **Rule:** Always trust the statement's native `Profit` column for account P&L. Do not re-convert trade PnL unless aggregating across multi-currency accounts. If converting multi-account summaries to USD, apply the official ECB reference rate timestamped to the close date of the trade.

---

## 3. Duplicate Detection & Safe Re-Import Behavior

To allow traders to re-import statements daily without duplicating existing trade records:
1. **Unique Natural Key:**
   $$\text{Execution ID} = \text{SHA256}(\text{user\_id} + \text{account\_id} + \text{ticket\_number} + \text{open\_time} + \text{symbol})$$
2. **Database Constraint:**
   `UNIQUE(account_id, ticket_number)`
3. **Upsert Logic (`ON CONFLICT`):**
   - If a trade already exists in `journal_trades`, the import engine compares `close_time` and `pnl`.
   - If identical: Skip (no duplicate created).
   - If the trade was previously open and is now closed: Update `close_time`, `close_price`, and `pnl`.
   - Never silently delete or overwrite user-added metadata (e.g. custom `notes` or `setup_tag` added in the app).

---

## 4. Timezone & Daylight Saving Normalization

- **The Problem:** Brokers operate on different server timezones (typically GMT+2 / GMT+3 EET with European DST changes).
- **Rule:**
  - During import, the UI asks the user for their broker's server timezone (defaults to `GMT+2 / GMT+3 Eastern European Time`, used by 90%+ of MT4/MT5 brokers).
  - All parsed open/close timestamps are normalized to **UTC (ISO 8601)** before database persistence.
  - The UI displays dates and times in the user's local browser timezone.

---

## 5. Security, Privacy & File Processing Policy

1. **Client-Side Parsing First:** Statement HTML/CSV files are parsed entirely **client-side in the browser** via JavaScript DOMParser / PapaParse.
2. **Zero Storage of Raw Statement Files:** The raw `.htm` or `.csv` files are never written to disk or permanent S3 storage. Only the extracted, normalized tabular JSON payload is transmitted over HTTPS to Supabase.
3. **Credential Stripping:** Any account investor passwords, broker server login keys, or personal broker account numbers in the HTML statement header are immediately stripped before transmission.
