# IFXTrades Platform Overhaul — Technical Roadmap

## Executive Summary

Transform `www.ifxtrades.com` into a world-class, mobile-first, autonomous trading intelligence platform for retail traders. Zero AI aesthetics, logo-free brand identity (text-only), live market data via free APIs (±10–15 min latency), TradingView restricted to calculators, intelligent news analysis, advanced multi-persona CRM, and strategically placed ad slots.

## Phase 1: Immediate UI/UX & De-branding (Weeks 1–2)

### 1.1 Logo Removal (COMPLETED ✅)
- Removed main IFXTrades brand logo from `Footer.tsx` — text-only identity (`IFX<span class="text-[#D4AF37]">Trades</span>`)
- Cleared `logoUrl` in `branding.ts`
- Partner/sponsor logo upload preserved in `PartnerLogos.tsx` (third-party brands remain promotable)
- Deployed to `www.ifxtrades.com`

### 1.2 AI Aesthetic Removal (COMPLETED ✅)
- Removed `InteractiveSymbolChart` from Home hero section
- Removed all `ExplainWithAiButton` components
- Removed "AI scenario breakdowns", "AI Desk", "AI explainer" from copy/keywords
- Home now reads as institutional market intelligence, not synthetic AI

### 1.3 Mobile-First Responsive Overhaul (IN PROGRESS)
- Audit all pages for fixed widths, non-responsive grids, overflow issues
- Convert all `lg:grid-cols` to `md:`/`sm:` fallbacks with `grid-cols-1` base
- Ensure all charts, tables, and modals stack vertically on mobile
- Add `overflow-x-auto` to all data tables (broker matrix, journal)
- Touch-friendly tap targets (≥44px)
- Test across iOS Safari, Android Chrome, desktop Chrome/Firefox

### 1.4 Home Page User Flow Optimization
- Hero: clear value prop → $10 Tradebook CTA → Live News → Broker Matrix → Research → Calculators → Custom Algo
- Remove chart widget from hero (replaced with market positioning summary)
- High-conversion CTA buttons with champagne gold (`#D4AF37`) primary, obsidian (`#06080D`) text

## Phase 2: Data Engineering — Live Market Feed (Weeks 2–3)

### 2.1 Free Live Market Data (COMPLETED ✅)
- `ifx-os/website/market/freeForexProvider.ts` — ExchangeRate.Host free feed (no API key)
- `marketAdapter.ts` — falls back to free provider when Twelve Data not configured
- FX/metals now show `status: 'live'` instead of `reference_rate`
- BTC served by Binance fallback
- ±10–15 min latency acceptable per requirements

### 2.2 Remove "Market Data Unavailable" States
- Replace empty states with last-known cache from Supabase `market_data` table
- Stale-cache indicator (`status: 'stale_cache'`) instead of "unavailable"
- Auto-retry on visibility change and 60s interval

### 2.3 Intelligent News Agent
- Semantic analysis layer on top of `freeNewsWireService`
- Each news event gets: market impact assessment, affected symbols, trader actionability score, journaling prompts
- Store enriched analysis in Supabase `news_analysis` table
- Real-time journaling integration: news → trade idea → journal entry pipeline

## Phase 3: Chart Management (Weeks 3–4)

### 3.1 Remove TradingView from All Non-Calculator Pages
- Home hero: already removed
- TradingJournal replay modal: replace with lightweight-charts canvas (already uses lightweight-charts)
- Auditor, Algorithms, MacroStrategyMatrix: remove TradingView references from copy (text mentions only, no widgets)
- PartnerLogos: remove TradingView from backup partners list

### 3.2 Single TradingView Widget in Calculators Only
- `CalculatorsHub.tsx`: add one TradingView light widget container
- Widget shows the symbol being calculated (EURUSD, XAUUSD, etc.)
- Lazy-load only when calculators tab is active
- Responsive: stacks below calculator form on mobile

## Phase 4: Advanced Multi-Persona CRM (Weeks 4–6)

### 4.1 CRM Personas
- **CEO**: Pipeline health, revenue forecast, conversion funnel, partner performance
- **Market Maker**: Execution quality, spread monitoring, liquidity venue stats, slippage analysis
- **Business Developer**: IB partner onboarding, campaign attribution, lead scoring, commission tracking
- **Designer/Developer**: Feature usage, A/B test results, performance metrics, bug triage

### 4.2 CRM Features
- Kanban board (DualKanbanCrm → enhanced)
- Lead scoring with automatic stage progression
- Email/Telegram/WhatsApp integration
- Campaign management with UTM attribution
- Exportable reports (PDF/CSV)
- Role-based access control

### 4.3 Technical Stack
- Supabase `leads`, `campaigns`, `execution_partners`, `webinar_sponsors` tables (already exist)
- Real-time subscriptions for live updates
- Optimistic updates for Kanban drag-and-drop

## Phase 5: Ad Placement Strategy (Weeks 5–6)

### 5.1 Strategic Ad Slots (Non-Intrusive)
- **Top liquidity bar**: 1 sponsored broker bar (already exists as `top_liquidity_bar`)
- **News feed inline**: 1 sponsor card per 5 news articles (max)
- **Calculator sidebar**: 1 broker card (desktop only, hidden on mobile)
- **Journal sidebar**: 1 partner card (desktop only)
- **Footer**: No ads (premium footer space)

### 5.2 Ad Quality Controls
- Clear "Sponsored" labeling on every slot
- No pop-ups, no interstitials, no auto-play media
- Ads labeled with regulator tags and spread benchmarks
- Impression/click telemetry via `/api/ads/telemetry`

## Phase 6: Scalability & Autonomy (Weeks 6–8)

### 6.1 Serverless Parity
- Every endpoint in `server.ts` identically registered in `api/index.ts` (already enforced)
- `verify-api-route-parity.mjs` runs in CI

### 6.2 Error Resilience
- Zero unhandled errors: all external I/O wrapped in try/catch
- Deterministic fallbacks for missing env vars
- Standard JSON API response envelope

### 6.3 Free-Tier Cost Optimization
- ExchangeRate.Host (free) instead of Twelve Data
- Binance (free) for BTC
- Supabase free tier for database
- Vercel Hobby for hosting
- ECB (free) for reference rates as tertiary fallback

## Success Metrics
- **Mobile**: 100% of pages pass mobile-friendly test
- **Performance**: LCP < 2.5s, CLS < 0.1 on all pages
- **Data**: Zero "Market Data Unavailable" states; live prices for all 8 instruments
- **Conversion**: Clear CTA path from hero → Tradebook → Payment
- **Compliance**: Non-broker disclaimer visible on all pages; no AI/generative claims

---

*This roadmap is the implementation plan. Execution begins with Phase 1.3 (mobile responsiveness) and Phase 2.2 (remove unavailable states).*
