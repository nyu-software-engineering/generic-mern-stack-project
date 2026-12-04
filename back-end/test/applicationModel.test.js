/*
 * Tests for the Application model and its demo data (models/Application.js, data/seed.js).
 */
import { expect } from 'chai'
import { Application } from '../models/index.js'

const DEMO_USER_ID = 'user-1'

describe('Application model', () => {
  it('loads the 12 demo applications for the demo account, keeping their ids', async () => {
    expect(await Application.countDocuments({ user: DEMO_USER_ID })).to.equal(12)
    const application = await Application.findById('app-1')
    expect(application.company).to.equal('Stripe')
  })

  it('sends id instead of _id, also for interview rounds', async () => {
    const json = (await Application.findById('app-4')).toJSON()
    expect(json.id).to.equal('app-4')
    expect(json).to.not.have.any.keys('_id', '__v')
    expect(json.interviewRounds.map((round) => round.id)).to.deep.equal(['round-2', 'round-3'])
    expect(json.offer.decision).to.equal('pending')
  })

  it('gives a new application a readable id and fills in the defaults', async () => {
    const application = await Application.create({ user: DEMO_USER_ID, company: 'Notion', position: 'Intern' })
    expect(application.id).to.match(/^app-/)
    expect(application.status).to.equal('applied')
    expect(application.archived).to.equal(false)
    expect(application.offer).to.equal(null)
    expect(application.interviewRounds).to.have.length(0)
  })

  it('refuses an application without a company or with an unknown status', async () => {
    const error = new Application({ user: DEMO_USER_ID, position: 'Intern', status: 'hired' }).validateSync()
    expect(error.errors).to.have.all.keys('company', 'status')
  })
})