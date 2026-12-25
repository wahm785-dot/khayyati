const fs = require('node:fs'), path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { TABLES } = require('./db');
const NAME = /^tailor-\d{4}-\d{2}-\d{2}\.db$/;

function backupNow(db, dir, today) {
  if (!dir || !fs.existsSync(dir)) throw new Error('BACKUP_DIR_MISSING');
  const file = path.join(dir, `tailor-${today}.db`), tmp = file + '.tmp';
  fs.rmSync(tmp, { force: true });
  db.prepare('VACUUM INTO ?').run(tmp);
  fs.renameSync(tmp, file);
  for (const old of fs.readdirSync(dir).filter(f => NAME.test(f)).sort().slice(0, -30)) fs.rmSync(path.join(dir, old));
  return file;
}
function validateBackup(file) {
  let db;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') return false;
    if (db.prepare('PRAGMA user_version').get().user_version !== 1) return false;
    const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map(r => r.name);
    return TABLES.every(t => names.includes(t));
  } catch { return false; }
  finally { db?.close(); }
}
// The caller must close the live database first.
function restoreBackup(file, dbPath) {
  if (!validateBackup(file)) throw new Error('BAD_BACKUP');
  const tmp = dbPath + '.restoring';
  fs.copyFileSync(file, tmp);
  if (fs.existsSync(dbPath)) fs.copyFileSync(dbPath, dbPath + '.before-restore');
  fs.renameSync(tmp, dbPath);
}
module.exports = { backupNow, validateBackup, restoreBackup };
