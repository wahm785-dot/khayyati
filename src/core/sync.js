// Online garment tracking for the tailor's and ironer's phones. The shop works without it;
// when there is internet, phone moves come in and the current stages go out.
const crypto = require('node:crypto');
const { transaction } = require('./db');

// The publishable key is meant to be shipped: it reaches only the four tracking functions.
const URL_ = process.env.KHY_TRACK_URL || 'https://zaogpmpzakazwvyfyxuq.supabase.co';
const PUBLIC_KEY = 'sb_publishable_0x2_PZlT5fucILrQZiGV4w_xNxWZxg2';
const ORDER = ['received', 'stitching', 'ironing', 'ready', 'delivered'];

const get = (db, key) => db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? '';
const put = (db, key, value) => db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
const enabled = db => Boolean(get(db, 'trackingShop'));
const shopKey = db => enabled(db) ? `${get(db, 'trackingShop')}.${get(db, 'trackingSecret')}` : '';

function setKey(db, shop, secret) {
  transaction(db, () => { put(db, 'trackingShop', shop); put(db, 'trackingSecret', secret); put(db, 'trackingCursor', 0); });
}
function enable(db) {
  if (!enabled(db)) setKey(db, crypto.randomUUID(), crypto.randomBytes(32).toString('hex'));
}
function useKey(db, key) {
  const m = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([0-9a-f]{64})$/.exec(String(key).trim());
  if (!m) throw new Error('BAD_KEY');
  setKey(db, m[1], m[2]);
}

const workerCodes = db => db.prepare('SELECT id, name, code FROM workers WHERE active = 1 ORDER BY id').all().map(r => ({ ...r }));
function setWorkerCode(db, id, on) {
  let code = null;
  if (on) do { code = String(crypto.randomInt(10000000, 100000000)); } while (db.prepare('SELECT 1 FROM workers WHERE code = ?').get(code));
  db.prepare('UPDATE workers SET code = ? WHERE id = ?').run(code, id);
  return code;
}

// Phones only move a piece forwards; a late or repeated move changes nothing.
function apply(db, events) {
  const find = db.prepare('SELECT i.stage, o.cancelled FROM items i JOIN orders o ON o.id = i.order_id WHERE i.id = ?');
  const name = db.prepare('SELECT name FROM workers WHERE id = ?'); // the service knows workers by number only
  let changed = 0;
  transaction(db, () => {
    for (const e of events) {
      const item = find.get(e.item_id);
      if (item && !item.cancelled && ORDER.indexOf(e.stage) > ORDER.indexOf(item.stage)) {
        db.prepare('UPDATE items SET stage = ? WHERE id = ?').run(e.stage, e.item_id);
        db.prepare('INSERT INTO stage_log(item_id, stage, at, worker) VALUES(?, ?, ?, ?)')
          .run(e.item_id, e.stage, new Date(e.at).toISOString().replace(/\.\d+Z$/, 'Z'), name.get(Number(e.worker))?.name ?? '');
        changed++;
      }
      put(db, 'trackingCursor', e.id);
    }
  });
  return changed;
}

async function rpc(fetch, name, body) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: PUBLIC_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('SYNC_FAILED');
  const value = await r.json();
  if (value.error) throw new Error('SYNC_DENIED');
  return value;
}

// Returns how many pieces a phone moved since last time.
async function syncOnce(db, fetch) {
  const who = { p_shop: get(db, 'trackingShop'), p_secret: get(db, 'trackingSecret') };
  const { events } = await rpc(fetch, 'sync_pull', { ...who, p_after: Number(get(db, 'trackingCursor')) || 0 });
  const changed = apply(db, events);
  const pieces = db.prepare(`SELECT * FROM (SELECT i.id AS item_id, i.order_id, i.stage, o.due_date AS due,
      ROW_NUMBER() OVER (PARTITION BY i.order_id ORDER BY i.id) AS n
    FROM items i JOIN orders o ON o.id = i.order_id WHERE o.cancelled = 0) WHERE stage <> 'delivered'`).all().map(r => ({ ...r }));
  const workers = workerCodes(db).filter(w => w.code).map(w => ({ worker_id: w.id, code: w.code }));
  await rpc(fetch, 'sync_push', { ...who, p_name: '', p_pieces: pieces, p_workers: workers });
  return changed;
}
module.exports = { enable, enabled, useKey, shopKey, workerCodes, setWorkerCode, syncOnce };
