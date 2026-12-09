import { expect } from 'chai'
import mongoose from 'mongoose'
import fs from 'node:fs'
import path from 'node:path'
import {
    connectTestDb,
    clearTestDb,
    disconnectTestDb,
    loginAs,
    logout,
} from './helpers.js'

const mockDataPath = path.join(
    import.meta.dirname,
    '..',
    'mock',
    'mockData.json'
)
const tt = JSON.parse(fs.readFileSync(mockDataPath, 'utf8')).users.find(
    (u) => u.email === 'tt@gmail.com'
)

describe('test database', function () {
    this.timeout(60000) // first run downloads MongoDB, which can take a bit

    before(connectTestDb)
    afterEach(clearTestDb)
    after(disconnectTestDb)

    it('saves and finds a user', async function () {
        const User = mongoose.model('user')
        await User.create({ fullName: 'Test User', email: 'db@nyu.edu' })
        const found = await User.findOne({ email: 'db@nyu.edu' })
        expect(found.fullName).to.equal('Test User')
    })

    it('starts each test with an empty database', async function () {
        const User = mongoose.model('user')
        expect(await User.countDocuments()).to.equal(0)
    })
})

describe('loginAs helper', function () {
    afterEach(logout)

    it('lets requireAuth routes through', async function () {
        const res = await loginAs(tt).get('/api/account/me')
        expect(res.status).to.equal(200)
        expect(res.body.email).to.equal('tt@gmail.com')
    })

    it('works with routes that check currentUser', async function () {
        const res = await loginAs(tt).get('/api/profile')
        expect(res.status).to.equal(200)
    })
})
