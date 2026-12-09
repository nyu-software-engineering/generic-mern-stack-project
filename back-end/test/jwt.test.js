import { expect } from 'chai'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import app, { setCurrentUser, createToken } from '../app.js'

describe('JWT login and requireAuth', () => {
    afterEach(() => setCurrentUser(null))

    it('rejects /api/account/me with no token', async () => {
        const res = await request(app).get('/api/account/me')
        expect(res.status).to.equal(401)
    })

    it('rejects a fake token', async () => {
        const res = await request(app)
            .get('/api/account/me')
            .set('Cookie', 'token=not-a-real-token')
        expect(res.status).to.equal(401)
    })

    it('rejects a token signed with the wrong secret', async () => {
        const fake = jwt.sign({ email: 'tt@gmail.com' }, 'wrong-secret')
        const res = await request(app)
            .get('/api/account/me')
            .set('Cookie', `token=${fake}`)
        expect(res.status).to.equal(401)
    })

    it('lets a valid token through and returns that user', async () => {
        const res = await request(app)
            .get('/api/account/me')
            .set('Cookie', `token=${createToken('tt@gmail.com')}`)
        expect(res.status).to.equal(200)
        expect(res.body.email).to.equal('tt@gmail.com')
    })

    it('does not give a token when the password is wrong', async () => {
        const res = await request(app)
            .post('/api/account/login')
            .send({ email: 'tt@gmail.com', password: 'definitelywrong' })
        expect(res.status).to.equal(401)
        expect(res.headers['set-cookie']).to.equal(undefined)
    })

    it('clears the token on logout', async () => {
        const res = await request(app).post('/api/profile/logout')
        expect(res.status).to.equal(200)
        expect(res.headers['set-cookie'][0]).to.include('token=;')
    })
})
