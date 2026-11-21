# IFXTrades Architectural & Brand Guardrails (v2 Institutional Hub)

## 1. Core Identity
IFXTrades (Est. 2018) is an **Institutional Forex Intelligence, Algorithmic Technology & B2B Broker Growth Infrastructure** company — NOT a retail forex broker, financial advisor, or signal seller.

## 2. Forbidden Broker-Clone Artifacts
Never introduce or restore any pages, components, navigation links, or copy resembling a retail brokerage:
- NO `/deposit`, `/withdraw`, `/kyc`, `/client-portal`, `/account-types`.
- NO fake wallet balances, leverage claims (e.g. 1:500), proprietary spread claims, or "Open Live Trading Account" broker-clone forms.
- Always include the clear non-broker disclaimer:
  *"IFXTrades is a financial technology, quantitative market research, and broker growth firm. We do not hold client funds, execute retail orders, or act as a broker-dealer."*

## 3. STRICT PUBLIC ANONYMITY RULE (Added Stage 8)
**NEVER introduce on any public page:**
- Personal founder names, photos, or individual bios.
- `/images/founder-expo.jpg` or any personal photo reference in components.
- Any copy that attributes IFXTrades' work to a named individual.
- Replace any founder-identity visual with the **Institutional Operations & Telemetry Terminal** card pattern used in `InstitutionalHero.tsx`.

The brand authority comes from:
- Global corporate desk footprint: **Dubai • Bangkok • London • Singapore | Est. 2018**
- Verifiable algorithmic telemetry: CHIMERA EA v2.0 metrics
- Zero-custody technical architecture: IFXTradesGateway.mq5

## 4. Visual Design System (Quiet Luxury Obsidian & Champagne Gold)
- **Primary Background:** `#06080D` (Deep Obsidian Black)
- **Elevated Surfaces / Cards:** `#0D121D` (Deep Navy Slate) with `1px solid rgba(212, 175, 55, 0.25)` borders and subtle champagne gold glow.
- **Primary Accent / CTAs:** `#D4AF37` (Metallic Champagne Gold) with `#06080D` high-contrast dark text on primary buttons.
- **Live Data / Telemetry Accents:** `#38BDF8` (Crisp Ice Blue) & `#10B981` (Emerald for positive telemetry).
- **Typography:** `#F8FAFC` (Pure Alabaster White) for headings, `#CBD5E1` (Crisp Silver) for body text. Zero low-contrast or muddy gray text.

## 5. Competitive Moat Positioning
- **Zero Master-Password Sharing:** Highlight `IFXTradesGateway.mq5` encrypted token bridge — traders never hand MT5 master passwords to any web app.
- **Prop-Firm Safe Telemetry:** Highlight `CHIMERA EA v2.0` (`<4.5%` Max Drawdown Prop-Safe Mode + Automated Macro News Kill-Switch) vs. high-drawdown retail bots.
- **Rebate-Subsidized $0/mo Access:** Algorithms are unlocked at `$0/mo` via vetted Execution Partners (or via the `$10 Starter Manual + App Pass`), eliminating $100–$1,000/mo SaaS fees.

## 6. Technical Architecture
- Modular React/TypeScript architecture, strict types, zero build warnings.
- Robust institutional mock and fallback handling when `.env` keys (Supabase, Groq, n8n) are absent so builds never fail.
- Preserve core infrastructure assets like `MT4MT5Bridge.tsx` and Supabase client bindings.
- Server-side `process.env` for all env vars; `import.meta.env` only in Vite client bundle.

## 7. Admin Control Plane Rules
- `/admin` route is stealth — never linked in public navigation, Navbar, or sitemap.
- All `/api/admin/manage/*` routes are protected by `x-admin-key` header matching `ADMIN_SECRET_KEY` env var.
- `ADMIN_SECRET_KEY` must be set in Vercel environment variables before production deployment.

## 8. Campaign Attribution
- All tracked short-links use `/go/:slug` server-side redirect pattern.
- Attribution parameters (`?ref=`, `?campaign=`, `?channel=`, `?sponsor=`) must be persisted via `src/lib/attribution.ts` and attached to every lead submission.
