import { randomBytes, randomUUID } from "node:crypto";
import { mock } from "node:test";
import { expect } from "chai";
import jwt from "jsonwebtoken";
import request from "supertest";
import { createApp } from "../src/app.js";
import Session from "../src/models/Session.js";
import User from "../src/models/User.js";
import { SESSION_LIFETIME_SECONDS, signSessionToken } from "../src/shared/jwt.js";

const trustedOrigin = "http://127.0.0.1:5173";
const jwtSecret = randomBytes(32);
const config = { nodeEnv: "test", allowedOrigins: [trustedOrigin], jwtSecret };
const profile = {
  id: "user-alex",
  name: "Alex",
  username: null,
  bio: "",
  location: "",
  imageUrl: "",
  interests: [],
  profileComplete: false,
};
const account = {
  ...profile,
  email: "alex@example.test",
  credentials: { salt: "a".repeat(32), hash: "b".repeat(128) },
};
const cookie = (token) => `doin_session=${token}`;

function sessionFixture({ userId = account.id, issuedAt = Math.floor(Date.now() / 1000) } = {}) {
  const sessionId = randomUUID();
  return {
    token: signSessionToken({ userId, sessionId, issuedAt }, jwtSecret),
    record: {
      _id: sessionId,
      userId,
      createdAt: new Date(issuedAt * 1000),
      expiresAt: new Date((issuedAt + SESSION_LIFETIME_SECONDS) * 1000),
      revokedAt: null,
    },
  };
}

describe("[Alpartun] JWT authentication HTTP contract", () => {
  const originalFindSession = Session.findOne;
  const originalUpdateSession = Session.updateOne;
  const originalFindUser = User.findById;
  const client = request(createApp({ config }));
  let sessions;
  let users;
  let sessionReads;
  let sessionWrites;

  beforeEach(() => {
    sessions = new Map();
    users = new Map([[account.id, account]]);
    sessionReads = [];
    sessionWrites = [];
    Session.findOne = async (filter) => {
      sessionReads.push(filter);
      const record = sessions.get(filter._id);
      return record?.userId === filter.userId ? record : null;
    };
    User.findById = (id) => ({
      select: async (fields) => {
        expect(fields).to.equal("+credentials");
        return users.get(id) ?? null;
      },
    });
    Session.updateOne = async (filter, update) => {
      sessionWrites.push(filter);
      const record = sessions.get(filter._id);
      if (!record || record.userId !== filter.userId || record.revokedAt !== filter.revokedAt
        || record.expiresAt.getTime() !== filter.expiresAt.$eq.getTime()
        || record.expiresAt <= filter.expiresAt.$gt) {
        return { matchedCount: 0, modifiedCount: 0 };
      }
      record.revokedAt = update.$set.revokedAt;
      return { matchedCount: 1, modifiedCount: 1 };
    };
  });

  afterEach(() => {
    Session.findOne = originalFindSession;
    Session.updateOne = originalUpdateSession;
    User.findById = originalFindUser;
    mock.timers.reset();
  });

  it("returns the verified account's public profile and no-store even with a different mock identity", async () => {
    const { token, record } = sessionFixture();
    sessions.set(record._id, record);

    const response = await client.get("/api/users/me?userId=user-other")
      .set("Cookie", cookie(token))
      .set("Mock-User-Id", "user-other")
      .expect("Cache-Control", "no-store")
      .expect(200);
    expect(response.body).to.deep.equal(profile);
    expect(response.headers).not.to.have.property("set-cookie");
    expect(sessionReads).to.deep.equal([{ _id: record._id, userId: account.id }]);
  });

  it("requires the configured cookie even when bearer or mock identity headers are present", async () => {
    const { token } = sessionFixture();
    const response = await client.get("/api/users/me")
      .query({ userId: account.id })
      .set("Authorization", `Bearer ${token}`)
      .set("Mock-User-Id", account.id)
      .set("Cookie", `__Host-doin_session=${token}`)
      .expect("Cache-Control", "no-store")
      .expect(401);
    expect(response.body.error.code).to.equal("AUTH_REQUIRED");
    expect(sessionReads).to.be.empty;
  });

  it("rejects malformed and invalidly signed cookies without querying the database", async () => {
    const badSignature = signSessionToken({
      userId: account.id,
      sessionId: randomUUID(),
      issuedAt: Math.floor(Date.now() / 1000),
    }, randomBytes(32));

    const malformedPayload = jwt.sign("{", jwtSecret, { header: { typ: "JWT" } });
    for (const token of ["malformed", malformedPayload, badSignature]) {
      const response = await client.get("/api/users/me").set("Cookie", cookie(token)).expect(401);
      expect(response.body.error.code).to.equal("INVALID_TOKEN");
    }
    expect(sessionReads).to.be.empty;
  });

  it("rejects an expired JWT before the database lookup", async () => {
    const { token } = sessionFixture({
      issuedAt: Math.floor(Date.now() / 1000) - SESSION_LIFETIME_SECONDS,
    });
    const response = await client.get("/api/users/me").set("Cookie", cookie(token)).expect(401);
    expect(response.body.error.code).to.equal("TOKEN_EXPIRED");
    expect(sessionReads).to.be.empty;
  });

  it("rejects missing and mismatched session records and inconsistent expiration", async () => {
    const { token, record } = sessionFixture();
    const getProfile = () => client.get("/api/users/me").set("Cookie", cookie(token)).expect(401);

    expect((await getProfile()).body.error.code).to.equal("INVALID_TOKEN");
    sessions.set(record._id, { ...record, userId: "user-other" });
    expect((await getProfile()).body.error.code).to.equal("INVALID_TOKEN");
    sessions.set(record._id, { ...record, expiresAt: new Date(0) });
    expect((await getProfile()).body.error.code).to.equal("INVALID_TOKEN");
    Session.findOne = async () => ({ ...record, userId: "user-other" });
    expect((await getProfile()).body.error.code).to.equal("INVALID_TOKEN");
  });

  it("rejects a live but revoked session", async () => {
    const { token, record } = sessionFixture();
    sessions.set(record._id, { ...record, revokedAt: new Date() });

    const response = await client.get("/api/users/me").set("Cookie", cookie(token)).expect(401);
    expect(response.body.error.code).to.equal("SESSION_REVOKED");
  });

  it("checks session expiration after lookup and classifies it before revocation", async () => {
    const now = Math.floor(Date.now() / 1000) * 1000;
    mock.timers.enable({ apis: ["Date"], now });
    const { token, record } = sessionFixture({
      issuedAt: now / 1000 - SESSION_LIFETIME_SECONDS + 1,
    });
    Session.findOne = async () => {
      mock.timers.tick(1000);
      return { ...record, revokedAt: new Date(now) };
    };

    const response = await client.get("/api/users/me").set("Cookie", cookie(token)).expect(401);
    expect(response.body.error.code).to.equal("TOKEN_EXPIRED");
  });

  it("rejects sessions for deleted accounts and accounts without login credentials", async () => {
    const { token, record } = sessionFixture();
    sessions.set(record._id, record);
    const getProfile = () => client.get("/api/users/me").set("Cookie", cookie(token)).expect(401);

    users.delete(account.id);
    expect((await getProfile()).body.error.code).to.equal("INVALID_TOKEN");
    users.set(account.id, profile);
    expect((await getProfile()).body.error.code).to.equal("INVALID_TOKEN");
  });

  it("sanitizes both session and account database lookup errors", async () => {
    const { token, record } = sessionFixture();
    sessions.set(record._id, record);
    const unavailable = async () => { throw new Error("sensitive database diagnostic"); };
    const activeLookup = Session.findOne;
    const getProfile = () => client.get("/api/users/me")
      .set("Cookie", cookie(token)).expect("Cache-Control", "no-store").expect(500);

    Session.findOne = unavailable;
    const sessionFailure = await getProfile();
    Session.findOne = activeLookup;
    User.findById = () => ({ select: unavailable });
    const userFailure = await getProfile();
    for (const response of [sessionFailure, userFailure]) {
      expect(response.body.error.code).to.equal("INTERNAL_SERVER_ERROR");
      expect(response.text).not.to.include("sensitive database diagnostic");
    }
  });

  it("revokes the current session, clears the cookie and rejects replay without affecting another device", async () => {
    const current = sessionFixture();
    const otherDevice = sessionFixture();
    for (const { record } of [current, otherDevice]) sessions.set(record._id, record);

    const logout = () => client.post("/api/auth/logout")
      .set("Origin", trustedOrigin).set("Cookie", cookie(current.token))
      .expect("Cache-Control", "no-store").expect(204);
    const response = await logout();
    const [cleared] = response.headers["set-cookie"];
    expect(response.text).to.equal("");
    expect(cleared).to.include("doin_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT");
    expect(cleared).to.include("HttpOnly").and.to.include("SameSite=Strict");
    expect(cleared).not.to.match(/Secure|Domain=|Max-Age=/);
    expect(current.record.revokedAt).to.be.instanceOf(Date);

    const replay = await client.get("/api/users/me").set("Cookie", cookie(current.token)).expect(401);
    expect(replay.body.error.code).to.equal("SESSION_REVOKED");
    await client.get("/api/users/me").set("Cookie", cookie(otherDevice.token)).expect(200);
    const revokedAt = current.record.revokedAt.getTime();
    await logout();
    expect(current.record.revokedAt.getTime()).to.equal(revokedAt);
    expect(otherDevice.record.revokedAt).to.equal(null);
  });

  it("clears absent, malformed, expired and missing session cookies idempotently", async () => {
    const missing = sessionFixture();
    const expired = sessionFixture({
      issuedAt: Math.floor(Date.now() / 1000) - SESSION_LIFETIME_SECONDS,
    });

    for (const token of [undefined, "malformed", expired.token, missing.token]) {
      const logout = client.post("/api/auth/logout").set("Origin", trustedOrigin)
        .set("Mock-User-Id", account.id);
      if (token) logout.set("Cookie", cookie(token));
      const response = await logout.expect(204);
      expect(response.headers["set-cookie"][0]).to.match(/^doin_session=;/);
    }
    expect(sessionWrites.map(({ _id }) => _id)).to.deep.equal([missing.record._id]);
  });

  it("keeps the cookie and reports a sanitized error when revocation fails", async () => {
    const { token, record } = sessionFixture();
    sessions.set(record._id, record);
    Session.updateOne = async () => { throw new Error("sensitive revocation diagnostic"); };

    const response = await client.post("/api/auth/logout")
      .set("Origin", trustedOrigin).set("Cookie", cookie(token))
      .expect("Cache-Control", "no-store").expect(500);
    expect(response.body.error.code).to.equal("INTERNAL_SERVER_ERROR");
    expect(response.headers).not.to.have.property("set-cookie");
    expect(response.text).not.to.include("sensitive revocation diagnostic");
    expect(record.revokedAt).to.equal(null);
  });

  it("rejects missing, null, malformed and untrusted Origin headers before routing or parsing", async () => {
    const writes = [
      ["post", "/api/auth/register"],
      ["post", "/api/auth/login"],
      ["post", "/api/auth/logout"],
      ["patch", "/api/users/user-alex"],
      ["delete", "/api/events/event-1/rsvp"],
      ["put", "/api/unknown"],
    ];
    for (const [method, path] of writes) {
      const response = await client[method](path).expect(403);
      expect(response.body.error.code).to.equal("INVALID_ORIGIN");
    }

    for (const origin of ["null", "http://[broken", `${trustedOrigin}/`, "http://localhost:5173"]) {
      const response = await client.post("/api/auth/login")
        .set("Origin", origin).set("X-Forwarded-Host", "127.0.0.1:5173")
        .type("json").send("{").expect(403);
      expect(response.body.error.code).to.equal("INVALID_ORIGIN");
    }
  });

  it("lets trusted writes reach existing routes and preserves malformed JSON and payload limits", async () => {
    const sendLogin = (body) => client.post("/api/auth/login")
      .set("Origin", trustedOrigin).type("json").send(body);
    const invalidFields = await sendLogin("{}").expect(400);
    expect(invalidFields.body.error.code).to.equal("VALIDATION_ERROR");
    const malformed = await sendLogin("{").expect(400);
    expect(malformed.body.error.code).to.equal("INVALID_JSON");
    const tooLarge = await sendLogin(JSON.stringify({ password: "x".repeat(105_000) })).expect(413);
    expect(tooLarge.body.error.code).to.equal("PAYLOAD_TOO_LARGE");
    await client.post("/api/auth/register").set("Origin", trustedOrigin).send({}).expect(400);
    await client.post("/api/auth/logout").set("Origin", trustedOrigin).expect(204);
  });

  it("requires JSON for registration and login bodies", async () => {
    for (const path of ["/api/auth/register", "/api/auth/login"]) {
      const response = await client.post(path).set("Origin", trustedOrigin)
        .type("text").send("{}").expect(415);
      expect(response.body.error.code).to.equal("UNSUPPORTED_MEDIA_TYPE");
    }
  });

  it("allows safe requests and uses only configured credentialed CORS origins", async () => {
    await client.get("/api/health").set("Origin", "https://untrusted.example").expect(200);
    await client.head("/api/health").expect(200);
    const headers = await client.options("/api/auth/logout")
      .set("Origin", trustedOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "Content-Type, Mock-User-Id")
      .expect(204);
    expect(headers.headers["access-control-allow-origin"]).to.equal(trustedOrigin);
    expect(headers.headers["access-control-allow-credentials"]).to.equal("true");
    expect(headers.headers["access-control-allow-headers"]).to.equal("Content-Type");
    const untrusted = await client.get("/api/health").set("Origin", "http://localhost:5173");
    expect(untrusted.headers).not.to.have.property("access-control-allow-origin");
  });

  it("accepts and clears only the host-prefixed cookie in production", async () => {
    const { token, record } = sessionFixture();
    sessions.set(record._id, record);
    const origin = "https://doin.example";
    const production = request(createApp({
      config: { nodeEnv: "production", allowedOrigins: [origin], jwtSecret },
    }));
    await production.get("/api/users/me").set("Cookie", cookie(token)).expect(401);
    const productionCookie = `__Host-doin_session=${token}`;
    await production.get("/api/users/me").set("Cookie", productionCookie).expect(200);

    const response = await production.post("/api/auth/logout")
      .set("Origin", origin).set("Cookie", productionCookie).expect(204);
    const [cleared] = response.headers["set-cookie"];
    expect(cleared).to.match(/^__Host-doin_session=; Path=\/; Expires=/);
    expect(cleared).to.include("HttpOnly").and.to.include("Secure").and.to.include("SameSite=Strict");
    expect(cleared).not.to.match(/Domain=|Max-Age=/);
  });
});
