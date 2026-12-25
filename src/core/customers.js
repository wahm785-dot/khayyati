const { normalizePhone, toAsciiDigits } = require('./normalize');

const toCustomer = ({ tax_no, ref_no, ...r }) => ({ ...r, taxNo: tax_no, refNo: ref_no });
function getCustomer(db, id) {
  const r = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  if (!r) throw new Error('NOT_FOUND');
  return toCustomer(r);
}
// Fields left undefined keep their saved value.
function saveCustomer(db, { id, ...input }) {
  const cur = id ? getCustomer(db, id) : { notes: '', phone2: '', taxNo: '', refNo: '' };
  const v = { ...cur, ...Object.fromEntries(Object.entries(input).filter(([, x]) => x !== undefined)) };
  const name = String(v.name ?? '').trim();
  const phone = normalizePhone(v.phone);
  if (!name) throw new Error('NAME_REQUIRED');
  if (!phone) throw new Error('PHONE_REQUIRED');
  const other = db.prepare('SELECT id FROM customers WHERE phone = ?').get(phone);
  if (other && other.id !== id) throw new Error('DUPLICATE_PHONE');
  const row = [name, phone, v.notes, normalizePhone(v.phone2), v.taxNo, v.refNo];
  if (id) { db.prepare('UPDATE customers SET name=?, phone=?, notes=?, phone2=?, tax_no=?, ref_no=? WHERE id=?').run(...row, id); return id; }
  return Number(db.prepare('INSERT INTO customers(name, phone, notes, phone2, tax_no, ref_no) VALUES(?, ?, ?, ?, ?, ?)').run(...row).lastInsertRowid);
}
function findByPhone(db, phone) {
  const r = db.prepare('SELECT * FROM customers WHERE phone = ?').get(normalizePhone(phone));
  return r ? toCustomer(r) : null;
}
function searchCustomers(db, q) {
  q = String(q ?? '').trim();
  const digits = toAsciiDigits(q).replace(/[\s+()-]/g, '');
  let phone = '';
  if (/^\d+$/.test(digits)) phone = digits.length >= 9 ? normalizePhone(digits) : digits.replace(/^0/, '');
  return db.prepare(`SELECT id, name, phone FROM customers
    WHERE ?1 = '' OR instr(name, ?1) > 0 OR (?2 <> '' AND instr(phone, ?2) > 0)
    ORDER BY id DESC LIMIT 50`).all(q, phone).map(r => ({ ...r }));
}
function saveMeasurements(db, customerId, garmentTypeId, values) {
  db.prepare(`INSERT INTO measurements VALUES(?, ?, ?)
    ON CONFLICT(customer_id, garment_type_id) DO UPDATE SET data = excluded.data`)
    .run(customerId, garmentTypeId, JSON.stringify(values));
}
function getMeasurements(db, customerId, garmentTypeId) {
  const r = db.prepare('SELECT data FROM measurements WHERE customer_id = ? AND garment_type_id = ?').get(customerId, garmentTypeId);
  return r ? JSON.parse(r.data) : {};
}
module.exports = { findByPhone, saveCustomer, getCustomer, searchCustomers, saveMeasurements, getMeasurements };
