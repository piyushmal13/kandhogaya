# IFXTrades Security Invariants

1. **Tenant & Account Isolation:** Never trust client-supplied user IDs or geo headers for authorization. Logout/user-switch purges in-memory React account state (`TradingJournal.tsx`); `handleSelectAccount` guards stale async responses with monotonic epoch + user ID check. Legacy guest drafts are quarantined losslessly (`guestDraftQuarantine.ts`).
2. **Cache Isolation:** All `/sb/*` proxy paths and empty `/api/intelligence/candles` responses use `Cache-Control: no-store` (and auth/REST strip conflicting CDN cache headers).
3. **Secret Hygiene:** `.env` / `.env.local` are strictly ignored. `strategyStaticRules.ts` masks API keys, AWS/OpenAI/Groq/Google/GitHub tokens, JWTs, PEM private keys, DB URL credentials, and unquoted secret assignments before output/LLM calls.
4. **Input Bounds & Error Hygiene:** Strategy Auditor rejects `>200,000` char payloads with HTTP `413` and does not leak raw `err.message` on `500`.
5. **MCP Security:** `POST /api/mcp` validates browser `Origin` headers (`403` on disallowed origins; absent `Origin` allowed for CLI/desktop MCP clients), rejects non-object `params`/`arguments` (`400`/`-32602`), and returns `202` on id-less notifications/`ping`. Wire `authenticate` middleware before adding any non-public tool.
6. **Admin & Kill Switches:** `/admin` requires `x-admin-key`. Broadcasting respects `BROADCAST_AUTO_LIVE`, `BROADCAST_KILL_SWITCH`, and `IFX_GLOBAL_KILL_SWITCH`.
7. **Database Staging Gate:** Execute `docs/STAGING_RLS_VERIFICATION_PLAN.md` (`C1`-`C10`) against isolated staging Supabase before claiming staging RLS verification.
