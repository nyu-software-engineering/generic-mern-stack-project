/*
 * /api/events: deadlines, interviews and follow-ups shown on the Upcoming screen.
 * Owner: Ryan (#74, #76)
 *
 * The data is in MongoDB; models/Event.js lists every field.
 */
import { Router } from 'express'
import { body } from 'express-validator'
import { Application, Event } from '../models/index.js'
import { httpError } from '../middleware/errors.js'
import { validate } from '../middleware/validate.js'

const router = Router()

const EDITABLE_FIELDS = ['applicationId', 'roundId', 'type', 'title', 'date', 'time', 'notes', 'reminder']

// The choices the Add and Edit Event forms offer (EVENT_TYPES and REMINDER_OPTIONS in front-end/src/constants)
const EVENT_TYPES = ['deadline', 'interview', 'follow-up', 'other']
const REMINDER_OPTIONS = ['1-hour', '2-hours', '1-day', '2-days', '1-week']

// Title and date. In POST they're required; in PATCH they can be left out, but not changed to empty.
function titleAndDateRules({ required }) {
  const title = body('title', 'Title is required')
  const date = body('date', 'Date is required')
  return [
    (required ? title : title.optional()).isString().trim().notEmpty(),
    (required ? date : date.optional())
      .isString()
      .trim()
      .notEmpty()
      .bail() // only check the format once we know a date was sent
      .isDate({ format: 'YYYY-MM-DD', strictMode: true }) // a real day, so "2026-02-30" is refused
      .withMessage('Enter a valid date'),
  ]
}

// Checks for the optional fields of the Add and Edit Event forms.
// If a rule fails, the route answers 400 with its message and nothing is saved.
const OPTIONAL_FIELD_RULES = [
  body('type', 'Choose deadline, interview, follow-up or other').optional().isIn(EVENT_TYPES),
  body('time', 'Enter a valid time').optional({ values: 'falsy' }).matches(/^([01]\d|2[0-3]):[0-5]\d$/), // "HH:mm"
  body('notes', 'Notes must be text').optional().isString(),
  // null when the event isn't linked to an application or interview round
  body(['applicationId', 'roundId'], 'Application and round ids must be text').optional({ values: 'null' }).isString(),
  // Reminder: { enabled, before }
  body('reminder', 'Reminder must be { enabled, before }').optional().isObject(),
  body('reminder.enabled', 'Reminder on/off must be true or false').optional().isBoolean({ strict: true }),
  body('reminder.before', 'Choose a valid reminder time').optional().isIn(REMINDER_OPTIONS),
]

/** The values the reminder email depends on, to notice when one of them changes */
function reminderTiming(event) {
  return JSON.stringify([event.date, event.time, event.reminder?.enabled, event.reminder?.before])
}

/** The logged-in user's event with this id, or a 404 error when there isn't one */
async function findEvent(req) {
  const event = await Event.findOne({ _id: req.params.id, user: req.user.id })
  if (!event) throw httpError(404, 'Event not found')
  return event
}

/**
 * The interview round an interview event belongs to, as { application, round }, or null.
 * Matches by roundId, or by the same name and date for events made without a roundId
 * (same as findInterviewRoundForEvent in the front-end mockApi.js).
 */
async function findRoundForEvent(event) {
  if (event.type !== 'interview' || !event.applicationId) return null
  const application = await Application.findOne({ _id: event.applicationId, user: event.user })
  if (!application) return null

  const round =
    application.interviewRounds.find((item) => event.roundId && item.id === event.roundId) ||
    application.interviewRounds.find((item) => item.name === event.title && item.date === event.date)
  return round ? { application, round } : null
}

/**
 * GET /api/events  (#76, front-end: getEvents)
 * Query: ?applicationId=app-1 for only one application's events
 * 200 -> array of events, soonest first (sort by date, then time)
 */
router.get('/', async (req, res) => {
  // ?applicationId=app-1 keeps only that application's events
  const { applicationId } = req.query
  const filter = { user: req.user.id }
  if (applicationId) filter.applicationId = applicationId

  //soonest first.
  const events = await Event.find(filter).sort({ date: 1, time: 1 })
  res.json(events)
})

/**
 * GET /api/events/:id  (#74, front-end: getEvent)
 * 200 -> the event. 404 not found.
 */
router.get('/:id', async (req, res) => {
  res.json(await findEvent(req))
})

/**
 * POST /api/events  (#74, front-end: createEvent)
 * Body: { applicationId, roundId, type, title, date, time, notes, reminder }
 * 201 -> the new event. 400 a field fails its check (e.g. title missing, bad date or reminder time).
 */
router.post('/', validate(...titleAndDateRules({ required: true }), ...OPTIONAL_FIELD_RULES), async (req, res) => {
  const fields = req.body // already checked, and title and date trimmed, by the rules above

  // The new event, with a default for every field that was left out (same defaults as createEvent in mockApi.js)
  const event = await Event.create({
    user: req.user.id,
    applicationId: fields.applicationId || null,
    roundId: fields.roundId || null, // set when InterviewRound.jsx creates the event for an interview round
    type: fields.type || 'deadline',
    title: fields.title,
    date: fields.date,
    time: fields.time || '',
    notes: fields.notes || '',
    reminder: fields.reminder || { enabled: false, before: '1-day' },
  })

  res.status(201).json(event)
})

/**
 * PATCH /api/events/:id  (#74, front-end: updateEvent)
 * Body: any of { applicationId, type, title, date, time, notes, reminder }
 * 200 -> the updated event. 404 not found. 400 a field fails its check (same checks as create).
 */
router.patch('/:id', validate(...titleAndDateRules({ required: false }), ...OPTIONAL_FIELD_RULES), async (req, res) => {
  const event = await findEvent(req)
  const changes = req.body // already checked by the rules above
  const timingBefore = reminderTiming(event)

  // Only copy the fields the Edit form can change, so the id (or anything else) can't be changed by accident
  for (const field of EDITABLE_FIELDS) {
    if (changes[field] !== undefined) event[field] = changes[field]
  }

  // A new date, time or reminder gets its own reminder email (jobs/reminderJob.js), like the offer route
  if (reminderTiming(event) !== timingBefore) event.reminderSentAt = undefined

  await event.save()
  res.json(event)
})

/**
 * DELETE /api/events/:id  (#74, front-end: deleteEvent)
 * Also removes the matching interview round, like the front-end mockApi.js does.
 * 200 -> { ok: true }. 404 not found.
 */
router.delete('/:id', async (req, res) => {
  const event = await findEvent(req)

  // An interview event belongs to an interview round on its application, so delete that round too
  const linked = await findRoundForEvent(event)
  if (linked) {
    linked.round.deleteOne()
    await linked.application.save()
  }

  await event.deleteOne()
  res.json({ ok: true })
})

export default router
