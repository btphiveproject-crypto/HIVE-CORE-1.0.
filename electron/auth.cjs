const crypto = require("node:crypto");
const { randomUUID, scryptSync, timingSafeEqual, createHash } = crypto;

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

function ensureAuthSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS auth_credentials (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      password_updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS auth_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      revoked_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_auth_sessions_user ON auth_sessions(user_id, expires_at);
    CREATE TABLE IF NOT EXISTS auth_login_throttles (
      email TEXT PRIMARY KEY,
      failures INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
  db.prepare("INSERT OR IGNORE INTO schema_migrations (version, name) VALUES (4, 'authentication_and_sessions')").run();
  db.prepare("DELETE FROM auth_sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL").run(new Date().toISOString());
}

function validatePassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 256) {
    const error = new Error("Le mot de passe doit contenir entre 12 et 256 caractères.");
    error.code = "WEAK_PASSWORD";
    throw error;
  }
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  validatePassword(password);
  const hash = scryptSync(password, salt, 64, SCRYPT_OPTIONS).toString("hex");
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (typeof password !== "string" || !salt || !expectedHash) return false;
  const actual = scryptSync(password, salt, 64, SCRYPT_OPTIONS);
  const expected = Buffer.from(expectedHash, "hex");
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}

function safeUser(row) {
  return { id: row.id, email: row.email, displayName: row.display_name, status: row.status };
}

function setupRequired(db) {
  return db.prepare("SELECT COUNT(*) AS count FROM users").get().count === 0;
}

function createInitialOwner(db, { email, displayName, password }) {
  if (!setupRequired(db)) {
    const error = new Error("La configuration initiale a déjà été effectuée.");
    error.code = "SETUP_ALREADY_COMPLETED";
    throw error;
  }
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedName = String(displayName || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || !normalizedName || normalizedName.length > 120) {
    throw new Error("Adresse email ou nom invalide.");
  }
  const credentials = hashPassword(password);
  const userId = randomUUID();
  const role = db.prepare("SELECT id FROM roles WHERE code = 'platform_owner'").get();
  const create = db.transaction(() => {
    db.prepare("INSERT INTO users (id, email, display_name, status) VALUES (?, ?, ?, 'active')")
      .run(userId, normalizedEmail, normalizedName);
    db.prepare("INSERT INTO auth_credentials (user_id, password_salt, password_hash) VALUES (?, ?, ?)")
      .run(userId, credentials.salt, credentials.hash);
    db.prepare("INSERT INTO user_system_roles (user_id, role_id) VALUES (?, ?)").run(userId, role.id);
    db.prepare("INSERT INTO audit_events (id, event_type, actor_id, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), "auth.initial_owner.created", userId, "user", userId, JSON.stringify({ email: normalizedEmail }));
  });
  create();
  return safeUser(db.prepare("SELECT * FROM users WHERE id = ?").get(userId));
}

function recordFailure(db, email, now) {
  const current = db.prepare("SELECT failures, locked_until FROM auth_login_throttles WHERE email = ?").get(email);
  const failures = (current?.failures || 0) + 1;
  const lockedUntil = failures >= MAX_FAILURES ? now + LOCKOUT_MS : 0;
  db.prepare(`INSERT INTO auth_login_throttles (email, failures, locked_until, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(email) DO UPDATE SET failures=excluded.failures, locked_until=excluded.locked_until, updated_at=excluded.updated_at`)
    .run(email, failures, lockedUntil);
}

function createSession(db, userId, now = Date.now()) {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
  db.prepare("INSERT INTO auth_sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)")
    .run(randomUUID(), userId, tokenHash, expiresAt);
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId);
  return { token, user: safeUser(user), expiresAt };
}

function login(db, { email, password }, now = Date.now()) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const throttle = db.prepare("SELECT failures, locked_until FROM auth_login_throttles WHERE email = ?").get(normalizedEmail);
  if (throttle?.locked_until > now) {
    const error = new Error("Connexion temporairement indisponible. Réessayez dans 15 minutes.");
    error.code = "LOGIN_THROTTLED";
    throw error;
  }
  const row = db.prepare(`SELECT u.*, c.password_salt, c.password_hash
    FROM users u JOIN auth_credentials c ON c.user_id = u.id
    WHERE u.email = ? AND u.status = 'active'`).get(normalizedEmail);
  const valid = row && verifyPassword(password, row.password_salt, row.password_hash);
  if (!valid) {
    recordFailure(db, normalizedEmail, now);
    const error = new Error("Identifiants incorrects ou compte indisponible.");
    error.code = "INVALID_CREDENTIALS";
    throw error;
  }
  db.prepare("DELETE FROM auth_login_throttles WHERE email = ?").run(normalizedEmail);
  return createSession(db, row.id, now);
}

function resolveSession(db, token, now = Date.now()) {
  if (!token) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const row = db.prepare(`SELECT u.*, s.expires_at FROM auth_sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ? AND u.status = 'active'`)
    .get(tokenHash, new Date(now).toISOString());
  return row ? { ...safeUser(row), expiresAt: row.expires_at } : null;
}

function revokeSession(db, token) {
  if (!token) return;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  db.prepare("UPDATE auth_sessions SET revoked_at = datetime('now') WHERE token_hash = ? AND revoked_at IS NULL").run(tokenHash);
}

module.exports = {
  ensureAuthSchema, setupRequired, createInitialOwner, login, resolveSession,
  revokeSession, hashPassword, verifyPassword, SESSION_TTL_MS, MAX_FAILURES, LOCKOUT_MS
};
