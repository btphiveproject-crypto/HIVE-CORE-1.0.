const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  openDatabase, getDashboardSnapshot, MODULES, hasPermission,
  createOrganization, createUserIdentity, listOrganizationsForUser, listOrganizationMembers, listAllOrganizations, updateOrganization, listOrganizationRoles, updateMembership, listApplicationCatalog, setOrganizationApplication
} = require("../electron/database.cjs");

describe("HIVE CORE data engine and organization RBAC", function () {
  let folder;
  let file;
  let db;

  beforeEach(function () {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "hive-core-"));
    file = path.join(folder, "hive-core.sqlite");
    db = openDatabase(file);
  });

  afterEach(function () {
    if (db && db.open) db.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  function seedPlatformOwner() {
    const userId = "test-platform-owner";
    db.prepare("INSERT INTO users (id, email, display_name, status) VALUES (?, ?, ?, 'active')")
      .run(userId, "owner@example.test", "Platform Owner");
    const role = db.prepare("SELECT id FROM roles WHERE code = 'platform_owner'").get();
    db.prepare("INSERT INTO user_system_roles (user_id, role_id) VALUES (?, ?)")
      .run(userId, role.id);
    return userId;
  }

  it("applies schema v2 and seeds standard roles and permissions", function () {
    const snapshot = getDashboardSnapshot(db, file);
    assert.equal(snapshot.database.schemaVersion, 5);
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM roles").get().n, 6);
    assert.ok(db.prepare("SELECT COUNT(*) AS n FROM permissions").get().n >= 8);
    assert.equal(snapshot.organizations, 0);
    assert.equal(snapshot.users, 0);
  });

  it("creates an organization and grants its creator the owner role", function () {
    const ownerId = seedPlatformOwner();
    const org = createOrganization(db, { actorId: ownerId, name: "Hive Gabon", slug: "hive-gabon" });
    assert.equal(org.name, "Hive Gabon");
    assert.equal(hasPermission(db, ownerId, "organization.members.manage", org.id), true);
    assert.equal(listOrganizationsForUser(db, ownerId).length, 1);
  });

  it("blocks organization creation without platform permission", function () {
    db.prepare("INSERT INTO users (id, email, display_name) VALUES (?, ?, ?)")
      .run("regular-user", "member@example.test", "Regular User");
    assert.throws(
      () => createOrganization(db, { actorId: "regular-user", name: "Intrusion", slug: "intrusion" }),
      (error) => error.code === "PERMISSION_DENIED"
    );
  });

  it("creates pending member identities only for an authorized organization manager", function () {
    const ownerId = seedPlatformOwner();
    const org = createOrganization(db, { actorId: ownerId, name: "Hive Gabon", slug: "hive-gabon" });
    const invited = createUserIdentity(db, {
      actorId: ownerId, organizationId: org.id,
      email: "COLLABORATEUR@EXAMPLE.TEST", displayName: "Collaborateur"
    });
    assert.equal(invited.email, "collaborateur@example.test");
    assert.equal(invited.status, "pending");
    assert.equal(hasPermission(db, invited.id, "organization.members.manage", org.id), false);
  });

  it("does not expose organizations from another tenant to an ordinary member", function () {
    const ownerId = seedPlatformOwner();
    const orgA = createOrganization(db, { actorId: ownerId, name: "Société A", slug: "societe-a" });
    createOrganization(db, { actorId: ownerId, name: "Société B", slug: "societe-b" });
    const member = createUserIdentity(db, {
      actorId: ownerId, organizationId: orgA.id,
      email: "membre@example.test", displayName: "Membre A"
    });
    db.prepare("UPDATE organization_memberships SET status = 'active' WHERE user_id = ?").run(member.id);
    db.prepare("UPDATE users SET status = 'active' WHERE id = ?").run(member.id);
    const visible = listOrganizationsForUser(db, member.id);
    assert.deepEqual(visible.map((org) => org.slug), ["societe-a"]);
  });


  it("rejects suspended identities and role-scope mismatches", function () {
    const ownerId = seedPlatformOwner();
    const org = createOrganization(db, { actorId: ownerId, name: "Hive Gabon", slug: "hive-gabon" });
    db.prepare("UPDATE users SET status = 'suspended' WHERE id = ?").run(ownerId);
    assert.equal(hasPermission(db, ownerId, "organization.members.manage", org.id), false);
    assert.deepEqual(listOrganizationsForUser(db, ownerId), []);
    const systemRole = db.prepare("SELECT id FROM roles WHERE code = 'platform_owner'").get();
    const anotherUser = "another-user";
    db.prepare("INSERT INTO users (id, email, display_name, status) VALUES (?, ?, ?, 'active')")
      .run(anotherUser, "another@example.test", "Another User");
    assert.throws(() => {
      db.prepare("INSERT INTO organization_memberships (id, organization_id, user_id, role_id) VALUES (?, ?, ?, ?)")
        .run("invalid-membership", org.id, anotherUser, systemRole.id);
    });
  });
  it("lists only members belonging to an organization the actor can access", function () {
    const ownerId = seedPlatformOwner();
    const orgA = createOrganization(db, { actorId: ownerId, name: "Société A", slug: "societe-a" });
    const orgB = createOrganization(db, { actorId: ownerId, name: "Société B", slug: "societe-b" });
    const member = createUserIdentity(db, {
      actorId: ownerId, organizationId: orgA.id,
      email: "membre-a@example.test", displayName: "Membre A"
    });
    const membersA = listOrganizationMembers(db, ownerId, orgA.id);
    assert.equal(membersA.length, 2);
    assert.ok(membersA.some((item) => item.id === member.id && item.membershipStatus === "invited"));
    assert.throws(
      () => listOrganizationMembers(db, member.id, orgB.id),
      (error) => error.code === "PERMISSION_DENIED"
    );
  });

  it("updates organization profile, membership roles and app assignments with permission checks", function () {
    const ownerId=seedPlatformOwner();
    const org=createOrganization(db,{actorId:ownerId,name:"Hive Test",slug:"hive-test"});
    const invite=createUserIdentity(db,{actorId:ownerId,organizationId:org.id,email:"member2@example.test",displayName:"Member Two"});
    const roles=listOrganizationRoles(db,ownerId,org.id);
    assert.ok(roles.some(r=>r.code==="manager"));
    const changed=updateMembership(db,{actorId:ownerId,organizationId:org.id,userId:invite.id,roleCode:"manager",status:"active"});
    assert.equal(changed.roleCode,"manager");
    assert.equal(changed.membershipStatus,"active");
    const updated=updateOrganization(db,{actorId:ownerId,organizationId:org.id,name:"Hive Updated",slug:"hive-updated",status:"active"});
    assert.equal(updated.name,"Hive Updated");
    const catalog=listApplicationCatalog(db,ownerId,org.id);
    assert.ok(catalog.length>=1);
    const assignment=setOrganizationApplication(db,{actorId:ownerId,organizationId:org.id,appCode:catalog[0].code,enabled:true});
    assert.equal(assignment.assigned,true);
    assert.equal(listApplicationCatalog(db,ownerId,org.id).find(a=>a.code===catalog[0].code).assigned,1);
    assert.equal(listAllOrganizations(db,ownerId).length,1);
  });

  it("keeps migrations and catalogue idempotent after reopening", function () {
    db.close();
    db = openDatabase(file);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM schema_migrations").get().count, 4);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM app_registry").get().count, MODULES.length);
  });
});
