const assert = require('node:assert/strict');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.TEST_SITE || 'http://127.0.0.1:5199';

async function check(engine, customer) {
  const browser = await playwright[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await page.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname;
      const data = path.endsWith('/auth/refresh') ? { token: 'a'.repeat(64), expiresInSeconds: 900, user: { role: 'customer', email: 'sticky@example.invalid' } }
        : path.endsWith('/my/profile') ? { profile: { email: 'sticky@example.invalid', display_name: 'Sticky Test', phone: null } }
          : path.endsWith('/my/cart') ? { lines: [] } : {};
      await route.fulfill({ status: customer || !path.endsWith('/auth/refresh') ? 200 : 401, contentType: 'application/json', body: JSON.stringify(data) });
    });
    await page.goto(`${base}/menu`);
    const tabs = page.locator('.demo-category-tabs');
    await tabs.waitFor();
    const top = await tabs.evaluate(element => getComputedStyle(element).top);
    assert.equal(parseFloat(top), customer ? 0 : 56, `${engine}: wrong sticky offset`);
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForFunction(() => document.querySelector('.demo-category-tabs')?.classList.contains('is-stuck'));
    const state = await tabs.evaluate(element => ({ y: element.getBoundingClientRect().top, background: getComputedStyle(element).backgroundColor, border: getComputedStyle(element).borderBottomWidth }));
    assert.ok(Math.abs(state.y - parseFloat(top)) <= 1, `${engine}: tabs not pinned`);
    assert.notEqual(state.background, 'rgba(0, 0, 0, 0)');
    if (customer) assert.equal(state.border, '1px');
    await tabs.locator('a').nth(1).click();
    await page.waitForFunction(() => document.querySelector('.demo-category-tabs a:nth-child(2)')?.getAttribute('aria-current') === 'location');
    const headingTop = await page.locator('[data-menu-section]').nth(1).evaluate(element => element.getBoundingClientRect().top);
    assert.ok(headingTop >= parseFloat(top) + 35, `${engine}: category heading covered`);
    await page.close();
    console.log(`${engine} ${customer ? 'customer' : 'guest'}: sticky categories PASS`);
  } finally { await browser.close(); }
}

(async () => { for (const engine of ['chromium', 'webkit']) for (const customer of [false, true]) await check(engine, customer); })().catch(error => { console.error(error); process.exitCode = 1; });
