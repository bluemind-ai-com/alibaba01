const assert = require('node:assert/strict');
const playwright = require('playwright');

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:5191';
const token = 'a'.repeat(64);
const savedAddress = { street: 'Testgatan 1', postalCode: '123 45', city: 'Stockholm', apartment: '', floor: '', locationType: 'apartment', handoff: 'customer' };

async function exercise(engine) {
  const executablePath = engine === 'chromium' ? process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE : process.env.PLAYWRIGHT_WEBKIT_EXECUTABLE;
  const browser = await playwright[engine].launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      permissions: ['geolocation'], geolocation: { latitude: 59.33258, longitude: 18.0649 } });
    const page = await context.newPage();
    const errors = [];
    const writes = [];
    let saved = null;
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/api/v1/**', async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname.replace('/api/v1', '');
      const send = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
      if (path === '/auth/refresh') return send({ token, expiresInSeconds: 900, user: { role: 'customer', email: 'browser@example.invalid' } });
      if (path === '/my/profile') return send({ profile: { email: 'browser@example.invalid', display_name: 'Browser', phone: null } });
      if (path === '/my/cart') return send({ lines: [{ productKey: 'coca-cola', selections: {}, quantity: 1 }], version: 1 });
      if (path === '/my/mock-payments/access') return send({ enabled: true });
      if (path === '/my/delivery-address' && request.method() === 'GET') return send({ address: saved });
      if (path === '/my/delivery-address' && request.method() === 'PUT') {
        saved = JSON.parse(request.postData()); writes.push(saved);
        return send({ address: saved });
      }
      if (path === '/my/reverse-geocode/config') return send({ enabled: true });
      if (path === '/my/reverse-geocode') {
        assert.deepEqual(JSON.parse(request.postData()), { latitude: 59.33258, longitude: 18.0649 });
        return send({ street: 'Testgatan 1', postalCode: '12345', city: 'Stockholm' });
      }
      if (path === '/my/mock-orders') return send({ orders: [] });
      return send({}, 404);
    });
    await page.goto(`${base}/demo/checkout`);
    await page.getByRole('radio', { name: 'Hemleverans' }).check();
    const dialog = page.getByRole('dialog', { name: 'Leveransuppgifter' });
    await dialog.waitFor();
    assert.equal(await dialog.getByText(/Geoapify|OpenStreetMap|engångsposition|ange adressen manuellt/i).count(), 0);
    await dialog.getByRole('button', { name: 'Använd min plats' }).click();
    await assert.doesNotReject(() => dialog.getByRole('textbox', { name: 'Gatuadress' }).waitFor());
    await page.waitForFunction(() => document.querySelector('#delivery-street')?.value === 'Testgatan 1');
    assert.equal(await dialog.getByRole('textbox', { name: 'Postnummer' }).inputValue(), '12345');
    assert.equal(await dialog.getByRole('textbox', { name: 'Ort', exact: true }).inputValue(), 'Stockholm');
    assert.equal(await dialog.getByText(/Geoapify|OpenStreetMap|engångsposition/i).count(), 0);
    await dialog.getByRole('textbox', { name: 'Portkod (valfritt)' }).fill('PRIVATE-CODE');
    await dialog.getByRole('textbox', { name: 'Övrig information (valfritt)' }).fill('PRIVATE-NOTE');
    await dialog.getByRole('checkbox', { name: 'Kom ihåg min adress till nästa gång' }).check();
    await dialog.getByRole('button', { name: 'Bekräfta adress och fortsätt' }).click();
    await dialog.waitFor({ state: 'hidden' });
    assert.equal(writes.length, 1);
    assert.deepEqual(writes[0], savedAddress);
    assert(!JSON.stringify(writes[0]).includes('PRIVATE'));
    await page.reload();
    await page.getByRole('radio', { name: 'Hemleverans' }).check();
    await page.getByText('Testgatan 1').first().waitFor();
    await page.getByRole('button', { name: 'Annan adress' }).click();
    await dialog.waitFor();
    await dialog.getByRole('button', { name: 'Använd min plats' }).click();
    await page.waitForFunction(() => document.querySelector('#delivery-street')?.value === 'Testgatan 1');
    await dialog.getByRole('checkbox', { name: 'Kom ihåg min adress till nästa gång' }).check();
    await dialog.getByRole('button', { name: 'Bekräfta adress och fortsätt' }).click();
    assert.equal(writes.length, 1, 'A saved address is not replaced without explicit consent');
    await page.evaluate(() => Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
      getCurrentPosition(_success, failure) { failure({ code: 1 }); },
    } }));
    await page.getByRole('button', { name: 'Annan adress' }).click();
    await dialog.getByRole('button', { name: 'Använd min plats' }).click();
    await dialog.getByText('Platsen kunde inte hämtas.', { exact: false }).waitFor();
    await dialog.getByRole('textbox', { name: 'Gatuadress' }).fill('Manuellgatan 2');
    await dialog.getByRole('textbox', { name: 'Postnummer' }).fill('12345');
    await dialog.getByRole('textbox', { name: 'Ort', exact: true }).fill('Stockholm');
    await dialog.getByRole('button', { name: 'Bekräfta adress och fortsätt' }).click();
    assert.equal(writes.length, 1, 'Manual address without consent stays out of account storage');
    assert.deepEqual(errors, []);
    console.log(`${engine}: geolocation, autofill, account save, reload, denied permission and manual fallback PASS`);
    await context.close();
  } finally { await browser.close(); }
}

(async () => { for (const engine of ['chromium', 'webkit']) await exercise(engine); })().catch(error => { console.error(error); process.exitCode = 1; });
