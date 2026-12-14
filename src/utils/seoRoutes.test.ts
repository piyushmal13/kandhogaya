import { describe, expect, it } from 'vitest';
import { injectMetaTags, normalizeSeoPath, routeMetaMap } from './seoRoutes';
import { siteNavigationSchema } from './structuredData';

const BASE_TEMPLATE =
  '<!doctype html><html lang="en"><head><title data-rh="true">Homepage title</title></head><body><div id="root"></div></body></html>';

const FORBIDDEN_PATTERNS =
  /\b(?:CHIMERA EA|CHIMERA|ifxBTCBOT|QuantX|Equinix|NY4\s*\/?\s*LD4|sub-millisecond|Sub-12ms|guaranteed returns|guaranteed profit|Micro News)\b/i;

describe('pre-rendered route titles & canonical safety', () => {
  it('replaces an attributed template title for each route', () => {
    const journal = injectMetaTags(BASE_TEMPLATE, '/journal');
    const algorithms = injectMetaTags(BASE_TEMPLATE, '/algorithms');

    expect(journal).toMatch(/<title>Tradebook Pro[^<]*<\/title>/);
    expect(algorithms).toMatch(/<title>[^<]*Algorithm[^<]*<\/title>/i);
    expect(journal).not.toContain('Homepage title');
    expect(algorithms).not.toContain('Homepage title');
    expect(journal.match(/<title\b/gi)).toHaveLength(1);
  });

  it('normalizes trailing slashes, duplicate slashes, query strings, and origins cleanly', () => {
    expect(normalizeSeoPath('/')).toBe('/');
    expect(normalizeSeoPath('///')).toBe('/');
    expect(normalizeSeoPath('/journal/')).toBe('/journal');
    expect(normalizeSeoPath('/journal///?utm_source=ai#pricing')).toBe('/journal');
    expect(normalizeSeoPath('https://www.ifxtrades.com/ar/academy/')).toBe('/ar/academy');

    const rootHtml = injectMetaTags(BASE_TEMPLATE, '/');
    const trailingJournal = injectMetaTags(BASE_TEMPLATE, '/journal/?ref=test');
    const trailingLocale = injectMetaTags(BASE_TEMPLATE, '/zh-hans/academy/');

    expect(rootHtml).toContain('<link rel="canonical" href="https://www.ifxtrades.com" />');
    expect(trailingJournal).toContain('<link rel="canonical" href="https://www.ifxtrades.com/journal" />');
    expect(trailingLocale).toContain('<link rel="canonical" href="https://www.ifxtrades.com/zh-hans/academy" />');
  });

  it('embeds extractable GEO factual authority, discovery links, and compliance across core routes', () => {
    const home = injectMetaTags(BASE_TEMPLATE, '/');
    expect(home).toContain('Est. 2018');
    expect(home).toContain('$10');
    expect(home).toContain('Track 01');
    expect(home).toContain('India, UAE, Thailand, Singapore, the UK, the US, and Europe');
    expect(home).toContain('We do not hold client funds, execute retail orders, or act as a broker-dealer.');
    expect(home).toContain('href="https://www.ifxtrades.com/llms.txt"');
    expect(home).toContain('href="/pricing.md"');
    expect(home).toContain('href="/sitemap.xml"');
    expect(home).toContain('FAQPage');

    const corePaths = [
      '/',
      '/journal',
      '/intelligence',
      '/calendar',
      '/calculators',
      '/calculators/lot',
      '/calculators/lot/xauusd',
      '/auditor',
      '/algorithms',
      '/academy',
      '/webinars',
      '/blog',
      '/brokers',
      '/partners',
      '/pricing',
      '/about',
    ];

    for (const p of corePaths) {
      const rendered = injectMetaTags(BASE_TEMPLATE, p);
      expect(rendered).toContain('<meta name="robots" content="index,follow" />');
      expect(rendered).toContain(`<link rel="canonical" href="https://www.ifxtrades.com${p === '/' ? '' : p}" />`);
      expect(rendered).toContain('<h1>');
      expect(rendered).not.toMatch(FORBIDDEN_PATTERNS);
    }
  });

  it('does not push unfinished localized hreflang alternates on English routes and marks localized stub hubs noindex,follow', () => {
    const home = injectMetaTags(BASE_TEMPLATE, '/');
    expect(home).toContain('<link rel="alternate" hreflang="en" href="https://www.ifxtrades.com" />');
    expect(home).toContain('<link rel="alternate" hreflang="x-default" href="https://www.ifxtrades.com" />');
    expect(home).not.toContain('hreflang="de"');
    expect(home).not.toContain('hreflang="fr"');
    expect(home).not.toContain('hreflang="es"');
    expect(home).not.toContain('hreflang="ar"');
    expect(home).not.toContain('hreflang="hi"');
    expect(home).not.toContain('hreflang="zh-Hans"');

    const deHome = injectMetaTags(BASE_TEMPLATE, '/de');
    expect(deHome).toContain('<html lang="de" dir="ltr">');
    expect(deHome).toContain('<meta name="robots" content="noindex,follow" />');

    const arAcademy = injectMetaTags(BASE_TEMPLATE, '/ar/academy/');
    expect(arAcademy).toContain('<html lang="ar" dir="rtl">');
    expect(arAcademy).toContain('<meta name="robots" content="noindex,follow" />');
    expect(arAcademy).toContain('<link rel="alternate" hreflang="en" href="https://www.ifxtrades.com/academy" />');
    expect(arAcademy).toContain('<link rel="alternate" hreflang="ar" href="https://www.ifxtrades.com/ar/academy" />');
    expect(arAcademy).toContain('<link rel="alternate" hreflang="zh-Hans" href="https://www.ifxtrades.com/zh-hans/academy" />');
    expect(arAcademy).toContain('<link rel="alternate" hreflang="hi" href="https://www.ifxtrades.com/hi/academy" />');
    expect(arAcademy).toContain('<link rel="alternate" hreflang="x-default" href="https://www.ifxtrades.com/academy" />');
  });

  it('aligns top-4 Google Sitelinks hierarchy across pre-render nav and SiteNavigationElement schema', () => {
    const home = injectMetaTags(BASE_TEMPLATE, '/');
    expect(home).toContain(
      '<nav aria-label="Primary sections">\n' +
        '    <a href="/journal">Tradebook Pro</a>\n' +
        '    <a href="/intelligence">Market Intelligence</a>\n' +
        '    <a href="/academy">Trading Academy</a>\n' +
        '    <a href="/calculators">Forex Calculators</a>'
    );

    const navSchema = siteNavigationSchema();
    expect(navSchema.itemListElement.slice(0, 4).map((el) => ({
      position: el.position,
      name: el.name,
      url: el.url,
    }))).toEqual([
      { position: 1, name: 'Tradebook Pro', url: 'https://www.ifxtrades.com/journal' },
      { position: 2, name: 'Market Intelligence', url: 'https://www.ifxtrades.com/intelligence' },
      { position: 3, name: 'Trading Academy', url: 'https://www.ifxtrades.com/academy' },
      { position: 4, name: 'Forex Calculators', url: 'https://www.ifxtrades.com/calculators' },
    ]);
  });

  it('keeps all routeMetaMap entries free of forbidden branding terms', () => {
    for (const [routePath, meta] of Object.entries(routeMetaMap)) {
      const combined = `${routePath} ${meta.title} ${meta.h1 || ''} ${meta.description} ${meta.keywords}`;
      expect(combined).not.toMatch(FORBIDDEN_PATTERNS);
    }
  });
});
