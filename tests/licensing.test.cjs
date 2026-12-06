const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { describe, it } = require("mocha");
const { verifyToken } = require("../electron/licensing.cjs");

describe("HIVE signed licensing", function () {
  const pair = crypto.generateKeyPairSync("ed25519");
  const payload = {
    version: 1,
    id: "HIVE-LIC-TEST-001",
    organizationId: "org-test",
    appCode: "HIVE-RH",
    licenseType: "subscription",
    issuedAt: "2026-12-07T00:00:00.000Z",
    startsAt: "2026-12-07T00:00:00.000Z",
    expiresAt: "2027-12-06T23:59:59.000Z",
    maxDevices: 3,
    features: ["employees", "leave"]
  };
  function tokenFor(value) {
    const encoded = Buffer.from(JSON.stringify(value)).toString("base64url");
    const signature = crypto.sign(null, Buffer.from(encoded, "utf8"), pair.privateKey).toString("base64url");
    return encoded + "." + signature;
  }
  it("accepts a valid Ed25519-signed license payload", function () {
    const result = verifyToken(tokenFor(payload), pair.publicKey);
    assert.equal(result.payload.id, payload.id);
    assert.equal(result.payload.maxDevices, 3);
  });
  it("rejects a tampered payload", function () {
    const token = tokenFor(payload);
    const [encoded, signature] = token.split(".");
    const altered = Buffer.from(JSON.stringify({ ...payload, maxDevices: 99 })).toString("base64url");
    assert.throws(() => verifyToken(altered + "." + signature, pair.publicKey), /Signature/);
  });
  it("rejects an invalid license structure even when signed", function () {
    assert.throws(() => verifyToken(tokenFor({ ...payload, maxDevices: 0 }), pair.publicKey), /Structure/);
  });
  it("rejects a missing public key", function () {
    assert.throws(() => verifyToken(tokenFor(payload), ""), /Clé publique/);
  });
});
