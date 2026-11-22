# Authorized Public Market Data Configuration

The public ticker uses the server-side Twelve Data adapter. It must never synthesize or substitute market prices.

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
