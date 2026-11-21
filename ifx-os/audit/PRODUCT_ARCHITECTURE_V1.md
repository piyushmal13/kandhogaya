# IFXTrades Product Architecture V1
*Core B2C Systems Architecture, Data Models & Engine Design*

---

## 1. Database Schema Extensions (Supabase PostgreSQL)

To support the Advanced Trading Journal, AI Trade Review, Community Q&A, and Economic Calendar, the following data models integrate directly into the existing Supabase instance:

### A. Trading Journal & Trade Execution Logs
```sql
-- 1. Trader Journal Accounts (Demo / Live / Prop Firm)
CREATE TABLE IF NOT EXISTS journal_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  account_name TEXT NOT NULL,
  broker_name TEXT,
  account_type TEXT DEFAULT 'personal' CHECK (account_type IN ('personal', 'prop_firm_eval', 'prop_firm_funded', 'demo')),
  currency TEXT DEFAULT 'USD',
  starting_balance NUMERIC(14,2) NOT NULL DEFAULT 10000.00,
  current_balance NUMERIC(14,2) NOT NULL DEFAULT 10000.00,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Journal Executions (Individual Trades)
CREATE TABLE IF NOT EXISTS journal_trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES journal_accounts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ticket_number TEXT,
  symbol TEXT NOT NULL, -- e.g. EURUSD, XAUUSD
  direction TEXT NOT NULL CHECK (direction IN ('BUY', 'SELL')),
  lots NUMERIC(8,2) NOT NULL,
  open_time TIMESTAMPTZ NOT NULL,
  close_time TIMESTAMPTZ NOT NULL,
  open_price NUMERIC(14,5) NOT NULL,
  close_price NUMERIC(14,5) NOT NULL,
  stop_loss NUMERIC(14,5),
  take_profit NUMERIC(14,5),
  pnl NUMERIC(12,2) NOT NULL,
  pips NUMERIC(10,2),
  commission NUMERIC(10,2) DEFAULT 0,
  swap NUMERIC(10,2) DEFAULT 0,
  setup_tag TEXT, -- e.g. 'London Breakout', 'SMC Liquidity Grab'
  notes TEXT,
  screenshot_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. AI Trade Reviews (Generated Reviews on Journal Sessions)
CREATE TABLE IF NOT EXISTS journal_ai_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID REFERENCES journal_accounts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  trades_analyzed INT NOT NULL,
  win_rate NUMERIC(5,2),
  profit_factor NUMERIC(6,2),
  max_drawdown_pct NUMERIC(5,2),
  avg_risk_reward NUMERIC(5,2),
  discipline_score INT CHECK (discipline_score BETWEEN 0 AND 100),
  strengths JSONB, -- Array of strength highlights
  leakages JSONB, -- Array of detected psychological/execution errors (revenge trading, overleveraging)
  recommendations JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### B. Trader Community & Discussions
```sql
CREATE TABLE IF NOT EXISTS community_topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  author_handle TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('trade_ideas', 'prop_firms', 'algo_trading', 'macro_discussion', 'beginner_qa')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  upvotes INT DEFAULT 0,
  reply_count INT DEFAULT 0,
  is_pinned BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS community_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID REFERENCES community_topics(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  author_handle TEXT NOT NULL,
  content TEXT NOT NULL,
  upvotes INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 2. Deterministic Financial Calculation Engine

To prevent AI hallucination on mission-critical financial analytics, all mathematical computations are strictly calculated in a deterministic TypeScript engine (`src/lib/forexMath.ts`):

1. **Drawdown Mathematics:** Peak-to-valley equity curve calculation, max dollar drawdown, max percentage drawdown, and prop firm survival threshold verification (<4.5% daily drawdown, <8% overall).
2. **Expectancy & Profit Factor:**
   $$\text{Expectancy} = (\text{Win Rate} \times \text{Avg Win}) - (\text{Loss Rate} \times \text{Avg Loss})$$
   $$\text{Profit Factor} = \frac{\sum \text{Gross Profits}}{\sum \text{Gross Losses}}$$
3. **Kelly Criterion Position Sizing:**
   $$K\% = W - \frac{1 - W}{R}$$
   *(where $W$ is win rate and $R$ is win/loss payout ratio. Half-Kelly ceiling applied for safety).*
4. **Lot Size & Pip Value Calculation:** Exact tick size conversion across EURUSD, USDJPY, and XAUUSD based on account currency and leverage.

---

## 3. AI Trade Review Architecture

```mermaid
sequenceDiagram
    participant Trader as User (Journal Dashboard)
    participant Parser as MT4/CSV Parser (Client-Side)
    participant Engine as Deterministic Math Engine
    participant Groq as Groq / Gemini Free LLM
    participant Supabase as Supabase DB

    Trader->>Parser: Upload MT4 Statement or CSV
    Parser->>Engine: Send Raw Normalized Trades
    Engine->>Engine: Calculate Win Rate, PnL, Max DD, R:R
    Engine->>Groq: Prompt with Verified Math Metrics (Zero Hallucination)
    Groq-->>Engine: Structured JSON (Discipline Score, Leakages, Action Items)
    Engine->>Supabase: Save Journal Executions & AI Review Record
    Supabase-->>Trader: Render Visual Heatmaps & AI Critique
```
