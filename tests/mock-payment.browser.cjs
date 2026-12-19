const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const site = process.env.TEST_SITE || 'http://127.0.0.1:5199';

(async () => {
  const browser = await pw.chromium.launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const journey = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const journeyPayments = [];
    await journey.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.includes('payment') || path.includes('orders')) journeyPayments.push(path);
      await route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Unauthenticated' }) });
    });
    await journey.goto(site);
    await journey.evaluate(() => sessionStorage.setItem('alibaba.preview.demo-cart.v2', JSON.stringify([{ productKey: 'demo:offers:shawarma-menu', quantity: 2, selections: {} }])));
    await journey.goto(`${site}/demo/checkout`);
    await journey.getByRole('link', { name: 'Testa betalflödet' }).click();
    await journey.getByRole('radio', { name: 'Hämta själv' }).check();
    await journey.locator('input[name="payment-method"][value="swish"]').check();
    await journey.getByRole('button', { name: 'Slutför beställning' }).click();
    await journey.getByRole('heading', { name: 'Testbetalning genomförd' }).waitFor();
    assert.deepEqual(journeyPayments, []);
    assert.equal(JSON.parse(await journey.evaluate(() => sessionStorage.getItem('alibaba.preview.demo-cart.v2')))[0].quantity, 2);
    await journey.close();
    for (const method of ['swish', 'apple', 'google', 'visa', 'mastercard']) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
      const paymentRequests = [];
      await page.route('**/api/v1/**', async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.includes('payment') || path.includes('orders')) paymentRequests.push(path);
        const data = path.endsWith('/auth/refresh') ? { error: 'Unauthenticated' } : {};
        await route.fulfill({ status: path.endsWith('/auth/refresh') ? 401 : 200, contentType: 'application/json', body: JSON.stringify(data) });
      });
      try {
        await page.goto(`${site}/demo/payment-simulation`);
        await page.getByRole('heading', { name: 'Kassan' }).waitFor();
        await page.getByText('Testläge · Ingen riktig betalning eller beställning skickas. Varukorgen ändras inte.').waitFor();
        await page.getByRole('radio', { name: 'Hämta själv' }).check();
        await page.locator(`input[name="payment-method"][value="${method}"]`).check();
        if (method === 'visa' || method === 'mastercard') {
          assert.equal(await page.getByLabel('Kortnummer').inputValue(), '0000 0000 0000 0000');
          assert.equal(await page.getByLabel('Kortnummer').getAttribute('readonly'), '');
        }
        const button = page.getByRole('button', { name: 'Slutför beställning' });
        await button.evaluate(element => { element.click(); element.click(); });
        await page.getByRole('heading', { name: 'Testbetalning genomförd' }).waitFor();
        assert.equal(new URL(page.url()).pathname, '/demo/payment-simulation/confirmation');
        assert.deepEqual(paymentRequests, []);
        assert.equal(await page.locator('.payment-demo-meta dd').count(), 4);
      } finally { await page.close(); }
    }
    console.log('Production payment simulation: five methods, readonly card preview, no payment API: PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
