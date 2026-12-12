# Authorized Public Market Data Configuration

The top-of-page ticker embeds TradingView's hosted ticker tape. TradingView's data FAQ identifies forex and crypto widget data as real-time. Individual instruments remain subject to provider availability and market sessions. FX markets close over the weekend. Prices and percentage changes stay within the provider widget.

The embed uses FX_IDC major currency pairs, OANDA precious metals and Bitstamp USD crypto pairs. It follows the site's resolved theme, preserves visible TradingView attribution, reserves header space on mobile, and offers retry when the script is blocked or loading times out. An iframe load confirms transport only. The widget reports instrument availability inside its frame.

Allow `https://s3.tradingview.com` in script-src and `https://www.tradingview-widget.com` in frame-src. Cloudflare, Express and Vercel policies carry these entries. No API key is needed for the embed.

The separate market JSON API retains the licensed Twelve Data path and uses ECB daily reference rates for missing FX quotes. Reference quotes preserve the fixing date and have no invented percentage change. Cache age is capped at seven days to accommodate weekends and holidays, concurrent refreshes share one request, and failed refreshes back off for one minute. Quotes and changes from different providers are never combined.

Research checked on 12 December 2026

- TradingView widget data and instrument restrictions — https://www.tradingview.com/widget-docs/faq/data/
- TradingView attribution and supported customization — https://www.tradingview.com/widget-docs/faq/general/
- Twelve Data free plan is for evaluation and excludes commercial use — https://support.twelvedata.com/en/articles/5332349-commercial-and-personal-usage
- ExchangeRate-API open access updates once per day — https://www.exchangerate-api.com/docs/free

For deployment verification, check the actual hosted widget at desktop and mobile widths in both themes, with external requests blocked, after retry, and after scrolling. Check a market-open session before claiming observed FX tick updates.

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

Set the authorization flag to `true` only after written redistribution permission. If that permission is not available, leave the flag unset/false and the ticker must remain unconfigured with no prices.

After changes, redeploy a preview environment first and verify all five response states without supplying synthetic test quotes to the production provider.
