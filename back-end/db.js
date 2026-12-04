/*
 * Connecting to MongoDB with mongoose.
 *
 * server.js calls connectToDatabase() once, before the server starts listening. After that, every
 * model (models/*.js) uses this connection automatically, so routes never connect themselves.
 * The tests connect to their own throwaway database instead (see test/setup.js).
 */
import mongoose from 'mongoose'

/**
 * Connect to the database at `uri` (default: MONGODB_URI from .env).
 * Throws an error with a clear message if the address is missing or the database can't be reached.
 */
export async function connectToDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is missing. Copy .env.example to .env and paste the connection string from the team channel.')
  }
  // Give up after 10 seconds instead of waiting forever (e.g. wrong password, or your IP isn't allowed in Atlas)
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 })
  return mongoose.connection
}

/** Close the connection (used by the seed script and the tests). */
export function disconnectFromDatabase() {
  return mongoose.disconnect()
}

/** True while connected. GET /api/health shows it. */
export function isDatabaseConnected() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected
}
