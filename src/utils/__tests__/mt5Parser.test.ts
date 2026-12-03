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

  it("supports US100, GBPJPY and partial-close groups", () => {
    const html = `<table><tr><th>Ticket</th><th>Symbol</th><th>Type</th><th>Volume</th><th>Open Time</th><th>Close Time</th><th>Open Price</th><th>Close Price</th><th>Profit</th></tr>
    <tr><td>201</td><td>US100</td><td>buy</td><td>1</td><td>2026.02.01 09:00:00</td><td>2026.02.01 10:00:00</td><td>21000</td><td>21020</td><td>20</td></tr>
    <tr><td>202</td><td>GBPJPY</td><td>sell</td><td>0.2</td><td>2026.02.01 09:00:00</td><td>2026.02.01 10:00:00</td><td>190</td><td>189.5</td><td>10</td></tr>
    <tr><td>203</td><td>EURUSD</td><td>buy</td><td>0.1</td><td>2026.02.02 09:00:00</td><td>2026.02.02 10:00:00</td><td>1.1</td><td>1.11</td><td>10</td></tr>
    <tr><td>203</td><td>EURUSD</td><td>buy</td><td>0.2</td><td>2026.02.02 09:00:00</td><td>2026.02.02 11:00:00</td><td>1.1</td><td>1.12</td><td>20</td></tr></table>`;
    const result = parseMt5Report(html);
    expect(result.trades.map(item => item.symbol)).toEqual(["US100","GBPJPY","EURUSD"]);
    expect(result.trades.find(item => item.ticket === "203")?.lots).toBeCloseTo(0.3);
    expect(result.trades.find(item => item.ticket === "203")?.pnl).toBe(30);
  });

  it("supports Spanish localized headers and omitted optional open columns", () => {
    const html = `<table><tr><th>Número de ticket</th><th>Símbolo</th><th>Tipo</th><th>Volumen</th><th>Hora de cierre</th><th>Precio</th><th>Beneficio</th></tr>
    <tr><td>301</td><td>EURUSD</td><td>compra</td><td>0,25</td><td>2026.03.01 12:00:00</td><td>1,0850</td><td>12,50</td></tr></table>`;
    const result = parseMt5Report(html);
    expect(result.trades[0]).toMatchObject({ ticket:"301",symbol:"EURUSD",direction:"BUY",lots:0.25,openPrice:1.085,closePrice:1.085,pnl:12.5 });
    expect(result.trades[0].openTime).toBe(result.trades[0].closeTime);
  });

  it("supports German localized headers and translated sell values", () => {
    const html = `<table><tr><th>Ticketnummer</th><th>Symbol</th><th>Typ</th><th>Volumen</th><th>Schlusszeit</th><th>Schlusskurs</th><th>Gewinn</th></tr>
    <tr><td>401</td><td>XAUUSD</td><td>Verkauf</td><td>0.1</td><td>2026.03.02 12:00:00</td><td>2900</td><td>15</td></tr></table>`;
    expect(parseMt5Report(html).trades[0]).toMatchObject({ticket:"401",symbol:"XAUUSD",direction:"SELL",pnl:15});
  });

  it("supports MT4 duplicate Price columns and global equity CSV exports", () => {
    const mt4Html = `<table><tr><th>Ticket</th><th>Open Time</th><th>Type</th><th>Size</th><th>Item</th><th>Price</th><th>S / L</th><th>T / P</th><th>Close Time</th><th>Price</th><th>Commission</th><th>Swap</th><th>Profit</th></tr>
    <tr><td>501</td><td>2026.04.01 08:00:00</td><td>buy</td><td>0.50</td><td>EURUSD</td><td>1.0800</td><td>1.0760</td><td>1.0880</td><td>2026.04.01 11:00:00</td><td>1.0840</td><td>-3.50</td><td>0.00</td><td>200.00</td></tr></table>`;
    const mt4Parsed = parseMt5Report(mt4Html);
    expect(mt4Parsed.trades[0]).toMatchObject({ ticket: "501", symbol: "EURUSD", openPrice: 1.08, closePrice: 1.084, pnl: 200 });

    const stockCsv = `Trade ID,Ticker,Side,Shares,Entry,Exit,Close Time,Realized PnL\nEQ1,NVDA,BUY,25,130.00,136.00,2026-04-02 15:30:00,150.00`;
    const stockParsed = parseMt5Report(stockCsv);
    expect(stockParsed.trades[0]).toMatchObject({ ticket: "EQ1", symbol: "NVDA", lots: 25, openPrice: 130, closePrice: 136, pnl: 150 });
  });
});
