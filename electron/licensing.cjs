const crypto = require("node:crypto");
const { randomUUID } = require("node:crypto");

function ensureLicenseSchema(db) {
  db.exec(\`
    CREATE TABLE IF NOT EXISTS app_licenses (
      id TEXT PRIMARY KEY, organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
      app_id TEXT NOT NULL REFERENCES app_registry(id) ON DELETE RESTRICT, license_key TEXT NOT NULL UNIQUE,
      license_type TEXT NOT NULL CHECK(license_type IN ('trial','subscription','perpetual')),
      status TEXT NOT NULL CHECK(status IN ('active','suspended','revoked')), issued_at TEXT NOT NULL,
      starts_at TEXT NOT NULL, expires_at TEXT, max_devices INTEGER NOT NULL CHECK(max_devices>0),
      features_json TEXT NOT NULL DEFAULT '[]', signed_payload_json TEXT NOT NULL, signature TEXT NOT NULL,
      created_by TEXT REFERENCES users(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT(datetime('now')),
      updated_at TEXT NOT NULL DEFAULT(datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_app_licenses_org_app ON app_licenses(organization_id,app_id,status);
    CREATE TABLE IF NOT EXISTS license_activations (
      id TEXT PRIMARY KEY, license_id TEXT NOT NULL REFERENCES app_licenses(id) ON DELETE CASCADE,
      device_id TEXT NOT NULL, activated_at TEXT NOT NULL DEFAULT(datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT(datetime('now')), deactivated_at TEXT, UNIQUE(license_id,device_id)
    );
    CREATE INDEX IF NOT EXISTS idx_license_activations_license ON license_activations(license_id,deactivated_at);
  \`);
  db.prepare("INSERT OR IGNORE INTO schema_migrations(version,name) VALUES(6,'signed_application_licensing')").run();
}

function verifyToken(token, publicKey) {
  if (typeof token !== "string" || token.length > 50000) throw new Error("Licence absente ou trop volumineuse.");
  const parts = token.trim().split(".");
  if (parts.length !== 2) throw new Error("Format de licence invalide.");
  let p;
  try { p = JSON.parse(Buffer.from(parts[0],"base64url").toString("utf8")); }
  catch { throw new Error("Contenu de licence illisible."); }
  if (!publicKey) throw new Error("Clé publique HIVE non configurée. Exécutez le générateur de clés.");
  let valid = false;
  try { valid = crypto.verify(null,Buffer.from(parts[0],"utf8"),publicKey,Buffer.from(parts[1],"base64url")); } catch {}
  if (!valid) throw new Error("Signature de licence invalide ou licence altérée.");
  if (!p || p.version !== 1 || !p.id || !p.organizationId || !p.appCode ||
      !Number.isFinite(Date.parse(p.issuedAt)) || !Number.isFinite(Date.parse(p.startsAt)) ||
      !Number.isInteger(p.maxDevices) || p.maxDevices < 1 ||
      !["trial","subscription","perpetual"].includes(p.licenseType) ||
      (p.expiresAt != null && !Number.isFinite(Date.parse(p.expiresAt))) ||
      !Array.isArray(p.features || [])) throw new Error("Structure de licence invalide.");
  return { payload:p, signature:parts[1] };
}

function assertPermission(db, actorId, organizationId) {
  const member = db.prepare(\`SELECT 1 FROM organization_memberships m
    JOIN users u ON u.id=m.user_id AND u.status='active' JOIN roles r ON r.id=m.role_id
    JOIN role_permissions rp ON rp.role_id=r.id JOIN permissions p ON p.id=rp.permission_id
    JOIN organizations o ON o.id=m.organization_id AND o.status='active'
    WHERE m.user_id=? AND m.organization_id=? AND m.status='active'
    AND p.code='organization.apps.manage' LIMIT 1\`).get(actorId,organizationId);
  const owner = db.prepare(\`SELECT 1 FROM user_system_roles ur JOIN users u ON u.id=ur.user_id AND u.status='active'
    JOIN roles r ON r.id=ur.role_id AND r.code='platform_owner' WHERE ur.user_id=? LIMIT 1\`).get(actorId);
  if (!member && !owner) { const e=new Error("Permission refusée : organization.apps.manage.");e.code="PERMISSION_DENIED";throw e; }
}

function getOrganizationLicenses(db,actorId,organizationId) {
  assertPermission(db,actorId,organizationId);
  return db.prepare(\`SELECT l.id,l.license_key licenseKey,l.license_type licenseType,l.status,
    l.issued_at issuedAt,l.starts_at startsAt,l.expires_at expiresAt,l.max_devices maxDevices,
    l.features_json featuresJson,a.code appCode,a.name appName,
    (SELECT COUNT(*) FROM license_activations x WHERE x.license_id=l.id AND x.deactivated_at IS NULL) activeDevices
    FROM app_licenses l JOIN app_registry a ON a.id=l.app_id
    WHERE l.organization_id=? ORDER BY l.created_at DESC\`).all(organizationId).map(x=>({
      ...x,features:JSON.parse(x.featuresJson),featuresJson:undefined,
      effectiveStatus:x.status!=="active"?"suspended":(x.expiresAt&&Date.parse(x.expiresAt)<=Date.now()?"expired":(Date.parse(x.startsAt)>Date.now()?"scheduled":"active"))
    }));
}

function installLicense(db,{actorId,organizationId,token,deviceId,publicKey}) {
  assertPermission(db,actorId,organizationId);
  const {payload:p,signature}=verifyToken(token,publicKey);
  if (p.organizationId!==organizationId) throw new Error("Cette licence appartient à une autre organisation.");
  const app=db.prepare("SELECT id FROM app_registry WHERE code=?").get(String(p.appCode).toUpperCase());
  if (!app) throw new Error("Application inconnue dans le catalogue HIVE.");
  if (!db.prepare("SELECT 1 FROM organization_apps WHERE organization_id=? AND app_id=?").get(organizationId,app.id))
    throw new Error("Attribuez d'abord cette application à l'organisation.");
  const now=Date.now();
  if (Date.parse(p.startsAt)>now) throw new Error("Cette licence n'est pas encore valide.");
  if (p.expiresAt&&Date.parse(p.expiresAt)<=now) throw new Error("Cette licence a expiré.");
  if (!deviceId||typeof deviceId!=="string"||deviceId.length>200) throw new Error("Identifiant de poste invalide.");
  const old=db.prepare("SELECT * FROM app_licenses WHERE license_key=?").get(p.id);
  if (old&&(old.organization_id!==organizationId||old.app_id!==app.id)) throw new Error("Identifiant de licence déjà utilisé.");
  const id=old?.id||randomUUID();
  db.transaction(()=>{
    if(old) db.prepare("UPDATE app_licenses SET status='active',license_type=?,issued_at=?,starts_at=?,expires_at=?,max_devices=?,features_json=?,signed_payload_json=?,signature=?,updated_at=datetime('now') WHERE id=?")
      .run(p.licenseType,p.issuedAt,p.startsAt,p.expiresAt||null,p.maxDevices,JSON.stringify(p.features||[]),JSON.stringify(p),signature,id);
    else db.prepare("INSERT INTO app_licenses(id,organization_id,app_id,license_key,license_type,status,issued_at,starts_at,expires_at,max_devices,features_json,signed_payload_json,signature,created_by) VALUES(?,?,?,?,?,'active',?,?,?,?,?,?,?,?)")
      .run(id,organizationId,app.id,p.id,p.licenseType,p.issuedAt,p.startsAt,p.expiresAt||null,p.maxDevices,JSON.stringify(p.features||[]),JSON.stringify(p),signature,actorId);
    const active=db.prepare("SELECT id FROM license_activations WHERE license_id=? AND device_id=?").get(id,deviceId);
    if(active) db.prepare("UPDATE license_activations SET deactivated_at=NULL,last_seen_at=datetime('now') WHERE id=?").run(active.id);
    else {
      const count=db.prepare("SELECT COUNT(*) n FROM license_activations WHERE license_id=? AND deactivated_at IS NULL").get(id).n;
      if(count>=p.maxDevices) throw new Error("Nombre maximal de postes déjà atteint pour cette licence.");
      db.prepare("INSERT INTO license_activations(id,license_id,device_id) VALUES(?,?,?)").run(randomUUID(),id,deviceId);
    }
    db.prepare("INSERT INTO audit_events(id,event_type,actor_id,entity_type,entity_id,details_json) VALUES(?,?,?,?,?,?)")
      .run(randomUUID(),"license.installed",actorId,"license",id,JSON.stringify({organizationId,appCode:p.appCode,deviceId}));
  })();
  return getOrganizationLicenses(db,actorId,organizationId).find(x=>x.id===id);
}

function setLicenseStatus(db,{actorId,organizationId,licenseId,status}) {
  assertPermission(db,actorId,organizationId);
  if(!["active","suspended","revoked"].includes(status)) throw new Error("Statut de licence invalide.");
  const result=db.prepare("UPDATE app_licenses SET status=?,updated_at=datetime('now') WHERE id=? AND organization_id=?").run(status,licenseId,organizationId);
  if(!result.changes) throw new Error("Licence introuvable.");
  db.prepare("INSERT INTO audit_events(id,event_type,actor_id,entity_type,entity_id,details_json) VALUES(?,?,?,?,?,?)")
    .run(randomUUID(),"license.status_changed",actorId,"license",licenseId,JSON.stringify({status}));
  return {id:licenseId,status};
}
module.exports={ensureLicenseSchema,verifyToken,installLicense,getOrganizationLicenses,setLicenseStatus};
