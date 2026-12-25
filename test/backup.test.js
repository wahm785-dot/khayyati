const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const { tmp } = require('./helpers');
const { openDb } = require('../src/core/db');
const c = require('../src/core/customers'), b = require('../src/core/backup');
test('keeps newest 30, fails on missing dir', () => {
  const dir = tmp(), db = openDb(':memory:');
  for (let d = 1; d <= 31; d++) b.backupNow(db, dir, `2026-10-${String(d).padStart(2, '0')}`);
  b.backupNow(db, dir, '2026-10-31');
  const files = fs.readdirSync(dir).sort();
  assert.equal(files.length, 30); assert.equal(files[0], 'tailor-2026-10-02.db');
  assert.throws(() => b.backupNow(db, path.join(dir, 'none'), '2026-11-01'), /BACKUP_DIR_MISSING/);
  assert.throws(() => b.backupNow(db, '', '2026-11-01'), /BACKUP_DIR_MISSING/);
});
test('restore refuses foreign files and restores good ones', () => {
  const dir = tmp(), dbPath = path.join(dir, 'live.db'), bdir = tmp();
  let db = openDb(dbPath);
  c.saveCustomer(db, { name: 'a', phone: '0501111111' });
  const file = b.backupNow(db, bdir, '2026-12-24');
  c.saveCustomer(db, { name: 'b', phone: '0502222222' });
  db.close();
  const junk = path.join(dir, 'junk.db'); fs.writeFileSync(junk, 'hello');
  const before = fs.readFileSync(dbPath);
  assert.throws(() => b.restoreBackup(junk, dbPath), /BAD_BACKUP/);
  assert.deepEqual(fs.readFileSync(dbPath), before);
  b.restoreBackup(file, dbPath);
  db = openDb(dbPath);
  assert.equal(c.searchCustomers(db, '').length, 1);
  assert.ok(fs.existsSync(dbPath + '.before-restore'));
});
