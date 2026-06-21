const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const { globalShortcut } = require('electron');

const hotkeysFile = path.join(app.getPath('userData'), 'hotkeys.json');

function ensureFile() {
  if (!fs.existsSync(hotkeysFile)) {
    fs.mkdirSync(path.dirname(hotkeysFile), { recursive: true });
    fs.writeFileSync(hotkeysFile, JSON.stringify({}), 'utf-8');
  }
}

/**
 * Retrieve stored hotkey map.
 * @returns {Object} map of action => shortcut string
 */
function getHotkeys() {
  ensureFile();
  try {
    const data = fs.readFileSync(hotkeysFile, 'utf-8');
    return JSON.parse(data);
  } catch (e) {
    console.error('Failed to read hotkeys:', e);
    return {};
  }
}

/**
 * Persist hotkey map to disk.
 * @param {Object} map
 * @returns {boolean} success flag
 */
function setHotkeys(map) {
  ensureFile();
  try {
    fs.writeFileSync(hotkeysFile, JSON.stringify(map, null, 2), 'utf-8');
    // Re‑register shortcuts after saving
    unregisterAll();
    registerAll(map);
    return true;
  } catch (e) {
    console.error('Failed to write hotkeys:', e);
    return false;
  }
}

/** Register all shortcuts from a map.
 * @param {Object} map
 */
function registerAll(map) {
  if (!map) return;
  for (const [action, combo] of Object.entries(map)) {
    if (combo && typeof combo === 'string') {
      try {
        const registered = globalShortcut.register(combo, () => {
          // Emit an IPC event so renderer can react if needed
          const win = BrowserWindow.getAllWindows()[0];
          if (win) win.webContents.send('hotkey', action);
          console.log(`Hotkey triggered: ${action}`);
        });
        if (!registered) console.warn(`Failed to register hotkey for ${action}: ${combo}`);
      } catch (e) {
        console.error(`Error registering hotkey ${combo} for ${action}:`, e);
      }
    }
  }
}

/** Unregister all currently registered shortcuts. */
function unregisterAll() {
  globalShortcut.unregisterAll();
}

module.exports = { getHotkeys, setHotkeys, registerAll, unregisterAll };
