
import { expect } from 'chai'
import { createUserStore } from '../authStore.js'

describe('Authentication User Storage', () => {
  it('stores test accounts in memory without MongoDB', async () => {
    const store = createUserStore({ useMongo: false })

    const user = await store.create({
      username: 'Student',
      email: 'student@example.com',
      passwordHash: 'hashed-password'
    })

    expect((await store.findByEmail('student@example.com')).id)
      .to.equal(user.id)
    expect(user.tokenVersion).to.equal(0)
  })

  it('keeps separate test stores independent', async () => {
    const first = createUserStore({ useMongo: false })
    const second = createUserStore({ useMongo: false })

    await first.create({
      username: 'Student',
      email: 'student@example.com',
      passwordHash: 'hashed-password'
    })

    expect(await second.findByEmail('student@example.com'))
      .to.equal(null)
  })

  it('keeps email addresses unique in memory', async () => {
    const store = createUserStore({ useMongo: false })
    const account = { username: 'Student', email: 'student@example.com', passwordHash: 'hash' }
    await store.create(account)
    try {
      await store.create(account)
      expect.fail('Duplicate email was accepted')
    } catch (error) {
      expect(error.code).to.equal(11000)
    }
  })

  it('uses the MongoDB model for account operations', async () => {
    const id = '507f191e810c19729de860ea'
    let savedUser
    let saveCount = 0

    const model = {
      async create(data) {
        savedUser = {
          id,
          ...data,
          async save() {
            saveCount++
          }
        }
        return savedUser
      },
      async findOne({ email }) {
        return savedUser?.email === email ? savedUser : null
      },
      async findById(value) {
        return value === id ? savedUser : null
      }
    }

    const store = createUserStore({ model, useMongo: true })

    const user = await store.create({
      username: 'Student',
      email: 'student@example.com',
      passwordHash: 'hashed-password',
      tokenVersion: 0
    })

    expect((await store.findByEmail(user.email)).id).to.equal(id)
    expect((await store.findById(id)).email).to.equal(user.email)

    user.tokenVersion++
    await store.save(user)

    expect(saveCount).to.equal(1)
    expect(user.tokenVersion).to.equal(1)
  })
})