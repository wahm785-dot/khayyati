const { DatabaseSync } = require('node:sqlite');
const TABLES = ['settings', 'garment_types', 'workers', 'customers', 'measurements', 'orders', 'items', 'payments'];
const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS garment_types(id INTEGER PRIMARY KEY, name TEXT NOT NULL, fields TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS workers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE, notes TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS measurements(customer_id INTEGER NOT NULL REFERENCES customers(id),
  garment_type_id INTEGER NOT NULL REFERENCES garment_types(id), data TEXT NOT NULL, PRIMARY KEY(customer_id, garment_type_id));
CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id),
  created_date TEXT NOT NULL, due_date TEXT NOT NULL, cancelled INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id),
  garment_type_id INTEGER NOT NULL REFERENCES garment_types(id), fabric TEXT NOT NULL, notes TEXT NOT NULL,
  price INTEGER NOT NULL, stages TEXT NOT NULL, stage TEXT NOT NULL, worker_id INTEGER REFERENCES workers(id), measurements TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS stage_log(id INTEGER PRIMARY KEY, item_id INTEGER NOT NULL REFERENCES items(id), stage TEXT NOT NULL, at TEXT NOT NULL, worker TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL REFERENCES orders(id), amount INTEGER NOT NULL, date TEXT NOT NULL);
`;
// The order of the shop's paper sheet.
const THOBE = ['الطول', 'الكتف', 'اليد', 'الوسع', 'الرقبة', 'تحت', 'وسع اليد', 'مرفق اليد', 'مفصل اليد', 'ورك'];
const OLD_THOBE = ['الطول', 'الكتف', 'الصدر', 'الوسط', 'الأرداف', 'طول الكم', 'وسع الكم', 'الكبك', 'الرقبة', 'أسفل الثوب'];

function openDb(file) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  const fresh = db.prepare('PRAGMA user_version').get().user_version === 0;
  db.exec(SCHEMA);
  if (fresh) {
    db.prepare('INSERT INTO garment_types(name, fields) VALUES(?, ?)').run('ثوب سعودي', JSON.stringify(THOBE));
    db.exec('PRAGMA user_version = 1');
  }
  // Upgrades, also applied to restored older backups.
  const addColumn = (table, name, type) => {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
  };
  addColumn('workers', 'code', 'TEXT');
  addColumn('items', 'style', "TEXT NOT NULL DEFAULT '{}'");
  addColumn('orders', 'discount', 'INTEGER NOT NULL DEFAULT 0');
  addColumn('orders', 'pay_method', "TEXT NOT NULL DEFAULT ''");
  // What was on the invoice the day it was issued; NULL only on orders saved before these columns.
  for (const name of ['created_at', 'seller_name', 'vat_number', 'vat_rate', 'cancelled_at']) addColumn('orders', name, 'TEXT');
  addColumn('orders', 'credit_no', 'INTEGER');
  for (const name of ['phone2', 'tax_no', 'ref_no']) addColumn('customers', name, "TEXT NOT NULL DEFAULT ''");
  // The shop tracks four steps: shop, tailor, ironing, ready. Orders saved with the older steps move onto them.
  const steps = '["received","stitching","ironing","ready"]';
  db.prepare(`UPDATE items SET stages = ?, stage = CASE stage WHEN 'cutting' THEN 'received' WHEN 'embroidery' THEN 'stitching'
    WHEN 'handwork' THEN 'stitching' WHEN 'finishing' THEN 'ironing' ELSE stage END WHERE stages <> ?`).run(steps, steps);
  db.prepare('UPDATE garment_types SET fields = ? WHERE fields = ?').run(JSON.stringify(THOBE), JSON.stringify(OLD_THOBE));
  return db;
}

function transaction(db, fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}
module.exports = { openDb, transaction, TABLES };
