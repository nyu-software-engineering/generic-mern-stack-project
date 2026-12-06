import { randomUUID } from "node:crypto";
import cookie from "cookie";
import jwt from "jsonwebtoken";
import Session from "../models/Session.js";
import { SESSION_LIFETIME_SECONDS, signSessionToken, verifySessionToken } from "./jwt.js";

function sessionCookie(req) {
  const { nodeEnv } = req.app.locals.authConfig;
  const secure = nodeEnv !== "development" && nodeEnv !== "test";
  return {
    name: secure ? "__Host-doin_session" : "doin_session",
    options: { httpOnly: true, secure, sameSite: "strict", path: "/" },
  };
}

export function clearSessionCookie(req, res) {
  const { name, options } = sessionCookie(req);
  res.clearCookie(name, options);
}

export function readSessionToken(req) {
  const { name } = sessionCookie(req);
  const token = cookie.parse(req.headers.cookie ?? "")[name];
  if (token === undefined) return { code: "AUTH_REQUIRED" };

  try {
    return { claims: verifySessionToken(token, req.app.locals.authConfig.jwtSecret) };
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) return { code: "TOKEN_EXPIRED" };
    if (error instanceof jwt.JsonWebTokenError) return { code: "INVALID_TOKEN" };
    throw error;
  }
}

function sessionIdentity({ jti, sub }) {
  return { _id: jti, userId: sub };
}

export async function checkSession(claims) {
  const session = await Session.findOne(sessionIdentity(claims));
  if (!session || session._id !== claims.jti || session.userId !== claims.sub) return "INVALID_TOKEN";

  const expiresAt = session.expiresAt?.getTime();
  if (expiresAt !== claims.exp * 1000) {
    return "INVALID_TOKEN";
  }
  if (expiresAt <= Date.now()) return "TOKEN_EXPIRED";
  if (session.revokedAt !== null) return "SESSION_REVOKED";
  return null;
}

function revokeActiveSession(claims, options) {
  const now = new Date();
  return Session.updateOne(
    {
      ...sessionIdentity(claims),
      revokedAt: null,
      expiresAt: { $eq: new Date(claims.exp * 1000), $gt: now },
    },
    { $set: { revokedAt: now } },
    options,
  );
}

export async function revokeSession(req) {
  const { claims } = readSessionToken(req);
  if (claims) await revokeActiveSession(claims);
}

// Call only after registration or password verification succeeds.
export async function issueSession(req, res, userId) {
  const { claims: previous } = readSessionToken(req);
  const replacing = previous && (await checkSession(previous)) === null;
  const issuedAt = Math.floor(Date.now() / 1000);
  const sessionId = randomUUID();
  const record = {
    _id: sessionId,
    userId,
    createdAt: new Date(issuedAt * 1000),
    expiresAt: new Date((issuedAt + SESSION_LIFETIME_SECONDS) * 1000),
  };
  const token = signSessionToken({ userId, sessionId, issuedAt }, req.app.locals.authConfig.jwtSecret);

  if (replacing) {
    // Keep the original target across transaction retries so a concurrent revocation aborts replacement.
    await Session.db.transaction(async (session) => {
      const { matchedCount } = await revokeActiveSession(previous, { session });
      if (matchedCount !== 1) throw new Error("The session is no longer active.");
      await Session.create([record], { session });
    });
  } else {
    await Session.create([record]);
  }

  const { name, options } = sessionCookie(req);
  res.cookie(name, token, { ...options, maxAge: Math.max(0, record.expiresAt.getTime() - Date.now()) });
}
