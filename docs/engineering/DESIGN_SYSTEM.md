# IFXTrades Design System

Authoritative token rules live in `AGENTS.md` Section 4 and `docs/design/ORIGINAL_BRAND_AND_PRODUCT_EXPERIENCE.md`.

- **Dual Adaptive Themes:** Automatically follows OS `prefers-color-scheme` with manual override:
  - `data-theme="obsidian"`: Canvas `#05070B`, slate `#0B101B`, CTA `#D4AF37` → `#E6C25A` (`#05070B` ink), headings `#F8FAFC`, body `#D1D5DB`.
  - `data-theme="pearl"`: Canvas `#F5F7FB`, card `#FFFFFF`, border `rgba(15,23,42,0.09)`, antique champagne `#9A6F0C`/`#D4AF37`, headings `#0F172A`, body `#334155`.
- **Telemetry Colors:** Ice blue `#38BDF8`/`#0369A1`, emerald `#10B981`/`#047857`.
- **Typography:** `Plus Jakarta Sans` UI headings; `tabular-nums` on numeric prices, P&L, lot sizes, and countdowns.
- **Responsive Viewports Required:** `360x800`, `390x844`, `768x1024`, `1280x720`, `1440x900` with `0px` horizontal overflow.
- **Contrast:** `>= 4.5:1` in both themes; zero decorative grid noise or floating elements blocking primary actions.
