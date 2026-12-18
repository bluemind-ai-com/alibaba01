const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5190';
const token = 'a'.repeat(64);
const key = 'alibaba-restaurant-session';

async function mockApi(page) {
  await page.route('https://alibaba-backend-p1zo.onrender.com/api/v1/**', route => {
    const request = route.request();
    if (request.url().endsWith('/my/profile')) {
      assert.equal(request.headers().authorization, `Bearer ${token}`);
      return route.fulfill({ json: { profile: { email: 'test@example.invalid', display_name: 'Test' } } });
    }
    if (request.url().endsWith('/my/orders')) return route.fulfill({ json: { orders: [] } });
    if (request.url().endsWith('/auth/logout')) return route.fulfill({ json: { success: true } });
    return route.fulfill({ status: 404, json: {} });
  });
}

(async () => {
  const browser = await pw.chromium.launch({ headless: true, executablePath: process.env.BROWSER_EXECUTABLE });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await mockApi(page);
    await page.goto(base);
    await page.evaluate(({ key, token }) => localStorage.setItem(key, JSON.stringify({ token, expiresAt: Date.now() + 60_000 })), { key, token });
    await page.reload();
    await page.waitForURL('**/menu');
    assert.equal(await page.locator('.customer-bottom-nav').count(), 1);
    assert.equal(await page.locator('.app-header').count(), 0);
    const state = await context.storageState();
    await context.close();

    const reopened = await browser.newContext({ storageState: state, viewport: { width: 390, height: 844 } });
    const reopenedPage = await reopened.newPage();
    await mockApi(reopenedPage);
    await reopenedPage.goto(base);
    await reopenedPage.waitForURL('**/menu');
    assert.equal(await reopenedPage.locator('.customer-bottom-nav').count(), 1);
    assert.equal(await reopenedPage.locator('.app-header').count(), 0);
    for (const [href, heading] of [['/cart', 'Varukorg'], ['/notifications', 'Aviseringar'], ['/account', 'Mitt konto']]) {
      await reopenedPage.locator(`.customer-bottom-nav a[href="${href}"]`).click();
      await reopenedPage.waitForURL(`**${href}`);
      await reopenedPage.getByRole('heading', { name: heading, exact: true }).first().waitFor();
      assert.equal(await reopenedPage.locator(`.customer-bottom-nav a[href="${href}"][aria-current="page"]`).count(), 1);
      assert.equal(await reopenedPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
    await reopenedPage.goBack();
    await reopenedPage.waitForURL('**/notifications');
    assert.equal(await reopenedPage.locator('.customer-bottom-nav a[aria-current="page"]').count(), 1);
    await reopenedPage.goto(`${base}/account`);
    await reopenedPage.locator('.account-logout').click();
    await reopenedPage.waitForURL(base + '/');
    assert.equal(await reopenedPage.evaluate(key => localStorage.getItem(key), key), null);
    await reopened.close();

    const expired = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: key, value: JSON.stringify({ token, expiresAt: 1 }) }] }] } });
    const expiredPage = await expired.newPage();
    await mockApi(expiredPage);
    await expiredPage.goto(base);
    await expiredPage.locator('.app-header').waitFor();
    assert.equal(await expiredPage.evaluate(key => localStorage.getItem(key), key), null);
    await expired.close();
  } finally {
    await browser.close();
  }
  console.log('Customer session persistence checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
