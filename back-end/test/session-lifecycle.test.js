import { randomBytes, randomUUID } from "node:crypto";
import { expect } from "chai";
import Session from "../src/models/Session.js";
import { signSessionToken, verifySessionToken } from "../src/shared/jwt.js";
import { clearSessionCookie, issueSession } from "../src/shared/sessions.js";

describe("[Alpartun] Session issuance (mocked MongoDB transaction)", () => {
  const jwtSecret = randomBytes(32);
  const originalMethods = {
    create: Session.create,
    findOne: Session.findOne,
    updateOne: Session.updateOne,
    transaction: Session.db.transaction,
  };
  let records;
  let transactionCalls;
  let response;

  const requestWithCookie = (token, nodeEnv = "test") => ({
    app: { locals: { authConfig: { nodeEnv, jwtSecret } } },
    headers: {
      cookie: token && `${nodeEnv === "production" ? "__Host-" : ""}doin_session=${token}`,
    },
  });

  function existingSession(userId, issuedAt = Math.floor(Date.now() / 1000)) {
    const sessionId = randomUUID();
    const token = signSessionToken({ userId, sessionId, issuedAt }, jwtSecret);
    const record = {
      _id: sessionId,
      userId,
      createdAt: new Date(issuedAt * 1000),
      expiresAt: new Date((issuedAt + 604800) * 1000),
      revokedAt: null,
    };
    records.set(sessionId, record);
    return { token, record };
  }

  beforeEach(() => {
    records = new Map();
    transactionCalls = 0;
    response = {
      cookies: [],
      cookie(...args) { this.cookies.push(args); },
      clearCookie(...args) { this.cookies.push(args); },
    };
    Session.findOne = async ({ _id, userId }) => {
      const record = records.get(_id);
      return record?.userId === userId ? record : null;
    };
    Session.create = async ([record], { session } = {}) => {
      const destination = session ?? records;
      destination.set(record._id, record);
      return [record];
    };
    Session.updateOne = async (filter, { $set }, { session } = {}) => {
      const destination = session ?? records;
      const record = destination.get(filter._id);
      if (record?.userId !== filter.userId || record.revokedAt !== filter.revokedAt ||
          record.expiresAt.getTime() !== filter.expiresAt.$eq.getTime() ||
          record.expiresAt <= filter.expiresAt.$gt) return { matchedCount: 0 };
      destination.set(filter._id, { ...record, ...$set });
      return { matchedCount: 1 };
    };
    Session.db.transaction = async (run) => {
      transactionCalls++;
      const staged = new Map(records);
      await run(staged);
      expect(response.cookies).to.be.empty;
      records = staged;
    };
  });

  afterEach(() => {
    const { transaction, ...methods } = originalMethods;
    Object.assign(Session, methods);
    Session.db.transaction = transaction;
  });

  it("uses one deadline for the MongoDB record, JWT and production cookie", async () => {
    await issueSession(requestWithCookie(undefined, "production"), response, "user-alex");

    expect(transactionCalls).to.equal(0);
    const [[name, token, options]] = response.cookies;
    const claims = verifySessionToken(token, jwtSecret);
    const record = records.get(claims.jti);
    expect(record).to.include({ userId: "user-alex" });
    expect(record.createdAt.getTime()).to.equal(claims.iat * 1000);
    expect(record.expiresAt.getTime()).to.equal(claims.exp * 1000);
    expect(options).to.deep.include({ httpOnly: true, secure: true, sameSite: "strict", path: "/" });
    expect(options).not.to.have.property("domain");
    expect(Math.abs(options.maxAge - (record.expiresAt.getTime() - Date.now()))).to.be.below(1000);
    expect(name).to.equal("__Host-doin_session");
  });

  it("matches local and production security options when clearing the cookie", () => {
    for (const [nodeEnv, name, secure] of [
      ["test", "doin_session", false],
      ["development", "doin_session", false],
      ["production", "__Host-doin_session", true],
    ]) {
      clearSessionCookie(requestWithCookie(undefined, nodeEnv), response);
      expect(response.cookies.pop()).to.deep.equal([
        name, { httpOnly: true, secure, sameSite: "strict", path: "/" },
      ]);
    }
  });

  it("revokes only the session being replaced, even when switching accounts", async () => {
    const old = existingSession("user-alex");
    const otherAlex = existingSession("user-alex");
    const otherSam = existingSession("user-sam");

    await issueSession(requestWithCookie(old.token), response, "user-sam");

    expect(transactionCalls).to.equal(1);
    expect(records.get(old.record._id).revokedAt).to.be.instanceOf(Date);
    expect(records.get(otherAlex.record._id).revokedAt).to.be.null;
    expect(records.get(otherSam.record._id).revokedAt).to.be.null;
    const [[name, token, options]] = response.cookies;
    expect(name).to.equal("doin_session");
    expect(options.secure).to.equal(false);
    const claims = verifySessionToken(token, jwtSecret);
    expect(claims.sub).to.equal("user-sam");
    expect(claims.jti).not.to.equal(old.record._id);
    expect(records.get(claims.jti)).to.include({ userId: "user-sam" });
  });

  for (const prior of ["invalid", "expired", "revoked", "missing", "mismatched"]) {
    it(`issues a fresh session for a(n) ${prior} previous cookie`, async () => {
      const issuedAt = Math.floor(Date.now() / 1000) - (prior === "expired" ? 604800 : 0);
      const { token, record } = existingSession("user-alex", issuedAt);
      if (prior === "revoked") record.revokedAt = new Date();
      if (prior === "missing") records.delete(record._id);
      if (prior === "mismatched") record.userId = "user-sam";

      await issueSession(requestWithCookie(prior === "invalid" ? token + "x" : token), response, "user-alex");

      expect(transactionCalls).to.equal(0);
      const claims = verifySessionToken(response.cookies[0][1], jwtSecret);
      expect(claims.jti).not.to.equal(record._id);
      expect(records.get(record._id)?.revokedAt ?? null).to.equal(record.revokedAt);
    });
  }

  it("aborts a replacement when a concurrent operation already revoked the original", async () => {
    const { token, record } = existingSession("user-alex");
    const revoke = Session.updateOne;
    Session.updateOne = async (filter, update, options) => {
      records.get(record._id).revokedAt = new Date();
      return revoke(filter, update, options);
    };

    await expectFailure(() => issueSession(requestWithCookie(token), response, "user-alex"));

    expect(records.size).to.equal(1);
    expect(response.cookies).to.be.empty;
  });

  it("leaves the previous session usable and emits no cookie when insertion fails", async () => {
    const { token, record } = existingSession("user-alex");
    Session.create = async () => { throw new Error("database failure"); };

    await expectFailure(() => issueSession(requestWithCookie(token), response, "user-alex"));

    expect(records.get(record._id).revokedAt).to.be.null;
    expect(records.size).to.equal(1);
    expect(response.cookies).to.be.empty;
  });
});

async function expectFailure(run) {
  const error = await run().then(() => null, (failure) => failure);
  expect(error).to.be.instanceOf(Error);
}
