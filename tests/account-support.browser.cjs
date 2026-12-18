const assert = require('node:assert/strict');
const pw = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5192';
const api = 'https://alibaba-backend-p1zo.onrender.com/api/v1/';
const token = 'a'.repeat(64);

(async () => {
  const browser = await pw.chromium.launch({ headless: true, executablePath: process.env.BROWSER_EXECUTABLE });
  try {
    for (const width of [320, 390, 430, 768]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, storageState: { cookies: [], origins: [{ origin: base, localStorage: [{ name: 'alibaba-restaurant-session', value: JSON.stringify({ token, expiresAt: Date.now() + 600_000 }) }] }] } });
      const page = await context.newPage();
      let profile = { email: 'customer@test.invalid', display_name: 'Customer', phone: null, has_avatar: false, google_picture_url: null };
      let failComplaint = true;
      await page.route(`${api}**`, route => {
        const request = route.request();
        if (request.url().endsWith('/my/profile')) {
          if (request.method() === 'POST') {
            const body = request.postDataJSON();
            profile = { ...profile, display_name: body.displayName, phone: body.phone };
          }
          return route.fulfill({ json: { profile } });
        }
        if (request.url().endsWith('/my/profile/avatar')) {
          if (request.method() === 'POST') { profile.has_avatar = true; return route.fulfill({ status: 201, json: { has_avatar: true } }); }
          return route.fulfill({ status: 200, contentType: 'image/webp', body: Buffer.from('UklGRgAAAABXRUJQVlA4IAAAAAA=', 'base64') });
        }
        if (request.url().endsWith('/my/profile/avatar/remove')) { profile.has_avatar = false; return route.fulfill({ json: { has_avatar: false } }); }
        if (request.url().endsWith('/my/complaints')) {
          if (failComplaint) { failComplaint = false; return route.fulfill({ status: 500, json: { error: 'Internal error' } }); }
          return route.fulfill({ status: 201, json: { complaint: { id: '00000000-0000-4000-8000-000000000001' } } });
        }
        if (request.url().endsWith('/my/orders')) return route.fulfill({ json: { orders: [] } });
        return route.fulfill({ status: 404, json: {} });
      });
      await page.goto(`${base}/account`);
      await page.getByRole('heading', { name: 'Mitt konto' }).waitFor();
      assert.equal(await page.locator('footer').count(), 0);
      assert.equal(await page.locator('.customer-bottom-nav a').count(), 4);
      assert.equal(await page.locator('.customer-bottom-nav').evaluate(el => getComputedStyle(el).position), 'fixed');
      assert.equal(await page.locator('.customer-nav-indicator').innerText(), 'Konto');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      assert.equal(await page.locator('.account-logout').evaluate(el => el.getBoundingClientRect().bottom < document.querySelector('.customer-bottom-nav').getBoundingClientRect().top), true);
      assert.equal(await page.getByRole('button', { name: 'Om Alibaba' }).count(), 0);
      assert.equal(await page.locator('.account-signature a').getAttribute('href'), 'https://bluemindwebservice.com');
      assert.equal(await page.locator('.account-signature a').getAttribute('target'), '_blank');
      await page.locator('.account-logout').click();
      await page.getByRole('dialog').getByRole('heading', { name: 'Är du säker?' }).waitFor();
      await page.getByRole('dialog').getByRole('button', { name: 'Avbryt' }).click();
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      assert.equal(await page.evaluate(() => Boolean(localStorage.getItem('alibaba-restaurant-session'))), true);
      await page.getByRole('button', { name: 'Lämna feedback' }).click();
      await page.getByRole('dialog').getByRole('combobox', { name: 'Typ av meddelande' }).selectOption('suggestion');
      await page.getByRole('dialog').locator('textarea').fill('Min beställning behöver hjälp.');
      await page.getByRole('dialog').getByRole('button', { name: 'Skicka', exact: true }).click();
      await page.getByRole('status').getByText('Din feedback kunde inte skickas. Försök igen.').waitFor();
      assert.equal(await page.getByText('Din feedback har skickats.').count(), 0);
      await page.getByRole('dialog').getByRole('button', { name: 'Skicka', exact: true }).click();
      await page.getByText('Din feedback har skickats.').waitFor();
      await page.getByRole('button', { name: 'Stäng' }).click();
      await page.locator('a[href="/account/profile"]').first().click();
      await page.waitForURL('**/account/profile');
      assert.equal(await page.locator('.account-profile-image-frame').evaluate(el => Math.round(el.getBoundingClientRect().width)), 100);
      await page.locator('.account-image-input').setInputFiles({ name: 'avatar.png', mimeType: 'image/png', buffer: Buffer.from('image') });
      await page.getByText('Dina ändringar har sparats.').waitFor();
      assert.equal(profile.has_avatar, true);
      await page.reload();
      await page.getByRole('button', { name: 'Ta bort bild' }).click();
      assert.equal(profile.has_avatar, false);
      await page.locator('input[name="displayName"]').fill('New Customer');
      await page.locator('input[name="phone"]').fill('070 123 4567');
      await page.getByRole('button', { name: 'Spara ändringar' }).click();
      await page.getByText('Dina ändringar har sparats.').waitFor();
      await page.reload();
      assert.equal(await page.locator('input[name="displayName"]').inputValue(), 'New Customer');
      assert.equal(await page.locator('input[name="phone"]').inputValue(), '070 123 4567');
      assert.equal(await page.locator('footer').count(), 0);
      await page.goto(`${base}/account`);
      await page.locator('.account-logout').click();
      await page.getByRole('dialog').getByRole('button', { name: 'Logga ut' }).click();
      await page.waitForURL(`${base}/`);
      assert.equal(await page.evaluate(() => Boolean(localStorage.getItem('alibaba-restaurant-session'))), false);
      await context.close();
    }
    const guest = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await guest.goto(base);
    await guest.locator('.app-header').waitFor();
    assert.equal(await guest.locator('footer').count(), 1);
    await guest.close();
  } finally { await browser.close(); }
  console.log('Account support browser checks passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
