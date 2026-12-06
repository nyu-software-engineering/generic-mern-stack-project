/*
 * /api/applications: job and internship applications, offers and interview rounds.
 * Owners: Bertin (#1, #17, #43, #46, #49, #54), Estifanos (#16, #18, #39, #63, #67), Ryan (#15)
 *
 * The data is in MongoDB; models/Application.js lists every field.
 * Order matters: Express uses the first route that matches, so /duplicate must stay above /:id.
 */
import { Router } from 'express'
import { todayString } from '../utils/ids.js'
import { Application, Event } from '../models/index.js'
import { body } from 'express-validator'
import { validate } from '../middleware/validate.js'
import { JOB_TYPE_LABELS, STATUS_LABELS } from '../utils/labels.js'
import { httpError } from '../middleware/errors.js'
const router = Router()

/** True when a required text field is missing or only spaces */
function isBlank(value) {
  return typeof value !== 'string' || value.trim() === ''
}

// The fields the Edit Application form can change (the resume is handled on its own, with resumeDetails)
const EDITABLE_FIELDS = [
  'company',
  'position',
  'location',
  'jobType',
  'status',
  'dateApplied',
  'jobPostingUrl',
  'recruiters',
  'notes',
]

// Checks for the optional fields of the Add and Edit forms (#1, #43, #49, #54).
// If a rule fails, the route answers 400 with its message and nothing is saved.
const OPTIONAL_FIELD_RULES = [
  body('status', 'Choose a valid status').optional().isIn(Object.keys(STATUS_LABELS)),
  body('jobType', 'Choose a valid job type').optional({ values: 'falsy' }).isIn(Object.keys(JOB_TYPE_LABELS)),
  body('dateApplied', 'Enter a valid date applied').optional({ values: 'falsy' }).isISO8601(),
  body('jobPostingUrl', 'Enter a valid job posting link').optional({ values: 'falsy' }).isURL(),
  body(['location', 'notes'], 'Location and notes must be text').optional().isString(),
  // Recruiter contacts (#49): a list of { name, email, phone }
  body('recruiters', 'Recruiters must be a list').optional().isArray(),
  body(['recruiters.*.name', 'recruiters.*.phone'], 'Recruiter name and phone must be text').optional().isString(),
  body('recruiters.*.email', 'Enter a valid recruiter email').optional({ values: 'falsy' }).isEmail(),
  // Resume used (#54): the details from POST /api/resumes, { fileName, url, uploadedAt }, or null
  body('resume', 'Resume must be the uploaded file details').optional({ values: 'null' }).isObject(),
  body('resume.fileName', 'Resume must have a file name')
    .if(body('resume').exists({ values: 'null' })) // only when a resume was sent
    .isString()
    .notEmpty(),
  body('resume.url', 'Resume link must be text').optional().isString(),
  body('resume.uploadedAt', 'Resume upload date must be a date').optional({ values: 'falsy' }).isISO8601(),
]

/** Keeps only the resume details we expect, { fileName, url, uploadedAt }, or null when there's no resume */
function resumeDetails(resume) {
  if (!resume) return null
  return { fileName: resume.fileName, url: resume.url || '', uploadedAt: resume.uploadedAt || todayString() }
}

/** Makes text easy to compare: no extra spaces and all lower case ("  Stripe  Inc " -> "stripe inc") */
function normalize(text) {
  return text.trim().replace(/\s+/g, ' ').toLowerCase()
}

/**
 * GET /api/applications  (Estifanos #63 and #18, front-end: getApplications, getArchivedApplications)
 * Query: ?status=interview to filter by status; ?archived=true for only archived ones (default: only active)
 * 200 -> array of applications
 */
router.get('/', async (req, res) => {
  // Only this user's applications; ?archived=true returns archived ones, otherwise only current ones
  const filter = { user: req.user.id, archived: req.query.archived === 'true' }

  // ?status=interview keeps only applications with that status
  if (req.query.status) filter.status = String(req.query.status)

  res.json(await Application.find(filter))
})

/**
 * GET /api/applications/duplicate?company=Stripe&position=Intern  (Bertin #17, front-end: findDuplicateApplication)
 * 200 -> the matching application, or null
 */
router.get('/duplicate', async (req, res) => {
  const { company, position } = req.query
  if (isBlank(company)) throw httpError(400, 'Company is required')
  if (isBlank(position)) throw httpError(400, 'Position is required')

  // Only look through this user's applications, comparing without upper/lower case or extra spaces
  const applications = await Application.find({ user: req.user.id })
  const match = applications.find(
    (application) =>
      normalize(application.company) === normalize(company) && normalize(application.position) === normalize(position),
  )
  res.json(match ?? null)
})

/**
 * GET /api/applications/:id  (Estifanos #39 and #67, front-end: getApplication)
 * 200 -> the application. 404 not found.
 */
router.get('/:id', async (req, res) => {
  // Find this user's application with the id from the URL, e.g. /api/applications/app-1
  const application = await Application.findOne({ _id: req.params.id, user: req.user.id })
  if (!application) throw httpError(404, 'Application not found')
  res.json(application)
})

/**
 * POST /api/applications  (owner: Bertin #1, #49 recruiters, #54 resume, front-end: createApplication)
 * Body: { company, position, dateApplied, status, location, jobType, jobPostingUrl, recruiters, resume, notes }
 * Saves it in MongoDB for the logged-in user, with defaults for the fields left out.
 * 201 -> the new application. 400 a field fails its check (e.g. company missing, bad link or email).
 */
router.post(
  '/',
  validate(
    // Company and position are required; every other field is optional
    body('company', 'Company is required').isString().trim().notEmpty(),
    body('position', 'Position is required').isString().trim().notEmpty(),
    ...OPTIONAL_FIELD_RULES,
  ),
  async (req, res) => {
    const fields = req.body // already checked, and company and position trimmed, by the rules above
    const company = fields.company
    const status = fields.status || 'applied'

    // Save the new application for the logged-in user, with a default for every field that was left out
    const application = await Application.create({
      user: req.user.id,
      company,
      position: fields.position,
      location: fields.location || '',
      jobType: fields.jobType || 'internship',
      status,
      dateApplied: fields.dateApplied || todayString(),
      jobPostingUrl: fields.jobPostingUrl || '',
      logoUrl: `https://picsum.photos/seed/${encodeURIComponent(company.toLowerCase())}/96/96`,
      recruiters: fields.recruiters || [], // #49 recruiter contacts
      resume: resumeDetails(fields.resume), // #54 resume used
      notes: fields.notes || '',
      statusHistory: [{ status, date: todayString() }],
    })
    res.status(201).json(application)
  },
)

/**
 * PATCH /api/applications/:id  (Bertin #43, front-end: updateApplication)
 * Body: any fields to change. A new status also adds { status, date } to statusHistory.
  * 200 -> the updated application. 404 not found. 400 a field fails its check (same checks as create).
 */
router.patch(
  '/:id',
  validate(
    // Company and position can be left out, but if they're sent they can't be empty
    body('company', 'Company is required').optional().isString().trim().notEmpty(),
    body('position', 'Position is required').optional().isString().trim().notEmpty(),
    ...OPTIONAL_FIELD_RULES,
  ),
  async (req, res) => {
    // Find this user's application (someone else's gets the same 404 as a missing one)
    const application = await Application.findOne({ _id: req.params.id, user: req.user.id })
    if (!application) throw httpError(404, 'Application not found')
    const changes = req.body // already checked by the rules above

    // A new status is also added to the status history, with today's date
    if (changes.status && changes.status !== application.status) {
      application.statusHistory.push({ status: changes.status, date: todayString() })
    }

    // Only copy the fields the Edit form can change. The id, status history, archive, offer and
    // interview rounds can't be changed here (archive, offer and rounds have their own routes).
    for (const field of EDITABLE_FIELDS) {
      if (changes[field] !== undefined) application[field] = changes[field]
    }
    // #54: a new resume, or null when it was removed
    if (changes.resume !== undefined) application.resume = resumeDetails(changes.resume)

    await application.save() // write the changes to the database
    res.json(application)
  },
)

/**
 * DELETE /api/applications/:id  (Bertin #46, front-end: deleteApplication)
 * Also deletes the application's events.
 * 200 -> { ok: true }. 404 not found.
 */
router.delete('/:id', async (req, res) => {
  // Delete this user's application. deletedCount is 0 when there's no such application,
  // or it belongs to someone else, so they get the same 404 either way.
  const result = await Application.deleteOne({ _id: req.params.id, user: req.user.id })
  if (result.deletedCount === 0) throw httpError(404, 'Application not found')

  // Also delete its events, so the calendar doesn't show events for an application that's gone
  await Event.deleteMany({ applicationId: req.params.id, user: req.user.id })
  res.json({ ok: true })
})

/**
 * POST /api/applications/:id/archive and /unarchive  (Estifanos #18, front-end: archiveApplication, unarchiveApplication)
 * 200 -> the updated application. 404 not found.
 */
// Set archived to true or false on one application, then send it back
async function setArchived(req, res, archived) {
  const application = await Application.findOne({ _id: req.params.id, user: req.user.id })
  if (!application) throw httpError(404, 'Application not found')
  application.archived = archived
  await application.save() // write the change to the database
  res.json(application)
}

router.post('/:id/archive', (req, res) => setArchived(req, res, true))
router.post('/:id/unarchive', (req, res) => setArchived(req, res, false))

/**
 * PUT /api/applications/:id/offer  (Estifanos #16, front-end: saveOffer)
 * Body: any of { baseSalary, signingBonus, startDate, location, respondBy, remindBefore, decision }
 * 200 -> the updated application. 404 not found.
 */
router.put(
  '/:id/offer',
  // Check the offer fields before anything is saved (400 with the message if one is wrong)
  validate(
    body(['baseSalary', 'signingBonus', 'location', 'notes']).optional().isString().withMessage('Offer details must be text'),
    body(['startDate', 'respondBy']).optional({ values: 'falsy' }).isISO8601().withMessage('Enter a valid date'),
    body('remindBefore').optional().isIn(['1-hour', '2-hours', '1-day', '2-days', '1-week']).withMessage('Choose a valid reminder time'),
    body('decision').optional().isIn(['pending', 'accepted', 'declined']).withMessage('Choose pending, accepted or declined'),
  ),
  async (req, res) => {
    const application = await Application.findOne({ _id: req.params.id, user: req.user.id })
    if (!application) throw httpError(404, 'Application not found')

    // Keep only the offer fields we expect, so nothing else gets saved by accident
    const OFFER_FIELDS = ['baseSalary', 'signingBonus', 'startDate', 'location', 'respondBy', 'remindBefore', 'decision', 'notes']
    const changes = {}
    for (const field of OFFER_FIELDS) {
      if (field in (req.body ?? {})) changes[field] = req.body[field]
    }

    // Merge into the existing offer (or start a new one), then save it
    const before = application.offer?.toObject() ?? {}
    application.offer = { ...before, ...changes }

    // A different respond-by date or reminder time gets its own reminder email (jobs/reminderJob.js)
    if (application.offer.respondBy !== before.respondBy || application.offer.remindBefore !== before.remindBefore) {
      application.offer.reminderSentAt = undefined
    }
    await application.save()
    res.json(application)
  },
)

/* ===================== Interview rounds (Bertin #15) ===================== */
// Rounds are a list inside the application (application.interviewRounds), not their own collection.

// The round types the Interview Round screen offers
const ROUND_TYPES = ['phone', 'technical', 'behavioral', 'final', 'other']

// The fields a round has, besides its id
const ROUND_FIELDS = ['name', 'type', 'date', 'interviewer', 'notes']

// Checks for the optional round fields; if one fails, the route answers 400 with its message
const ROUND_OPTIONAL_RULES = [
  body('type', 'Choose a valid round type').optional({ values: 'falsy' }).isIn(ROUND_TYPES),
  body('date', 'Enter a valid round date').optional({ values: 'falsy' }).isISO8601(),
  body(['interviewer', 'notes'], 'Interviewer and notes must be text').optional().isString(),
]

/** This user's application with the id from the URL, or a 404 (also for someone else's) */
async function findOwnApplication(req) {
  const application = await Application.findOne({ _id: req.params.id, user: req.user.id })
  if (!application) throw httpError(404, 'Application not found')
  return application
}

/** Copies the round fields that were sent onto the round */
function copyRoundFields(round, fields) {
  for (const field of ROUND_FIELDS) {
    if (fields[field] !== undefined) round[field] = fields[field]
  }
}

/**
 * POST /api/applications/:id/rounds  (Bertin #15, front-end: addInterviewRound)
 * Body: { name, type, date, interviewer, notes }
 * 201 -> the new round (with its new id). 404 application not found. 400 a field fails its check.
 */
router.post(
  '/:id/rounds',
  validate(body('name', 'Round name is required').isString().trim().notEmpty(), ...ROUND_OPTIONAL_RULES),
  async (req, res) => {
    const application = await findOwnApplication(req)

    // Add the round to the end of the list; the model gives it a new id like "round-1a2b3c4d"
    const round = {}
    copyRoundFields(round, req.body)
    application.interviewRounds.push(round)
    await application.save()

    res.status(201).json(application.interviewRounds.at(-1)) // the round as saved, with its id
  },
)

/**
 * PATCH /api/applications/:id/rounds/:roundId  (Bertin #15, front-end: updateInterviewRound)
 * Body: any of { name, type, date, interviewer, notes }
 * 200 -> the updated round. 404 application or round not found. 400 a field fails its check.
 */
router.patch(
  '/:id/rounds/:roundId',
  validate(body('name', 'Round name is required').optional().isString().trim().notEmpty(), ...ROUND_OPTIONAL_RULES),
  async (req, res) => {
    const application = await findOwnApplication(req)
    const round = application.interviewRounds.id(req.params.roundId) // finds the round in the list by its id
    if (!round) throw httpError(404, 'Interview round not found')

    copyRoundFields(round, req.body)
    await application.save() // the round is part of the application, so saving the application saves it
    res.json(round)
  },
)

/**
 * DELETE /api/applications/:id/rounds/:roundId  (Bertin #15, front-end: deleteInterviewRound)
 * Also deletes the round's interview event, like the front-end mockApi.js does.
 * 200 -> { ok: true }. 404 application or round not found.
 */
router.delete('/:id/rounds/:roundId', async (req, res) => {
  const application = await findOwnApplication(req)
  const round = application.interviewRounds.id(req.params.roundId)
  if (!round) throw httpError(404, 'Interview round not found')

  // Remember the round's details before removing it, to find its event below
  const { id: roundId, name, date } = round
  round.deleteOne() // takes the round out of the list
  await application.save()

  // Also delete its interview event, so the calendar doesn't show an interview that's gone. The event is
  // linked by roundId, or (for older events without one) by being an interview with the same name and date.
  await Event.deleteMany({
    user: req.user.id,
    applicationId: application.id,
    $or: [{ roundId }, { type: 'interview', title: name, date }],
  })
  res.json({ ok: true })
})

export default router
