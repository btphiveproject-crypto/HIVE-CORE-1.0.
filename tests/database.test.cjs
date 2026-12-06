const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { openDatabase, getDashboardSnapshot, MODULES } = require("../electron/database.cjs");

describe("HIVE CORE SQLite data engine", function () {
  let folder;
  let file;
  let db;

  beforeEach(function () {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "hive-core-"));
    file = path.join(folder, "hive-core.sqlite");
  });

  afterEach(function () {
    if (db && db.open) db.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("initialises SQLite, applies migration v1 and seeds the module catalogue", function () {
    db = openDatabase(file);
    const snapshot = getDashboardSnapshot(db, file);
    assert.equal(snapshot.database.status, "operational");
    assert.equal(snapshot.database.schemaVersion, 1);
    assert.equal(snapshot.modules.total, MODULES.length);
    assert.equal(snapshot.modules.planned, MODULES.length);
    assert.equal(snapshot.modules.installed, 0);
  });

  it("keeps migrations and catalogue idempotent after reopening", function () {
    db = openDatabase(file);
    db.close();
    db = openDatabase(file);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get().count, 1);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM app_registry").get().count, MODULES.length);
  });
});
