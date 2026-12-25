const test = require('node:test'), assert = require('node:assert'), path = require('node:path');
const { tmp } = require('./helpers');
const { openDb } = require('../src/core/db');
const s = require('../src/core/settings');
test('seeds the thobe garment type once', () => {
  const f = path.join(tmp(), 'a.db'); openDb(f).close();
  const types = s.listGarmentTypes(openDb(f));
  assert.equal(types.length, 1);
  assert.equal(types[0].name, 'ثوب سعودي');
  assert.equal(types[0].fields.length, 10);
});
test('default currency is SAR and lang is ar', () => {
  const st = s.getSettings(openDb(':memory:'));
  assert.equal(st.currency, 'SAR'); assert.equal(st.lang, 'ar');
});
test('saveSettings keeps unpatched keys and ignores unknown', () => {
  const db = openDb(':memory:');
  s.saveSettings(db, { shopName: 'x', passwordHash: 'zz' });
  assert.equal(s.getSettings(db).currency, 'SAR');
  assert.equal(s.getSettings(db).shopName, 'x');
  assert.equal(s.getSettings(db).passwordHash, undefined);
});
