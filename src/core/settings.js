const DEFAULTS = { shopName: '', shopPhone: '', taxNumber: '', vatRate: '15', currency: 'SAR', lang: 'ar', backupDir: '' };

function getSettings(db) {
  const out = { ...DEFAULTS };
  for (const r of db.prepare('SELECT key, value FROM settings').all()) if (r.key in DEFAULTS) out[r.key] = r.value;
  return out;
}
function saveSettings(db, patch) {
  const put = db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
  for (const [k, v] of Object.entries(patch)) if (k in DEFAULTS) put.run(k, String(v));
}
function listGarmentTypes(db) {
  return db.prepare('SELECT * FROM garment_types ORDER BY id').all().map(r => ({ id: r.id, name: r.name, fields: JSON.parse(r.fields) }));
}
function saveGarmentType(db, { id, name, fields }) {
  name = String(name ?? '').trim();
  if (!name) throw new Error('NAME_REQUIRED');
  const json = JSON.stringify([...new Set(fields.map(f => String(f).trim()).filter(Boolean))]);
  if (id) { db.prepare('UPDATE garment_types SET name = ?, fields = ? WHERE id = ?').run(name, json, id); return id; }
  return Number(db.prepare('INSERT INTO garment_types(name, fields) VALUES(?, ?)').run(name, json).lastInsertRowid);
}
function listWorkers(db) {
  return db.prepare('SELECT * FROM workers ORDER BY id').all().map(r => ({ ...r, active: !!r.active }));
}
function saveWorker(db, { id, name, active = true }) {
  name = String(name ?? '').trim();
  if (!name) throw new Error('NAME_REQUIRED');
  if (id) { db.prepare('UPDATE workers SET name = ?, active = ? WHERE id = ?').run(name, active ? 1 : 0, id); return id; }
  return Number(db.prepare('INSERT INTO workers(name, active) VALUES(?, ?)').run(name, active ? 1 : 0).lastInsertRowid);
}
module.exports = { getSettings, saveSettings, listGarmentTypes, saveGarmentType, listWorkers, saveWorker };
