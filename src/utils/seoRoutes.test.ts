import { describe, expect, it } from 'vitest';
import { injectMetaTags } from './seoRoutes';

describe('pre-rendered route titles', () => {
  it('replaces an attributed template title for each route', () => {
    const template = '<!doctype html><html><head><title data-rh="true">Homepage title</title></head><body><div id="root"></div></body></html>';
    const journal = injectMetaTags(template, '/journal');
    const algorithms = injectMetaTags(template, '/algorithms');

    expect(journal).toMatch(/<title>Tradebook Pro[^<]*<\/title>/);
    expect(algorithms).toMatch(/<title>[^<]*Algorithm[^<]*<\/title>/i);
    expect(journal).not.toContain('Homepage title');
    expect(algorithms).not.toContain('Homepage title');
    expect(journal.match(/<title\b/gi)).toHaveLength(1);
  });
});
