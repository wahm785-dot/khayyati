const test = require('node:test'), assert = require('node:assert');
const { openDb } = require('../src/core/db');
const { createApi } = require('../src/api');
test('locked session sees no money and cannot manage', () => {
  const db = openDb(':memory:'), api = createApi(() => db, () => '2026-12-24');
  assert.equal(api.call('state').setup, true);
  api.call('setup', { shopName: 'x', password: '1234', backupDir: '' });
  assert.throws(() => api.call('setup', { password: '9999' }), /LOCKED/);
  const customerId = api.call('saveCustomer', { name: 'a', phone: '0501234567' });
  const id = api.call('createOrder', { customerId, dueDate: '2026-12-24', items: [{ garmentTypeId: 1, price: 500, stages: [] }], deposit: 100 });
  assert.equal(api.call('getOrder', id).balance, 400);
  api.call('lock');
  const locked = JSON.stringify([api.call('getOrder', id), api.call('dashboard'), api.call('listItems', {}), api.call('listOrders', {})]);
  assert.ok(!/"(price|total|paid|balance|outstanding|payments)"/.test(locked));
  for (const n of ['createOrder', 'addPayment', 'saveSettings', 'cancelOrder', 'setPassword', 'saveWorker'])
    assert.throws(() => api.call(n, {}), /LOCKED/, n);
  assert.throws(() => api.call('constructor'), /NOT_FOUND/);
  assert.throws(() => api.call('unlock', 'bad'), /WRONG_PASSWORD/);
});
