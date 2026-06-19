const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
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
});
