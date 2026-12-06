const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase } = require("../electron/database.cjs");
const auth = require("../electron/auth.cjs");

describe("HIVE CORE local authentication", function () {
  let folder;
  let db;
  beforeEach(function () {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "hive-auth-"));
    db = openDatabase(path.join(folder, "auth.sqlite"));
    auth.ensureAuthSchema(db);
  });
  afterEach(function () {
    if (db?.open) db.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  function bootstrap() {
    return auth.createInitialOwner(db, {
      email: "owner@example.test",
      displayName: "Platform Owner",
      password: "A-Strong-Local-Passphrase-2026"
    });
  }

  it("requires a one-time owner setup and stores only a salted password hash", function () {
    assert.equal(auth.setupRequired(db), true);
    const user = bootstrap();
    assert.equal(user.email, "owner@example.test");
    assert.equal(auth.setupRequired(db), false);
    const credential = db.prepare("SELECT password_salt, password_hash FROM auth_credentials WHERE user_id = ?").get(user.id);
    assert.ok(credential.password_salt);
    assert.notEqual(credential.password_hash, "A-Strong-Local-Passphrase-2026");
    assert.equal(auth.verifyPassword("A-Strong-Local-Passphrase-2026", credential.password_salt, credential.password_hash), true);
    assert.equal(auth.verifyPassword("wrong-password", credential.password_salt, credential.password_hash), false);
    assert.throws(() => bootstrap(), (error) => error.code === "SETUP_ALREADY_COMPLETED");
  });

  it("rejects weak passwords during initial setup", function () {
    assert.throws(() => auth.createInitialOwner(db, {
      email: "owner@example.test", displayName: "Owner", password: "short"
    }), (error) => error.code === "WEAK_PASSWORD");
    assert.equal(auth.setupRequired(db), true);
  });

  it("creates opaque sessions, resolves them and expires them", function () {
    const user = bootstrap();
    const now = Date.now();
    const session = auth.login(db, { email: user.email, password: "A-Strong-Local-Passphrase-2026" }, now);
    assert.ok(session.token.length >= 40);
    assert.equal(auth.resolveSession(db, session.token, now).id, user.id);
    assert.equal(auth.resolveSession(db, session.token, now + auth.SESSION_TTL_MS + 1), null);
    const stored = db.prepare("SELECT token_hash FROM auth_sessions").get();
    assert.notEqual(stored.token_hash, session.token);
  });

  it("revokes a session on logout", function () {
    const user = bootstrap();
    const session = auth.login(db, { email: user.email, password: "A-Strong-Local-Passphrase-2026" });
    auth.revokeSession(db, session.token);
    assert.equal(auth.resolveSession(db, session.token), null);
  });

  it("uses generic login errors and throttles repeated failures", function () {
    const user = bootstrap();
    const now = Date.now();
    for (let i = 0; i < auth.MAX_FAILURES; i++) {
      assert.throws(() => auth.login(db, { email: user.email, password: "not-the-password" }, now),
        (error) => error.code === "INVALID_CREDENTIALS");
    }
    assert.throws(() => auth.login(db, { email: user.email, password: "A-Strong-Local-Passphrase-2026" }, now + 1),
      (error) => error.code === "LOGIN_THROTTLED");
    const recovered = auth.login(db, { email: user.email, password: "A-Strong-Local-Passphrase-2026" }, now + auth.LOCKOUT_MS + 1);
    assert.equal(recovered.user.id, user.id);
  });

  it("refuses authentication for suspended accounts", function () {
    const user = bootstrap();
    db.prepare("UPDATE users SET status = 'suspended' WHERE id = ?").run(user.id);
    assert.throws(() => auth.login(db, { email: user.email, password: "A-Strong-Local-Passphrase-2026" }),
      (error) => error.code === "INVALID_CREDENTIALS");
  });
});
