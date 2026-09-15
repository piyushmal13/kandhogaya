/**
 * iFXTrades OS — Editorial Quality Gate & Adversarial Suite
 * Location: /ifx-os/engine/editorial/__tests__/editorialQualityGate.test.ts
 */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { EditorialQualityGate } from '../qualityGate';
import { generateAllChannelVariants } from '../variantGenerator';
import { CanonicalEditorialObject, ChannelVariant } from '../../../contracts/editorial';

const FIXTURES_DIR = join(__dirname, '../../../test-fixtures/adversarial/editorial');

function loadFixture(filename: string): any {
  const content = readFileSync(join(FIXTURES_DIR, filename), 'utf-8');
  return JSON.parse(content);
}

describe('Editorial Quality Gate Evaluator', () => {
  it('passes cleanly for a compliant canonical object and generated variants', () => {
    const fixture = loadFixture('adversarial-editorial-numeric-drift.json');
    const canonical: CanonicalEditorialObject = fixture.canonical;
    const variants: ChannelVariant[] = generateAllChannelVariants(canonical);

    const report = EditorialQualityGate.evaluate(canonical, variants);
    expect(report.status).toBe('PASS');
    expect(report.canonical_valid).toBe(true);
    expect(report.errors.length).toBe(0);
  });

  it('fails when adversarial numeric drift occurs in a variant', () => {
    const fixture = loadFixture('adversarial-editorial-numeric-drift.json');
    const canonical: CanonicalEditorialObject = fixture.canonical;
    const variants: ChannelVariant[] = [fixture.tampered_variant];

    const report = EditorialQualityGate.evaluate(canonical, variants);
    expect(report.status).toBe('FAIL');
    expect(report.errors.some(e => e.includes('Numeric mismatch in TELEGRAM fact [fact-cpi-1]'))).toBe(true);
  });

  it('fails when adversarial orphan sources are introduced into a variant', () => {
    const fixture = loadFixture('adversarial-editorial-orphan-source.json');
    const canonical: CanonicalEditorialObject = fixture.canonical;
    const variants: ChannelVariant[] = [fixture.tampered_variant];

    const report = EditorialQualityGate.evaluate(canonical, variants);
    expect(report.status).toBe('FAIL');
    expect(report.errors.some(e => e.includes('cites orphan source_id') || e.includes('unverified URL') || e.includes('not grounded'))).toBe(true);
  });

  it('fails when adversarial clickbait or prohibited headlines are evaluated', () => {
    const fixture = loadFixture('adversarial-editorial-clickbait-headline.json');
    const baseFixture = loadFixture('adversarial-editorial-numeric-drift.json');
    const canonical: CanonicalEditorialObject = { ...baseFixture.canonical };

    for (const badHeadline of fixture.bad_headlines) {
      canonical.headline = badHeadline;
      const variants = generateAllChannelVariants(canonical);
      const report = EditorialQualityGate.evaluate(canonical, variants);
      expect(report.status).toBe('FAIL');
    }
  });

  it('fails when scenarios violate conditionality or make certainty claims', () => {
    const fixture = loadFixture('adversarial-editorial-certainty-scenario.json');
    const baseFixture = loadFixture('adversarial-editorial-numeric-drift.json');
    const canonical: CanonicalEditorialObject = {
      ...baseFixture.canonical,
      scenarios: fixture.bad_scenarios
    };

    const variants = generateAllChannelVariants(canonical);
    const report = EditorialQualityGate.evaluate(canonical, variants);
    expect(report.status).toBe('FAIL');
    expect(report.errors.some(e => e.includes('prohibited') || e.includes('invalidation_condition'))).toBe(true);
  });
});
