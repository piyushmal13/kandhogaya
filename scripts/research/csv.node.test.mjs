import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_RESEARCH_BARS, MAX_RESEARCH_FILE_BYTES, parseResearchCsv } from "../../src/lib/research/csv.ts";

const HEADER = "time,open,high,low,close,volume\n";
const VALID = "2026-01-01T00:00:00Z,10,12,9,11,25\n2026-01-01T00:01:00Z,11,12,10,12,0";
test("canonical UTC data parses without synthetic bars", () => {
  assert.deepEqual(parseResearchCsv(HEADER + VALID), [
    { time: 1767225600, open: 10, high: 12, low: 9, close: 11, volume: 25 },
    { time: 1767225660, open: 11, high: 12, low: 10, close: 12, volume: 0 },
  ]);
});
test("canonical reordered fields, BOM, CRLF and optional volume", () => {
  assert.deepEqual(parseResearchCsv("\uFEFFclose,time,high,open,low\r\n11,1767225600,12,10,9\r\n"), [
    { time: 1767225600, open: 10, high: 12, low: 9, close: 11 },
  ]);
});
const badRows = [
  ["invalid normalized date", "2026-02-30T00:00:00Z,10,12,9,11,0", /time/],
  ["milliseconds instead of seconds", "1767225600000,10,12,9,11,0", /time/],
  ["formula injection", "1767225600,=1+1,12,9,11,0", /open/],
  ["invalid OHLC", "1767225600,10,12,9,13,0", /range/],
  ["negative volume", "1767225600,10,12,9,11,-1", /volume/],
  ["wrong number of columns", "1767225600,10,12,9,11", /columns/],
  ["duplicates", "1767225600,10,12,9,11,0\n1767225600,10,12,9,11,0", /increasing/],
  ["out-of-order times", "1767225601,10,12,9,11,0\n1767225600,10,12,9,11,0", /increasing/],
];
for (const [name, row, reason] of badRows) test(`rejects ${name}`, () => {
  assert.throws(() => parseResearchCsv(HEADER + row), reason);
});
test("rejects duplicate fields", () => assert.throws(() => parseResearchCsv("time,open,high,low,close,open\n"), /header/));
test("rejects arbitrary fields", () => assert.throws(() => parseResearchCsv("time,open,high,low,close,name\n"), /header/));
test("rejects empty dataset", () => assert.throws(() => parseResearchCsv(HEADER), /no candles/));
test("enforces file limit", () => assert.throws(() => parseResearchCsv("a".repeat(MAX_RESEARCH_FILE_BYTES + 1)), /2 MiB/));
test("enforces bar limit", () => {
  const rows = Array.from({ length: MAX_RESEARCH_BARS + 1 }, (_, i) => `${1767225600 + i},10,12,9,11,0`).join("\n");
  assert.throws(() => parseResearchCsv(HEADER + rows), /10,000/);
});
