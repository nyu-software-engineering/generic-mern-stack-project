/*
 * /api/users/me: the logged-in user's account and settings. req.user is the logged-in user.
 * Owners: Kumneger (#36) for the account, Estifanos (#75) for notification settings
 */
import { Router } from 'express'
import { body } from 'express-validator'
import { db } from '../data/store.js'
import { httpError } from '../middleware/errors.js'
import { validate } from '../middleware/validate.js'
import { Application, Event, PasswordReset, User } from '../models/index.js'
import { findUserByEmail, hashPassword, passwordMatches } from '../utils/auth.js'
import { isValidEmail, MIN_PASSWORD_LENGTH } from '../utils/validation.js'
import { getDueReminders } from '../utils/reminders.js'

const router = Router()

/**
 * GET /api/users/me  (#36, front-end: getCurrentUser)
 * 200 -> the user (the User model never includes the password hash)
 */
router.get('/me', (req, res) => {
  res.json(req.user)
})

/**
 * PATCH /api/users/me  (#37, front-end: updateCurrentUser)
 * Body: any of { fullName, email, avatarUrl }
 * 200 -> the updated user. 400 invalid input, 409 email already used by another account.
 */
router.patch(
  '/me',
  // Check every field that was sent before changing anything, so a bad field doesn't leave half an update.
  validate(
    body('fullName', 'Full name is required').optional().isString().bail().trim().notEmpty(),
    body('email', 'Enter a valid email address').optional().isString().bail().trim().custom(isValidEmail),
    body('avatarUrl', 'Choose a valid photo').optional().isString(),
  ),
  async (req, res) => {
    const { fullName, email, avatarUrl } = req.body
    if (email !== undefined) {
      const owner = await findUserByEmail(email)
      if (owner && owner.id !== req.user.id) throw httpError(409, 'Another account already uses this email')
    }

    if (fullName !== undefined) req.user.fullName = fullName
    if (email !== undefined) req.user.email = email
    if (avatarUrl !== undefined) req.user.avatarUrl = avatarUrl
    await req.user.save()
    res.json(req.user)
  },
)

/**
 * PATCH /api/users/me/password  (#37, front-end: changePassword)
 * Body: { currentPassword, newPassword }
 * 200 -> { ok: true }. 400 current password is wrong or the new one is too short.
 */
router.patch(
  '/me/password',
  validate(
    body('currentPassword', 'Current password is incorrect').isString(),
    body('newPassword', `Use at least ${MIN_PASSWORD_LENGTH} characters for your new password`)
      .isString()
      .bail()
      .isLength({ min: MIN_PASSWORD_LENGTH }),
  ),
  async (req, res) => {
    const { currentPassword, newPassword } = req.body
    if (!(await passwordMatches(currentPassword, req.user.passwordHash))) {
      throw httpError(400, 'Current password is incorrect')
    }

    req.user.passwordHash = await hashPassword(newPassword)
    await req.user.save()
    res.json({ ok: true })
  },
)

/**
 * DELETE /api/users/me  (#38, front-end: deleteAccount)
 * Removes the account and everything that belongs to it, and logs the user out: with the user
 * gone, their token stops working.
 * 200 -> { ok: true }
 */
router.delete('/me', async (req, res) => {
  const user = req.user.id
  await Promise.all([
    User.deleteOne({ _id: user }),
    Application.deleteMany({ user }), // their interview rounds and offers are inside the applications
    Event.deleteMany({ user }),
    PasswordReset.deleteMany({ user }),
  ])
  res.json({ ok: true })
})

/**
 * GET /api/users/me/notification-settings  (#75, front-end: getNotificationSettings)
 * 200 -> { deadlineReminders, interviewReminders, followUpReminders, defaultReminder }
 */
router.get('/me/notification-settings', (req, res) => {
  res.json(req.user.notificationSettings ?? {})
})

/**
 * PATCH /api/users/me/notification-settings  (#75, front-end: updateNotificationSettings)
 * Body: any of the settings above
 * 200 -> all the settings after the change
 */
// The on/off switches on the Notification Settings page
const REMINDER_SWITCHES = ['deadlineReminders', 'interviewReminders', 'followUpReminders']

router.patch(
  '/me/notification-settings',
  // Check the settings before anything is saved (400 with the message if one is wrong)
  validate(
    body(REMINDER_SWITCHES)
      .optional()
      .custom((value) => typeof value === 'boolean')
      .withMessage('Reminder switches must be true or false'),
    body('defaultReminder')
      .optional()
      .isIn(['1-hour', '2-hours', '1-day', '2-days', '1-week'])
      .withMessage('Choose when to be reminded'),
  ),
  async (req, res) => {
    const changes = req.body ?? {}

    // Only the fields that were sent change; the rest are kept
    if (!req.user.notificationSettings) req.user.notificationSettings = {}
    const settings = req.user.notificationSettings
    for (const field of REMINDER_SWITCHES) {
      if (changes[field] !== undefined) settings[field] = changes[field]
    }
    if (changes.defaultReminder !== undefined) settings.defaultReminder = changes.defaultReminder

    await req.user.save() // req.user is the user from the database (see middleware/requireAuth.js)
    res.json(settings)
  },
)
/**
 * GET /api/users/me/reminders  (#75, #100)
 * The logged-in user's reminders that are due right now, soonest first (see utils/reminders.js).
 * Uses their notification settings, so switched-off reminder types are left out.
 * 200 -> [{ kind, id, applicationId, title, at, remindAt }]
 */
router.get('/me/reminders', async (req, res) => {
  // This user's events and applications from the database
  const [events, applications] = await Promise.all([
    Event.find({ user: req.user.id }),
    Application.find({ user: req.user.id }),
  ])
  res.json(getDueReminders({ events, applications, settings: req.user.notificationSettings }))
})

export default router
