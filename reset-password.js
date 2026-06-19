/**
 * SmartPOS Enterprise — Password Reset Utility
 * Run: node reset-password.js
 * Resets admin user password to: admin123
 */
const path = require('path');
const os = require('os');

// Try to find the database
const possiblePaths = [
  path.join(os.homedir(), 'AppData', 'Roaming', 'SmartPOS Enterprise', 'smartpos.db'),
  path.join(process.cwd(), 'data', 'smartpos.db'),
  path.join(__dirname, 'data', 'smartpos.db'),
];

let dbPath = null;
const fs = require('fs');
for (const p of possiblePaths) {
  if (fs.existsSync(p)) { dbPath = p; break; }
}

if (!dbPath) {
  console.error('Database not found. Looked in:', possiblePaths);
  process.exit(1);
}

try {
  const Database = require('better-sqlite3');
  const bcrypt = require('bcryptjs');
  const db = new Database(dbPath);
  const hash = bcrypt.hashSync('admin123', 10);
  db.prepare("UPDATE users SET password_hash=?, failed_attempts=0, locked_until=NULL WHERE username='admin'").run(hash);
  db.close();
  console.log('✅ Password reset successfully!');
  console.log('   Username: admin');
  console.log('   Password: admin123');
  console.log('   Please change your password after login.');
} catch (e) {
  console.error('Error:', e.message);
  console.log('Make sure better-sqlite3 and bcryptjs are installed: npm install');
}
