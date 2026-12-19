const assert = require('node:assert/strict');
const playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const base = process.env.TEST_SITE || 'http://127.0.0.1:5199';
const paths = ['/menu', '/cart', '/notifications', '/account'];
const pairs = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];

async function run(engine) {
  const browser = await playwright[engine].launch({ headless: true, ...(engine === 'chromium' && process.env.BROWSER_EXECUTABLE ? { executablePath: process.env.BROWSER_EXECUTABLE } : {}) });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    let profileRequests = 0;
    await page.route('**/api/v1/**', async route => {
      const path = new URL(route.request().url()).pathname;
      let data = {};
      if (path.endsWith('/auth/refresh')) data = { token: 'a'.repeat(64), expiresInSeconds: 28800, user: { role: 'customer', email: 'navigation@example.invalid' } };
      else if (path.endsWith('/my/profile')) { profileRequests++; data = { profile: { email: 'navigation@example.invalid', display_name: 'Navigation Test', phone: null } }; }
      else if (path.endsWith('/my/cart')) data = { lines: [] };
      else if (path.endsWith('/my/orders')) data = { orders: [] };
      else if (path.endsWith('/my/notifications')) data = { notifications: [] };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    await page.goto(`${base}/menu`);
    await page.locator('.demo-menu').waitFor();
    const nav = page.locator('.customer-bottom-nav');
    await nav.waitFor();
    const handle = await nav.elementHandle();
    const initial = await nav.evaluate(element => ({ background: getComputedStyle(element).backgroundColor, rect: element.getBoundingClientRect().toJSON() }));
    for (const [from, to] of pairs.flatMap(([a, b]) => [[a, b], [b, a]])) {
      await nav.locator(`a[href="${paths[from]}"]`).click();
      await page.waitForURL(new RegExp(`${paths[from]}$`));
      await nav.locator(`a[href="${paths[to]}"]`).click();
      await page.waitForURL(new RegExp(`${paths[to]}$`));
      assert.equal(await handle.evaluate(element => element.isConnected), true, `${engine}: navigation remounted`);
      const state = await nav.evaluate(element => ({ background: getComputedStyle(element).backgroundColor, rect: element.getBoundingClientRect().toJSON() }));
      assert.equal(state.background, initial.background);
      assert.ok(Math.abs(state.rect.bottom - initial.rect.bottom) < 1, `${engine}: navigation moved`);
      assert.equal(await nav.locator('a[aria-current="page"]').count(), 1);
      const headingTop = await page.locator('main h1').first().evaluate(element => element.getBoundingClientRect().top);
      assert.ok(headingTop >= 0, `${engine}: heading clipped above viewport`);
    }
    for (const path of ['/menu', '/account', '/notifications', '/cart', '/menu', '/account']) {
      const link = nav.locator(`a[href="${path}"]`);
      try { await link.click({ timeout: 2500 }); }
      catch (error) {
        console.error('rapid navigation diagnostic', path, await link.evaluate(element => {
          const rect = element.getBoundingClientRect();
          const target = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
          return { rect: rect.toJSON(), target: target?.outerHTML.slice(0, 180), nav: getComputedStyle(element.parentElement).cssText, main: document.querySelector('main')?.getBoundingClientRect().toJSON() };
        }));
        throw error;
      }
    }
    await page.waitForURL(/\/account$/);
    assert.equal(await handle.evaluate(element => element.isConnected), true);
    await nav.locator('a[href="/account"]').click();
    await page.waitForURL(/\/account$/);
    await page.getByText('Navigation Test').waitFor();
    const before = profileRequests;
    await nav.locator('a[href="/menu"]').click();
    await nav.locator('a[href="/account"]').click();
    await page.getByText('Navigation Test').waitFor();
    assert.equal(profileRequests, before, `${engine}: account profile refetched`);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await nav.locator('a[href="/cart"]').click();
    await page.goBack();
    await page.waitForURL(/\/account$/);
    assert.equal(await handle.evaluate(element => element.isConnected), true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => {
      const nav = document.querySelector('.customer-bottom-nav');
      return nav && nav.getBoundingClientRect().bottom <= (visualViewport?.height ?? innerHeight) + (visualViewport?.offsetTop ?? 0) - 8;
    });
    await nav.locator('a[href="/menu"]').click();
    assert.equal(await nav.locator('.customer-nav-indicator').evaluate(element => getComputedStyle(element).transitionDuration), '0s');
    console.log(`${engine}: navigation and account cache PASS`);
    await context.close();
  } finally { await browser.close(); }
}

(async () => { for (const engine of (process.env.TEST_ENGINE ? [process.env.TEST_ENGINE] : ['chromium', 'webkit'])) await run(engine); })().catch(error => { console.error(error); process.exitCode = 1; });
