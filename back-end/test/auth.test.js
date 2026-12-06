import { scryptSync } from 'node:crypto'
import { mock } from 'node:test'
import { expect } from 'chai'
import { app, request } from './helpers/http.js'
import { seeds } from '../src/data/seeds.js'
import Session from '../src/models/Session.js'
import User from '../src/models/User.js'

const credentials = {
  email: 'alpartun-auth@example.test',
  password: ' Strong123! ',
}
const registration = { name: 'Jamie Test', ...credentials }
const nameError = 'Please enter your full name.'
const emailError = 'Please enter a valid email address.'
const passwordError =
  'Password must have at least 8 characters, one uppercase letter, one number, and one special character.'
const loginError = 'Email or password is incorrect.'
const serverError = 'An unexpected server error occurred.'

function expectError(response, status, code, message) {
  expect(response.status).to.equal(status)
  expect(response.type).to.equal('application/json')
  expect(response.body).to.deep.equal({ error: { code, message } })
  expect(response.headers).not.to.have.property('set-cookie')
}

describe('[Alpartun] Authentication API', () => {
  let users
  let sessions
  let insertUser
  let findUser
  let insertSession

  function register(fields = registration, client = request(app)) {
    return client.post('/api/auth/register').send(fields)
  }

  function logIn(fields = credentials, client = request(app)) {
    return client.post('/api/auth/login').send(fields)
  }

  beforeEach(() => {
    users = new Map()
    sessions = new Map()

    // Stub database I/O so the HTTP, Mongoose, password and session code still runs.
    insertUser = mock.method(User.collection, 'insertOne', async (record) => {
      if (Array.from(users.values()).some(({ email }) => email === record.email)) {
        throw Object.assign(new Error('Duplicate key'), { code: 11000, keyPattern: { email: 1 } })
      }
      users.set(record._id, record)
      return { insertedId: record._id }
    })
    findUser = mock.method(User.collection, 'findOne', async (filter, { projection } = {}) => {
      const record = filter._id
        ? users.get(filter._id)
        : Array.from(users.values()).find(({ email }) => email === filter.email)
      if (!record) return null
      return Object.fromEntries(Object.entries(record).filter(([key]) => projection?.[key] !== 0))
    })
    insertSession = mock.method(Session.collection, 'insertOne', async (record) => {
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

  describe('POST /api/auth/register', () => {
    it('stores normalized details, model defaults and the exact submitted password as a salted hash', async () => {
      const client = request(app)
      const response = await register({
        ...registration,
        name: '  Jamie Test  ',
        email: '  ALPARTUN-AUTH@EXAMPLE.TEST  ',
      }, client).expect(201).expect('Content-Type', /json/).expect('Cache-Control', 'no-store')

      expect(response.body.id).to.match(/^[\da-f-]{36}$/i)
      expect(response.body).to.deep.equal({
        id: response.body.id,
        name: 'Jamie Test',
        username: null,
        bio: '',
        location: '',
        imageUrl: '',
        interests: [],
        profileComplete: false,
      })
      expect(users.size).to.equal(1)
      const { _id, __v, email, credentials: saved, ...profile } = users.get(response.body.id)
      expect({ id: _id, ...profile }).to.deep.equal(response.body)
      expect(email).to.equal(credentials.email)
      expect(saved.salt).to.match(/^[\da-f]{32}$/i)
      expect(saved.hash).to.equal(scryptSync(credentials.password, saved.salt, 64).toString('hex'))
      expect(sessions.size).to.equal(1)
      expect(response.headers['set-cookie']).to.have.lengthOf(1)
      const [cookie] = response.headers['set-cookie']
      expect(cookie).to.match(/^doin_session=/)
      expect(cookie).to.include('HttpOnly').and.include('SameSite=Strict').and.include('Path=/')
      expect(cookie).to.match(/Max-Age=60479\d\b|Max-Age=604800\b/)
      const me = await client.get('/api/users/me').expect(200)
      expect(me.body).to.deep.equal(response.body)
    })

    const invalidFields = [
      ['a missing name', { name: undefined }, nameError],
      ['a name shorter than two characters after trimming', { name: ' A ' }, nameError],
      ['a non-string name', { name: 123 }, nameError],
      ['a missing email', { email: undefined }, emailError],
      ['a malformed email address', { email: 'jamie@invalid' }, emailError],
      ['a non-string email address', { email: 123 }, emailError],
      ['a missing password', { password: undefined }, passwordError],
      ['a non-string password', { password: 12345678 }, passwordError],
      ['a password shorter than eight characters', { password: 'Aa1!567' }, passwordError],
      ['a password without an uppercase letter', { password: 'lowercase123!' }, passwordError],
      ['a password without a number', { password: 'NoDigits!' }, passwordError],
      ['a password without a special character', { password: 'NoSpecial123' }, passwordError],
    ]

    for (const [label, fields, message] of invalidFields) {
      it(`rejects ${label} before attempting a write`, async () => {
        const response = await register({ ...registration, ...fields })

        expectError(response, 400, 'VALIDATION_ERROR', message)
        expect(insertUser.mock.callCount()).to.equal(0)
        expect(sessions.size).to.equal(0)
      })
    }

    it('rejects a missing request body', async () => {
      const response = await request(app).post('/api/auth/register')

      expectError(response, 415, 'UNSUPPORTED_MEDIA_TYPE', 'The request body must use application/json.')
      expect(insertUser.mock.callCount()).to.equal(0)
    })

    it('returns a structured error for malformed JSON', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .type('json')
        .send('{"name":')

      expectError(response, 400, 'INVALID_JSON', 'The request body must contain valid JSON.')
      expect(insertUser.mock.callCount()).to.equal(0)
    })

    it('rejects a duplicate email across case and whitespace without replacing the account', async () => {
      const original = await register().expect(201)
      const usersBefore = structuredClone(users)
      const response = await register({
        name: 'Second Applicant',
        email: '  ALPARTUN-AUTH@EXAMPLE.TEST  ',
        password: 'Different123!',
      })

      expectError(response, 409, 'DUPLICATE_EMAIL', 'An account already uses this email address.')
      expect(users).to.deep.equal(usersBefore)
      expect(sessions.size).to.equal(1)

      const login = await logIn(credentials).expect(200)
      expect(login.body).to.deep.equal(original.body)
    })

    it('handles an email uniqueness conflict during concurrent registration requests', async () => {
      const responses = await Promise.all([register(), register()])

      expect(responses.map(({ status }) => status)).to.have.members([201, 409])
      const conflict = responses.find(({ status }) => status === 409)
      expectError(conflict, 409, 'DUPLICATE_EMAIL', 'An account already uses this email address.')
      expect(insertUser.mock.callCount()).to.equal(2)
      expect(users.size).to.equal(1)
      expect(sessions.size).to.equal(1)
    })

    it('returns a sanitized server error when inserting the user fails', async () => {
      insertUser.mock.mockImplementation(async () => { throw new Error('Private database error') })

      expectError(await register(), 500, 'INTERNAL_SERVER_ERROR', serverError)
      expect(users.size).to.equal(0)
      expect(sessions.size).to.equal(0)
    })

    it('returns a server error when session insertion fails after account creation', async () => {
      insertSession.mock.mockImplementationOnce(async () => { throw new Error('Private database error') })

      expectError(await register(), 500, 'INTERNAL_SERVER_ERROR', serverError)
      expect(users.size).to.equal(1)
      expect(sessions.size).to.equal(0)
      const response = await logIn().expect(200)
      expect(users.has(response.body.id)).to.equal(true)
    })
  })

  describe('POST /api/auth/login', () => {
    let publicUser
    let usersBefore

    beforeEach(async () => {
      const response = await register().expect(201)
      publicUser = response.body
      usersBefore = structuredClone(users)
    })

    it('logs in with a normalized email and returns the registered public user', async () => {
      const client = request(app)
      const response = await logIn({
        ...credentials,
        email: '  ALPARTUN-AUTH@EXAMPLE.TEST  ',
      }, client).expect(200).expect('Content-Type', /json/).expect('Cache-Control', 'no-store')

      const [[filter, options]] = findUser.mock.calls.map(({ arguments: args }) => args)
      expect(filter).to.deep.equal({ email: credentials.email })
      expect(options.projection).to.deep.equal({ email: 0 })
      expect(response.body).to.deep.equal(publicUser)
      expect(response.headers['set-cookie']).to.have.lengthOf(1)
      const me = await client.get('/api/users/me').expect(200)
      expect(me.body).to.deep.equal(publicUser)
      expect(sessions.size).to.equal(2)
      expect(users).to.deep.equal(usersBefore)
    })

    it('replaces the presented session and keeps an independent session active', async () => {
      const client = request(app)
      const first = await logIn(credentials, client).expect(200)
      const priorCookie = first.headers['set-cookie'][0].split(';')[0]
      const [independent, prior] = sessions.values()

      const second = await logIn(credentials, client).expect(200)
      expect(second.headers['set-cookie'][0].split(';')[0]).not.to.equal(priorCookie)
      expect(sessions.get(prior._id).revokedAt).to.be.instanceOf(Date)
      expect(sessions.get(independent._id).revokedAt).to.be.null
      await client.get('/api/users/me').expect(200)
      const revoked = await request(app).get('/api/users/me').set('Cookie', priorCookie).expect(401)
      expect(revoked.body.error.code).to.equal('SESSION_REVOKED')
    })

    it('rejects an incorrect password for a registered email', async () => {
      const response = await logIn({ ...credentials, password: credentials.password.trim() })

      expectError(response, 401, 'INVALID_CREDENTIALS', loginError)
      expect(sessions.size).to.equal(1)
    })

    it('gives the same credentials error for an unknown email', async () => {
      const response = await logIn({ ...credentials, email: 'unknown@example.test' })

      expectError(response, 401, 'INVALID_CREDENTIALS', loginError)
      expect(sessions.size).to.equal(1)
    })

    it('rejects login for a seeded profile without credentials', async () => {
      const { id, ...seededUser } = seeds.users[0]
      await User.create({ _id: id, ...seededUser })

      const response = await logIn({ ...credentials, email: seededUser.email })

      expectError(response, 401, 'INVALID_CREDENTIALS', loginError)
      expect(sessions.size).to.equal(1)
    })

    it('rejects malformed stored credentials with the same generic error', async () => {
      const saved = users.get(publicUser.id)
      const { salt, hash } = saved.credentials
      for (const malformed of [{ salt }, { salt, hash: '00' }, { salt, hash: `${hash}zz` }, { salt: 'invalid', hash }]) {
        saved.credentials = malformed
        expectError(await logIn(), 401, 'INVALID_CREDENTIALS', loginError)
      }
      expect(sessions.size).to.equal(1)
    })

    it('returns a sanitized server error when the account lookup fails', async () => {
      findUser.mock.mockImplementation(async () => { throw new Error('Private database error') })

      expectError(await logIn(), 500, 'INTERNAL_SERVER_ERROR', serverError)
      expect(sessions.size).to.equal(1)
    })

    it('returns a sanitized server error when login cannot issue a session', async () => {
      insertSession.mock.mockImplementation(async () => { throw new Error('Private database error') })

      expectError(await logIn(), 500, 'INTERNAL_SERVER_ERROR', serverError)
      expect(sessions.size).to.equal(1)
    })

    const invalidCredentials = [
      ['a missing email', { email: undefined }, emailError],
      ['a malformed email', { email: 'invalid' }, emailError],
      ['a missing password', { password: undefined }, 'Please enter your password.'],
      ['an empty password', { password: '' }, 'Please enter your password.'],
      ['a non-string password', { password: 12345678 }, 'Please enter your password.'],
    ]

    for (const [label, fields, message] of invalidCredentials) {
      it(`returns a validation error for ${label}`, async () => {
        const response = await logIn({ ...credentials, ...fields })

        expectError(response, 400, 'VALIDATION_ERROR', message)
        expect(findUser.mock.callCount()).to.equal(0)
      })
    }
  })
})
