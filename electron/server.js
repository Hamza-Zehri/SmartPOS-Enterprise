const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDB } = require('./database/db');
const { seed } = require('./database/seed');

// Initialize DB and seed
getDB();
seed();

const app = express();
app.use(cors({ origin: '*' }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploaded files
const { app: electronApp } = require('electron');
const uploadsPath = path.join(electronApp.getPath('userData'), 'uploads');
const fs = require('fs');
if (!fs.existsSync(uploadsPath)) fs.mkdirSync(uploadsPath, { recursive: true });
app.use('/uploads', express.static(uploadsPath));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/sales', require('./routes/sales'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/loans', require('./routes/loans'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/backup', require('./routes/backup'));
app.use('/api', require('./routes/misc'));

// File upload endpoint
const multer = require('multer');
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(uploadsPath, req.body.type || 'misc');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + ext);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, error: 'No file uploaded' });
  const relativePath = `/uploads/${req.body.type || 'misc'}/${req.file.filename}`;
  res.json({ success: true, data: { path: relativePath, filename: req.file.filename } });
});

// Upload from local file path (Electron dialog gives us a local path)
app.post('/api/upload-local', express.json(), (req, res) => {
  const { localPath, type } = req.body;
  if (!localPath) return res.status(400).json({ success: false, error: 'localPath required' });
  const ext = path.extname(localPath);
  const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
  if (!allowed.includes(ext.toLowerCase())) return res.status(400).json({ success: false, error: 'Invalid image type' });
  const dir = path.join(uploadsPath, type || 'misc');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const filename = Date.now() + ext;
  const destPath = path.join(dir, filename);
  try {
    fs.copyFileSync(localPath, destPath);
    const relativePath = `/uploads/${type || 'misc'}/${filename}`;
    res.json({ success: true, data: { path: relativePath, filename } });
  } catch (e) {
    res.status(500).json({ success: false, error: 'Failed to copy file: ' + e.message });
  }
});

// Health check
app.get('/api/health', (req, res) => res.json({ success: true, version: '1.0.0', app: 'SmartPOS Enterprise Pakistan' }));

// Error handler
app.use((err, req, res, next) => {
  console.error('API Error:', err.message);
  res.status(500).json({ success: false, error: err.message });
});

let server;
function startServer(port = 4321) {
  return new Promise((resolve, reject) => {
    server = app.listen(port, '127.0.0.1', () => {
      console.log(`SmartPOS API running on http://127.0.0.1:${port}`);
      resolve(port);
    });
    server.on('error', (e) => {
      if (e.code === 'EADDRINUSE') startServer(port + 1).then(resolve).catch(reject);
      else reject(e);
    });
  });
}

function stopServer() {
  if (server) server.close();
}

module.exports = { startServer, stopServer };
