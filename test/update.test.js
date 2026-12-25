const test = require('node:test'), assert = require('node:assert');
const { isNewer, checkLatest, RELEASES_PAGE } = require('../src/update');
test('version comparison', () => {
  assert.equal(isNewer('v1.10.0', '1.9.0'), true);
  assert.equal(isNewer('1.1.0', '1.1.0'), false);
  assert.equal(isNewer('1.0.9', '1.1.0'), false);
  assert.equal(isNewer('junk', '1.1.0'), false);
});
test('latest release: newer, same, offline and private all behave', async () => {
  const reply = (ok, tag) => async () => ({ ok, json: async () => ({ tag_name: tag }) });
  assert.deepEqual(await checkLatest(reply(true, 'v1.2.0'), '1.1.0'), { version: '1.2.0', url: RELEASES_PAGE });
  assert.equal(await checkLatest(reply(true, 'v1.1.0'), '1.1.0'), null);
  assert.equal(await checkLatest(reply(false), '1.1.0'), null);
  assert.equal(await checkLatest(async () => { throw new Error('offline'); }, '1.1.0'), null);
});
