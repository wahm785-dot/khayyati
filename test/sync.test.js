const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const s = require('../src/core/settings'), c = require('../src/core/customers'), o = require('../src/core/orders');
const sync = require('../src/core/sync');

function setup() {
  const db = openDb(':memory:');
  const customerId = c.saveCustomer(db, { name: 'اسم سري', phone: '0501234567' });
  c.saveMeasurements(db, customerId, 1, { 'الطول': '54' });
  const workerId = s.saveWorker(db, { name: 'سالم' });
  const item = { garmentTypeId: 1, price: 98765, stages: ['stitching', 'ironing'] };
  const id = o.createOrder(db, { customerId, dueDate: '2027-01-04', items: [item, item] }, '2026-12-22');
  sync.enable(db);
  return { db, id, workerId, ids: o.getOrder(db, id).items.map(i => i.id) };
}
function server(events = [], error) {
  const calls = [];
  const fetch = async (url, init) => {
    const name = url.split('/').pop(), body = JSON.parse(init.body);
    calls.push({ name, body, raw: init.body });
    const value = error ? { error } : name === 'sync_pull' ? { events: events.filter(e => e.id > body.p_after) } : { ok: true };
    return { ok: true, json: async () => value };
  };
  return { calls, fetch };
}
test('only invoice numbers, stages, dates and worker codes leave the shop', async () => {
  const { db, workerId } = setup();
  const code = sync.setWorkerCode(db, workerId, true);
  assert.match(code, /^\d{8}$/);
  const { calls, fetch } = server();
  await sync.syncOnce(db, fetch);
  const push = calls.find(x => x.name === 'sync_push');
  assert.deepEqual(push.body.p_pieces.map(p => [p.order_id, p.n, p.stage, p.due]), [[1, 1, 'received', '2027-01-04'], [1, 2, 'received', '2027-01-04']]);
  assert.deepEqual(push.body.p_workers, [{ worker_id: workerId, code }]);
  for (const x of ['اسم سري', '501234567', '98765', 'الطول', 'سالم', s.getSettings(db).shopName].filter(Boolean)) assert.ok(!push.raw.includes(x), x);
});
test('phone moves are applied once, forwards only, and recorded', async () => {
  const { db, id, ids, workerId } = setup();
  const events = [{ id: 7, item_id: ids[0], stage: 'ironing', at: '2026-12-23T08:00:00.5+00:00', worker: String(workerId) },
    { id: 8, item_id: ids[0], stage: 'stitching', at: '2026-12-23T09:00:00+00:00', worker: 'قديم' },
    { id: 9, item_id: 999, stage: 'ready', at: '2026-12-23T09:00:00+00:00', worker: 'x' }];
  const { calls, fetch } = server(events);
  assert.equal(await sync.syncOnce(db, fetch), 1);
  assert.deepEqual(o.tracking(db, id).items[0].history, [{ stage: 'ironing', at: '2026-12-23T08:00:00Z', worker: 'سالم' }]);
  assert.equal(await sync.syncOnce(db, fetch), 0);
  assert.equal(calls.filter(x => x.name === 'sync_pull')[1].body.p_after, 9);
});
test('a refused key is reported and nothing is sent', async () => {
  const { db } = setup();
  const { calls, fetch } = server([], 'denied');
  await assert.rejects(sync.syncOnce(db, fetch), /SYNC_DENIED/);
  assert.equal(calls.length, 1);
});
test('a second device joins with the shop key, and the key is not in the settings the screen reads', () => {
  const { db } = setup();
  const other = openDb(':memory:');
  sync.useKey(other, sync.shopKey(db));
  assert.equal(sync.shopKey(other), sync.shopKey(db));
  assert.throws(() => sync.useKey(other, 'wrong'), /BAD_KEY/);
  assert.ok(!JSON.stringify(s.getSettings(db)).includes(sync.shopKey(db).split('.')[1]));
});
