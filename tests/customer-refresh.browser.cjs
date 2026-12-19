const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5193';
const token = 'a'.repeat(64);

(async () => {
  const browserType = process.env.BROWSER_TYPE === 'webkit' ? pw.webkit : pw.chromium;
  const browser = await browserType.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    let refreshes = 0;
    let offline = false;
    await page.route('**/api/v1/**', route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/v1/auth/refresh') {
        refreshes++;
        assert.equal(request.method(), 'POST');
        assert.match(request.headers()['content-type'], /application\/json/);
        assert.equal(request.postData(), null);
        return offline ? route.abort('failed') : route.fulfill({ json: { token, expiresInSeconds: 900, user: { role: 'customer', email: 'test@example.invalid' } } });
      }
      if (path === '/api/v1/my/profile') {
        assert.equal(request.headers().authorization, `Bearer ${token}`);
        return route.fulfill({ json: { profile: { email: 'test@example.invalid', display_name: 'Test' } } });
      }
      if (path === '/api/v1/my/orders') return route.fulfill({ json: { orders: [] } });
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto(`${base}/account`);
    await page.getByRole('heading', { name: 'Mitt konto' }).waitFor();
    assert.equal(refreshes, 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('alibaba-restaurant-session')), null);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('alibaba-restaurant-session')), null);
    offline = true;
    await page.reload();
    await page.getByRole('button', { name: 'Försök igen' }).waitFor();
    assert.equal(await page.getByRole('heading', { name: 'Logga in' }).count(), 0);
    offline = false;
    await page.getByRole('button', { name: 'Försök igen' }).click();
    await page.getByRole('heading', { name: 'Mitt konto' }).waitFor();
    await context.close();

    const legacy = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'alibaba-restaurant-session', value: JSON.stringify({ token: 'b'.repeat(64), expiresAt: Date.now() + 600000 }) }] }] } });
    const migrated = await legacy.newPage();
    let exchanged = false;
    await migrated.route('**/api/v1/**', route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path === '/api/v1/auth/refresh') {
        assert.equal(request.headers().authorization, `Bearer ${'b'.repeat(64)}`);
        exchanged = true;
        return route.fulfill({ json: { token, expiresInSeconds: 900, user: { role: 'customer', email: 'test@example.invalid' } } });
      }
      if (path === '/api/v1/my/profile') return route.fulfill({ json: { profile: { email: 'test@example.invalid', display_name: 'Test' } } });
      return route.fulfill({ status: 404, json: {} });
    });
    await migrated.goto(`${base}/account`);
    await migrated.getByRole('heading', { name: 'Mitt konto' }).waitFor();
    assert.equal(exchanged, true);
    assert.equal(await migrated.evaluate(() => localStorage.getItem('alibaba-restaurant-session')), null);
    await legacy.close();
  } finally { await browser.close(); }
  console.log('Customer refresh browser checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
