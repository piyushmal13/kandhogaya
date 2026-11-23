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
   * Retrieves only source-backed, approved public intelligence.
   * Empty inputs remain empty; the website never manufactures market events.
   */
  async getHomepageIntelligence(): Promise<HomepageIntelligence> {
    const now = Date.now();
    if (this.homeCache && now - this.homeCache.timestamp < this.cacheTtlMs) {
      return this.homeCache.data;
    }

    const rawEvents = await this.repository.listEvents({ limit: 20 });
    const eligibleEvents = rawEvents.filter(ev => {
      const publishedAt = Date.parse(ev.published_at);
      const sourceUrl = ev.canonical_url;
      const validSource = Boolean(sourceUrl && /^https?:\/\//i.test(sourceUrl));
      const publicStatus = ev.content_status === 'ready' &&
        (ev.processing_status === 'verified' || ev.processing_status === 'scored');
      return publicStatus && validSource && Number.isFinite(publishedAt);
    });

    const scoredEvents: Array<{ event: IfxEvent; score: IfxEventScore; rank: number }> = [];
    for (const ev of eligibleEvents) {
      const score = await this.repository.getScoreByEventId(ev.id);
      if (!score || !Number.isFinite(score.impact_score) || score.impact_score < 0 || score.impact_score > 10) {
        continue;
      }
      const rank = this.calculateDriverScore(score.impact_score * 10, ev.published_at);
      scoredEvents.push({ event: ev, score, rank });
    }
    scoredEvents.sort((a, b) => b.rank - a.rank);

    let topDriver: TopDriver | null = null;
    for (const candidate of scoredEvents) {
      const ev = candidate.event;
      const intelRow = await this.repository.getIntelligenceByEventId(ev.id);
      const intel = intelRow?.intelligence;
      const facts = intel?.facts?.length
        ? intel.facts.map(f => ({
            text: f.text,
            actual: f.actual,
            forecast: f.forecast,
            previous: f.previous
          }))
        : ev.facts.map(f => ({
            text: `${f.metric}: ${f.actual ?? '—'} (Prior: ${f.previous ?? '—'})`,
            actual: f.actual,
            forecast: f.forecast,
            previous: f.previous
          }));
      const scenarios = intel?.scenarios?.length
        ? intel.scenarios.map(s => ({
            condition: s.condition,
            expected_direction: s.expected_direction,
            affected_assets: s.affected_assets,
            rationale: s.rationale,
            confidence: s.confidence,
            invalidation_condition: s.invalidation_condition
          }))
        : [];
      const sourceUrl = ev.canonical_url as string;
      const publishedAt = ev.published_at;
      const whyItMatters = intel?.why_it_matters?.trim();
      if (!facts.length || !scenarios.length || !whyItMatters) continue;

      let sourceName: string;
      try {
        sourceName = new URL(sourceUrl).hostname.replace(/^www\./i, '');
      } catch {
        continue;
      }

      const score = Math.round(candidate.score.impact_score * 10);
      topDriver = {
        event_id: ev.id,
        headline: ev.headline,
        subheadline: `${ev.category.toUpperCase()} catalyst · impact score ${score}/100`,
        category: ev.category,
        impact_score: score,
        impact_tier: score >= 75 ? 'HIGH' : score >= 45 ? 'MEDIUM' : 'LOW',
        affected_assets: ev.currencies,
        key_facts: facts,
        scenarios,
        why_it_matters: whyItMatters,
        source_name: sourceName,
        source_url: sourceUrl,
        published_at: publishedAt
      };
      break;
    }

    const livePulse: LatestEvent[] = scoredEvents.slice(0, 8).map(({ event: ev, score }) => {
      const scoreValue = Math.round(score.impact_score * 10);
      let sourceName = 'Source unavailable';
      try {
        sourceName = new URL(ev.canonical_url as string).hostname.replace(/^www\./i, '');
      } catch {
        // Invalid source URLs are excluded before this mapping.
      }

      return {
        id: ev.id,
        event_key: ev.event_key,
        title: ev.headline,
        category: ev.category,
        country: ev.country || '—',
        currency: ev.currency || ev.currencies[0] || '—',
        impact_score: scoreValue,
        impact_tier: scoreValue >= 75 ? 'HIGH' : scoreValue >= 45 ? 'MEDIUM' : 'LOW',
        affected_currencies: ev.currencies,
        summary: ev.summary,
        source_name: sourceName,
        source_url: ev.canonical_url as string,
        published_at: ev.published_at
      };
    });

    // Calendar records are not yet exposed by a canonical public read method.
    // Do not fill this section with inferred dates or sample macro values.
    const upcomingReleases: EconomicRelease[] = [];
    const featuredResearch = await this.getApprovedEditorialStories();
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
   * Fetch fully populated, approved website editorial variants only.
   * Missing publication metadata or provenance causes an item to be omitted.
   */
  private async getApprovedEditorialStories(): Promise<EditorialStory[]> {
    const stories: EditorialStory[] = [];
    const events = await this.repository.listEvents({ limit: 10 });

    for (const ev of events) {
      const editorial = await this.repository.getEditorialByEventId(ev.id);
      if (
        !editorial ||
        (editorial.editorial_status !== 'APPROVED' && editorial.editorial_status !== 'PUBLISHED') ||
        ev.content_status !== 'ready' ||
        (ev.processing_status !== 'verified' && ev.processing_status !== 'scored') ||
        !ev.canonical_url ||
        !Number.isFinite(Date.parse(ev.published_at))
      ) {
        continue;
      }

      const canonical: any = editorial.editorial || editorial;
      const editorialId = editorial.id || (editorial as any).editorial_id;
      if (!editorialId) continue;

      const variants = await this.repository.getVariantsByEditorialId(editorialId);
      const webVariant = variants.find(v =>
        v.channel === 'WEBSITE' &&
        (v.status === 'APPROVED' || v.status === 'PUBLISHED' ||
          (v as any).variant_status === 'APPROVED' || (v as any).variant_status === 'PUBLISHED')
      );
      const variantContent: any = webVariant?.variant || webVariant;
      const slug = variantContent?.seo_metadata?.slug_candidate || variantContent?.slug;
      const publishedAt = canonical.published_at || (editorial as any).published_at || variantContent?.published_at;
      const headline = canonical.headline || editorial.headline;
      const sourceReferences = Array.isArray(canonical.source_references)
        ? canonical.source_references.filter((source: any) => {
            if (!source?.source_name || !source?.title || !source?.url) return false;
            try {
              return ['http:', 'https:'].includes(new URL(source.url).protocol);
            } catch {
              return false;
            }
          })
        : [];
      const keyFacts = Array.isArray(canonical.key_facts) ? canonical.key_facts : [];
      const takeaways = Array.isArray(canonical.analyst_takeaways) ? canonical.analyst_takeaways : [];
      const scenarios = Array.isArray(canonical.scenarios) ? canonical.scenarios : [];
      const completeScenarios = scenarios.filter((scenario: any) =>
        scenario?.condition && scenario?.expected_direction && scenario?.rationale &&
        scenario?.confidence && scenario?.invalidation_condition &&
        Array.isArray(scenario?.affected_assets)
      );

      if (
        !webVariant || !slug || !headline || !canonical.subheadline ||
        !canonical.summary || !canonical.why_it_matters ||
        keyFacts.length === 0 || takeaways.length === 0 || completeScenarios.length === 0 ||
        sourceReferences.length === 0 || !canonical.disclaimer ||
        !publishedAt || !Number.isFinite(Date.parse(publishedAt))
      ) {
        continue;
      }

      const story: EditorialStory = {
        editorial_id: editorialId,
        slug,
        headline,
        subheadline: canonical.subheadline,
        summary: canonical.summary,
        why_it_matters: canonical.why_it_matters,
        key_facts: keyFacts.map((fact: any) => ({
          text: fact.text,
          actual: fact.actual,
          forecast: fact.forecast,
          previous: fact.previous
        })),
        analyst_takeaways: takeaways,
        scenarios: completeScenarios.map((scenario: any) => ({
          condition: scenario.condition,
          expected_direction: scenario.expected_direction,
          affected_assets: scenario.affected_assets,
          rationale: scenario.rationale,
          confidence: scenario.confidence,
          invalidation_condition: scenario.invalidation_condition
        })),
        risk_notes: Array.isArray(canonical.risk_notes) ? canonical.risk_notes : [],
        uncertainties: Array.isArray(canonical.uncertainties) ? canonical.uncertainties : [],
        source_references: sourceReferences.map((source: any) => ({
          source_name: source.source_name,
          url: source.url,
          title: source.title
        })),
        disclaimer: canonical.disclaimer,
        published_at: publishedAt,
        reading_time_minutes: Math.max(1, Math.ceil((canonical.summary as string).length / 500))
      };

      assertNoInternalLeakage(story);
      stories.push(story);
    }

    return stories;
  }
}

// Global singleton instance for website
export const websiteIntelligenceAdapter = new WebsiteAdapter();
