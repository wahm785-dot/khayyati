const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const c = require('../src/core/customers'), o = require('../src/core/orders');
const { createApi } = require('../src/api');
const { invoiceHtml, sheetHtml } = require('../src/print');
const { translator } = require('../src/renderer/i18n');
function setup() {
  const db = openDb(':memory:');
  const customerId = c.saveCustomer(db, { name: 'أ', phone: '0501234567', phone2: '0551112222', taxNo: '300', refNo: 'R1' });
  const items = [{ garmentTypeId: 1, price: 20000, stages: [], style: { collarPic: 2 } }];
  const id = o.createOrder(db, { customerId, dueDate: '2027-01-01', items, deposit: 5000, discount: 3000, payMethod: 'شبكة' }, '2026-12-25');
  return { db, customerId, id, items };
}
test('discount lowers total and limits the deposit', () => {
  const { db, id, customerId, items } = setup();
  const x = o.getOrder(db, id);
  assert.deepEqual([x.subtotal, x.discount, x.total, x.balance, x.payMethod], [20000, 3000, 17000, 12000, 'شبكة']);
  for (const bad of [{ discount: 20001 }, { discount: -1 }, { discount: 1000, deposit: 19001 }])
    assert.throws(() => o.createOrder(db, { customerId, dueDate: '2027-01-01', items, ...bad }, '2026-12-25'), /BAD_AMOUNT/);
});
test('extra customer fields survive an edit that does not mention them', () => {
  const { db, customerId } = setup();
  c.saveCustomer(db, { id: customerId, name: 'ب', phone: '0501234567' });
  const x = c.getCustomer(db, customerId);
  assert.deepEqual([x.name, x.phone2, x.taxNo, x.refNo], ['ب', '966551112222', '300', 'R1']);
  assert.equal(c.findByPhone(db, '٠٥٠١٢٣٤٥٦٧').id, customerId);
  assert.equal(c.findByPhone(db, '0500000000'), null);
});
test('edit saved measurements and browse invoices', () => {
  const { db, id, customerId, items } = setup();
  const id2 = o.createOrder(db, { customerId, dueDate: '2027-01-01', items }, '2026-12-25');
  const item = o.getOrder(db, id).items[0];
  o.updateItems(db, id, [{ id: item.id, measurements: { 'الطول': '55' }, style: { collarPic: 1 } }]);
  assert.equal(o.getOrder(db, id).items[0].measurements['الطول'], '55');
  assert.throws(() => o.updateItems(db, id2, [{ id: item.id, measurements: {}, style: {} }]), /NOT_FOUND/);
  assert.deepEqual([o.adjacentOrder(db, id, 1), o.adjacentOrder(db, id2, -1), o.adjacentOrder(db, id2, 1), o.adjacentOrder(db, null, -1)], [id2, id, null, id2]);
});
test('customer invoice shows included VAT, locked session cannot see money or edit', () => {
  const { db, id } = setup();
  const html = invoiceHtml({ ...o.getOrder(db, id), vatNumber: '300000000000003', vatRate: '15' }, { shopName: 'x', currency: 'SAR', lang: 'ar', vatRate: '15' }, translator('ar'));
  for (const s of ['170.00', '30.00', '50.00', '120.00', '22.17']) assert.ok(html.includes(s), s);
  assert.ok(sheetHtml(o.getOrder(db, id), {}, translator('ar'), {}).includes('data-part="collar-2"'));
  const api = createApi(() => db, () => '2026-12-25');
  assert.ok(!/"(subtotal|discount|total)"/.test(JSON.stringify(api.call('getOrder', id))));
  assert.throws(() => api.call('updateItems', id, []), /LOCKED/);
});

test('every shape has its own name and drawing, and old positions keep their meaning', () => {
  const parts = require('../src/renderer/parts');
  for (const key of parts.PART_KEYS) {
    const names = parts.names(key);
    assert.equal(new Set(names).size, names.length, key);
    assert.equal(new Set(names.map((_, i) => parts.partSvg(key, i).replace(/data-part="[^"]+"/, ''))).size, names.length, key);
  }
  assert.equal(parts.names('collar')[2], 'قلاب');
  for (const n of ['سعودي', 'كويتي', 'قطري']) assert.ok(parts.thobeNames.includes(n) && parts.thobeSvg(n).includes('<path'), n);
  for (const n of ['حباكة', 'دعسة', 'جينز', 'دبل (خيطين)']) assert.ok(parts.stitchNames.includes(n) && parts.stitchSvg(n).includes('<path'), n);
});
