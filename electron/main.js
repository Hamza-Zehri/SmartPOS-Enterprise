const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { startServer, stopServer } = require('./server');
const { closeDB, getDB } = require('./database/db');
const { createBackup, listBackups } = require('./services/backup');
const cron = require('node-cron');
// License service
const { verifyLicense, loadLicense, saveLicense, getLicenseStatus, startTrial } = require('./services/license');
const { getHotkeys, setHotkeys, registerAll, unregisterAll } = require('./services/hotkeys');

let mainWindow = null;
let apiPort = 4321;
let cronJob = null;

// Security: disable Node in renderer
app.commandLine.appendSwitch('disable-features', 'OutOfBlinkCors');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: 'SmartPOS Enterprise',
    icon: path.join(__dirname, '../assets/icon.ico'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true
    },
    show: false,
    backgroundColor: '#0f172a'
  });

  // Remove default menu in production
  if (!process.env.VITE_DEV_SERVER_URL) {
    Menu.setApplicationMenu(null);
  }

  const loadURL = process.env.VITE_DEV_SERVER_URL
    ? process.env.VITE_DEV_SERVER_URL
    : `file://${path.join(__dirname, '../dist/index.html')}`;

  mainWindow.loadURL(loadURL);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(async () => {
  try {
    apiPort = await startServer(4321);
    setupScheduledBackup();
  } catch (e) {
    console.error('Failed to start API server:', e.message);
  }
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    triggerAutoBackup();
    stopServer();
    closeDB();
    if (cronJob) cronJob.stop();
    app.quit();
  }
});

// ─── IPC Handlers ─────────────────────────────────────────────────────────────
ipcMain.handle('get-api-port', () => apiPort);

// License verification IPC
ipcMain.handle('license:is-verified', async () => {
  const stored = loadLicense();
  return stored && verifyLicense(stored);
});

ipcMain.handle('license:activate', async (event, licenceKey) => {
   const cleanKey = (licenceKey || '').trim();
   if (verifyLicense(cleanKey)) {
     saveLicense(cleanKey);
     return { success: true };
   }
   return { success: false, error: 'Invalid licence or not for this machine.' };
});

ipcMain.handle('license:trial-status', async () => {
  return getLicenseStatus();
});

ipcMain.handle('license:start-trial', async () => {
  startTrial();
  return getLicenseStatus();
});

ipcMain.handle('open-file-dialog', async (event, options) => {
  const result = await dialog.showOpenDialog(mainWindow, options || {
    properties: ['openFile'],
    filters: [{ name: 'SmartPOS Backup', extensions: ['shopbackup'] }]
  });
  return result;
});

ipcMain.handle('save-file-dialog', async (event, options) => {
  const result = await dialog.showSaveDialog(mainWindow, options || {
    title: 'Save Backup',
    defaultPath: 'backup.shopbackup',
    filters: [{ name: 'SmartPOS Backup', extensions: ['shopbackup'] }]
  });
  return result;
});

ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
  return result;
});

ipcMain.handle('select-image-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Image',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'gif'] }]
  });
  return result;
});

ipcMain.handle('open-path', async (event, filePath) => {
  await shell.showItemInFolder(filePath);
});

ipcMain.handle('create-backup-now', async (event, { destDir, userId }) => {
  try {
    const result = await createBackup(destDir, userId, 'manual');
    return { success: true, data: result };
  } catch (e) {
    return { success: false, error: e.message };
  }
});

ipcMain.handle('open-whatsapp', async (event, { phone, message }) => {
  const num = phone.replace(/\D/g, '');
  const fullNum = num.startsWith('92') ? num : '92' + num.replace(/^0/, '');
  const url = `https://wa.me/${fullNum}?text=${encodeURIComponent(message)}`;
  await shell.openExternal(url);
});

ipcMain.handle('print-receipt', async (event, { html, silent }) => {
  return new Promise((resolve, reject) => {
    let printWindow = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    printWindow.webContents.on('did-finish-load', () => {
      printWindow.webContents.print({
        silent: silent !== undefined ? !!silent : false,
        printBackground: true,
        margins: {
          marginType: 'none'
        }
      }, (success, errorType) => {
        printWindow.destroy();
        printWindow = null;
        if (!success) {
          reject(new Error(errorType || 'Printing cancelled or failed'));
        } else {
          resolve(true);
        }
      });
    });

    printWindow.webContents.on('did-fail-load', (e) => {
      printWindow.destroy();
      printWindow = null;
      reject(new Error('Failed to load receipt HTML in printer window'));
    });
  });
});

ipcMain.handle('get-app-version', () => app.getVersion());
ipcMain.handle('get-user-data-path', () => app.getPath('userData'));
ipcMain.handle('get-documents-path', () => app.getPath('documents'));

const SETUP_STATE_PATH = path.join(app.getPath('userData'), 'setup-state.json');

ipcMain.handle('setup:is-complete', () => {
  try {
    const state = JSON.parse(fs.readFileSync(SETUP_STATE_PATH, 'utf8'));
    return state && state.done === true;
  } catch (_) {}

  try {
    const settings = getDB().prepare(`SELECT name FROM business_settings WHERE id=1`).get();
    return !!(settings && settings.name && settings.name !== 'My Store');
  } catch (_) {
    return false;
  }
});

ipcMain.handle('setup:mark-complete', () => {
  fs.mkdirSync(path.dirname(SETUP_STATE_PATH), { recursive: true });
  fs.writeFileSync(SETUP_STATE_PATH, JSON.stringify({ done: true, completedAt: new Date().toISOString() }, null, 2), 'utf8');
  return true;
});

ipcMain.handle('restart-app', () => {
  app.relaunch();
  app.quit();
});

ipcMain.handle('toggle-fullscreen', () => {
  if (mainWindow) {
    const isFS = mainWindow.isFullScreen();
    mainWindow.setFullScreen(!isFS);
    return !isFS;
  }
  return false;
});

ipcMain.handle('is-fullscreen', () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});

// ─── Scheduled Backup ─────────────────────────────────────────────────────────
function setupScheduledBackup() {
  const { getDB } = require('./database/db');
  const db = getDB();
  const settings = db.prepare('SELECT backup_interval, backup_time, backup_path FROM business_settings WHERE id=1').get();
  if (!settings || settings.backup_interval === 'never') return;

  const [hour, minute] = (settings.backup_time || '00:00').split(':');
  let cronExpr = '';
  if (settings.backup_interval === 'daily') cronExpr = `${minute} ${hour} * * *`;
  else if (settings.backup_interval === 'weekly') cronExpr = `${minute} ${hour} * * 0`;
  else return;

  if (cronJob) cronJob.stop();

  cronJob = cron.schedule(cronExpr, async () => {
    const { app: electronApp } = require('electron');
    const defaultPath = path.join(electronApp.getPath('documents'), 'SmartPOS Backups');
    const destDir = settings.backup_path || defaultPath;
    try {
      await createBackup(destDir, null, 'scheduled');
      console.log('Scheduled backup completed');
    } catch (e) {
      console.error('Scheduled backup failed:', e.message);
    }
  });
}

async function triggerAutoBackup() {
  try {
    const { getDB } = require('./database/db');
    const db = getDB();
    const settings = db.prepare('SELECT backup_path FROM business_settings WHERE id=1').get();
    const { app: electronApp } = require('electron');
    const defaultPath = path.join(electronApp.getPath('documents'), 'SmartPOS Backups');
    const destDir = settings?.backup_path || defaultPath;
    await createBackup(destDir, null, 'auto');
  } catch (e) {
    console.error('Auto backup on exit failed:', e.message);
  }
}
