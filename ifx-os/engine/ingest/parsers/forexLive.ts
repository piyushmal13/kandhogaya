/**
 * iFXTrades OS — ForexLive Source Parser (SRC-T2-FOREXLIVE)
 * Location: /ifx-os/engine/ingest/parsers/forexLive.ts
 */

import { ParsedSourceItem, RawSourcePayload, SourceParser } from '../types';
import { parseGenericRss, stripHtml } from './rss';

export class ForexLiveRssParser implements SourceParser {
  public readonly parserId = 'ForexLiveRssParser';

  canParse(payload: RawSourcePayload): boolean {
    return (
      payload.sourceId === 'SRC-T2-FOREXLIVE' ||
      payload.sourceUrl.includes('forexlive.com') ||
      payload.rawText.includes('forexlive.com')
    );
  }

  async parse(payload: RawSourcePayload): Promise<ParsedSourceItem[]> {
    const rawItems = parseGenericRss(payload.rawText);

    return rawItems.map(item => {
      // Strip any raw HTML advertisement anchors or residual markup from description/content
      const cleanDescription = item.description ? stripHtml(item.description) : undefined;
      const cleanContent = item.content ? stripHtml(item.content) : cleanDescription;

      let pubDate = item.pubDate;
      if (pubDate) {
        try {
          const parsed = new Date(pubDate);
          if (!isNaN(parsed.getTime())) {
            pubDate = parsed.toISOString();
          }
        } catch {
          // Keep original
        }
      }

      return {
        ...item,
        description: cleanDescription,
        content: cleanContent,
        pubDate: pubDate || payload.discoveredAt,
        author: item.author || 'ForexLive'
      };
    });
  }
}
