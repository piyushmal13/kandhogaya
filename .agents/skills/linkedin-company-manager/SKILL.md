---
name: linkedin-company-manager
description: Official IFXTrades LinkedIn Company Page manager playbook. Enforces company organization publishing (never personal profiles), daily original /blog/<slug> publishing + verified HTTP 200 URL checks, native /rest/posts Article Card embedding, anti-slop LinkedIn Rest escaping, and IFXTrades Company Profile CTAs.
---

# IFXTrades LinkedIn Company Page Manager

## 1. Hard Safety & Identity Constraints
1. **Company Organization ONLY:** Publish exclusively via `urn:li:organization:...` or the configured Company Webhook. Personal profile URNs (`urn:li:person:...`) must always be blocked.
2. **Never Post Dead Links:** Before ANY LinkedIn dispatch (REST or Webhook), run a live verification check confirming the target `https://www.ifxtrades.com/blog/<slug>` (or `/intelligence/<slug>`) exists in the backend store AND resolves cleanly. If an unverified or broken slug is encountered, resolve to today's verified live `/blog/<slug>` or `https://www.ifxtrades.com/blog`.
3. **Never Escape Inside URLs or Leave Trailing Punctuation:** Strip trailing sentence punctuation `[.,;:!?)]` before holding URLs in `escapeLinkedInRestText`, and attach LinkedIn native `content.article` metadata (`source`, `title`, `description`) whenever a `websiteUrl` is included so LinkedIn renders an active, clickable card rather than unparsed plain text.

## 2. Daily Blog -> LinkedIn Publishing Loop
1. Generate and publish 1 original daily IFXTrades blog entry (`generated_blog_drafts` + `seo_news_articles` + `content_posts`) targeting high-intent FX/Gold/Quant topics cleanly mapped to `/blog/<slug>`.
2. Build the LinkedIn Company edition from today's verified blog slug (with UTM attribution `utm_source=linkedin&utm_medium=company_page&utm_campaign=daily_blog`) rather than stale hardcoded files.
3. Structure every LinkedIn post for dwell time and credibility:
   - Line 1: Crisp thesis or empirical observation (no clickbait, no "It's not X, it's Y").
   - Body: 2–3 short paragraphs covering regime context, quantitative risk math (`<4.5%` drawdown / execution telemetry), and trader preparation.
   - Company Profile & Read CTA block: Clean direct link to the live blog edition + `Follow IFXTrades: https://www.linkedin.com/company/ifxtrades/` + 3–4 focused hashtags (`#Forex #RiskManagement #QuantitativeFinance #IFXTrades`).
4. Deduplicate edition revisions via `linkedin_edition:<edition_id>:r<revision>` and `linkedin_daily:<YYYY-MM-DD>`.
