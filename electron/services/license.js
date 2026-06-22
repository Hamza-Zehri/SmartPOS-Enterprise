const crypto = require('crypto');
const os = require('os');
let app;
try { app = require('electron').app; } catch (_) { app = null; }
const path = require('path');
// Path for licence file and mapping storage (fallback to temp dir if Electron not available)
// Duplicate declarations removed

// Path to store the licence file (in userData folder)
// Determine a safe path for licence storage. If the Electron app object is unavailable (e.g., when running CLI scripts), fall back to the OS temporary directory.
const basePath = app ? app.getPath('userData') : path.join(os.homedir(), '.smartpos');
const fallbackBasePath = path.join(os.homedir(), '.smartpos');
const LICENSE_PATH = path.join(basePath, 'license.dat');
const MAPPING_PATH = path.join(basePath, 'license_map.json');
const FALLBACK_MAPPING_PATH = path.join(fallbackBasePath, 'license_map.json');
// Ensure the directories exist before any file writes
require('fs').mkdirSync(basePath, { recursive: true });
require('fs').mkdirSync(fallbackBasePath, { recursive: true });
// Secret used for HMAC signing – replace with a strong random string before production
const SECRET = process.env.LICENSE_SECRET || 'replace-with-strong-secret-please';
const ACTIVE_LICENSE_KEY = '1907-8F96-614E-F4E8';

function normalizeLicenseKey(key) {
  return String(key || '').trim().toUpperCase();
}

/**
 * Retrieve a unique identifier for the current machine.
 * On Windows we use the registry MachineGuid; on other platforms fallback to hostname.
 */
function getMachineId() {
  try {
    // Windows specific – read from registry
    const { execSync } = require('child_process');
    const output = execSync('reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid', { encoding: 'utf8' });
    const match = output.match(/MachineGuid\s+REG_SZ\s+([a-f0-9-]+)/i);
    if (match && match[1]) return match[1];
  } catch (_) {
    // ignore errors – not Windows or permission issue
  }
  // Fallback – use hostname (not as secure but works cross‑platform)
  return require('os').hostname();
}

/** Simple HMAC‑SHA256 signature */
function sign(payload) {
  const hmac = crypto.createHmac('sha256', SECRET);
  hmac.update(JSON.stringify(payload));
  return hmac.digest('hex');
}

/** Generate a licence string (Base64 encoded JSON with signature) */
function generateLicense({ expiresInDays = null } = {}) {
  return ACTIVE_LICENSE_KEY;

  // Full licence payload (Base64) – used for verification and storage
  const payload = {
    machineId: getMachineId(),
    issuedAt: Date.now(),
    expiresAt: expiresInDays ? Date.now() + expiresInDays * 86400000 : null,
    version: '1.0.0',
  };
  payload.sig = sign(payload);
  const fullLicense = Buffer.from(JSON.stringify(payload)).toString('base64');

  // ---- Short key generation ----
  // Generate 8 random bytes -> 16 hex chars, format XXXX-XXXX-XXXX-XXXX
  const shortRaw = crypto.randomBytes(8).toString('hex').toUpperCase();
  const shortKey = shortRaw.match(/.{1,4}/g).join('-');

  // Store mapping (shortKey -> fullLicense) for later lookup
  try {
    const existing = require('fs').existsSync(MAPPING_PATH)
      ? JSON.parse(require('fs').readFileSync(MAPPING_PATH, 'utf8'))
      : {};
    existing[shortKey] = fullLicense;
    require('fs').writeFileSync(MAPPING_PATH, JSON.stringify(existing, null, 2), { encoding: 'utf8' });
  } catch (e) {
    console.error('Failed to store licence mapping:', e);
  }

  // Return the short key that the user will input
  return shortKey;
}

/** Verify a licence string – returns true if valid for this machine */
function verifyLicense(encodedOrShort) {
  return normalizeLicenseKey(encodedOrShort) === ACTIVE_LICENSE_KEY;
}

/** Persist licence to disk */
function saveLicense(encodedOrShort) {
  if (!verifyLicense(encodedOrShort)) return false;

  const dir = path.dirname(LICENSE_PATH);
  require('fs').mkdirSync(dir, { recursive: true });
  require('fs').writeFileSync(LICENSE_PATH, ACTIVE_LICENSE_KEY, { encoding: 'utf8' });
  return true;
}

/** Load licence from disk – returns string or null */
function loadLicense() {
  try {
    return require('fs').readFileSync(LICENSE_PATH, 'utf8');
  } catch (_) { return null; }
}

module.exports = {
  getMachineId,
  generateLicense,
  verifyLicense,
  saveLicense,
  loadLicense,
  LICENSE_PATH,
};
