const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const c = require('../src/core/customers'), o = require('../src/core/orders');
const TODAY = '2026-12-24';
function setup(extra = {}) {
  const db = openDb(':memory:');
  const customerId = c.saveCustomer(db, { name: 'أحمد', phone: '0501234567' });
  c.saveMeasurements(db, customerId, 1, { 'الطول': '150' });
  const item = price => ({ garmentTypeId: 1, fabric: '', notes: '', price, stages: ['stitching'] });
  const id = o.createOrder(db, { customerId, dueDate: '2026-12-30', items: [item(20000), item(15000)], deposit: 10000, ...extra }, TODAY);
  return { db, id, customerId };
}
test('parseMoney', () => {
  assert.equal(o.parseMoney('١٢٫٥'), 1250);
  assert.equal(o.parseMoney('100'), 10000);
  assert.equal(o.parseMoney('1,000.25'), 100025);
  for (const bad of ['abc', '', '-1', '1.234']) assert.throws(() => o.parseMoney(bad), /BAD_AMOUNT/, bad);
});
test('totals and payment limits', () => {
  const { db, id } = setup();
  const x = o.getOrder(db, id);
  assert.equal(x.total, 35000); assert.equal(x.balance, 25000);
  for (const a of [0, -1, 25001, 1.5, NaN]) assert.throws(() => o.addPayment(db, id, a, TODAY), /BAD_AMOUNT/);
  o.addPayment(db, id, 25000, TODAY);
  assert.equal(o.getOrder(db, id).balance, 0);
});
test('measurements are snapshotted', () => {
  const { db, id, customerId } = setup();
  c.saveMeasurements(db, customerId, 1, { 'الطول': '160' });
  assert.equal(o.getOrder(db, id).items[0].measurements['الطول'], '150');
});
test('status and stages', () => {
  const { db, id } = setup();
  const [a, b] = o.getOrder(db, id).items;
  assert.deepEqual(a.stages, ['received', 'stitching', 'ready']);
  assert.throws(() => o.advanceItem(db, a.id, 'embroidery'), /BAD_STAGE/);
  o.advanceItem(db, a.id, 'ready');
  assert.equal(o.getOrder(db, id).status, 'open');
  o.advanceItem(db, b.id, 'ready');
  assert.equal(o.getOrder(db, id).status, 'ready');
  o.advanceItem(db, a.id, 'delivered'); o.advanceItem(db, b.id, 'delivered');
  assert.equal(o.getOrder(db, id).status, 'delivered');
});
test('late, outstanding and cancel', () => {
  const { db, id } = setup({ dueDate: '2026-12-23' });
  assert.equal(o.dashboard(db, TODAY).late.length, 1);
  for (const i of o.getOrder(db, id).items) o.advanceItem(db, i.id, 'ready');
  assert.equal(o.dashboard(db, TODAY).late.length, 0);
  assert.equal(o.dashboard(db, TODAY).ready.length, 1);
  assert.equal(o.dashboard(db, TODAY).outstanding, 25000);
  o.cancelOrder(db, id);
  const d = o.dashboard(db, TODAY);
  assert.deepEqual([d.ready.length, d.outstanding, o.listItems(db, {}).length], [0, 0, 0]);
});
test('bad orders are rejected whole', () => {
  const { db, customerId } = setup();
  assert.throws(() => o.createOrder(db, { customerId, dueDate: TODAY, items: [], deposit: 0 }, TODAY), /NO_ITEMS/);
  const item = { garmentTypeId: 1, price: 100, stages: [] };
  assert.throws(() => o.createOrder(db, { customerId, dueDate: TODAY, items: [item], deposit: 101 }, TODAY), /BAD_AMOUNT/);
  assert.throws(() => o.createOrder(db, { customerId, dueDate: '', items: [item], deposit: 0 }, TODAY), /BAD_DATE/);
  assert.equal(o.listItems(db, {}).length, 2);
});
