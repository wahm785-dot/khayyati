const { getSettings } = require('./settings');
const { toAsciiDigits } = require('./normalize');
const { transaction } = require('./db');
const { getCustomer, getMeasurements } = require('./customers');
const MIDDLE = ['stitching', 'ironing'];
const DONE = ['ready', 'delivered'];

function parseMoney(s) {
  const t = toAsciiDigits(s).replace(/,/g, '').trim();
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(t)) throw new Error('BAD_AMOUNT');
  return Math.round(Number(t) * 100);
}
const isAmount = n => Number.isSafeInteger(n) && n >= 0;
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s ?? '');

const stamp = d => d.toISOString().replace(/\.\d+Z$/, 'Z');

function createOrder(db, { customerId, dueDate, items, deposit = 0, discount = 0, payMethod = '' }, today, now = new Date()) {
  if (!items?.length) throw new Error('NO_ITEMS');
  if (!isDate(dueDate)) throw new Error('BAD_DATE');
  if (!isAmount(deposit) || !items.every(i => isAmount(i.price))) throw new Error('BAD_AMOUNT');
  const subtotal = items.reduce((a, i) => a + i.price, 0);
  if (!isAmount(discount) || discount > subtotal || deposit > subtotal - discount) throw new Error('BAD_AMOUNT');
  getCustomer(db, customerId);
  return transaction(db, () => {
    const shop = getSettings(db);
    const id = Number(db.prepare(`INSERT INTO orders(customer_id, created_date, due_date, discount, pay_method, created_at, seller_name, vat_number, vat_rate)
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(customerId, today, dueDate, discount, payMethod, stamp(now), shop.shopName, shop.taxNumber, shop.vatRate).lastInsertRowid);
    const add = db.prepare(`INSERT INTO items(order_id, garment_type_id, fabric, notes, price, stages, stage, measurements, style, worker_id)
      VALUES(?, ?, ?, ?, ?, ?, 'received', ?, ?, ?)`);
    for (const i of items) {
      const stages = ['received', ...MIDDLE.filter(s => i.stages?.includes(s)), 'ready'];
      add.run(id, i.garmentTypeId, i.fabric ?? '', i.notes ?? '', i.price, JSON.stringify(stages),
        JSON.stringify(getMeasurements(db, customerId, i.garmentTypeId)), JSON.stringify(i.style ?? {}), i.workerId || null);
    }
    if (deposit) db.prepare('INSERT INTO payments(order_id, amount, date) VALUES(?, ?, ?)').run(id, deposit, today);
    return id;
  });
}

const ITEM_SQL = `SELECT i.*, g.name AS garment, w.name AS worker FROM items i
  JOIN garment_types g ON g.id = i.garment_type_id LEFT JOIN workers w ON w.id = i.worker_id`;
const toItem = r => ({
  id: r.id, orderId: r.order_id, garmentTypeId: r.garment_type_id, garment: r.garment, fabric: r.fabric, notes: r.notes,
  price: r.price, stages: JSON.parse(r.stages), stage: r.stage, workerId: r.worker_id, worker: r.worker,
  measurements: JSON.parse(r.measurements), style: JSON.parse(r.style),
});

function getOrder(db, id) {
  const o = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!o) throw new Error('NOT_FOUND');
  const items = db.prepare(`${ITEM_SQL} WHERE i.order_id = ? ORDER BY i.id`).all(id).map(toItem);
  const payments = db.prepare('SELECT amount, date FROM payments WHERE order_id = ? ORDER BY id').all(id).map(r => ({ ...r }));
  const subtotal = items.reduce((a, i) => a + i.price, 0);
  const total = subtotal - o.discount;
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  let status = 'open';
  if (o.cancelled) status = 'cancelled';
  else if (items.every(i => i.stage === 'delivered')) status = 'delivered';
  else if (items.every(i => DONE.includes(i.stage))) status = 'ready';
  return { id, customer: getCustomer(db, o.customer_id), createdDate: o.created_date, dueDate: o.due_date,
    status, createdAt: o.created_at, sellerName: o.seller_name, vatNumber: o.vat_number, vatRate: o.vat_rate,
    cancelledAt: o.cancelled_at, creditNo: o.credit_no, subtotal, discount: o.discount, payMethod: o.pay_method, total, paid, balance: total - paid, items, payments };
}
function listOrders(db, { customerId } = {}) {
  const rows = customerId
    ? db.prepare('SELECT id FROM orders WHERE customer_id = ? ORDER BY id DESC').all(customerId)
    : db.prepare('SELECT id FROM orders ORDER BY id DESC').all();
  return rows.map(r => getOrder(db, r.id));
}

// Correct measurements and details on a saved invoice. Prices are not changed here.
function updateItems(db, orderId, changes) {
  const put = db.prepare('UPDATE items SET measurements = ?, style = ? WHERE id = ? AND order_id = ?');
  transaction(db, () => {
    for (const c of changes) {
      if (!put.run(JSON.stringify(c.measurements), JSON.stringify(c.style), c.id, orderId).changes) throw new Error('NOT_FOUND');
    }
  });
}
// The invoice after (step 1) or before (step -1) this one; with no id, the first or last.
function adjacentOrder(db, id, step) {
  const sql = step > 0 ? 'SELECT id FROM orders WHERE id > ? ORDER BY id LIMIT 1' : 'SELECT id FROM orders WHERE id < ? ORDER BY id DESC LIMIT 1';
  return db.prepare(sql).get(id ?? (step > 0 ? 0 : Number.MAX_SAFE_INTEGER))?.id ?? null;
}
// The collar, cuff, etc. the customer chose last time, to pre-fill the next order.
function lastStyle(db, customerId, garmentTypeId) {
  const r = db.prepare(`SELECT i.style FROM items i JOIN orders o ON o.id = i.order_id
    WHERE o.customer_id = ? AND i.garment_type_id = ? AND o.cancelled = 0 ORDER BY i.id DESC LIMIT 1`).get(customerId, garmentTypeId);
  return r ? JSON.parse(r.style) : {};
}

function liveOrderOfItem(db, itemId) {
  const r = db.prepare(`SELECT i.stage, i.stages, o.cancelled FROM items i JOIN orders o ON o.id = i.order_id WHERE i.id = ?`).get(itemId);
  if (!r) throw new Error('NOT_FOUND');
  if (r.cancelled) throw new Error('CANCELLED');
  return r;
}
function addPayment(db, orderId, amount, today) {
  const o = getOrder(db, orderId);
  if (o.status === 'cancelled') throw new Error('CANCELLED');
  if (!isAmount(amount) || amount === 0 || amount > o.balance) throw new Error('BAD_AMOUNT');
  db.prepare('INSERT INTO payments(order_id, amount, date) VALUES(?, ?, ?)').run(orderId, amount, today);
}
function advanceItem(db, itemId, stage, now = new Date()) {
  const r = liveOrderOfItem(db, itemId);
  const allowed = JSON.parse(r.stages).includes(stage) || (stage === 'delivered' && DONE.includes(r.stage));
  if (!allowed) throw new Error('BAD_STAGE');
  if (stage === r.stage) return;
  transaction(db, () => {
    db.prepare('UPDATE items SET stage = ? WHERE id = ?').run(stage, itemId);
    db.prepare(`INSERT INTO stage_log(item_id, stage, at, worker)
      SELECT i.id, ?, ?, COALESCE(w.name, '') FROM items i LEFT JOIN workers w ON w.id = i.worker_id WHERE i.id = ?`).run(stage, stamp(now), itemId);
  });
}
// What a scanned measurement sheet shows: every piece, where it is, and what comes next.
function tracking(db, orderId) {
  const order = getOrder(db, orderId);
  const log = db.prepare('SELECT stage, at, worker FROM stage_log WHERE item_id = ? ORDER BY id');
  const next = i => order.status === 'cancelled' || i.stage === 'delivered' ? null
    : i.stage === 'ready' ? 'delivered' : i.stages[i.stages.indexOf(i.stage) + 1];
  return { id: order.id, customer: order.customer.name, dueDate: order.dueDate, status: order.status,
    items: order.items.map(i => ({ id: i.id, garment: i.garment, fabric: i.fabric, stage: i.stage, next: next(i), history: log.all(i.id).map(x => ({ ...x })) })) };
}
function assignWorker(db, itemId, workerId) {
  liveOrderOfItem(db, itemId);
  db.prepare('UPDATE items SET worker_id = ? WHERE id = ?').run(workerId || null, itemId);
}
// Cancelling never removes the invoice; it issues the next credit note against it.
function cancelOrder(db, orderId, now = new Date()) {
  db.prepare(`UPDATE orders SET cancelled = 1, cancelled_at = ?, credit_no = (SELECT COALESCE(MAX(credit_no), 0) + 1 FROM orders)
    WHERE id = ? AND cancelled = 0`).run(stamp(now), orderId);
}
// Items still in the shop (not cancelled, not delivered), soonest due first.
function listItems(db, { stage, workerId } = {}) {
  return db.prepare(`SELECT x.*, o.due_date, c.name AS customer FROM (${ITEM_SQL}) x
    JOIN orders o ON o.id = x.order_id JOIN customers c ON c.id = o.customer_id
    WHERE o.cancelled = 0 AND x.stage <> 'delivered' AND (?1 IS NULL OR x.stage = ?1) AND (?2 IS NULL OR x.worker_id = ?2)
    ORDER BY o.due_date, x.id`).all(stage || null, workerId || null)
    .map(r => ({ ...toItem(r), dueDate: r.due_date, customer: r.customer }));
}
function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function dashboard(db, today) {
  const orders = listOrders(db).filter(o => o.status !== 'cancelled').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const open = orders.filter(o => o.status === 'open');
  return {
    late: open.filter(o => o.dueDate < today),
    dueToday: open.filter(o => o.dueDate === today),
    dueTomorrow: open.filter(o => o.dueDate === addDays(today, 1)),
    ready: orders.filter(o => o.status === 'ready'),
    outstanding: orders.reduce((a, o) => a + o.balance, 0),
  };
}
module.exports = { parseMoney, createOrder, getOrder, listOrders, addPayment, advanceItem, tracking, assignWorker, cancelOrder, listItems, dashboard, lastStyle, updateItems, adjacentOrder, MIDDLE };
