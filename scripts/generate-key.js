const path = require('path');
const { generateLicense } = require('../electron/services/license');

// Usage: node scripts/generate-key.js [days]
//   days – optional number of days until expiry (null for perpetual)
const days = process.argv[2] ? parseInt(process.argv[2], 10) : null;
const licence = generateLicense({ expiresInDays: days });
console.log('Licence Key:');
console.log(licence);
