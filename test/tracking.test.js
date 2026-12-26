const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const s = require('../src/core/settings'), c = require('../src/core/customers'), o = require('../src/core/orders');

function setup() {
  const db = openDb(':memory:');
  const customerId = c.saveCustomer(db, { name: 'عميل', phone: '0501234567' });
  const workerId = s.saveWorker(db, { name: 'سالم' });
  const id = o.createOrder(db, { customerId, dueDate: '2027-01-04', items: [{ garmentTypeId: 1, price: 100, stages: ['stitching', 'ironing'], workerId }] }, '2026-12-22');
  return { db, id };
}
test('a scanned sheet shows each piece, its next stage, and who moved it when', () => {
  const { db, id } = setup();
  let [item] = o.tracking(db, id).items;
  assert.deepEqual([item.stage, item.next, item.history.length], ['received', 'stitching', 0]);
  o.advanceItem(db, item.id, item.next, new Date('2026-12-23T08:00:00Z'));
  [item] = o.tracking(db, id).items;
  assert.deepEqual([item.stage, item.next], ['stitching', 'ironing']);
  assert.deepEqual(item.history, [{ stage: 'stitching', at: '2026-12-23T08:00:00Z', worker: 'سالم' }]);
  for (const stage of ['ironing', 'ready']) o.advanceItem(db, item.id, stage);
  assert.equal(o.tracking(db, id).items[0].next, 'delivered');
  o.advanceItem(db, item.id, 'delivered');
  assert.equal(o.tracking(db, id).items[0].next, null);
});
test('choosing the same stage again adds nothing, and a cancelled order cannot move', () => {
  const { db, id } = setup();
  const itemId = o.tracking(db, id).items[0].id;
  o.advanceItem(db, itemId, 'stitching'); o.advanceItem(db, itemId, 'stitching');
  assert.equal(o.tracking(db, id).items[0].history.length, 1);
  o.cancelOrder(db, id);
  assert.equal(o.tracking(db, id).items[0].next, null);
  assert.throws(() => o.tracking(db, 999), /NOT_FOUND/);
});
test('orders saved with the older steps move onto shop, tailor, ironing, ready', () => {
  const file = require('node:path').join(require('./helpers').tmp(), 'a.db');
  let db = openDb(file);
  const customerId = c.saveCustomer(db, { name: 'عميل', phone: '0501234567' });
  const item = { garmentTypeId: 1, price: 100, stages: [] };
  const id = o.createOrder(db, { customerId, dueDate: '2027-01-04', items: [item, item] }, '2026-12-22');
  db.exec(`UPDATE items SET stages = '["received","cutting","finishing","ready"]', stage = CASE id WHEN 1 THEN 'finishing' ELSE 'cutting' END`);
  db.close();
  db = openDb(file);
  assert.deepEqual(o.getOrder(db, id).items.map(i => [i.stage, i.stages.join()]),
    [['ironing', 'received,stitching,ironing,ready'], ['received', 'received,stitching,ironing,ready']]);
});
