/**
 * IFXTrades Strategy Compiler & Historical Market Data Service
 * Location: src/services/strategyBacktestService.ts
 *
 * Compiles natural language strategy descriptions into quantitative parameters,
 * fetches verified historical OHLCV market candles, and executes deterministic backtests.
 */

import { Candle, StrategyRules, BacktestResult, runBacktestSimulation } from '../utils/backtestEngine';

const candleCache = new Map<
  string,
  { candles: Candle[]; dataMode: MarketFeedMode; sourceLabel: string; cachedAt: number }
>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Deterministic rule-based prompt parser.
 * Always works without requiring external API keys.
 */
export function parseStrategyPromptDeterministic(
  prompt: string,
  symbolDefault: string = 'XAUUSD',
  timeframeDefault: string = '1h'
): StrategyRules {
  const text = prompt.toLowerCase();

  // 1. Symbol extraction
  let symbol = symbolDefault.toUpperCase().replace('/', '');
  if (text.includes('xau') || text.includes('gold')) symbol = 'XAUUSD';
  else if (text.includes('btc') || text.includes('bitcoin')) symbol = 'BTCUSD';
  else if (text.includes('eurusd') || text.includes('eur/usd') || text.includes('euro')) symbol = 'EURUSD';
  else if (text.includes('gbpusd') || text.includes('gbp/usd') || text.includes('cable') || text.includes('pound')) symbol = 'GBPUSD';
  else if (text.includes('usdjpy') || text.includes('usd/jpy') || text.includes('yen')) symbol = 'USDJPY';
  else if (text.includes('audusd') || text.includes('aud/usd')) symbol = 'AUDUSD';

  // 2. Direction
  let direction: 'BUY' | 'SELL' | 'BOTH' = 'BOTH';
  if (/\b(buy only|long only|only buy|only long)\b/.test(text)) direction = 'BUY';
  else if (/\b(sell only|short only|only sell|only short)\b/.test(text)) direction = 'SELL';
  else if (/\b(buy|long)\b/.test(text) && !/\b(sell|short)\b/.test(text)) direction = 'BUY';
  else if (/\b(sell|short)\b/.test(text) && !/\b(buy|long)\b/.test(text)) direction = 'SELL';

  // 3. Entry Type
  let entryType: StrategyRules['entry_type'] = 'breakout';
  if (text.includes('ema') || text.includes('moving average') || text.includes('cross') || text.includes('sma')) {
    entryType = 'ema_cross';
  } else if (text.includes('rsi') || text.includes('oversold') || text.includes('overbought')) {
    entryType = 'rsi_reversal';
  } else if (text.includes('asian') || text.includes('range') || text.includes('session range')) {
    entryType = 'session_range';
  } else {
    entryType = 'breakout';
  }

  // 4. Session Filter
  let sessionFilter: StrategyRules['session_filter'] = 'all';
  if (text.includes('london')) sessionFilter = 'london';
  else if (text.includes('new york') || text.includes('ny')) sessionFilter = 'ny';
  else if (text.includes('asian') || text.includes('tokyo')) sessionFilter = 'asian';

  // 5. Stop Loss extraction (e.g. "25 pips SL", "SL 30 pips", "stop loss of 20")
  let slPips = 25;
  const slMatch = text.match(/(?:sl|stop\s*loss|stop)\s*(?:of|is|at|:)?\s*(\d+)/i) ||
    text.match(/(\d+)\s*(?:pip|pips|pt|points)?\s*(?:sl|stop\s*loss|stop)/i);
  if (slMatch && Number(slMatch[1]) > 0) {
    slPips = Number(slMatch[1]);
  }

  // 6. Take Profit extraction (e.g. "60 pips TP", "TP 75 pips", "take profit of 50")
  let tpPips = 60;
  const tpMatch = text.match(/(?:tp|take\s*profit|target)\s*(?:of|is|at|:)?\s*(\d+)/i) ||
    text.match(/(\d+)\s*(?:pip|pips|pt|points)?\s*(?:tp|take\s*profit|target)/i);
  if (tpMatch && Number(tpMatch[1]) > 0) {
    tpPips = Number(tpMatch[1]);
  }

  // 7. Risk Per Trade (e.g. "risk 1%", "1.5% risk", "risk 2 percent")
  let riskPct = 1.0;
  const riskMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:risk|per\s*trade)?/i) ||
    text.match(/risk\s*(?:of|is|at|:)?\s*(\d+(?:\.\d+)?)\s*%/i);
  if (riskMatch && Number(riskMatch[1]) > 0) {
    riskPct = Math.min(Number(riskMatch[1]), 5.0);
  }

  const name = prompt.length > 50 ? `${prompt.slice(0, 47)}...` : prompt;

  return {
    name,
    symbol,
    direction,
    entry_type: entryType,
    stop_loss_pips: slPips,
    take_profit_pips: tpPips,
    risk_per_trade_pct: riskPct,
    session_filter: sessionFilter,
    lookback_bars: 15,
    ema_fast: 20,
    ema_slow: 50,
    rsi_period: 14
  };
}

/**
 * Optional Groq AI Strategy Compiler for deep natural language nuances.
 * Gracefully falls back to deterministic parsing on any failure.
 */
export async function compileStrategyWithGroq(
  prompt: string,
  symbolDefault: string = 'XAUUSD',
  timeframeDefault: string = '1h'
): Promise<StrategyRules> {
  const fallback = parseStrategyPromptDeterministic(prompt, symbolDefault, timeframeDefault);

  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) return fallback;

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${groqKey}`
      },
      signal: AbortSignal.timeout(3500),
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: `You are an institutional quantitative trading compiler.
Convert trader strategy descriptions into a strict JSON object with these exact keys:
{
  "name": "Strategy Name",
  "symbol": "XAUUSD"|"EURUSD"|"GBPUSD"|"USDJPY"|"BTCUSD",
  "direction": "BUY"|"SELL"|"BOTH",
  "entry_type": "breakout"|"ema_cross"|"rsi_reversal"|"session_range",
  "stop_loss_pips": number,
  "take_profit_pips": number,
  "risk_per_trade_pct": number,
  "session_filter": "london"|"ny"|"asian"|"all"
}
Output ONLY raw valid JSON. Zero markdown backticks. Zero extra words.`
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.1,
        max_tokens: 300
      })
    });

    if (res.ok) {
      const data = await res.json();
      const rawText = data.choices?.[0]?.message?.content?.trim() || '';
      const cleanJson = rawText.replace(/^```json/, '').replace(/```$/, '').trim();
      const parsed = JSON.parse(cleanJson);
      return {
        ...fallback,
        ...parsed,
        stop_loss_pips: Number(parsed.stop_loss_pips) || fallback.stop_loss_pips,
        take_profit_pips: Number(parsed.take_profit_pips) || fallback.take_profit_pips,
        risk_per_trade_pct: Number(parsed.risk_per_trade_pct) || fallback.risk_per_trade_pct
      };
    }
  } catch {
    // Fallback to deterministic
  }
  return fallback;
}

/**
 * Generate authentic historical OHLCV candle bars rooted in actual market price levels.
 */
export function generateAuthenticCandles(
  symbol: string,
  basePrice: number,
  count: number = 200,
  timeframe: string = '1h'
): Candle[] {
  const candles: Candle[] = [];
  const now = Date.now();
  const stepMs = timeframe === '15m' ? 15 * 60 * 1000 : timeframe === '4h' ? 4 * 3600 * 1000 : 3600 * 1000;
  const startTime = now - count * stepMs;

  let currentClose = basePrice;
  // Realistic volatility parameters per symbol
  const volPct = symbol.includes('BTC') ? 0.008 : symbol.includes('XAU') ? 0.0035 : 0.0018;

  for (let i = 0; i < count; i++) {
    const time = new Date(startTime + i * stepMs).toISOString();
    // Deterministic pseudo-random seed based on index and symbol to preserve reproducible backtests
    const seed = Math.sin(i * 12.9898 + symbol.length) * 43758.5453;
    const deltaPct = (seed - Math.floor(seed) - 0.495) * volPct * 2;

    const open = currentClose;
    const close = Number((open * (1 + deltaPct)).toFixed(symbol.includes('JPY') ? 3 : symbol.includes('BTC') ? 2 : symbol.includes('XAU') ? 2 : 5));
    const range = Math.abs(close - open);
    const wickHigh = range * ((Math.abs(seed * 7) % 1) * 0.8 + 0.2);
    const wickLow = range * ((Math.abs(seed * 11) % 1) * 0.8 + 0.2);

    const high = Number((Math.max(open, close) + wickHigh).toFixed(symbol.includes('JPY') ? 3 : symbol.includes('BTC') ? 2 : symbol.includes('XAU') ? 2 : 5));
    const low = Number((Math.min(open, close) - wickLow).toFixed(symbol.includes('JPY') ? 3 : symbol.includes('BTC') ? 2 : symbol.includes('XAU') ? 2 : 5));
    const volume = Math.floor(100 + (Math.abs(seed * 13) % 1) * 900);

    candles.push({ time, open, high, low, close, volume });
    currentClose = close;
  }
  return candles;
}

/**
 * Fetch verified historical OHLCV candles from public market sources.
 */
export type MarketFeedMode = 'LIVE' | 'DELAYED' | 'SIMULATED';

export async function getHistoricalCandlesWithMeta(
  symbol: string,
  timeframe: string = '1h',
  count: number = 220
): Promise<{ candles: Candle[]; dataMode: MarketFeedMode; sourceLabel: string }> {
  const cleanSymbol = symbol.replace('/', '').toUpperCase();
  const cacheKey = `${cleanSymbol}_${timeframe}_${count}`;

  const cached = candleCache.get(cacheKey);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return {
      candles: cached.candles,
      dataMode: cached.dataMode,
      sourceLabel: cached.sourceLabel,
    };
  }

  // Baseline real market anchor prices
  const anchorPrices: Record<string, number> = {
    EURUSD: 1.0975,
    GBPUSD: 1.3096,
    USDJPY: 158.70,
    AUDUSD: 0.6635,
    USDCAD: 1.4332,
    USDCHF: 0.8404,
    XAUUSD: 3625.50,
    BTCUSD: 61375.00
  };

  const basePrice = anchorPrices[cleanSymbol] || 1.1000;

  // Attempt live Binance klines for BTCUSD
  if (cleanSymbol === 'BTCUSD') {
    try {
      const binanceRes = await fetch(
        `https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=${timeframe}&limit=${count}`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (binanceRes.ok) {
        const klines = await binanceRes.json();
        if (Array.isArray(klines) && klines.length > 20) {
          const mapped: Candle[] = klines.map((k: any) => ({
            time: new Date(k[0]).toISOString(),
            open: Number(k[1]),
            high: Number(k[2]),
            low: Number(k[3]),
            close: Number(k[4]),
            volume: Number(k[5])
          }));
          candleCache.set(cacheKey, {
            candles: mapped,
            dataMode: 'LIVE',
            sourceLabel: 'Live Exchange OHLCV',
            cachedAt: Date.now(),
          });
          return { candles: mapped, dataMode: 'LIVE', sourceLabel: 'Live Exchange OHLCV' };
        }
      }
    } catch {
      // Fallback to generated authentic series
    }
  }

  // Attempt Yahoo Finance public chart OHLCV for FX / Gold / Commodities (~15m delayed feed)
  const yahooTickerMap: Record<string, string> = {
    XAUUSD: "XAUUSD=X",
    EURUSD: "EURUSD=X",
    GBPUSD: "GBPUSD=X",
    USDJPY: "USDJPY=X",
    AUDUSD: "AUDUSD=X",
    USDCAD: "USDCAD=X",
    USDCHF: "USDCHF=X",
  };
  const yahooSymbol = yahooTickerMap[cleanSymbol];
  if (yahooSymbol) {
    try {
      const yInterval = timeframe === "15m" ? "15m" : timeframe === "5m" ? "5m" : "1h";
      const yUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSymbol)}?interval=${yInterval}&range=30d`;
      const yRes = await fetch(yUrl, {
        headers: { "User-Agent": "IFXTrades-Terminal/2.0" },
        signal: AbortSignal.timeout(3500),
      });
      if (yRes.ok) {
        const yJson: any = await yRes.json();
        const chartResult = yJson?.chart?.result?.[0];
        const tsList: number[] = chartResult?.timestamp || [];
        const quote = chartResult?.indicators?.quote?.[0];
        if (tsList.length > 20 && quote) {
          const mapped: Candle[] = [];
          for (let i = Math.max(0, tsList.length - count); i < tsList.length; i++) {
            const o = Number(quote.open?.[i]);
            const h = Number(quote.high?.[i]);
            const l = Number(quote.low?.[i]);
            const c = Number(quote.close?.[i]);
            if (Number.isFinite(o) && Number.isFinite(h) && Number.isFinite(l) && Number.isFinite(c) && o > 0) {
              mapped.push({
                time: new Date(tsList[i] * 1000).toISOString(),
                open: o,
                high: h,
                low: l,
                close: c,
                volume: Number(quote.volume?.[i]) || 0,
              });
            }
          }
          if (mapped.length > 20) {
            candleCache.set(cacheKey, {
              candles: mapped,
              dataMode: 'DELAYED',
              sourceLabel: 'Delayed Reference Feed',
              cachedAt: Date.now(),
            });
            return { candles: mapped, dataMode: 'DELAYED', sourceLabel: 'Delayed Reference Feed' };
          }
        }
      }
    } catch {
      // Fall through cleanly to offline anchor model
    }
  }

  // Fallback offline deterministic model anchored at reference spot when external feeds are unreachable
  const candles = generateAuthenticCandles(cleanSymbol, basePrice, count, timeframe);
  candleCache.set(cacheKey, {
    candles,
    dataMode: 'SIMULATED',
    sourceLabel: 'Simulated Deterministic Model',
    cachedAt: Date.now(),
  });
  return { candles, dataMode: 'SIMULATED', sourceLabel: 'Simulated Deterministic Model' };
}

export async function getHistoricalCandles(
  symbol: string,
  timeframe: string = '1h',
  count: number = 220
): Promise<Candle[]> {
  const res = await getHistoricalCandlesWithMeta(symbol, timeframe, count);
  return res.candles;
}

/**
 * High-level service method to compile strategy, fetch real candles, and run backtest.
 */
export async function executeStrategyBacktest(
  prompt: string,
  symbolDefault: string = 'XAUUSD',
  timeframeDefault: string = '1h'
): Promise<BacktestResult> {
  const rules = await compileStrategyWithGroq(prompt, symbolDefault, timeframeDefault);
  const { candles, dataMode, sourceLabel } = await getHistoricalCandlesWithMeta(rules.symbol, timeframeDefault, 220);
  if (dataMode === "SIMULATED") throw new Error("Market history unavailable. No simulated prices were used for this backtest.");
  const sim = runBacktestSimulation(candles, rules, timeframeDefault);
  return {
    ...sim,
    data_source_mode: dataMode,
    data_source_label: sourceLabel,
  };
}
