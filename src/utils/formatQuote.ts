/**
 * Formats live spot quote prices with asset-class precision.
 * Returns " - " when unavailable, non-finite, or <= 0.
 */
export function formatSpotQuotePrice(
  symbol: string,
  value: number | null | undefined
): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) {
    return " - ";
  }

  const upper = symbol.toUpperCase();
  const digits = upper.includes("JPY")
    ? 3
    : upper.includes("XAU") ||
      upper.includes("XAG") ||
      upper.includes("BTC") ||
      upper.includes("ETH") ||
      upper.includes("SPX") ||
      upper.includes("US30") ||
      upper.includes("NAS")
    ? 2
    : 5;

  return value.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
