/*
 * Load the demo data into the database.
 *
 * Used by:
 *   npm run seed     -> scripts/seed.js, to fill the team's Atlas database with the demo account
 *   test/setup.js    -> before every test, so each test starts from the same data
 *
 * WARNING: it deletes everything in the database first.
 *
 * When you add a model, load its JSON file here too (see the example at the bottom of seedDatabase).
 * The demo account (users[0]) owns all the demo data, so set `user: demoUserId` on each item.
 */
import { readFileSync } from 'node:fs'
import mongoose from 'mongoose'
import { Application, Event, User } from '../models/index.js'

function readJson(fileName) {
  return JSON.parse(readFileSync(new URL(`./${fileName}`, import.meta.url), 'utf8'))
}

/** The JSON files use `id`; MongoDB calls it `_id`. */
export function withMongoId({ id, ...fields }) {
  return { _id: id, ...fields }
}

/** Delete everything in every collection. */
export async function clearDatabase() {
  await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})))
}

/** Replace everything in the database with the demo data. Returns how many of each were added. */
export async function seedDatabase() {
  await clearDatabase()

  const users = readJson('users.json')
  await User.insertMany(users.map(withMongoId))
  const counts = { users: users.length }

  const demoUserId = users[0].id
  const applications = readJson('applications.json').map((item) => ({
    ...withMongoId(item),
    user: demoUserId,
    interviewRounds: item.interviewRounds.map(withMongoId),
  }))
  await Application.insertMany(applications)
  counts.applications = applications.length

  const events = readJson('events.json').map((item) => ({ ...withMongoId(item), user: demoUserId }))
  await Event.insertMany(events)
  counts.events = events.length

  // Add your collection here once its model exists, for example:
  //   const demoUserId = users[0].id
  //   const applications = readJson('applications.json').map((item) => ({ ...withMongoId(item), user: demoUserId }))
  //   await Application.insertMany(applications)
  //   counts.applications = applications.length

  return counts
}
