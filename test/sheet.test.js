const test = require('node:test'), assert = require('node:assert'), path = require('node:path');
const { tmp } = require('./helpers');
const { openDb } = require('../src/core/db');
const s = require('../src/core/settings'), c = require('../src/core/customers'), o = require('../src/core/orders');
const { sheetHtml, barcodeSvg } = require('../src/print');
const { translator } = require('../src/renderer/i18n');
const FIELDS = ['الطول', 'الكتف', 'اليد', 'الوسع', 'الرقبة', 'تحت', 'وسع اليد', 'مرفق اليد', 'مفصل اليد', 'ورك'];
const STYLE = { collar: '1.50 كبس 2 مخفي', placket: 'سحاب', cuff: '9/3', sleeve: '', pocket: '', cut: 'سعودي', stitch: 'حباكة' };

test('fields match the shop sheet, and the old default list is upgraded', () => {
  const f = path.join(tmp(), 'a.db'); let db = openDb(f);
  assert.deepEqual(s.listGarmentTypes(db)[0].fields, FIELDS);
  const old = ['الطول', 'الكتف', 'الصدر', 'الوسط', 'الأرداف', 'طول الكم', 'وسع الكم', 'الكبك', 'الرقبة', 'أسفل الثوب'];
  s.saveGarmentType(db, { id: 1, name: 'ثوب سعودي', fields: old });
  db.exec('ALTER TABLE items DROP COLUMN style'); db.close();
  db = openDb(f);
  assert.deepEqual(s.listGarmentTypes(db)[0].fields, FIELDS);
  assert.ok(db.prepare('PRAGMA table_info(items)').all().some(x => x.name === 'style'));
});

function setup() {
  const db = openDb(':memory:');
  const customerId = c.saveCustomer(db, { name: '<script>x</script>', phone: '0501234567' });
  c.saveMeasurements(db, customerId, 1, { 'الطول': '54.25', 'ورك': '27' });
  const line = (fabric, style = STYLE) => ({ garmentTypeId: 1, fabric, notes: '', price: 14500, stages: [], style });
  return { db, customerId, line };
}
test('one page per style, fabrics grouped, money only when allowed', () => {
  const { db, customerId, line } = setup();
  const id = o.createOrder(db, { customerId, dueDate: '2027-01-04', deposit: 10000,
    items: [line('أبيض'), line('بني'), line('أسود مخطط'), line('أسود مخطط')] }, '2026-12-22');
  assert.deepEqual(o.lastStyle(db, customerId, 1), STYLE);
  const order = o.getOrder(db, id), t = translator('ar');
  const settings = { shopName: 'محل التجربة', shopPhone: '0500000000', taxNumber: '300000000000003', currency: 'SAR', lang: 'ar' };
  const html = sheetHtml(order, settings, t, { money: true });
  for (const x of ['محل التجربة', '300000000000003', '2027-01-04', '54.25', '1.50 كبس 2 مخفي', 'سحاب', '9/3', 'أبيض 1', 'أسود مخطط 2',
    '580.00', '100.00', '480.00', 'الخياط', 'القصاص', '&lt;script&gt;', 'Page 1 of 1', '<svg']) assert.ok(html.includes(x), x);
  assert.ok(!html.includes('<script>'));
  const locked = sheetHtml(order, settings, t, { money: false });
  for (const x of ['580.00', '480.00', '100.00']) assert.ok(!locked.includes(x), x);
  order.items[3].style = { ...STYLE, collar: 'قلاب' };
  assert.ok(sheetHtml(order, settings, t, { money: true }).includes('Page 2 of 2'));
  const one = sheetHtml(order, settings, t, { money: false, itemId: order.items[3].id });
  assert.ok(one.includes('Page 1 of 1') && one.includes('قلاب') && !one.includes('أبيض'));
});
test('barcode has start, digits and stop', () => {
  assert.equal((barcodeSvg('12').match(/<rect/g) || []).length, 4 * 5);
});
test('thobe type, cuff type and collar type are printed', () => {
  const { db, customerId, line } = setup();
  const id = o.createOrder(db, { customerId, dueDate: '2027-01-04', deposit: 0,
    items: [line('أبيض', { ...STYLE, cut: 'قطري', cuffType: 'كبك', collarType: 'فرنسي' })] }, '2026-12-22');
  const html = sheetHtml(o.getOrder(db, id), { lang: 'ar' }, translator('ar'), {});
  for (const x of ['قطري', 'كبك · 9/3', 'فرنسي · 1.50 كبس 2 مخفي']) assert.ok(html.includes(x), x);
});
