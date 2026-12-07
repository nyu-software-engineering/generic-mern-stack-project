/*
 * /api/events: deadlines, interviews and follow-ups shown on the Upcoming screen.
 * Owner: Ryan (#74, #76)
 *
 * The data is in MongoDB; models/Event.js lists every field.
 */
import { Router } from 'express'
import { Application, Event } from '../models/index.js'
import { httpError } from '../middleware/errors.js'
import { isBlank } from '../utils/validation.js'

const router = Router()

const EDITABLE_FIELDS = ['applicationId', 'roundId', 'type', 'title', 'date', 'time', 'notes', 'reminder']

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
 * 201 -> the new event. 400 title or date missing.
 */
router.post('/', async (req, res) => {
  const fields = req.body ?? {}
  // Title and date are required; every other field is optional
  if (isBlank(fields.title)) throw httpError(400, 'Title is required')
  if (isBlank(fields.date)) throw httpError(400, 'Date is required')

  // The new event, with a default for every field that was left out (same defaults as createEvent in mockApi.js)
  const event = await Event.create({
    user: req.user.id,
    applicationId: fields.applicationId || null,
    roundId: fields.roundId || null, // set when InterviewRound.jsx creates the event for an interview round
    type: fields.type || 'deadline',
    title: fields.title.trim(),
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
 * 200 -> the updated event. 404 not found. 400 title or date changed to empty.
 */
router.patch('/:id', async (req, res) => {
  const event = await findEvent(req)
  const changes = req.body ?? {}

  // Title and date can be left out, but they can't be changed to empty
  if (changes.title !== undefined && isBlank(changes.title)) throw httpError(400, 'Title is required')
  if (changes.date !== undefined && isBlank(changes.date)) throw httpError(400, 'Date is required')

  // Only copy the fields the Edit form can change, so the id (or anything else) can't be changed by accident
  for (const field of EDITABLE_FIELDS) {
    if (changes[field] !== undefined) event[field] = changes[field]
  }
  event.title = event.title.trim()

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
