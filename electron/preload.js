// electron/preload.js
const { contextBridge, ipcRenderer } = require('electron');

// Expose a unified API object to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // General utilities
  getApiPort: () => ipcRenderer.invoke('get-api-port'),
  openFileDialog: (options) => ipcRenderer.invoke('open-file-dialog', options),
  saveFileDialog: (options) => ipcRenderer.invoke('save-file-dialog', options),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  selectImageFile: () => ipcRenderer.invoke('select-image-file'),
  openPath: (p) => ipcRenderer.invoke('open-path', p),
  createBackupNow: (args) => ipcRenderer.invoke('create-backup-now', args),
  openWhatsApp: (args) => ipcRenderer.invoke('open-whatsapp', args),
  printReceipt: (args) => ipcRenderer.invoke('print-receipt', args),
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  getUserDataPath: () => ipcRenderer.invoke('get-user-data-path'),
  getDocumentsPath: () => ipcRenderer.invoke('get-documents-path'),
  restartApp: () => ipcRenderer.invoke('restart-app'),
  toggleFullScreen: () => ipcRenderer.invoke('toggle-fullscreen'),
  isFullScreen: () => ipcRenderer.invoke('is-fullscreen'),
  // License APIs
  isLicensed: () => ipcRenderer.invoke('license:is-verified'),
  activateLicense: (key) => ipcRenderer.invoke('license:activate', key),
  getTrialStatus: () => ipcRenderer.invoke('license:trial-status'),
  startTrial: () => ipcRenderer.invoke('license:start-trial'),
  isSetupComplete: () => ipcRenderer.invoke('setup:is-complete'),
  markSetupComplete: () => ipcRenderer.invoke('setup:mark-complete'),
  // Hotkey APIs
  getHotkeys: () => ipcRenderer.invoke('hotkeys:get'),
  setHotkeys: (map) => ipcRenderer.invoke('hotkeys:set', map),
  // IPC listeners for hotkey events
  onHotkey: (callback) => ipcRenderer.on('hotkey', (event, action) => callback(event, action)),
  removeHotkeyListener: (callback) => ipcRenderer.removeListener('hotkey', callback)
});
