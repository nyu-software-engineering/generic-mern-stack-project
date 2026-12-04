/*
 * Tests for the notification settings routes in routes/users.js.
 * Owner: Estifanos (#75)
 */
import { expect, use } from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import { User } from '../models/index.js'
import { authHeader, DEMO_USER_ID } from './helpers.js'

/** The demo user's saved settings, as plain values. */
const savedSettings = async () => (await User.findById(DEMO_USER_ID)).toJSON().notificationSettings

use(chaiHttp)

const ROUTE = '/api/users/me/notification-settings'

describe('GET /api/users/me/notification-settings (#75)', () => {
  it("responds 200 with the logged-in user's settings", async () => {
    const res = await request.execute(app).get(ROUTE).set(authHeader())
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal(await savedSettings())
  })

  it('responds 401 when not logged in', async () => {
    const res = await request.execute(app).get(ROUTE)
    expect(res).to.have.status(401)
  })
})

describe('PATCH /api/users/me/notification-settings (#75)', () => {
  it('changes the settings that were sent and keeps the rest', async () => {
    const before = await savedSettings()
    const res = await request
      .execute(app)
      .patch(ROUTE)
      .set(authHeader())
      .send({ interviewReminders: false, defaultReminder: '2-days' })
    expect(res).to.have.status(200)
    expect(res.body.interviewReminders).to.equal(false)
    expect(res.body.defaultReminder).to.equal('2-days')
    expect(res.body.deadlineReminders).to.equal(before.deadlineReminders)
  })

  it('saves the change, so the next GET returns it', async () => {
    await request.execute(app).patch(ROUTE).set(authHeader()).send({ followUpReminders: false })
    const res = await request.execute(app).get(ROUTE).set(authHeader())
    expect(res.body.followUpReminders).to.equal(false)
  })

  it('responds 400 when a switch is not true or false, and changes nothing', async () => {
    const before = await savedSettings()
    const res = await request
      .execute(app)
      .patch(ROUTE)
      .set(authHeader())
      .send({ deadlineReminders: 'yes', defaultReminder: '2-days' })
    expect(res).to.have.status(400)
    expect(await savedSettings()).to.deep.equal(before)
  })

  it('responds 400 when the default reminder is empty', async () => {
    const res = await request.execute(app).patch(ROUTE).set(authHeader()).send({ defaultReminder: '  ' })
    expect(res).to.have.status(400)
  })


  it('responds 400 when the default reminder is not one of the app options', async () => {
    const res = await request.execute(app).patch(ROUTE).set(authHeader()).send({ defaultReminder: '3-years' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Choose when to be reminded')
  })

  it('ignores fields that are not notification settings', async () => {
    const res = await request.execute(app).patch(ROUTE).set(authHeader()).send({ passwordHash: 'hacked' })
    expect(res).to.have.status(200)
    expect(res.body).to.not.have.property('passwordHash')
    expect((await User.findById(DEMO_USER_ID)).passwordHash).to.not.equal('hacked')
  })

  it('responds 401 when not logged in', async () => {
    const res = await request.execute(app).patch(ROUTE).send({ interviewReminders: false })
    expect(res).to.have.status(401)
  })
})