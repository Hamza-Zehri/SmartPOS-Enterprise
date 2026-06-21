const lic = require('../electron/services/license');
const fs = require('fs');
const path = require('path');

const keys = [];
for (let i = 0; i < 15; i++) {
  keys.push(lic.generateLicense());
}

const out = keys.join('\n') + '\n';
const outPath = path.join(__dirname, '..', 'keys.txt');
fs.writeFileSync(outPath, out, { encoding: 'utf8' });
console.log('Generated 15 licence keys to', outPath);
