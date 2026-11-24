/**
 * iFXTrades OS — PostgreSQL Event Repository
 * Location: /ifx-os/engine/repository/pgRepository.ts
 */

import { Client, PoolClient } from 'pg';
import { IfxEvent } from '../../contracts/events';
import { IfxEventSource } from '../../contracts/sources';
import { IfxEventScore } from '../../contracts/scores';
import { IfxEconomicCalendarItem } from '../../contracts/market';
import { IfxEventIntelligence } from '../../contracts/intelligence';
import { IfxEditorialContent, IfxContentVariantRecord } from '../../contracts/editorial';
import {
  CandidateEvent,
  FindCandidateOptions,
  IfxEventRepository,
  CanonicalPersistenceTransactionInput,
  CanonicalPersistenceTransactionResult
} from './types';

export class PgEventRepository implements IfxEventRepository {
  constructor(private readonly client: Client | PoolClient) {}

  public async createEvent(event: IfxEvent): Promise<IfxEvent> {
    const query = `
      INSERT INTO public.ifx_events (
        id, event_key, canonical_url, headline, summary,
        event_type, category, country, currency, currencies,
        asset, assets, instrument, instruments, published_at,
        detected_at, facts, interpretation, market_context, trader_focus,
        scenarios, impact_score, confidence_score, processing_status, content_status,
        created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        $16, $17, $18, $19, $20,
        $21, $22, $23, $24, $25,
        $26, $27
      ) RETURNING *;
    `;

    const values = [
      event.id,
      event.event_key,
      event.canonical_url || null,
      event.headline,
      event.summary || '',
      event.event_type,
      event.category,
      event.country || null,
      event.currency || null,
      event.currencies || [],
      event.asset || null,
      event.assets || [],
      event.instrument || null,
      event.instruments || [],
      event.published_at,
      event.detected_at,
      JSON.stringify(event.facts || []),
      event.interpretation || null,
      event.market_context || null,
      event.trader_focus || null,
      event.scenarios ? JSON.stringify(event.scenarios) : null,
      event.impact_score,
      event.confidence_score,
      event.processing_status || 'discovered',
      event.content_status || 'draft',
      event.created_at || new Date().toISOString(),
      event.updated_at || new Date().toISOString()
    ];

    const res = await this.client.query(query, values);
    return mapRowToEvent(res.rows[0]);
  }

  public async getEventByKey(eventKey: string): Promise<IfxEvent | null> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_events WHERE event_key = $1 LIMIT 1;',
      [eventKey]
    );
    if (res.rows.length === 0) return null;
    return mapRowToEvent(res.rows[0]);
  }

  public async getEventById(id: string): Promise<IfxEvent | null> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_events WHERE id = $1 LIMIT 1;',
      [id]
    );
    if (res.rows.length === 0) return null;
    return mapRowToEvent(res.rows[0]);
  }

  public async findEventBySource(sourceId: string, externalId: string): Promise<IfxEvent | null> {
    const query = `
      SELECT e.* FROM public.ifx_events e
      INNER JOIN public.ifx_event_sources s ON s.event_id = e.id
      WHERE s.source_id = $1 AND s.external_id = $2
      LIMIT 1;
    `;
    const res = await this.client.query(query, [sourceId, externalId]);
    if (res.rows.length === 0) return null;
    return mapRowToEvent(res.rows[0]);
  }

  public async attachSourceToEvent(source: IfxEventSource): Promise<IfxEventSource> {
    const query = `
      INSERT INTO public.ifx_event_sources (
        id, event_id, source_id, source_name, source_type,
        source_tier, source_url, external_id, headline, raw_excerpt,
        raw_payload, payload_hash, published_at, discovered_at, raw_checksum,
        is_primary, confidence, created_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        $16, $17, $18
      )
      ON CONFLICT (event_id, source_id, source_url) DO UPDATE
      SET headline = EXCLUDED.headline,
          raw_excerpt = EXCLUDED.raw_excerpt,
          confidence = EXCLUDED.confidence
      RETURNING *;
    `;

    const values = [
      source.id,
      source.event_id,
      source.source_id,
      source.source_name,
      source.source_type,
      source.source_tier,
      source.source_url,
      source.external_id || null,
      source.headline,
      source.raw_excerpt || null,
      source.raw_payload ? JSON.stringify(source.raw_payload) : null,
      source.payload_hash,
      source.published_at || null,
      source.discovered_at || new Date().toISOString(),
      source.raw_checksum,
      source.is_primary ?? false,
      source.confidence ?? 1.0,
      source.created_at || new Date().toISOString()
    ];

    const res = await this.client.query(query, values);
    return res.rows[0];
  }

  public async saveScore(score: IfxEventScore): Promise<IfxEventScore> {
    const query = `
      INSERT INTO public.ifx_event_scores (
        id, event_id, impact_score, source_confidence, market_relevance,
        currency_relevance, surprise_factor, central_bank_factor, cross_market_factor,
        scoring_version, calculation_notes, calculated_at, created_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12, $13
      ) RETURNING *;
    `;

    const values = [
      score.id,
      score.event_id,
      score.impact_score,
      score.source_confidence,
      score.market_relevance,
      score.currency_relevance,
      score.surprise_factor,
      score.central_bank_factor,
      score.cross_market_factor,
      score.scoring_version,
      score.calculation_notes || null,
      score.created_at || new Date().toISOString(),
      score.created_at || new Date().toISOString()
    ];

    const res = await this.client.query(query, values);
    return res.rows[0];
  }

  public async getScoreByEventId(eventId: string, version?: string): Promise<IfxEventScore | null> {
    let query = 'SELECT * FROM public.ifx_event_scores WHERE event_id = $1';
    const params: any[] = [eventId];
    if (version) {
      query += ' AND scoring_version = $2';
      params.push(version);
    }
    query += ' ORDER BY created_at DESC LIMIT 1;';
    const res = await this.client.query(query, params);
    return res.rows.length > 0 ? res.rows[0] : null;
  }

  public async upsertEconomicEvent(item: IfxEconomicCalendarItem): Promise<IfxEconomicCalendarItem> {
    const query = `
      INSERT INTO public.ifx_economic_calendar (
        id, event_name, country, currency, scheduled_at,
        actual, forecast, previous, revised_previous, unit,
        impact, source_id, source_url, status, is_released,
        released_at, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13, $14, $15,
        $16, $17, $18
      ) RETURNING *;
    `;

    const values = [
      item.id,
      item.event_name,
      item.country,
      item.currency,
      item.scheduled_time || item.scheduled_at,
      item.actual ?? null,
      item.forecast ?? null,
      item.previous ?? null,
      item.revised_previous ?? null,
      item.unit ?? null,
      item.impact || 'medium',
      item.source_id || item.source || null,
      item.source_url || null,
      item.status || 'scheduled',
      item.is_released ?? false,
      item.released_at || null,
      item.created_at || new Date().toISOString(),
      item.updated_at || new Date().toISOString()
    ];

    const res = await this.client.query(query, values);
    return res.rows[0];
  }

  public async listEconomicEvents(options?: { limit?: number }): Promise<IfxEconomicCalendarItem[]> {
    const limit = Math.min(Math.max(options?.limit ?? 50, 1), 250);
    const res = await this.client.query(
      `SELECT * FROM public.ifx_economic_calendar
       ORDER BY scheduled_at ASC
       LIMIT $1;`,
      [limit]
    );
    return res.rows.map(row => ({
      ...row,
      scheduled_time: row.scheduled_at ? new Date(row.scheduled_at).toISOString() : row.scheduled_time,
      source: row.source || row.source_name || '',
      is_released: Boolean(row.is_released)
    })) as IfxEconomicCalendarItem[];
  }

  public async findPotentialMatches(options?: FindCandidateOptions): Promise<CandidateEvent[]> {
    let query = `
      SELECT e.id, e.event_key, e.headline, e.canonical_url, e.event_type,
             e.category, e.country, e.currency, e.currencies, e.published_at, e.detected_at,
             COALESCE(array_agg(s.source_url) FILTER (WHERE s.source_url IS NOT NULL), '{}') as source_urls,
             COALESCE(array_agg(concat(s.source_id, ':', s.external_id)) FILTER (WHERE s.external_id IS NOT NULL), '{}') as external_ids,
             COALESCE(array_agg(s.raw_checksum) FILTER (WHERE s.raw_checksum IS NOT NULL), '{}') as raw_checksums
      FROM public.ifx_events e
      LEFT JOIN public.ifx_event_sources s ON s.event_id = e.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (options?.publishedAfter) {
      params.push(options.publishedAfter);
      query += ` AND e.published_at >= $${params.length}`;
    }
    if (options?.country) {
      params.push(options.country);
      query += ` AND e.country = $${params.length}`;
    }
    if (options?.currency) {
      params.push(options.currency);
      query += ` AND e.currency = $${params.length}`;
    }
    if (options?.category) {
      params.push(options.category);
      query += ` AND e.category = $${params.length}`;
    }

    query += ' GROUP BY e.id ORDER BY e.published_at DESC';

    if (options?.limit) {
      params.push(options.limit);
      query += ` LIMIT $${params.length}`;
    }

    const res = await this.client.query(query, params);
    return res.rows.map(r => ({
      id: r.id,
      event_key: r.event_key,
      headline: r.headline,
      canonical_url: r.canonical_url,
      event_type: r.event_type,
      category: r.category,
      country: r.country,
      currency: r.currency,
      currencies: r.currencies || [],
      published_at: r.published_at ? new Date(r.published_at).toISOString() : '',
      detected_at: r.detected_at ? new Date(r.detected_at).toISOString() : '',
      source_urls: r.source_urls || [],
      external_ids: r.external_ids || [],
      raw_checksums: r.raw_checksums || []
    }));
  }

  public async listEvents(options?: { limit?: number; offset?: number; status?: string }): Promise<IfxEvent[]> {
    let query = 'SELECT * FROM public.ifx_events WHERE 1=1';
    const params: any[] = [];
    if (options?.status) {
      params.push(options.status);
      query += ` AND (processing_status = $${params.length} OR content_status = $${params.length})`;
    }
    query += ' ORDER BY published_at DESC';
    if (options?.limit) {
      params.push(options.limit);
      query += ` LIMIT $${params.length}`;
    }
    if (options?.offset) {
      params.push(options.offset);
      query += ` OFFSET $${params.length}`;
    }

    const res = await this.client.query(query, params);
    return res.rows.map(mapRowToEvent);
  }

  /**
   * Atomic Transaction Implementation with BEGIN ... COMMIT / ROLLBACK.
   */
  public async persistCanonicalEventTransaction(
    input: CanonicalPersistenceTransactionInput
  ): Promise<CanonicalPersistenceTransactionResult> {
    await this.client.query('BEGIN');
    try {
      // 1. Create or retrieve canonical event
      let savedEvent: IfxEvent;
      const existing = await this.getEventByKey(input.event.event_key);
      if (existing) {
        savedEvent = existing;
      } else {
        savedEvent = await this.createEvent(input.event);
      }

      // 2. Attach source provenance
      const sourceToSave = { ...input.source, event_id: savedEvent.id };
      const savedSource = await this.attachSourceToEvent(sourceToSave);

      // 3. Save score
      const scoreToSave = { ...input.score, event_id: savedEvent.id };
      const savedScore = await this.saveScore(scoreToSave);

      // 4. Save economic item if provided
      let savedEconomic: IfxEconomicCalendarItem | undefined;
      if (input.economicItem) {
        savedEconomic = await this.upsertEconomicEvent(input.economicItem);
      }

      await this.client.query('COMMIT');

      return {
        event: savedEvent,
        source: savedSource,
        score: savedScore,
        economicItem: savedEconomic
      };
    } catch (err) {
      await this.client.query('ROLLBACK');
      throw err;
    }
  }

  public async saveIntelligence(intelligence: IfxEventIntelligence): Promise<IfxEventIntelligence> {
    const query = `
      INSERT INTO public.ifx_event_intelligence (
        id, event_id, research_key, intelligence, model, model_version,
        prompt_version, schema_version, input_hash, quality_status,
        confidence, validation_report, generated_at, created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14
      )
      ON CONFLICT (research_key) DO UPDATE SET
        intelligence = EXCLUDED.intelligence,
        quality_status = EXCLUDED.quality_status,
        confidence = EXCLUDED.confidence,
        validation_report = EXCLUDED.validation_report,
        generated_at = EXCLUDED.generated_at
      RETURNING *;
    `;

    const values = [
      intelligence.id,
      intelligence.event_id,
      intelligence.research_key,
      JSON.stringify(intelligence.intelligence),
      intelligence.model,
      intelligence.model_version,
      intelligence.prompt_version,
      intelligence.schema_version,
      intelligence.input_hash,
      intelligence.quality_status,
      intelligence.confidence,
      intelligence.validation_report ? JSON.stringify(intelligence.validation_report) : null,
      intelligence.generated_at,
      intelligence.created_at || new Date().toISOString()
    ];

    const res = await this.client.query(query, values);
    return mapRowToIntelligence(res.rows[0]);
  }

  public async getIntelligenceByEventId(eventId: string): Promise<IfxEventIntelligence | null> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_event_intelligence WHERE event_id = $1 ORDER BY created_at DESC LIMIT 1;',
      [eventId]
    );
    if (res.rows.length === 0) return null;
    return mapRowToIntelligence(res.rows[0]);
  }

  public async getIntelligenceByResearchKey(researchKey: string): Promise<IfxEventIntelligence | null> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_event_intelligence WHERE research_key = $1 LIMIT 1;',
      [researchKey]
    );
    if (res.rows.length === 0) return null;
    return mapRowToIntelligence(res.rows[0]);
  }

  public async saveEditorial(editorial: IfxEditorialContent): Promise<IfxEditorialContent> {
    const query = `
      INSERT INTO public.ifx_editorial_content (
        id, event_id, research_id, editorial_key, editorial,
        headline, content_type, priority, editorial_status,
        schema_version, prompt_version, policy_version, input_hash,
        quality_status, validation_report, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12, $13,
        $14, $15, $16, $17
      )
      ON CONFLICT (editorial_key) DO UPDATE SET
        editorial = EXCLUDED.editorial,
        headline = EXCLUDED.headline,
        content_type = EXCLUDED.content_type,
        priority = EXCLUDED.priority,
        editorial_status = EXCLUDED.editorial_status,
        quality_status = EXCLUDED.quality_status,
        validation_report = EXCLUDED.validation_report,
        updated_at = EXCLUDED.updated_at
      RETURNING *;
    `;

    const values = [
      editorial.id,
      editorial.event_id,
      editorial.research_id,
      editorial.editorial_key,
      JSON.stringify(editorial.editorial),
      editorial.headline,
      editorial.content_type,
      editorial.priority,
      editorial.editorial_status,
      editorial.schema_version,
      editorial.prompt_version,
      editorial.policy_version,
      editorial.input_hash,
      editorial.quality_status,
      editorial.validation_report ? JSON.stringify(editorial.validation_report) : null,
      editorial.created_at || new Date().toISOString(),
      editorial.updated_at || new Date().toISOString()
    ];

    const res = await this.client.query(query, values);
    return mapRowToEditorial(res.rows[0]);
  }

  public async getEditorialByEventId(eventId: string): Promise<IfxEditorialContent | null> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_editorial_content WHERE event_id = $1 ORDER BY created_at DESC LIMIT 1;',
      [eventId]
    );
    if (res.rows.length === 0) return null;
    return mapRowToEditorial(res.rows[0]);
  }

  public async getEditorialByKey(editorialKey: string): Promise<IfxEditorialContent | null> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_editorial_content WHERE editorial_key = $1 LIMIT 1;',
      [editorialKey]
    );
    if (res.rows.length === 0) return null;
    return mapRowToEditorial(res.rows[0]);
  }

  public async saveVariant(variant: IfxContentVariantRecord): Promise<IfxContentVariantRecord> {
    const query = `
      INSERT INTO public.ifx_content_variants (
        id, editorial_id, variant_key, channel, variant,
        headline, character_count, word_count, status,
        quality_status, validation_report, created_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, $12
      )
      ON CONFLICT (variant_key) DO UPDATE SET
        variant = EXCLUDED.variant,
        headline = EXCLUDED.headline,
        character_count = EXCLUDED.character_count,
        word_count = EXCLUDED.word_count,
        status = EXCLUDED.status,
        quality_status = EXCLUDED.quality_status,
        validation_report = EXCLUDED.validation_report
      RETURNING *;
    `;

    const values = [
      variant.id,
      variant.editorial_id,
      variant.variant_key,
      variant.channel,
      JSON.stringify(variant.variant),
      variant.headline,
      variant.character_count,
      variant.word_count,
      variant.status,
      variant.quality_status,
      variant.validation_report ? JSON.stringify(variant.validation_report) : null,
      variant.created_at || new Date().toISOString()
    ];

    const res = await this.client.query(query, values);
    return mapRowToVariant(res.rows[0]);
  }

  public async getVariantsByEditorialId(editorialId: string): Promise<IfxContentVariantRecord[]> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_content_variants WHERE editorial_id = $1 ORDER BY created_at ASC;',
      [editorialId]
    );
    return res.rows.map(mapRowToVariant);
  }

  public async getVariantByKey(variantKey: string): Promise<IfxContentVariantRecord | null> {
    const res = await this.client.query(
      'SELECT * FROM public.ifx_content_variants WHERE variant_key = $1 LIMIT 1;',
      [variantKey]
    );
    if (res.rows.length === 0) return null;
    return mapRowToVariant(res.rows[0]);
  }
}

function mapRowToEditorial(row: any): IfxEditorialContent {
  return {
    id: row.id,
    event_id: row.event_id,
    research_id: row.research_id,
    editorial_key: row.editorial_key,
    editorial: typeof row.editorial === 'string' ? JSON.parse(row.editorial) : row.editorial,
    headline: row.headline,
    content_type: row.content_type,
    priority: row.priority,
    editorial_status: row.editorial_status,
    schema_version: row.schema_version,
    prompt_version: row.prompt_version,
    policy_version: row.policy_version,
    input_hash: row.input_hash,
    quality_status: row.quality_status,
    validation_report: typeof row.validation_report === 'string' ? JSON.parse(row.validation_report) : row.validation_report,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : '',
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : ''
  };
}

function mapRowToVariant(row: any): IfxContentVariantRecord {
  return {
    id: row.id,
    editorial_id: row.editorial_id,
    variant_key: row.variant_key,
    channel: row.channel,
    variant: typeof row.variant === 'string' ? JSON.parse(row.variant) : row.variant,
    headline: row.headline,
    character_count: parseInt(row.character_count, 10),
    word_count: parseInt(row.word_count, 10),
    status: row.status,
    quality_status: row.quality_status,
    validation_report: typeof row.validation_report === 'string' ? JSON.parse(row.validation_report) : row.validation_report,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : ''
  };
}

function mapRowToEvent(row: any): IfxEvent {
  return {
    id: row.id,
    event_key: row.event_key,
    canonical_url: row.canonical_url,
    headline: row.headline,
    summary: row.summary,
    event_type: row.event_type,
    category: row.category,
    country: row.country,
    currency: row.currency,
    currencies: row.currencies || [],
    asset: row.asset,
    assets: row.assets || [],
    instrument: row.instrument,
    instruments: row.instruments || [],
    published_at: row.published_at ? new Date(row.published_at).toISOString() : '',
    detected_at: row.detected_at ? new Date(row.detected_at).toISOString() : '',
    facts: typeof row.facts === 'string' ? JSON.parse(row.facts) : (row.facts || []),
    interpretation: row.interpretation,
    market_context: row.market_context,
    trader_focus: row.trader_focus,
    scenarios: typeof row.scenarios === 'string' ? JSON.parse(row.scenarios) : row.scenarios,
    impact_score: parseFloat(row.impact_score),
    confidence_score: parseFloat(row.confidence_score),
    processing_status: row.processing_status,
    content_status: row.content_status,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : '',
    updated_at: row.updated_at ? new Date(row.updated_at).toISOString() : ''
  };
}

function mapRowToIntelligence(row: any): IfxEventIntelligence {
  return {
    id: row.id,
    event_id: row.event_id,
    research_key: row.research_key,
    intelligence: typeof row.intelligence === 'string' ? JSON.parse(row.intelligence) : row.intelligence,
    model: row.model,
    model_version: row.model_version,
    prompt_version: row.prompt_version,
    schema_version: row.schema_version,
    input_hash: row.input_hash,
    quality_status: row.quality_status,
    confidence: row.confidence,
    validation_report: typeof row.validation_report === 'string' ? JSON.parse(row.validation_report) : row.validation_report,
    generated_at: row.generated_at ? new Date(row.generated_at).toISOString() : '',
    created_at: row.created_at ? new Date(row.created_at).toISOString() : ''
  };
}
