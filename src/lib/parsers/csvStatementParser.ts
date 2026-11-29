/**
 * iFXTrades  -  Universal CSV Statement Parser
 * Location: src/lib/parsers/csvStatementParser.ts
 */

import { TradeExecution } from '../forexMath';

export interface ParsedCsvResult {
  trades: TradeExecution[];
  errors: string[];
}

export function parseCsvStatement(csvContent: string): ParsedCsvResult {
  const result: ParsedCsvResult = {
    trades: [],
    errors: []
  };

  try {
    const lines = csvContent.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      result.errors.push('CSV file contains insufficient rows.');
      return result;
    }

    const header = lines[0].toLowerCase().split(',').map(h => h.trim().replace(/["']/g, ''));

    // Determine column indices
    const ticketIdx = header.findIndex(h => h.includes('ticket') || h.includes('id') || h.includes('order'));
    const symbolIdx = header.findIndex(h => h.includes('symbol') || h.includes('item') || h.includes('pair'));
    const directionIdx = header.findIndex(h => h.includes('type') || h.includes('direction') || h.includes('side'));
    const lotsIdx = header.findIndex(h => h.includes('lot') || h.includes('volume') || h.includes('size'));
    const openPriceIdx = header.findIndex(h => h.includes('open price') || h.includes('open_price') || h === 'price');
    const closePriceIdx = header.findIndex(h => h.includes('close price') || h.includes('close_price'));
    const pnlIdx = header.findIndex(h => h.includes('profit') || h.includes('pnl') || h.includes('net'));

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/["']/g, ''));
      if (cols.length < 4) continue;

      const symbol = symbolIdx !== -1 ? cols[symbolIdx] : 'EURUSD';
      const dirStr = directionIdx !== -1 ? cols[directionIdx].toUpperCase() : 'BUY';
      const direction: 'BUY' | 'SELL' = dirStr.includes('SELL') ? 'SELL' : 'BUY';
      const lots = lotsIdx !== -1 ? parseFloat(cols[lotsIdx]) || 1.0 : 1.0;
      const openPrice = openPriceIdx !== -1 ? parseFloat(cols[openPriceIdx]) || 0 : 0;
      const closePrice = closePriceIdx !== -1 ? parseFloat(cols[closePriceIdx]) || 0 : 0;
      const pnl = pnlIdx !== -1 ? parseFloat(cols[pnlIdx]) || 0 : 0;
      const ticket = ticketIdx !== -1 ? cols[ticketIdx] : `CSV-${i}`;

      result.trades.push({
        ticket,
        symbol: symbol.toUpperCase(),
        direction,
        lots,
        openTime: new Date().toISOString(),
        closeTime: new Date().toISOString(),
        openPrice,
        closePrice,
        pnl
      });
    }

  } catch (err: any) {
    result.errors.push(`CSV parsing error: ${err.message}`);
  }

  return result;
}
