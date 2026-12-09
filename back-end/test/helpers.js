import mongoose from 'mongoose'
import request from 'supertest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import app, { setCurrentUser, createToken } from '../app.js'
import '../db.js'

let mongo = null

// starts a fresh in-memory MongoDB just for the tests, so Atlas is never touched
export const connectTestDb = async () => {
    mongo = await MongoMemoryServer.create()
    await mongoose.connect(mongo.getUri())
}

// empties every collection so each test starts clean
export const clearTestDb = async () => {
    for (const collection of Object.values(mongoose.connection.collections)) {
        await collection.deleteMany({})
    }
}

export const disconnectTestDb = async () => {
    await mongoose.disconnect()
    if (mongo) await mongo.stop()
    mongo = null
}

// sends requests as a logged-in user: adds the JWT cookie and sets currentUser
export const loginAs = (user) => {
    setCurrentUser(user)
    const cookie = `token=${createToken(user.email)}`
    return {
        get: (url) => request(app).get(url).set('Cookie', cookie),
        post: (url) => request(app).post(url).set('Cookie', cookie),
        patch: (url) => request(app).patch(url).set('Cookie', cookie),
        delete: (url) => request(app).delete(url).set('Cookie', cookie),
    }
}

export const logout = () => setCurrentUser(null)
