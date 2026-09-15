# iFXTrades OS — Multi-Channel Distribution Strategy

**Document Version**: 1.0.0  
**Status**: APPROVED SPECIFICATION  
**Phase**: Phase 2 — Architecture Specification & Data Contracts  
**Location**: `/ifx-os/docs/CHANNEL_STRATEGY.md`  

---

## 1. Editorial Philosophy: Anti-Cross-Posting Rule

**Never blindly cross-post identical text across different channels.**

A single master canonical intelligence event in `ifx_events` serves as the factual bedrock. However, each destination channel addresses distinct user mindsets, technical formats, and attention spans:
- **Website**: Comprehensive, archivable, high-context institutional research and macroeconomic data tables.
- **Telegram**: Ultra-low-latency, real-time intelligence alerts and actionable summaries for active trading desks.
- **WhatsApp**: Premium, concise, high-value broadcasts (morning brief, high-impact alerts) adhering to strict Meta template policies.
- **LinkedIn**: Thought leadership, macro analysis, institutional commentary, and industry education for fund managers and corporate treasurers.
- **Instagram**: Visual storytelling, multi-slide educational carousels, and script concepts for short-form market breakdowns.
- **Email**: Formatted executive daily/weekly briefing delivered directly to client inboxes.

---

## 2. Channel Specifications & Execution Contracts

### 2.1 Website Intelligence & Research (`/blog`, `/research`)
- **Primary Purpose**: The permanent, canonical home of institutional research, deep macro analysis, and SEO discovery.
- **Audience Persona**: Institutional allocators, prop firm risk officers, quantitative traders, hedge fund analysts.
- **Tone & Voice**: Authoritative, analytical, rigorous, restrained, Bloomberg/Financial Times caliber.
- **Structure**:
  - Clear H1 Headline (no clickbait).
  - Executive Fact Matrix (Actual vs Forecast vs Prior).
  - Analytical Breakdown (Facts separated from Interpretation).
  - Market Scenarios (Bull / Bear / Baseline impacts across FX, Yields, Gold).
  - Correlated Instruments Table.
- **Technical Formatting**: Clean semantic HTML / Markdown, schema.org `Article` / `NewsArticle` markup, OpenGraph social cards, canonical URL tags.
- **Frequency**: Continuous coverage of all events with `impact_score >= 5.0` (estimated 4–12 articles daily).

---

### 2.2 Telegram Channel (`@iFXTradesIntel`)
- **Primary Purpose**: Instant real-time transmission of high-impact macroeconomic releases and central-bank policy moves.
- **Audience Persona**: Active desk traders, algorithmic strategy runners, currency portfolio managers requiring immediate notification.
- **Tone & Voice**: Urgent, factual, telegraphic, zero fluff.
- **Format Example**:
  ```text
  🔴 BREAKING: US CPI (YoY) Prints at 3.1% vs 2.9% Forecast

  • Actual: 3.1% | Forecast: 2.9% | Previous: 3.4%
  • Core CPI (MoM): +0.4% (Hotter than expected)
  • Immediate Reaction: USD surge across G10; Gold (XAUUSD) drops $18 to $2,382; US 10Y Yield spikes 7bps.
  • Institutional Takeaway: September rate cut probabilities re-priced from 85% down to 54%.

  Full Desk Research: https://ifxtrades.com/blog/us-cpi-surge-reprices-fed-pivot-9a2f1c8e
  ```
- **Technical Constraints**: Telegram HTML formatting (`<b>`, `<i>`, `<code>`, `<a href>`). Maximum 1,024 characters for media captions; max 4,096 for text messages.
- **Anti-Spam / Threshold**: Only dispatch events with `impact_score >= 7.0` to preserve signal-to-noise ratio. Maximum 8 alerts per trading day.

---

### 2.3 WhatsApp Business Broadcasts
- **Primary Purpose**: High-touch, direct-to-device executive communication for VIP institutional clients and registered members.
- **Audience Persona**: Desk heads, family office managers, retail quant subscribers who check WhatsApp over social media.
- **Tone & Voice**: Executive, polished, respectful of personal messaging space.
- **Delivery Modalities**:
  1. **Daily Morning Briefing** (07:00 local market time): Key economic events scheduled today, overnight moves, central bank speakers.
  2. **Exceptional High-Impact Alert** (Only for `impact_score >= 8.5`, such as emergency Fed rate cuts or hot NFP/CPI surprises).
  3. **Daily Evening Wrap** (18:00 local market time): Day's macro summary and tomorrow's liquidity watch.
- **Technical Constraints**: Must use pre-approved Meta WhatsApp Business API Cloud templates. Plain text with standard WhatsApp Markdown (`*bold*`, `_italics_`, `~strikethrough~`). Must strictly separate one-way broadcast alerts from interactive community support.
- **Anti-Spam / Threshold**: Hard limit of **3 broadcast messages per 24-hour cycle per subscriber** to prevent opt-outs and phone number quality downgrades.

---

### 2.4 LinkedIn Institutional Thought Leadership
- **Primary Purpose**: Build long-term brand authority, credibility, and organic B2B client acquisition among institutional market participants.
- **Audience Persona**: Quantitative researchers, broker executives, liquidity providers, financial advisors, fintech founders.
- **Tone & Voice**: Intellectually sophisticated, macro-thematic, educational, industry-reflective.
- **Content Topics**:
  - Why central bank balance sheet unwinding matters for FX forward liquidity.
  - Cross-market correlations between US Treasury 2Y/10Y curve and USD/JPY carry trades.
  - Quantitative execution metrics and the fallacy of retail "99% win-rate" claims.
- **Formatting**: 250–500 words, clean paragraph spacing, 3–4 focused hashtags (`#QuantitativeFinance #MacroEconomics #ForexMarket #Liquidity`).
- **Frequency**: 1 to 2 high-quality posts daily during active business hours (09:00–17:00 EST).

---

### 2.5 Instagram Visual & Educational Content
- **Primary Purpose**: Democratize institutional quantitative thinking, capture younger market professionals, and funnel engaged traders to the education and intelligence platform.
- **Audience Persona**: Aspiring algorithmic traders, university finance students, modern retail traders seeking institutional substance over get-rich-quick scams.
- **Tone & Voice**: Visual, punchy, visually stunning, educational, demystifying complex concepts.
- **Content Formats**:
  1. **Multi-Slide Educational Carousels (5–7 slides)**:
     - *Slide 1 (Hook)*: "Why the Fed's Favorite Inflation Metric Just Panicked Wall Street."
     - *Slides 2–5*: Data charts, breakdown of goods vs services inflation, currency impact.
     - *Slide 6*: What institutional desks are watching next.
     - *Slide 7 (CTA)*: "Read the full quantitative briefing on ifxtrades.com/blog."
  2. **Reel / Short-Form Video Scripts (30–60s)**:
     - Written scripts ready for voiceover and video generation via the media pipeline.
- **Technical Separation**: Visual rendering is executed by the decoupled media worker (`generate_image` / ComfyUI pipeline) rather than polluting the core text processing engine.

---

### 2.6 Email Briefings (Subscribers & Registered Leads)
- **Primary Purpose**: High-conversion newsletter nurturing for registered CRM leads (`public.leads`).
- **Format**: Responsive HTML template matching the iFXTrades institutional dark aesthetic (`#050505` background, `#00A3FF` accents).
- **Cadence**:
  - Daily Morning Note (Monday through Friday).
  - Weekly Macro Preview (Sunday evening before market open).
- **Metrics Tracked**: Open rate, CTR to website research archive, unsubscribe rate.
