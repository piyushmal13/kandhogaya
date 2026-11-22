import { describe, expect, it } from "vitest";
import { parseMt5Report } from "../mt5Parser";

const xml = `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet><Table>
  <Row><Cell><Data>Ticket</Data></Cell><Cell><Data>Symbol</Data></Cell><Cell><Data>Type</Data></Cell><Cell><Data>Volume</Data></Cell><Cell><Data>Open Time</Data></Cell><Cell><Data>Close Time</Data></Cell><Cell><Data>Open Price</Data></Cell><Cell><Data>Close Price</Data></Cell><Cell><Data>Commission</Data></Cell><Cell><Data>Swap</Data></Cell><Cell><Data>Profit</Data></Cell></Row>
  <Row><Cell><Data>101</Data></Cell><Cell><Data>EURUSD</Data></Cell><Cell><Data>buy</Data></Cell><Cell><Data>0.5</Data></Cell><Cell><Data>2026.01.01 09:00:00</Data></Cell><Cell><Data>2026.01.01 10:00:00</Data></Cell><Cell><Data>1.1000</Data></Cell><Cell><Data>1.1050</Data></Cell><Cell><Data>-2</Data></Cell><Cell><Data>0.5</Data></Cell><Cell><Data>25</Data></Cell></Row>
  <Row><Cell><Data>101</Data></Cell><Cell><Data>EURUSD</Data></Cell><Cell><Data>buy</Data></Cell><Cell><Data>0.5</Data></Cell><Cell><Data>2026.01.01 09:00:00</Data></Cell><Cell><Data>2026.01.01 11:00:00</Data></Cell><Cell><Data>1.1000</Data></Cell><Cell><Data>1.1060</Data></Cell><Cell><Data>-2</Data></Cell><Cell><Data>0.5</Data></Cell><Cell><Data>30</Data></Cell></Row>
  <Row><Cell><Data>102</Data></Cell><Cell><Data>XAUUSD</Data></Cell><Cell><Data>sell</Data></Cell><Cell><Data>0.2</Data></Cell><Cell><Data>2026.01.02 09:00:00</Data></Cell><Cell><Data>2026.01.02 10:00:00</Data></Cell><Cell><Data>2700</Data></Cell><Cell><Data>2690</Data></Cell><Cell><Data>-1</Data></Cell><Cell><Data>-0.2</Data></Cell><Cell><Data>200</Data></Cell></Row>
  <Row><Cell><Data>103</Data></Cell><Cell><Data>BTCUSD</Data></Cell><Cell><Data>buy</Data></Cell><Cell><Data>0.1</Data></Cell><Cell><Data>2026.01.03 09:00:00</Data></Cell><Cell><Data>2026.01.03 10:00:00</Data></Cell><Cell><Data>90000</Data></Cell><Cell><Data>91000</Data></Cell><Cell><Data>-3</Data></Cell><Cell><Data>0</Data></Cell><Cell><Data>100</Data></Cell></Row>
 </Table></Worksheet></Workbook>`;

describe("parseMt5Report", () => {
  it("parses multi-asset SpreadsheetML and aggregates partial closes by ticket", () => {
    const result = parseMt5Report(xml);
    expect(result.trades).toHaveLength(3);
    const partial = result.trades.find(t => t.ticket === "101")!;
    expect(partial.lots).toBe(1);
    expect(partial.pnl).toBe(55);
    expect(partial.commission).toBe(-4);
    expect(partial.swap).toBe(1);
    expect(partial.closeTime).toContain("11:00:00");
    expect(result.trades.map(t => t.symbol)).toContain("XAUUSD");
    expect(result.trades.map(t => t.symbol)).toContain("BTCUSD");
  });

  it("rejects malformed XML and empty content with descriptive errors", () => {
    expect(() => parseMt5Report("<Workbook><Worksheet>")).toThrow(/valid MT5 XML|HTML statement|columns/i);
    expect(() => parseMt5Report("   ")).toThrow(/empty/i);
  });

  it("rejects valid markup with no closed trades", () => {
    expect(() => parseMt5Report("<html><body><table><tr><td>nothing</td></tr></table></body></html>")).toThrow(/columns|No valid closed trades/i);
  });
});
