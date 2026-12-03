import type { TradeExecution } from "../lib/forexMath";

export interface Mt5ParseResult {
  trades: TradeExecution[];
  errors: string[];
}

const aliases: Record<string, string[]> = {
  ticket: ["position id","position","ticket","deal","order","id","trade id","ticketnummer","position nummer","numero de ticket","номер","тикет","идентификатор позиции","позиция"],
  symbol: ["symbol","item","instrument","ticker","stock","symbole","símbolo","simbolo","instrumento","инструмент","символ"],
  direction: ["type","direction","side","action","typ","art","tipo","type d ordre","тип","направление"],
  lots: ["volume","lots","size","qty","quantity","shares","units","volumen","объем","объём","лот"],
  openTime: ["open time","entry time","open","date","eröffnungszeit","eroeffnungszeit","hora de apertura","heure d'ouverture","время открытия"],
  closeTime: ["close time","time","exit time","close","execution time","schlusszeit","schließzeit","schliesszeit","hora de cierre","heure de clôture","heure de cloture","время закрытия","время"],
  openPrice: ["open price","entry price","price open","entry","avg buy price","eröffnungskurs","eroeffnungskurs","precio de apertura","prix d'ouverture","цена открытия"],
  closePrice: ["close price","exit price","price close","exit","price","avg sell price","precio","prix","schlusskurs","schlußkurs","precio de cierre","prix de clôture","prix de cloture","цена закрытия","цена"],
  stopLoss: ["s/l","sl","s l","stop loss","стоп лосс"],
  takeProfit: ["t/p","tp","t p","take profit","тейк профит"],
  commission: ["commission","commissions","fee","fees","brokerage","kommission","comisión","comision","комиссия"],
  swap: ["swap","swaps","overnight","своп"],
  profit: ["profit","p/l","pnl","net profit","net pnl","realized pnl","realized p l","gross pnl","gewinn","beneficio","bénéfice","benefice","прибыль","результат"]
};

const clean = (value: string) => value.replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
const key = (value: string) => clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_-]+/g, " ").replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim();
const numeric = (value: string): number => {
  let normalized = clean(value).replace(/[€£¥$\s]/g, "").replace(/\(([^)]+)\)/, "-$1");
  if (normalized.includes(",") && !normalized.includes(".")) normalized = normalized.replace(",", ".");
  else normalized = normalized.replace(/,(?=\d{3}(?:\D|$))/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
};

function parseDate(value: string): string {
  const raw = clean(value);
  if (!raw) return "";
  let normalized = raw.replace(/^(\d{4})\.(\d{2})\.(\d{2})/, "$1-$2-$3");
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(normalized)) {
    normalized = normalized.replace(" ", "T") + "Z";
  }
  const date = new Date(normalized);
  return Number.isFinite(date.getTime()) ? date.toISOString() : "";
}

function extractRows(source: string): string[][] {
  const trimmed = source.trim();

  // 1. Support plain CSV / TSV / Semicolon-delimited statement exports
  if (!trimmed.startsWith("<") && (trimmed.includes(",") || trimmed.includes(";") || trimmed.includes("\t"))) {
    const lines = trimmed.split(/\r?\n/).filter(line => line.trim().length > 0);
    const delimiter = trimmed.includes("\t") ? "\t" : trimmed.includes(";") ? ";" : ",";
    const csvRows = lines.map(line => {
      const matches: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"' || char === "'") {
          inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
          matches.push(clean(current));
          current = "";
        } else {
          current += char;
        }
      }
      matches.push(clean(current));
      return matches;
    }).filter(r => r.length >= 4);
    if (csvRows.length >= 2) return csvRows;
  }

  // 2. Support MT5 XML & HTML reports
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
    // MT4 HTML statements often emit two columns literally named "Price" (Open Price first, Close Price second)
    const priceIndices = headers
      .map((h, i) => (h === "price" ? i : -1))
      .filter((i) => i >= 0);
    if (priceIndices.length >= 2 && columns.openPrice < 0) {
      columns.openPrice = priceIndices[0];
      columns.closePrice = priceIndices[1];
    }
    if (columns.symbol >= 0 && columns.direction >= 0 && columns.lots >= 0 &&
        columns.closeTime >= 0 && columns.profit >= 0) return { index, columns };
  }
  throw new Error("Could not identify MT4/MT5/CSV trade-history columns. Expected Symbol, Type, Volume/Shares, Close Time and Profit.");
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

  for (const [rowIdx, row] of rows.slice(index + 1).entries()) {
    const value = (field: string) => {
      const column = columns[field];
      return column >= 0 ? row[column] ?? "" : "";
    };
    const rawDirection = key(value("direction"));
    const isSell = /^(sell|short|verkauf|venta|vendre|vente|продажа|продать)$/.test(rawDirection);
    const isBuy = /^(buy|long|kauf|compra|acheter|achat|покупка|купить)$/.test(rawDirection);
    if (!isBuy && !isSell) continue;
    const ticket = columns.ticket >= 0 && value("ticket") ? value("ticket") : `SYN_${rowIdx + 1}`;
    if (!ticket) continue;
    const symbol = value("symbol").toUpperCase().replace(/\s+/g, "");
    const lots = numeric(value("lots"));
    const closePrice = numeric(value("closePrice"));
    const openPrice = columns.openPrice >= 0 ? numeric(value("openPrice")) : closePrice;
    const closeTime = parseDate(value("closeTime"));
    const openTime = columns.openTime >= 0 ? parseDate(value("openTime")) : closeTime;
    const pnl = numeric(value("profit"));
    const commission = columns.commission >= 0 ? numeric(value("commission")) : 0;
    const swap = columns.swap >= 0 ? numeric(value("swap")) : 0;
    if (!symbol || !Number.isFinite(lots) || lots <= 0 || !openTime || !closeTime ||
        !Number.isFinite(openPrice) || !Number.isFinite(closePrice) || !Number.isFinite(pnl)) continue;
    legs.push({
      ticket, symbol, direction: isSell ? "SELL" : "BUY",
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
