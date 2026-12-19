const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE || 'http://127.0.0.1:5199';

(async () => {
  const browser = await pw.chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const paymentRequests = [];
    await page.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.includes('payment') || path.includes('orders')) paymentRequests.push(path);
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Unauthenticated' }) });
    });
    await page.goto(site);
    await page.evaluate(() => sessionStorage.setItem('alibaba.preview.demo-cart.v2', JSON.stringify([{ productKey: 'demo:offers:shawarma-menu', quantity: 2, selections: {} }])));
    await page.goto(`${site}/demo/payment-simulation`);
    await page.getByRole('heading', { name: 'Kassan' }).waitFor();
    await page.getByText('Testläget är inte tillgängligt för detta konto. Ingen beställning har skapats.').waitFor();
    await page.getByRole('radio', { name: 'Hämta själv' }).check();
    for (const method of ['swish', 'apple', 'google', 'visa', 'mastercard']) {
      await page.locator(`input[name="payment-method"][value="${method}"]`).check();
      assert.equal(await page.getByRole('button', { name: 'Slutför beställning' }).isDisabled(), true);
    }
    assert.equal(new URL(page.url()).pathname, '/demo/payment-simulation');
    assert.equal(paymentRequests.includes('/api/v1/my/mock-payments'), false);
    console.log('Unauthorized mock checkout cannot show success or create an order: PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
