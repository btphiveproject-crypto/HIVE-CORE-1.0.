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

const PERMISSIONS = [
  ["platform.organizations.create", "Créer une organisation"],
  ["platform.organizations.read_all", "Consulter toutes les organisations"],
  ["platform.users.manage", "Gérer les identités de la plateforme"],
  ["organization.read", "Consulter les informations de l'organisation"],
  ["organization.update", "Modifier les informations de l'organisation"],
  ["organization.members.manage", "Gérer les membres et leurs rôles"],
  ["organization.roles.manage", "Gérer les rôles de l'organisation"],
  ["organization.audit.read", "Consulter les événements d'audit de l'organisation"],
  ["organization.apps.read", "Consulter les applications disponibles"],
  ["organization.apps.manage", "Attribuer les applications à l'organisation"]
];

const ROLE_DEFINITIONS = [
  ["platform_owner", "Propriétaire de la plateforme", "system"],
  ["org_owner", "Propriétaire de l'organisation", "organization"],
  ["org_admin", "Administrateur de l'organisation", "organization"],
  ["manager", "Gestionnaire", "organization"],
  ["member", "Membre", "organization"],
  ["read_only", "Lecture seule", "organization"]
];

const ROLE_GRANTS = {
  platform_owner: PERMISSIONS.map(([code]) => code),
  org_owner: PERMISSIONS.filter(([code]) => code.startsWith("organization.")).map(([code]) => code),
  org_admin: [
    "organization.read", "organization.update", "organization.members.manage",
    "organization.roles.manage", "organization.audit.read", "organization.apps.read", "organization.apps.manage"
  ],
  manager: ["organization.read", "organization.audit.read", "organization.apps.read"],
  member: ["organization.read", "organization.apps.read"],
  read_only: ["organization.read", "organization.apps.read"]
};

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
    },
    {
      version: 2,
      name: "organizations_identity_and_rbac",
      sql: `
        CREATE TABLE organizations (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          slug TEXT NOT NULL UNIQUE,
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'archived')),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE users (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended')),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE TABLE roles (
          id TEXT PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          scope TEXT NOT NULL CHECK (scope IN ('system', 'organization')),
          is_system INTEGER NOT NULL DEFAULT 1 CHECK (is_system IN (0, 1))
        );
        CREATE TABLE permissions (
          id TEXT PRIMARY KEY,
          code TEXT NOT NULL UNIQUE,
          description TEXT NOT NULL
        );
        CREATE TABLE role_permissions (
          role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
          permission_id TEXT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
          PRIMARY KEY (role_id, permission_id)
        );
        CREATE TABLE user_system_roles (
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
          PRIMARY KEY (user_id, role_id)
        );
        CREATE TABLE organization_memberships (
          id TEXT PRIMARY KEY,
          organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
          status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          UNIQUE (organization_id, user_id)
        );
        CREATE INDEX idx_memberships_user ON organization_memberships(user_id, status);
        CREATE INDEX idx_memberships_org ON organization_memberships(organization_id, status);
        CREATE INDEX idx_users_email ON users(email);
        CREATE TRIGGER validate_org_membership_role
        BEFORE INSERT ON organization_memberships
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'organization'
        BEGIN SELECT RAISE(ABORT, 'An organization membership requires an organization role'); END;
        CREATE TRIGGER validate_system_role_scope
        BEFORE INSERT ON user_system_roles
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'system'
        BEGIN SELECT RAISE(ABORT, 'A system assignment requires a system role'); END;
        CREATE TRIGGER validate_org_membership_role_update
        BEFORE UPDATE OF role_id ON organization_memberships
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'organization'
        BEGIN SELECT RAISE(ABORT, 'An organization membership requires an organization role'); END;
        CREATE TRIGGER validate_system_role_scope_update
        BEFORE UPDATE OF role_id ON user_system_roles
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'system'
        BEGIN SELECT RAISE(ABORT, 'A system assignment requires a system role'); END;
      `
    },
    {
      version: 5,
      name: "organization_application_assignments",
      sql: `
        CREATE TABLE organization_apps (organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE, app_id TEXT NOT NULL REFERENCES app_registry(id) ON DELETE CASCADE, assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL, assigned_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (organization_id,app_id));
        CREATE INDEX idx_organization_apps_app ON organization_apps(app_id);
      `
    },
    {
      version: 3,
      name: "rbac_role_scope_guards",
      sql: `
        CREATE TRIGGER IF NOT EXISTS validate_org_membership_role
        BEFORE INSERT ON organization_memberships
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'organization'
        BEGIN SELECT RAISE(ABORT, 'An organization membership requires an organization role'); END;
        CREATE TRIGGER IF NOT EXISTS validate_system_role_scope
        BEFORE INSERT ON user_system_roles
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'system'
        BEGIN SELECT RAISE(ABORT, 'A system assignment requires a system role'); END;
        CREATE TRIGGER IF NOT EXISTS validate_org_membership_role_update
        BEFORE UPDATE OF role_id ON organization_memberships
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'organization'
        BEGIN SELECT RAISE(ABORT, 'An organization membership requires an organization role'); END;
        CREATE TRIGGER IF NOT EXISTS validate_system_role_scope_update
        BEFORE UPDATE OF role_id ON user_system_roles
        WHEN (SELECT scope FROM roles WHERE id = NEW.role_id) != 'system'
        BEGIN SELECT RAISE(ABORT, 'A system assignment requires a system role'); END;
      `
    }
  ];

  const apply = db.transaction(() => {
    for (const migration of migrations) {
      if (applied.has(migration.version)) continue;
      db.exec(migration.sql);
      db.prepare("INSERT INTO schema_migrations (version, name) VALUES (?, ?)").run(migration.version, migration.name);
    }
    const insertModule = db.prepare(`
      INSERT OR IGNORE INTO app_registry (id, code, name, description, status)
      VALUES (?, ?, ?, ?, 'planned')
    `);
    for (const [code, name, description] of MODULES) insertModule.run(randomUUID(), code, name, description);

    const insertPermission = db.prepare("INSERT OR IGNORE INTO permissions (id, code, description) VALUES (?, ?, ?)");
    for (const [code, description] of PERMISSIONS) insertPermission.run(randomUUID(), code, description);

    const insertRole = db.prepare("INSERT OR IGNORE INTO roles (id, code, name, scope, is_system) VALUES (?, ?, ?, ?, 1)");
    for (const [code, name, scope] of ROLE_DEFINITIONS) insertRole.run(randomUUID(), code, name, scope);

    const grant = db.prepare(`
      INSERT OR IGNORE INTO role_permissions (role_id, permission_id)
      SELECT r.id, p.id FROM roles r, permissions p WHERE r.code = ? AND p.code = ?
    `);
    for (const [roleCode, permissionCodes] of Object.entries(ROLE_GRANTS)) {
      for (const permissionCode of permissionCodes) grant.run(roleCode, permissionCode);
    }
  });
  apply();

  return db;
}

function hasPermission(db, userId, permissionCode, organizationId = null) {
  const systemGrant = db.prepare(`
    SELECT 1
    FROM user_system_roles usr
    JOIN users u ON u.id = usr.user_id AND u.status = 'active'
    JOIN role_permissions rp ON rp.role_id = usr.role_id
    JOIN permissions p ON p.id = rp.permission_id
    WHERE usr.user_id = ? AND p.code = ?
    LIMIT 1
  `).get(userId, permissionCode);
  if (systemGrant) return true;
  if (!organizationId) return false;
  return Boolean(db.prepare(`
    SELECT 1
    FROM organization_memberships m
    JOIN users u ON u.id = m.user_id AND u.status = 'active'
    JOIN roles r ON r.id = m.role_id
    JOIN role_permissions rp ON rp.role_id = r.id
    JOIN permissions p ON p.id = rp.permission_id
    JOIN organizations o ON o.id = m.organization_id
    WHERE m.user_id = ? AND m.organization_id = ?
      AND m.status = 'active' AND o.status = 'active' AND p.code = ?
    LIMIT 1
  `).get(userId, organizationId, permissionCode));
}

function createOrganization(db, { actorId, name, slug }) {
  const normalizedName = String(name || "").trim();
  const normalizedSlug = String(slug || "").trim().toLowerCase();
  if (!actorId || !normalizedName || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug)) {
    throw new Error("Données d'organisation invalides.");
  }
  if (!hasPermission(db, actorId, "platform.organizations.create")) {
    const error = new Error("Permission refusée : platform.organizations.create.");
    error.code = "PERMISSION_DENIED";
    throw error;
  }
  const ownerRole = db.prepare("SELECT id FROM roles WHERE code = 'org_owner'").get();
  const organizationId = randomUUID();
  const create = db.transaction(() => {
    db.prepare("INSERT INTO organizations (id, name, slug) VALUES (?, ?, ?)").run(organizationId, normalizedName, normalizedSlug);
    db.prepare("INSERT INTO organization_memberships (id, organization_id, user_id, role_id, status) VALUES (?, ?, ?, ?, 'active')")
      .run(randomUUID(), organizationId, actorId, ownerRole.id);
    db.prepare("INSERT INTO audit_events (id, event_type, actor_id, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), "organization.created", actorId, "organization", organizationId, JSON.stringify({ name: normalizedName, slug: normalizedSlug }));
  });
  create();
  return { id: organizationId, name: normalizedName, slug: normalizedSlug, status: "active" };
}

function createUserIdentity(db, { actorId, organizationId, email, displayName }) {
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedName = String(displayName || "").trim();
  if (!actorId || !organizationId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || !normalizedName) {
    throw new Error("Données utilisateur invalides.");
  }
  if (!hasPermission(db, actorId, "organization.members.manage", organizationId)) {
    const error = new Error("Permission refusée : organization.members.manage.");
    error.code = "PERMISSION_DENIED";
    throw error;
  }
  const userId = randomUUID();
  const defaultRole = db.prepare("SELECT id FROM roles WHERE code = 'member'").get();
  const create = db.transaction(() => {
    db.prepare("INSERT INTO users (id, email, display_name, status) VALUES (?, ?, ?, 'pending')")
      .run(userId, normalizedEmail, normalizedName);
    db.prepare("INSERT INTO organization_memberships (id, organization_id, user_id, role_id, status) VALUES (?, ?, ?, ?, 'invited')")
      .run(randomUUID(), organizationId, userId, defaultRole.id);
    db.prepare("INSERT INTO audit_events (id, event_type, actor_id, entity_type, entity_id, details_json) VALUES (?, ?, ?, ?, ?, ?)")
      .run(randomUUID(), "organization.member.invited", actorId, "user", userId, JSON.stringify({ organizationId, email: normalizedEmail }));
  });
  create();
  return { id: userId, email: normalizedEmail, displayName: normalizedName, status: "pending" };
}

function listOrganizationsForUser(db, userId) {
  if (!userId || !db.prepare("SELECT 1 FROM users WHERE id = ? AND status = 'active'").get(userId)) return [];
  if (hasPermission(db, userId, "platform.organizations.read_all")) {
    return db.prepare("SELECT id, name, slug, status, created_at FROM organizations ORDER BY name COLLATE NOCASE").all();
  }
  return db.prepare(`
    SELECT o.id, o.name, o.slug, o.status, o.created_at
    FROM organizations o
    JOIN organization_memberships m ON m.organization_id = o.id
    WHERE m.user_id = ? AND m.status = 'active' AND o.status = 'active'
    ORDER BY o.name COLLATE NOCASE
  `).all(userId);
}

function getDashboardSnapshot(db, databasePath) {
  const moduleCounts = db.prepare(`
    SELECT COUNT(*) AS total,
      SUM(CASE WHEN status = 'installed' THEN 1 ELSE 0 END) AS installed,
      SUM(CASE WHEN status = 'planned' THEN 1 ELSE 0 END) AS planned,
      SUM(CASE WHEN status = 'disabled' THEN 1 ELSE 0 END) AS disabled
    FROM app_registry
  `).get();
  const counts = db.prepare(`
    SELECT (SELECT COUNT(*) FROM organizations WHERE status = 'active') AS organizations,
           (SELECT COUNT(*) FROM users WHERE status = 'active') AS users
  `).get();
  const latestAudit = db.prepare("SELECT event_type, created_at FROM audit_events ORDER BY created_at DESC LIMIT 5").all();
  const migration = db.prepare("SELECT MAX(version) AS version FROM schema_migrations").get();
  let databaseSizeBytes = 0;
  try { databaseSizeBytes = fs.statSync(databasePath).size; } catch { /* newly created / unavailable */ }

  return {
    database: { status: "operational", engine: "SQLite", schemaVersion: migration.version || 0, sizeBytes: databaseSizeBytes },
    modules: { total: moduleCounts.total || 0, installed: moduleCounts.installed || 0, planned: moduleCounts.planned || 0, disabled: moduleCounts.disabled || 0 },
    organizations: counts.organizations || 0,
    users: counts.users || 0,
    audit: { recentEvents: latestAudit }
  };
}


function listOrganizationMembers(db, actorId, organizationId) {
  if (!actorId || !organizationId || !hasPermission(db, actorId, "organization.read", organizationId)) {
    const error = new Error("Permission refusée : organization.read.");
    error.code = "PERMISSION_DENIED";
    throw error;
  }
  return db.prepare(`
    SELECT u.id, u.email, u.display_name AS displayName, u.status AS userStatus,
           m.status AS membershipStatus, r.code AS roleCode, r.name AS roleName,
           m.created_at AS joinedAt
    FROM organization_memberships m
    JOIN users u ON u.id = m.user_id
    JOIN roles r ON r.id = m.role_id
    WHERE m.organization_id = ?
    ORDER BY u.display_name COLLATE NOCASE
  `).all(organizationId);
}


function assertOrgPermission(db,actorId,permission,organizationId){if(!hasPermission(db,actorId,permission,organizationId)){const e=new Error("Permission refusée : "+permission+".");e.code="PERMISSION_DENIED";throw e;}}
function listAllOrganizations(db,actorId){if(!hasPermission(db,actorId,"platform.organizations.read_all")){const e=new Error("Permission refusée : platform.organizations.read_all.");e.code="PERMISSION_DENIED";throw e;}return db.prepare(`SELECT o.id,o.name,o.slug,o.status,o.created_at AS createdAt,o.updated_at AS updatedAt,(SELECT COUNT(*) FROM organization_memberships m WHERE m.organization_id=o.id) AS memberCount FROM organizations o ORDER BY o.name COLLATE NOCASE`).all();}
function updateOrganization(db,{actorId,organizationId,name,slug,status}){assertOrgPermission(db,actorId,"organization.update",organizationId);const c=db.prepare("SELECT * FROM organizations WHERE id=?").get(organizationId);if(!c)throw new Error("Organisation introuvable.");const n=String(name??c.name).trim(),s=String(slug??c.slug).trim().toLowerCase(),st=status??c.status;if(!n||n.length>160||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)||!["active","suspended","archived"].includes(st))throw new Error("Informations d'organisation invalides.");db.prepare("UPDATE organizations SET name=?,slug=?,status=?,updated_at=datetime('now') WHERE id=?").run(n,s,st,organizationId);db.prepare("INSERT INTO audit_events (id,event_type,actor_id,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),"organization.updated",actorId,"organization",organizationId,JSON.stringify({name:n,slug:s,status:st}));return db.prepare("SELECT id,name,slug,status,created_at AS createdAt,updated_at AS updatedAt FROM organizations WHERE id=?").get(organizationId);}
function listOrganizationRoles(db,actorId,organizationId){assertOrgPermission(db,actorId,"organization.roles.manage",organizationId);return db.prepare("SELECT code,name FROM roles WHERE scope='organization' ORDER BY name").all();}
function updateMembership(db,{actorId,organizationId,userId,roleCode,status}){assertOrgPermission(db,actorId,"organization.members.manage",organizationId);if(roleCode)assertOrgPermission(db,actorId,"organization.roles.manage",organizationId);if(status&&!["invited","active","suspended"].includes(status))throw new Error("Statut d'appartenance invalide.");const m=db.prepare("SELECT id FROM organization_memberships WHERE organization_id=? AND user_id=?").get(organizationId,userId);if(!m)throw new Error("Membre introuvable dans cette organisation.");let rid=null;if(roleCode){const r=db.prepare("SELECT id,scope FROM roles WHERE code=?").get(roleCode);if(!r||r.scope!=="organization")throw new Error("Rôle invalide.");rid=r.id;}const tx=db.transaction(()=>{if(rid&&status)db.prepare("UPDATE organization_memberships SET role_id=?,status=? WHERE id=?").run(rid,status,m.id);else if(rid)db.prepare("UPDATE organization_memberships SET role_id=? WHERE id=?").run(rid,m.id);else if(status)db.prepare("UPDATE organization_memberships SET status=? WHERE id=?").run(status,m.id);db.prepare("INSERT INTO audit_events (id,event_type,actor_id,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),"organization.member.updated",actorId,"user",userId,JSON.stringify({organizationId,roleCode:roleCode||null,status:status||null}));});tx();return db.prepare("SELECT u.id,u.email,u.display_name AS displayName,u.status AS userStatus,m.status AS membershipStatus,r.code AS roleCode,r.name AS roleName FROM organization_memberships m JOIN users u ON u.id=m.user_id JOIN roles r ON r.id=m.role_id WHERE m.organization_id=? AND m.user_id=?").get(organizationId,userId);}
function updateUserStatus(db,{actorId,userId,status}){if(!hasPermission(db,actorId,"platform.users.manage")){const e=new Error("Permission refusée : platform.users.manage.");e.code="PERMISSION_DENIED";throw e;}if(!["active","suspended","pending"].includes(status))throw new Error("Statut utilisateur invalide.");if(actorId===userId&&status!=="active")throw new Error("Vous ne pouvez pas suspendre votre propre compte.");db.prepare("UPDATE users SET status=?,updated_at=datetime('now') WHERE id=?").run(status,userId);db.prepare("INSERT INTO audit_events (id,event_type,actor_id,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),"platform.user.status_changed",actorId,"user",userId,JSON.stringify({status}));return db.prepare("SELECT id,email,display_name AS displayName,status FROM users WHERE id=?").get(userId);}
function listApplicationCatalog(db,actorId,organizationId){assertOrgPermission(db,actorId,"organization.apps.read",organizationId);return db.prepare(`SELECT a.id,a.code,a.name,a.description,a.status,a.version,CASE WHEN oa.organization_id IS NULL THEN 0 ELSE 1 END AS assigned FROM app_registry a LEFT JOIN organization_apps oa ON oa.app_id=a.id AND oa.organization_id=? ORDER BY a.name`).all(organizationId);}
function setOrganizationApplication(db,{actorId,organizationId,appCode,enabled}){assertOrgPermission(db,actorId,"organization.apps.manage",organizationId);const a=db.prepare("SELECT id FROM app_registry WHERE code=?").get(appCode);if(!a)throw new Error("Application inconnue.");if(enabled)db.prepare("INSERT OR IGNORE INTO organization_apps (organization_id,app_id,assigned_by) VALUES (?,?,?)").run(organizationId,a.id,actorId);else db.prepare("DELETE FROM organization_apps WHERE organization_id=? AND app_id=?").run(organizationId,a.id);db.prepare("INSERT INTO audit_events (id,event_type,actor_id,entity_type,entity_id,details_json) VALUES (?,?,?,?,?,?)").run(randomUUID(),enabled?"organization.app.assigned":"organization.app.unassigned",actorId,"organization",organizationId,JSON.stringify({appCode,enabled:Boolean(enabled)}));return {appCode,assigned:Boolean(enabled)};}
module.exports = {
  openDatabase,getDashboardSnapshot,hasPermission,createOrganization,createUserIdentity,
  listOrganizationsForUser,listOrganizationMembers,listAllOrganizations,updateOrganization,
  listOrganizationRoles,updateMembership,updateUserStatus,listApplicationCatalog,setOrganizationApplication,
  MODULES,PERMISSIONS,ROLE_DEFINITIONS
};
