// Run: xvfb-run -a node test/app.e2e.js
const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const { _electron } = require('playwright');
const { tmp } = require('./helpers');
(async () => {
  const data = tmp(), shots = process.env.SHOTS || tmp();
  // A stand-in for the online service: the test must never touch the real one.
  const seen = [];
  const server = require('node:http').createServer((req, res) => {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => { seen.push(req.url.split('/').pop()); res.end(JSON.stringify(req.url.endsWith('sync_pull') ? { events: [] } : { ok: true })); });
  }).listen(0);
  const app = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', path.join(__dirname, '..')], env: { ...process.env, KHY_DATA: data, KHY_TRACK_URL: `http://127.0.0.1:${server.address().port}` } });
  const errors = [];
  const page = await app.firstWindow();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  const shot = n => page.screenshot({ path: path.join(shots, `${n}.png`), fullPage: true });
  await page.fill('#setup input[name=shopName]', 'خياطة الأناقة');
  await page.fill('#setup input[name=password]', '1234');
  await page.click('#setup button[type=submit]');
  const sizes = page.locator('#desk-sizes');
  await page.fill('input[name=phone]', '٠٥٠١٢٣٤٥٦٧');
  await page.fill('input[name=customerName]', 'أحمد <b>العتيبي</b>');
  await sizes.getByLabel('الطول', { exact: true }).fill('54.25');
  await page.fill('input[name=price]', '250');
  await page.fill('input[name=qty]', '2');
  await page.fill('input[name=deposit]', '100');
  await page.fill('input[name=discount]', '0');
  await page.fill('input[name=dueDate]', '2099-01-01');
  await page.selectOption('select[name=cut]', 'كويتي');
  await page.selectOption('select[name=cuffType]', 'كبك مربع');
  await page.selectOption('select[name=collarType]', 'فرنسي');
  await page.check('input[value="دعسة"]');
  await page.click('.part-collar .arrow >> nth=1'); // the shape after فرنسي
  assert.equal(await page.inputValue('select[name=collarType]'), 'كويتي');
  await page.click('.part-collar button.pic');
  await page.screenshot({ path: path.join(shots, 'gallery-collar.png') });
  await page.click('.gallery .shape:has-text("قلاب ملكي")');
  assert.equal(await page.inputValue('select[name=collarType]'), 'قلاب ملكي');
  await page.click('#cut-shapes');
  await page.screenshot({ path: path.join(shots, 'gallery-thobe.png') });
  await page.click('.gallery .shape:has-text("كويتي")');
  assert.equal(await page.inputValue('input[name=balance]'), '400.00');
  for (const [w, hgt] of [[1600, 900], [1440, 800]]) {
    await app.evaluate(({ BrowserWindow }, size) => { const win = BrowserWindow.getAllWindows()[0]; win.unmaximize(); win.setContentSize(...size); }, [w, hgt]);
    await page.waitForTimeout(500);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight), `fits without scrolling at ${w}`);
    await page.screenshot({ path: path.join(shots, `desk-${w}.png`) });
  }
  assert.ok(!(await page.textContent('main')).includes('false'));
  await sizes.getByLabel('الطول', { exact: true }).press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.ariaLabel), 'الكتف');
  await page.click('#desk-saveInvoice');
  await page.waitForFunction(() => document.querySelector('input[name=invoiceNo]')?.value === '1');
  await page.waitForSelector('#after-save');
  await page.screenshot({ path: path.join(shots, 'after-save.png') });
  await page.click('#after-save button:last-child');
  const item = await page.evaluate(async () => (await window.api.call('getOrder', 1)).items[0]);
  assert.deepEqual([item.style.cut, item.style.cuffType, item.style.collarType, item.style.stitch, item.style.collarPic], ['كويتي', 'كبك مربع', 'قلاب ملكي', 'دعسة', 4]);
  assert.equal(item.measurements['الطول'], '54.25');
  // Typing a known phone on a new invoice brings the customer and sizes.
  await page.click('#desk-deskNew');
  await page.waitForFunction(() => document.querySelector('input[name=invoiceNo]')?.value === '');
  await page.fill('input[name=phone]', '0501234567');
  await page.locator('input[name=phone]').press('Tab');
  await page.waitForFunction(() => document.querySelector('input[name=customerNo]').value === '1');
  assert.equal(await sizes.getByLabel('الطول', { exact: true }).inputValue(), '54.25');
  await page.click('#desk-prev');
  await page.waitForFunction(() => document.querySelector('input[name=invoiceNo]')?.value === '1');
  await sizes.getByLabel('الطول', { exact: true }).fill('55');
  await page.click('#desk-editSizes');
  await page.waitForSelector('#toast:not([hidden])');
  assert.equal(await page.evaluate(async () => (await window.api.call('getOrder', 1)).items[1].measurements['الطول']), '55');
  // Scanning the sheet: the reader types the number and presses Enter.
  await page.selectOption('#shortcuts', 'production');
  await page.waitForSelector('#scan');
  await page.fill('#scan', '١');
  await page.press('#scan', 'Enter');
  await page.waitForSelector('#tracked');
  await page.locator('#tracked .piece button').first().click();
  await page.waitForFunction(() => document.querySelector('#tracked .piece small').textContent.includes('الخياط'));
  await page.screenshot({ path: path.join(shots, 'tracking.png') });
  await page.click('#nav-newOrder');
  await page.click('#desk-prev');
  await page.waitForSelector('#shortcuts');
  await page.selectOption('#shortcuts', 'payments');
  await page.waitForSelector('#money');
  assert.match(await page.textContent('#money'), /500\.00 SAR.*100\.00 SAR.*400\.00 SAR/);
  await page.click('text=تسجيل دفعة');
  await page.fill('.modal input', '50');
  await page.evaluate(() => { const f = document.querySelector('.modal form'); f.requestSubmit(); f.requestSubmit(); });
  await page.waitForSelector('.modal', { state: 'detached' });
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(async () => (await window.api.call('getOrder', 1)).payments.length), 2);
  assert.deepEqual(await page.evaluate(async () => { const s = (await window.api.call('getOrder', 1)).items[0].style; return [s.cut, s.cuffType, s.collarType]; }), ['كويتي', 'كبك مربع', 'قلاب ملكي']);
  for (let i = 0; i < 2; i++) {
    await page.locator('select.stage').nth(i).selectOption('ready');
    await page.waitForTimeout(400);
  }
  await shot('order');
  await page.click('#nav-dashboard');
  await page.waitForSelector('#dash-ready tbody tr');
  await shot('dashboard');
  await page.click('#nav-production'); await page.waitForSelector('select.stage'); await shot('production');
  await page.click('#nav-settings'); await page.waitForSelector('text=أنواع القطع'); await shot('settings');
  // Turning online tracking on, giving a worker a phone code.
  await page.waitForSelector('#tracking');
  await page.locator('h2:has-text("العمال") ~ div input:not([type=checkbox])').last().fill('سالم');
  await page.click('h2:has-text("العمال") ~ div button:has-text("إضافة")');
  await page.click('#tracking button:has-text("تشغيل التتبع")');
  await page.click('#tracking button:has-text("أعطه رمز")');
  await page.waitForFunction(() => /^\d{8}$/.test(document.querySelector('#tracking .code')?.textContent));
  assert.ok(seen.includes('sync_pull') && seen.includes('sync_push'));
  await shot('tracking-settings');
  await page.click('#nav-lock');
  await page.waitForSelector('#dash-ready tbody tr');
  const body = await page.textContent('body');
  assert.ok(!body.includes('SAR'), 'money visible while locked');
  assert.equal(await page.locator('#nav-settings').count(), 0);
  assert.deepEqual(errors, []);
  console.log('E2E OK, screenshots in', shots);
  await app.close();
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
