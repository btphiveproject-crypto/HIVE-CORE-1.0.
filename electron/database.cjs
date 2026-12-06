const Database = require("better-sqlite3");
const { randomUUID } = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs");

const MODULES = [
  ["HIVE-ERP", "HIVE ERP", "Gestion intégrée"],
  ["HIVE-RH", "HIVE RH", "Ressources humaines"],
  ["HIVE-BTP", "HIVE BTP", "Construction et chantiers"],
  ["HIVE-CAD", "HIVE CAD", "Architecture et conception"],
  ["HIVE-CRM", "HIVE CRM", "Clients et ventes"],
  ["HIVE-AI", "HIVE AI", "Intelligence centrale"]
];

function openDatabase(databasePath) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const db = new Database(databasePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  db.pragma("synchronous = NORMAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = new Set(db.prepare("SELECT version FROM schema_migrations").all().map((row) => row.version));
  const migrations = [
    {
      version: 1,
      name: "core_foundation",
      sql: `
        CREATE TABLE app_registry (
          id TEXT PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          status TEXT NOT NULL DEFAULT 'planned'
            CHECK (status IN ('planned', 'installed', 'disabled')),
          version TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE audit_events (
          id TEXT PRIMARY KEY,
          event_type TEXT NOT NULL,
          actor_id TEXT,
          entity_type TEXT,
          entity_id TEXT,
          details_json TEXT NOT NULL DEFAULT '{}',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX idx_audit_events_created_at ON audit_events(created_at DESC);
        CREATE TABLE app_settings (
          key TEXT PRIMARY KEY,
          value_json TEXT NOT NULL,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `
    }
  ];

  const apply = db.transaction(() => {
    for (const migration of migrations) {
      if (applied.has(migration.version)) continue;
      db.exec(migration.sql);
      db.prepare("INSERT INTO schema_migrations (version, name) VALUES (?, ?)").run(migration.version, migration.name);
    }
    const insert = db.prepare(`
      INSERT OR IGNORE INTO app_registry (id, code, name, description, status)
      VALUES (?, ?, ?, ?, 'planned')
    `);
    for (const [code, name, description] of MODULES) insert.run(randomUUID(), code, name, description);
  });
  apply();

  return db;
}

function getDashboardSnapshot(db, databasePath) {
  const moduleCounts = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'installed' THEN 1 ELSE 0 END) AS installed,
      SUM(CASE WHEN status = 'planned' THEN 1 ELSE 0 END) AS planned,
      SUM(CASE WHEN status = 'disabled' THEN 1 ELSE 0 END) AS disabled
    FROM app_registry
  `).get();
  const latestAudit = db.prepare(`
    SELECT event_type, created_at FROM audit_events ORDER BY created_at DESC LIMIT 5
  `).all();
  const migration = db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get();
  let databaseSizeBytes = 0;
  try { databaseSizeBytes = fs.statSync(databasePath).size; } catch { /* newly created / unavailable */ }

  return {
    database: {
      status: "operational",
      engine: "SQLite",
      schemaVersion: migration.version || 0,
      sizeBytes: databaseSizeBytes
    },
    modules: {
      total: moduleCounts.total || 0,
      installed: moduleCounts.installed || 0,
      planned: moduleCounts.planned || 0,
      disabled: moduleCounts.disabled || 0
    },
    audit: { recentEvents: latestAudit }
  };
}

module.exports = { openDatabase, getDashboardSnapshot, MODULES };
