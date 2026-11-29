/**
 * iFXTrades  -  MetaTrader 4 HTML Statement Parser
 * Location: src/lib/parsers/mt4StatementParser.ts
 * 
 * Safely parses MT4 Detailed Statement .htm files client-side in browser memory.
 * Extracts closed executions, skips deposits/withdrawals, and strips sensitive credentials.
 */

import { TradeExecution } from '../forexMath';

export interface ParsedStatementResult {
  accountNumber?: string;
  accountCurrency: string;
  brokerName?: string;
  startingBalance: number;
  trades: TradeExecution[];
  depositsTotal: number;
  withdrawalsTotal: number;
  errors: string[];
}

export function parseMt4HtmlStatement(htmlContent: string): ParsedStatementResult {
  const result: ParsedStatementResult = {
    accountCurrency: 'USD',
    startingBalance: 10000,
    trades: [],
    depositsTotal: 0,
    withdrawalsTotal: 0,
    errors: []
  };

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    const tables = doc.querySelectorAll('table');

    if (tables.length === 0) {
      result.errors.push('No tables found in HTML statement.');
      return result;
    }

    // Attempt to extract account currency from header rows
    const bodyText = doc.body.innerText || '';
    const currencyMatch = bodyText.match(/Currency:\s*([A-Z]{3})/i);
    if (currencyMatch && currencyMatch[1]) {
      result.accountCurrency = currencyMatch[1].toUpperCase();
    }

    // Closed transactions are in the first major table
    const rows = doc.querySelectorAll('tr');
    let isClosedTradesSection = false;

    rows.forEach(row => {
      const text = row.innerText.trim();
      
      if (text.includes('Closed Transactions:')) {
        isClosedTradesSection = true;
        return;
      }
      if (text.includes('Open Trades:') || text.includes('Working Orders:') || text.includes('Summary:')) {
        isClosedTradesSection = false;
        return;
      }

      if (!isClosedTradesSection) return;

      const cells = row.querySelectorAll('td');
      if (cells.length < 13) return;

      const ticket = cells[0].innerText.trim();
      const openTime = cells[1].innerText.trim();
      const type = cells[2].innerText.trim().toLowerCase();
      const lotsStr = cells[3].innerText.trim();
      const symbol = cells[4].innerText.trim();
      const openPriceStr = cells[5].innerText.trim();
      const closeTime = cells[8].innerText.trim();
      const closePriceStr = cells[9].innerText.trim();
      const commissionStr = cells[10].innerText.trim();
      const swapStr = cells[12].innerText.trim();
      const profitStr = cells[cells.length - 1].innerText.trim();

      // Check for deposit or withdrawal
      const profitVal = parseFloat(profitStr.replace(/[^0-9.-]/g, '')) || 0;
      if (type === 'deposit') {
        result.depositsTotal += profitVal;
        return;
      }
      if (type === 'withdrawal') {
        result.withdrawalsTotal += Math.abs(profitVal);
        return;
      }

      // Must be buy or sell
      if (type !== 'buy' && type !== 'sell') return;

      const lots = parseFloat(lotsStr) || 0;
      const openPrice = parseFloat(openPriceStr) || 0;
      const closePrice = parseFloat(closePriceStr) || 0;
      const commission = parseFloat(commissionStr.replace(/[^0-9.-]/g, '')) || 0;
      const swap = parseFloat(swapStr.replace(/[^0-9.-]/g, '')) || 0;

      result.trades.push({
        ticket,
        symbol: symbol.toUpperCase(),
        direction: type === 'buy' ? 'BUY' : 'SELL',
        lots,
        openTime: openTime ? new Date(openTime.replace(/\./g, '-')).toISOString() : new Date().toISOString(),
        closeTime: closeTime ? new Date(closeTime.replace(/\./g, '-')).toISOString() : new Date().toISOString(),
        openPrice,
        closePrice,
        commission,
        swap,
        pnl: profitVal
      });
    });

  } catch (err: any) {
    result.errors.push(`Parse exception: ${err.message}`);
  }

  return result;
}
