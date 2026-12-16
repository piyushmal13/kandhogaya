import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  BRIDGE_ENCRYPTION_UNCONFIGURED_ERROR,
  decryptInvestorPassword,
  encryptInvestorPassword,
  getBridgeEncryptionSecret,
  pairMetaApiDealsToTrades,
} from '../JournalSyncController';

describe('JournalSyncController MT4/MT5 historical pairing & encryption', () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.JOURNAL_ENCRYPTION_KEY;
    delete process.env.JOURNAL_SYNC_SECRET;
    delete process.env.ADMIN_SECRET_KEY;
    delete process.env.JWT_SECRET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('fails closed when no server bridge encryption secret is configured', () => {
    expect(getBridgeEncryptionSecret()).toBe('');
    expect(() => encryptInvestorPassword('MyReadOnlyPass123')).toThrowError(
      BRIDGE_ENCRYPTION_UNCONFIGURED_ERROR
    );
    expect(decryptInvestorPassword('aa:bb:cc')).toBeNull();
  });

  it('encrypts and decrypts investor passwords round-trip when server secret is configured', () => {
    process.env.JOURNAL_ENCRYPTION_KEY = 'unit-test-strong-secret-key';
    const cipherText = encryptInvestorPassword('ReadOnly!987');
    expect(cipherText.split(':').length).toBe(3);
    expect(decryptInvestorPassword(cipherText)).toBe('ReadOnly!987');
  });

  it('pairs DEAL_ENTRY_IN and DEAL_ENTRY_OUT by positionId with distinct open/close prices and direction', () => {
    const deals = [
      {
        id: 'd-balance',
        type: 'DEAL_TYPE_BALANCE',
        profit: 10000,
        volume: 0,
        price: 0,
        time: '2026-12-01T00:00:00.000Z',
      },
      {
        id: 'd-in-buy',
        positionId: 'pos-501',
        entryType: 'DEAL_ENTRY_IN',
        type: 'DEAL_TYPE_BUY',
        symbol: 'XAUUSD',
        volume: 0.25,
        price: 2642.1,
        commission: -1.75,
        swap: 0,
        time: '2026-12-10T08:15:00.000Z',
      },
      {
        id: 'd-out-buy',
        positionId: 'pos-501',
        entryType: 'DEAL_ENTRY_OUT',
        type: 'DEAL_TYPE_SELL',
        symbol: 'XAUUSD',
        volume: 0.25,
        price: 2668.9,
        profit: 670.0,
        commission: -1.75,
        swap: -2.4,
        time: '2026-12-10T14:40:00.000Z',
      },
      {
        id: 'd-in-sell',
        positionId: 'pos-502',
        entryType: 'DEAL_ENTRY_IN',
        type: 'DEAL_TYPE_SELL',
        symbol: 'EURUSD',
        volume: 1.0,
        price: 1.058,
        commission: -3.5,
        swap: 0,
        time: '2026-12-11T10:00:00.000Z',
      },
      {
        id: 'd-out-sell',
        positionId: 'pos-502',
        entryType: 'DEAL_ENTRY_OUT',
        type: 'DEAL_TYPE_BUY',
        symbol: 'EURUSD',
        volume: 1.0,
        price: 1.053,
        profit: 500.0,
        commission: -3.5,
        swap: 1.2,
        time: '2026-12-11T15:00:00.000Z',
      },
    ];

    const paired = pairMetaApiDealsToTrades(deals, { balance: 11160.3, currency: 'USD' });
    expect(paired).toHaveLength(2);

    const gold = paired.find((t) => t.symbol === 'XAUUSD');
    expect(gold).toBeDefined();
    expect(gold?.direction).toBe('BUY');
    expect(gold?.open_price).toBeCloseTo(2642.1, 4);
    expect(gold?.close_price).toBeCloseTo(2668.9, 4);
    expect(gold?.open_time).toBe('2026-12-10T08:15:00.000Z');
    expect(gold?.close_time).toBe('2026-12-10T14:40:00.000Z');
    expect(gold?.commission).toBeCloseTo(-3.5, 2);
    expect(gold?.swap).toBeCloseTo(-2.4, 2);
    expect(gold?.account_currency).toBe('USD');

    const eur = paired.find((t) => t.symbol === 'EURUSD');
    expect(eur).toBeDefined();
    expect(eur?.direction).toBe('SELL');
    expect(eur?.open_price).toBeCloseTo(1.058, 4);
    expect(eur?.close_price).toBeCloseTo(1.053, 4);
  });
});
