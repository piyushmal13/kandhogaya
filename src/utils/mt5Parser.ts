import type { TradeExecution } from "../lib/forexMath";

export interface Mt5ParseResult {
  trades: TradeExecution[];
  errors: string[];
}

const aliases: Record<string, string[]> = {
  ticket: ["position id", "position", "ticket", "deal", "order", "id"],
  symbol: ["symbol", "item", "instrument"],
  direction: ["type", "direction", "side"],
  lots: ["volume", "lots", "size"],
  openTime: ["open time", "time", "entry time", "open"],
  closeTime: ["close time", "exit time", "close"],
  openPrice: ["open price", "entry price", "price open"],
  closePrice: ["close price", "exit price", "price close"],
  stopLoss: ["s/l", "sl", "stop loss"],
  takeProfit: ["t/p", "tp", "take profit"],
  commission: ["commission"],
  swap: ["swap"],
  profit: ["profit", "p/l", "pnl", "net profit"]
};

const clean = (value: string) => value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const key = (value: string) => clean(value).toLowerCase().replace(/[_-]+/g, " ");
const numeric = (value: string): number => {
  const normalized = clean(value).replace(/[,$€£¥\s]/g, "").replace(/\(([^)]+)\)/, "-$1");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
};

function parseDate(value: string): string {
  const raw = clean(value);
  if (!raw) return "";
  const normalized = raw.replace(/^(\d{4})\.(\d{2})\.(\d{2})/, "$1-$2-$3");
  const date = new Date(normalized);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}

function extractRows(source: string): string[][] {
  if (typeof DOMParser === "undefined") throw new Error("This browser does not support statement parsing.");
  const parser = new DOMParser();
  const xml = parser.parseFromString(source, "application/xml");
  const xmlError = xml.querySelector("parsererror");
  if (!xmlError) {
    const rows = Array.from(xml.getElementsByTagName("*")).filter(el => el.localName.toLowerCase() === "row");
    const xmlRows = rows.map(row => {
      const cells = Array.from(row.children).filter(el => el.localName.toLowerCase() === "cell");
      return cells.map(cell => {
        const data = Array.from(cell.children).find(el => el.localName.toLowerCase() === "data");
        return clean(data?.textContent || cell.textContent || "");
      });
    }).filter(row => row.length > 0);
    if (xmlRows.length) return xmlRows;
  }

  const html = parser.parseFromString(source, "text/html");
  const rows = Array.from(html.querySelectorAll("tr")).map(row =>
    Array.from(row.querySelectorAll("th,td")).map(cell => clean(cell.textContent || ""))
  ).filter(row => row.length > 0);
  if (!rows.length) {
    if (source.trim().startsWith("<")) throw new Error("The report is not valid MT5 XML or an HTML statement.");
    throw new Error("The selected file is empty or does not contain a trade table.");
  }
  return rows;
}

function findHeader(rows: string[][]): { index: number; columns: Record<string, number> } {
  for (let index = 0; index < Math.min(rows.length, 30); index++) {
    const headers = rows[index].map(key);
    const columns: Record<string, number> = {};
    for (const [field, candidates] of Object.entries(aliases)) {
      columns[field] = headers.findIndex(header => candidates.includes(header));
    }
    if (columns.symbol >= 0 && columns.direction >= 0 && columns.lots >= 0 &&
        columns.closeTime >= 0 && columns.profit >= 0) return { index, columns };
  }
  throw new Error("Could not identify MT5 trade-history columns. Expected Symbol, Type, Volume, Close Time and Profit.");
}

interface Leg {
  ticket: string;
  symbol: string;
  direction: "BUY" | "SELL";
  lots: number;
  openTime: string;
  closeTime: string;
  openPrice: number;
  closePrice: number;
  stopLoss: number | undefined;
  takeProfit: number | undefined;
  commission: number;
  swap: number;
  pnl: number;
}

export function parseMt5Report(source: string): Mt5ParseResult {
  if (!source || !source.trim()) throw new Error("The selected MT5 report is empty.");
  const rows = extractRows(source);
  const { index, columns } = findHeader(rows);
  const legs: Leg[] = [];

  for (const [rowIndex, row] of rows.slice(index + 1).entries()) {
    const value = (field: string) => {
      const column = columns[field];
      return column >= 0 ? row[column] ?? "" : "";
    };
    const rawDirection = value("direction").toLowerCase();
    if (!rawDirection || !/(buy|sell)/.test(rawDirection)) continue;
    const ticket = value("ticket") || `row-${rowIndex + index + 2}`;
    const symbol = value("symbol").toUpperCase().replace(/\s+/g, "");
    const lots = numeric(value("lots"));
    const openPrice = numeric(value("openPrice"));
    const closePrice = numeric(value("closePrice"));
    const openTime = parseDate(value("openTime"));
    const closeTime = parseDate(value("closeTime"));
    const pnl = numeric(value("profit"));
    const commission = columns.commission >= 0 ? numeric(value("commission")) : 0;
    const swap = columns.swap >= 0 ? numeric(value("swap")) : 0;
    if (!symbol || !Number.isFinite(lots) || lots <= 0 || !openTime || !closeTime ||
        !Number.isFinite(openPrice) || !Number.isFinite(closePrice) || !Number.isFinite(pnl)) continue;
    legs.push({
      ticket, symbol, direction: rawDirection.includes("sell") ? "SELL" : "BUY",
      lots, openTime, closeTime, openPrice, closePrice,
      stopLoss: columns.stopLoss >= 0 && Number.isFinite(numeric(value("stopLoss"))) ? numeric(value("stopLoss")) : undefined,
      takeProfit: columns.takeProfit >= 0 && Number.isFinite(numeric(value("takeProfit"))) ? numeric(value("takeProfit")) : undefined,
      commission: Number.isFinite(commission) ? commission : 0,
      swap: Number.isFinite(swap) ? swap : 0, pnl
    });
  }

  if (!legs.length) throw new Error("No valid closed trades were found in this MT5 report.");
  const deduplicatedLegs = [...new Map(legs.map(leg => [
    [leg.ticket, leg.symbol, leg.direction, leg.closeTime, leg.lots, leg.closePrice, leg.pnl].join("|"), leg
  ])).values()];
  const groups = new Map<string, Leg[]>();
  for (const leg of deduplicatedLegs) {
    const identity = `${leg.ticket}|${leg.symbol}|${leg.direction}`;
    groups.set(identity, [...(groups.get(identity) || []), leg]);
  }

  const trades: TradeExecution[] = [...groups.values()].map(group => {
    const first = group[0];
    const volume = group.reduce((sum, leg) => sum + leg.lots, 0);
    const weighted = (field: "openPrice" | "closePrice") =>
      group.reduce((sum, leg) => sum + leg[field] * leg.lots, 0) / volume;
    return {
      ticket: first.ticket, symbol: first.symbol, direction: first.direction, lots: volume,
      openTime: group.map(x => x.openTime).sort()[0],
      closeTime: group.map(x => x.closeTime).sort().at(-1)!,
      openPrice: weighted("openPrice"), closePrice: weighted("closePrice"),
      stopLoss: first.stopLoss, takeProfit: first.takeProfit,
      pnl: group.reduce((sum, leg) => sum + leg.pnl, 0),
      commission: group.reduce((sum, leg) => sum + leg.commission, 0),
      swap: group.reduce((sum, leg) => sum + leg.swap, 0)
    };
  });

  const unique = new Map<string, TradeExecution>();
  for (const trade of trades) {
    const id = trade.ticket || `${trade.symbol}|${trade.openTime}|${trade.closeTime}`;
    if (!unique.has(id)) unique.set(id, trade);
  }
  return { trades: [...unique.values()].sort((a,b) => a.closeTime.localeCompare(b.closeTime)), errors: [] };
}
