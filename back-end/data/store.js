/*
 * In-memory mock data for Sprint 2 (no database yet; MongoDB comes in Sprint 3).
 *
 * The JSON files in this folder are the starting data. They're copied into `db` when the server
 * starts, and routes read and change `db` directly. Changes last until the server restarts.
 *
 * Usage in a route:
 *   import { db, newId } from '../data/store.js'
 *   const application = db.applications.find((item) => item.id === req.params.id)
 */
import { readFileSync } from 'node:fs'

function readJson(fileName) {
  return JSON.parse(readFileSync(new URL(`./${fileName}`, import.meta.url), 'utf8'))
}

// Users, password reset links and logged-out tokens are in MongoDB now (models/).
export const db = {
  applications: [],
  events: [],
}

/** Put the starting data back. Runs once on startup; tests call it before each test for a clean slate. */
export function resetStore() {
  db.applications = readJson('applications.json')
  db.events = readJson('events.json')
}

// Moved to utils/ids.js so the models can use them too. Re-exported here so existing imports keep working.
export { newId, todayString } from '../utils/ids.js'

resetStore()
