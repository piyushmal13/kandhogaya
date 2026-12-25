type Quote = { price: number; asOf: string; provider: "Gold API" };
let pending: Promise<Quote | null> | undefined;
let expires = 0;

// Independent of the research archive. Never synthesize candles from quote snapshots.
export function goldSpot() {
  if (pending && Date.now() < expires) return pending;
  expires = Date.now() + 30000;
  pending = fetch("https://api.gold-api.com/price/XAU", { signal: AbortSignal.timeout(4500) })
    .then(async (response): Promise<Quote | null> => {
      if (!response.ok) return null;
      const q = await response.json();
      const time = Date.parse(q?.updatedAt);
      if (q?.symbol !== "XAU" || q.currency !== "USD" || !Number.isFinite(q.price) || q.price <= 0 ||
          !Number.isFinite(time) || time > Date.now() + 30000) return null;
      return {price:q.price, asOf:new Date(time).toISOString(), provider:"Gold API"};
    }).catch(() => null);
  return pending;
}
