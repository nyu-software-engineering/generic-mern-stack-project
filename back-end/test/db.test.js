
import { expect } from 'chai'
import { connectToDatabase } from '../db.js'
import User from '../models/User.js'

describe('MongoDB Configuration', () => {
  it('skips MongoDB when no URI is provided', async () => {
    let called = false

    const client = {
      connect: async () => {
        called = true
      }
    }

    const connected = await connectToDatabase('', client)

    expect(connected).to.equal(false)
    expect(called).to.equal(false)
  })

  it('uses the configured MongoDB connection', async () => {
    let receivedUri
    let receivedOptions

    const client = {
      connect: async (uri, options) => {
        receivedUri = uri
        receivedOptions = options
      }
    }

    const uri = 'mongodb://127.0.0.1:27017/mapmaker'
    const connected = await connectToDatabase(uri, client)

    expect(connected).to.equal(true)
    expect(receivedUri).to.equal(uri)
    expect(receivedOptions.serverSelectionTimeoutMS).to.equal(5000)
  })

  it('reports connection errors', async () => {
    const client = {
      connect: async () => {
        throw new Error('Connection failed')
      }
    }

    let error

    try {
      await connectToDatabase('mongodb://localhost/test', client)
    } catch (caught) {
      error = caught
    }

    expect(error).to.be.instanceOf(Error)
    expect(error.message).to.equal('Connection failed')
  })

  it('creates users with a default token version', () => {
    const user = new User({
      username: 'Student',
      email: 'student@example.com',
      passwordHash: 'test-hash'
    })

    expect(user.tokenVersion).to.equal(0)
  })
})