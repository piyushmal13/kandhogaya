import { chromium } from 'playwright';

const BASE_URL = (process.env.QA_BASE_URL || 'https://www.ifxtrades.com').replace(/\/$/, '');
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
  console.log('Starting headless browser QA across ' + ROUTES.length + ' routes on ' + BASE_URL + '...');
  const browser = await chromium.launch({ headless: true });
  const results = [];

  try {
    for (const route of ROUTES) {
      const page = await browser.newPage();
      const consoleErrors = [];
      const pageErrors = [];
      page.on('console', message => {
        if (message.type() === 'error') consoleErrors.push(message.text());
      });
      page.on('pageerror', error => pageErrors.push(error.message));

      try {
        const response = await page.goto(BASE_URL + route, {
          waitUntil: 'domcontentloaded',
          timeout: 30000
        });
        const status = response?.status() ?? 'no-response';
        const bodyText = (await page.locator('body').innerText().catch(() => '')).slice(0, 200000);
        const forbiddenHits = [...new Set(bodyText.match(/\b(CHIMERA|CHIMERA EA|ifxBTCBOT)\b/gi) || [])];
        const title = await page.title();

        const result = {
          route,
          status,
          title,
          consoleErrors: consoleErrors.length,
          consoleErrorSamples: consoleErrors.slice(0, 3),
          pageErrors,
          forbiddenHits,
          passed: status === 200 && pageErrors.length === 0 && forbiddenHits.length === 0
        };
        results.push(result);
        console.log('[' + (result.passed ? 'PASS' : 'FAIL') + '] ' + route + ' -> ' + status + '; page errors: ' + pageErrors.length + '; console errors: ' + consoleErrors.length + '; forbidden hits: ' + forbiddenHits.length);
      } catch (error) {
        results.push({ route, status: 'CRASH', error: error.message, passed: false });
        console.error('[FAIL] ' + route + ' -> ' + error.message);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }

  console.log('\n--- HEADLESS BROWSER QA SUMMARY ---');
  console.log(JSON.stringify(results, null, 2));
  if (results.some(result => !result.passed)) process.exit(1);
  console.log('All browser route smoke checks passed.');
}

runQA().catch(error => {
  console.error('Headless QA failed:', error);
  process.exit(1);
});
