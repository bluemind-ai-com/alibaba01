const assert = require('node:assert/strict');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.TEST_SITE || 'http://127.0.0.1:5199';
const guestLine = { productKey: 'demo:offers:shawarma-menu', quantity: 2, selections: { exclusions: ['garlic'] } };
const savedLine = { productKey: 'demo:offers:falafel-menu', quantity: 1, selections: {} };

async function scenario(browser, existing) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  let loggedIn = false;
  let lines = existing ? [savedLine] : [];
  let mutations = 0;
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON();
    let status = 200;
    let data = {};
    if (path.endsWith('/auth/refresh')) {
      if (!loggedIn) status = 401;
      else data = { token: 'a'.repeat(64), expiresInSeconds: 28800, user: { role: 'customer', email: 'buyer@example.invalid' } };
    } else if (path.endsWith('/auth/login') || path.endsWith('/auth/register')) {
      loggedIn = true;
      status = path.endsWith('/register') ? 201 : 200;
      data = { token: 'a'.repeat(64), expiresInSeconds: 28800, user: { role: 'customer', email: 'buyer@example.invalid' } };
    } else if (path.endsWith('/my/profile')) {
      data = { profile: { email: 'buyer@example.invalid', display_name: 'Buyer', phone: null } };
    } else if (path.endsWith('/my/cart/mutations')) {
      mutations++;
      const index = lines.findIndex(line => line.productKey === body.line.productKey);
      if (index >= 0) lines[index] = { ...lines[index], quantity: lines[index].quantity + body.line.quantity };
      else lines.push(body.line);
      data = { lines };
    } else if (path.endsWith('/my/cart')) data = { lines };
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
  });
  await page.goto(`${base}/menu`);
  await page.evaluate(line => sessionStorage.setItem('alibaba.preview.demo-cart.v2', JSON.stringify([line])), guestLine);
  await page.reload();
  await page.locator('.menu-floating-order').click();
  await page.locator('.cart-drawer-primary').click();
  await page.locator('.auth-sheet.is-open').waitFor();
  await page.locator('.auth-sheet-close').click();
  await page.locator('.cart-drawer.is-open').waitFor();
  assert.equal(await page.locator('.cart-drawer-primary').isVisible(), true);
  await page.locator('.cart-drawer-primary').click();
  if (!existing) await page.getByRole('tab', { name: 'Skapa konto' }).click();
  await page.locator('.auth-sheet.is-open input[name=email]').fill('buyer@example.invalid');
  await page.locator('.auth-sheet.is-open input[name=password]').fill('testpassword');
  if (!existing) await page.locator('.auth-sheet.is-open input[name=passwordConfirmation]').fill('testpassword');
  await page.locator('.auth-sheet.is-open .auth-form .auth-submit').first().click();
  await page.waitForURL(/\/demo\/checkout/, { timeout: 15000 });
  assert.equal(lines.find(line => line.productKey === guestLine.productKey)?.quantity, 2);
  assert.deepEqual(lines.find(line => line.productKey === guestLine.productKey)?.selections, guestLine.selections);
  assert.equal(mutations, 1);
  if (existing) assert.equal(lines.find(line => line.productKey === savedLine.productKey)?.quantity, 1);
  assert.deepEqual(await page.evaluate(() => JSON.parse(sessionStorage.getItem('alibaba.preview.demo-cart.v2'))), []);
  await page.reload();
  await page.getByRole('heading', { name: 'Kassan' }).waitFor();
  assert.equal(mutations, 1);
  console.log(`${existing ? 'existing' : 'new'} customer checkout: PASS`);
  await context.close();
}

(async () => {
  const browser = await playwright[process.env.TEST_ENGINE || 'chromium'].launch({ headless: true, ...(process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    await scenario(browser, false);
    await scenario(browser, true);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
