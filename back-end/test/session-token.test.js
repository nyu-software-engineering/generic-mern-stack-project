import { rejects } from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { expect } from "chai";
import jwt from "jsonwebtoken";
import Session from "../src/models/Session.js";
import { SESSION_LIFETIME_SECONDS, signSessionToken, verifySessionToken } from "../src/shared/jwt.js";

const secret = randomBytes(32);
const sevenDays = 604800;

function sessionClaims(issuedAt = Math.floor(Date.now() / 1000)) {
  return {
    sub: "user-alex",
    jti: randomUUID(),
    iss: "doin-api",
    aud: "doin-web",
    iat: issuedAt,
    exp: issuedAt + sevenDays,
  };
}

describe("[Alpartun] Session model", () => {
  it("stores string IDs and Date fields in the shared sessions collection", async () => {
    const { sub, iat, exp } = sessionClaims();
    const dates = { createdAt: new Date(iat * 1000), expiresAt: new Date(exp * 1000) };
    const session = new Session({ userId: sub, ...dates });
    await session.validate();

    expect(Session.collection.name).to.equal("sessions");
    expect(session._id).to.match(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i);
    expect(new Session()._id).to.not.equal(session._id);
    expect(session.toObject()).to.deep.equal({
      _id: session._id,
      userId: sub,
      ...dates,
      revokedAt: null,
    });
    expect(Session.schema.path("userId").options.ref).to.equal("User");
  });

  it("requires a user and both lifecycle dates", async () => {
    await rejects(new Session().validate(), (error) => {
      expect(error.errors).to.have.all.keys("userId", "createdAt", "expiresAt");
      return true;
    });
  });

  it("declares the user lookup and zero-delay expiration indexes", () => {
    expect(Session.schema.indexes()).to.have.deep.members([
      [{ userId: 1 }, {}],
      [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
    ]);
  });
});

describe("[Alpartun] Session JWTs", () => {
  it("signs only the agreed claims with HS256 and a fixed seven-day lifetime", () => {
    const claims = sessionClaims();
    const token = signSessionToken({
      userId: claims.sub,
      sessionId: claims.jti,
      issuedAt: claims.iat,
      email: "unused@example.test",
    }, secret);

    expect(SESSION_LIFETIME_SECONDS).to.equal(sevenDays);
    expect(jwt.decode(token, { complete: true }).header.alg).to.equal("HS256");
    expect(verifySessionToken(token, secret)).to.deep.equal(claims);
  });

  it("rejects malformed tokens, different signing keys, and other algorithms", () => {
    const claims = sessionClaims();
    for (const token of [
      "invalid",
      jwt.sign("{", secret, { header: { typ: "JWT" } }),
      jwt.sign("null", secret, { header: { typ: "JWT" } }),
      jwt.sign(claims, randomBytes(32), { algorithm: "HS256" }),
      jwt.sign(claims, secret, { algorithm: "HS384" }),
      jwt.sign(claims, undefined, { algorithm: "none" }),
    ]) {
      expect(() => verifySessionToken(token, secret)).to.throw(jwt.JsonWebTokenError);
    }
  });

  it("rejects missing or malformed claims and a lifetime outside the convention", () => {
    const claims = sessionClaims();
    const invalid = [
      { sub: undefined }, { sub: " " }, { sub: 1 },
      { jti: undefined }, { jti: "session-1" },
      { iss: undefined }, { iss: "other-api" },
      { aud: undefined }, { aud: ["doin-web"] }, { aud: "other-web" },
      { iat: claims.iat + 0.5 }, { exp: undefined }, { exp: claims.exp - 1 },
      { exp: claims.exp + 1 },
    ];
    for (const values of invalid) {
      const token = jwt.sign(JSON.stringify({ ...claims, ...values }), secret);
      expect(() => verifySessionToken(token, secret), JSON.stringify(values)).to.throw(jwt.JsonWebTokenError);
    }
    expect(() => verifySessionToken(jwt.sign(claims, secret, { noTimestamp: true }), secret))
      .to.throw(jwt.JsonWebTokenError);
  });

  it("rejects a valid token exactly at expiration and classifies malformed expired claims separately", () => {
    const now = Math.floor(Date.now() / 1000);
    const expired = sessionClaims(now - sevenDays);
    const token = jwt.sign(expired, secret);
    expect(() => verifySessionToken(token, secret)).to.throw(jwt.TokenExpiredError);

    const invalid = jwt.sign({ ...expired, jti: "not-a-uuid" }, secret);
    expect(() => verifySessionToken(invalid, secret)).to.throw(jwt.JsonWebTokenError);
    expect(() => verifySessionToken(invalid, secret)).to.not.throw(jwt.TokenExpiredError);
  });

  it("allows a small issuance clock skew but rejects far-future issuance", () => {
    const now = Math.floor(Date.now() / 1000);
    const nearFuture = sessionClaims(now + 5);
    const farFuture = sessionClaims(now + 60);
    expect(verifySessionToken(jwt.sign(nearFuture, secret), secret)).to.deep.equal(nearFuture);
    expect(() => verifySessionToken(jwt.sign(farFuture, secret), secret)).to.throw(jwt.JsonWebTokenError);
  });
});
