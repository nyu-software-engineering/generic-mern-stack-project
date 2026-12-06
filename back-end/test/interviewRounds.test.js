/*
 * Tests for the interview round routes in routes/applications.js.
 * Owner: Bertin (#15)
 */
import { expect, use } from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import { Application, Event } from '../models/index.js'
import { authHeader } from './helpers.js'

use(chaiHttp)

/** Signs up a second account and returns the header that logs requests in as it */
async function otherAccountHeader() {
  const res = await request
    .execute(app)
    .post('/api/auth/signup')
    .send({ fullName: 'Sam Lee', email: 'sam.lee@example.com', password: 'password123' })
  return { Authorization: `Bearer ${res.body.token}` }
}

/** app-1 (Stripe) as it is saved now; in the demo data it has one round, round-1 */
async function stripe() {
  return Application.findById('app-1')
}

describe('POST /api/applications/:id/rounds', () => {
  const newRound = {
    name: 'Final onsite',
    type: 'final',
    date: '2026-12-10',
    interviewer: 'Ana Ruiz',
    notes: 'Bring laptop',
  }

  // The round is added to the application and sent back with its new id
  it('adds the round and responds 201 with it', async () => {
    const res = await request.execute(app).post('/api/applications/app-1/rounds').set(authHeader()).send(newRound)
    expect(res).to.have.status(201)
    expect(res.body.id).to.match(/^round-/)
    expect(res.body).to.include(newRound)
  })

  // It's really saved in MongoDB, at the end of the application's list of rounds
  it('saves the round in the application', async () => {
    const res = await request.execute(app).post('/api/applications/app-1/rounds').set(authHeader()).send(newRound)
    const rounds = (await stripe()).interviewRounds
    expect(rounds).to.have.length(2)
    expect(rounds.at(-1).id).to.equal(res.body.id)
    expect(rounds.at(-1).name).to.equal('Final onsite')
  })

  // The name is required, and other wrong values get a 400 with a message; nothing is saved
  it('responds 400 for a missing name, a bad type or a bad date', async () => {
    const send = (round) => request.execute(app).post('/api/applications/app-1/rounds').set(authHeader()).send(round)
    const noName = await send({ type: 'final' })
    const badType = await send({ name: 'Final', type: 'party' })
    const badDate = await send({ name: 'Final', date: 'next Tuesday' })
    expect(noName.body.error).to.equal('Round name is required')
    expect(badType.body.error).to.equal('Choose a valid round type')
    expect(badDate.body.error).to.equal('Enter a valid round date')
    expect((await stripe()).interviewRounds).to.have.length(1) // nothing was added
  })

  // The server gives the id; the request can't choose it
  it('ignores an id sent in the request', async () => {
    const res = await request
      .execute(app)
      .post('/api/applications/app-1/rounds')
      .set(authHeader())
      .send({ ...newRound, id: 'round-hacked' })
    expect(res.body.id).to.not.equal('round-hacked')
  })

  // A missing application, or someone else's, gets 404
  it("responds 404 for an application that doesn't exist or isn't yours", async () => {
    const missing = await request.execute(app).post('/api/applications/app-xyz/rounds').set(authHeader()).send(newRound)
    const notYours = await request
      .execute(app)
      .post('/api/applications/app-1/rounds')
      .set(await otherAccountHeader())
      .send(newRound)
    expect([missing.status, notYours.status]).to.deep.equal([404, 404])
    expect((await stripe()).interviewRounds).to.have.length(1)
  })
})

describe('PATCH /api/applications/:id/rounds/:roundId', () => {
  // The fields that were sent change; the others stay the same
  it('updates the round and keeps the fields that were not sent', async () => {
    const res = await request
      .execute(app)
      .patch('/api/applications/app-1/rounds/round-1')
      .set(authHeader())
      .send({ notes: 'Went well', date: '2026-10-07' })
    expect(res).to.have.status(200)
    expect(res.body).to.include({ id: 'round-1', notes: 'Went well', date: '2026-10-07' })
    expect(res.body.name).to.equal('Technical phone screen')
    expect((await stripe()).interviewRounds.id('round-1').notes).to.equal('Went well') // really saved
  })

  // A round that doesn't exist gets 404
  it('responds 404 when the round does not exist', async () => {
    const res = await request
      .execute(app)
      .patch('/api/applications/app-1/rounds/round-9')
      .set(authHeader())
      .send({ notes: 'Hi' })
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Interview round not found')
  })

  // The name can't be changed to empty
  it('responds 400 when the name is changed to empty', async () => {
    const res = await request
      .execute(app)
      .patch('/api/applications/app-1/rounds/round-1')
      .set(authHeader())
      .send({ name: '  ' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Round name is required')
    expect((await stripe()).interviewRounds.id('round-1').name).to.equal('Technical phone screen')
  })

  // Someone else can't edit your round
  it("responds 404 for another account's application and changes nothing", async () => {
    const res = await request
      .execute(app)
      .patch('/api/applications/app-1/rounds/round-1')
      .set(await otherAccountHeader())
      .send({ notes: 'Hacked' })
    expect(res).to.have.status(404)
    expect((await stripe()).interviewRounds.id('round-1').notes).to.not.equal('Hacked')
  })
})


describe('DELETE /api/applications/:id/rounds/:roundId', () => {
  /** Adds two interview events for round-1 of app-1: one linked by roundId, one older one linked by name and date */
  async function addRoundEvents() {
    const event = { user: 'user-1', applicationId: 'app-1', type: 'interview', date: '2026-10-06' }
    await Event.create([
      { ...event, roundId: 'round-1', title: 'Phone screen' },
      { ...event, title: 'Technical phone screen' }, // the round's name, no roundId
    ])
  }

  /** Deletes round-1 of app-1 with the given login header */
  function deleteRound(header = authHeader()) {
    return request.execute(app).delete('/api/applications/app-1/rounds/round-1').set(header)
  }

  // The round is taken out of the application
  it('deletes the round and responds with ok', async () => {
    const res = await deleteRound()
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal({ ok: true })
    expect((await stripe()).interviewRounds.id('round-1')).to.equal(null)
  })

  // Its interview events go too, whether they're linked by roundId or by name and date
  it("also deletes the round's interview events", async () => {
    await addRoundEvents()
    await deleteRound()
    expect(await Event.countDocuments({ applicationId: 'app-1', type: 'interview', date: '2026-10-06' })).to.equal(0)
  })

  // The application's other events stay (app-1 has event-2, "Onsite interview", in the demo data)
  it('keeps the other events of the application', async () => {
    await addRoundEvents()
    await deleteRound()
    expect(await Event.findById('event-2')).to.not.equal(null)
  })

  // A round that doesn't exist (here: deleted twice) gets 404
  it('responds 404 when the round does not exist', async () => {
    await deleteRound()
    const res = await deleteRound()
    expect(res).to.have.status(404)
    expect(res.body.error).to.equal('Interview round not found')
  })

  // Someone else can't delete your round or its events
  it("responds 404 for another account's application and deletes nothing", async () => {
    await addRoundEvents()
    const res = await deleteRound(await otherAccountHeader())
    expect(res).to.have.status(404)
    expect((await stripe()).interviewRounds.id('round-1')).to.not.equal(null)
    expect(await Event.countDocuments({ applicationId: 'app-1', date: '2026-10-06' })).to.equal(2)
  })
})