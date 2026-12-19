const assert = require('node:assert/strict');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.TEST_SITE || 'http://127.0.0.1:5199';
const paths = ['/', '/menu', '/cart', '/notifications', '/account', '/account/profile', '/account/orders', '/account/active-order', '/account/addresses', '/account/favorites', '/account/notifications', '/account/security', '/about', '/contact', '/missing-page'];

async function check(engine, width, customer) {
  const browser = await playwright[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: width < 600, hasTouch: width < 900 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname;
      const data = path.endsWith('/auth/refresh') ? { token: 'a'.repeat(64), expiresInSeconds: 900, user: { role: 'customer', email: 'audit@example.invalid' } }
        : path.endsWith('/my/profile') ? { profile: { email: 'audit@example.invalid', display_name: 'Audit', phone: null } }
          : path.endsWith('/my/cart') ? { lines: [] } : path.endsWith('/my/orders') ? { orders: [] } : {};
      await route.fulfill({ status: customer || !path.endsWith('/auth/refresh') ? 200 : 401, contentType: 'application/json', body: JSON.stringify(data) });
    });
    for (const path of paths.filter(path => !process.env.TEST_PATH || path === process.env.TEST_PATH)) {
      try {
        await page.goto(`${base}${path}`);
        await page.locator('main h1').first().waitFor({ timeout: 10000 });
      } catch (error) {
        const body = await page.locator('body').innerText().catch(() => '[page unavailable]');
        throw new Error(`${engine} ${width}px ${customer ? 'customer' : 'guest'} ${path}: ${error.message}; body=${body.slice(0, 300)}; errors=${errors.join('; ')}`);
      }
      if (path === '/' && customer) assert.equal(new URL(page.url()).pathname, '/menu', `${engine}: restored customer did not reach menu`);
      const geometry = await page.evaluate(() => ({ body: document.body.scrollWidth, viewport: innerWidth, height: document.querySelector('main')?.getBoundingClientRect().height ?? 0 }));
      assert.ok(geometry.body <= geometry.viewport + 1, `${engine} ${width}px ${customer ? 'customer' : 'guest'} ${path}: horizontal overflow ${geometry.body}`);
      assert.ok(geometry.height > 0, `${path}: empty main`);
    }
    assert.deepEqual(errors, [], `${engine} ${width}px ${customer ? 'customer' : 'guest'}: page errors`);
    console.log(`${engine} ${width}px ${customer ? 'customer' : 'guest'}: ${process.env.TEST_PATH ? 1 : paths.length} routes PASS`);
  } finally { await browser.close(); }
}

(async () => { for (const [engine, width] of [['chromium', 390], ['webkit', 390], ['chromium', 768], ['chromium', 1280]]) for (const customer of [false, true]) {
  if (process.env.TEST_ENGINE && process.env.TEST_ENGINE !== engine) continue;
  if (process.env.TEST_CUSTOMER && process.env.TEST_CUSTOMER !== String(customer)) continue;
  await check(engine, width, customer);
} })().catch(error => { console.error(error); process.exitCode = 1; });
