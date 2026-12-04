/*
 * Helpers for accounts and logging in: password hashing, login tokens and finding users.
 */
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { LoggedOutToken, User } from '../models/index.js'

const HASH_ROUNDS = 10 // how much work bcrypt does per hash; 10 is the usual default
const TOKEN_LIFETIME = '7d' // how long you stay logged in

// The secret that signs login tokens. It must come from .env so nobody can make their own tokens.
function getTokenSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET is missing from .env')
  return 'development-only-secret' // fine on your own computer; never used once deployed
}

/** Scramble a password so it can be stored. The original can't be recovered from the hash. */
export function hashPassword(password) {
  return bcrypt.hash(password, HASH_ROUNDS)
}

/** True if `password` is the one that produced `hash`. */
export function passwordMatches(password, hash) {
  return bcrypt.compare(password, hash)
}

/** Emails are compared without caring about upper/lower case or spaces around them. */
export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase()
}

/** The user with this email, or null. The User model saves emails in lower case, so this ignores case. */
export function findUserByEmail(email) {
  return User.findOne({ email: normalizeEmail(email) })
}

/**
 * A login token: a signed note saying "this is user X", valid for TOKEN_LIFETIME.
 * The browser sends it back with every request (see middleware/requireAuth.js).
 */
export function createToken(user) {
  // jwtid makes every token different, so logging out one session can't end another.
  return jwt.sign({ userId: user.id }, getTokenSecret(), { expiresIn: TOKEN_LIFETIME, jwtid: crypto.randomUUID() })
}

/** The user id inside a token, or null if the token is fake, changed, expired or logged out. */
export async function readToken(token) {
  if (!token) return null
  let payload
  try {
    payload = jwt.verify(token, getTokenSecret())
  } catch {
    return null
  }
  if (await LoggedOutToken.exists({ token })) return null
  return payload.userId
}

/**
 * Stop a token from working (log out). It's kept in the database until it would have expired
 * anyway; then MongoDB deletes it by itself (see models/LoggedOutToken.js).
 */
export async function logOutToken(token) {
  if (!(await readToken(token))) return // missing, fake, expired or already logged out
  const { exp } = jwt.decode(token)
  await LoggedOutToken.create({ token, expiresAt: new Date(exp * 1000) })
}
