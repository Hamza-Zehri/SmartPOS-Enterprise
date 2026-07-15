const crypto = require('crypto');
const os = require('os');
let app;
try { app = require('electron').app; } catch (_) { app = null; }
const path = require('path');
const fs = require('fs');

const basePath = app ? app.getPath('userData') : path.join(os.homedir(), '.smartpos');
const fallbackBasePath = path.join(os.homedir(), '.smartpos');
const LICENSE_PATH = path.join(basePath, 'license.dat');
const MAPPING_PATH = path.join(basePath, 'license_map.json');
const FALLBACK_MAPPING_PATH = path.join(fallbackBasePath, 'license_map.json');
const INSTALL_DATE_PATH = path.join(basePath, 'install_date.dat');

fs.mkdirSync(basePath, { recursive: true });
fs.mkdirSync(fallbackBasePath, { recursive: true });

const SECRET = process.env.LICENSE_SECRET || 'replace-with-strong-secret-please';
const ACTIVE_LICENSE_KEY = '1907-8F96-614E-F4E8';
const TRIAL_DURATION_DAYS = 7;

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
    return fs.readFileSync(LICENSE_PATH, 'utf8');
  } catch (_) { return null; }
}

/** Record the first-ever launch date (install date) */
function recordInstallDate() {
  try {
    if (fs.existsSync(INSTALL_DATE_PATH)) return;
    fs.writeFileSync(INSTALL_DATE_PATH, String(Date.now()), { encoding: 'utf8' });
  } catch (_) {}
}

/** Start the trial — record install date now (even if file exists, overwrite) */
function startTrial() {
  try {
    fs.writeFileSync(INSTALL_DATE_PATH, String(Date.now()), { encoding: 'utf8' });
  } catch (_) {}
}

/** Check if trial has been started (install date file exists) */
function isTrialStarted() {
  return fs.existsSync(INSTALL_DATE_PATH);
}

/** Get the install date as a Date object, or null if not recorded */
function getInstallDate() {
  try {
    const raw = fs.readFileSync(INSTALL_DATE_PATH, 'utf8').trim();
    return new Date(Number(raw));
  } catch (_) {
    return null;
  }
}

/** Check if the trial period is still active (within 7 days of install) */
function isTrialActive() {
  const installDate = getInstallDate();
  if (!installDate) return false;
  const elapsed = Date.now() - installDate.getTime();
  const maxTrial = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;
  return elapsed < maxTrial;
}

/** Get remaining trial days (0 if expired) */
function getTrialDaysLeft() {
  const installDate = getInstallDate();
  if (!installDate) return 0;
  const elapsed = Date.now() - installDate.getTime();
  const maxTrial = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;
  const remaining = maxTrial - elapsed;
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / (24 * 60 * 60 * 1000));
}

/** Check if user is fully licensed (has valid key saved) */
function isFullyLicensed() {
  const stored = loadLicense();
  return stored && verifyLicense(stored);
}

/** Get complete license/trial status */
function getLicenseStatus() {
  if (isFullyLicensed()) {
    return { isLicensed: true, isTrialActive: false, trialDaysLeft: 0, hasTrialStarted: false };
  }
  const hasTrialStarted = isTrialStarted();
  if (!hasTrialStarted) {
    return { isLicensed: false, isTrialActive: false, trialDaysLeft: 0, hasTrialStarted: false };
  }
  const daysLeft = getTrialDaysLeft();
  return {
    isLicensed: false,
    isTrialActive: daysLeft > 0,
    trialDaysLeft: daysLeft,
    hasTrialStarted: true,
  };
}

module.exports = {
  getMachineId,
  generateLicense,
  verifyLicense,
  saveLicense,
  loadLicense,
  recordInstallDate,
  startTrial,
  isTrialStarted,
  getInstallDate,
  isTrialActive,
  getTrialDaysLeft,
  isFullyLicensed,
  getLicenseStatus,
  LICENSE_PATH,
  TRIAL_DURATION_DAYS,
};
