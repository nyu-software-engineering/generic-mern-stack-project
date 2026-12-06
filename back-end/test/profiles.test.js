import { expect } from 'chai'
import { app, request } from './helpers/http.js'
import { mockOnboardingDatabase } from './helpers/onboardingDb.js'
import { resetStore } from '../src/data/store.js'

// Tests for the profile and people discovery endpoints from #98, #99,
// and #100. They run on the shared test setup from #109 and follow the
// pattern in back-end/TESTING.md. Run only these tests with
// npm test -- --grep '\[Alp\]'
describe('[Alp] Profile and People Discovery API', () => {
  beforeEach(() => {
    resetStore()
  })

  describe('GET /api/users/:userId', () => {
    it('returns an existing profile', async () => {
      const response = await request(app).get('/api/users/user-alex')

      expect(response.status).to.equal(200)
      expect(response.body.id).to.equal('user-alex')
      expect(response.body.name).to.equal('Alex Morgan')
      expect(response.body.username).to.equal('alexmorgan')
      expect(response.body.interests).to.deep.equal(['Coffee', 'Hiking'])
    })

    it('returns 404 for a user that does not exist', async () => {
      const response = await request(app).get('/api/users/user-nobody')

      expect(response.status).to.equal(404)
      expect(response.body.error.code).to.equal('NOT_FOUND')
    })

    it('does not send private information', async () => {
      const response = await request(app).get('/api/users/user-alex')

      expect(response.body).to.not.have.property('email')
      expect(response.body).to.not.have.property('credentials')
      expect(response.body).to.not.have.property('password')
    })
  })

  describe('POST /api/profiles', () => {
    const credentials = { email: 'profile-setup@example.test', password: 'Password1!' }
    let db
    let client
    let user

    async function register(agent, email) {
      const response = await agent.post('/api/auth/register')
        .send({ name: 'New Person', email, password: credentials.password }).expect(201)
      return response.body
    }

    beforeEach(async () => {
      db = mockOnboardingDatabase()
      client = request(app)
      user = await register(client, credentials.email)
    })

    afterEach(() => db.restore())

    it('sets up the profile of the signed in user', async () => {
      const response = await client.post('/api/profiles')
        .send({ username: 'newperson', bio: 'Hello there', location: 'New York, NY', interests: ['Coffee', 'Study'] })
        .expect(200)

      expect(response.body).to.deep.equal({
        ...user,
        username: 'newperson',
        bio: 'Hello there',
        location: 'New York, NY',
        interests: ['Coffee', 'Study'],
        profileComplete: true,
      })
      expect(db.users.get(user.id).profileComplete).to.equal(true)
    })

    it('preserves selected interests through registration, setup, and session restoration', async () => {
      await client.post(`/api/users/${user.id}/interests`).send({ interests: [' Art ', 'Gaming', 'Art'] }).expect(200)

      const setup = await client.post('/api/profiles')
        .send({ username: ' newperson ', bio: ' Hello there ' }).expect(200)
      const me = await client.get('/api/users/me').expect(200)
      const login = await request(app).post('/api/auth/login').send(credentials).expect(200)

      expect(login.body).to.deep.equal(me.body)
      expect(me.body).to.deep.equal(setup.body).and.deep.equal({
        ...user,
        username: 'newperson',
        bio: 'Hello there',
        interests: ['Art', 'Games'],
        profileComplete: true,
      })
    })

    it('omits interests from the setup write when the stored record has no interests field', async () => {
      delete db.users.get(user.id).interests

      await client.post('/api/profiles').send({ username: 'newperson' }).expect(200)

      const [, update] = db.updateUser.mock.calls[0].arguments
      expect(update.$set).not.to.have.property('interests')
    })

    it('uses the verified account and ignores fields outside the profile allowlist', async () => {
      const other = await register(request(app), 'other-profile-setup@example.test')
      const otherBefore = structuredClone(db.users.get(other.id))
      const ownBefore = structuredClone(db.users.get(user.id))

      const response = await client.post('/api/profiles').set('Mock-User-Id', other.id).send({
        username: 'newperson',
        id: other.id,
        userId: other.id,
        email: 'unrelated@example.test',
        credentials: { salt: 'spoofed', hash: 'spoofed' },
        profileComplete: false,
      }).expect(200)

      expect(response.body).to.deep.equal({ ...user, username: 'newperson', profileComplete: true })
      expect(db.users.get(other.id)).to.deep.equal(otherBefore)
      expect(db.users.get(user.id)).to.include({ email: ownBefore.email })
      expect(db.users.get(user.id).credentials).to.deep.equal(ownBefore.credentials)
    })

    it('returns 401 without a session even with a valid legacy mock identity', async () => {
      const response = await request(app).post('/api/profiles')
        .set('Mock-User-Id', 'user-alex').send({ username: 'newperson' }).expect(401)

      expect(response.body.error.code).to.equal('AUTH_REQUIRED')
      expect(db.updateUser.mock.callCount()).to.equal(0)
    })

    it('returns 400 when the username is missing', async () => {
      const response = await client.post('/api/profiles').send({ bio: 'Hello there' }).expect(400)

      expect(response.body.error.code).to.equal('VALIDATION_ERROR')
      expect(db.updateUser.mock.callCount()).to.equal(0)
      expect(db.users.get(user.id).profileComplete).to.equal(false)
    })

    it('returns 400 for an interest that is not on the shared list', async () => {
      const response = await client.post('/api/profiles')
        .send({ username: 'newperson', interests: ['Skydiving'] }).expect(400)

      expect(response.body.error.code).to.equal('VALIDATION_ERROR')
      expect(db.updateUser.mock.callCount()).to.equal(0)
      expect(db.users.get(user.id).profileComplete).to.equal(false)
    })

    it('returns 409 when the username is already taken with different letter case', async () => {
      db.users.set('user-alex', { _id: 'user-alex', username: 'alexmorgan' })
      const response = await client.post('/api/profiles').send({ username: 'AlexMorgan' }).expect(409)

      expect(response.body.error.code).to.equal('DUPLICATE_USERNAME')
      expect(db.updateUser.mock.callCount()).to.equal(0)
      expect(db.users.get(user.id).profileComplete).to.equal(false)
    })

    it('returns the username conflict response when the database rejects the write after the lookup', async () => {
      const before = structuredClone(db.users.get(user.id))
      db.updateUser.mock.mockImplementationOnce(async () => {
        throw Object.assign(new Error('duplicate username'), { code: 11000, keyPattern: { username: 1 } })
      })

      const response = await client.post('/api/profiles')
        .send({ username: 'newperson', bio: 'Please save' }).expect(409)

      expect(response.body).to.deep.equal({
        error: { code: 'DUPLICATE_USERNAME', message: 'That username is already taken.' },
      })
      expect(db.users.get(user.id)).to.deep.equal(before)
    })

    it('returns a sanitized server error for a duplicate-key error unrelated to usernames', async () => {
      const before = structuredClone(db.users.get(user.id))
      db.updateUser.mock.mockImplementationOnce(async () => {
        throw Object.assign(new Error('private database diagnostic'), { code: 11000, keyPattern: { email: 1 } })
      })

      const response = await client.post('/api/profiles').send({ username: 'newperson' }).expect(500)

      expect(response.body).to.deep.equal({
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected server error occurred.' },
      })
      expect(db.users.get(user.id)).to.deep.equal(before)
    })
  })

  describe('PATCH /api/users/:userId', () => {
    it('updates the profile of the signed in user', async () => {
      const response = await request(app)
        .patch('/api/users/user-alex')
        .set('Mock-User-Id', 'user-alex')
        .send({ bio: 'Updated bio', interests: ['Coffee', 'Running'] })

      expect(response.status).to.equal(200)
      expect(response.body.bio).to.equal('Updated bio')
      expect(response.body.interests).to.deep.equal(['Coffee', 'Running'])
    })

    it('returns 403 when updating another user', async () => {
      const response = await request(app)
        .patch('/api/users/user-jordan')
        .set('Mock-User-Id', 'user-alex')
        .send({ bio: 'Updated bio' })

      expect(response.status).to.equal(403)
      expect(response.body.error.code).to.equal('FORBIDDEN')
    })

    it('returns 404 for a user that does not exist', async () => {
      const response = await request(app)
        .patch('/api/users/user-nobody')
        .set('Mock-User-Id', 'user-alex')
        .send({ bio: 'Updated bio' })

      expect(response.status).to.equal(404)
      expect(response.body.error.code).to.equal('NOT_FOUND')
    })

    it('returns 400 for an interest that is not on the shared list', async () => {
      const response = await request(app)
        .patch('/api/users/user-alex')
        .set('Mock-User-Id', 'user-alex')
        .send({ interests: ['Skydiving'] })

      expect(response.status).to.equal(400)
      expect(response.body.error.code).to.equal('VALIDATION_ERROR')
    })

    it('returns 409 when the username is already taken', async () => {
      const response = await request(app)
        .patch('/api/users/user-alex')
        .set('Mock-User-Id', 'user-alex')
        .send({ username: 'jordanlee' })

      expect(response.status).to.equal(409)
      expect(response.body.error.code).to.equal('DUPLICATE_USERNAME')
    })
  })

  describe('GET /api/users', () => {
    it('returns the discoverable users', async () => {
      const response = await request(app).get('/api/users')

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(6)
    })

    it('leaves out the signed in user', async () => {
      const response = await request(app)
        .get('/api/users')
        .set('Mock-User-Id', 'user-alex')

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(5)
      const ids = response.body.map((person) => person.id)
      expect(ids).to.not.include('user-alex')
    })

    it('does not send private information', async () => {
      const response = await request(app).get('/api/users')

      for (const person of response.body) {
        expect(person).to.not.have.property('email')
        expect(person).to.not.have.property('credentials')
        expect(person).to.not.have.property('password')
      }
    })

    it('finds users by part of their name', async () => {
      const response = await request(app).get('/api/users').query({ search: 'alex' })

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(1)
      expect(response.body[0].id).to.equal('user-alex')
    })

    it('finds users by username in any capital letters', async () => {
      const response = await request(app).get('/api/users').query({ search: 'PriyaPatel' })

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(1)
      expect(response.body[0].id).to.equal('user-priya')
    })

    it('filters users by one interest', async () => {
      const response = await request(app).get('/api/users').query({ interest: 'Coffee' })

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(1)
      expect(response.body[0].id).to.equal('user-alex')
    })

    it('filters users by interest in any capital letters', async () => {
      const response = await request(app).get('/api/users').query({ interest: 'hiking' })

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(2)
    })

    it('needs every selected interest to match', async () => {
      const response = await request(app)
        .get('/api/users')
        .query({ interest: ['Hiking', 'Music'] })

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(1)
      expect(response.body[0].id).to.equal('user-taylor')
    })

    it('combines search and interest filtering', async () => {
      const response = await request(app)
        .get('/api/users')
        .query({ search: 'taylor', interest: 'Games' })

      expect(response.status).to.equal(200)
      expect(response.body).to.have.lengthOf(1)
      expect(response.body[0].id).to.equal('user-taylor')
    })

    it('returns an empty list when search and interest do not match together', async () => {
      const response = await request(app)
        .get('/api/users')
        .query({ search: 'alex', interest: 'Games' })

      expect(response.status).to.equal(200)
      expect(response.body).to.deep.equal([])
    })

    it('returns an empty list when nothing matches', async () => {
      const response = await request(app).get('/api/users').query({ search: 'zzzzz' })

      expect(response.status).to.equal(200)
      expect(response.body).to.deep.equal([])
    })

    it('returns 400 for an interest that is not on the shared list', async () => {
      const response = await request(app).get('/api/users').query({ interest: 'Skydiving' })

      expect(response.status).to.equal(400)
      expect(response.body.error.code).to.equal('VALIDATION_ERROR')
    })
  })
})
