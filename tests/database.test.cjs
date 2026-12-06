const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase, getDashboardSnapshot, MODULES } = require("../electron/database.cjs");

test("initialise SQLite, applique la migration et peuple le catalogue", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "hive-core-"));
  const file = path.join(folder, "hive-core.sqlite");
  const db = openDatabase(file);
  try {
    const snapshot = getDashboardSnapshot(db, file);
    assert.equal(snapshot.database.status, "operational");
    assert.equal(snapshot.database.schemaVersion, 1);
    assert.equal(snapshot.modules.total, MODULES.length);
    assert.equal(snapshot.modules.planned, MODULES.length);
    assert.equal(snapshot.modules.installed, 0);
  } finally {
    db.close();
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

test("les migrations et le catalogue sont idempotents au redémarrage", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "hive-core-"));
  const file = path.join(folder, "hive-core.sqlite");
  let db = openDatabase(file);
  db.close();
  db = openDatabase(file);
  try {
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM app_registry").get().count, MODULES.length);
  } finally {
    db.close();
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
