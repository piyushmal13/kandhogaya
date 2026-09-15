/**
 * iFXTrades OS — Source Parsers Registry & Resolver
 * Location: /ifx-os/engine/ingest/parsers/index.ts
 */

import { RawSourcePayload, SourceParser } from '../types';
import { FederalReserveRssParser } from './federalReserve';
import { EcbRssParser } from './ecb';
import { ForexLiveRssParser } from './forexLive';
import { parseGenericRss } from './rss';

export * from './rss';
export * from './federalReserve';
export * from './ecb';
export * from './forexLive';

// Fallback Generic Parser implementing SourceParser
export class GenericRssParser implements SourceParser {
  public readonly parserId = 'GenericRssParser';

  canParse(): boolean {
    return true;
  }

  async parse(payload: RawSourcePayload) {
    return parseGenericRss(payload.rawText);
  }
}

const REGISTERED_PARSERS: SourceParser[] = [
  new FederalReserveRssParser(),
  new EcbRssParser(),
  new ForexLiveRssParser()
];

const fallbackParser = new GenericRssParser();

/**
 * Resolves the appropriate specialized parser for a source payload, falling back safely to generic RSS.
 */
export function getParserForSource(payload: RawSourcePayload): SourceParser {
  for (const parser of REGISTERED_PARSERS) {
    if (parser.canParse(payload)) {
      return parser;
    }
  }
  return fallbackParser;
}
