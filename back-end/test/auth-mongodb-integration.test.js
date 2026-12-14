
import { expect } from 'chai'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import dotenv from 'dotenv'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import User from '../models/User.js'
import { createUserStore } from '../authStore.js'

dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
  quiet: true
})

describe('MongoDB Authentication Integration', function () {
  this.timeout(20000)

  let connection
  let TestUser
  let store
  const createdIds = []

  before(async function () {
    if (process.env.RUN_MONGO_INTEGRATION !== '1') {
      this.skip()
    }

    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is required')
    }

    connection = await mongoose.createConnection(
      process.env.MONGODB_URI,
      { serverSelectionTimeoutMS: 5000 }
    ).asPromise()

    TestUser = connection.model(
      'AuthTestUser',
      User.schema,
      'auth_integration_test_users'
    )

    await TestUser.init()

    store = createUserStore({
      model: TestUser,
      useMongo: true
    })
  })

  after(async () => {
    if (!connection) return

    try {
      if (createdIds.length) {
        await TestUser.deleteMany({
          _id: { $in: createdIds }
        })
      }
    } finally {
      await connection.close()
    }
  })

  async function createTestUser() {
    const user = await store.create({
      username: 'Integration Student',
      email: `test-${randomUUID()}@example.com`,
      passwordHash: await bcrypt.hash('password123', 10),
      tokenVersion: 0
    })

    createdIds.push(user._id)
    return user
  }

  it('saves an account and retrieves it from MongoDB', async () => {
    const user = await createTestUser()

    const newStore = createUserStore({
      model: TestUser,
      useMongo: true
    })

    const saved = await newStore.findByEmail(user.email)

    expect(saved).to.exist
    expect(saved.username).to.equal('Integration Student')
    expect(await bcrypt.compare('password123', saved.passwordHash))
      .to.equal(true)
  })

  it('persists token version changes', async () => {
    const user = await createTestUser()

    user.tokenVersion++
    await store.save(user)

    const saved = await TestUser.findById(user.id)

    expect(saved.tokenVersion).to.equal(1)
  })

  it('retrieves accounts by ID', async () => {
    const user = await createTestUser()

    const found = await store.findById(String(user.id))
    const invalid = await store.findById('invalid-id')

    expect(found.email).to.equal(user.email)
    expect(invalid).to.equal(null)
  })

  it('rejects duplicate emails in MongoDB', async () => {
    const user = await createTestUser()
    let error

    try {
      await store.create({
        username: 'Duplicate Student',
        email: user.email,
        passwordHash: 'another-hash'
      })
    } catch (caught) {
      error = caught
    }

    expect(error).to.exist
    expect(error.code).to.equal(11000)
  })
})
