# Authorized Public Market Data Configuration

The top-of-page quote strip moves automatically and refreshes the same-origin market data every 15 seconds while the page is visible. It displays only quotes marked live by the API with a source timestamp under 60 seconds old. A valid cached quote can bridge a brief outage until that same expiry. Daily FX fixes and delayed quotes remain available to other API consumers.

The separate market JSON API retains the licensed Twelve Data path and uses ECB daily reference rates for missing FX quotes. Reference quotes preserve the fixing date and have no invented percentage change. Cache age is capped at seven days to accommodate weekends and holidays, concurrent refreshes share one request, and failed refreshes back off for one minute. Quotes and changes from different providers are never combined.

Real-time FX sources reviewed on 12 December 2026:

- Twelve Data Forex API v2 streams mid-prices over WebSocket and offers extended weekend coverage. Public display and raw API redistribution have separate licensing terms. https://support.twelvedata.com/en/articles/12520817-forex-api-v2
- Finnhub lists redistribution and FX WebSocket coverage under its commercial agreement. https://finnhub.io/pricing-startups-and-enterprise
- TrueFX permits redistribution of its unchanged widget and reserves the underlying prices. https://truefx.com/truefx-terms-and-conditions
- ExchangeRate-API open access publishes one daily rate set. https://www.exchangerate-api.com/docs/free

The existing quota-limited REST adapter is not a streaming service. For intraday FX, confirm public display and delivery rights for the required pairs and the intended weekend pricing. Use a shared server-side stream so site traffic does not multiply provider subscriptions.

For deployment verification, check both themes at desktop and mobile widths, empty and cached starts, and a blocked market API. Verify FX tick movement only after an authorized intraday feed is configured and the market is open.

## Required production variables

| Variable | Required value / meaning |
|---|---|
| `TWELVEDATA_API_KEY` | Server-only Twelve Data credential. Never use a `VITE_` prefix. |
| `TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED` | Exact string `true` only after public redistribution rights are contractually confirmed. |
| `TWELVEDATA_DELAY_SECONDS` | Optional provider delay declaration; defaults to 900 seconds. |
| `TWELVEDATA_REFRESH_INTERVAL_SECONDS` | Optional refresh interval; adapter enforces a minimum 900 seconds. |
| `TWELVEDATA_MAX_SYMBOLS_PER_REFRESH` | Optional batch cap; adapter enforces a maximum of 8 symbols. |

## Response states

- `live`: a genuine source quote with no effective delay.
- `delayed`: a genuine quote whose provider/source timestamp has a positive delay.
- `stale_cache`: an authentic previously retrieved quote retained after refresh failure, quota exhaustion or an expired refresh window, and still within the configured maximum stale age.
- `unconfigured`: provider key missing or redistribution authorization is not exactly `true`. Prices are null. A database snapshot must not override this state.
- `unavailable`: no usable quote or no eligible cache exists. Price is null.

The in-process cache is not a distributed quota lock across serverless instances. The current eight-symbol/15-minute guard is per runtime instance; production-wide provider quota enforcement requires a shared atomic store before scale-out.

## Vercel configuration

Add secrets to the appropriate Vercel environments only after verifying the provider contract:

```bash
vercel env add TWELVEDATA_API_KEY production
vercel env add TWELVEDATA_PUBLIC_REDISTRIBUTION_AUTHORIZED production
vercel env add TWELVEDATA_DELAY_SECONDS production
vercel env add TWELVEDATA_REFRESH_INTERVAL_SECONDS production
vercel env add TWELVEDATA_MAX_SYMBOLS_PER_REFRESH production
```

Set the authorization flag to `true` only after written redistribution permission. If that permission is not available, leave the flag unset/false and the ticker continues to show fresh quotes from its configured sources.

After changes, redeploy a preview environment first and verify all five response states without supplying synthetic test quotes to the production provider.
