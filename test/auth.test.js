const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const a = require('../src/core/auth');
test('manager password', () => {
  const db = openDb(':memory:');
  assert.equal(a.hasPassword(db), false);
  assert.throws(() => a.setPassword(db, '123'), /TOO_SHORT/);
  a.setPassword(db, 'secret1');
  assert.equal(a.checkPassword(db, 'secret1'), true);
  assert.equal(a.checkPassword(db, 'nope'), false);
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM settings').all()).includes('secret1'));
});
