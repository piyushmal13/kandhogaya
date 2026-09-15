/**
 * iFXTrades OS — European Central Bank Source Parser (SRC-T1-ECB-PRESS)
 * Location: /ifx-os/engine/ingest/parsers/ecb.ts
 */

import { ParsedSourceItem, RawSourcePayload, SourceParser } from '../types';
import { parseGenericRss } from './rss';

export class EcbRssParser implements SourceParser {
  public readonly parserId = 'EcbRssParser';

  canParse(payload: RawSourcePayload): boolean {
    return (
      payload.sourceId === 'SRC-T1-ECB-PRESS' ||
      payload.sourceUrl.includes('ecb.europa.eu') ||
      payload.rawText.includes('European Central Bank')
    );
  }

  async parse(payload: RawSourcePayload): Promise<ParsedSourceItem[]> {
    const rawItems = parseGenericRss(payload.rawText);

    return rawItems.map(item => {
      // Clean up common ECB feed double slash in URL: https://www.ecb.europa.eu//press/...
      let cleanLink = item.link.replace(/europa\.eu\/\/+/g, 'europa.eu/');
      if (!cleanLink.startsWith('http')) {
        cleanLink = `https://www.ecb.europa.eu${cleanLink.startsWith('/') ? '' : '/'}${cleanLink}`;
      }

      // Standardize pubDate if present
      let pubDate = item.pubDate;
      if (pubDate) {
        try {
          const parsedDate = new Date(pubDate);
          if (!isNaN(parsedDate.getTime())) {
            pubDate = parsedDate.toISOString();
          }
        } catch {
          // Keep original or fallback
        }
      }

      return {
        ...item,
        link: cleanLink,
        pubDate: pubDate || payload.discoveredAt,
        author: 'European Central Bank'
      };
    });
  }
}
