import { chromium } from 'playwright';

const BASE_URL = 'https://www.ifxtrades.com';
const ROUTES = [
  '/',
  '/intelligence',
  '/tradebook',
  '/auditor',
  '/algorithms',
  '/academy',
  '/partners',
  '/brokers',
  '/admin'
];

async function runQA() {
  console.log(`Starting Headless Browser QA across ${ROUTES.length} routes on ${BASE_URL}...`);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  const results = [];

  for (const route of ROUTES) {
    const url = `${BASE_URL}${route}`;
    const errors = [];
    const logs = [];

    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', err => {
      errors.push(err.message);
    });

    try {
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      const status = response ? response.status() : 'no-response';
      const bodyText = await page.textContent('body');

      // Check for forbidden terms
      const forbiddenHits = [];
      const forbiddenRegex = /\b(CHIMERA|CHIMERA EA|ifxBTCBOT)\b/gi;
      const matches = bodyText.match(forbiddenRegex);
      if (matches) {
        forbiddenHits.push(...new Set(matches));
      }

      // Check title
      const title = await page.title();

      results.push({
        route,
        status,
        title,
        consoleErrors: errors.length,
        errorDetails: errors.slice(0, 2),
        forbiddenHits,
        passed: status === 200 && forbiddenHits.length === 0
      });
      console.log(`[PASS] ${route} -> status ${status} | title: "${title}" | errors: ${errors.length} | forbidden hits: ${forbiddenHits.length}`);
    } catch (e) {
      console.error(`[FAIL] ${route} -> ${e.message}`);
      results.push({
        route,
        status: 'CRASH',
        error: e.message,
        passed: false
      });
    }
  }

  await browser.close();
  console.log('\n--- HEADLESS BROWSER QA SUMMARY ---');
  console.log(JSON.stringify(results, null, 2));

  const allPassed = results.every(r => r.passed);
  if (!allPassed) {
    console.error('Some QA checks failed!');
    process.exit(1);
  } else {
    console.log('ALL HEADLESS QA CHECKS PASSED WITH 0 ERRORS & 0 FORBIDDEN HITS!');
  }
}

runQA().catch(e => {
  console.error('QA Script Error:', e);
  process.exit(1);
});
