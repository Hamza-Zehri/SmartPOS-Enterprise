const express = require('express');
const path = require('path');
const fs = require('fs');
const { authMiddleware, requirePermission, auditLog } = require('../middleware/auth');
const { createBackup, restoreBackup, listBackups } = require('../services/backup');
const { getDB } = require('../database/db');

const router = express.Router();
router.use(authMiddleware);

router.get('/', requirePermission('backup.create'), (req, res) => {
  res.json({ success: true, data: listBackups() });
});

router.post('/create', requirePermission('backup.create'), async (req, res) => {
  try {
    const db = getDB();
    const settings = db.prepare('SELECT backup_path FROM business_settings WHERE id=1').get();
    const { app } = require('electron');
    const defaultPath = path.join(app.getPath('documents'), 'SmartPOS Backups');
    const destDir = settings.backup_path || defaultPath;
    const result = await createBackup(destDir, req.user.id, 'manual');
    auditLog(db, req.user.id, 'BACKUP_CREATE', 'system', null, `Backup created: ${result.filename} (${(result.file_size/1024/1024).toFixed(1)} MB)`);
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.post('/restore', requirePermission('backup.restore'), async (req, res) => {
  try {
    const { file_path } = req.body;
    if (!file_path) return res.status(400).json({ success: false, error: 'file_path required' });
    const result = await restoreBackup(file_path);
    const db = getDB();
    auditLog(db, req.user.id, 'BACKUP_RESTORE', 'system', null, `Backup restored from: ${path.basename(file_path)}`);
    res.json({ success: true, data: result, message: 'Restore complete. Please restart SmartPOS.' });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

router.delete('/:id', requirePermission('backup.create'), (req, res) => {
  const db = getDB();
  const b = db.prepare('SELECT * FROM backups WHERE id=?').get(req.params.id);
  if (!b) return res.status(404).json({ success: false, error: 'Not found' });
  try { if (fs.existsSync(b.file_path)) fs.unlinkSync(b.file_path); } catch {}
  db.prepare('DELETE FROM backups WHERE id=?').run(req.params.id);
  res.json({ success: true });
});

module.exports = router;
