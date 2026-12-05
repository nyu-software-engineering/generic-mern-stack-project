/*
 * Tests for the application routes in routes/applications.js.
 * Owner: Bertin (#1, #17, #43, #46, #49, #54)
 */
import { expect, use } from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import { db, todayString } from '../data/store.js'
import { Application, Event } from '../models/index.js'
import { authHeader, DEMO_USER_ID } from './helpers.js'

use(chaiHttp)

/** Signs up a second account and returns the header that logs requests in as it */
async function otherAccountHeader() {
  const res = await request
    .execute(app)
    .post('/api/auth/signup')
    .send({ fullName: 'Sam Lee', email: 'sam.lee@example.com', password: 'password123' })
  return { Authorization: `Bearer ${res.body.token}` }
}

describe('POST /api/applications', () => {
  // The basic case: sending a company and position creates an application with a new id
  it('creates the application and responds 201 with it', async () => {
    const res = await request.execute(app).post('/api/applications').set(authHeader()).send({ company: 'Acme', position: 'Intern' })
    expect(res).to.have.status(201)
    expect(res.body.id).to.match(/^app-/)
    expect(res.body.company).to.equal('Acme')
    expect(res.body.position).to.equal('Intern')
  })

  // The application is really saved in the database, under the logged-in account
  it('saves the new application in MongoDB for the logged-in user', async () => {
    const res = await request.execute(app).post('/api/applications').set(authHeader()).send({ company: 'Acme', position: 'Intern' })
    const saved = await Application.findById(res.body.id)
    expect(saved.company).to.equal('Acme')
    expect(saved.user).to.equal(DEMO_USER_ID)
  })

  // Only company and position are required, so every other field needs a sensible default
  it('fills in defaults for the fields that were left out', async () => {
    const res = await request.execute(app).post('/api/applications').set(authHeader()).send({ company: 'Acme', position: 'Intern' })
    expect(res.body.status).to.equal('applied')
    expect(res.body.jobType).to.equal('internship')
    expect(res.body.dateApplied).to.equal(todayString())
    expect(res.body.recruiters).to.deep.equal([])
    expect(res.body.resume).to.equal(null)
    expect(res.body.archived).to.equal(false)
    expect(res.body.statusHistory).to.deep.equal([{ status: 'applied', date: todayString() }])
  })

  // Recruiter contacts (#49) and the resume used (#54) are saved exactly as they were sent
  it('keeps the recruiter contacts and the resume (#49, #54)', async () => {
    const recruiters = [{ name: 'Sam Lee', email: 'sam@acme.example', phone: '555 0100' }]
    const resume = {
      fileName: 'resume.pdf',
      url: '/static/uploads/resumes/resume-1a2b3c4d.pdf', // what POST /api/resumes sends back
      uploadedAt: '2026-11-01',
    }
    const res = await request
      .execute(app)
      .post('/api/applications')
      .set(authHeader())
      .send({ company: 'Acme', position: 'Intern', recruiters, resume })
    expect(res.body.recruiters).to.deep.equal(recruiters)
    expect(res.body.resume).to.deep.equal(resume)
  })

  // Spaces typed by accident before or after the text shouldn't be saved
  it('removes extra spaces around the company and position', async () => {
    const res = await request.execute(app).post('/api/applications').set(authHeader()).send({ company: '  Acme ', position: ' Intern  ' })
    expect(res.body.company).to.equal('Acme')
    expect(res.body.position).to.equal('Intern')
  })

  // A missing required field is rejected with a clear message, and nothing is saved
  it('responds 400 when the company is missing', async () => {
    const count = await Application.countDocuments()
    const res = await request.execute(app).post('/api/applications').set(authHeader()).send({ position: 'Intern' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Company is required')
    expect(await Application.countDocuments()).to.equal(count) // nothing was saved
  })

  // Only spaces counts as empty, so it's rejected too
  it('responds 400 when the position is only spaces', async () => {
    const res = await request.execute(app).post('/api/applications').set(authHeader()).send({ company: 'Acme', position: '   ' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Position is required')
  })
})

describe('POST /api/applications checks the data with express-validator', () => {
  /** Sends a new application with company and position plus the given fields */
  function create(fields) {
    return request
      .execute(app)
      .post('/api/applications')
      .set(authHeader())
      .send({ company: 'Acme', position: 'Intern', ...fields })
  }

  // Each wrong value gets a 400 with a message the form can show, and nothing is saved
  it('responds 400 for a status, job type or date that is not allowed', async () => {
    const count = await Application.countDocuments()
    const status = await create({ status: 'hired' })
    const jobType = await create({ jobType: 'volunteer' })
    const date = await create({ dateApplied: 'last week' })
    expect(status.body.error).to.equal('Choose a valid status')
    expect(jobType.body.error).to.equal('Choose a valid job type')
    expect(date.body.error).to.equal('Enter a valid date applied')
    expect([status.status, jobType.status, date.status]).to.deep.equal([400, 400, 400])
    expect(await Application.countDocuments()).to.equal(count) // nothing was saved
  })

  // A link and recruiter emails are optional, but if they're typed they must look right (#49)
  it('responds 400 for a bad job posting link or recruiter email', async () => {
    const link = await create({ jobPostingUrl: 'not a link' })
    const email = await create({ recruiters: [{ name: 'Sam', email: 'sam-at-acme', phone: '' }] })
    expect(link.body.error).to.equal('Enter a valid job posting link')
    expect(email.body.error).to.equal('Enter a valid recruiter email')
  })

  // Empty optional fields are fine: the form sends '' for anything left blank
  it('accepts empty optional fields', async () => {
    const recruiters = [{ name: 'Sam', email: '', phone: '' }]
    const res = await create({ jobPostingUrl: '', dateApplied: '', recruiters })
    expect(res).to.have.status(201)
  })

  // The resume must be the details the upload route sent back (#54)
  it('responds 400 for a resume without a file name', async () => {
    const res = await create({ resume: { url: '/static/uploads/resumes/resume-1a2b3c4d.pdf' } })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Resume must have a file name')
  })

  // An object instead of text (like { "$gt": "" }) is refused, so it can't change a database query
  it('responds 400 when the company is not text', async () => {
    const res = await create({ company: { $gt: '' } })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Company is required')
  })

  // The server decides the id, owner, archive and history; the request can't set them
  it('ignores fields the form does not send, like id, user and archived', async () => {
    const res = await create({ id: 'app-hacked', user: 'someone-else', archived: true, statusHistory: [] })
    const saved = await Application.findById(res.body.id)
    expect(res.body.id).to.not.equal('app-hacked')
    expect(saved.user).to.equal(DEMO_USER_ID)
    expect(saved.archived).to.equal(false)
    expect(saved.statusHistory).to.have.length(1)
  })
})

describe('GET /api/applications/duplicate', () => {
  // Stripe's Software Engineering Intern application (app-1) is in the starting data
  it('returns the application with the same company and position', async () => {
    const res = await request
      .execute(app)
      .get('/api/applications/duplicate')
      .set(authHeader())
      .query({ company: 'Stripe', position: 'Software Engineering Intern' })
    expect(res).to.have.status(200)
    expect(res.body.id).to.equal('app-1')
  })

  // "stripe" and "  Stripe " are the same company, so they still count as a duplicate
  it('ignores upper/lower case and extra spaces', async () => {
    const res = await request
      .execute(app)
      .get('/api/applications/duplicate')
      .set(authHeader())
      .query({ company: '  stripe ', position: 'software  engineering   INTERN' })
    expect(res.body.id).to.equal('app-1')
  })

  // The check also looks at applications added since the server started, not only the starting data
  it('finds an application that was just created', async () => {
    await request
      .execute(app)
      .post('/api/applications')
      .set(authHeader())
      .send({ company: 'Acme', position: 'Intern' })
    const res = await request
      .execute(app)
      .get('/api/applications/duplicate')
      .set(authHeader())
      .query({ company: 'acme', position: 'intern' })
    expect(res.body.company).to.equal('Acme')
  })

  // Same company but a different position is not a duplicate, so the route returns null
  it('returns null when there is no match', async () => {
    const res = await request
      .execute(app)
      .get('/api/applications/duplicate')
      .set(authHeader())
      .query({ company: 'Stripe', position: 'Product Manager' })
    expect(res).to.have.status(200)
    expect(res.body).to.equal(null)
  })

  // The check needs both fields, so a request without one is rejected
  it('responds 400 when the company or position is missing', async () => {
    const noCompany = await request
      .execute(app)
      .get('/api/applications/duplicate')
      .set(authHeader())
      .query({ position: 'Intern' })
    expect(noCompany).to.have.status(400)
    expect(noCompany.body.error).to.equal('Company is required')

    const noPosition = await request
      .execute(app)
      .get('/api/applications/duplicate')
      .set(authHeader())
      .query({ company: 'Stripe' })
    expect(noPosition).to.have.status(400)
    expect(noPosition.body.error).to.equal('Position is required')
  })
})

describe('new applications belong to the logged-in account', () => {
  // A new application shows up in the dashboard list, which reads from MongoDB too
  it('appears in your list of applications', async () => {
    const created = await request
      .execute(app)
      .post('/api/applications')
      .set(authHeader())
      .send({ company: 'Acme', position: 'Intern' })
    const list = await request.execute(app).get('/api/applications').set(authHeader())
    expect(list.body.map((application) => application.id)).to.include(created.body.id)
  })

  // Someone else's new application is not in your list
  it("does not appear in another account's list", async () => {
    const other = await otherAccountHeader()
    await request.execute(app).post('/api/applications').set(other).send({ company: 'Acme', position: 'Intern' })
    const list = await request.execute(app).get('/api/applications').set(authHeader())
    expect(list.body.some((application) => application.company === 'Acme')).to.equal(false)
  })

  // The duplicate check only looks at your own applications (#17)
  it("does not count another account's application as a duplicate", async () => {
    const res = await request
      .execute(app)
      .get('/api/applications/duplicate')
      .set(await otherAccountHeader())
      .query({ company: 'Stripe', position: 'Software Engineering Intern' })
    expect(res).to.have.status(200)
    expect(res.body).to.equal(null)
  })
})

describe('PATCH /api/applications/:id', () => {
  // The Edit form sends the changed fields, and the response is the updated application
  it('updates the fields that were sent and responds with the application', async () => {
    const res = await request
      .execute(app)
      .patch('/api/applications/app-1')
      .set(authHeader())
      .send({ location: 'Remote', notes: 'Updated notes' })
    expect(res).to.have.status(200)
    expect(res.body.location).to.equal('Remote')
    expect(res.body.notes).to.equal('Updated notes')
    expect((await Application.findById('app-1')).location).to.equal('Remote') // really saved
  })

  // Fields that weren't sent stay the same
  it('keeps the fields that were not sent', async () => {
    const res = await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ notes: 'Hi' })
    expect(res.body.company).to.equal('Stripe')
    expect(res.body.position).to.equal('Software Engineering Intern')
  })

  // Changing the status adds it to the status history, so the timeline shows when it changed
  it('adds a new status to the status history', async () => {
    const before = (await Application.findById('app-1')).statusHistory.length
    const res = await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ status: 'offer' })
    expect(res.body.status).to.equal('offer')
    expect(res.body.statusHistory).to.have.length(before + 1)
    expect(res.body.statusHistory.at(-1)).to.deep.equal({ status: 'offer', date: todayString() })
  })

  // Saving the form without changing the status shouldn't add a duplicate history entry
  it('does not add to the status history when the status is the same', async () => {
    const application = await Application.findById('app-1')
    const before = application.statusHistory.length
    await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ status: application.status })
    expect((await Application.findById('app-1')).statusHistory).to.have.length(before)
  })

  // Editing an application that doesn't exist gives a clear 404
  it('responds 404 when the application does not exist', async () => {
    const res = await request.execute(app).patch('/api/applications/app-xyz').set(authHeader()).send({ notes: 'Hi' })
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Application not found')
  })

  // Company and position are required, so they can't be changed to empty, and nothing is saved
  it('responds 400 when the company is changed to empty', async () => {
    const res = await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ company: '  ' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Company is required')
    expect((await Application.findById('app-1')).company).to.equal('Stripe')
  })

  // The id and status history are managed by the server, so the request can't overwrite them
  it('does not let the request change the id or the status history', async () => {
    const res = await request
      .execute(app)
      .patch('/api/applications/app-1')
      .set(authHeader())
      .send({ id: 'hacked', statusHistory: [] })
    expect(res.body.id).to.equal('app-1')
    expect(res.body.statusHistory).to.not.be.empty
  })
})


describe('PATCH /api/applications/:id checks the data with express-validator', () => {
  /** Sends the given changes for app-1 (Stripe) */
  function edit(changes) {
    return request.execute(app).patch('/api/applications/app-1').set(authHeader()).send(changes)
  }

  // A wrong value gets a 400 with a message the form can show, and nothing is changed
  it('responds 400 for a status that is not allowed, and changes nothing', async () => {
    const res = await edit({ status: 'hired', notes: 'Changed' })
    const saved = await Application.findById('app-1')
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Choose a valid status')
    expect(saved.status).to.equal('interview')
    expect(saved.notes).to.not.equal('Changed')
  })

  // Recruiter emails and the job link must look right when they're typed (#49)
  it('responds 400 for a bad recruiter email or job posting link', async () => {
    const email = await edit({ recruiters: [{ name: 'Maya Chen', email: 'maya-at-stripe', phone: '' }] })
    const link = await edit({ jobPostingUrl: 'stripe jobs page' })
    expect(email.body.error).to.equal('Enter a valid recruiter email')
    expect(link.body.error).to.equal('Enter a valid job posting link')
  })

  // An object instead of text (like { "$gt": "" }) is refused
  it('responds 400 when the position is not text', async () => {
    const res = await edit({ position: { $gt: '' } })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Position is required')
  })
})

describe("another account can't edit your application", () => {
  // They get 404, as if it didn't exist, and the application is unchanged
  it('responds 404 and changes nothing', async () => {
    const res = await request
      .execute(app)
      .patch('/api/applications/app-1')
      .set(await otherAccountHeader())
      .send({ company: 'Hacked' })
    expect(res).to.have.status(404)
    expect((await Application.findById('app-1')).company).to.equal('Stripe')
  })
})

describe('PATCH /api/applications/:id saves recruiters and the resume', () => {
  // New recruiter contacts replace the old ones (#49)
  it('saves the new recruiter contacts', async () => {
    const recruiters = [{ name: 'Sam Lee', email: 'sam@stripe.example', phone: '555 0100' }]
    await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ recruiters })
    const saved = await Application.findById('app-1')
    expect(saved.toJSON().recruiters).to.deep.equal(recruiters)
  })

  // A newly uploaded resume is saved on the application (#54)
  it('saves a new resume', async () => {
    const resume = {
      fileName: 'new-resume.pdf',
      url: '/static/uploads/resumes/resume-9f8e7d6c.pdf',
      uploadedAt: '2026-12-01',
    }
    await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ resume })
    expect((await Application.findById('app-1')).resume).to.deep.equal(resume)
  })

  // Removing the resume in the form sends null, which clears it
  it('removes the resume when it is set to null', async () => {
    await request.execute(app).patch('/api/applications/app-1').set(authHeader()).send({ resume: null })
    expect((await Application.findById('app-1')).resume).to.equal(null)
  })
})

describe('DELETE /api/applications/:id', () => {
  // Deleting answers { ok: true } and the application is really gone from the database
  it('deletes the application and responds with ok', async () => {
    const res = await request.execute(app).delete('/api/applications/app-1').set(authHeader())
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ ok: true })
    expect(await Application.findById('app-1')).to.equal(null)
  })

  // After deleting, loading the same application gives "not found"
  it('makes the application unavailable afterwards', async () => {
    await request.execute(app).delete('/api/applications/app-1').set(authHeader())
    const res = await request.execute(app).get('/api/applications/app-1').set(authHeader())
    expect(res).to.have.status(404)
  })

  // Deleting an application that doesn't exist gives a clear 404, and nothing is removed
  it('responds 404 when the application does not exist', async () => {
    const count = await Application.countDocuments()
    const res = await request.execute(app).delete('/api/applications/app-xyz').set(authHeader())
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Application not found')
    expect(await Application.countDocuments()).to.equal(count)
  })

  // The application's events are deleted with it (app-1 has event-2 in the starting data)
  it('also deletes the events of that application', async () => {
    expect(await Event.countDocuments({ applicationId: 'app-1' })).to.be.above(0)
    await request.execute(app).delete('/api/applications/app-1').set(authHeader())
    expect(await Event.countDocuments({ applicationId: 'app-1' })).to.equal(0)
  })

  // Only the chosen application and its events are deleted; everything else stays
  it('keeps the other applications and their events', async () => {
    const applicationCount = await Application.countDocuments()
    const otherEvents = await Event.countDocuments({ applicationId: { $ne: 'app-1' } })
    await request.execute(app).delete('/api/applications/app-1').set(authHeader())
    expect(await Application.countDocuments()).to.equal(applicationCount - 1)
    expect(await Application.findById('app-2')).to.not.equal(null)
    expect(await Event.countDocuments()).to.equal(otherEvents)
  })

  // Someone else can't delete your application: they get 404, and it and its events stay
  it("responds 404 for another account's application and deletes nothing", async () => {
    const res = await request.execute(app).delete('/api/applications/app-1').set(await otherAccountHeader())
    expect(res).to.have.status(404)
    expect(await Application.findById('app-1')).to.not.equal(null)
    expect(await Event.countDocuments({ applicationId: 'app-1' })).to.be.above(0)
  })
})