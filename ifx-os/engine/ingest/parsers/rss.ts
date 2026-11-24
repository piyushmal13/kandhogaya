/**
 * iFXTrades OS — Deterministic Generic RSS / XML Parser
 * Location: /ifx-os/engine/ingest/parsers/rss.ts
 */

import { ParsedSourceItem } from '../types';

/**
 * Strips CDATA envelopes and decodes standard XML character entities.
 */
export function cleanXmlString(raw: string): string {
  if (!raw) return '';
  let cleaned = raw;

  // Unpack all CDATA blocks
  cleaned = cleaned.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');

  // Decode standard XML entities
  cleaned = cleaned
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));

  return cleaned.trim();
}

/**
 * Safely extracts the inner text of a single XML tag from a block.
 */
export function extractTagContent(xmlBlock: string, tagName: string): string | null {
  const regex = new RegExp(`<${tagName}(?:\\s+[^>]*)*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = xmlBlock.match(regex);
  if (!match) return null;
  return cleanXmlString(match[1]);
}

/**
 * Extracts attribute values from a specific tag (e.g. url from <enclosure url="...">).
 */
export function extractAttribute(xmlBlock: string, tagName: string, attrName: string): string | null {
  const regex = new RegExp(`<${tagName}\\s+[^>]*?${attrName}=["']([^"']+)["']`, 'i');
  const match = xmlBlock.match(regex);
  return match ? match[1].trim() : null;
}

/**
 * Extracts all matching tags as an array of strings (e.g. multiple <category> tags).
 */
export function extractAllTagContents(xmlBlock: string, tagName: string): string[] {
  const regex = new RegExp(`<${tagName}(?:\\s+[^>]*)*>([\\s\\S]*?)<\\/${tagName}>`, 'gi');
  const results: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(xmlBlock)) !== null) {
    const text = cleanXmlString(match[1]);
    if (text) results.push(text);
  }
  return results;
}

/**
 * Strips HTML markup tags and reduces excess whitespace for plain-text extraction.
 */
export function stripHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Deterministically parses standard RSS 2.0 and Atom feeds into structured items.
 */
export function parseGenericRss(xmlText: string): ParsedSourceItem[] {
  if (!xmlText || typeof xmlText !== 'string') {
    return [];
  }

  // 1. Locate all <item> or <entry> blocks
  const itemRegex = /<(?:item|entry)(?:[\s>][\s\S]*?)<\/(?:item|entry)>/gi;
  const items: ParsedSourceItem[] = [];
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xmlText)) !== null) {
    const itemXml = match[0];

    try {
      // Title
      const title = extractTagContent(itemXml, 'title') || '';

      // Link (handle standard <link>text</link> and Atom <link href="..."/>)
      let link = extractTagContent(itemXml, 'link') || '';
      if (!link) {
        link = extractAttribute(itemXml, 'link', 'href') || '';
      }

      // GUID / ID
      const guid = extractTagContent(itemXml, 'guid') || extractTagContent(itemXml, 'id') || undefined;

      // Date (handle <pubDate>, <dc:date>, <updated>, <published>)
      const pubDate =
        extractTagContent(itemXml, 'pubDate') ||
        extractTagContent(itemXml, 'dc:date') ||
        extractTagContent(itemXml, 'published') ||
        extractTagContent(itemXml, 'updated') ||
        undefined;

      // Description & Full Content
      const description = extractTagContent(itemXml, 'description') || undefined;
      const content =
        extractTagContent(itemXml, 'content:encoded') ||
        extractTagContent(itemXml, 'content') ||
        description ||
        undefined;

      // Categories
      const categories = extractAllTagContents(itemXml, 'category');

      // Author / Creator
      const author = extractTagContent(itemXml, 'dc:creator') || extractTagContent(itemXml, 'author') || undefined;

      // Media Enclosures and Image Candidate Extraction
      let imageUrl: string | undefined = undefined;
      const enclosureUrl = extractAttribute(itemXml, 'enclosure', 'url');
      const enclosureType = extractAttribute(itemXml, 'enclosure', 'type');
      if (enclosureUrl && (!enclosureType || enclosureType.toLowerCase().startsWith('image/'))) {
        imageUrl = enclosureUrl;
      }
      if (!imageUrl) {
        const mediaContentUrl = extractAttribute(itemXml, 'media:content', 'url');
        if (mediaContentUrl) imageUrl = mediaContentUrl;
      }
      if (!imageUrl) {
        const mediaThumbUrl = extractAttribute(itemXml, 'media:thumbnail', 'url');
        if (mediaThumbUrl) imageUrl = mediaThumbUrl;
      }
      if (!imageUrl && (description || content)) {
        const imgMatch = (content || description || '').match(/<img\s+[^>]*?src=["']([^"']+)["']/i);
        if (imgMatch && imgMatch[1] && !imgMatch[1].includes('feedburner') && !imgMatch[1].includes('tracker')) {
          imageUrl = imgMatch[1];
        }
      }

      // Only accept items that possess at least a title and a link or GUID
      if (title.length > 0 && (link.length > 0 || guid)) {
        items.push({
          title,
          link: link || guid || '',
          guid,
          pubDate,
          description,
          content,
          categories: categories.length > 0 ? categories : undefined,
          author,
          imageUrl,
          rawItemXml: itemXml
        });
      }
    } catch {
      // Safely ignore individual malformed items without discarding the rest of the feed
      continue;
    }
  }

  return items;
}
