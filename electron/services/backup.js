const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const archiver = require('archiver');
const { getDB } = require('../database/db');

const BACKUP_KEY = 'SmartPOS_Enterprise_Backup_Key_2026';

function encrypt(buffer) {
  const key = crypto.scryptSync(BACKUP_KEY, 'smartpos_salt_pk', 32);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([cipher.update(buffer), cipher.final()]);
  return Buffer.concat([iv, encrypted]);
}

function decrypt(buffer) {
  const key = crypto.scryptSync(BACKUP_KEY, 'smartpos_salt_pk', 32);
  const iv = buffer.slice(0, 16);
  const encrypted = buffer.slice(16);
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]);
}

async function createBackup(destDir, userId, type = 'manual') {
  const db = getDB();
  const settings = db.prepare('SELECT * FROM business_settings WHERE id=1').get();
  const bizName = (settings.name || 'smartpos').replace(/\s+/g, '_').toLowerCase();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `${bizName}_${timestamp}.shopbackup`;
  const finalPath = path.join(destDir, filename);

  // Ensure dest exists
  if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });

  const tmpPath = finalPath + '.tmp';

  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(tmpPath);
    const archive = archiver('zip', { zlib: { level: 9 } });

    output.on('close', () => {
      // Encrypt the zip
      try {
        const zipBuffer = fs.readFileSync(tmpPath);
        const encrypted = encrypt(zipBuffer);
        const checksum = crypto.createHash('sha256').update(zipBuffer).digest('hex');
        fs.writeFileSync(finalPath, encrypted);
        fs.unlinkSync(tmpPath);

        const fileSize = fs.statSync(finalPath).size;

        // Record in DB
        db.prepare(`INSERT INTO backups (filename,file_path,file_size,type,status,checksum,created_by) VALUES (?,?,?,?,?,?,?)`)
          .run(filename, finalPath, fileSize, type, 'success', checksum, userId || null);

        // Cleanup old backups
        const keepCount = settings.backup_keep || 10;
        const oldBackups = db.prepare(`SELECT * FROM backups WHERE type=? ORDER BY created_at DESC LIMIT -1 OFFSET ?`).all(type, keepCount);
        for (const old of oldBackups) {
          try { if (fs.existsSync(old.file_path)) fs.unlinkSync(old.file_path); } catch {}
          db.prepare(`DELETE FROM backups WHERE id=?`).run(old.id);
        }

        resolve({ filename, file_path: finalPath, file_size: fileSize, checksum });
      } catch (e) {
        reject(e);
      }
    });

    archive.on('error', reject);
    archive.pipe(output);

    // Add manifest
    const manifest = {
      version: '1.0.0',
      created_at: new Date().toISOString(),
      business_name: settings.name,
      app: 'SmartPOS Enterprise Pakistan'
    };
    archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });

    // Add database dump (export all tables as JSON)
    const tables = ['business_settings','roles','users','categories','products','product_variants','customers','suppliers','sales','sale_items','customer_loans','loan_payments','purchases','purchase_items','stock_movements','returns','return_items','expenses','income','cash_drawers'];
    const dump = {};
    for (const t of tables) {
      try { dump[t] = db.prepare(`SELECT * FROM ${t}`).all(); } catch { dump[t] = []; }
    }
    archive.append(JSON.stringify(dump, null, 2), { name: 'database.json' });

    archive.finalize();
  });
}

async function restoreBackup(backupFilePath) {
  if (!fs.existsSync(backupFilePath)) throw new Error('Backup file not found');

  const encrypted = fs.readFileSync(backupFilePath);
  let zipBuffer;
  try { zipBuffer = decrypt(encrypted); } catch { throw new Error('Invalid backup file or wrong key'); }

  // Write temp zip
  const tmpZip = backupFilePath + '.restore.zip';
  fs.writeFileSync(tmpZip, zipBuffer);

  const AdmZip = require('adm-zip');
  const zip = new AdmZip(tmpZip);
  fs.unlinkSync(tmpZip);

  const manifestEntry = zip.getEntry('manifest.json');
  if (!manifestEntry) throw new Error('Invalid backup: missing manifest');
  const manifest = JSON.parse(manifestEntry.getData().toString('utf8'));

  const dbEntry = zip.getEntry('database.json');
  if (!dbEntry) throw new Error('Invalid backup: missing database');
  const dump = JSON.parse(dbEntry.getData().toString('utf8'));

  // Restore data
  const db = getDB();
  const restore = db.transaction(() => {
    // Restore each table
    const insertOrder = ['roles','business_settings','categories','suppliers','customers','users','products','product_variants','sales','sale_items','customer_loans','loan_payments','purchases','purchase_items','stock_movements','returns','return_items','expenses','income','cash_drawers'];
    for (const table of insertOrder) {
      if (!dump[table] || !dump[table].length) continue;
      try {
        db.prepare(`DELETE FROM ${table}`).run();
        const first = dump[table][0];
        const cols = Object.keys(first);
        const placeholders = cols.map(() => '?').join(',');
        const insert = db.prepare(`INSERT OR REPLACE INTO ${table} (${cols.join(',')}) VALUES (${placeholders})`);
        for (const row of dump[table]) insert.run(...cols.map(c => row[c]));
      } catch (e) { console.error(`Error restoring ${table}:`, e.message); }
    }
  });
  restore();

  return { manifest, tables_restored: Object.keys(dump).length };
}

function listBackups() {
  const db = getDB();
  return db.prepare(`SELECT b.*, u.name as created_by_name FROM backups b LEFT JOIN users u ON b.created_by=u.id ORDER BY b.created_at DESC`).all();
}

module.exports = { createBackup, restoreBackup, listBackups };
