/**
 * iFXTrades OS — Federal Reserve Source Parser (SRC-T1-FED-PRESS)
 * Location: /ifx-os/engine/ingest/parsers/federalReserve.ts
 */

import { ParsedSourceItem, RawSourcePayload, SourceParser } from '../types';
import { parseGenericRss } from './rss';

export class FederalReserveRssParser implements SourceParser {
  public readonly parserId = 'FederalReserveRssParser';

  canParse(payload: RawSourcePayload): boolean {
    return (
      payload.sourceId === 'SRC-T1-FED-PRESS' ||
      payload.sourceUrl.includes('federalreserve.gov') ||
      payload.rawText.includes('Federal Reserve')
    );
  }

  async parse(payload: RawSourcePayload): Promise<ParsedSourceItem[]> {
    const rawItems = parseGenericRss(payload.rawText);

    return rawItems.map(item => {
      // Fed links sometimes lack protocol or use CDATA
      let link = item.link;
      if (link && !link.startsWith('http')) {
        link = `https://www.federalreserve.gov${link.startsWith('/') ? '' : '/'}${link}`;
      }

      // Standardize pubDate to ISO 8601
      let pubDate = item.pubDate;
      if (pubDate) {
        try {
          const parsedDate = new Date(pubDate);
          if (!isNaN(parsedDate.getTime())) {
            pubDate = parsedDate.toISOString();
          }
        } catch {
          // Keep original
        }
      } else if (link) {
        const dateMatch = link.match(/(\d{4})(\d{2})(\d{2})/);
        if (dateMatch) {
          const [_, year, month, day] = dateMatch;
          pubDate = new Date(`${year}-${month}-${day}T18:00:00Z`).toISOString();
        }
      }

      return {
        ...item,
        link,
        pubDate: pubDate || payload.discoveredAt,
        author: 'Federal Reserve Board of Governors'
      };
    });
  }
}
