const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_SITE || 'http://127.0.0.1:5199';

(async () => {
  const browser = await pw[process.env.TEST_ENGINE || 'chromium'].launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    for (const customer of [false, true]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      await page.route('**/api/v1/**', async route => {
        const path = new URL(route.request().url()).pathname;
        const status = !customer && path.endsWith('/auth/refresh') ? 401 : 200;
        const data = path.endsWith('/auth/refresh') ? { token: 'a'.repeat(64), expiresInSeconds: 28800, user: { role: 'customer', email: 'error@example.invalid' } }
          : path.endsWith('/my/profile') ? { profile: { email: 'error@example.invalid', display_name: 'Error Test' } }
          : path.endsWith('/my/cart') ? { lines: [] } : {};
        await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
      });
      await page.goto(`${base}/missing-page`);
      await page.getByRole('heading', { name: 'Sidan kunde inte hittas' }).waitFor();
      await page.getByRole('button', { name: customer ? 'Till menyn' : 'Till startsidan' }).waitFor();
      assert.equal(await page.locator('.customer-bottom-nav').count(), customer ? 1 : 0);
      assert.equal(await page.locator('.app-header').count(), customer ? 0 : 1);
      if (customer) {
        await page.getByRole('button', { name: 'Till menyn' }).click();
        await page.waitForURL(/\/menu$/);
      }
      await page.close();
    }
    const recovery = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    let failed = true;
    await recovery.route(/\/assets\/DemoPreview-[^/]+\.js(?:\?.*)?$/, route => {
      if (failed) {
        return route.fulfill({ status: 503, contentType: 'text/javascript', headers: { 'cache-control': 'no-store' }, body: '' });
      }
      return route.continue();
    });
    await recovery.goto(`${base}/menu`);
    await recovery.getByRole('heading', { name: 'Hoppsan! Något gick fel.' }).waitFor();
    failed = false;
    await recovery.getByRole('button', { name: 'Försök igen' }).click();
    await recovery.locator('.demo-menu').waitFor();
    await recovery.close();
    console.log('guest and authenticated error layouts: PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
