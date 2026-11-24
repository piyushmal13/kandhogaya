/**
 * iFXTrades OS — Website Adapter Unit Tests
 * Location: /ifx-os/website/__tests__/websiteAdapter.test.ts
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { WebsiteAdapter } from '../adapters/websiteAdapter';
import { InMemoryEventRepository } from '../../engine/repository/inMemoryRepository';
import { IfxEvent } from '../../contracts/events';
import { IfxEditorialContent, IfxContentVariantRecord } from '../../contracts/editorial';

describe('WebsiteAdapter (Phase 7 Compliant)', () => {
  let adapter: WebsiteAdapter;
  let repo: InMemoryEventRepository;

  beforeEach(() => {
    repo = new InMemoryEventRepository();
    adapter = new WebsiteAdapter({ repository: repo });
  });

  it('calculates deterministic driver scores weighting impact 60% and freshness 40%', () => {
    const recentIso = new Date().toISOString();
    const olderIso = new Date(Date.now() - 3600000 * 24).toISOString(); // 24 hours old

    const recentScore = adapter.calculateDriverScore(90, recentIso);
    const olderScore = adapter.calculateDriverScore(90, olderIso);

    expect(recentScore).toBeGreaterThan(olderScore);
    // Recent score with 0 age: (90 * 0.6) + (100 * 0.4) = 54 + 40 = 94.00
    expect(recentScore).toBeCloseTo(94.0, 0);
  });

  it('returns an honest empty calendar and intelligence model when no verified records exist', async () => {
    const home = await adapter.getHomepageIntelligence();

    expect(home).toBeDefined();
    expect(home.top_driver).toBeNull();
    expect(home.live_pulse).toHaveLength(0);
    expect(home.upcoming_releases).toHaveLength(0);
    expect(home.market_snapshot.length).toBeGreaterThan(0);
    expect(typeof home.as_of).toBe('string');
  });

  it('publishes only persisted calendar releases with source provenance', async () => {
    await repo.upsertEconomicEvent({
      id: 'calendar-test-1',
      event_name: 'Test CPI Release',
      country: 'US',
      currency: 'USD',
      scheduled_time: '2026-12-10T13:30:00.000Z',
      actual: undefined,
      forecast: 2.4,
      previous: 2.5,
      revised_previous: undefined,
      unit: '%',
      impact: 'high',
      source: 'U.S. Bureau of Labor Statistics',
      source_url: 'https://www.bls.gov/',
      status: 'scheduled',
      is_released: false,
      created_at: new Date().toISOString()
    });

    const home = await adapter.getHomepageIntelligence();
    expect(home.upcoming_releases).toHaveLength(1);
    expect(home.upcoming_releases[0].event_name).toBe('Test CPI Release');
    expect(home.upcoming_releases[0].source).toBe('U.S. Bureau of Labor Statistics');
    expect(home.upcoming_releases[0].forecast).toBe(2.4);
  });

  it('strictly excludes DRAFT or REJECTED editorial variants from public consumption', async () => {
    const event: IfxEvent = {
      id: 'e1111111-1111-1111-1111-111111111111',
      event_key: 'US:TEST:DRAFT_EVENT:2026',
      headline: 'Confidential Internal Draft Article',
      summary: 'Summary of unapproved research.',
      category: 'central_bank',
      country: 'US',
      currency: 'USD',
      event_type: 'interest_rate_decision',
      currencies: ['USD'],
      assets: ['USD'],
      instruments: ['EURUSD'],
      published_at: new Date().toISOString(),
      detected_at: new Date().toISOString(),
      facts: [],
      impact_score: 8.5,
      confidence_score: 1.0,
      content_status: 'ready',
      processing_status: 'verified',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    await repo.createEvent(event);

    const draftEditorial: any = {
      id: 'd1111111-1111-1111-1111-111111111111',
      editorial_id: 'd1111111-1111-1111-1111-111111111111',
      event_id: event.id,
      event_key: event.event_key,
      research_id: 'r1111111-1111-1111-1111-111111111111',
      editorial_key: 'ED:TEST:DRAFT:2026',
      headline: 'Unapproved Internal Research Note',
      subheadline: 'Draft subheadline',
      summary: 'Draft summary content.',
      why_it_matters: 'Why it matters.',
      key_facts: [{ id: 'f1', text: 'Fact 1', type: 'FACT', evidence_refs: [] }],
      market_context: ['Context'],
      analyst_takeaways: ['Takeaway'],
      scenarios: [
        {
          scenario_id: 's1',
          condition: 'If condition',
          expected_direction: 'BULLISH',
          affected_assets: ['USD'],
          affected_instruments: [],
          rationale: 'Rationale',
          confidence: 'HIGH',
          invalidation_condition: 'Invalidate'
        }
      ],
      risk_notes: [],
      uncertainties: [],
      source_references: [
        { source_id: 'src1', source_name: 'Federal Reserve', url: 'https://www.federalreserve.gov', title: 'Fed Release', tier: 1 }
      ],
      disclaimer: 'Educational research only.',
      content_type: 'MARKET_ANALYSIS',
      priority: 'NORMAL',
      language: 'en-IN',
      editorial_status: 'DRAFT', // Unapproved draft
      quality_status: 'PASS',
      input_hash: 'hash-draft',
      schema_version: 'v1.0.0',
      prompt_version: 'v1.0.0',
      policy_version: 'v1.0.0',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    draftEditorial.editorial = { ...draftEditorial };
    await repo.saveEditorial(draftEditorial as IfxEditorialContent);

    const draftVariant: any = {
      id: 'v1111111-1111-1111-1111-111111111111',
      variant_id: 'v1111111-1111-1111-1111-111111111111',
      editorial_id: draftEditorial.editorial_id,
      editorial_key: draftEditorial.editorial_key,
      variant_key: 'VAR:TEST:DRAFT:WEBSITE',
      channel: 'WEBSITE',
      headline: draftEditorial.headline,
      body: 'Draft body text',
      seo_metadata: {
        slug_candidate: 'draft-unapproved-slug',
        seo_title: 'Draft Title',
        meta_description: 'Draft Description',
        canonical_topic: 'draft',
        entity_tags: ['draft']
      },
      key_facts: draftEditorial.key_facts,
      scenarios: draftEditorial.scenarios,
      sources: draftEditorial.source_references,
      disclaimer: draftEditorial.disclaimer,
      character_count: 50,
      word_count: 10,
      status: 'DRAFT',
      variant_status: 'DRAFT',
      quality_status: 'PASS'
    };
    draftVariant.variant = { ...draftVariant };
    await repo.saveVariant(draftVariant as IfxContentVariantRecord);

    // Attempt to query via slug
    const article = await adapter.getResearchArticleBySlug('draft-unapproved-slug');
    expect(article).toBeNull();
  });

  it('successfully serves APPROVED or PUBLISHED editorial content', async () => {
    const event: IfxEvent = {
      id: 'e2222222-2222-2222-2222-222222222222',
      event_key: 'US:TEST:APPROVED_EVENT:2026',
      headline: 'Approved Canonical Research Release',
      summary: 'Summary of approved research.',
      category: 'central_bank',
      country: 'US',
      currency: 'USD',
      event_type: 'interest_rate_decision',
      currencies: ['USD'],
      assets: ['USD'],
      instruments: ['EURUSD'],
      published_at: new Date().toISOString(),
      detected_at: new Date().toISOString(),
      facts: [],
      impact_score: 8.5,
      confidence_score: 1.0,
      content_status: 'ready',
      processing_status: 'verified',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    await repo.createEvent(event);

    const approvedEditorial: any = {
      id: 'd2222222-2222-2222-2222-222222222222',
      editorial_id: 'd2222222-2222-2222-2222-222222222222',
      event_id: event.id,
      event_key: event.event_key,
      research_id: 'r2222222-2222-2222-2222-222222222222',
      editorial_key: 'ED:TEST:APPROVED:2026',
      headline: 'FOMC Policy Shift: Quantitative Liquidity Implications',
      subheadline: 'Subheadline for approved story',
      summary: 'Detailed summary of validated monetary policy implications.',
      why_it_matters: 'Why it matters description.',
      key_facts: [{ id: 'f1', text: 'Benchmark rates held at 5.25%-5.50%', type: 'FACT', evidence_refs: [] }],
      market_context: ['Context'],
      analyst_takeaways: ['Yield curve steepening underway.'],
      scenarios: [
        {
          scenario_id: 's1',
          condition: 'If labor data weakens beyond expected thresholds',
          expected_direction: 'BEARISH',
          affected_assets: ['USD'],
          affected_instruments: [],
          rationale: 'Treasury yields will price earlier rate cuts.',
          confidence: 'HIGH',
          invalidation_condition: 'Labor prints above consensus 200k.'
        }
      ],
      risk_notes: [],
      uncertainties: [],
      source_references: [
        { source_id: 'src1', source_name: 'Federal Reserve', url: 'https://www.federalreserve.gov', title: 'Fed Statement', tier: 1 }
      ],
      disclaimer: 'Educational research only. Not financial advice.',
      content_type: 'MARKET_ANALYSIS',
      priority: 'HIGH',
      language: 'en-IN',
      editorial_status: 'APPROVED', // APPROVED!
      quality_status: 'PASS',
      input_hash: 'hash-approved',
      schema_version: 'v1.0.0',
      prompt_version: 'v1.0.0',
      policy_version: 'v1.0.0',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    approvedEditorial.editorial = { ...approvedEditorial };
    await repo.saveEditorial(approvedEditorial as IfxEditorialContent);

    const approvedVariant: any = {
      id: 'v2222222-2222-2222-2222-222222222222',
      variant_id: 'v2222222-2222-2222-2222-222222222222',
      editorial_id: approvedEditorial.editorial_id,
      editorial_key: approvedEditorial.editorial_key,
      variant_key: 'VAR:TEST:APPROVED:WEBSITE',
      channel: 'WEBSITE',
      headline: approvedEditorial.headline,
      body: 'Body text of approved research.',
      seo_metadata: {
        slug_candidate: 'fomc-policy-shift-quantitative-implications',
        seo_title: 'FOMC Policy Shift',
        meta_description: 'Detailed analysis of FOMC policy statement',
        canonical_topic: 'monetary_policy',
        entity_tags: ['fomc', 'usd']
      },
      key_facts: approvedEditorial.key_facts,
      scenarios: approvedEditorial.scenarios,
      sources: approvedEditorial.source_references,
      disclaimer: approvedEditorial.disclaimer,
      character_count: 500,
      word_count: 85,
      status: 'APPROVED',
      variant_status: 'APPROVED',
      quality_status: 'PASS'
    };
    approvedVariant.variant = { ...approvedVariant };
    await repo.saveVariant(approvedVariant as IfxContentVariantRecord);

    // Query via slug
    const article = await adapter.getResearchArticleBySlug('fomc-policy-shift-quantitative-implications');
    expect(article).not.toBeNull();
    expect(article?.headline).toBe('FOMC Policy Shift: Quantitative Liquidity Implications');
    expect(article?.scenarios[0].expected_direction).toBe('BEARISH');
    expect(article?.source_references[0].source_name).toBe('Federal Reserve');
  });
});
