/**
 * iFXTrades OS — Event Key Stability & Collision Resistance Test Suite
 * Location: /ifx-os/engine/__tests__/eventKey.test.ts
 */

import { describe, it, expect } from 'vitest';
import {
  deterministicEventKeyGenerator,
  extractDateBucket,
  normalizeTextForSlug,
  normalizeUrlForKey
} from '../resolve/eventKey';

describe('iFXTrades OS — Deterministic Event Key Generator', () => {
  it('Priority 1: Generates stable event key from trusted source and external ID', () => {
    const item = {
      source_id: 'SRC-T1-FED-PRESS',
      external_id: 'FOMC-20260916-STMT',
      canonical_url: 'https://www.federalreserve.gov/newsevents/pressreleases/monetary20260916a.htm',
      headline: 'Federal Reserve Holds Rates at 5.50%',
      published_at: '2026-09-16T18:00:00Z'
    };

    const res1 = deterministicEventKeyGenerator.generateEventKey(item);
    const res2 = deterministicEventKeyGenerator.generateEventKey(item);

    expect(res1.strategy).toBe('source_external_id');
    expect(res1.event_key).toBe(res2.event_key);
    expect(res1.event_key).toMatch(/^evt_src_t1_fed_press_[a-f0-9]{16}$/);
  });

  it('Priority 2: Generates stable event key from canonical URL when external ID is missing', () => {
    const item = {
      canonical_url: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp20260910.en.html?utm_source=rss',
      headline: 'ECB Cuts Rates by 25bps',
      published_at: '2026-09-10T12:15:00Z'
    };

    const res = deterministicEventKeyGenerator.generateEventKey(item);
    expect(res.strategy).toBe('canonical_url');
    expect(res.event_key).toMatch(/^evt_url_[a-f0-9]{20}$/);

    // Re-running with trailing slash or query params produces identical key
    const itemWithQueryParams = {
      ...item,
      canonical_url: 'https://www.ecb.europa.eu/press/pr/date/2026/html/ecb.mp20260910.en.html/'
    };
    const resClean = deterministicEventKeyGenerator.generateEventKey(itemWithQueryParams);
    expect(res.event_key).toBe(resClean.event_key);
  });

  it('Priority 3: Generates headline + date bucket slug when URL and external ID are absent', () => {
    const item = {
      headline: 'Bank of England Holds Bank Rate at 5.00 Percent',
      published_at: '2026-09-19T11:00:00Z',
      event_type: 'interest_rate',
      country: 'GB'
    };

    const res = deterministicEventKeyGenerator.generateEventKey(item);
    expect(res.strategy).toBe('headline_date_bucket');
    expect(res.event_key).toContain('2026_09_19');
    expect(res.event_key).toContain('bank_of_england_holds');
  });

  it('guarantees 100% deterministic repeatability (no time drift or randomness)', () => {
    const item = {
      headline: 'US CPI rises 0.2% MoM in August',
      published_at: '2026-09-11T12:30:00Z',
      canonical_url: 'https://www.bls.gov/news.release/cpi.nr0.htm'
    };

    const baseline = deterministicEventKeyGenerator.generateEventKey(item).event_key;

    // Run 50 times in a loop
    for (let i = 0; i < 50; i++) {
      const run = deterministicEventKeyGenerator.generateEventKey(item).event_key;
      expect(run).toBe(baseline);
    }
  });

  it('demonstrates collision resistance between different events on the same day', () => {
    const eventA = {
      headline: 'Federal Reserve Holds Interest Rates at 5.50%',
      published_at: '2026-09-16T18:00:00Z',
      canonical_url: 'https://federalreserve.gov/a'
    };

    const eventB = {
      headline: 'Federal Reserve Signals Future Rate Cut Trajectory in Economic Projections',
      published_at: '2026-09-16T18:00:00Z',
      canonical_url: 'https://federalreserve.gov/b'
    };

    const keyA = deterministicEventKeyGenerator.generateEventKey(eventA).event_key;
    const keyB = deterministicEventKeyGenerator.generateEventKey(eventB).event_key;

    expect(keyA).not.toBe(keyB);
  });
});
