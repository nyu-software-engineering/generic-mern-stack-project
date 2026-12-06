import { expect } from 'chai'
import { app, request } from './helpers/http.js'
import { mockOnboardingDatabase } from './helpers/onboardingDb.js'
import { resetStore } from '../src/data/store.js'

describe('[Alpartun] Interests API', () => {
  describe('GET /api/interests', () => {
    it('returns the ten canonical interests in order without authentication', async () => {
      const response = await request(app)
        .get('/api/interests')
        .expect(200)
        .expect('Content-Type', /json/)

      expect(response.body).to.deep.equal([
        'Coffee', 'Running', 'Art', 'Movies', 'Food',
        'Music', 'Study', 'Games', 'Sports', 'Hiking',
      ])
    })
  })

  describe('POST /api/users/:userId/interests', () => {
    let db
    let client
    let user

    beforeEach(async () => {
      db = mockOnboardingDatabase()
      client = request(app)
      user = await register(client, 'interests@example.test')
    })

    afterEach(() => db.restore())

    async function register(agent, email) {
      const response = await agent.post('/api/auth/register')
        .send({ name: 'Interests Test User', email, password: 'Strong123!' })
        .expect(201)
      return response.body
    }

    function updateInterests(body, agent = client) {
      return agent
        .post(`/api/users/${user.id}/interests`)
        .send(body)
        .expect('Content-Type', /json/)
    }

    function expectSavedInterests(interests) {
      expect(db.users.get(user.id).interests).to.deep.equal(interests)
    }

    it('saves only interests and returns the updated public user', async () => {
      const interests = ['Coffee', 'Hiking']
      const response = await updateInterests({ interests, name: 'Other name', profileComplete: true })
        .expect(200).expect('Cache-Control', 'no-store')

      expect(response.body).to.deep.equal({ ...user, interests })
      expectSavedInterests(interests)
      expect(db.users.get(user.id)).to.include({ name: user.name, profileComplete: false })
    })

    it('removes duplicate interests while preserving their first-seen order', async () => {
      const response = await updateInterests({
        interests: ['Hiking', 'Coffee', 'Hiking', 'Coffee'],
      }).expect(200)

      expect(response.body.interests).to.deep.equal(['Hiking', 'Coffee'])
      expectSavedInterests(['Hiking', 'Coffee'])
    })

    it('normalizes Arts and Gaming to their canonical values before removing duplicates', async () => {
      const response = await updateInterests({
        interests: [' Arts ', 'Gaming', 'Sports', 'Art', 'Games'],
      }).expect(200)

      expect(response.body.interests).to.deep.equal(['Art', 'Games', 'Sports'])
      expectSavedInterests(['Art', 'Games', 'Sports'])
    })

    it('accepts Skip before any selections have been made', async () => {
      const response = await updateInterests({ interests: [] }).expect(200)

      expect(response.body).to.deep.equal(user)
      expectSavedInterests([])
    })

    describe('with an existing selection', () => {
      const previousInterests = ['Coffee', 'Hiking']

      beforeEach(async () => {
        await updateInterests({ interests: previousInterests }).expect(200)
      })

      it('replaces the existing selection', async () => {
        const interests = ['Study']
        const response = await updateInterests({ interests }).expect(200)

        expect(response.body.interests).to.deep.equal(interests)
        expectSavedInterests(interests)
      })

      it('clears an existing selection when given an empty array', async () => {
        const response = await updateInterests({ interests: [] }).expect(200)

        expect(response.body.interests).to.deep.equal([])
        expectSavedInterests([])
      })

      it('returns a sanitized server error if the update fails', async () => {
        db.findAndUpdateUser.mock.mockImplementationOnce(async () => {
          throw new Error('Private database diagnostic')
        })
        const response = await updateInterests({ interests: ['Music'] }).expect(500)

        expect(response.body).to.deep.equal({
          error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected server error occurred.' },
        })
        expectSavedInterests(previousInterests)
      })

      it('returns 404 if the authenticated account disappears before the update', async () => {
        db.findAndUpdateUser.mock.mockImplementationOnce(async () => null)
        const response = await updateInterests({ interests: ['Music'] }).expect(404)

        expect(response.body).to.deep.equal({
          error: { code: 'NOT_FOUND', message: 'User not found.' },
        })
      })

      const invalidSelections = [
        ['a missing interests property', {}],
        ['a string instead of an array', { interests: 'Music' }],
        ['null instead of an array', { interests: null }],
        ['a non-string value in the array', { interests: ['Music', 42] }],
        ['an unknown interest mixed with a valid option', { interests: ['Music', 'Swimming'] }],
      ]

      for (const [label, body] of invalidSelections) {
        it(`rejects ${label} and preserves the previous selection`, async () => {
          const response = await updateInterests(body).expect(400)

          expect(response.body).to.deep.equal({
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Interests must be an array of options from the interest catalog.',
            },
          })
          expectSavedInterests(previousInterests)
          expect(db.findAndUpdateUser.mock.callCount()).to.equal(1)
        })
      }

      it('requires a session cookie even when the body provides the owner ID', async () => {
        const response = await updateInterests({ interests: ['Music'], userId: user.id }, request(app))
          .expect(401)

        expect(response.body).to.deep.equal({
          error: { code: 'AUTH_REQUIRED', message: 'Sign in to continue.' },
        })
        expectSavedInterests(previousInterests)
        expect(db.findAndUpdateUser.mock.callCount()).to.equal(1)
      })

      it('rejects a matching mock identity without a session cookie', async () => {
        const [{ id }] = resetStore().users
        const response = await request(app)
          .post(`/api/users/${id}/interests`)
          .set('Mock-User-Id', id)
          .send({ interests: ['Music'] }).expect(401)

        expect(response.body).to.deep.equal({
          error: { code: 'AUTH_REQUIRED', message: 'Sign in to continue.' },
        })
        expectSavedInterests(previousInterests)
        expect(db.findAndUpdateUser.mock.callCount()).to.equal(1)
      })

      it('forbids cross-user edits even when the header and body claim the owner ID', async () => {
        const otherClient = request(app)
        await register(otherClient, 'other-interests@example.test')
        const before = structuredClone(db.users)
        const response = await updateInterests({ interests: ['Music'], userId: user.id }, otherClient)
          .set('Mock-User-Id', user.id).expect(403)

        expect(response.body).to.deep.equal({
          error: {
            code: 'FORBIDDEN',
            message: 'You can only update your own interests.',
          },
        })
        expect(db.users).to.deep.equal(before)
        expect(db.findAndUpdateUser.mock.callCount()).to.equal(1)
      })
    })
  })
})
