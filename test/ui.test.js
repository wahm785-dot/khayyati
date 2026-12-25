const test = require('node:test'), assert = require('node:assert');
const { DICT } = require('../src/renderer/i18n');
test('ar and en have identical keys', () => assert.deepEqual(Object.keys(DICT.ar).sort(), Object.keys(DICT.en).sort()));
