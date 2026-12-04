/*
 * Runs once before any test file (see .mocharc.json).
 *
 * Tests never touch the team's Atlas database. They start a throwaway MongoDB in memory
 * (mongodb-memory-server), so they're fast, work offline, and can't delete real data.
 * The first run downloads MongoDB once (about a minute); later runs reuse it.
 */
import { MongoMemoryServer } from 'mongodb-memory-server'
import { connectToDatabase, disconnectFromDatabase } from '../db.js'
import { seedDatabase } from '../data/seed.js'
import { resetStore } from '../data/store.js'
import * as models from '../models/index.js'

// Tells app.js not to print a log line for every test request.
process.env.NODE_ENV = 'test'

let testDatabase

export const mochaHooks = {
  async beforeAll() {
    this.timeout(120_000) // only slow the very first time, while MongoDB downloads
    testDatabase = await MongoMemoryServer.create()
    await connectToDatabase(testDatabase.getUri('applytrack-test'))
    // Build the indexes (e.g. unique emails) before any test relies on them
    await Promise.all(Object.values(models).filter((model) => model.init).map((model) => model.init()))
  },

  // Every test starts from the original demo data, so one test's changes can't break another.
  // resetStore() is for routes that still use the in-memory store; remove it once none do.
  async beforeEach() {
    resetStore()
    await seedDatabase()
  },

  async afterAll() {
    await disconnectFromDatabase()
    await testDatabase?.stop()
  },
}
