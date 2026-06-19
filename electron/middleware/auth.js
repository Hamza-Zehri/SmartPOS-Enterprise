const jwt = require('jsonwebtoken');
const { getDB } = require('../database/db');

const JWT_SECRET = process.env.JWT_SECRET || 'smartpos_enterprise_pk_2026_secret_key_aes256';

function generateToken(user) {
  return jwt.sign({ id: user.id, username: user.username, role: user.role_name }, JWT_SECRET, { expiresIn: '8h' });
}

function authMiddleware(req, res, next) {
  // During setup, the settings PUT and users PUT can bypass auth check
  const isSetupRoute = req.method === 'PUT' && (req.path === '/settings' || req.path === '/users/1');
  if (isSetupRoute) {
    const db = getDB();
    const s = db.prepare(`SELECT name FROM business_settings WHERE id=1`).get();
    if (s && s.name === 'My Store') {
      return next();
    }
  }

  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  try {
    const token = auth.slice(7);
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ success: false, error: 'Token expired or invalid' });
  }
}

function requirePermission(perm) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, error: 'Unauthorized' });
    const db = getDB();
    const role = db.prepare(`SELECT permissions FROM roles r JOIN users u ON u.role_id=r.id WHERE u.id=?`).get(req.user.id);
    if (!role) return res.status(403).json({ success: false, error: 'No role assigned' });
    const perms = JSON.parse(role.permissions || '[]');
    if (perms.includes('*') || perms.includes(perm)) return next();
    return res.status(403).json({ success: false, error: `Permission denied: ${perm}` });
  };
}

function auditLog(db, userId, action, entityType, entityId, description, oldVals = null, newVals = null) {
  try {
    db.prepare(`INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values, description) VALUES (?,?,?,?,?,?,?)`)
      .run(userId, action, entityType, entityId, oldVals ? JSON.stringify(oldVals) : null, newVals ? JSON.stringify(newVals) : null, description);
  } catch(e) { console.error('Audit log error:', e.message); }
}

module.exports = { generateToken, authMiddleware, requirePermission, auditLog, JWT_SECRET };
