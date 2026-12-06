import jwt from "jsonwebtoken";

export const SESSION_LIFETIME_SECONDS = 604800;
const issuer = "doin-api";
const audience = "doin-web";
const algorithm = "HS256";
// Allow servers to differ by 30 seconds at issuance. Expiration has no grace period.
const issuanceToleranceSeconds = 30;
const sessionIdPattern = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;

function validateClaims({ sub, jti, iss, aud, iat, exp }) {
  if (
    typeof sub !== "string" || !sub.trim() ||
    typeof jti !== "string" || !sessionIdPattern.test(jti) ||
    iss !== issuer || aud !== audience ||
    !Number.isSafeInteger(iat) || iat <= 0 ||
    !Number.isSafeInteger(exp) || exp - iat !== SESSION_LIFETIME_SECONDS
  ) {
    throw new jwt.JsonWebTokenError("Invalid session token claims.");
  }
}

export function signSessionToken({ userId, sessionId, issuedAt }, secret) {
  const claims = {
    sub: userId,
    jti: sessionId,
    iss: issuer,
    aud: audience,
    iat: issuedAt,
    exp: issuedAt + SESSION_LIFETIME_SECONDS,
  };
  validateClaims(claims);
  return jwt.sign(claims, secret, { algorithm });
}

export function verifySessionToken(token, secret) {
  // Validate all required claims before classifying a signed token as expired.
  let claims;
  try {
    claims = jwt.verify(token, secret, { algorithms: [algorithm], ignoreExpiration: true });
  } catch (error) {
    // The library can throw native errors for malformed JSON or a null payload.
    if (error instanceof SyntaxError || error instanceof TypeError) {
      throw new jwt.JsonWebTokenError("Invalid session token.");
    }
    throw error;
  }
  validateClaims(claims);
  const now = Math.floor(Date.now() / 1000);
  if (claims.iat > now + issuanceToleranceSeconds) {
    throw new jwt.JsonWebTokenError("Invalid session token issuance time.");
  }
  if (claims.exp <= now) {
    throw new jwt.TokenExpiredError("Session token expired.", new Date(claims.exp * 1000));
  }
  return claims;
}
