import { mock } from 'node:test'
import { expect } from 'chai'
import { app, request } from './helpers/http.js'
import Session from '../src/models/Session.js'
import User from '../src/models/User.js'

// Regression tests for the Sprint 4 authentication and profile
// feedback work (#266 through #269). They follow the same pattern
// as auth.test.js: the real HTTP routes run with the database
// collections stubbed, and every test uses its own example.test
// account, so no production data is touched.
describe('[Alp] Authentication and Profile Regression', () => {
  let users
  let sessions

  const registration = {
    name: 'Riley Test',
    email: 'riley-regression@example.test',
    password: 'Secret123!',
  }

  beforeEach(() => {
    users = new Map()
    sessions = new Map()

    mock.method(User.collection, 'insertOne', async (record) => {
      if (Array.from(users.values()).some(({ email }) => email === record.email)) {
        throw Object.assign(new Error('Duplicate key'), { code: 11000, keyPattern: { email: 1 } })
      }
      users.set(record._id, record)
      return { insertedId: record._id }
    })
    mock.method(User.collection, 'findOne', async (filter, { projection } = {}) => {
      const record = filter._id
        ? users.get(filter._id)
        : Array.from(users.values()).find(({ email }) => email === filter.email)
      if (!record) return null
      return Object.fromEntries(Object.entries(record).filter(([key]) => projection?.[key] !== 0))
    })
    mock.method(User.collection, 'updateOne', async ({ _id }, { $set }) => {
      const record = users.get(_id)
      if (!record) return { matchedCount: 0 }
      users.set(_id, { ...record, ...$set })
      return { matchedCount: 1 }
    })
    mock.method(Session.collection, 'insertOne', async (record) => {
      sessions.set(record._id, record)
      return { insertedId: record._id }
    })
    mock.method(Session.collection, 'findOne', async ({ _id, userId }) => {
      const record = sessions.get(_id)
      return record?.userId === userId ? record : null
    })
    mock.method(Session.collection, 'updateOne', async ({ _id, userId }, { $set }) => {
      const record = sessions.get(_id)
      if (record?.userId !== userId) return { matchedCount: 0 }
      sessions.set(_id, { ...record, ...$set })
      return { matchedCount: 1 }
    })
    mock.method(Session.db, 'transaction', async (run) => run({}))
  })

  afterEach(() => mock.restoreAll())

  function register(client) {
    return client.post('/api/auth/register').send(registration)
  }

  it('keeps a registered user signed in until they log out', async () => {
    const client = request(app)
    const registered = await register(client).expect(201)

    const me = await client.get('/api/users/me').expect(200)
    expect(me.body.id).to.equal(registered.body.id)

    await client.post('/api/auth/logout').expect(204)
    await client.get('/api/users/me').expect(401)
  })

  it('rejects a login with an empty password and a clear message', async () => {
    const client = request(app)
    await register(client).expect(201)

    const response = await client
      .post('/api/auth/login')
      .send({ email: registration.email, password: '' })
      .expect(400)
    expect(response.body).to.deep.equal({
      error: { code: 'VALIDATION_ERROR', message: 'Please enter your password.' },
    })
  })

  it('rejects a profile edit with an empty name and keeps the old name', async () => {
    const client = request(app)
    const registered = await register(client).expect(201)

    const response = await client
      .patch(`/api/users/${registered.body.id}`)
      .send({ name: '   ' })
      .expect(400)
    expect(response.body).to.deep.equal({
      error: { code: 'VALIDATION_ERROR', message: 'Please enter your full name.' },
    })

    const profile = await client.get(`/api/users/${registered.body.id}`).expect(200)
    expect(profile.body.name).to.equal(registration.name)
  })

  it('rejects a profile edit with an empty username', async () => {
    const client = request(app)
    const registered = await register(client).expect(201)

    const response = await client
      .patch(`/api/users/${registered.body.id}`)
      .send({ username: '  ' })
      .expect(400)
    expect(response.body).to.deep.equal({
      error: { code: 'VALIDATION_ERROR', message: 'Please choose a username.' },
    })
  })

  it('saves profile edits so they are still there when the profile is read again', async () => {
    const client = request(app)
    const registered = await register(client).expect(201)

    await client
      .patch(`/api/users/${registered.body.id}`)
      .send({ bio: 'Here for the weekend hikes.', location: 'New York' })
      .expect(200)

    const profile = await client.get(`/api/users/${registered.body.id}`).expect(200)
    expect(profile.body.bio).to.equal('Here for the weekend hikes.')
    expect(profile.body.location).to.equal('New York')
  })
})
