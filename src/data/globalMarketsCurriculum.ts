export const academySources = {
  orders: { name: "SEC Investor.gov · Types of orders", url: "https://www.investor.gov/introduction-investing/investing-basics/how-stock-markets-work/types-orders" },
  bis: { name: "BIS · 2025 Triennial Central Bank Survey", url: "https://www.bis.org/statistics/rpfx25_fx.htm" },
  ticks: { name: "CME Group · Futures tick value", url: "https://www.cmegroup.com/education/courses/introduction-to-futures/tick-movements-understanding-how-they-work" },
  futures: { name: "CME Group · Introduction to futures", url: "https://www.cmegroup.com/education/courses/introduction-to-futures.html" },
  funds: { name: "SEC Investor.gov · ETFs and mutual funds", url: "https://www.investor.gov/introduction-investing/investing-basics/investment-products/mutual-funds-and-exchange-traded-funds-etfs" },
  bonds: { name: "SEC Investor.gov · Bonds", url: "https://www.investor.gov/introduction-investing/investing-basics/investment-products/bonds-or-fixed-income-products/bonds" },
  vintage: { name: "Federal Reserve Bank of St. Louis · Real-time periods", url: "https://fred.stlouisfed.org/docs/api/fred/realtime_period.html" },
  fed: { name: "Federal Reserve · Monetary policy", url: "https://www.federalreserve.gov/monetarypolicy.htm" },
  binance: { name: "Binance · Spot API documentation", url: "https://github.com/binance/binance-spot-api-docs" },
  funding: { name: "Binance · USDⓈ-M Futures market data", url: "https://developers.binance.com/en/docs/catalog/core-trading-derivatives-trading-usd-s-m-futures/api/rest-api/market-data" },
  nfa: { name: "NFA · Investor education and resources", url: "https://www.nfa.futures.org/investors/investor-resources/index.html" },
  splits: { name: "scikit-learn · TimeSeriesSplit", url: "https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html" },
} as const;

type Source = keyof typeof academySources;

export interface MarketsLesson {
  id: string;
  title: string;
  objective: string;
  reading: [string, string, string];
  lab: string;
  rows: readonly (readonly [string, string])[];
  solution: string;
  comparison?: { title: string; unit: "USD" | "pips"; series: readonly (readonly [string, number])[] };
  question: string;
  options: readonly [string, string, string];
  correct: number;
  explanation: string;
  sources: readonly Source[];
}

interface MarketsTrack {
  id: string;
  title: string;
  description: string;
  lessons: readonly MarketsLesson[];
}

export const marketsTracks: readonly MarketsTrack[] = [
  {
    id: "foundations", title: "Market foundations", description: "Read a quote, map the contract and calculate a loss budget before you simulate an order.",
    lessons: [
      {
        id: "read-a-quote", title: "Read the price you can trade", objective: "Calculate the spread and distinguish a quote from a fill.",
        reading: [
          "A bid is an indicated buy price, and an ask is an indicated sell price. A buyer crossing the spread generally starts at the ask. A seller crossing starts at the bid. A midpoint can describe the market without representing a price at which you can trade.",
          "The displayed size matters. A marketable order can consume the available quantity at the best price and continue at worse prices. A limit order constrains the execution price and can remain unfilled. A stop order can activate into a market order and execute beyond its trigger.",
          "Keep the venue, timestamp, currency and available size with each quote. In simulation, compare timestamp-matched fills against a benchmark chosen before the trade. Label the spread, explicit fees and any additional price movement separately.",
        ],
        lab: "Calculate the immediate round-trip loss before fees, assuming both sides are available for the full size.",
        rows: [["Bid", "$99.90"], ["Ask", "$100.10"], ["Quantity", "25 shares"]],
        solution: "The spread is $0.20 per share. Buying at $100.10 and selling at $99.90 costs $5.00 for 25 shares.",
        question: "Which price is the starting reference for a marketable buy?", options: ["Midpoint", "Ask", "Bid"], correct: 1,
        explanation: "The buy crosses to the ask. The average fill can be worse if available size is insufficient.", sources: ["orders"],
      },
      {
        id: "map-a-contract", title: "Map the instrument before comparing it", objective: "Record the venue, unit, expiry, currency and benchmark in an instrument sheet.",
        reading: [
          "An underlying, a security that tracks it and a derivative on it can display similar symbols. Their legal rights, trading hours and cost structures differ. A price index is a measurement. An ETF can trade at a market price, and a future has an exchange-defined contract and expiry.",
          "The quoted number may be a price per share, per ounce or per unit of the base currency. Cash risk depends on the size of the contract and the multiplier. Front-month and adjusted continuous series also answer different research questions.",
          "Create one row per tradable contract before combining datasets. Include the exchange or counterparty, symbol, currency, price increment, multiplier, settlement, session and expiry. Record the provider and whether its series represents the same instrument or a proxy.",
        ],
        lab: "Create a three-row comparison sheet. Which row can be used directly to compute the P&L on a future?",
        rows: [["Cash index", "Benchmark level"], ["ETF", "Price per fund share"], ["Dated future", "Contract quote plus multiplier"]],
        solution: "The dated future, when its correct multiplier, currency and settlement are known. ETF and index moves can inform research, but they cannot substitute for its fills.",
        question: "What is essential when translating a futures price move into money?", options: ["The chart colour", "The index name alone", "The contract multiplier"], correct: 2,
        explanation: "Cash P&L depends on the contract's unit and multiplier as well as the price change.", sources: ["futures", "funds"],
      },
      {
        id: "size-a-loss-budget", title: "Size a position from a loss budget", objective: "Estimate stop-based loss with costs and round down to a valid size.",
        reading: [
          "A loss budget is the amount allocated to the hypothetical trade. Stop distance is a price difference measured in the instrument's own units. Convert the difference into money per lot, share or contract using a conversion appropriate to the account currency.",
          "Add estimated costs to the per-unit loss, then divide the cash budget by that result. Round down to a valid increment. A broker minimum that exceeds the budget means the example cannot be sized under its assumptions.",
          "The estimate is conditional on the assumed fill and fees. Market gaps and thin liquidity can increase realized loss. Compare the estimated stop result with a separate gap scenario and record both on the plan.",
        ],
        lab: "Estimate the largest valid position. Then calculate the loss if the stop fills 10 pips later at the same costs.",
        rows: [["Loss budget", "$100"], ["Stop distance", "20 pips"], ["Pip value and costs", "$10 per pip per lot + $5 per lot"], ["Lot increment", "0.01"]],
        comparison: { title: "Loss budget and two stop-fill scenarios", unit: "USD", series: [["Loss budget", 100], ["Fill at planned stop", 98.4], ["Fill 10 pips later", 146.4]] },
        solution: "Estimated loss per lot is $205. Round $100 ÷ $205 down to 0.48 lots. At 30 pips, the same size would lose an estimated $146.40.",
        question: "What do you do if the minimum size exceeds the modelled budget?", options: ["Round up to the minimum", "Treat size as zero under these assumptions", "Reduce the displayed fee"], correct: 1,
        explanation: "Rounding up would allow an estimated loss above the stated budget.", sources: ["ticks", "nfa"],
      },
    ],
  },
  {
    id: "foreign-exchange", title: "Foreign exchange", description: "Study FX conventions, session-dependent costs and currency conversion.",
    lessons: [
      {
        id: "fx-base-and-quote", title: "Base, quote and account currencies", objective: "Convert a move in the quote currency to the currency of the journal.",
        reading: [
          "EUR/USD states how many US dollars exchange for one euro. A move from 1.1000 to 1.1010 is ten pips under the usual 0.0001 EUR/USD pip convention. Distinguish the pip from the smallest fractional tick a venue displays.",
          "For 10,000 EUR, a 0.0010 USD move is $10 before costs. A non-USD account needs a separate conversion. The conversion direction, rate and timestamp should be visible, especially when you aggregate trades across instruments.",
          "The BIS survey provides aggregate turnover by market and currency. Those aggregates describe the survey period. They do not establish spread, execution quality or customer fill size at a particular venue.",
        ],
        lab: "Find the gross move in quote currency and then the example account currency.",
        rows: [["Position", "Long 10,000 EUR"], ["Price move", "1.1000 → 1.1010 USD/EUR"], ["Conversion", "0.80 GBP per USD"]],
        solution: "The gross move is +10 USD and +8 GBP at the stated conversion rate, before fees and spread.",
        question: "Where does the initial cash P&L arise?", options: ["Quote currency", "Always account currency", "Always base currency"], correct: 0,
        explanation: "The price difference is expressed in quote currency per unit of the base currency.", sources: ["bis"],
      },
      {
        id: "fx-session-liquidity", title: "Compare liquidity by session", objective: "Test a session claim using aligned spread and fill observations.",
        reading: [
          "An FX session label is a time window, so record its timezone and daylight-saving rule. Compare the same instrument and venue across windows. A comparison that mixes spot quotes and futures fills can reflect product differences rather than session effects.",
          "Sample bid, ask and availability at fixed intervals. Report the median for typical conditions and an upper quantile for the tail. Treat sparse windows and wide spreads during data releases separately, with the number of observations alongside each estimate.",
          "A single fast price move cannot establish the presence of particular orders or participants. To evaluate an execution hypothesis, define a measurable outcome, set an event window before reviewing results and test it on later dates.",
        ],
        lab: "Explain which window has the lower typical spread and which exposes the larger spread tail.",
        rows: [["Window A median / p95", "0.7 / 3.4 pips"], ["Window B median / p95", "0.9 / 1.8 pips"], ["Sample size", "120 comparable quotes in each window"]],
        comparison: { title: "Typical spread and spread in the tail", unit: "pips", series: [["A median", 0.7], ["A 95th percentile", 3.4], ["B median", 0.9], ["B 95th percentile", 1.8]] },
        solution: "A has the lower median and the wider tail. Use both statistics and repeat after separating scheduled releases.",
        question: "What makes a session comparison reproducible?", options: ["Consistent venue, timestamps and sample rules", "One screenshot per session", "Only the best fills"], correct: 0,
        explanation: "A controlled comparison reduces the effect of different products, coverage and selection.", sources: ["bis", "orders"],
      },
      {
        id: "fx-carry-and-rollover", title: "Separate currency return from carry", objective: "Reconcile price P&L, conversion and overnight cash adjustments.",
        reading: [
          "A multi-day position can earn or pay cash adjustments. Retail rollover is a contractual broker term. Spot settlement conventions, holidays, CFDs and exchange-traded futures can produce different schedules and charges.",
          "Record the broker's actual posting, currency and timestamp alongside the position. Track spread and execution fees separately from ongoing costs. An annualized indicative rate should not be booked as a realized cash adjustment.",
          "A paired currency trade can gain on the price change and lose after carry, fees and conversion. The reconciliation should remain in amount and currency for every component so another reviewer can reproduce the account result.",
        ],
        lab: "Reconcile the net result and specify which component may change from broker to broker.",
        rows: [["Price P&L", "+$36"], ["Commission", "−$7"], ["Posted rollover", "−$12"], ["Conversion charge", "−$2"]],
        solution: "Net P&L is +$15. The actual rollover, fee schedule and conversion charge follow the account and instrument terms.",
        question: "Which component is confirmed by an actual account cash posting?", options: ["A published estimate", "The recorded rollover adjustment", "A price chart's close"], correct: 1,
        explanation: "Use the account ledger for actual cash adjustments.", sources: ["bis", "futures"],
      },
    ],
  },
  {
    id: "equities-rates", title: "Equities, ETFs & rates", description: "Compare total return, fund pricing and how duration changes exposure to yields.",
    lessons: [
      {
        id: "equity-total-return", title: "Use the right equity return series", objective: "Separate price return from total return and test corporate-action data.",
        reading: [
          "A price return tracks the change in quote. A total return series accounts for distributions under a reinvestment convention. Identify the series and how split, dividend and other corporate actions are treated before calculating returns.",
          "A 2-for-1 split halves the quoted price while doubling share count at the split terms. A naive backtest using raw closes can mistake this for a large loss. Reconcile the position and cash flows separately when checking a research feed.",
          "Use point-in-time index constituents and a consistent calendar to evaluate a historical strategy. A current list can exclude past failures and change the historical selection problem.",
        ],
        lab: "Compute the simple price and cash-inclusive returns, assuming no reinvestment or taxes.",
        rows: [["Start", "$50 per share"], ["End", "$52 per share"], ["Cash distribution", "$1 per share"]],
        solution: "Price return is 4%. The cash-inclusive return is 6% ($3 ÷ $50). Formal total-return indexes may use reinvestment conventions.",
        question: "Why can today's index constituents distort an old backtest?", options: ["They change the tick size", "They can exclude companies that left the index", "They always increase trading fees"], correct: 1,
        explanation: "A current-only universe changes which opportunities were available to the researcher at the time.", sources: ["funds"],
      },
      {
        id: "etf-nav-and-benchmark", title: "Compare fund price, NAV and benchmark", objective: "Calculate a premium or discount and document the comparison clock.",
        reading: [
          "An ETF trades on an exchange, while its net asset value measures the stated value of the underlying assets per share under a valuation convention. Compare both at compatible timestamps. A benchmark is a separate reference series with its own pricing and reinvestment rules.",
          "A premium is (market price − NAV) divided by NAV. An international fund can trade after an underlying market closes, so a measured premium can reflect a timing difference. An investor can still face real spread and commission costs at the point of execution.",
          "Measure tracking after aligning currency, return type and calendar. Explain exclusions and cash effects before comparing two products that follow the same stated index.",
        ],
        lab: "Calculate the premium or discount and name one input you would verify before interpreting it.",
        rows: [["ETF price", "$100.25"], ["Published NAV", "$100.00"], ["Foreign underlying session", "Closed earlier"]],
        solution: "The ETF is priced 0.25% above the stated NAV. Check the timestamp and valuation convention before using this as a trading conclusion.",
        question: "What can make a displayed premium hard to interpret?", options: ["A matching quote", "A listed fund name", "A stale underlying valuation"], correct: 2,
        explanation: "The fund price and NAV may reflect different information sets.", sources: ["funds"],
      },
      {
        id: "bond-duration", title: "Translate yield moves into rate exposure", objective: "Use modified duration to estimate a bond's local price sensitivity.",
        reading: [
          "A fixed-coupon bond promises cash flows subject to its terms and issuer risk. Price is the value of those cash flows at a discount rate. For a small parallel yield shift, modified duration estimates the percentage price change with the opposite sign of the yield change.",
          "Convert yield movements from basis points to decimals before multiplying. The estimate becomes less accurate for large shifts and can miss convexity, changes in credit spread or movements at specific curve maturities.",
          "A rates scenario should state whether it changes government yields, credit spreads or both. Keep an example in dollars and percentages, then compare the estimate with a re-priced cash-flow model if the movement is large.",
        ],
        lab: "Estimate the initial price change from the yield shock.",
        rows: [["Modified duration", "6.0"], ["Yield shock", "+25 basis points"], ["Market value", "$20,000"]],
        solution: "Approximate return is −6 × 0.0025 = −1.5%. Estimated price move is −$300, before income and convexity.",
        question: "Under the duration approximation, what does a higher yield do to fixed-rate bond price?", options: ["Lowers it", "Always raises it", "Leaves it unchanged"], correct: 0,
        explanation: "Higher discount rates reduce the present value of a fixed set of cash flows.", sources: ["bonds"],
      },
    ],
  },
  {
    id: "futures-commodities", title: "Futures & commodities", description: "Read contract specifications, compare the curve and distinguish margin from risk.",
    lessons: [
      {
        id: "futures-tick-value", title: "Convert futures ticks into dollars", objective: "Use exchange specifications to calculate a futures position's cash exposure.",
        reading: [
          "Futures contracts specify the underlying, multiplier, minimum price increment, settlement and expiry. Multiply the tick size by the multiplier to obtain the cash value of a tick when both use compatible units.",
          "Margin represents a performance bond under the clearing and broker terms. The loss on a price movement depends on exposure and the path of fills. Record hypothetical losses separately from margin required to open or maintain a position.",
          "Read the actual contract specifications before simulating gold, oil, an equity index or a currency note. Micro and standard variants can have different multipliers even when they refer to the same underlying.",
        ],
        lab: "Calculate the stated tick value and the combined loss for two contracts.",
        rows: [["Tick size", "0.25 index points"], ["Multiplier", "$5 per point"], ["Adverse move", "12 ticks per contract"]],
        solution: "The tick value is $1.25. Twelve adverse ticks on two contracts cost $30 before slippage and fees.",
        question: "Does margin posted determine the cash loss per tick?", options: ["Yes", "Only after expiry", "No, the contract terms determine tick value"], correct: 2,
        explanation: "Margin and tick value measure different attributes of the position.", sources: ["ticks", "futures"],
      },
      {
        id: "commodity-futures-curve", title: "Read the futures curve and roll", objective: "Identify an expiry spread and avoid booking a continuous-chart jump as realized P&L.",
        reading: [
          "A futures curve quotes the market for multiple expiries at one observation time. A higher later price can reflect storage, financing, seasonality and supply conditions. The direction of the curve alone cannot establish future spot performance.",
          "When a position is rolled, the old contract closes and the new contract opens. The two transactions have separate prices, spreads and fees. The displayed gap between expiries is neither a complete transaction record nor a guaranteed realized return.",
          "Continuous price series stitch contracts together and may apply back adjustments. Record the roll rule, dates and prices. Use actual contracts for transaction accounting and explicitly label the transformed series used for signals.",
        ],
        lab: "Calculate the quoted calendar spread and identify what you need to reconcile a roll.",
        rows: [["Near future", "$72.20"], ["Next future", "$73.00"], ["Same observation time", "14:00 UTC"]],
        solution: "Next minus near equals $0.80 per quoted unit. Actual cash P&L needs the two fills, their multipliers, prior basis and transaction costs.",
        question: "Which price series can include artificial adjustments around rolls?", options: ["An adjusted continuous series", "A single timestamped contract fill", "An account cash balance"], correct: 0,
        explanation: "Back-adjusted continuous prices are transformed for research continuity.", sources: ["futures"],
      },
      {
        id: "index-futures-basis", title: "Monitor futures basis and settlement", objective: "Compute the price basis using aligned observations and map expiry risk.",
        reading: [
          "Define basis before calculating it. This course uses futures minus cash. Financing, expected cash distributions and time to expiry can help explain the difference for an equity index future.",
          "Basis measurements are sensitive to timing. The cash market can close while the future remains open. Label stale underlying observations and consult the exchange's settlement methodology before comparing an expiry value to an intraday quote.",
          "A portfolio hedge depends on the actual exposures, contract sensitivity and basis changes. Record the date and scenario, and recalculate when the portfolio composition or selected expiry changes.",
        ],
        lab: "Compute futures-minus-cash basis and convert it to a percentage of the cash index.",
        rows: [["Cash index", "5,000"], ["Future", "5,012"], ["Observation", "Aligned snapshot"]],
        solution: "Basis is +12 index points or +0.24% of the cash index at the sampled time.",
        question: "Which comparison is least suitable for measuring current basis?", options: ["Timestamp-matched quotes", "Yesterday's cash close against today's futures quote", "A labelled settlement comparison"], correct: 1,
        explanation: "Different observation times mix movement in the underlying with apparent basis.", sources: ["futures", "ticks"],
      },
    ],
  },
  {
    id: "crypto-markets", title: "Crypto spot & perpetuals", description: "Read exchange data, pay attention to funding and calculate liquidation scenarios with venue terms.",
    lessons: [
      {
        id: "crypto-order-book", title: "Walk a spot order book", objective: "Calculate a volume-weighted execution price across several levels.",
        reading: [
          "An order book snapshot lists displayed bids and asks for an exchange and symbol. The quantity at the top level is finite. A marketable order can trade across levels, and cancellations can change the snapshot before your order reaches the venue.",
          "Normalize the symbol, quote currency and timestamp before comparing two books. Stablecoins have their own price, liquidity and counterparty characteristics. Treat their quote currency separately from cash USD unless the conversion assumption is explicit.",
          "The Binance Spot reference documents snapshots and update streams. Check sequence and freshness before reconstructing a book. This lab uses fixed invented levels, so it does not require an exchange account or live order.",
        ],
        lab: "Fill an illustrative buy of 4 units by consuming the cheapest asks first. Calculate the average price before fees.",
        rows: [["Best ask", "2 units at 100.00"], ["Second ask", "4 units at 100.20"], ["Order quantity", "4 units"]],
        solution: "Two units fill at each level. Gross amount is 400.40 quote units, average 100.10 per unit.",
        question: "What is the average when an order spans price levels?", options: ["Most recent print", "Quantity-weighted fill price", "Median of the displayed asks"], correct: 1,
        explanation: "Each fill price contributes in proportion to the quantity actually executed at that price.", sources: ["binance", "orders"],
      },
      {
        id: "perpetual-funding", title: "Reconcile perpetual funding", objective: "Compute funding payments and keep them separate from price P&L.",
        reading: [
          "Many perpetual contracts exchange periodic funding payments between longs and shorts. On many linear contracts a positive rate means qualifying longs pay shorts. Check the venue specification, payment timestamp, contract denomination and whether your position was open at that time.",
          "The mark, index and execution price have distinct roles. A provider can revise its funding interval or clamps by symbol. An example rate shown in the interface also may be an estimate until the venue publishes the settlement.",
          "For a simple linear example, multiply eligible notional by each realized rate. Add funding and fees to trading P&L with the correct sign. For a changing position, use notional at each funding timestamp rather than notional at entry.",
        ],
        lab: "Reconcile funding for an illustrative long held across both timestamps.",
        rows: [["Notional at each settlement", "5,000 quote units"], ["Settlement A", "+0.01%"], ["Settlement B", "−0.02%"]],
        solution: "Under the example convention the long pays 0.50, receives 1.00, and nets +0.50 quote units. The result excludes price P&L and fees.",
        question: "Which price describes an actual execution?", options: ["Index", "Venue mark", "Fill price"], correct: 2,
        explanation: "The mark and index are reference prices. The customer transaction ledger records fills.", sources: ["funding"],
      },
      {
        id: "crypto-margin-liquidation", title: "Stress-test digital-asset margin", objective: "Identify the inputs required for a defensible liquidation estimate.",
        reading: [
          "Liquidation depends on the venue's definition of equity and maintenance margin. Relevant inputs can include mark price, isolated or cross collateral, fees, other positions and notional brackets. A simple inverse-leverage estimate omits these dependencies.",
          "In cross margin, positions may share collateral. A loss in one product can reduce the margin available to another. Under isolated margin, the venue defines the assigned collateral and how extra margin is added.",
          "Start with a balance sheet rather than a single liquidation quote. Document unrealized P&L under a move, funding or fees, and maintenance requirements at the new notional. Flag unknown terms and avoid reporting a precise liquidation price from incomplete data.",
        ],
        lab: "Identify the missing data. Estimate the example equity after a 3% adverse price shock, before liquidation fees.",
        rows: [["Linear position notional at entry", "$10,000"], ["Assigned collateral", "$800"], ["Maintenance rules and costs", "Not provided"]],
        solution: "An illustrative price loss of $300 leaves $500 equity before costs. The example cannot establish liquidation without maintenance, mark-price and venue terms.",
        question: "What does the missing maintenance schedule prevent you from knowing?", options: ["The quoted notional", "The example price loss", "A defensible liquidation threshold"], correct: 2,
        explanation: "The threshold depends on the venue's maintenance requirement and its calculation inputs.", sources: ["funding"],
      },
    ],
  },
  {
    id: "prop-and-risk", title: "Prop evaluations & risk", description: "Model written account rules and risk controls with scenarios that expose the failure point.",
    lessons: [
      {
        id: "prop-rulebook", title: "Turn a written rulebook into tests", objective: "Distinguish daily, static and trailing thresholds at a specified reset time.",
        reading: [
          "Evaluation accounts can define loss limits using equity, balance, a high-water mark or a daily snapshot. Reset times, open profit, fees and withdrawal effects vary. Use the written provider rules applicable to the exact product and date.",
          "Translate each rule into a scenario with a starting reference, timestamp, permitted moves and expected verdict. Include boundary equality, unrealized loss around reset and a drawdown after making a profit. Identify ambiguities before using the result.",
          "A daily risk allowance is a distance to a threshold under the example rule, not a position size. Additional costs, open positions and bad fills can consume part of the allowance. Record every assumption in the plan.",
        ],
        lab: "Under the supplied example, find both headrooms and identify the binding constraint.",
        rows: [["Daily floor", "$9,700"], ["Trailing floor", "$9,850"], ["Current equity", "$9,920"]],
        solution: "Daily headroom is $220. Trailing headroom is $70, so it is the nearer threshold before further costs.",
        question: "Which reset time belongs in a firm-specific model?", options: ["The written product rule's reset time", "Midnight on your laptop by default", "The next candle open by default"], correct: 0,
        explanation: "Use the documented reset and timezone for the specific account product.", sources: ["nfa"],
      },
      {
        id: "portfolio-exposure", title: "Aggregate related risks across trades", objective: "Screen a small portfolio for common shocks and competing exposures.",
        reading: [
          "A portfolio can build large exposure to one macro risk factor through several instruments. For example, a currency move can affect FX, foreign stocks and commodities using different transmission paths.",
          "A stress table assigns every eligible position a directional shock and converts its estimated outcome to the same currency. Use plausible aligned scenarios and show results as conditional estimates. Historical correlation is sample-dependent and can change during stress.",
          "Avoid summing nominal positions across incompatible instruments. Report net and gross sensitivities where units align, and preserve explicit cash, fees, hedge costs, conversion and lag assumptions when comparing scenarios.",
        ],
        lab: "Add the modelled outcomes for one common shock and label the result as a scenario.",
        rows: [["Equity future", "−$240"], ["Currency position", "−$130"], ["Bond hedge", "+$85"]],
        solution: "Estimated combined loss is $285 before residual costs. These values describe one scenario and do not predict its probability.",
        question: "What makes position stress results addable?", options: ["Consistent cash currency and scenario", "Matching ticker lengths", "Similar-looking charts"], correct: 0,
        explanation: "The amounts must refer to the same scenario and measurement currency.", sources: ["nfa", "bonds"],
      },
      {
        id: "execution-review", title: "Review a fill against the plan", objective: "Compute a signed execution deviation and identify missing evidence.",
        reading: [
          "A trading review starts with a timestamped plan, comparable target and actual fill. Define whether positive deviation indicates a cost or an improvement. Use a consistent quantity-weighted benchmark when fills arrive in several parts.",
          "Separate entry deviation, exit deviation and charges. A decision to skip or alter the trade needs explicit evidence before presenting a counterfactual. Never treat the difference from a simulation as a realized accounting loss.",
          "Specify one change to test in the next review. Keep the inquiry narrow, such as slow entry after a scheduled event, and include all qualifying trades during the review period rather than selecting vivid examples.",
        ],
        lab: "Compute the extra entry cost for the same quantity and write a single follow-up question.",
        rows: [["Planned buy", "$100.00"], ["Actual average buy", "$100.15"], ["Matched quantity", "80 shares"]],
        solution: "The entry cost deviation is +$12 before fees under this sign convention. Example follow-up: did the price move between decision and order submission?",
        question: "What evidence is needed to compare plan with execution?", options: ["A matched plan and fills with compatible units", "Only the final balance", "A chart from a different venue"], correct: 0,
        explanation: "Without aligned quantity, timestamp and price units the difference can mislead.", sources: ["orders", "nfa"],
      },
    ],
  },
  {
    id: "macro-research", title: "Macro & point-in-time data", description: "Build event windows, preserve data vintage and keep interpretation tied to the evidence.",
    lessons: [
      {
        id: "event-release-clock", title: "Build a release timeline", objective: "Separate scheduled time, publication time, observation and execution.",
        reading: [
          "A release record should keep the timezone, scheduled time, actual publication time, previous reading, forecast and published value. A market observation before the release cannot use the actual figure. Store forecasts from a source and timestamp.",
          "Trading venues can show very different spreads and availability during the same release. Compare chosen windows before and after publication and show the spread assumptions used in any simulation. The direction of a response is an observation, not a proven cause.",
          "Normalize daylight-saving transitions with an explicit timezone and keep original timestamps. If the publication time is uncertain, mark the interval as ambiguous or exclude it using a rule defined before analysis.",
        ],
        lab: "Decide which price observation can be paired with the first published figure as a known input.",
        rows: [["Scheduled", "13:30:00 UTC"], ["Published", "13:30:03 UTC"], ["Observations", "13:30:01 and 13:30:08 UTC"]],
        solution: "Only 13:30:08 is after publication. A realistic simulation would also allow time for data receipt and processing.",
        question: "When can the actual number enter a replay?", options: ["At the opening of the day", "When it was available to the strategy", "Whenever a calendar forecast appears"], correct: 1,
        explanation: "Replay must respect the information available at the decision time.", sources: ["vintage", "fed"],
      },
      {
        id: "macro-vintages", title: "Prevent revision leakage", objective: "Construct as-of joins for economic indicators that can be revised.",
        reading: [
          "Economic series have an observation period and a vintage. A January figure may be released in February and revised in March. A historical strategy evaluated in February should use the value available then.",
          "Preserve the publication and vintage timestamps, series identifier and release source. Use an as-of join that selects the latest eligible observation at each decision time. If the source cannot show the vintage, record that limitation before combining it with price history.",
          "Compare results built with initial and latest values as separate analyses. A large difference can identify sensitivity to revisions, but it does not by itself prove a trading strategy would have worked.",
        ],
        lab: "Select the correct value for a decision made before the revision.",
        rows: [["Observation", "January payroll illustration"], ["First publication", "Feb 7: +120,000"], ["Revision", "Mar 7: +82,000"], ["Decision", "Feb 21"]],
        solution: "Use +120,000 for the February decision. The revision belongs in a later information set.",
        question: "What distinguishes observation date from vintage?", options: ["Vintage is when a particular reported value was available", "They are always the same", "Observation date is the time a trade was filled"], correct: 0,
        explanation: "Observation period describes the economy measured. Vintage describes the available publication state.", sources: ["vintage"],
      },
      {
        id: "macro-scenario-map", title: "Compare alternative macro scenarios", objective: "Write two plausible interpretations and test observable consequences.",
        reading: [
          "A higher-than-expected inflation reading can shift expectations for policy rates, real yields and earnings. The effect depends on starting expectations, concurrent releases and the policy reaction function. A single historical response cannot establish a general rule.",
          "Choose observations that discriminate between hypotheses. For example, compare front-end yields, long yields and a currency pair. Normalize signs and timing, and include a baseline from before the event.",
          "Keep one invalidation criterion per hypothesis. Archive the assumptions and the data timestamp along with later revisions so another reader can follow how your interpretation changed.",
        ],
        lab: "Compare the moves and name one additional series that would help separate the explanations.",
        rows: [["2-year yield", "+8 bp"], ["10-year yield", "+2 bp"], ["Currency index", "+0.4%"]],
        solution: "The 10-year minus 2-year spread narrowed 6 bp. Policy-rate futures or another timestamp-matched front-end instrument could help evaluate changes in policy expectations.",
        question: "Can a coincident price move by itself prove what drove it?", options: ["Yes for FX", "Yes during trading hours", "No, test other explanations and timing"], correct: 2,
        explanation: "Concurrent information and positioning can produce similar price patterns.", sources: ["fed", "vintage"],
      },
    ],
  },
  {
    id: "systems-capstone", title: "Systematic research & capstone", description: "Build a testable research brief, validate it out of sample and turn the evidence into a portfolio piece.",
    lessons: [
      {
        id: "research-specification", title: "Write a rule someone else can test", objective: "Define the data, timestamps, orders, costs and invalidation before testing.",
        reading: [
          "Specify the instrument, interval, source, order type and timing. A moving average rule should describe a crossing or a state. A condition already true for many bars is different from a new crossing on this bar.",
          "Use closed observations to form the signal. A next-open simulation should apply open fills before later intrabar highs and lows. OHLC bars rarely reveal the exact path between their extrema, so choose a conservative tie-breaking policy and document it.",
          "State how missing candles, fees, slippage, spread and corporate actions are handled. Save the input and configuration identifiers with the results. A reviewer should be able to reproduce the first trade independently.",
        ],
        lab: "Write which candle confirms the cross and which candle is eligible for the first next-open fill.",
        rows: [["Bar 1 close", "Fast 99, slow 100"], ["Bar 2 close", "Fast 101, slow 100"], ["Bar 3", "Open 102"]],
        solution: "The cross is confirmed at bar 2's close. Bar 3 opens at 102 before any additional execution cost.",
        question: "What distinguishes a crossover from an inequality?", options: ["A change in relative ordering between observations", "A smaller bar interval", "An extra moving average by definition"], correct: 0,
        explanation: "A state can persist across many bars. A cross occurs when the relationship changes.", sources: ["orders", "splits"],
      },
      {
        id: "walk-forward-review", title: "Review a strategy out of sample", objective: "Keep fitting, evaluation and reporting decisions separate in time.",
        reading: [
          "Training uses earlier observations. Validation informs choices under a declared process. The final holdout estimates performance on later observations. Tuning repeatedly on that holdout turns it into another selection dataset.",
          "Use chronological splits and choose a gap where features, labels or positions overlap the split boundary. Define how lookback warmup is handled. Compare performance after fees and check whether one unusually large trade dominates the estimate.",
          "Document trials, sample sizes, data gaps and fill assumptions. Report adverse examples along with averages. Treat the resulting measurements as evidence for the tested history and assumptions.",
        ],
        lab: "Choose train, model-choice and final-test periods, then explain when you would add a gap.",
        rows: [["Past", "2018–2021"], ["Middle", "2022–2023"], ["Latest", "2024–2025"]],
        solution: "Train on past, choose using middle and evaluate once on latest. Add a gap when overlapping targets or position horizons can carry information across a boundary.",
        question: "What happens when you choose parameters using the final holdout?", options: ["It becomes part of model selection", "It remains an independent final test", "It removes data leakage"], correct: 0,
        explanation: "The selected result has already depended on the holdout.", sources: ["splits", "vintage"],
      },
      {
        id: "career-review-dossier", title: "Build a cross-market research dossier", objective: "Present two aligned market cases and a reproducible decision review.",
        reading: [
          "Select two instruments with different mechanics, such as EUR/USD spot and an equity index future. Create a one-page instrument sheet for each. Include the venue, trading unit, quote source and currency, available observation range and cost convention.",
          "Choose one dated research question and reproduce it in a simulator or spreadsheet. Record the data vintage, parameter choices and one independent calculation for the first action. Show a case where timing, spread or margin assumptions change your conclusion.",
          "Submit a brief, evidence table and one annotated figure. Explain what you still cannot establish and list one follow-up experiment. Remove personal account and broker identifiers before sharing the work. A reproducible process is the focus of the portfolio piece.",
        ],
        lab: "Write the final dossier checklist and choose one acceptance test for an independent reviewer.",
        rows: [["Instrument sheets", "Two markets, aligned units"], ["Evidence", "One timestamped example per market"], ["Verification", "One independently checked fill and a cost stress case"]],
        solution: "A reviewer should be able to recompute both first fills from the declared data and costs, identify the unavailable evidence and rerun the stress case.",
        question: "What is strongest evidence of reproducible research?", options: ["A return claim with no inputs", "A dated dataset, rule and independently reproducible calculations", "The number of screenshots"], correct: 1,
        explanation: "The artifacts let another person check the result and its limits.", sources: ["bis", "ticks", "vintage", "splits"],
      },
    ],
  },
];

export const marketsLessons = marketsTracks.flatMap(track => track.lessons);
export const marketsLessonIds = new Set(marketsLessons.map(lesson => lesson.id));
export const marketsProgramId = "GLOBAL-MARKETS";
