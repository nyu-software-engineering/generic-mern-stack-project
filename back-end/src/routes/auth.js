import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router } from "express";
import User from "../models/User.js";
import { serializePublicUser } from "../shared/serializers.js";
import { clearSessionCookie, issueSession, revokeSession } from "../shared/sessions.js";
import { isValidEmail, isValidRegistrationPassword, normalizeEmail } from "../shared/validation.js";

const router = Router();
const derivePasswordHash = promisify(scrypt);
const hashLength = 64;

function invalidInput(res, message) {
  return res.status(400).json({ error: { code: "VALIDATION_ERROR", message } });
}

function requireJson(req, res, next) {
  if (req.is("application/json")) return next();
  return res.status(415).json({
    error: { code: "UNSUPPORTED_MEDIA_TYPE", message: "The request body must use application/json." },
  });
}

router.post("/register", requireJson, async (req, res) => {
  const { name, email, password } = req.body ?? {};
  const trimmedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = normalizeEmail(email);

  if (trimmedName.length < 2) return invalidInput(res, "Please enter your full name.");
  if (!isValidEmail(normalizedEmail)) return invalidInput(res, "Please enter a valid email address.");
  if (!isValidRegistrationPassword(password)) {
    return invalidInput(
      res,
      "Password must have at least 8 characters, one uppercase letter, one number, and one special character.",
    );
  }

  const salt = randomBytes(16).toString("hex");
  const hash = await derivePasswordHash(password, salt, hashLength);

  let user;
  try {
    user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      credentials: { salt, hash: hash.toString("hex") },
    });
  } catch (error) {
    if (error.code !== 11000 || error.keyPattern?.email !== 1) throw error;
    return res.status(409).json({
      error: { code: "DUPLICATE_EMAIL", message: "An account already uses this email address." },
    });
  }

  await issueSession(req, res, user.id);
  return res.status(201).json(serializePublicUser(user));
});

router.post("/login", requireJson, async (req, res) => {
  const { email, password } = req.body ?? {};
  const normalizedEmail = normalizeEmail(email);

  if (!isValidEmail(normalizedEmail)) return invalidInput(res, "Please enter a valid email address.");
  if (typeof password !== "string" || password.length === 0) {
    return invalidInput(res, "Please enter your password.");
  }

  const user = await User.findOne({ email: normalizedEmail }).select("+credentials");
  const { salt, hash: encodedHash } = user?.credentials ?? {};
  const hasCredentials = typeof salt === "string" && /^[\da-f]{32}$/i.test(salt)
    && typeof encodedHash === "string" && /^[\da-f]{128}$/i.test(encodedHash);
  // Keep the same password work when credentials are absent or malformed.
  const hash = await derivePasswordHash(password, hasCredentials ? salt : "doin-mock-login", hashLength);
  const storedHash = hasCredentials ? Buffer.from(encodedHash, "hex") : Buffer.alloc(hashLength);
  if (!timingSafeEqual(hash, storedHash) || !hasCredentials) {
    return res.status(401).json({
      error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect." },
    });
  }

  await issueSession(req, res, user.id);
  return res.json(serializePublicUser(user));
});

router.post("/logout", async (req, res) => {
  await revokeSession(req);
  clearSessionCookie(req, res);
  return res.status(204).end();
});

export default router;
