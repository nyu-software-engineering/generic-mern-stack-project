/*
 * Tests that applications belong to one account, and that offer data is checked before it's saved.
 * Owner: Estifanos (#63, #39, #18, #16)
 */
import { expect, use } from 'chai'
import chaiHttp, { request } from 'chai-http'
import app from '../app.js'
import { authHeader } from './helpers.js'

use(chaiHttp)

/** Sign up a second account and return the header that logs requests in as it. */
async function otherAccountHeader() {
  const res = await request
    .execute(app)
    .post('/api/auth/signup')
    .send({ fullName: 'Sam Lee', email: 'sam.lee@example.com', password: 'password123' })
  return { Authorization: `Bearer ${res.body.token}` }
}

describe("another account can't see or change your applications", () => {
  it('sees an empty list', async () => {
    const res = await request.execute(app).get('/api/applications').set(await otherAccountHeader())
    expect(res).to.have.status(200)
    expect(res.body).to.deep.equal([])
  })

  it("gets 404 for the details, archive and offer of someone else's application", async () => {
    const header = await otherAccountHeader()
    const details = await request.execute(app).get('/api/applications/app-1').set(header)
    const archive = await request.execute(app).post('/api/applications/app-1/archive').set(header)
    const offer = await request.execute(app).put('/api/applications/app-1/offer').set(header).send({ baseSalary: '$1' })
    expect([details.status, archive.status, offer.status]).to.deep.equal([404, 404, 404])

    // The owner's application is unchanged
    const own = await request.execute(app).get('/api/applications/app-1').set(authHeader())
    expect(own.body.archived).to.equal(false)
    expect(own.body.offer).to.equal(null)
  })
})

describe('PUT /api/applications/:id/offer checks the data (#16)', () => {
  it('responds 400 for a date that is not a real date, and saves nothing', async () => {
    const res = await request.execute(app).put('/api/applications/app-1/offer').set(authHeader()).send({ respondBy: 'next week' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Enter a valid date')

    const own = await request.execute(app).get('/api/applications/app-1').set(authHeader())
    expect(own.body.offer).to.equal(null)
  })

  it('responds 400 for a decision other than pending, accepted or declined', async () => {
    const res = await request.execute(app).put('/api/applications/app-1/offer').set(authHeader()).send({ decision: 'maybe' })
    expect(res).to.have.status(400)
    expect(res.body.error).to.equal('Choose pending, accepted or declined')
  })

  it('accepts an empty date, like the form sends before one is picked', async () => {
    const res = await request.execute(app).put('/api/applications/app-1/offer').set(authHeader()).send({ startDate: '', baseSalary: '$9,000/month' })
    expect(res).to.have.status(200)
    expect(res.body.offer.baseSalary).to.equal('$9,000/month')
  })
})