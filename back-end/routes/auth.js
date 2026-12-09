/*
 * /api/auth: sign up, log in, log out and password reset. Public: no login needed.
 * Owner: Kumneger (#6, #11, #58)
 */
import { randomBytes } from 'node:crypto'
import { Router } from 'express'
import { body } from 'express-validator'
import { httpError } from '../middleware/errors.js'
import { getTokenFromRequest } from '../middleware/requireAuth.js'
import { validate } from '../middleware/validate.js'
import { sendEmail } from '../utils/email.js'
import { PasswordReset, User } from '../models/index.js'
import { createToken, findUserByEmail, hashPassword, logOutToken, normalizeEmail, passwordMatches } from '../utils/auth.js'
import { isValidEmail, MIN_PASSWORD_LENGTH } from '../utils/validation.js'

const router = Router()

const RESET_LINK_LIFETIME_MS = 60 * 60 * 1000 // reset links work for 1 hour
const DUPLICATE_KEY = 11000 // MongoDB's error code when a unique field (here: email) is already taken

// Input rules shared by several routes. isString() first, so nobody can send an object such as
// { "$ne": null } where text belongs and change what a database query matches.
const validEmail = (field = 'email') =>
  body(field, 'Enter a valid email address').isString().bail().trim().custom(isValidEmail)
const validPassword = (field, message = `Use at least ${MIN_PASSWORD_LENGTH} characters for your password`) =>
  body(field, message).isString().bail().isLength({ min: MIN_PASSWORD_LENGTH })

/**
 * POST /api/auth/signup  (#8, #9, #10, front-end: signUp)
 * Body: { fullName, email, password }
 * 201 -> { user, token }: the new user (never the password) and a login token, so they're logged in right away.
 * 400 invalid input, 409 email already used.
 */
router.post(
  '/signup',
  // #9: check the input before creating anything
  validate(
    body('fullName', 'Full name is required').isString().bail().trim().notEmpty(),
    validEmail(),
    validPassword('password'),
  ),
  async (req, res) => {
    const { fullName, email, password } = req.body

    // #8: save the account with a hashed password, never the password itself
    let user
    try {
      user = await User.create({
        fullName,
        email,
        passwordHash: await hashPassword(password),
        avatarUrl: `https://picsum.photos/seed/${encodeURIComponent(normalizeEmail(email))}/200/200`,
      })
    } catch (error) {
      // The email is unique in the model, so MongoDB refuses a second account with it
      if (error.code === DUPLICATE_KEY) throw httpError(409, 'An account with this email already exists')
      throw error
    }

    // #10: the new account is logged in straight away
    res.status(201).json({ user, token: createToken(user) }) // the User model leaves out passwordHash
  },
)

/**
 * POST /api/auth/login  (#13, front-end: logIn)
 * Body: { email, password }
 * 200 -> { user, token }. 400 missing email or password, 401 wrong email or password.
 */
router.post(
  '/login',
  validate(
    body('email', 'Enter your email and password').isString().bail().trim().notEmpty(),
    body('password', 'Enter your email and password').isString().bail().notEmpty(),
  ),
  async (req, res) => {
    const { email, password } = req.body
    const user = await findUserByEmail(email)
    // Same message whether the email or the password is wrong, so nobody can find out which emails have accounts.
    if (!user || !(await passwordMatches(password, user.passwordHash))) {
      throw httpError(401, 'Incorrect email or password')
    }

    res.json({ user, token: createToken(user) })
  },
)

/**
 * POST /api/auth/logout  (#14, front-end: logOut)
 * Send the login token in the Authorization header, like a private route.
 * 200 -> { ok: true }. That token stops working, even if someone copied it.
 */
router.post('/logout', async (req, res) => {
  await logOutToken(getTokenFromRequest(req))
  res.json({ ok: true })
})

/** The email with the reset link (#61). Sent with utils/email.js, which only pretends to send when the team Gmail isn't set up in .env. */
export function sendResetEmail(user, resetUrl) {
  return sendEmail({
    to: user.email,
    subject: 'Reset your ApplyTrack password',
    text: [
      `Hi ${user.fullName},`,
      '',
      'Someone asked to reset the password for your ApplyTrack account. To choose a new password, open this link:',
      resetUrl,
      '',
      'The link works once, for 1 hour. If you did not ask for this, you can ignore this email; your password stays the same.',
    ].join('\n'),
  })
}

/**
 * POST /api/auth/forgot-password  (#61, front-end: requestPasswordReset)
 * Body: { email }
 * Creates a one-time reset link that works for RESET_LINK_LIFETIME_MS and emails it to the account.
 * Outside production the link is also printed in the server's terminal and included in the response
 * as `resetUrl`, so the "Open reset link (demo)" button works without checking an inbox.
 * 200 -> { ok: true } whether or not the email has an account (don't reveal which emails exist).
 */
router.post('/forgot-password', validate(validEmail()), async (req, res) => {
  const user = await findUserByEmail(req.body.email)
  if (!user) return res.json({ ok: true })

  // A new link replaces any older one for the same account.
  const token = randomBytes(32).toString('hex')
  await PasswordReset.deleteMany({ user: user.id })
  await PasswordReset.create({ token, user: user.id, expiresAt: new Date(Date.now() + RESET_LINK_LIFETIME_MS) })

  const resetUrl = `${process.env.FRONT_END_URL || 'http://localhost:5173'}/reset-password?token=${token}`
  try {
    await sendResetEmail(user, resetUrl)
  } catch (error) {
    // Still respond ok: an error here would tell anyone that this email has an account.
    console.error(`Couldn't email the password reset link to ${user.email}: ${error.message}`)
  }
  if (!['test', 'production'].includes(process.env.NODE_ENV)) console.log(`Password reset link for ${user.email}: ${resetUrl}`)

  res.json(process.env.NODE_ENV === 'production' ? { ok: true } : { ok: true, resetUrl })
})

/**
 * POST /api/auth/reset-password  (#61, front-end: resetPassword)
 * Body: { token, newPassword }  (token comes from the reset link)
 * 200 -> { ok: true }. 400 the reset link is invalid or expired, or the password is too short.
 */
const INVALID_RESET_LINK = 'This reset link is invalid or has expired. Request a new one from the Forgot Password page.'

router.post(
  '/reset-password',
  validate(body('token', INVALID_RESET_LINK).isString().bail().notEmpty(), validPassword('newPassword')),
  async (req, res) => {
    const { token, newPassword } = req.body
    // MongoDB deletes expired links by itself, but only about once a minute, so check the time too.
    const reset = await PasswordReset.findOne({ token, expiresAt: { $gt: new Date() } })
    const user = reset && (await User.findById(reset.user))
    if (!user) throw httpError(400, INVALID_RESET_LINK)

    user.passwordHash = await hashPassword(newPassword)
    await user.save()
    await reset.deleteOne() // each link works only once
    res.json({ ok: true })
  },
)

export default router
