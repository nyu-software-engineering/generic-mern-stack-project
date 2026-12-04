/*
 * Tests for the database setup: the connection, the models, the demo data and the validate() middleware.
 * The pattern for testing a route that uses a model is in the back-end README.
 */
import { expect, use } from 'chai'
import chaiHttp, { request } from 'chai-http'
import express from 'express'
import { body } from 'express-validator'
import app from '../app.js'
import { connectToDatabase, isDatabaseConnected } from '../db.js'
import { errorHandler } from '../middleware/errors.js'
import { validate } from '../middleware/validate.js'
import { LoggedOutToken, PasswordReset, User } from '../models/index.js'

use(chaiHttp)

const DEMO_USER_ID = 'user-1'

describe('Database setup', () => {
  describe('connection', () => {
    it('is connected during the tests, and /api/health says so', async () => {
      expect(isDatabaseConnected()).to.equal(true)
      const res = await request.execute(app).get('/api/health')
      expect(res.body.database).to.equal('connected')
    })

    it('explains what to do when MONGODB_URI is missing', async () => {
      let message
      try {
        await connectToDatabase('')
      } catch (error) {
        message = error.message
      }
      expect(message).to.include('MONGODB_URI is missing')
    })
  })

  describe('demo data (data/seed.js)', () => {
    it('loads the demo account, keeping its id from users.json', async () => {
      expect(await User.countDocuments()).to.equal(1)
      const user = await User.findById(DEMO_USER_ID)
      expect(user.fullName).to.equal('Alex Morgan')
    })

    it('starts every test from the same data', async () => {
      await User.create({ fullName: 'Sam Lee', email: 'sam@example.com', passwordHash: 'hash' })
      expect(await User.countDocuments()).to.equal(2)
      // the next test starts with only the demo account again (see the test above, which runs first)
    })
  })

  describe('User', () => {
    it('never includes the password hash when sent as JSON', async () => {
      const json = (await User.findById(DEMO_USER_ID)).toJSON()
      expect(json).to.include({ id: DEMO_USER_ID, email: 'alex.morgan@university.example' })
      expect(json).to.not.have.any.keys('passwordHash', '_id', '__v')
    })

    it('saves emails in lower case and refuses a second account with the same email', async () => {
      const user = await User.create({ fullName: 'Sam Lee', email: ' Sam.Lee@Example.com ', passwordHash: 'hash' })
      expect(user.email).to.equal('sam.lee@example.com')
      expect(user.id).to.match(/^user-/)

      let error
      try {
        await User.create({ fullName: 'Sam Again', email: 'sam.lee@example.com', passwordHash: 'hash' })
      } catch (err) {
        error = err
      }
      expect(error?.code).to.equal(11000) // MongoDB's "duplicate key" error
    })

    it('fills in the default notification settings', async () => {
      const user = await User.create({ fullName: 'Sam Lee', email: 'sam@example.com', passwordHash: 'hash' })
      expect(user.notificationSettings.toObject()).to.deep.equal({
        deadlineReminders: true,
        interviewReminders: true,
        followUpReminders: true,
        defaultReminder: '1-day',
      })
    })
  })

  describe('PasswordReset and LoggedOutToken', () => {
    it('are deleted by MongoDB automatically once expired (TTL index)', () => {
      for (const model of [PasswordReset, LoggedOutToken]) {
        const ttl = model.schema.indexes().find(([fields]) => fields.expiresAt)
        expect(ttl, model.modelName).to.exist
        expect(ttl[1].expireAfterSeconds).to.equal(0)
      }
    })
  })
})

describe('validate() middleware', () => {
  // A tiny app with one validated route, so this test doesn't depend on any real route
  const testApp = express()
  testApp.use(express.json())
  testApp.post(
    '/things',
    validate(
      body('name').isString().trim().notEmpty().withMessage('Name is required'),
      body('count').optional().isInt({ min: 1 }).withMessage('Count must be a positive number'),
    ),
    (req, res) => res.status(201).json({ name: req.body.name }),
  )
  testApp.use(errorHandler)

  it('lets valid data through, already trimmed', async () => {
    const res = await request.execute(testApp).post('/things').send({ name: '  Lamp  ', count: 2 })
    expect(res).to.have.status(201)
    expect(res.body.name).to.equal('Lamp')
  })

  it('responds 400 with the first failed rule, and the route never runs', async () => {
    const res = await request.execute(testApp).post('/things').send({ name: '', count: 0 })
    expect(res).to.have.status(400)
    expect(res.body).to.deep.equal({ error: 'Name is required' })
  })

  it('refuses an object where text should be', async () => {
    const res = await request.execute(testApp).post('/things').send({ name: { $gt: '' } })
    expect(res).to.have.status(400)
  })
})
