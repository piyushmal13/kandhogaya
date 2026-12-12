// Compatibility exports for callers of the former keyless ExchangeRate.Host feed.
// ECB publishes daily reference rates with an explicit fixing date.
export {
  ForexReferenceRateProvider as FreeForexProvider,
  defaultForexReferenceRateProvider as freeForexProvider,
} from './forexReferenceRateProvider';
