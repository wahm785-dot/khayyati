const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
exports.tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'khy-'));
