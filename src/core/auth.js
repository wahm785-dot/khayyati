const crypto = require('node:crypto');
const hash = (pw, salt) => crypto.scryptSync(String(pw), salt, 32);
const stored = db => db.prepare("SELECT value FROM settings WHERE key = 'passwordHash'").get()?.value;

const hasPassword = db => !!stored(db);
function setPassword(db, pw) {
  if (String(pw ?? '').length < 4) throw new Error('TOO_SHORT');
  const salt = crypto.randomBytes(16);
  db.prepare("INSERT INTO settings VALUES('passwordHash', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(`${salt.toString('hex')}:${hash(pw, salt).toString('hex')}`);
}
function checkPassword(db, pw) {
  const v = stored(db);
  if (!v) return false;
  const [salt, h] = v.split(':').map(x => Buffer.from(x, 'hex'));
  return crypto.timingSafeEqual(hash(pw, salt), h);
}
module.exports = { hasPassword, setPassword, checkPassword };
