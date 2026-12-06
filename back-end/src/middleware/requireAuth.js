import User from "../models/User.js";
import { serializePublicUser } from "../shared/serializers.js";
import { checkSession, readSessionToken } from "../shared/sessions.js";

const messages = {
  AUTH_REQUIRED: "Sign in to continue.",
  INVALID_TOKEN: "The session is invalid. Sign in again.",
  TOKEN_EXPIRED: "The session has expired. Sign in again.",
  SESSION_REVOKED: "The session has ended. Sign in again.",
};

function unauthorized(res, code) {
  return res.status(401).json({ error: { code, message: messages[code] } });
}

export async function requireAuth(req, res, next) {
  res.set("Cache-Control", "no-store");
  const { claims, code } = readSessionToken(req);
  if (code) return unauthorized(res, code);

  const sessionError = await checkSession(claims);
  if (sessionError) return unauthorized(res, sessionError);

  const user = await User.findById(claims.sub).select("+credentials");
  if (!user?.credentials?.salt || !user.credentials.hash) return unauthorized(res, "INVALID_TOKEN");

  req.currentUser = serializePublicUser(user);
  return next();
}
