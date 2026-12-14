// Shared test setup: one in-memory MongoDB for the whole test run
import mongoose from "mongoose"
import { MongoMemoryServer } from "mongodb-memory-server"

let mongoServer

export const mochaHooks = {
  async beforeAll() {

    this.timeout(120000)
    mongoServer = await MongoMemoryServer.create()
    process.env.MONGODB_URI = mongoServer.getUri()
    process.env.JWT_SECRET = process.env.JWT_SECRET || "test-only-jwt-secret"
  },

  async afterAll() {
    await mongoose.disconnect()
    if (mongoServer) {
      await mongoServer.stop()
    }
  },
}