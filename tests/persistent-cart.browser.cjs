const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5199';
const serverCarts = new Map();
const seen = new Map();

async function openPage(browser, account) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await context.route('**/api/v1/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const json = body => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
    if (path === '/api/v1/auth/refresh') return json({ token: 'a'.repeat(64), expiresInSeconds: 900, user: { role: 'customer', email: account } });
    if (path === '/api/v1/my/profile') return json({ profile: { email: account, display_name: account, phone: null } });
    if (path === '/api/v1/my/cart') return json({ lines: serverCarts.get(account) ?? [], version: 1 });
    if (path === '/api/v1/my/cart/mutations') {
      const mutation = JSON.parse(request.postData());
      const handled = seen.get(account) ?? new Set();
      let lines = serverCarts.get(account) ?? [];
      if (!handled.has(mutation.requestId)) {
        handled.add(mutation.requestId);
        if (mutation.type === 'add') lines = [...lines, mutation.line];
        if (mutation.type === 'setQuantity') lines = lines.map(line => JSON.stringify([line.productKey, Object.entries(line.selections).sort()]) === mutation.key ? { ...line, quantity: mutation.quantity } : line);
        if (mutation.type === 'remove') lines = lines.filter(line => JSON.stringify([line.productKey, Object.entries(line.selections).sort()]) !== mutation.key);
        serverCarts.set(account, lines);
        seen.set(account, handled);
      }
      return json({ lines, version: handled.size });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto(`${base}/cart`);
  await page.getByRole('heading', { name: 'Varukorg' }).waitFor();
  await page.getByText('Hämtar din varukorg…').waitFor({ state: 'hidden' });
  return { context, page };
}

(async () => {
  const engine = process.env.BROWSER_ENGINE || 'chromium';
  const browser = await pw[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    if (engine === 'webkit') serverCarts.set('one@test.invalid', [{ productKey: 'demo:offers:shawarma-menu', quantity: 1, selections: { extras: ['hot'], exclusions: ['pickles'] } }]);
    const first = await openPage(browser, 'one@test.invalid');
    if (engine !== 'webkit') {
      assert.equal(await first.page.locator('.customer-cart-items li').count(), 0);
      await first.page.locator('.customer-bottom-nav').getByRole('link', { name: /Meny/ }).click();
      await first.page.locator('.demo-product-row-button').first().click();
      await first.page.locator('.demo-sheet-purchase .demo-primary').click();
      await first.page.waitForFunction(() => document.querySelector('.customer-bottom-nav')?.textContent?.includes('1'));
      await first.page.waitForFunction(() => !document.querySelector('.demo-product-sheet'));
      await first.page.waitForTimeout(300);
    }
    assert.equal(serverCarts.get('one@test.invalid')?.length, 1);
    await first.context.close();

    const second = await openPage(browser, 'one@test.invalid');
    await second.page.locator('.customer-cart-items li').first().waitFor();
    assert.equal(await second.page.locator('.customer-cart-controls output').innerText(), '1');
    if (engine === 'webkit') assert.match(await second.page.locator('.customer-cart-copy').innerText(), /Extra stark sås.*Utan pickles/s);
    await second.page.getByRole('button', { name: /Öka antal/ }).click();
    await second.page.waitForFunction(() => document.querySelector('.customer-cart-controls output')?.textContent === '2');
    await second.page.waitForTimeout(300);
    assert.equal(serverCarts.get('one@test.invalid')[0].quantity, 2);
    await second.context.setOffline(true);
    await second.page.getByRole('button', { name: /Öka antal/ }).click();
    assert.equal(await second.page.locator('.customer-cart-controls output').innerText(), '3');
    assert.equal(serverCarts.get('one@test.invalid')[0].quantity, 2);
    await second.page.waitForTimeout(300);
    await second.page.close();
    await second.context.setOffline(false);
    const reopened = await second.context.newPage();
    await reopened.goto(`${base}/cart`);
    await reopened.getByRole('heading', { name: 'Varukorg' }).waitFor();
    await reopened.waitForFunction(() => document.querySelector('.customer-cart-controls output')?.textContent === '3');
    await reopened.waitForTimeout(300);
    assert.equal(serverCarts.get('one@test.invalid')[0].quantity, 3);
    await second.context.close();

    const other = await openPage(browser, 'two@test.invalid');
    assert.equal(await other.page.locator('.customer-cart-items li').count(), 0);
    await other.context.close();
  } finally { await browser.close(); }
  console.log('Customer cart account persistence and isolation passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
