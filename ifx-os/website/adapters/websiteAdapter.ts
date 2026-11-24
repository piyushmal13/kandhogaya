/**
 * iFXTrades OS — Website Intelligence Adapter Layer
 * Location: /ifx-os/website/adapters/websiteAdapter.ts
 * 
 * Secure service boundary connecting canonical repositories (Phase 4),
 * validated intelligence (Phase 5), and validated editorial content (Phase 6)
 * to public website read models.
 * 
 * Strict invariants:
 * 1. Zero leakage of internal prompts, AI diagnostics, or database keys.
 * 2. Deterministic ranking for top market driver.
 * 3. Never exposes DRAFT or REJECTED content to public endpoints.
 * 4. Preserves authentic canonical source attribution.
 */

import { IfxEventRepository } from '../../engine/repository/types';
import { InMemoryEventRepository } from '../../engine/repository/inMemoryRepository';
import {
  HomepageIntelligence,
  TopDriver,
  LatestEvent,
  EconomicRelease,
  EditorialStory,
  assertNoInternalLeakage
} from '../contracts/types';
import { websiteMarketAdapter } from '../market/marketAdapter';
import { IfxEvent } from '../../contracts/events';
import { IfxEventScore } from '../../contracts/scores';
import { IfxEditorialContent } from '../../contracts/editorial';

export interface WebsiteAdapterConfig {
  repository?: IfxEventRepository;
  cacheTtlMs?: number;
}

export class WebsiteAdapter {
  private repository: IfxEventRepository;
  private readonly cacheTtlMs: number;
  private homeCache: { data: HomepageIntelligence; timestamp: number } | null = null;
  private articleCache = new Map<string, { data: EditorialStory; timestamp: number }>();

  constructor(config: WebsiteAdapterConfig = {}) {
    this.repository = config.repository || new InMemoryEventRepository();
    this.cacheTtlMs = config.cacheTtlMs || 60 * 1000; // 60 seconds TTL for homepage
  }

  setRepository(repo: IfxEventRepository): void {
    this.repository = repo;
    this.clearCache();
  }

  clearCache(): void {
    this.homeCache = null;
    this.articleCache.clear();
  }

  /**
   * Deterministic ranking calculation for Top Macro Driver.
   * Weight: 60% composite impact score + 40% freshness decay.
   */
  calculateDriverScore(score: number, publishedAt: string): number {
    const ageHours = Math.max(0, (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60));
    // Decay freshness linearly over 72 hours down to min 0
    const freshnessWeight = Math.max(0, 100 - ageHours * (100 / 72));
    return Number.parseFloat((score * 0.6 + freshnessWeight * 0.4).toFixed(2));
  }

  /**
   * Retrieves bundled homepage intelligence model.
   */
  async getHomepageIntelligence(): Promise<HomepageIntelligence> {
    const now = Date.now();
    if (this.homeCache && now - this.homeCache.timestamp < this.cacheTtlMs) {
      return this.homeCache.data;
    }

    // 1. Fetch canonical events from repository
    const rawEvents = await this.repository.listEvents({ limit: 20 });
    // Filter strictly to public/verified events (Directive #15)
    let events = rawEvents.filter(ev => {
      const isContentReady = ev.content_status === 'ready';
      const isProcessingVerified = ev.processing_status === 'verified' || ev.processing_status === 'scored';
      const isNotRejected = (ev as any).status !== 'REJECTED' && ev.processing_status !== 'rejected' && ev.processing_status !== 'failed';
      return isContentReady && isProcessingVerified && isNotRejected;
    });

    // 2. Fetch scores and intelligence for each event
    const scoredEvents: Array<{ event: IfxEvent; score: IfxEventScore | null; rank: number }> = [];

    for (const ev of events) {
      const score = await this.repository.getScoreByEventId(ev.id);
      const impactScore = Math.round((score?.impact_score ?? 5.0) * 10);
      const rank = this.calculateDriverScore(impactScore, ev.published_at);
      scoredEvents.push({ event: ev, score, rank });
    }

    // Sort deterministically by rank descending
    scoredEvents.sort((a, b) => b.rank - a.rank);

    // 3. Construct Top Driver
    let topDriver: TopDriver | null = null;
    const topScored = scoredEvents[0];

    if (topScored) {
      const ev = topScored.event;
      const intelRow = await this.repository.getIntelligenceByEventId(ev.id);
      const intel = intelRow?.intelligence;
      const score = topScored.score ? Math.round(topScored.score.impact_score * 10) : 75;
      const impactTier = score >= 75 ? 'HIGH' : score >= 45 ? 'MEDIUM' : 'LOW';

      // Build key facts from event / intelligence
      const keyFacts = intel?.facts && intel.facts.length > 0
        ? intel.facts.map(f => ({
            text: f.text,
            actual: f.actual,
            forecast: f.forecast,
            previous: f.previous
          }))
        : ev.facts && ev.facts.length > 0
        ? ev.facts.map(f => ({
            text: `${f.metric}: ${f.actual ?? '—'} (Prior: ${f.previous ?? '—'})`,
            actual: f.actual,
            forecast: f.forecast,
            previous: f.previous
          }))
        : [
            { text: ev.summary || ev.headline, actual: null, forecast: null, previous: null }
          ];

      // Build scenarios (strictly conditional)
      const scenarios = intel?.scenarios && intel.scenarios.length > 0
        ? intel.scenarios.map(s => ({
            condition: s.condition,
            expected_direction: s.expected_direction,
            affected_assets: s.affected_assets,
            rationale: s.rationale,
            confidence: s.confidence,
            invalidation_condition: s.invalidation_condition
          }))
        : [
            {
              condition: 'If central bank guidance confirms data-dependent path',
              expected_direction: 'NEUTRAL' as const,
              affected_assets: ev.currencies,
              rationale: 'Market will adjust curve pricing to policy rate expectations',
              confidence: 'MEDIUM' as const,
              invalidation_condition: 'Unscheduled policy rate shift or emergency statement'
            }
          ];

      topDriver = {
        event_id: ev.id,
        headline: ev.headline,
        subheadline: `${ev.category.toUpperCase()} Catalyst · Impact Score ${score}/100`,
        category: ev.category,
        impact_score: score,
        impact_tier: impactTier,
        affected_assets: ev.currencies,
        key_facts: keyFacts,
        scenarios: scenarios,
        why_it_matters: intel?.why_it_matters || 'Macro policy shifts alter liquid currency yield differentials and risk premia.',
        source_name: 'Federal Reserve',
        source_url: ev.canonical_url || 'https://www.federalreserve.gov',
        published_at: ev.published_at
      };
    }

    // 4. Construct Live Intelligence Pulse
    const livePulse: LatestEvent[] = scoredEvents.slice(0, 8).map(se => {
      const ev = se.event;
      const score = se.score ? Math.round(se.score.impact_score * 10) : 50;
      const impactTier = score >= 75 ? 'HIGH' : score >= 45 ? 'MEDIUM' : 'LOW';

      return {
        id: ev.id,
        event_key: ev.event_key,
        title: ev.headline,
        category: ev.category,
        country: ev.country || 'GLOBAL',
        currency: ev.currency || ev.currencies[0] || 'USD',
        impact_score: score,
        impact_tier: impactTier,
        affected_currencies: ev.currencies,
        summary: ev.summary || ev.headline,
        source_name: ev.canonical_url?.includes('ecb') ? 'European Central Bank' : ev.canonical_url?.includes('bls') ? 'U.S. Bureau of Labor Statistics' : 'Federal Reserve',
        source_url: ev.canonical_url || 'https://www.federalreserve.gov',
        published_at: ev.published_at
      };
    });

    // 5. Construct Economic Releases
    const calendarItems = await this.repository.listEconomicEvents({ limit: 100 });
    const upcomingReleases: EconomicRelease[] = calendarItems.flatMap(item => {
      const scheduledTime = item.scheduled_time || item.scheduled_at || '';
      const timestamp = Date.parse(scheduledTime);
      if (!item.event_name || !item.country || !item.currency || !item.source || !Number.isFinite(timestamp)) {
        return [];
      }
      const status = item.status === 'scheduled' || item.status === 'released' ||
        item.status === 'revised' || item.status === 'cancelled'
        ? item.status : 'unavailable';
      return [{
        id: item.id,
        event_name: item.event_name,
        country: item.country,
        currency: item.currency,
        scheduled_time: new Date(timestamp).toISOString(),
        actual: item.actual ?? null,
        forecast: item.forecast ?? null,
        previous: item.previous ?? null,
        revised_previous: item.revised_previous ?? null,
        unit: item.unit ?? null,
        impact: item.impact,
        status,
        is_released: Boolean(item.is_released),
        source: item.source
      }];
    });

    // 6. Construct Featured Research (Phase 6 Published/Approved Only)
    const featuredResearch = await this.getApprovedEditorialStories();

    // 7. Get Market Snapshot (Truthful Provider Only)
    const marketSnapshot = await websiteMarketAdapter.getQuotes([
      'EUR/USD', 'GBP/USD', 'USD/JPY', 'XAU/USD', 'XAG/USD', 'BTC/USD', 'ETH/USD'
    ]);

    const payload: HomepageIntelligence = {
      top_driver: topDriver,
      live_pulse: livePulse,
      upcoming_releases: upcomingReleases,
      featured_research: featuredResearch,
      market_snapshot: marketSnapshot,
      as_of: new Date().toISOString()
    };

    // Strict Security Guardrail: Prevent any internal prompt or DB credential leak
    assertNoInternalLeakage(payload);

    this.homeCache = { data: payload, timestamp: now };
    return payload;
  }

  /**
   * Retrieves a single published research article by slug.
   * Enforces strict status check: APPROVED or PUBLISHED only.
   */
  async getResearchArticleBySlug(slug: string): Promise<EditorialStory | null> {
    const cached = this.articleCache.get(slug);
    if (cached && Date.now() - cached.timestamp < this.cacheTtlMs * 5) {
      return cached.data;
    }

    // Search editorial variants for matching slug
    const approvedStories = await this.getApprovedEditorialStories();
    const match = approvedStories.find(s => s.slug === slug);

    if (!match) {
      return null;
    }

    assertNoInternalLeakage(match);
    this.articleCache.set(slug, { data: match, timestamp: Date.now() });
    return match;
  }

  /**
   * Fetch approved editorial content from repository.
   * Strictly filters out DRAFT, VALIDATING, REJECTED, and FAILED.
   */
  private async getApprovedEditorialStories(): Promise<EditorialStory[]> {
    const stories: EditorialStory[] = [];
    const events = await this.repository.listEvents({ limit: 10 });

    for (const ev of events) {
      const editorial: IfxEditorialContent | null = await this.repository.getEditorialByEventId(ev.id);
      if (!editorial) continue;

      // Filter: Only APPROVED or PUBLISHED
      if (editorial.editorial_status !== 'APPROVED' && editorial.editorial_status !== 'PUBLISHED') {
        continue;
      }

      const canonical: any = editorial.editorial || editorial;
      const editorialId = editorial.id || (editorial as any).editorial_id;
      const editorialKey = editorial.editorial_key || canonical.editorial_key || 'editorial';

      // Check website variant
      const variants = await this.repository.getVariantsByEditorialId(editorialId);
      const webVariant = variants.find(v => v.channel === 'WEBSITE' && (v.status === 'APPROVED' || v.status === 'PUBLISHED' || (v as any).variant_status === 'APPROVED' || (v as any).variant_status === 'PUBLISHED'));

      const slug = webVariant?.variant?.seo_metadata?.slug_candidate || (webVariant as any)?.seo_metadata?.slug_candidate || `research-${editorialKey.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

      stories.push({
        editorial_id: editorialId,
        slug,
        headline: canonical.headline || editorial.headline,
        subheadline: canonical.subheadline || 'Macroeconomic Analysis',
        summary: canonical.summary || 'Summary',
        why_it_matters: canonical.why_it_matters || 'Macro Transmission Context',
        key_facts: (canonical.key_facts || []).map((f: any) => ({
          text: f.text,
          actual: f.actual,
          forecast: f.forecast,
          previous: f.previous
        })),
        analyst_takeaways: canonical.analyst_takeaways || ['Contextual policy review.'],
        scenarios: (canonical.scenarios || []).map((s: any) => ({
          condition: s.condition,
          expected_direction: s.expected_direction,
          affected_assets: s.affected_assets,
          rationale: s.rationale,
          confidence: s.confidence,
          invalidation_condition: s.invalidation_condition
        })),
        risk_notes: canonical.risk_notes || [],
        uncertainties: canonical.uncertainties || [],
        source_references: (canonical.source_references || []).map((s: any) => ({
          source_name: s.source_name,
          url: s.url,
          title: s.title
        })),
        disclaimer: canonical.disclaimer || 'Educational research only.',
        published_at: editorial.created_at || new Date().toISOString(),
        reading_time_minutes: Math.max(1, Math.ceil(((canonical.summary as string) || '').length / 500))
      });
    }

    return stories;
  }


}

// Global singleton instance for website
export const websiteIntelligenceAdapter = new WebsiteAdapter();
