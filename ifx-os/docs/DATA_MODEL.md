# iFXTrades OS — Data Model & Schema Specification

**Document Version**: 1.0.0  
**Status**: APPROVED DESIGN SPECIFICATION  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Location**: `/ifx-os/docs/DATA_MODEL.md`  

---

## 1. Entity-Relationship Overview

The iFXTrades OS data architecture separates canonical reality (events and facts) from observation (sources), evaluation (scores), editorial rendering (variants), and delivery (publications and jobs).

```
   ┌──────────────────────┐         1:N         ┌──────────────────────┐
   │  ifx_event_sources   │◄────────────────────┤      ifx_events      │
   │  (Source Provenance) │                     │  (Canonical Events)  │
   └──────────────────────┘                     └──────────┬───────────┘
                                                           │
                     ┌─────────────────────────────────────┼─────────────────────────────────────┐
                     │ 1:1                                 │ 1:N                                 │ 1:N
                     ▼                                     ▼                                     ▼
          ┌──────────────────────┐              ┌──────────────────────┐              ┌──────────────────────┐
          │   ifx_event_scores   │              │ ifx_content_variants │              │       ifx_jobs       │
          │ (Versioned Scoring)  │              │ (Channel Renderings) │              │  (Automation Queue)  │
          └──────────────────────┘              └──────────┬───────────┘              └──────────────────────┘
                                                           │
                                                           │ 1:1
                                                           ▼
                                                ┌──────────────────────┐
                                                │ifx_channel_publica...│
                                                │ (Publication State)  │
                                                └──────────┬───────────┘
                                                           │ (Adapter Bridge)
                                                           ▼
                                                ┌──────────────────────┐
                                                │ public.content_posts │
                                                │  (Legacy Website)    │
                                                └──────────────────────┘
```

---

## 2. Entity: `ifx_events`

The `ifx_events` table represents a single, canonical, verified economic or market event. Multiple media reports, RSS items, and central-bank dispatches referring to the same real-world incident are collapsed into a single row.

| Column | SQL Type | Nullable | Purpose | Indexing | Source | Nature |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) | PK (B-Tree) | System | Generated |
| `event_key` | `TEXT` | **NO** | Deterministic fingerprint hash for deduplication | UNIQUE (B-Tree) | Normalized Data | Derived |
| `canonical_url` | `TEXT` | YES | Primary authoritative web URL of the release | B-Tree | Primary Source | Original |
| `headline` | `TEXT` | **NO** | Clean, institutional canonical title | Trigram / Gin | Primary Source | Normalized |
| `summary` | `TEXT` | **NO** | 1–2 sentence factual summary | None | Primary Source / AI | Derived |
| `event_type` | `VARCHAR(50)` | **NO** | Indicator type (`cpi`, `nfp`, `rate_decision`, etc.) | B-Tree | Classification | Derived |
| `category` | `VARCHAR(50)` | **NO** | High-level category (`macro`, `central_bank`, `fx`) | B-Tree | Classification | Derived |
| `country` | `CHAR(2)` | YES | ISO 3166-1 alpha-2 country code (`US`, `EU`, `GB`) | B-Tree | Normalization | Derived |
| `currency` | `CHAR(3)` | YES | Primary impacted ISO 4217 currency (`USD`, `EUR`) | B-Tree | Normalization | Derived |
| `currencies` | `TEXT[]` | **NO** | All affected currencies (`['USD', 'EUR', 'GBP']`) | GIN | Normalization | Derived |
| `asset` | `VARCHAR(50)` | YES | Primary impacted asset class (`fx`, `commodities`) | B-Tree | Normalization | Derived |
| `assets` | `TEXT[]` | **NO** | Array of impacted asset classes | GIN | Normalization | Derived |
| `instrument` | `VARCHAR(50)` | YES | Primary trading instrument (`EURUSD`, `XAUUSD`) | B-Tree | Normalization | Derived |
| `instruments` | `TEXT[]` | **NO** | Array of correlated instruments | GIN | Normalization | Derived |
| `published_at` | `TIMESTAMPTZ` | **NO** | Official release timestamp in UTC | B-Tree (DESC) | Primary Source | Original |
| `detected_at` | `TIMESTAMPTZ` | **NO** | Ingestion timestamp when event first reached OS | None | System | Generated |
| `facts` | `JSONB` | **NO** | Array of verifiable structured facts | GIN (`jsonb_path_ops`)| Primary Source / AI | Derived |
| `interpretation` | `TEXT` | YES | Analytical reasoning grounded strictly on facts | None | Structured AI | Derived |
| `market_context` | `TEXT` | YES | Historical and macro environment backdrop | None | Structured AI | Derived |
| `trader_focus` | `TEXT` | YES | Actionable institutional takeaway for desks | None | Structured AI | Derived |
| `impact_score` | `NUMERIC(3,1)` | **NO** | Algorithmic importance score (1.0 to 10.0) | B-Tree (DESC) | Scoring Engine | Derived |
| `confidence_score`| `NUMERIC(3,2)` | **NO** | Confidence score in source truth (0.00 to 1.00) | None | Provenance Engine | Derived |
| `content_status` | `VARCHAR(30)` | **NO** | `'draft' \| 'review' \| 'ready' \| 'archived'` | B-Tree | Workflow Engine | State |
| `processing_status`| `VARCHAR(30)`| **NO** | `'ingested' \| 'analyzed' \| 'published' \| 'failed'`| B-Tree | Pipeline Engine | State |
| `created_at` | `TIMESTAMPTZ` | **NO** | Creation timestamp (`now()`) | None | System | Generated |
| `updated_at` | `TIMESTAMPTZ` | **NO** | Last updated timestamp | None | System | Generated |

---

## 3. Entity: `ifx_event_sources`

Tracks the exact provenance and lineage of incoming information. An event may link to multiple sources (e.g. Federal Reserve official statement + ForexLive bulletin + Bloomberg terminal alert).

| Column | SQL Type | Nullable | Purpose | Indexing |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) | PK |
| `event_id` | `UUID` | **NO** | Foreign key linking to `ifx_events(id) ON DELETE CASCADE`| B-Tree |
| `source_name` | `VARCHAR(100)` | **NO** | Name of provider (`Federal Reserve`, `ForexLive`, `BLS`) | B-Tree |
| `source_type` | `VARCHAR(50)` | **NO** | `'central_bank' \| 'government_agency' \| 'news_rss' \| 'api'`| None |
| `source_tier` | `SMALLINT` | **NO** | `1` (Official), `2` (Reputable Media), `3` (Commentary) | B-Tree |
| `source_url` | `TEXT` | **NO** | Canonical URL of the specific item | B-Tree |
| `external_id` | `VARCHAR(255)` | YES | External provider ID or GUID | B-Tree |
| `headline` | `TEXT` | **NO** | Raw headline as received from source | None |
| `raw_excerpt` | `TEXT` | YES | Raw untruncated text / XML excerpt for audit trail | None |
| `raw_payload` | `JSONB` | YES | Complete raw source payload | None |
| `payload_hash` | `CHAR(64)` | **NO** | SHA-256 hash of raw payload to prevent re-ingestion | UNIQUE |
| `published_at` | `TIMESTAMPTZ` | **NO** | Original publication timestamp reported by source | B-Tree |
| `discovered_at` | `TIMESTAMPTZ` | **NO** | Timestamp when ingested by iFX OS | None |
| `is_primary` | `BOOLEAN` | **NO** | `true` if this source established the canonical event | B-Tree |
| `confidence` | `NUMERIC(3,2)` | **NO** | Confidence score assigned based on source tier (0.5–1.0) | None |
| `created_at` | `TIMESTAMPTZ` | **NO** | Record creation timestamp | None |

### Provenance Rules
- **Cardinality**: 1 Event has 1 to N Sources (`1:N`).
- **Primary Selection**: The source with the highest tier (Tier 1 > Tier 2 > Tier 3) and earliest verified `published_at` is assigned `is_primary = true`.
- **Conflict Resolution**: If two sources report conflicting numbers (e.g. ForexLive reports US CPI +0.4% MoM vs BLS official report showing +0.3% MoM), Tier 1 data unconditionally supersedes Tier 2/3 data. The conflict is logged in `ifx_events.facts` as a flagged divergence.

---

## 4. Entity: `ifx_event_scores`

Maintains a transparent, versioned quantitative record of how an event was evaluated.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `event_id` | `UUID` | **NO** | Foreign key linking to `ifx_events(id) ON DELETE CASCADE` (UNIQUE) |
| `impact_score` | `NUMERIC(3,1)` | **NO** | Final composite impact score (1.0 to 10.0) |
| `source_confidence`| `NUMERIC(3,2)` | **NO** | Weight based on source tier (Tier 1 = 1.0, Tier 2 = 0.8, Tier 3 = 0.5) |
| `market_relevance` | `NUMERIC(3,2)` | **NO** | Currency liquidity relevance (USD = 1.0, EUR = 0.9, Exotic = 0.4) |
| `currency_relevance`| `NUMERIC(3,2)`| **NO** | Number of primary FX pairs impacted |
| `surprise_factor` | `NUMERIC(3,2)` | **NO** | Statistical deviation: `abs(actual - forecast) / standard_deviation` |
| `central_bank_factor`|`NUMERIC(3,2)`| **NO** | Multiplier for direct policy actions (Rate hike/cut = 1.0, Speech = 0.6) |
| `cross_market_factor`|`NUMERIC(3,2)`| **NO** | Multi-asset correlation (impact on equities, yields, gold) |
| `scoring_version` | `VARCHAR(20)` | **NO** | Version of the scoring model (e.g. `'v1.0.0'`) |
| `calculation_notes`| `TEXT` | YES | Plain-text explanation of how the score was computed |
| `created_at` | `TIMESTAMPTZ` | **NO** | Score computation timestamp |

---

## 5. Entity: `ifx_editorial_content` (Phase 6 Master Canonical Copy)

Stores the single authoritative, institutional Canonical Editorial Object for each event and research iteration.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `event_id` | `UUID` | **NO** | Foreign key linking to `ifx_events(id) ON DELETE CASCADE` |
| `research_id` | `UUID` | **NO** | Foreign key linking to `ifx_event_intelligence(id) ON DELETE CASCADE` |
| `editorial_key` | `TEXT` | **NO** | Deterministic unique key (sha256 of event_id + research_id + versions + input_hash) |
| `editorial` | `JSONB` | **NO** | Complete validated `CanonicalEditorialObject` |
| `headline` | `TEXT` | **NO** | Verified canonical headline (15–160 chars) |
| `content_type`| `VARCHAR(50)` | **NO** | Content type (e.g. `'CENTRAL_BANK_UPDATE'`, `'ECONOMIC_RELEASE'`) |
| `priority` | `VARCHAR(20)` | **NO** | Editorial priority: `'BREAKING' \| 'HIGH' \| 'NORMAL' \| 'LOW'` |
| `editorial_status`| `VARCHAR(30)`| **NO** | Lifecycle status: `'DRAFT' \| 'VALIDATING' \| 'APPROVED' \| 'REJECTED'` |
| `schema_version`| `VARCHAR(50)`| **NO** | Schema version (e.g. `'v1.0.0'`) |
| `prompt_version`| `VARCHAR(50)`| **NO** | Prompt version (e.g. `'v1.0.0'`) |
| `policy_version`| `VARCHAR(50)`| **NO** | Editorial policy version (e.g. `'v1.0.0'`) |
| `input_hash` | `CHAR(64)` | **NO** | SHA-256 hash of the input event + intelligence context |
| `quality_status`| `VARCHAR(30)`| **NO** | Quality gate status: `'PASS' \| 'PASS_WITH_WARNINGS' \| 'FAIL'` |
| `validation_report`| `JSONB` | YES | Structured quality gate audit report |
| `created_at` | `TIMESTAMPTZ` | **NO** | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | **NO** | Last update timestamp |

---

## 5.1 Entity: `ifx_content_variants` (Phase 6 Channel Variants)

Derived channel-specific representations strictly grounded in the parent canonical editorial object.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `editorial_id` | `UUID` | **NO** | Foreign key linking to `ifx_editorial_content(id) ON DELETE CASCADE` |
| `variant_key` | `TEXT` | **NO** | Deterministic unique key (sha256 of editorial_id + channel + policy_version + body) |
| `channel` | `VARCHAR(30)` | **NO** | Target channel: `'WEBSITE' \| 'TELEGRAM' \| 'WHATSAPP' \| 'LINKEDIN' \| 'INSTAGRAM' \| 'EMAIL'` |
| `variant` | `JSONB` | **NO** | Full validated `ChannelVariant` object |
| `headline` | `TEXT` | **NO** | Channel-optimized headline |
| `character_count`| `INTEGER` | **NO** | Character count conforming to channel rules |
| `word_count` | `INTEGER` | **NO** | Word count conforming to channel rules |
| `status` | `VARCHAR(30)` | **NO** | `'DRAFT' \| 'VALIDATING' \| 'APPROVED' \| 'SCHEDULED' \| 'PUBLISHED' \| 'REJECTED'` |
| `quality_status`| `VARCHAR(30)`| **NO** | Quality status: `'PASS' \| 'PASS_WITH_WARNINGS' \| 'FAIL'` |
| `validation_report`| `JSONB` | YES | Channel-specific quality report |
| `created_at` | `TIMESTAMPTZ` | **NO** | Creation timestamp |

---

## 6. Entity: `ifx_channel_publications`

Tracks the exact external distribution status, message IDs, and delivery lifecycle for each channel variant.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `event_id` | `UUID` | **NO** | Foreign key linking to `ifx_events(id) ON DELETE CASCADE` |
| `channel` | `VARCHAR(50)` | **NO** | Target channel (`website`, `telegram`, `whatsapp`, `linkedin`, `instagram`) |
| `content_variant_id`| `UUID` | **NO** | Foreign key linking to `ifx_content_variants(id)` |
| `status` | `VARCHAR(30)` | **NO** | `'queued' \| 'publishing' \| 'published' \| 'failed' \| 'cancelled'` |
| `external_message_id`| `TEXT` | YES | External message ID (e.g. Telegram message ID, WhatsApp wamid) |
| `external_post_id` | `TEXT` | YES | External post URL or slug (e.g. `content_posts.slug` or LinkedIn URN) |
| `queued_at` | `TIMESTAMPTZ` | **NO** | Ingress queue timestamp |
| `published_at` | `TIMESTAMPTZ` | YES | Actual external transmission timestamp |
| `attempt_count` | `INTEGER` | **NO** | Delivery attempt counter (Default: `0`) |
| `max_attempts` | `INTEGER` | **NO** | Maximum retries before dead-lettering (Default: `5`) |
| `last_attempt_at` | `TIMESTAMPTZ` | YES | Timestamp of last delivery attempt |
| `next_retry_at` | `TIMESTAMPTZ` | YES | Timestamp for next scheduled retry |
| `error_code` | `VARCHAR(100)` | YES | Standard error classification (`RATE_LIMITED`, `INVALID_TOKEN`) |
| `error_message` | `TEXT` | YES | Detailed error diagnostic string |
| `created_at` | `TIMESTAMPTZ` | **NO** | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | **NO** | Modification timestamp |

**Unique Constraint**: `UNIQUE(event_id, channel)` prevents double-dispatch to any single channel.

---

## 7. Entity: `ifx_jobs`

The operational task queue engine managing all background asynchronous workflows.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `job_type` | `VARCHAR(50)` | **NO** | `'ingest' \| 'dedup' \| 'score' \| 'analyze' \| 'publish' \| 'health_check'` |
| `entity_id` | `UUID` | YES | Associated event, source, or variant ID |
| `status` | `VARCHAR(30)` | **NO** | `'pending' \| 'processing' \| 'completed' \| 'failed' \| 'retrying'` |
| `payload` | `JSONB` | **NO** | Task parameters, arguments, and context |
| `result` | `JSONB` | YES | Output execution metadata |
| `attempt_count` | `INTEGER` | **NO** | Current execution attempt count (Default: `0`) |
| `max_attempts` | `INTEGER` | **NO** | Max retry limit (Default: `3` for AI, `5` for network) |
| `started_at` | `TIMESTAMPTZ` | YES | Start timestamp of current attempt |
| `finished_at` | `TIMESTAMPTZ` | YES | Completion timestamp |
| `duration_ms` | `INTEGER` | YES | Elapsed execution duration in milliseconds |
| `error_message` | `TEXT` | YES | Diagnostic error message |
| `error_stack` | `TEXT` | YES | Truncated stack trace for developer triage |
| `created_at` | `TIMESTAMPTZ` | **NO** | Enqueue timestamp |
| `updated_at` | `TIMESTAMPTZ` | **NO** | Modification timestamp |

---

## 8. Entity: `ifx_market_snapshots`

Stores genuine market quotes and FX pair rates, replacing static mocks and `Math.random()` jitter.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `symbol` | `VARCHAR(20)` | **NO** | Trading pair (`EURUSD`, `GBPUSD`, `XAUUSD`) |
| `asset_class` | `VARCHAR(30)` | **NO** | `'forex' \| 'metals' \| 'crypto' \| 'indices'` |
| `price` | `NUMERIC(18,6)` | **NO** | Genuine exchange price |
| `bid` | `NUMERIC(18,6)` | YES | Genuine bid price |
| `ask` | `NUMERIC(18,6)` | YES | Genuine ask price |
| `change_24h` | `NUMERIC(10,4)` | YES | Absolute 24-hour change |
| `change_24h_pct`| `NUMERIC(6,3)` | YES | Percentage 24-hour change |
| `volume_24h` | `NUMERIC(18,2)` | YES | Genuine traded volume if reported |
| `timestamp` | `TIMESTAMPTZ` | **NO** | Timestamp from the data provider |
| `delay_seconds` | `INTEGER` | **NO** | `0` for real-time, `900` for 15-min delayed |
| `source` | `VARCHAR(100)` | **NO** | Data provider name (`Twelve Data`, `OANDA`, `Finnhub`) |
| `status` | `VARCHAR(20)` | **NO** | `'live' \| 'delayed' \| 'market_closed' \| 'unavailable'` |
| `created_at` | `TIMESTAMPTZ` | **NO** | Ingestion timestamp |

---

## 9. Entity: `ifx_economic_calendar`

Structured tracking of scheduled macroeconomic releases.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `event_name` | `VARCHAR(255)` | **NO** | Name of indicator (`US CPI MoM`, `ECB Main Refinancing Rate`) |
| `country` | `CHAR(2)` | **NO** | ISO 3166-1 alpha-2 code (`US`, `DE`, `JP`) |
| `currency` | `CHAR(3)` | **NO** | Primary impacted currency (`USD`, `EUR`, `JPY`) |
| `scheduled_time`| `TIMESTAMPTZ` | **NO** | Scheduled release time in UTC |
| `actual` | `NUMERIC(12,4)` | YES | Released actual figure (NULL until released) |
| `forecast` | `NUMERIC(12,4)` | YES | Consensus market forecast |
| `previous` | `NUMERIC(12,4)` | YES | Prior period figure |
| `revised_previous`| `NUMERIC(12,4)`| YES | Revised figure if reported |
| `unit` | `VARCHAR(30)` | YES | Unit of measurement (`%`, `k`, `B`, `index`) |
| `impact` | `VARCHAR(20)` | **NO** | `'low' \| 'medium' \| 'high' \| 'extreme'` |
| `source` | `VARCHAR(100)` | **NO** | Official statistical agency |
| `is_released` | `BOOLEAN` | **NO** | `true` once actual number is populated |
| `released_at` | `TIMESTAMPTZ` | YES | Exact recorded release timestamp |
| `created_at` | `TIMESTAMPTZ` | **NO** | Record creation timestamp |

---

## 10. Entity: `ifx_event_intelligence` (Phase 5 Layer)

Stores validated structured macro research, analytical interpretations, conditional scenarios, and validation reports produced by the AI intelligence engine.

**Access Policy (Correction #6)**: Internal by default. Service-role write, restricted internal/service read. Public client access is disabled at the database RLS level.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `event_id` | `UUID` | **NO** | Foreign key linking to `ifx_events(id) ON DELETE CASCADE` |
| `research_key` | `TEXT` | **NO** | Deterministic unique cache key (`sha256(event_id + event_version + prompt_version + model + model_version + input_hash)`) |
| `intelligence` | `JSONB` | **NO** | Complete validated `StructuredIntelligence` object |
| `model` | `TEXT` | **NO** | Configured model identifier used for generation |
| `model_version` | `TEXT` | **NO** | Version identifier of the model |
| `prompt_version` | `TEXT` | **NO** | Version identifier of the prompt templates |
| `schema_version` | `TEXT` | **NO** | Version of the intelligence schema (`v1.0.0`) |
| `input_hash` | `TEXT` | **NO** | SHA-256 hash of canonical event and source inputs |
| `quality_status` | `VARCHAR(30)` | **NO** | Quality Gate status: `'PASS' \| 'PASS_WITH_WARNINGS' \| 'FAIL'` |
| `confidence` | `VARCHAR(10)` | **NO** | Model confidence level: `'LOW' \| 'MEDIUM' \| 'HIGH'` |
| `validation_report` | `JSONB` | YES | Full sequential audit stage results, latencies, and token usage |
| `generated_at` | `TIMESTAMPTZ` | **NO** | AI model generation timestamp |
| `created_at` | `TIMESTAMPTZ` | **NO** | Record creation timestamp (`NOW()`) |

**Constraints & Indexes**:
- `UNIQUE(research_key)`
- `CHECK (quality_status IN ('PASS', 'PASS_WITH_WARNINGS', 'FAIL'))`
- `CHECK (confidence IN ('LOW', 'MEDIUM', 'HIGH'))`
- `idx_ifx_event_intelligence_event_id` on `(event_id)`
- `idx_ifx_event_intelligence_quality` on `(quality_status)`

---

## 11. Compatibility Adapter to Existing `content_posts`

The existing website reads articles from `public.content_posts`. To guarantee backwards compatibility without rewriting frontend pages:

```
[ ifx_content_variants (channel: 'website') ]
                     │
                     ▼
        [ ifx-os/adapters/contentAdapter.ts ]
                     │
                     ▼
          [ public.content_posts ]
          - id: gen_random_uuid()
          - title: variant.title
          - slug: generateDeterministicSlug(variant.title, event.id)
          - content: variant.summary (plain text excerpt)
          - body: variant.body (HTML/Markdown)
          - content_type: 'research' | 'macro' | 'blog'
          - status: 'published'
          - author_id: SYSTEM_BOT_USER_ID
          - metadata: {
              ifx_event_id: event.id,
              ifx_variant_id: variant.id,
              ifx_origin: 'automatic',
              impact_score: event.impact_score,
              currencies: event.currencies,
              sources: [{ name, tier, url }]
            }
```

### Migration Safety Rules
1. **Never Drop Existing Tables**: `content_posts` remains fully functional for all manual blog workflows.
2. **Deterministic Slugs**: Generated slugs are predictable: `${slugify(headline)}-${event_id.slice(0,8)}`.
3. **Rollback Safety**: Any automated post in `content_posts` can be identified and rolled back via `metadata->>'ifx_origin' = 'automatic'` without affecting manual posts.

---

## 12. Entities: `ifx_editorial_content` & `ifx_content_variants` (Phase 6 Layer)

Implemented via additive migration `20261121_ifx_os_editorial_schema.sql`.

### 12.1 `ifx_editorial_content` (Master Canonical Editorial Store)
Stores exactly ONE authoritative, institutional Canonical Editorial Object per event/research version.

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `event_id` | `UUID` | **NO** | Foreign key to `ifx_events(id) ON DELETE CASCADE` |
| `research_id` | `UUID` | **NO** | Foreign key to `ifx_event_intelligence(id) ON DELETE CASCADE` |
| `editorial_key`| `TEXT` | **NO** | Deterministic unique key (`sha256(event_id + research_id + versions + input_hash)`) |
| `editorial` | `JSONB` | **NO** | Complete validated `CanonicalEditorialObject` |
| `headline` | `TEXT` | **NO** | Institutional headline (15–160 chars) |
| `content_type` | `VARCHAR(50)` | **NO** | Controlled taxonomy (`BREAKING_NEWS`, `CENTRAL_BANK_UPDATE`, etc.) |
| `priority` | `VARCHAR(20)` | **NO** | Impact-driven priority (`BREAKING`, `HIGH`, `NORMAL`, `LOW`) |
| `editorial_status` | `VARCHAR(30)`| **NO** | Lifecycle status (`DRAFT`, `APPROVED`, `REJECTED`, etc.) |
| `schema_version` | `VARCHAR(50)`| **NO** | Editorial schema version (`v1.0.0`) |
| `prompt_version` | `VARCHAR(50)`| **NO** | Editorial prompt version (`v1.0.0`) |
| `policy_version` | `VARCHAR(50)`| **NO** | Editorial policy version (`v1.0.0`) |
| `input_hash` | `CHAR(64)` | **NO** | SHA-256 hash of event and intelligence inputs |
| `quality_status` | `VARCHAR(30)`| **NO** | Quality gate evaluation status (`PASS`, `PASS_WITH_WARNINGS`, `FAIL`) |
| `validation_report` | `JSONB` | YES | Comprehensive compliance evaluation report |
| `created_at` | `TIMESTAMPTZ` | **NO** | Creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | **NO** | Modification timestamp |

### 12.2 `ifx_content_variants` (Channel-Specific Derivative Store)
Stores downstream derived renderings for all 6 target channels (`WEBSITE`, `TELEGRAM`, `WHATSAPP`, `LINKEDIN`, `INSTAGRAM`, `EMAIL`).

| Column | SQL Type | Nullable | Purpose |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | **NO** | Primary Key (`gen_random_uuid()`) |
| `editorial_id` | `UUID` | **NO** | Foreign key to `ifx_editorial_content(id) ON DELETE CASCADE` |
| `variant_key` | `TEXT` | **NO** | Deterministic unique key (`sha256(editorial_id + channel + policy_version + body)`) |
| `channel` | `VARCHAR(30)` | **NO** | Channel enum (`WEBSITE`, `TELEGRAM`, `WHATSAPP`, `LINKEDIN`, `INSTAGRAM`, `EMAIL`) |
| `variant` | `JSONB` | **NO** | Complete validated `ChannelVariant` payload |
| `headline` | `TEXT` | **NO** | Channel-specific headline / subject |
| `character_count`| `INT` | **NO** | Exact character count |
| `word_count` | `INT` | **NO** | Exact word count |
| `status` | `VARCHAR(30)` | **NO** | Lifecycle status (`DRAFT`, `APPROVED`, `REJECTED`) |
| `quality_status` | `VARCHAR(30)`| **NO** | Quality gate evaluation status |
| `validation_report` | `JSONB` | YES | Channel-specific validation results |
| `created_at` | `TIMESTAMPTZ` | **NO** | Creation timestamp |

**RLS & Safety Configuration**:
- Row Level Security (RLS) is ENABLED on both tables.
- Full access is restricted to the internal `service_role`.
- Zero public/anon read policies exist in Phase 6.
- Terminal state: `VALIDATED CONTENT READY` (holding state; external publishing is offline).

---

## 13. Entity: Website Public Read Models (Phase 7)

Phase 7 defines provider-neutral, security-narrowed public read models consumed by the frontend website.

### 13.1 `WebsiteMarketQuote`
Represents an authentic market ticker quote. Never contains fabricated prices or random jitter.

| Field | Type | Nullable | Description |
| :--- | :--- | :--- | :--- |
| `symbol` | `string` | **NO** | Standard currency pair or instrument ticker (e.g. `EURUSD`, `GBPUSD`, `XAUUSD`) |
| `name` | `string` | **NO** | Human-readable instrument name (e.g. `Euro / US Dollar`) |
| `price` | `number \| null` | YES | Current rate. Set to `null` if provider state is `UNAVAILABLE`. |
| `change_24h_pct` | `number \| null` | YES | 24-hour percentage change. Set to `null` if provider state is `UNAVAILABLE`. |
| `high_24h` | `number` | YES | 24-hour session high |
| `low_24h` | `number` | YES | 24-hour session low |
| `timestamp` | `string` | **NO** | ISO 8601 UTC timestamp of quote creation |
| `provider` | `string` | **NO** | Originating provider name (`twelve_data`, `supabase_cache`) |
| `status` | `QuoteStatus` | **NO** | State enum: `LIVE`, `DELAYED`, `LAST_KNOWN`, `UNAVAILABLE` |
| `is_stale` | `boolean` | **NO** | `true` if quote age exceeds 15 minutes |
| `source_tier` | `number` | **NO** | Quality tier of the market feed (1 = Direct Exchange, 2 = Aggregator) |

### 13.2 `HomepageIntelligence`
High-level aggregated container delivering verified macro drivers, recent events, economic calendar, and research.

| Field | Type | Nullable | Description |
| :--- | :--- | :--- | :--- |
| `status` | `'ok' \| 'degraded'` | **NO** | Overall operational readiness of intelligence systems |
| `generated_at` | `string` | **NO** | ISO 8601 UTC generation timestamp |
| `top_drivers` | `TopDriver[]` | **NO** | Top 3 deterministic high-impact macro drivers |
| `latest_events` | `LatestEvent[]` | **NO** | Up to 10 verified recent canonical events |
| `economic_releases` | `EconomicRelease[]` | **NO** | Scheduled and recent economic indicator facts |
| `featured_stories` | `EditorialStory[]` | **NO** | Up to 3 approved Phase 6 research articles |
| `disclaimer` | `string` | **NO** | Institutional non-advice compliance disclaimer |

### 13.3 Read Model Narrowing vs Internal Intelligence
Public models are strictly isolated from internal schemas via `assertNoInternalLeakage`:
- **Stripped Internal Fields**: AI prompt templates, Gemini model identifiers, raw token counts, raw completion responses, quality gate diagnostics, database service-role keys, and draft/pending lifecycle states.
- **Allowed Public Fields**: Factual headlines, verified numbers, source attribution URLs, institutional summaries, probabilistic scenarios, and deterministic impact scores.

---

## 14. Entity: Distribution Subsystem Models (Phase 8)

Phase 8 introduces additive database tables and contracts for multi-channel messaging in mandatory shadow mode.

### 14.1 `ifx_distribution_audiences`
Maintains destination channels, broadcast groups, and opt-in consent states.

| Column | SQL Type | Nullable | Purpose |
|---|---|---|---|
| `id` | `TEXT` | **NO** | Unique audience identifier (`AUD-TG-MAIN`, `AUD-WA-BROADCAST`) |
| `type` | `VARCHAR(50)` | **NO** | Audience type (`TELEGRAM_CHANNEL`, `WHATSAPP_BROADCAST`, etc.) |
| `name` | `TEXT` | **NO** | Human-readable audience name |
| `target_identifier` | `TEXT` | **NO** | External target (Telegram `@channel` or WhatsApp E.164 phone) |
| `consent_state` | `VARCHAR(30)` | **NO** | Consent enum: `OPTED_IN`, `OPTED_OUT`, `BLOCKED`, `UNVERIFIED`, `UNKNOWN` |
| `is_active` | `BOOLEAN` | **NO** | Active status flag |
| `quiet_hours_enabled` | `BOOLEAN` | **NO** | Enforces quiet hour suppression if `true` |
| `timezone` | `VARCHAR(50)` | **NO** | Audience local timezone |

### 14.2 `ifx_distribution_jobs`
Maintains the shadow distribution queue and decision records.

| Column | SQL Type | Nullable | Purpose |
|---|---|---|---|
| `distribution_id` | `UUID` | **NO** | Primary Key |
| `distribution_key` | `TEXT` | **NO** | Deterministic SHA-256 fingerprint hash (UNIQUE) |
| `event_id` | `UUID` | **NO** | Foreign key to `ifx_events(id)` |
| `event_key` | `TEXT` | **NO** | Event key string |
| `intelligence_id` | `UUID` | YES | Foreign key to `ifx_event_intelligence(id)` |
| `editorial_id` | `UUID` | **NO** | Authoritative editorial object ID |
| `variant_id` | `UUID` | **NO** | Channel variant ID |
| `channel` | `VARCHAR(30)` | **NO** | Target channel: `TELEGRAM` or `WHATSAPP` |
| `audience_id` | `TEXT` | **NO** | Target audience ID |
| `priority` | `VARCHAR(20)` | **NO** | `CRITICAL`, `HIGH`, `NORMAL`, `LOW` |
| `status` | `VARCHAR(30)` | **NO** | Terminal state in Phase 8: `SHADOWED` or `SUPPRESSED` |
| `is_eligible` | `BOOLEAN` | **NO** | Policy eligibility result |
| `eligibility_reasons` | `JSONB` | **NO** | Array of policy evaluation justifications |
| `suppression_reason` | `VARCHAR(50)` | YES | Reason code if suppressed |
| `message_hash` | `TEXT` | **NO** | Deterministic hash of payload content |
| `rendered_payload` | `JSONB` | **NO** | Exact formatted message body and metadata |
| `policy_version` | `VARCHAR(50)` | **NO** | Active policy version (`v1.0.0`) |
| `shadowed_at` | `TIMESTAMPTZ` | YES | Timestamp of shadow simulation execution |

### 14.3 `ifx_distribution_attempts`
Records simulated provider execution attempts.

| Column | SQL Type | Nullable | Purpose |
|---|---|---|---|
| `attempt_id` | `UUID` | **NO** | Primary Key |
| `distribution_id` | `UUID` | **NO** | Foreign key to `ifx_distribution_jobs(distribution_id)` |
| `channel` | `VARCHAR(30)` | **NO** | Channel name |
| `mode` | `VARCHAR(20)` | **NO** | Mode enum (`SHADOW` in Phase 8) |
| `timestamp` | `TIMESTAMPTZ` | **NO** | Attempt timestamp |
| `provider_status` | `VARCHAR(50)` | **NO** | Simulation result (`SHADOW_ACCEPTED`, `SHADOW_SUPPRESSED`, etc.) |
| `provider_request_id` | `TEXT` | **NO** | Simulated external request ID |
| `simulated_latency_ms`| `INTEGER` | **NO** | Simulated network latency |
| `error_message` | `TEXT` | YES | Error description if simulation failed |
| `payload_snapshot` | `JSONB` | **NO** | Provider-specific snapshot payload |

### 14.4 `ifx_distribution_audit`
Immutable evidentiary ledger of every distribution evaluation.

| Column | SQL Type | Nullable | Purpose |
|---|---|---|---|
| `audit_id` | `UUID` | **NO** | Primary Key |
| `distribution_id` | `UUID` | **NO** | Job ID |
| `event_id` | `UUID` | **NO** | Event ID |
| `editorial_id` | `UUID` | **NO** | Editorial ID |
| `channel` | `VARCHAR(30)` | **NO** | Channel |
| `audience_id` | `TEXT` | **NO** | Audience |
| `decision` | `VARCHAR(50)` | **NO** | `SHADOWED`, `SUPPRESSED`, `DUPLICATE_SUPPRESSED` |
| `reason` | `TEXT` | **NO** | Descriptive justification |
| `message_hash` | `TEXT` | **NO** | Content fingerprint |
| `shadow_status` | `VARCHAR(50)` | **NO** | Shadow status badge |
| `timestamp` | `TIMESTAMPTZ` | **NO** | Audit timestamp |


