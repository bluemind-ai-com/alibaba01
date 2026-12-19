const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_SITE || 'http://127.0.0.1:5199';
const item = { productKey: 'demo:offers:shawarma-menu', quantity: 2, selections: {} };

async function scenario(browser, method, allowed) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  let lines = [item];
  const orders = [];
  let posts = 0;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const verb = route.request().method();
    let status = 200;
    let data = {};
    if (path.endsWith('/auth/refresh')) data = { token: 'a'.repeat(64), expiresInSeconds: 28800, user: { role: 'customer', email: 'mock@test.invalid' } };
    else if (path.endsWith('/my/profile')) data = { profile: { email: 'mock@test.invalid', display_name: 'Mock Test' } };
    else if (path.endsWith('/my/cart') && verb === 'GET') data = { lines };
    else if (path.endsWith('/my/cart/mutations')) { lines = []; data = { lines }; }
    else if (path.endsWith('/my/mock-payments/access')) data = { enabled: allowed };
    else if (path.endsWith('/my/mock-orders')) data = { orders };
    else if (path.endsWith('/my/orders')) data = { orders: [] };
    else if (path.endsWith('/my/mock-payments') && verb === 'POST') {
      posts++;
      const body = route.request().postDataJSON();
      assert.equal(body.method, method);
      assert.equal(body.lines[0].quantity, 2);
      assert.equal(JSON.stringify(body).includes('cardNumber'), false);
      const order = { reference: `DEMO-${'a'.repeat(36)}`, payment_method: method, fulfilment: 'pickup', lines: body.lines, total_ore: body.lines.reduce((sum, line) => sum + line.quantity * line.unitPriceOre, 0), created_at: new Date().toISOString(), demoOnly: true, paymentStatus: 'mock_succeeded' };
      orders.push(order);
      status = 201;
      data = { order };
    }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  });
  try {
    await page.goto(`${base}/demo/checkout`);
    await page.getByRole('heading', { name: 'Kassan' }).waitFor();
    const button = page.getByRole('button', { name: 'Slutför beställning' });
    if (!allowed) {
      await page.getByText('Beställning och betalning är inte tillgängliga för detta konto.').waitFor();
      assert.equal(await button.isDisabled(), true);
      assert.equal(posts, 0);
      return;
    }
    await page.getByText('Testläge · Ingen riktig betalning eller beställning skickas.').waitFor();
    await page.getByRole('radio', { name: 'Hämta själv' }).check();
    await page.locator(`input[name="payment-method"][value="${method}"]`).check();
    if (method === 'visa' || method === 'mastercard') {
      assert.equal(await page.getByLabel('Kortnummer').inputValue(), '0000 0000 0000 0000');
      assert.equal(await page.getByLabel('Kortnummer').getAttribute('readonly'), '');
    }
    await button.evaluate(element => { element.click(); element.click(); });
    await page.getByRole('heading', { name: 'Testbeställning bekräftad' }).waitFor();
    assert.equal(posts, 1);
    assert.equal(orders.length, 1);
    await page.getByRole('link', { name: 'Visa testhistorik' }).click();
    await page.getByText('Testbeställningar · Testläge').waitFor();
    assert.equal(await page.locator('.account-order-list a[href^="/demo/mock-order/"]').count(), 1);
  } finally { await page.close(); }
}

(async () => {
  const browser = await pw[process.env.TEST_ENGINE || 'chromium'].launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    await scenario(browser, 'swish', false);
    for (const method of ['swish', 'apple', 'google', 'visa', 'mastercard']) await scenario(browser, method, true);
    console.log('mock payment methods, account gate, deduplication and history: PASS');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
