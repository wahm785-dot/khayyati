const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const s = require('../src/core/settings'), c = require('../src/core/customers'), o = require('../src/core/orders');
const { invoiceHtml, qrPayload } = require('../src/print');
const { translator } = require('../src/renderer/i18n');
const t = translator('ar'), VAT = '300000000000003';

function setup(settings = { shopName: 'محل التجربة', taxNumber: VAT }) {
  const db = openDb(':memory:');
  s.saveSettings(db, settings);
  const customerId = c.saveCustomer(db, { name: 'عميل', phone: '0501234567' });
  const item = { garmentTypeId: 1, fabric: 'أبيض', price: 11500, stages: [] };
  const make = () => o.createOrder(db, { customerId, dueDate: '2027-01-04', items: [item, item] }, '2026-12-22', new Date('2026-12-22T09:30:05.123Z'));
  const html = id => invoiceHtml(o.getOrder(db, id), s.getSettings(db), t);
  return { db, make, html };
}
function decode(b64) {
  const buf = Buffer.from(b64, 'base64'), out = [];
  for (let i = 0; i < buf.length; i += 2 + buf[i + 1]) out.push([buf[i], buf.subarray(i + 2, i + 2 + buf[i + 1]).toString('utf8')]);
  return out;
}
test('QR carries the five fields the authority asks for', () => {
  assert.deepEqual(decode(qrPayload({ seller: 'محل التجربة', vatNumber: VAT, time: '2026-12-22T09:30:05Z', total: 23000, vat: 3000 })),
    [[1, 'محل التجربة'], [2, VAT], [3, '2026-12-22T09:30:05Z'], [4, '230.00'], [5, '30.00']]);
});
test('a registered shop issues a simplified tax invoice', () => {
  const { make, html } = setup();
  const page = html(make());
  for (const x of ['فاتورة ضريبية مبسطة', 'محل التجربة', VAT, '230.00', '30.00', '200.00', 'class="qr"']) assert.ok(page.includes(x), x);
  assert.ok(!page.includes('إشعار دائن'));
});
test('an issued invoice keeps its seller and rate when settings change', () => {
  const { db, make, html } = setup();
  const id = make(), before = html(id);
  s.saveSettings(db, { shopName: 'اسم جديد', vatRate: '5', taxNumber: '311111111111113' });
  assert.equal(html(id), before);
});
test('a shop with no tax number charges and shows no VAT', () => {
  const { make, html } = setup({ shopName: 'محل' });
  const page = html(make());
  for (const x of ['ضريبية', 'class="qr"', '200.00', 'القيمة المضافة']) assert.ok(!page.includes(x), x);
});
test('cancelling issues one numbered credit note and keeps the invoice', () => {
  const { db, make, html } = setup();
  const a = make(), b = make();
  o.cancelOrder(db, b); o.cancelOrder(db, a); o.cancelOrder(db, b);
  assert.equal(o.getOrder(db, b).creditNo, 1);
  assert.equal(o.getOrder(db, a).creditNo, 2);
  const page = html(a);
  for (const x of ['فاتورة ضريبية مبسطة', 'إشعار دائن', 'إلغاء الطلب']) assert.ok(page.includes(x), x);
  assert.equal((page.match(/class="qr"/g) || []).length, 2);
});
test('a malformed tax number is refused', () => {
  const db = openDb(':memory:');
  assert.throws(() => s.saveSettings(db, { taxNumber: '12345' }), /BAD_TAX_NUMBER/);
  s.saveSettings(db, { taxNumber: '٣٠٠٠٠٠٠٠٠٠٠٠٠٠٣' });
  assert.equal(s.getSettings(db).taxNumber, VAT);
});
