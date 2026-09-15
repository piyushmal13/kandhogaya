# iFXTrades OS — Security & Data Protection Model

**Document Version**: 1.0.0  
**Status**: APPROVED SPECIFICATION  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Location**: `/ifx-os/docs/SECURITY_MODEL.md`  

---

## 1. Core Security Tenets

1. **Zero Committed Secrets**: No API key, private token, database password, or webhook secret may ever enter source control or Git history.
2. **Privilege Isolation**: Client-facing code (Vite SPA) operates strictly under Supabase Row-Level Security (RLS) using `anon` credentials. Elevated operations (`SUPABASE_SERVICE_ROLE_KEY`) are restricted to protected server-side workers and the Express sovereign node.
3. **Defense in Depth**: Every external API boundary implements authentication, rate limiting, payload validation (via Zod), and cryptographic signature checks.

---

## 2. Environment & Credential Topology

```
┌────────────────────────────────────────────────────────────────────────┐
│                        PUBLIC CLIENT BUNDLE                            │
│  - VITE_SUPABASE_URL                                                   │
│  - VITE_SUPABASE_ANON_KEY                                              │
│  - VITE_STRIPE_PUBLISHABLE_KEY                                         │
│  Security Level: Publicly visible in browser scripts                   │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
                                    ▼ (No administrative secrets permitted)
┌────────────────────────────────────────────────────────────────────────┐
│                       SERVER / ISOLATED OS WORKERS                     │
│  - SUPABASE_SERVICE_ROLE_KEY (Bypasses RLS for automated ingest/writes)│
│  - DATABASE_URL (Direct Postgres connection string for migrations)     │
│  - JWT_SECRET (Auth token signing & validation)                        │
│  - GEMINI_API_KEY (AI reasoning & structured generation)               │
│  - STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET                           │
│  - RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET                               │
│  - TELEGRAM_BOT_TOKEN & TELEGRAM_CHANNEL_ID                            │
│  - WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID                    │
│  - LINKEDIN_CLIENT_ID & LINKEDIN_CLIENT_SECRET                         │
│  - REDIS_URL                                                           │
│  Security Level: Injected via deployment environment variables only    │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Database Access & Row-Level Security (RLS) Policies

All tables under the iFX OS (`ifx_events`, `ifx_event_sources`, `ifx_event_scores`, `ifx_content_variants`, `ifx_channel_publications`, `ifx_jobs`, `ifx_market_snapshots`, `ifx_economic_calendar`) strictly enforce PostgreSQL Row-Level Security:

### 3.1 Public Client Access Rules (`anon` & `authenticated`)
- **`ifx_events`**: `FOR SELECT USING (content_status = 'ready' AND processing_status = 'published')`. Public users can only read published canonical research.
- **`ifx_content_variants`**: `FOR SELECT USING (status = 'published')`.
- **`ifx_market_snapshots`**: `FOR SELECT USING (status != 'unavailable')`.
- **`ifx_economic_calendar`**: `FOR SELECT USING (true)`.
- **Zero Public Writes**: Public users (`anon` and `authenticated`) have **NO INSERT, UPDATE, or DELETE** privileges on any `ifx_*` table.

### 3.2 System & Admin Access Rules
- **OS Pipeline Workers**: Connect via `SUPABASE_SERVICE_ROLE_KEY`, granting full write and modification rights across all `ifx_*` tables.
- **Human Administrators**: Authenticated users possessing `role = 'admin'` in `public.users` can execute full CRUD operations on all `ifx_*` tables via admin dashboard policies:
  ```sql
  CREATE POLICY "Admin Full Access" ON ifx_events
    FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin'));
  ```
- **Private Schema Isolation**: Automation triggers and audit log pipelines execute inside the `private` schema with `SECURITY DEFINER` privileges, shielding internal procedures from client API injection.

---

## 4. Webhook Authentication & Ingress Security

Incoming webhooks (e.g. payment confirmations from Stripe/Razorpay, external news webhooks, incoming WhatsApp callbacks) must satisfy HMAC cryptographic signature verification:
1. **Stripe Webhooks (`/api/webhooks/payment`)**: Verified using `stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET)`.
2. **Meta / WhatsApp Webhooks**: Validated using `X-Hub-Signature-256` SHA-256 HMAC against `WHATSAPP_APP_SECRET`.
3. **Raw Body Buffering**: Webhook routes preserve raw unparsed request buffers (`express.raw({ type: 'application/json' })`) prior to JSON deserialization to enable bit-for-bit cryptographic verification.

---

## 5. Rate Limiting & Denial-of-Service Protection

Configured via `express-rate-limit` in `server-api/middleware/limiter.ts`:
- **Global Public Ingress**: Max 100 requests per 15-minute window per IP.
- **Sensitive Endpoints** (`/api/ai/advisor`, `/api/license/validate`, `/api/webinars/register`): Max 10 requests per 15-minute window per IP.
- **Supabase Proxy Caching**: GET requests to `/supabase-proxy/*` are cached for 15 seconds in Redis, absorbing DDoS traffic and mitigating database connection pool exhaustion.

---

## 6. Channel Authentication & Social Secret Management

- **Telegram**:
  - Uses HTTPS direct requests to `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/...`.
  - The token is loaded from `process.env.TELEGRAM_BOT_TOKEN` at server startup.
- **WhatsApp Business API**:
  - Cloud API bearer token authentication via `Authorization: Bearer ${WHATSAPP_ACCESS_TOKEN}`.
  - Periodic token rotation supported via environment updates.
- **LinkedIn**:
  - OAuth 2.0 3-legged authorization token stored securely and refreshed programmatically.

---

## 7. Sensitive Data Logging & PII Masking

The Pino logger (`server-api/config.ts`) and Sentry instrumentation enforce strict data scrubbing:
1. **Redacted Keys**: Authorization headers, Bearer tokens, passwords, credit card numbers, license keys, and API secrets are redacted in log outputs via Pino redact filters:
   `['req.headers.authorization', 'req.headers.cookie', '*.password', '*.token', '*.secret', '*.license_key']`.
2. **PII Protection**: User email addresses in error traces are partially masked (`j***@domain.com`).
3. **Audit Ledger**: Ingestion of sensitive payloads is recorded as an SHA-256 hash in `ifx_event_sources.payload_hash` rather than retaining plaintext sensitive credentials.

---

## 8. Ingestion Engine Security & SSRF Hardening (Phase 3)

The Phase 3 Ingestion Engine (`/ifx-os/engine/ingest/fetcher.ts`) treats all external web endpoints and fetched content as untrusted input:

1. **Strict Source Enclave**: The fetcher will ONLY issue HTTP requests to URLs that match approved entries in `SOURCE_REGISTRY`. Arbitrary user-provided or dynamically derived URLs are rejected immediately with `SOURCE_CONFIGURATION_ERROR`.
2. **SSRF & Private Network Blocking**:
   - Private IP address spaces are strictly rejected: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`.
   - Localhost and loopbacks are rejected: `127.0.0.0/8`, `localhost`, `::1`.
   - Cloud metadata endpoints are rejected: `169.254.169.254`, `metadata.google.internal`.
   - Protocols are restricted to `http:` and `https:`. Non-web schemes (`file:`, `gopher:`, `ftp:`, `data:`) are rejected.
3. **Payload Size Limits**: Responses exceeding `maxPayloadBytes` (default 10 MB) are aborted before full buffering to prevent memory exhaustion / XML zip-bomb attacks.
4. **HTML Sanitization**: All incoming HTML snippets in RSS titles and descriptions are stripped and entity-decoded via `stripHtml()`, preventing stored XSS before normalization.
5. **No Entity Expansion**: Parsers do not execute or expand arbitrary external entities (XXE safe).

