const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_SITE || 'http://127.0.0.1:5199';

(async () => {
  const browser = await pw[process.env.TEST_ENGINE || 'chromium'].launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    let releaseCart;
    let cartRequests = 0;
    let delayCart = false;
    let failCart = false;
    await page.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/my/cart')) {
        cartRequests++;
        if (delayCart) await new Promise(resolve => { releaseCart = resolve; });
        return route.fulfill({ status: failCart ? 503 : 200, contentType: 'application/json', body: JSON.stringify({ lines: [{ productKey: 'demo:offers:shawarma-menu', quantity: 2, selections: {} }] }) });
      }
      const data = path.endsWith('/auth/refresh') ? { token: 'a'.repeat(64), expiresInSeconds: 28800, user: { role: 'customer', email: 'cached@example.invalid' } }
        : path.endsWith('/my/profile') ? { profile: { email: 'cached@example.invalid', display_name: 'Cached Customer' } } : {};
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    await page.goto(`${base}/`);
    await page.evaluate(async () => {
      const request = indexedDB.open('alibaba-customer-cart', 1);
      await new Promise((resolve, reject) => {
        request.onupgradeneeded = () => request.result.createObjectStore('carts', { keyPath: 'account' });
        request.onsuccess = resolve;
        request.onerror = reject;
      });
      const db = request.result;
      await new Promise((resolve, reject) => {
        const transaction = db.transaction('carts', 'readwrite');
        transaction.objectStore('carts').put({ account: 'cached@example.invalid', lines: [{ productKey: 'demo:offers:shawarma-menu', quantity: 2, selections: {} }], pending: [] });
        transaction.oncomplete = resolve;
        transaction.onerror = reject;
      });
      db.close();
    });
    delayCart = true;
    await page.reload();
    await page.goto(`${base}/cart`);
    await page.locator('.customer-cart-items li').waitFor();
    assert.equal(await page.locator('.customer-cart-controls output').innerText(), '2');
    assert.equal(await page.locator('.customer-cart-quantity').evaluate(element => getComputedStyle(element).borderRadius), '999px');
    assert.equal(await page.locator('.customer-cart-checkout button').innerText(), 'Till kassan');
    assert.equal(await page.locator('.customer-cart-checkout button').isDisabled(), true);
    assert.equal(await page.getByText('Hämtar din varukorg…').count(), 0);
    assert.ok(cartRequests >= 1);
    const requestsAfterLoad = cartRequests;
    await page.locator('.customer-bottom-nav a[href="/menu"]').click();
    await page.locator('.customer-bottom-nav a[href="/cart"]').click();
    assert.equal(cartRequests, requestsAfterLoad, 'navigation does not repeat cart fetch');
    failCart = true;
    delayCart = false;
    releaseCart();
    await page.getByRole('button', { name: 'Försök igen' }).waitFor();
    assert.equal(await page.locator('.customer-cart-controls output').innerText(), '2');
    failCart = false;
    await page.getByRole('button', { name: 'Försök igen' }).click();
    await page.getByRole('button', { name: 'Försök igen' }).waitFor({ state: 'hidden' });
    assert.equal(await page.locator('.customer-cart-controls output').innerText(), '2');
    assert.equal(await page.locator('.customer-cart-checkout button').isEnabled(), true);
    console.log('cached cart, delayed API, retry, and navigation: PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
