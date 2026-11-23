import { describe, it, expect } from 'vitest';
import {
  getPipMultiplier,
  classifySessionWindow,
  evaluateTiltRisk,
  computeQuantForensics,
  optimizeStopLossThresholds,
  type TradeForensicInput
} from '../quant-forensics';

describe('IFX Quant Forensics Unit Tests', () => {
  describe('getPipMultiplier', () => {
    it('returns 10000 for standard FX pairs', () => {
      expect(getPipMultiplier('EURUSD').toNumber()).toBe(10000);
      expect(getPipMultiplier('GBPUSD').toNumber()).toBe(10000);
    });

    it('returns 100 for JPY pairs', () => {
      expect(getPipMultiplier('USDJPY').toNumber()).toBe(100);
      expect(getPipMultiplier('EURJPY').toNumber()).toBe(100);
    });

    it('returns 10 for Gold (XAUUSD)', () => {
      expect(getPipMultiplier('XAUUSD').toNumber()).toBe(10);
      expect(getPipMultiplier('GOLD').toNumber()).toBe(10);
    });

    it('returns 1 for Crypto and Indices', () => {
      expect(getPipMultiplier('BTCUSD').toNumber()).toBe(1);
      expect(getPipMultiplier('US30').toNumber()).toBe(1);
    });
  });

  describe('classifySessionWindow (UTC Killzones)', () => {
    it('classifies Asian Range (00:00 - 07:00 UTC)', () => {
      expect(classifySessionWindow('2026-11-23T03:30:00Z')).toBe('ASIA_RANGE');
    });

    it('classifies London Open (07:00 - 12:00 UTC)', () => {
      expect(classifySessionWindow('2026-11-23T08:15:00Z')).toBe('LONDON_OPEN');
    });

    it('classifies London/NY Overlap (12:00 - 17:00 UTC)', () => {
      expect(classifySessionWindow('2026-11-23T14:30:00Z')).toBe('NY_OVERLAP');
    });

    it('classifies London Close (17:00 - 21:00 UTC)', () => {
      expect(classifySessionWindow('2026-11-23T18:00:00Z')).toBe('LONDON_CLOSE');
    });

    it('classifies Off Session Roll (21:00 - 24:00 UTC)', () => {
      expect(classifySessionWindow('2026-11-23T22:30:00Z')).toBe('OFF_SESSION');
    });
  });

  describe('evaluateTiltRisk', () => {
    it('detects missing Stop Loss violation (+40 tilt)', () => {
      const current: TradeForensicInput = {
        symbol: 'EURUSD',
        direction: 'BUY',
        lots: 1.0,
        open_time: '2026-11-23T10:00:00Z',
        close_time: '2026-11-23T11:00:00Z',
        open_price: 1.0850,
        close_price: 1.0870,
        stop_loss: null,
        take_profit: 1.0900,
        pnl: 200
      };

      const result = evaluateTiltRisk(current);
      expect(result.flags.no_sl_violation).toBe(true);
      expect(result.tilt_score).toBeGreaterThanOrEqual(40);
    });

    it('detects revenge sizing escalation (>1.5x lot sizing post-loss)', () => {
      const prevLoss: TradeForensicInput = {
        symbol: 'EURUSD',
        direction: 'BUY',
        lots: 1.0,
        open_time: '2026-11-23T10:00:00Z',
        close_time: '2026-11-23T10:30:00Z',
        open_price: 1.0850,
        close_price: 1.0820,
        stop_loss: 1.0820,
        pnl: -300
      };

      const revengeTrade: TradeForensicInput = {
        symbol: 'EURUSD',
        direction: 'SELL',
        lots: 2.0, // 2x lot size
        open_time: '2026-11-23T10:31:00Z', // 60s later
        close_time: '2026-11-23T11:00:00Z',
        open_price: 1.0820,
        close_price: 1.0800,
        stop_loss: 1.0840,
        pnl: 400
      };

      const result = evaluateTiltRisk(revengeTrade, prevLoss);
      expect(result.flags.revenge_sizing).toBe(true);
      expect(result.flags.frenzy_reentry).toBe(true);
      expect(result.tilt_score).toBeGreaterThanOrEqual(60);
    });
  });

  describe('computeQuantForensics & Excursions', () => {
    it('computes exact pips, MAE, MFE, and capture efficiency', () => {
      const trade: TradeForensicInput = {
        symbol: 'EURUSD',
        direction: 'BUY',
        lots: 1.0,
        open_time: '2026-11-23T13:00:00Z',
        close_time: '2026-11-23T15:00:00Z',
        open_price: 1.0800,
        close_price: 1.0850, // +50 pips realized
        high_during_trade: 1.0880, // MFE: 80 pips
        low_during_trade: 1.0780, // MAE: 20 pips
        stop_loss: 1.0760,
        take_profit: 1.0900,
        pnl: 500
      };

      const forensics = computeQuantForensics(trade);
      expect(forensics.pips).toBe(50);
      expect(forensics.mae_pips).toBe(20);
      expect(forensics.mfe_pips).toBe(80);
      // Capture ratio: 50 / 80 = 0.625
      expect(forensics.capture_efficiency_ratio).toBeCloseTo(0.625, 2);
      expect(forensics.session_window).toBe('NY_OVERLAP');
    });
  });

  describe('optimizeStopLossThresholds', () => {
    it('evaluates historical trades and identifies optimal SL threshold', () => {
      const trades = [
        {
          pnl: 400,
          pips: 40,
          mae_pips: 15,
          mfe_pips: 60
        },
        {
          pnl: -500,
          pips: -50,
          mae_pips: 60,
          mfe_pips: 10
        },
        {
          pnl: 250,
          pips: 25,
          mae_pips: 12,
          mfe_pips: 45
        }
      ];

      const optimal = optimizeStopLossThresholds(trades);
      expect(optimal).toBeDefined();
      expect(optimal.recommended_sl_pips).toBeGreaterThanOrEqual(10);
      expect(optimal.recommended_tp_pips).toBeGreaterThanOrEqual(15);
      expect(optimal.scenarios.length).toBeGreaterThan(0);
    });
  });
});
