const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const { normalizePhone } = require('../src/core/normalize');
const c = require('../src/core/customers');
test('phones normalise to one form', () => {
  for (const p of ['٠٥٠ ١٢٣ ٤٥٦٧', '+966501234567', '00966501234567', '501234567', '+966 050 123 4567'])
    assert.equal(normalizePhone(p), '966501234567', p);
});
test('duplicate phone, search, measurements', () => {
  const db = openDb(':memory:');
  const id = c.saveCustomer(db, { name: 'أحمد', phone: '0501234567' });
  assert.throws(() => c.saveCustomer(db, { name: 'x', phone: '+966 50 123 4567' }), /DUPLICATE_PHONE/);
  assert.throws(() => c.saveCustomer(db, { name: ' ', phone: '1' }), /NAME_REQUIRED/);
  assert.equal(c.searchCustomers(db, '0501234567')[0].id, id);
  assert.equal(c.searchCustomers(db, 'أحم')[0].id, id);
  assert.equal(c.searchCustomers(db, '%').length, 0);
  c.saveMeasurements(db, id, 1, { 'الطول': '150' });
  assert.deepEqual(c.getMeasurements(db, id, 1), { 'الطول': '150' });
});
