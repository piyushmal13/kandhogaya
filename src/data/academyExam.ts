// Only prompts and units ship to the browser. Answers stay on the server.
export const finalCases = [
  ["A simulated loss budget is $240. Each whole unit risks $17 including costs. How many whole units fit?", "units"],
  ["A simulated EUR/USD position gains $150. At ₹83 per USD, what is the gain before fees?", "INR"],
  ["An ETF is quoted at $102 when its comparable NAV is $100. What is the premium?", "%"],
  ["Two contracts each move 7 ticks against you. At $5 per tick per contract, report the loss as a positive amount.", "USD"],
  ["A simulated order buys 2 tokens at $90 each and 3 at $100 each. Calculate the volume-weighted average price.", "USD"],
  ["A trailing equity floor sits $2,500 below a $52,000 peak. Equity is now $50,200. What buffer remains?", "USD"],
  ["An economic report is released at 12:30:00 UTC. Your feed records it at 12:30:08 and the order fills at 12:30:11. How long from observation to fill?", "seconds"],
  ["A holdout sample of 40 round trips earns $560 gross. Costs are $9 per round trip. What is the mean net result per round trip?", "USD"],
] as const;
export interface CompletionAward {
  id: string;
  issuedAt: string;
  recipient: string;
  score: number;
  total: number;
}
